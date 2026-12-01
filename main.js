'use strict';

const { app, BrowserWindow, screen, ipcMain, Tray, Menu, nativeImage, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

/* ---------------- 可调参数 ---------------- */
// 面板尺寸固定，不可调整。446 x 743 逻辑像素，在 125% 缩放下等于屏幕上的 558 x 929 物理像素
const CARD_W = 446;
const CARD_H = 743;
const HIDDEN_MARGIN = 8;   // 收起时往屏幕外多缩 8px，确保连边框都不露
const GAP = 14;            // 展开时离屏幕右边缘的距离
const EDGE_ZONE = 4;       // 鼠标进入屏幕最右侧多少像素算「顶到边」
const HOVER_DELAY = 800;   // 鼠标顶住屏幕边缘多久后弹出（毫秒）
const HIDE_DELAY = 1600;   // 鼠标离开多久后自动收起（毫秒）
const SLIDE_MS = 340;      // 滑动动画时长

/* ---------------- 调试日志（仅 LG_DEBUG=1 时写入） ---------------- */
const DEBUG = !!process.env.LG_DEBUG;
const LOG_FILE = path.join(__dirname, '_debug.log');
function dlog() {
  if (!DEBUG) return;
  const s = Array.prototype.slice.call(arguments).join(' ');
  try { fs.appendFileSync(LOG_FILE, new Date().toISOString().slice(11, 23) + '  ' + s + '\n'); } catch (e) {}
}

/* ---------------- 状态 ---------------- */
let win = null;
let tray = null;
let docked = true;      // 是否吸附在屏幕右侧
let pinned = false;     // 固定：不再自动收起
let hidden = true;      // 当前是否处于收起状态
let animating = false;
let slideTimer = null;
let dwellStart = 0;     // 鼠标在边缘开始停留的时间
let outsideSince = 0;   // 鼠标离开面板的时间
let holdUntil = 0;      // 在此时间之前不自动收起
let ignoreMovedUntil = 0;
let fixTimer = null;

/* ---------------- 配置持久化 ---------------- */
function cfgPath() {
  return path.join(app.getPath('userData'), 'panel-state.json');
}
function readCfg() {
  try { return JSON.parse(fs.readFileSync(cfgPath(), 'utf8')) || {}; } catch (e) { return {}; }
}
function writeCfg(obj) {
  try {
    fs.mkdirSync(path.dirname(cfgPath()), { recursive: true });
    fs.writeFileSync(cfgPath(), JSON.stringify(obj));
  } catch (e) { /* ignore */ }
}
function saveCfg() {
  writeCfg({ seen: true, pinned: pinned });
}

/* ---------------- 几何计算 ---------------- */
function workArea() {
  return screen.getPrimaryDisplay().workArea;
}
function boundsFor(open) {
  const a = workArea();
  const y = a.y + Math.round((a.height - CARD_H) / 2);
  const x = open
    ? a.x + a.width - CARD_W - GAP
    : a.x + a.width + HIDDEN_MARGIN;   // 完全缩到屏幕外
  return { x: x, y: y, width: CARD_W, height: CARD_H };
}

// 窗口被系统搬动/显示后，客户区会被撑大几像素，这里强制回到固定尺寸
function fixSize() {
  if (!win || win.isDestroyed()) return;
  try {
    const c = win.getContentBounds();
    if (c.width === CARD_W && c.height === CARD_H) return;
    win.setContentSize(CARD_W, CARD_H);
  } catch (e) { /* ignore */ }
}

/* ---------------- 滑动动画 ---------------- */
function slideTo(tx, ty) {
  if (!win || win.isDestroyed()) return;
  if (slideTimer) { clearInterval(slideTimer); slideTimer = null; }

  const b = win.getBounds();
  const sx = b.x;
  const sy = b.y;
  if (typeof ty !== 'number') ty = sy;
  const dx = Math.round(tx) - sx;
  const dy = Math.round(ty) - sy;
  if (!dx && !dy) { animating = false; return; }

  const start = Date.now();
  animating = true;
  ignoreMovedUntil = start + SLIDE_MS + 260;
  dlog('slide', sx + ',' + sy, '->', tx + ',' + ty);

  slideTimer = setInterval(() => {
    if (!win || win.isDestroyed()) {
      clearInterval(slideTimer); slideTimer = null; animating = false; return;
    }
    const t = Math.min(1, (Date.now() - start) / SLIDE_MS);
    const e = 1 - Math.pow(1 - t, 3); // easeOutCubic
    win.setPosition(Math.round(sx + dx * e), Math.round(sy + dy * e));
    if (t >= 1) {
      clearInterval(slideTimer); slideTimer = null;
      animating = false;
      ignoreMovedUntil = Date.now() + 260;
      fixSize();
    }
  }, 16);
}

/* ---------------- 状态广播 ---------------- */
function broadcast() {
  if (win && !win.isDestroyed() && win.webContents) {
    win.webContents.send('panel:state', { hidden: hidden, pinned: pinned, docked: docked });
  }
  buildTrayMenu();
}

/* ---------------- 展开 / 收起 ---------------- */
function reveal(holdMs) {
  if (!win || win.isDestroyed()) return;
  if (holdMs) holdUntil = Date.now() + holdMs;
  dlog('reveal() hidden=' + hidden + ' docked=' + docked);
  dwellStart = 0;
  outsideSince = 0;
  if (!hidden && docked) {
    win.showInactive();
    return;
  }
  hidden = false;
  win.showInactive();
  if (docked) {
    const b = boundsFor(true);
    slideTo(b.x, b.y);
  }
  broadcast();
}

function collapseToEdge() {
  if (!win || win.isDestroyed()) return;
  dlog('collapse()');
  const wasHidden = hidden;
  hidden = true;
  docked = true;
  if (!wasHidden) {
    const b = boundsFor(false);
    slideTo(b.x, b.y);
  }
  broadcast();
}

function redock() {
  if (!win || win.isDestroyed()) return;
  hidden = false;
  docked = true;
  win.showInactive();
  const b = boundsFor(true);
  slideTo(b.x, b.y);
  broadcast();
}

/* ---------------- 主窗口 ---------------- */
function createWindow() {
  const b = boundsFor(false);
  const cfg = readCfg();

  win = new BrowserWindow({
    x: b.x,
    y: b.y,
    width: b.width,
    height: b.height,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: true,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    show: false,
    title: '流光',
    icon: path.join(__dirname, 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      spellcheck: false
    }
  });

  win.setAlwaysOnTop(true, 'floating');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });

  win.loadFile(path.join(__dirname, 'index.html'));
  win.webContents.on('did-finish-load', () => {
    // 尺寸与缩放都固定，禁止页面被放大缩小
    try {
      win.webContents.setZoomFactor(1);
      win.webContents.setZoomLevel(0);
      win.webContents.setVisualZoomLevelLimits(1, 1);
    } catch (e) { /* ignore */ }
    dlog('loaded: zoom=' + win.webContents.getZoomFactor() + ' bounds=' + JSON.stringify(win.getBounds()) + ' content=' + JSON.stringify(win.getContentBounds()));
    broadcast();
  });
  win.webContents.on('render-process-gone', (e, d) => dlog('RENDER GONE', JSON.stringify(d)));
  win.webContents.on('did-fail-load', (e, code, desc) => dlog('LOAD FAIL', code, desc));
  win.on('show', () => dlog('event show'));
  win.on('hide', () => dlog('event hide'));
  win.on('close', () => dlog('event close'));
  win.on('unresponsive', () => dlog('event unresponsive'));

  win.once('ready-to-show', () => {
    // 尺寸固定：只挪位置，内容区始终保持 CARD_W x CARD_H
    const b0 = boundsFor(false);
    win.setPosition(b0.x, b0.y);
    fixSize();
    win.showInactive();
    dlog('ready-to-show bounds=', JSON.stringify(win.getBounds()), 'content=', JSON.stringify(win.getContentBounds()));
    broadcast();

    // 第一次打开时自动弹出一次，让用户知道它在哪里
    if (!cfg.seen) {
      saveCfg();
      setTimeout(() => {
        reveal(4600);
        setTimeout(() => {
          if (!pinned && !win.isFocused()) collapseToEdge();
        }, 4200);
      }, 600);
    }
  });

  // 记录用户拖拽，拖拽过程中不自动收起
  win.on('move', () => {
    outsideSince = 0;
  });

  win.on('moved', () => {
    if (!win || win.isDestroyed()) return;
    if (Date.now() < ignoreMovedUntil) return;
    if (animating) return;

    // 被拖拽/系统搬动后，尺寸可能被系统改掉几像素，稳一下就纠正
    if (fixTimer) clearTimeout(fixTimer);
    fixTimer = setTimeout(function () { fixTimer = null; fixSize(); }, 350);

    const b2 = win.getBounds();
    const a = workArea();
    const rightGap = (a.x + a.width) - (b2.x + b2.width);

    if (hidden) {
      // 从收起状态被拖出来：变成浮窗
      hidden = false;
      docked = false;
      pinned = true;
      broadcast();
      return;
    }

    if (rightGap <= GAP + 60) {
      // 拖回右侧附近 → 重新吸附
      docked = true;
      const target = boundsFor(true);
      if (Math.abs(b2.x - target.x) > 2) slideTo(target.x, b2.y);
      broadcast();
    } else if (docked) {
      // 拖到别的位置 → 脱离吸附，固定住
      docked = false;
      pinned = true;
      broadcast();
    }
  });

  win.on('closed', () => { win = null; });
}

