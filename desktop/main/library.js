// The library on this computer: one database file for every record, a folder of uploaded files,
// and safety copies of the database. It answers the same questions the online app asks its server.
import { DatabaseSync, backup } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const ME = 'you@this.computer'; // nobody signs in here; records still say whose they are
const KEEP = 10; // safety copies
const oops = (status, message) => Object.assign(new Error(message), { status });
const newId = () => Math.floor(Date.now() / 1000).toString(16).padStart(8, '0') + randomBytes(8).toString('hex'); // 24 hex letters, as online
const OWN = ['id', 'created_date', 'updated_date', 'created_by', 'created_by_id', 'app_id', 'entity_name', 'is_sample'];
const without = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => !OWN.includes(k)));
const NAME = /^[A-Za-z]\w{0,63}$/, FIELD = /^\w{1,64}$/;
const COLUMN = { id: 'id', created_date: 'created', updated_date: 'updated' };
const column = (f) => { if (!FIELD.test(f)) throw oops(400, `Unknown field “${f}”`); return COLUMN[f] || `json_extract(d,'$.${f}')`; };
const plain = (v) => { if (typeof v === 'boolean') return +v; if (v !== null && typeof v === 'object') throw oops(400, 'Cannot look for that kind of value'); return v; };

// A question such as { world_id: { $in: […] }, $or: […] } as a WHERE, with its values
function where(q) {
  const out = [], vals = [];
  const add = (sql, ...v) => { out.push(sql); vals.push(...v.map(plain)); };
  for (const [f, v] of Object.entries(q || {})) {
    if (f === '$or' || f === '$and') { const each = v.map(where); if (!each.length) throw oops(400, `${f} needs something to look for`); out.push(`(${each.map((e) => e.sql).join(f === '$or' ? ' OR ' : ' AND ')})`); each.forEach((e) => vals.push(...e.vals)); continue; }
    const c = column(f);
    if (v === null || typeof v !== 'object') { if (v === null) add(`${c} IS NULL`); else add(`${c} = ?`, v); continue; }
    for (const [op, x] of Object.entries(v)) {
      if (op === '$in' || op === '$nin') { const list = x.filter((y) => y !== null), none = list.length < x.length, inside = `(${list.length ? `${c} IN (${list.map(() => '?').join(',')})` : '0'}${none ? ` OR ${c} IS NULL` : ''})`; if (op === '$in') add(inside, ...list); else add(`NOT ifnull(${inside},0)`, ...list); }
      else if (op === '$ne') { if (x === null) add(`${c} IS NOT NULL`); else add(`${c} IS NOT ?`, x); }
      else if (op === '$eq') { if (x === null) add(`${c} IS NULL`); else add(`${c} = ?`, x); }
      else if (['$gt', '$gte', '$lt', '$lte'].includes(op)) add(`${c} ${{ $gt: '>', $gte: '>=', $lt: '<', $lte: '<=' }[op]} ?`, x);
      else if (op === '$exists') add(`${c} IS ${x ? 'NOT ' : ''}NULL`);
      else if (op === '$regex') add(`rx(${c}, ?, ?)`, String(x), String(v.$options || ''));
      else if (op !== '$options') throw oops(400, `Unknown question “${op}”`);
    }
  }
  return { sql: out.length ? out.join(' AND ') : '1', vals };
}

export class Library {
  // fields: { World: { ids: ['universe_id', …], defaults: { … } } }, from the app's own list of kinds of record
  constructor(dir, fields = {}) {
    this.dir = dir; this.fields = fields; this.files = path.join(dir, 'files'); this.copies = path.join(dir, 'safety copies'); this.file = path.join(dir, 'library.db');
    for (const d of [dir, this.files, this.copies]) fs.mkdirSync(d, { recursive: true });
    this.open();
  }

  open() {
    const db = this.db = new DatabaseSync(this.file); this.known = new Set(); this.ready = new Map();
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS kept (k TEXT PRIMARY KEY, v TEXT)');
    const seen = new Map(); db.function('rx', { deterministic: true }, (text, re, opts) => { const key = `${opts}/${re}`; if (!seen.has(key)) { if (seen.size > 50) seen.clear(); seen.set(key, new RegExp(re, opts.replace(/[^ims]/g, ''))); } return typeof text === 'string' && seen.get(key).test(text) ? 1 : 0; });
  }

