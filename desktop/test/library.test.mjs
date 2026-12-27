// The library and the updater, without any window.  node test/library.test.mjs
import { zipSync, strToU8 } from 'fflate';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Library, ME } from '../main/library.js';
import { SHELL, Updates, counted, newer } from '../main/updates.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gol-')); let bad = 0;
const ok = (what, is) => { console.log(is ? 'ok  ' : 'BAD ', what); if (!is) bad += 1; };
const fails = async (what, fn, re) => { try { await fn(); ok(`${what} (nothing was refused)`, false); } catch (err) { ok(`${what}: ${err.message}`, re.test(err.message)); } };
const P = (rows) => rows.map((r) => JSON.parse(r));

const lib = new Library(path.join(dir, 'lib'), { Card: { ids: ['world_id'], defaults: { size: 1, on: true } } });
const a = JSON.parse(lib.create('Card', { name: 'Aria', world_id: 'w1', on: false, id: 'mine', created_by: 'x' }));
ok('ids like the online ones, own fields not taken over', /^[0-9a-f]{24}$/.test(a.id) && a.created_by === ME && a.size === 1 && a.on === false);
lib.createMany('Card', [{ name: 'Bram', world_id: 'w1' }, { name: 'Čeda', world_id: 'w2', size: 7 }, { name: 'dora', world_id: null, note: "it's \"quoted\" 🐉" }]);
const names = (q, o) => P(lib.find('Card', { q, ...o })).map((r) => r.name).join();
ok('equal', names({ world_id: 'w1' }) === 'Aria,Bram'); ok('in, with nothing in the list', names({ world_id: { $in: ['w2', null] } }) === 'Čeda,dora' && names({ world_id: { $in: [] } }) === '');
ok('null finds missing', names({ world_id: null }) === 'dora'); ok('yes and no', names({ on: false }) === 'Aria'); ok('or', names({ $or: [{ name: 'Aria' }, { size: 7 }] }) === 'Aria,Čeda');
ok('text search', names({ name: { $regex: 'AR', $options: 'i' } }) === 'Aria'); ok('not', names({ world_id: { $ne: 'w1' } }) === 'Čeda,dora' && names({ world_id: { $nin: ['w1'] } }) === 'Čeda,dora'); ok('more than', names({ size: { $gte: 7 } }) === 'Čeda');
ok('order, limit, skip', names({}, { sort: '-name' }) === 'Čeda,dora,Bram,Aria' && names({}, { sort: 'name', limit: 1, skip: 1 }) === 'Bram');
ok('chosen fields', JSON.stringify(P(lib.find('Card', { q: { name: 'Aria' }, only: ['name'] }))[0]) === JSON.stringify({ id: a.id, name: 'Aria' }));
let cur = null, all = [], turns = 0; do { const p = lib.page('Card', { q: {}, limit: 3, ...(cur ? { cursor: cur } : { sort: '-name' }) }); all.push(...P(p.rows)); cur = p.next; turns++; } while (cur); ok('page by page keeps its order', turns === 2 && all.map((r) => r.name).join() === 'Čeda,dora,Bram,Aria');
await fails('names that are code', () => lib.find('Card', { q: { "x') OR 1=1 --": 1 } }), /Unknown field/); await fails('kinds that are code', () => lib.find('x"; drop', {}), /Unknown kind/); await fails('delete everything by mistake', () => lib.removeWhere('Card', {}), /Nothing was named/);
await fails('all or nothing', () => lib.updateEach('Card', [{ id: a.id, name: 'changed' }, { id: 'nobody', name: 'x' }]), /Not found/); ok('  and the first is as it was', JSON.parse(lib.get('Card', a.id)).name === 'Aria');
lib.updateWhere('Card', { world_id: 'w1' }, { $set: { size: 3 } }); ok('update many', names({ size: 3 }) === 'Aria,Bram');
lib.setMe({ map_settings: { units: 'km' }, role: 'x' }); ok('settings', lib.me().map_settings.units === 'km' && lib.me().role === 'admin');
ok('file names', lib.fileAt(a.id, '..') === null && lib.fileAt('../../etc', 'x') === null && lib.fileAt(a.id, 'a/b') === null && lib.newFile('../../é vil?.png').at.endsWith('_%C3%A9_vil_.png'));
const copy = await lib.keepSafe(); lib.removeWhere('Card', { world_id: 'w1' }); ok('gone', names({}) === 'Čeda,dora'); await lib.goBack(copy); ok('back from a safety copy', names({}, { sort: 'name' }) === 'Aria,Bram,dora,Čeda'.split(',').sort().join()); ok('  which can be undone', lib.safetyCopies().some((c) => c.name.includes('before going back')));
await fails('a copy that isn’t one', () => lib.goBack('../library.db'), /no longer there/);
const t0 = performance.now(); lib.createMany('Card', Array.from({ length: 20000 }, (_, i) => ({ name: `n${i}`, world_id: `w${i % 200}`, text: 'x'.repeat(300) }))); const t1 = performance.now(); for (let i = 0; i < 200; i++) lib.find('Card', { q: { world_id: `w${i}` }, sort: 'name' }); const t2 = performance.now(); console.log(`     20,000 records in ${Math.round(t1 - t0)} ms; 200 questions in ${Math.round(t2 - t1)} ms`); ok('quick enough', t1 - t0 < 4000 && t2 - t1 < 1500);
lib.close(); const again = new Library(path.join(dir, 'lib'), {}); ok('still there after closing', again.count('Card') === 20004); again.close();

