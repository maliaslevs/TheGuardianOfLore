// The Guardian of Lore on this computer: a launcher, and the app itself in its own window.
import { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, screen, session, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { Library } from './library.js';
import { Fonts, HOME, makeServer } from './server.js';
import { Updates } from './updates.js';

const HERE = import.meta.dirname, MAC = process.platform === 'darwin', NAME = 'The Guardian of Lore';
app.setName(NAME); if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', path.join(app.getPath('appData'), NAME));
if (!app.requestSingleInstanceLock()) app.exit(0);

const data = app.getPath('userData'), bundled = app.isPackaged ? path.join(process.resourcesPath, 'content') : path.join(HERE, '../content');
const log = (err, where = '') => { console.error(where, err); try { const f = path.join(data, 'problems.log'); if (fs.existsSync(f) && fs.statSync(f).size > 1e6) fs.renameSync(f, `${f}.old`); fs.appendFileSync(f, `${new Date().toISOString()} ${where} ${err?.stack || err}\n`); } catch { /* nowhere to write */ } };
process.on('uncaughtException', (err) => log(err, 'uncaught')); process.on('unhandledRejection', (err) => log(err, 'unhandled'));

const settings = (() => { const f = path.join(data, 'launcher.json'); let v = {}; try { v = JSON.parse(fs.readFileSync(f, 'utf8')) || {}; } catch { /* first time */ } return { get: (k) => v[k], set: (k, x) => { v = { ...v, [k]: x }; fs.mkdirSync(data, { recursive: true }); fs.writeFileSync(`${f}.part`, JSON.stringify(v)); fs.renameSync(`${f}.part`, f); } }; })();

let lib = null, trouble = '', updates = null, fonts = null, running = null, launcher = null, busy = false; const windows = new Set();
const icon = path.join(HERE, '../build/icon.png');
const safe = { contextIsolation: true, sandbox: true, nodeIntegration: false };

function openLibrary() {
  try { const file = path.join(running?.dir || bundled, 'entities.json'); lib = new Library(path.join(data, 'library'), JSON.parse(fs.readFileSync(file, 'utf8'))); trouble = ''; }
  catch (err) { log(err, 'library'); trouble = err.message; }
}

// ---------- windows ----------

const ours = (url) => { try { return new URL(url).origin === HOME; } catch { return false; } };
const outside = (url) => { if (/^(https?|mailto):/i.test(url) && !ours(url)) shell.openExternal(url); }; // (the app's own address means nothing to a browser)
app.on('web-contents-created', (_e, wc) => {
  wc.on('will-attach-webview', (e) => e.preventDefault());
  wc.on('will-navigate', (e) => { const here = wc.getURL(); if (ours(here) ? !ours(e.url) : true) { e.preventDefault(); outside(e.url); } });
  wc.setWindowOpenHandler(({ url }) => {
    const here = ours(wc.getURL()); if (here && ours(url)) { openApp(url.slice(HOME.length) || '/', BrowserWindow.fromWebContents(wc)); return { action: 'deny' }; } // (a window a page opens itself starts out empty, and will-navigate would stop it there)
    if (here && (url.startsWith('blob:') || url === 'about:blank')) return { action: 'allow', overrideBrowserWindowOptions: { ...beside(BrowserWindow.fromWebContents(wc)), minWidth: 420, minHeight: 420, title: NAME, icon, backgroundColor: '#0b0a1a', webPreferences: safe } };
    outside(url); return { action: 'deny' };
  });
  wc.on('will-prevent-unload', (e) => { // something isn't saved yet
    const win = BrowserWindow.fromWebContents(wc), n = dialog.showMessageBoxSync(win, { type: 'question', buttons: ['Stay', 'Leave anyway'], defaultId: 0, cancelId: 0, message: 'Something is still being saved', detail: 'If you leave now, your last change may be lost.' }); if (n === 1) e.preventDefault(); else quitting = false;
  });
  wc.on('context-menu', (_ev, p) => {
    const link = ours(p.linkURL) && ours(wc.getURL()); if (!p.isEditable && !p.selectionText && !link) return; const items = [];
    if (link) items.push({ label: 'Open in a new window', click: () => openApp(p.linkURL.slice(HOME.length) || '/', BrowserWindow.fromWebContents(wc)) }, { type: 'separator' });
    if (p.misspelledWord) { for (const s of p.dictionarySuggestions.slice(0, 5)) items.push({ label: s, click: () => wc.replaceMisspelling(s) }); items.push({ label: 'Add to dictionary', click: () => wc.session.addWordToSpellCheckerDictionary(p.misspelledWord) }, { type: 'separator' }); }
    if (p.isEditable) items.push({ role: 'cut' }); if (p.isEditable || p.selectionText) items.push({ role: 'copy' }); if (p.isEditable) items.push({ role: 'paste' }, { role: 'selectAll' }); Menu.buildFromTemplate(items).popup();
  });
});
app.on('browser-window-created', (_e, win) => { if (win !== launcher) { windows.add(win); win.on('focus', () => { if (windows.delete(win)) windows.add(win); }); win.on('closed', () => windows.delete(win)); } }); // (the last one is the one used last)

// Where another window goes: a little down and to the right of the one it came from, and smaller than the screen, so that both are seen
function beside(from) {
  if (!from || from.isDestroyed()) return {}; const { workArea: a } = screen.getDisplayMatching(from.getBounds()), full = from.isMaximized() || from.isFullScreen(), b = full ? a : from.getBounds();
  const width = Math.min(full ? 1280 : b.width, Math.round(a.width * 0.8)), height = Math.min(full ? 860 : b.height, Math.round(a.height * 0.88)); let x = b.x + 40, y = b.y + 40; if (x + width > a.x + a.width) x = a.x + 16; if (y + height > a.y + a.height) y = a.y + 16;
  return { width, height, x, y };
}
const lastUsed = () => { const now = BrowserWindow.getFocusedWindow(); return windows.has(now) ? now : [...windows].at(-1) || null; };

//   from: the window that is already there, when this is another one
function openApp(at = '/', from = lastUsed()) {
  running ||= updates.current(); if (!running || !lib) { showLauncher(); return; }
  const was = settings.get('window') || {}, win = new BrowserWindow({ width: was.width || 1440, height: was.height || 900, ...beside(from), minWidth: 420, minHeight: 420, show: false, title: NAME, icon, backgroundColor: '#0b0a1a', webPreferences: safe });
  if (!from && was.full !== false) win.maximize(); win.once('ready-to-show', () => { win.show(); launcher?.close(); });
  if (!from) win.on('close', () => { const { width, height } = win.getNormalBounds(); settings.set('window', { width, height, full: win.isMaximized() || win.isFullScreen() }); });
  win.webContents.on('render-process-gone', (_ev, d) => { if (d.reason === 'clean-exit') return; log(d.reason, 'window'); if (!win.isDestroyed() && dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['Open it again', 'Close'], message: 'This window stopped working', detail: 'Everything saved before that is safe.' }) === 0) win.reload(); else win.destroy(); });
  win.loadURL(HOME + at);
}