  close() { try { this.db.close(); } catch { /* closed already */ } }
  // The same question is asked often: its reading is kept
  ask(sql) { let s = this.ready.get(sql); if (!s) { if (this.ready.size > 300) this.ready.clear(); s = this.db.prepare(sql); this.ready.set(sql, s); } return s; }

  table(type) {
    if (!NAME.test(type)) throw oops(400, `Unknown kind of record “${type}”`); const t = `"r_${type}"`;
    if (!this.known.has(type)) {
      this.db.exec(`CREATE TABLE IF NOT EXISTS ${t} (n INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, created TEXT NOT NULL, updated TEXT NOT NULL, d TEXT NOT NULL)`);
      for (const f of this.fields[type]?.ids || []) this.db.exec(`CREATE INDEX IF NOT EXISTS "i_${type}_${f}" ON ${t} (${column(f)})`);
      this.known.add(type);
    }
    return t;
  }

  all(fn) { this.db.exec('BEGIN IMMEDIATE'); try { const out = fn(); this.db.exec('COMMIT'); return out; } catch (err) { this.db.exec('ROLLBACK'); throw err; } }

  // → the records as JSON text, just as they are kept
  find(type, { q, sort, limit, skip = 0, only } = {}) {
    const t = this.table(type), w = where(q), down = String(sort || '').startsWith('-'), f = String(sort || '').replace(/^[-+]/, ''), way = down ? 'DESC' : 'ASC';
    const rows = this.ask(`SELECT d FROM ${t} WHERE ${w.sql} ORDER BY ${f ? `${column(f)} ${way}, ` : ''}n ${way} LIMIT ? OFFSET ?`).all(...w.vals, limit > 0 ? Math.floor(limit) : -1, Math.max(0, Math.floor(skip) || 0)).map((r) => r.d);
    return only?.length ? rows.map((d) => { const r = JSON.parse(d); return JSON.stringify(Object.fromEntries(['id', ...only].filter((k) => k in r).map((k) => [k, r[k]]))); }) : rows;
  }
  // A long list a page at a time. The bookmark remembers the order too.
  page(type, { q, sort, limit = 50, cursor, only } = {}) {
    let at = { o: 0, s: sort || '' }; if (cursor) try { at = JSON.parse(cursor); } catch { throw oops(400, 'Unknown bookmark'); }
    const size = Math.max(1, Math.min(5000, limit)), rows = this.find(type, { q, sort: at.s, limit: size + 1, skip: at.o, only }), more = rows.length > size;
    return { rows: rows.slice(0, size), more, next: more ? JSON.stringify({ o: at.o + size, s: at.s }) : null };
  }
  get(type, id) { const r = this.ask(`SELECT d FROM ${this.table(type)} WHERE id = ?`).get(String(id)); if (!r) throw oops(404, 'Not found'); return r.d; }

  put(type, data) {
    const now = new Date().toISOString(), id = newId(), d = JSON.stringify({ ...this.fields[type]?.defaults, ...without(data), id, created_date: now, updated_date: now, created_by: ME });
    this.ask(`INSERT INTO ${this.table(type)} (id, created, updated, d) VALUES (?, ?, ?, ?)`).run(id, now, now, d); return d;
  }
  change(type, id, patch) {
    const was = JSON.parse(this.get(type, id)), now = new Date().toISOString(), d = JSON.stringify({ ...was, ...without(patch), updated_date: now });
    this.ask(`UPDATE ${this.table(type)} SET updated = ?, d = ? WHERE id = ?`).run(now, d, String(id)); return d;
  }
  create(type, data) { this.table(type); return this.put(type, data); }
  update(type, id, patch) { this.table(type); return this.change(type, id, patch); }
  createMany(type, list) { this.table(type); return this.all(() => list.map((x) => this.put(type, x))); }
  updateEach(type, list) { this.table(type); return this.all(() => list.map(({ id, ...x }) => this.change(type, id, x))); }
  updateWhere(type, q, patch) {
    for (const k of Object.keys(patch || {})) if (k.startsWith('$') && k !== '$set') throw oops(400, `Unknown change “${k}”`);
    const t = this.table(type), w = this.some(q), ids = this.ask(`SELECT id FROM ${t} WHERE ${w.sql}`).all(...w.vals).map((r) => r.id); return this.all(() => ids.map((id) => this.change(type, id, patch.$set || patch)));
  }
  remove(type, id) { return Number(this.ask(`DELETE FROM ${this.table(type)} WHERE id = ?`).run(String(id)).changes); }
  removeWhere(type, q) { const t = this.table(type), w = this.some(q); return Number(this.ask(`DELETE FROM ${t} WHERE ${w.sql}`).run(...w.vals).changes); }
  some(q) { if (!q || !Object.keys(q).length) throw oops(400, 'Which ones? Nothing was named, so nothing was changed.'); return where(q); } // (never everything by mistake)

