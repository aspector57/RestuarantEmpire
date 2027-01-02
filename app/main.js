// The desktop app: one window around web/Restaurant3D.html, with saves kept as files.
const { app, BrowserWindow, Menu, ipcMain, shell, session } = require('electron');
const fs = require('fs'), path = require('path');
const { open } = require('./saves');

app.setName('The Pass');
if (process.env.THE_PASS_HOME) app.setPath('userData', process.env.THE_PASS_HOME);      // tests keep out of the player's files
if (!app.requestSingleInstanceLock()) app.quit();

for (const s of ['disable-component-update', 'disable-background-networking', 'disable-domain-reliability']) app.commandLine.appendSwitch(s);      // it phones nobody

const game = path.join(__dirname, 'Restaurant3D.html');
let win, saves, problem = false;

function safely(answer, job) {
  try { answer.returnValue = job() ?? null; }
  catch (error) { console.error(error); answer.returnValue = null; warn(error); }
}
function warn(error) {                                     // a full disk must be said, once, and must not stop the game
  if (problem || !win) return;
  problem = true;
  if (process.env.THE_PASS_HOME) return;                   // a test cannot close a dialog
  require('electron').dialog.showMessageBox(win, { type: 'warning', message: 'Your restaurant could not be saved.', detail: `${error.message}\n\nSaves are kept in ${saves.folder}` });
}
const ours = e => win && e.sender === win.webContents;
ipcMain.on('save:all', e => safely(e, () => ours(e) ? saves.all() : {}));
ipcMain.on('save:set', (e, k, v) => safely(e, () => ours(e) && typeof k === 'string' && typeof v === 'string' && (saves.set(k, v), problem = false, true)));      // the page is told whether it was written, and says so until it is
ipcMain.on('save:remove', (e, k) => safely(e, () => ours(e) && typeof k === 'string' && saves.remove(k)));
ipcMain.on('app:quit', e => ours(e) && app.quit());
ipcMain.on('app:full', e => ours(e) && win.setFullScreen(!win.isFullScreen()));
ipcMain.on('app:saves', e => ours(e) && shell.openPath(saves.folder));

const windowFile = () => path.join(app.getPath('userData'), 'window.json');
function createWindow() {
  let was = {};
  try { was = JSON.parse(fs.readFileSync(windowFile(), 'utf8')); } catch {}
  win = new BrowserWindow({
    width: was.width || 1440, height: was.height || 900, minWidth: 900, minHeight: 600, fullscreen: !!was.full,
    title: 'The Pass', backgroundColor: '#0d0b14', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, autoplayPolicy: 'no-user-gesture-required' }
  });
  win.once('ready-to-show', () => win.show());
  // The game never leaves its own page and never opens another.
  win.webContents.on('will-navigate', (e, url) => { if (url.split('#')[0] !== win.webContents.getURL().split('#')[0]) e.preventDefault(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('render-process-gone', (_, why) => { if (why.reason !== 'clean-exit') win.reload(); });   // comes back at the last save
  win.on('close', () => {
    const [width, height] = win.getNormalBounds ? [win.getNormalBounds().width, win.getNormalBounds().height] : win.getSize();
    try { fs.writeFileSync(windowFile(), JSON.stringify({ width, height, full: win.isFullScreen() })); } catch {}
  });
  win.on('closed', () => { win = null; });
  win.loadFile(game);
}

function menu() {
  const mac = process.platform === 'darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ label: 'The Pass', submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }] }] : []),
    { label: 'Game', submenu: [{ label: 'Show the save files', click: () => shell.openPath(saves.folder) }, ...(mac ? [] : [{ type: 'separator' }, { role: 'quit' }])] },
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'togglefullscreen' }, { type: 'separator' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }, ...(app.isPackaged ? [] : [{ role: 'toggleDevTools' }])] },
    { role: 'windowMenu' }
  ]));
}

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  saves = open(path.join(app.getPath('userData'), 'saves'));
  session.defaultSession.setSpellCheckerEnabled(false);     // it would fetch a dictionary
  // Nothing in the game needs the network, the camera or anything else.
  session.defaultSession.setPermissionRequestHandler((_, want, done) => done(want === 'fullscreen'));
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_, done) => done({ cancel: true }));
  app.setAboutPanelOptions({ applicationName: 'The Pass', applicationVersion: app.getVersion(), copyright: 'Spector Brothers Studios. Credits are on the title screen.' });
  menu(); createWindow();
});
app.on('will-quit', () => { try { saves?.spares(); } catch (error) { console.error(error); } });
app.on('window-all-closed', () => app.quit());             // it is a game: closing the window ends it
