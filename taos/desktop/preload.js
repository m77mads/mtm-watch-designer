'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('DESK', { web: 'https://m77mads.github.io/mtm-watch-designer/taos/', full: () => ipcRenderer.send('full'), quit: () => ipcRenderer.send('quit') });
