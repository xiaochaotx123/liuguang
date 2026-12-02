<div align="center">

# 流光 · Liuguang

**一个会「躲」起来的桌面日程面板**

贴在屏幕右边缘、完全隐藏、鼠标一顶就滑出来 —— 日历 + 待办清单 + 完成度充能条

</div>

<div align="center">
  <img src="screenshots/01-calendar.png" width="270" alt="日历视图">
  <img src="screenshots/02-day.png" width="270" alt="单日清单">
  <img src="screenshots/04-night.png" width="270" alt="夜航主题">
</div>

<div align="center">

### [⬇ 下载 Windows 免安装版（76 MB）](https://github.com/xiaochaotx123/liuguang/releases/latest)

双击即用 · 绿色版 · 不需要安装 Node.js

</div>

---

## 这是个什么软件

大多数待办应用的问题是：**打开它太麻烦**。

流光不占任务栏、不占桌面，平时完全躲到屏幕外面，**一点痕迹都不留**。
当你想起来要做点什么，只要把鼠标推到屏幕最右边停一下，它就从边缘滑出来，记完再挪开鼠标，它自己缩回去。

它专门为一个场景设计：**坐在电脑前学习 / 工作的人**，想随手记下「今天要做的事」，但又不想让一个窗口一直占着屏幕。

## 功能

### 贴边隐藏（核心）
- 平时**完全缩到屏幕右侧之外**，屏幕上没有任何边框或缝隙
- 鼠标顶到屏幕最右边缘并停留 **0.8 秒**，面板从右侧滑出
- 鼠标离开 **1.6 秒**后自动缩回
- 也可以按 `Ctrl + Alt + S` 随时唤出 / 收起，或用托盘图标

### 日历 + 单日清单
- 月历视图，有安排的日期下方带小圆点，今天用主题色圆圈标出
- 点任意一天进入当天清单，添加 / 修改 / 删除任务
- 双击任务文字即可直接改
- **完成的任务会变淡、划线，并自动沉到列表最底部**
- 跨过零点会自动把「今天」挪到新的一天，不用重启

### 完成度充能条
- 每件事都能单独设置 **0–100% 的完成度**
- 任务条从左往右被**蔚蓝色**填满，像充电一样显示进度
- 点任务右侧的百分比徽标，展开滑块，拖动即可实时调整
- 勾选完成 = 自动 100%，取消勾选 = 归零

### 外观
- **5 套主题**：晨光、青岚、樱、墨、夜航，底部小圆点一键切换
- 柔光渐变背景、玻璃质感卡片、细腻的过渡动画，不僵硬

## 快速开始

> 目前仅支持 **Windows**（依赖 Electron 的无边框透明窗口特性）。

### 方式一：下载免安装版（推荐）

1. 打开 [Releases](https://github.com/xiaochaotx123/liuguang/releases/latest)，下载 `Liuguang-1.0.0-portable.exe`
2. 双击运行 —— 如果 Windows 提示「已保护你的电脑」，点「更多信息 → 仍要运行」
3. 启动后**看不到窗口是正常的**，它躲在屏幕右边缘。把鼠标推到屏幕最右边停一下试试

绿色版不写注册表、不创建快捷方式，删掉 exe 就是卸载。

### 方式二：从源码运行

```bash
npm install
npm start
```

也可以双击 `scripts\install.bat` 装依赖，再双击 `scripts\start.vbs` 启动（不弹黑框）。

> 下载 Electron 慢的话，可以先设置国内镜像：
> ```bat
> set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
> ```

### 方式三：自己打包 exe

```bash
npm install
npm run dist
```

产物在 `dist\Liuguang-1.0.0-portable.exe`。

## 使用说明

| 操作 | 方式 |
| --- | --- |
| 唤出面板 | 鼠标顶住屏幕右边缘约 0.8 秒 / `Ctrl + Alt + S` / 右键托盘图标 |
| 收起面板 | 鼠标移开 1.6 秒 / 按 `Esc` / 顶栏的 `›` 按钮 |
| 进入某一天 | 点击日历中的日期 |
| 返回月历 | 点左上角「日历」或按 `Esc` |
| 添加任务 | 输入后回车 |
| 修改任务 | 悬停出现铅笔图标，或双击文字 |
| 设置完成度 | 点击任务右侧的百分比徽标，拖动滑块 |
| 标记完成 | 点击左侧圆圈（完成后自动沉底） |
| 切换主题 | 底部五个小圆点 |
| 固定不收起 | 顶栏图钉按钮（面板会一直留在屏幕上） |
| 移动面板 | 按住顶部横杠拖动（拖离右边缘后会变成浮窗） |
| 退出程序 | 顶栏 `×`，或托盘图标右键 → 退出 |

## 数据说明

所有内容保存在**本机**，不上传任何服务器：

```
%APPDATA%\liuguang-desk\      程序设置（是否固定等）
浏览器 localStorage          任务数据（随 Electron 用户目录）
```

> 清理浏览器数据 / 站点数据会导致任务丢失，重要内容建议定期手动备份。

## 项目结构

```
liuguang/
├─ main.js           Electron 主进程：窗口贴边、悬停检测、托盘、快捷键
├─ preload.js        渲染进程与主进程之间的安全桥接
├─ index.html        整个界面（HTML + CSS + 原生 JS，无框架）
├─ icon.ico          应用图标（8 个尺寸）
├─ package.json
├─ scripts/
│  ├─ install.bat    一键安装依赖
│  └─ start.vbs      无控制台窗口启动
└─ screenshots/
```

技术栈：**Electron + 原生 HTML/CSS/JavaScript**，没有引入任何前端框架，`index.html` 一个文件就是完整界面。

## 想自己改？

几个常被问到的参数都在 `main.js` 顶部：

```js
const CARD_W = 446;        // 面板宽度（逻辑像素）
const CARD_H = 743;        // 面板高度
const HIDDEN_MARGIN = 8;   // 收起时往屏幕外缩多少
const EDGE_ZONE = 4;       // 鼠标进入屏幕最右侧多少像素算「顶到边」
const HOVER_DELAY = 800;   // 停留多久弹出（毫秒）
const HIDE_DELAY = 1600;   // 离开多久收起（毫秒）
```

主题配色在 `index.html` 顶部的 `html[data-theme="..."]` 里，改 CSS 变量即可。

## 已知限制

- 仅支持 Windows x64
- 面板尺寸固定，不支持拖拽缩放（如需不同尺寸请改 `CARD_W` / `CARD_H`）
- 目前只贴主显示器的右边缘
- 需要常驻后台才能贴边，关闭程序后不再弹出
- 安装包未做代码签名，Windows SmartScreen 和部分杀毒软件可能提示风险；介意的话可以从源码运行

## License

[MIT](LICENSE)

---

<div align="center">
<sub>English: Liuguang is a lightweight, edge-docked desktop planner for Windows. It stays completely off-screen and slides in when your cursor touches the right edge. Built with Electron and vanilla JS.</sub>
</div>
