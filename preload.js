'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopAPI', {
  available: true,
  reveal: () => ipcRenderer.send('panel:reveal'),
  collapse: () => ipcRenderer.send('panel:collapse'),
  dock: () => ipcRenderer.send('panel:dock'),
  quit: () => ipcRenderer.send('panel:quit'),
  setPin: (v) => ipcRenderer.send('panel:pin', v),
  onState: (cb) => {
    ipcRenderer.on('panel:state', (e, s) => cb(s));
  }
});