function showLauncher() {
  if (launcher) { launcher.show(); launcher.focus(); return; }
  launcher = new BrowserWindow({ width: 940, height: 600, resizable: false, maximizable: false, fullscreenable: false, show: false, title: NAME, icon, backgroundColor: '#0b0a1a', titleBarStyle: MAC ? 'hiddenInset' : 'default', autoHideMenuBar: true, webPreferences: { ...safe, preload: path.join(HERE, '../launcher/preload.cjs') } });
  windows.delete(launcher); launcher.once('ready-to-show', () => launcher.show()); launcher.on('closed', () => { launcher = null; });
  launcher.loadFile(path.join(HERE, '../launcher/index.html'));
}

// ---------- what the launcher asks ----------

const state = () => {
  const now = updates.current(), out = { program: app.getVersion(), version: now?.version || null, versions: updates.versions().map((v) => v.version), open: windows.size > 0, stale: !!running && running.version !== now?.version, trouble };
  if (lib) try { out.library = { universes: lib.count('Universe'), planets: lib.count('World'), cards: lib.count('LoreEntry'), size: lib.size() }; out.copies = lib.safetyCopies(); } catch (err) { out.trouble = err.message; }
  else { try { out.copies = fs.readdirSync(path.join(data, 'library', 'safety copies')).filter((f) => /^library .*\.db$/.test(f)).map((name) => { const s = fs.statSync(path.join(data, 'library', 'safety copies', name)); return { name, when: s.mtimeMs, size: s.size }; }).sort((a, b) => b.when - a.when); } catch { out.copies = []; } }
  return out;
};
const alone = (fn) => async (...a) => { if (busy) throw new Error('One moment: something else is still going on.'); busy = true; try { return await fn(...a); } finally { busy = false; } };
const does = {
  state, check: () => updates.check(),
  open: () => { openApp(); },
  install: alone(async () => { if (lib) await lib.keepSafe('before update'); const v = await updates.install((s) => launcher?.webContents.send('step', s)); if (!windows.size) running = null; return v; }),
  use: (version) => { updates.use(String(version)); if (!windows.size) running = null; return state(); },
  copy: alone(async () => { if (lib) await lib.keepSafe(); return state(); }),
  back: alone(async (name) => {
    if (windows.size) throw new Error('Close your worlds first, then go back to a copy.');
    if (lib) await lib.goBack(String(name));
    else { // the library itself would not open: it is set aside, not thrown away
      const dir = path.join(data, 'library'), from = path.join(dir, 'safety copies', path.basename(String(name))); if (!fs.existsSync(from)) throw new Error('That copy is no longer there');
      for (const s of ['', '-wal', '-shm']) if (fs.existsSync(path.join(dir, `library.db${s}`))) fs.renameSync(path.join(dir, `library.db${s}`), path.join(dir, `library that would not open ${Date.now()}.db${s}`));
      fs.copyFileSync(from, path.join(dir, 'library.db')); openLibrary(); if (trouble) throw new Error(trouble);
    }
    return state();
  }),
  folder: () => shell.openPath(path.join(data, 'library')),
  page: () => { if (updates.repo) shell.openExternal(`https://github.com/${updates.repo}/releases/latest`); },
  restart: () => { app.relaunch(); app.quit(); },
};
for (const [name, fn] of Object.entries(does)) ipcMain.handle(name, async (e, ...a) => { if (e.sender !== launcher?.webContents) throw new Error('No'); try { return { ok: await fn(...a) }; } catch (err) { log(err, name); return { error: err.message }; } });

