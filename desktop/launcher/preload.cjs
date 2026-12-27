const { contextBridge, ipcRenderer } = require('electron');
const ask = (name) => async (...a) => { const r = await ipcRenderer.invoke(name, ...a); if (r.error) throw new Error(r.error); return r.ok; };
contextBridge.exposeInMainWorld('guardian', { ...Object.fromEntries(['state', 'check', 'open', 'install', 'use', 'copy', 'back', 'folder', 'page', 'restart'].map((n) => [n, ask(n)])), onStep: (f) => ipcRenderer.on('step', (_e, s) => f(s)), mac: process.platform === 'darwin' });