/* ---------------- 鼠标位置轮询：悬停展开 / 离开收起 ---------------- */
function startWatcher() {
  setInterval(() => {
    if (!win || win.isDestroyed() || animating) return;
    let p;
    try { p = screen.getCursorScreenPoint(); } catch (e) { return; }
    const b = win.getBounds();

    if (hidden) {
      // 收起时窗口完全在屏幕外，改为判断鼠标是否顶到了屏幕最右边
      let edgeX = 0;
      try { edgeX = screen.getPrimaryDisplay().bounds.x + screen.getPrimaryDisplay().bounds.width; } catch (e) { edgeX = b.x; }
      const inEdge = p.x >= edgeX - EDGE_ZONE &&
                     p.y >= b.y && p.y <= b.y + b.height;
      if (inEdge) {
        if (!dwellStart) dwellStart = Date.now();
        else if (Date.now() - dwellStart >= HOVER_DELAY) { dwellStart = 0; reveal(); }
      } else {
        dwellStart = 0;
      }
      return;
    }

    if (!docked || pinned) { outsideSince = 0; return; }
    if (Date.now() < holdUntil) { outsideSince = 0; return; }
    if (win.isFocused()) { outsideSince = 0; return; }

    const inside = p.x >= b.x - 6 && p.x <= b.x + b.width + 6 &&
                   p.y >= b.y - 6 && p.y <= b.y + b.height + 6;
    if (inside) { outsideSince = 0; return; }

    if (!outsideSince) outsideSince = Date.now();
    else if (Date.now() - outsideSince >= HIDE_DELAY) {
      outsideSince = 0;
      collapseToEdge();
    }
  }, 100);
}