  me() { const r = this.ask("SELECT v FROM kept WHERE k = 'me'").get(); return { full_name: 'You', ...(r ? JSON.parse(r.v) : {}), id: 'me', email: ME, role: 'admin' }; }
  setMe(patch) { const next = { ...this.me(), ...without(patch) }; this.ask("INSERT INTO kept (k, v) VALUES ('me', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").run(JSON.stringify(next)); return this.me(); }

  // Uploaded files: files/<id>/<name>
  newFile(name) { const id = newId(), safe = String(name || 'file').normalize('NFC').replace(/[^\p{L}\p{N}._-]+/gu, '_').replace(/^\.+/, '').slice(-80) || 'file', dir = path.join(this.files, id); fs.mkdirSync(dir, { recursive: true }); return { file: path.join(dir, safe), at: `${id}/${encodeURIComponent(safe)}` }; }
  fileAt(id, name) { return /^[0-9a-f]{24}$/.test(id) && name && !/[\\/\0]/.test(name) && !/^\.+$/.test(name) ? path.join(this.files, id, name) : null; }

  count(type) { return this.ask(`SELECT count(*) c FROM ${this.table(type)}`).get().c; }
  size() { let n = 0; const add = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) add(p); else try { n += fs.statSync(p).size; } catch { /* just gone */ } } }; add(this.files); for (const s of ['', '-wal']) try { n += fs.statSync(this.file + s).size; } catch { /* none */ } return n; }

  // Safety copies hold every record. Uploaded files are never deleted, so a copy finds its own again.
  safetyCopies() { return fs.readdirSync(this.copies).filter((f) => /^library .*\.db$/.test(f)).map((name) => { const s = fs.statSync(path.join(this.copies, name)); return { name, when: s.mtimeMs, size: s.size }; }).sort((a, b) => b.when - a.when); }
  async keepSafe(why = '') {
    const d = new Date(), two = (n) => String(n).padStart(2, '0'), name = `library ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}.${two(d.getSeconds())}${why ? ` ${why}` : ''}.db`, to = path.join(this.copies, name), part = `${to}.part`;
    fs.rmSync(part, { force: true }); await backup(this.db, part); fs.renameSync(part, to);
    for (const old of this.safetyCopies().slice(KEEP)) fs.rmSync(path.join(this.copies, old.name), { force: true });
    return name;
  }
  async keepSafeDaily() { const last = this.safetyCopies()[0]; if (!last || Date.now() - last.when > 20 * 3600e3) return this.keepSafe(); return null; }
  // Goes back to a copy. What is here now is copied first, so this can be undone.
  async goBack(name) {
    const from = path.join(this.copies, path.basename(name)); if (!this.safetyCopies().some((c) => c.name === name)) throw oops(404, 'That copy is no longer there');
    const test = new DatabaseSync(from, { readOnly: true }); try { if (Object.values(test.prepare('PRAGMA quick_check').get())[0] !== 'ok') throw oops(400, 'That copy is damaged, so nothing was changed'); } finally { test.close(); }
    const held = `${this.file}.next`; fs.copyFileSync(from, held); // (making room for the new copy may drop the oldest)
    await this.keepSafe('before going back'); this.close(); for (const s of ['-wal', '-shm']) fs.rmSync(this.file + s, { force: true }); fs.renameSync(held, this.file); this.open();
  }
}
