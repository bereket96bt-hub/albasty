// «Албасты» – жұмыс үстеліндегі қосымша: app/ бумасындағы ойынды өз терезесінде ашады.
const { app, BrowserWindow, Menu, protocol, session, powerSaveBlocker } = require('electron');
const path = require('path');
const fs = require('fs/promises');

const ROOT = path.join(__dirname, 'app');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const ORIGIN = 'app://albasty';

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

async function serve(req) {
  const url = new URL(req.url);
  const file = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
  if (url.host !== 'albasty' || !file.startsWith(ROOT + path.sep)) return new Response('', { status: 403 });
  try { return new Response(await fs.readFile(file), { headers: { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' } }); }
  catch { return new Response('', { status: 404 }); }
}

let win;
function open() {
  win = new BrowserWindow({
    width: 1280, height: 800, minWidth: 760, minHeight: 480, show: false,
    backgroundColor: '#050403', title: 'Албасты', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, autoplayPolicy: 'no-user-gesture-required', spellcheck: false },
  });
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(ORIGIN + '/')) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, k) => {
    if (k.type === 'keyDown' && k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  win.loadURL(ORIGIN + '/' + (process.env.ALBASTY_TEST ? '#test' : ''));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('app', serve);
    // ойынға тек тінтуірді ұстау мен толық экран керек
    const ok = p => p === 'pointerLock' || p === 'fullscreen';
    session.defaultSession.setPermissionRequestHandler((_, p, cb) => cb(ok(p)));
    session.defaultSession.setPermissionCheckHandler((_, p) => ok(p));
    session.defaultSession.setSpellCheckerEnabled(false); // ойын желіге шықпайды
    if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
    powerSaveBlocker.start('prevent-display-sleep');
    open();
  });
  app.on('window-all-closed', () => app.quit());
}