/* ---------------- 托盘 ---------------- */
function makeTrayIcon() {
  const size = 32;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const dx = x - 15.5;
      const dy = y - 15.5;
      const d = Math.sqrt(dx * dx + dy * dy);
      let a = 0;
      if (d < 15.2 && d > 10.4) a = 235;        // 外环
      else if (d <= 4.6) a = 235;                // 中心点
      buf[i] = 0x6b;      // B
      buf[i + 1] = 0x8f;  // G
      buf[i + 2] = 0xd8;  // R
      buf[i + 3] = a;
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

function buildTrayMenu() {
  if (!tray || tray.isDestroyed()) return;
  const menu = Menu.buildFromTemplate([
    { label: hidden ? '展开面板' : '收起面板', click: () => (hidden ? reveal(2500) : collapseToEdge()) },
    { label: '固定面板（不自动收起）', type: 'checkbox', checked: pinned, click: (item) => { pinned = item.checked; broadcast(); } },
    { label: '吸附到屏幕右侧', click: () => redock() },
    { type: 'separator' },
    { label: '快捷键：Ctrl + Alt + S', enabled: false },
    { type: 'separator' },
    { label: '退出', click: () => app.quit() }
  ]);
  tray.setContextMenu(menu);
}

function createTray() {
  tray = new Tray(makeTrayIcon());
  tray.setToolTip('流光 · 日程清单');
  buildTrayMenu();
  tray.on('click', () => { hidden ? reveal(2500) : collapseToEdge(); });
}

/* ---------------- IPC ---------------- */
ipcMain.on('panel:reveal', () => reveal());
ipcMain.on('panel:collapse', () => collapseToEdge());
ipcMain.on('panel:dock', () => redock());
ipcMain.on('panel:quit', () => app.quit());
ipcMain.on('panel:pin', (e, v) => {
  pinned = typeof v === 'boolean' ? v : !pinned;
  if (pinned) outsideSince = 0;
  broadcast();
});

/* ---------------- 启动 ---------------- */
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => reveal(2500));

  app.whenReady().then(() => {
    if (process.platform === 'win32') app.setAppUserModelId('com.liuguang.todo');
    const cfg = readCfg();
    pinned = !!cfg.pinned;
    docked = true;

    createWindow();
    createTray();
    startWatcher();

    globalShortcut.register('CommandOrControl+Alt+S', () => {
      if (hidden) reveal(2500); else collapseToEdge();
    });

    screen.on('display-metrics-changed', () => {
      if (!win || win.isDestroyed() || !docked) return;
      const b = boundsFor(!hidden);
      win.setPosition(b.x, b.y);
      });

    app.on('activate', () => { if (!win) createWindow(); });
  });

  app.on('window-all-closed', () => { dlog('window-all-closed -> quit'); app.quit(); });
  app.on('before-quit', () => {
    dlog('before-quit');
    saveCfg();
  });
  app.on('child-process-gone', (e, d) => dlog('child-process-gone', JSON.stringify(d)));
  process.on('uncaughtException', (err) => dlog('UNCAUGHT', err && err.stack ? err.stack : String(err)));
}