// ---------- updates, from a stand-in for GitHub ----------
const app = (v, more = {}) => Buffer.from(zipSync({ 'index.html': strToU8(`<h1>${v}</h1>`), 'version.json': strToU8(JSON.stringify({ version: v, shell: 1 })), 'assets/a.js': strToU8('1'), ...more }));
let rel = null; const srv = http.createServer((q, s) => { if (q.url === '/repos/test/downloads/releases/latest') { if (!rel) { s.writeHead(404); s.end('{}'); return; } s.end(JSON.stringify({ assets: ['update.json', rel.file].map((name) => ({ name, browser_download_url: `${rel.from || at}/test/downloads/releases/download/v/${name}` })) })); } else if (q.url.endsWith('update.json')) s.end(JSON.stringify(rel)); else s.end(rel.zip); }); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const at = `http://127.0.0.1:${srv.address().port}`;
const release = (v, zip = app(v), more = {}) => { rel = { version: v, shell: 1, file: 'app.zip', size: zip.length, sha256: createHash('sha256').update(zip).digest('hex'), notes: 'New things', zip, ...more }; };
const bundled = path.join(dir, 'content'); fs.mkdirSync(bundled); for (const [n, d] of [['index.html', 'x'], ['version.json', '{"version":"1.0.0","shell":1}']]) fs.writeFileSync(path.join(bundled, n), d);
const kept = {}, settings = { get: (k) => kept[k], set: (k, v) => { kept[k] = v; } }, make = (more) => new Updates({ bundled, dir: path.join(dir, 'versions'), repo: 'test/downloads', get: fetch, api: at, pages: at, settings, ...more }), up = make();
ok('0.0.9 comes after 1.0.8', counted('0.0.9') === '1.0.9' && newer(counted('0.0.9'), '1.0.8') && newer(counted('0.0.10'), counted('0.0.9')) && newer(counted('1.0.0'), counted('0.9.9')));
ok('versions compare as numbers', newer('1.10.0', '1.9.9') && !newer('1.0.0', '1.0.0') && !newer('1.9.0', '2.0.0'));
ok('nowhere to look', (await make({ repo: null }).check()).state === 'nowhere' && (await up.check()).state === 'nowhere'); ok('offline', (await make({ api: 'http://127.0.0.1:9' }).check()).state === 'offline');
release('1.0.0'); ok('nothing newer', (await up.check()).state === 'latest'); release('0.9.0'); ok('never older', (await up.check()).state === 'latest');
release('1.1.0'); const c = await up.check(); ok('an update', c.state === 'ready' && c.notes === 'New things'); let steps = 0; await up.install(() => { steps += 1; }); ok('installed', up.current().version === '1.1.0' && steps > 0 && fs.existsSync(path.join(up.current().dir, 'assets/a.js')));
release('1.2.0', undefined, { sha256: '0'.repeat(64) }); await up.check(); await fails('changed on the way', () => up.install(), /did not arrive whole/); release('1.2.0', undefined, { size: 9 }); await up.check(); await fails('longer than it should be', () => up.install(), /not what was expected/);
release('1.2.0', app('1.2.0', { '../../escaped.txt': strToU8('x') })); await up.check(); await fails('a file outside its folder', () => up.install(), /does not belong/); ok('  and none was written', !fs.existsSync(path.join(dir, 'escaped.txt')));
release('1.2.0', app('9.9.9')); await up.check(); await fails('another version inside', () => up.install(), /not complete/); release('1.2.0', undefined, { from: 'http://elsewhere.test' }); ok('from somewhere else', (await up.check()).state === 'failed');
release('2.0.0', undefined, { shell: SHELL + 1 }); ok('needs a new installer', (await up.check()).state === 'installer'); await fails('  so it can’t be put in place', () => up.install(), /no update/);
ok('still on the good one', make().current().version === '1.1.0'); up.use('1.0.0'); ok('back a version', make().current().version === '1.0.0'); release('1.2.0'); await up.check(); await up.install(); ok('an update moves on again', up.current().version === '1.2.0' && up.versions().length === 3);
srv.close(); fs.rmSync(dir, { recursive: true, force: true }); console.log(bad ? `${bad} BAD` : 'all ok'); process.exit(bad ? 1 : 0);