// ---------- menu ----------

const page = (at) => () => { const win = BrowserWindow.getFocusedWindow(); if (win && win !== launcher) win.loadURL(HOME + at); else openApp(at); };
const samePage = () => { const win = lastUsed(), url = win?.webContents.getURL() || ''; openApp(ours(url) ? url.slice(HOME.length) || '/' : '/', win); };
const go = (n) => () => { const h = BrowserWindow.getFocusedWindow()?.webContents.navigationHistory; if (h?.canGoToOffset(n)) h.goToOffset(n); };
const menu = () => Menu.setApplicationMenu(Menu.buildFromTemplate([
  ...(MAC ? [{ label: NAME, submenu: [{ role: 'about' }, { label: 'Launcher and updates…', click: showLauncher }, { type: 'separator' }, { role: 'services' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }] }] : []),
  { label: 'File', submenu: [{ label: 'New window', accelerator: 'CmdOrCtrl+N', click: () => openApp() }, { label: 'This page in a new window', accelerator: 'CmdOrCtrl+Shift+N', click: samePage }, { type: 'separator' }, { label: 'All universes', click: page('/') }, { label: 'Backup…', click: page('/backup') }, { type: 'separator' }, { label: 'Show my library folder', click: () => does.folder() }, ...(MAC ? [] : [{ label: 'Launcher and updates…', click: showLauncher }]), { type: 'separator' }, { role: MAC ? 'close' : 'quit' }] },
  { role: 'editMenu' },
  { label: 'View', submenu: [{ label: 'Back', accelerator: MAC ? 'Cmd+[' : 'Alt+Left', click: go(-1) }, { label: 'Forward', accelerator: MAC ? 'Cmd+]' : 'Alt+Right', click: go(1) }, { role: 'reload' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }, { role: 'toggleDevTools' }] },
  { role: 'windowMenu' },
]));

// ---------- start and finish ----------

let quitting = false;
app.on('second-instance', () => { if (windows.size) openApp(); else if (launcher) { if (launcher.isMinimized()) launcher.restore(); launcher.focus(); } else showLauncher(); }); // started again while it is open: another window
app.on('activate', () => { if (!windows.size && !launcher) showLauncher(); });
app.on('window-all-closed', () => { if (!MAC || quitting) app.quit(); else running = null; });
app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => lib?.close());

app.whenReady().then(async () => {
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return {}; } }, test = app.isPackaged ? null : process.env.GOL_TEST_GITHUB; // (a stand-in for GitHub, for the tests; never in the finished program)
  updates = new Updates({ bundled, dir: path.join(data, 'versions'), repo: test ? 'test/downloads' : read(path.join(HERE, '../updates.json')).repo, get: (u, o) => net.fetch(u, { ...o, credentials: 'omit' }), settings, ...(test ? { api: test, pages: test } : {}) });
  running = updates.current(); openLibrary(); fonts = new Fonts(path.join(data, 'fonts'));
  protocol.handle('http', makeServer({ content: () => (running || updates.current()).dir, lib: () => { if (!lib) throw new Error(trouble || 'The library is not open'); return lib; }, fonts, onError: log }));
  const may = new Set(['pointerLock', 'fullscreen', 'media', 'clipboard-sanitized-write', 'clipboard-read', 'speaker-selection']);
  session.defaultSession.setPermissionRequestHandler((_wc, what, answer, d) => answer(may.has(what) && ours(d.requestingUrl)));
  session.defaultSession.setPermissionCheckHandler((_wc, what, from) => may.has(what) && ours(from));
  menu(); showLauncher();
  // from the icon itself: the Dock on a Mac, the taskbar on Windows (which starts the program again, see second-instance)
  if (MAC) app.dock?.setMenu(Menu.buildFromTemplate([{ label: 'New window', click: () => openApp() }]));
  if (process.platform === 'win32') app.setUserTasks([{ program: process.execPath, arguments: '', title: 'New window', description: 'Open another window', iconPath: process.execPath, iconIndex: 0 }]);
  if (lib) lib.keepSafeDaily().catch((err) => log(err, 'safety copy'));
  // Every font the app offers is fetched quietly once, so that all of them work without internet
  setTimeout(async () => { for (const f of read(path.join((running || {}).dir || bundled, 'fonts.json')).families || []) { if (!net.isOnline()) return; if (!(await fonts.save(f).catch(() => false))) return; } }, 15000);
});
