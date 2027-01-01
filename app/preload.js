// What the page may ask of the app, and nothing else.
const { contextBridge, ipcRenderer } = require('electron');
const kept = ipcRenderer.sendSync('save:all') || {};
contextBridge.exposeInMainWorld('DESK', {
  store: {
    getItem: k => Object.hasOwn(kept, k) ? kept[k] : null,
    setItem: (k, v) => { if (kept[k] === v) return; kept[k] = String(v); ipcRenderer.sendSync('save:set', k, kept[k]); },
    removeItem: k => { delete kept[k]; ipcRenderer.sendSync('save:remove', k); }
  },
  quit: () => ipcRenderer.send('app:quit'),
  fullScreen: () => ipcRenderer.send('app:full'),
  showSaves: () => ipcRenderer.send('app:saves')
});
