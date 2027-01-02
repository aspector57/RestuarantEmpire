// What the page may ask of the app, and nothing else.
const { contextBridge, ipcRenderer } = require('electron');
const kept = ipcRenderer.sendSync('save:all') || {};
contextBridge.exposeInMainWorld('DESK', {
  store: {
    getItem: k => Object.hasOwn(kept, k) ? kept[k] : null,
    setItem: (k, v) => { v = String(v); if (kept[k] === v) return; if (ipcRenderer.sendSync('save:set', k, v) !== true) throw Error('That could not be saved.'); kept[k] = v; },
    removeItem: k => { delete kept[k]; ipcRenderer.sendSync('save:remove', k); }
  },
  quit: () => ipcRenderer.send('app:quit'),
  fullScreen: () => ipcRenderer.send('app:full'),
  showSaves: () => ipcRenderer.send('app:saves')
});
