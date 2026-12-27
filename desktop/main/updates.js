// Which version of the app to open, and new ones from GitHub.
// The app itself (its pages and code) is a folder that can be swapped, so an update needs no installer:
//   <this program>/content      the version that came with the installer
//   <data>/versions/1.2.0       versions fetched since
// A release on GitHub holds update.json: { version, shell, file, size, sha256, notes } and that file, a zip.
import { unzipSync } from 'fflate';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const SHELL = 1; // what this program can do for the app; a version that needs a higher one needs a new installer
const VERSION = /^\d{1,5}\.\d{1,5}\.\d{1,5}$/, MOST = 1.5e9;
export const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
// The first versions were called 1.0.X, and are now 0.0.X. Launchers only take a higher number, so version.json and update.json keep
// counting from there: what people know as 0.0.9 is 1.0.9 inside. (launcher/launcher.js turns it back)
export const counted = (name) => name.replace(/^\d+/, (n) => Number(n) + 1);
const about = (dir) => { try { const v = JSON.parse(fs.readFileSync(path.join(dir, 'version.json'), 'utf8')); return VERSION.test(v.version) && v.shell <= SHELL && fs.existsSync(path.join(dir, 'index.html')) ? { version: v.version, dir } : null; } catch { return null; } };

export class Updates {
  // get: fetch · repo: “owner/name” on GitHub, or null while there is nowhere to look · api: where GitHub answers (changed by the tests)
  constructor({ bundled, dir, repo, get, api = 'https://api.github.com', pages = 'https://github.com', settings }) { Object.assign(this, { bundled, dir, repo, get, api, pages, settings }); this.found = null; fs.mkdirSync(dir, { recursive: true }); this.tidy(); }

  versions() { const out = new Map(); for (const v of [about(this.bundled), ...fs.readdirSync(this.dir).filter((n) => VERSION.test(n)).map((n) => about(path.join(this.dir, n)))]) if (v && !out.has(v.version)) out.set(v.version, v); return [...out.values()].sort((a, b) => (newer(a.version, b.version) ? -1 : 1)); }
  current() { const all = this.versions(), wanted = this.settings.get('version'); return all.find((v) => v.version === wanted) || all[0] || null; }
  use(version) { const all = this.versions(); if (!all.some((v) => v.version === version)) throw new Error('That version is not on this computer'); this.settings.set('version', version === all[0].version ? null : version); }
  // The newest two are kept, to be able to go back, and any that is chosen
  tidy() { const keep = new Set([...this.versions().slice(0, 2).map((v) => v.dir), this.current()?.dir]); for (const n of fs.readdirSync(this.dir)) { const d = path.join(this.dir, n); if (!keep.has(d)) fs.rmSync(d, { recursive: true, force: true }); } }

  async check() {
    this.found = null; if (!this.repo) return { state: 'nowhere' };
    let res; try { res = await this.get(`${this.api}/repos/${this.repo}/releases/latest`, { headers: { accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(12000) }); } catch { return { state: 'offline' }; }
    if (res.status === 404) return { state: 'nowhere' }; if (!res.ok) return { state: 'failed', why: res.status === 403 || res.status === 429 ? 'GitHub is busy. Try again in an hour.' : `GitHub answered ${res.status}.` };
    try {
      const rel = await res.json(), asset = (name) => rel.assets?.find((a) => a.name === name), note = asset('update.json'); if (!note) return { state: 'latest' };
      const r = await this.get(this.link(note), { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${r.status}`); const u = await r.json(), file = asset(u.file), page = `${this.pages}/${this.repo}/releases/latest`;
      if (!VERSION.test(u.version) || !file || !/^[0-9a-f]{64}$/.test(u.sha256) || !(u.size > 0 && u.size < MOST)) throw new Error('its description is not complete');
      const have = this.versions()[0]; if (have && !newer(u.version, have.version)) return { state: 'latest' };
      const notes = String(u.notes || '').slice(0, 6000); if (u.shell > SHELL) return { state: 'installer', version: u.version, notes, page };
      this.found = { ...u, url: this.link(file) }; return { state: 'ready', version: u.version, size: u.size, notes, page };
    } catch (err) { return { state: 'failed', why: `The update could not be read (${err.message}).` }; }
  }
  link(asset) { const u = String(asset.browser_download_url); if (!u.startsWith(`${this.pages}/${this.repo}/releases/download/`)) throw new Error('it points somewhere else'); return u; } // (only ever from our own releases)

  // Fetches the update that was found, checks that it came whole, and puts it in its place.
  async install(onStep = () => {}) {
    const u = this.found; if (!u) throw new Error('There is no update to install.');
    const res = await this.get(u.url); if (!res.ok || !res.body) throw new Error(`The update could not be downloaded (${res.status}).`);
    const parts = [], sum = createHash('sha256'); let got = 0;
    for await (const chunk of res.body) { got += chunk.length; if (got > u.size) throw new Error('The download is not what was expected, so it was thrown away.'); parts.push(chunk); sum.update(chunk); onStep({ got, size: u.size }); }
    if (got !== u.size || sum.digest('hex') !== u.sha256) throw new Error('The download did not arrive whole, so it was thrown away. Try again.');
    const part = path.join(this.dir, `${u.version}.part`), to = path.join(this.dir, u.version); fs.rmSync(part, { recursive: true, force: true });
    for (const [name, data] of Object.entries(unzipSync(Buffer.concat(parts)))) {
      if (name.endsWith('/')) continue; const file = path.resolve(part, name); if (!file.startsWith(part + path.sep)) throw new Error('The update holds a file that does not belong in it.');
      fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data);
    }
    if (about(part)?.version !== u.version) { fs.rmSync(part, { recursive: true, force: true }); throw new Error('The update is not complete, so it was thrown away.'); }
    fs.rmSync(to, { recursive: true, force: true }); fs.renameSync(part, to); this.settings.set('version', null); this.found = null; this.tidy(); return u.version;
  }
}
