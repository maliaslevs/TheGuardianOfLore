// Answers the app's own address, http://guardian.localhost, from this computer. Nothing here listens
// on the network: only this program's windows can reach it.
import { net } from 'electron';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export const HOST = 'guardian.localhost', HOME = `http://${HOST}`;
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', ico: 'image/x-icon', wasm: 'application/wasm', pdf: 'application/pdf', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', webm: 'audio/webm', mp4: 'video/mp4', m4a: 'audio/mp4', glb: 'model/gltf-binary', txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8', csv: 'text/csv; charset=utf-8', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
const typeOf = (f) => TYPES[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream';
const json = (text, status = 200) => new Response(text, { status, headers: { 'content-type': 'application/json' } });
const missing = () => new Response('Not found', { status: 404 });

// A file, whole or the part that was asked for (sound and films are read in parts)
async function send(req, file, extra = {}) {
  let s; try { s = await fs.promises.stat(file); } catch { return missing(); } if (!s.isFile()) return missing();
  const headers = { 'content-type': typeOf(file), 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes', 'cache-control': 'no-cache', ...extra };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || ''); let from = 0, to = s.size - 1, status = 200;
  if (m && (m[1] || m[2]) && s.size) { if (m[1]) { from = +m[1]; if (m[2]) to = Math.min(to, +m[2]); } else from = Math.max(0, s.size - +m[2]); if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${s.size}` } }); status = 206; headers['content-range'] = `bytes ${from}-${to}/${s.size}`; }
  headers['content-length'] = String(s.size ? to - from + 1 : 0);
  if (req.method === 'HEAD' || !s.size) return new Response(null, { status, headers });
  return new Response(Readable.toWeb(fs.createReadStream(file, { start: from, end: to })), { status, headers });
}

const list = (rows) => json(`[${rows.join(',')}]`);
const ASK = {
  find: (lib, t, a) => list(lib.find(t, a)),
  page: (lib, t, a) => { const p = lib.page(t, a); return json(`{"items":[${p.rows.join(',')}],"has_more":${p.more},"next_cursor":${JSON.stringify(p.next)}}`); },
  get: (lib, t, a) => json(lib.get(t, a.id)),
  create: (lib, t, a) => json(lib.create(t, a.data)),
  createMany: (lib, t, a) => list(lib.createMany(t, a.list)),
  update: (lib, t, a) => json(lib.update(t, a.id, a.data)),
  updateEach: (lib, t, a) => list(lib.updateEach(t, a.list)),
  updateWhere: (lib, t, a) => list(lib.updateWhere(t, a.q, a.data)),
  remove: (lib, t, a) => json(JSON.stringify({ deleted: lib.remove(t, a.id) })),
  removeWhere: (lib, t, a) => json(JSON.stringify({ deleted: lib.removeWhere(t, a.q), has_more: false })),
  me: (lib) => json(JSON.stringify(lib.me())),
  setMe: (lib, _t, a) => json(JSON.stringify(lib.setMe(a.data))),
};

// Library fonts come from Google the first time they are used, and from this computer after that.
export class Fonts {
  constructor(dir) { this.dir = dir; fs.mkdirSync(dir, { recursive: true }); this.busy = new Map(); }
  file(url, ext) { return path.join(this.dir, `${createHash('sha256').update(url).digest('hex').slice(0, 32)}.${ext}`); }
  async fetch(url, ext) {
    const file = this.file(url, ext); if (fs.existsSync(file)) return file;
    if (!this.busy.has(file)) this.busy.set(file, (async () => {
      const stop = AbortSignal.timeout(20000), res = await net.fetch(url, { signal: stop, credentials: 'omit' }); if (!res.ok) throw new Error(`${res.status}`);
      const part = `${file}.part`; await fs.promises.writeFile(part, Buffer.from(await res.arrayBuffer())); await fs.promises.rename(part, file); return file;
    })().finally(() => this.busy.delete(file)));
    return this.busy.get(file);
  }
  // One family at a time, so that any mix of families is there once each has been used
  async css(families) {
    const each = await Promise.all(families.map((f) => this.fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(f).replace(/%20/g, '+')}&display=swap`, 'css').then((file) => fs.promises.readFile(file, 'utf8')).catch(() => '')));
    return each.join('\n').replaceAll('https://fonts.gstatic.com/', `${HOME}/gstatic/`);
  }
  async save(family) { const css = await this.css([family]); for (const m of css.matchAll(/\/gstatic\/([^)"'\s]+)/g)) await this.fetch(`https://fonts.gstatic.com/${m[1]}`, 'font'); return !!css; }
}

// Somewhere else. As in any browser, a page may read the answer only when the other side says so; AI programs
// on this computer (Ollama, LM Studio) are the exception, so that they work without being set up for it.
async function elsewhere(req, host) {
  const near = ['localhost', '127.0.0.1', '[::1]'].includes(host); if (!near) { req = new Request(req, { headers: new Headers(req.headers) }); req.headers.set('origin', HOME); }
  const res = await net.fetch(req, { bypassCustomProtocolHandlers: true }), may = res.headers.get('access-control-allow-origin');
  return near || may === '*' || may === HOME || ['image', 'audio', 'video', 'font', 'style'].includes(req.destination) ? res : Response.error();
}

// content: the folder of the app itself · lib: the library · fonts
export function makeServer({ content, lib, fonts, onError = () => {} }) {
  return async (req) => {
    const url = new URL(req.url);
    if (url.host !== HOST) return await elsewhere(req, url.hostname);
    try {
      const at = decodeURIComponent(url.pathname);
      if (at.startsWith('/api/')) {
        const from = req.headers.get('origin'); if (req.method !== 'POST' || req.headers.get('x-guardian') !== '1' || (from && from !== HOME)) return new Response('No', { status: 403 });
        if (at === '/api/upload') {
          const to = lib().newFile(url.searchParams.get('name')); if (req.body) await pipeline(Readable.fromWeb(req.body), fs.createWriteStream(to.file)); else await fs.promises.writeFile(to.file, '');
          return json(JSON.stringify({ url: `${HOME}/files/${to.at}` }));
        }
        const { op, type, ...a } = await req.json(); if (at !== '/api/library' || !Object.hasOwn(ASK, op)) return missing();
        return ASK[op](lib(), type, a);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('No', { status: 405 });
      if (at.startsWith('/files/')) {
        const [, , id, name] = at.split('/'), file = lib().fileAt(id, name); if (!file) return missing();
        return await send(req, file, /\.(html?|svg|xml|xhtml)$/i.test(file) ? { 'content-security-policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:" } : {}); // (a page someone uploaded may not run here)
      }
      if (at === '/gfonts/css2') return new Response(await fonts.css(url.searchParams.getAll('family')), { headers: { 'content-type': 'text/css; charset=utf-8' } });
      if (at.startsWith('/gstatic/')) { const res = await send(req, await fonts.fetch(`https://fonts.gstatic.com/${url.pathname.slice(9)}`, 'font')); res.headers.set('content-type', typeOf(at)); return res; }
      const root = content(), file = path.normalize(path.join(root, at)); if (file !== root && !file.startsWith(root + path.sep)) return missing();
      if (path.extname(at) && fs.existsSync(file)) return await send(req, file);
      return at.startsWith('/assets/') ? missing() : await send(req, path.join(root, 'index.html')); // (every page of the app is the same file)
    } catch (err) {
      if (!err.status) onError(err, req.url);
      return json(JSON.stringify({ message: err.message || 'Something went wrong' }), err.status || 500);
    }
  };
}
