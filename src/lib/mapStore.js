import { deflateSync, inflateSync, strFromU8, strToU8 } from 'three/examples/jsm/libs/fflate.module.js';

// Base44 refuses any one field over 20,000 letters and a record over 100 KB, so a map
// too big for one field (a large, detailed floorplan or landmass) is kept in one of these ways:
//   up to 76,000  spread over canvas_data and three more fields of the same record, in one save:
//                 canvas_data: "#in-parts:<whole length>:<first part>", canvas_data_2 … canvas_data_4: the rest
//   more          zipped, in pieces (MapPart records) that canvas_data points at: "mparts:<id>,<id>,…"
//                 New pieces are stored before the map points at them and old ones removed after,
//                 so a failed save keeps the last good map.
// All reads and saves of WorldMap go through here (see base44Client), so the
// rest of the app always sees the whole map.
const MORE = ['canvas_data_2', 'canvas_data_3', 'canvas_data_4'], MARK = '#in-parts:', PARTS = 'mparts:', PIECE = 19000, ONE = 19500, FIELDS = PIECE * (MORE.length + 1);
const idsOf = (v) => (typeof v === 'string' && v.startsWith(PARTS) ? v.slice(PARTS.length).split(',').filter(Boolean) : []);
const isLong = (s) => typeof s === 'string' && s.length > ONE;

const pack = (text) => { const u = deflateSync(strToU8(text), { level: 9 }); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const unpack = (s) => strFromU8(inflateSync(Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0))));
const some = async (list, n, fn) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(...(await Promise.all(list.slice(i, i + n).map(fn)))); return out; };
const spreadOut = (s) => { const out = { canvas_data: `${MARK}${s.length}:${s.slice(0, PIECE)}` }; MORE.forEach((k, i) => { out[k] = s.slice(PIECE * (i + 1), PIECE * (i + 2)); }); return out; };
// a spread one, put together again; null if a part of it didn't come
const gather = (r) => { const s = r.canvas_data, at = s.indexOf(':', MARK.length), all = s.slice(at + 1) + MORE.map((k) => r[k] || '').join(''); return all.length === +s.slice(MARK.length, at) ? all : null; };

const cache = new Map(); // "mparts:…" → the whole map
const remember = (value, text) => { cache.delete(value); cache.set(value, text); if (cache.size > 40) cache.delete(cache.keys().next().value); };

export function wrapMaps(maps, parts) {
  const how = new Map();    // map id → how it is stored, as last seen: '' whole, MARK spread, or "mparts:…"
  const broken = new Set(); // maps a part of which didn't arrive: never saved over
  let ready = false;        // the server is known to keep the extra fields
  const drop = (ids) => some(ids, 4, (id) => parts().delete(id).catch(() => {}));

  async function piecesOf(mapIds) {
    const found = new Map();
    for (let i = 0; i < mapIds.length; i += 20) {
      let cursor = null;
      do {
        const page = await parts().filter({ map_id: { $in: mapIds.slice(i, i + 20) } }, { limit: 50, ...(cursor ? { cursor } : {}) });
        for (const p of page.items) found.set(p.id, p.data);
        cursor = page.has_more ? page.next_cursor : null;
      } while (cursor);
    }
    return found;
  }

  // Puts the whole map back into records read from the server. One that can't be is marked
  // `drawing_missing` (and left out), so the others still open.
  async function expand(recs) {
    const need = recs.filter((r) => idsOf(r?.canvas_data).length && !cache.has(r.canvas_data));
    if (need.length) {
      const found = await piecesOf([...new Set(need.map((r) => r.id))]).catch((err) => { console.error('The pieces of a large map did not load', err); return new Map(); });
      for (const r of need) { const ids = idsOf(r.canvas_data); if (ids.every((id) => found.has(id))) try { remember(r.canvas_data, unpack(ids.map((id) => found.get(id)).join(''))); } catch (err) { console.error('A large map could not be read', r.id, err); } }
    }
    for (const r of recs) {
      if (!r || typeof r !== 'object') continue; const s = r.canvas_data, id = r.id;
      if (typeof s === 'string' || s === null) {
        let whole = s; const spread = !!s && s.startsWith(MARK), pieces = !!s && s.startsWith(PARTS); if (spread) { ready = true; whole = gather(r); } else if (pieces) whole = cache.get(s) ?? null;
        if (id) { how.set(id, spread ? MARK : pieces ? s : ''); if ((spread || pieces) && whole === null) broken.add(id); else broken.delete(id); }
        if ((spread || pieces) && whole === null) { console.error('Part of this map did not arrive', id); r.canvas_data = ''; r.drawing_missing = true; } else r.canvas_data = whole;
      }
      for (const k of MORE) delete r[k];
    }
    return recs;
  }
  const expandResult = async (res) => { if (Array.isArray(res)) await expand(res); else if (Array.isArray(res?.items)) await expand(res.items); else if (res && typeof res === 'object') await expand([res]); return res; };
  const has = async (id, back, want) => { const r = back && 'id' in back ? back : await maps().get(id); return Object.keys(want).every((k) => (r[k] || '') === want[k]); };

  async function store(id, s) { // → pieces of a very large one, stored: what canvas_data is to say
    const z = pack(s), chunks = []; for (let i = 0; i < z.length; i += PIECE) chunks.push(z.slice(i, i + PIECE));
    const ids = [];
    try { for (let i = 0; i < chunks.length; i += 8) { const made = await parts().bulkCreate(chunks.slice(i, i + 8).map((data) => ({ map_id: id, data }))); for (const c of chunks.slice(i, i + 8)) { const m = made.findIndex((q) => q && q.data === c); if (m < 0) throw new Error('a piece of the map was not kept'); ids.push(made.splice(m, 1)[0].id); } } } catch (err) { drop(ids); throw err; }
    return { value: PARTS + ids.join(','), ids };
  }

  async function update(id, data) {
    const s = data?.canvas_data; if (typeof s !== 'string') return expandResult(await maps().update(id, data));
    if (broken.has(id)) throw new Error('Part of this map never arrived, so it is not saved over. Please reload the page.');
    const large = s.length > FIELDS; let was = how.get(id); if (was === undefined || large || idsOf(was).length) was = (await maps().get(id).catch(() => null))?.canvas_data || '';
    const none = Object.fromEntries(MORE.map((k) => [k, ''])), clear = was.startsWith(MARK) ? none : {}; let send = { ...data, ...clear }, ids = [];
    if (large) { const q = await store(id, s); ids = q.ids; send.canvas_data = q.value; remember(q.value, s); }
    else if (isLong(s)) {
      const all = spreadOut(s), { canvas_data: _first, ...more } = all;
      // The first time, the extra fields go alone: they mean nothing until canvas_data says so, so nothing is lost if the server doesn't know them yet.
      if (!ready) { if (!was.startsWith(MARK) && !(await has(id, await maps().update(id, more), more))) throw new Error('the server did not keep the extra parts (Publish needed?)'); ready = true; }
      send = { ...data, ...all };
    }
    let back; try { back = await maps().update(id, send); } catch (err) { drop(ids); throw err; }
    if (isLong(s) && back && 'id' in back && !(await has(id, back, large ? { canvas_data: send.canvas_data } : spreadOut(s)))) throw new Error('the server did not keep the whole map');
    how.set(id, large ? send.canvas_data : isLong(s) ? MARK : ''); const now = new Set(ids); drop(idsOf(was).filter((x) => !now.has(x)));
    return expandResult(back);
  }
  async function create(data) {
    if (!isLong(data?.canvas_data)) return expandResult(await maps().create(data));
    const { canvas_data, ...rest } = data, made = await maps().create(rest); how.set(made.id, '');
    try { return { ...made, ...(await update(made.id, { canvas_data })), canvas_data }; } catch (err) { await maps().delete(made.id).catch(() => {}); throw err; }
  }

  const fields = (f) => (Array.isArray(f) && f.includes('canvas_data') ? [...f, ...MORE] : f);
  const args = (a) => (a[0] && typeof a[0] === 'object' ? [{ ...a[0], ...(a[0].fields ? { fields: fields(a[0].fields) } : {}) }] : a.length > 3 ? [a[0], a[1], a[2], fields(a[3])] : a);
  const own = {
    async get(id) { const r = await expandResult(await maps().get(id)); if (r?.drawing_missing) throw new Error(`Part of the map “${r.name || 'Untitled'}” could not be loaded. Check your connection and try again.`); return r; },
    async list(...a) { return expandResult(await maps().list(...args(a))); },
    async filter(q, ...a) { return expandResult(await maps().filter(q, ...args(a))); },
    create, update,
    async bulkCreate(list) { return list.some((d) => isLong(d.canvas_data)) ? some(list, 3, create) : expandResult(await maps().bulkCreate(list)); },
    async bulkUpdate(list) {
      const drawn = list.filter((d) => 'canvas_data' in d), rest = list.filter((d) => !('canvas_data' in d));
      const done = await some(drawn, 3, ({ id, ...d }) => update(id, d)), others = rest.length ? await maps().bulkUpdate(rest) : [];
      return [...done, ...(Array.isArray(others) ? await expand(others) : [])];
    },
    async delete(id) { const res = await maps().delete(id); if (idsOf(how.get(id)).length || !how.has(id)) parts().deleteMany({ map_id: id }).catch(() => {}); return res; },
    async deleteMany(q) { // (their pieces go too)
      const held = (await maps().filter(q, undefined, 5000, 0, ['id', 'canvas_data']).catch(() => [])).filter((r) => idsOf(r.canvas_data).length).map((r) => r.id);
      const res = await maps().deleteMany(q); for (let i = 0; i < held.length; i += 50) await parts().deleteMany({ map_id: { $in: held.slice(i, i + 50) } }).catch(() => {}); return res;
    },
    subscribe(cb) {
      return maps().subscribe((ev) => {
        const d = ev?.data, s = d?.canvas_data; if (!d || typeof s !== 'string') { cb(ev); return; }
        // news of a change leaves long fields empty: then the drawing is left out, and whoever needs it asks for it
        if (s.startsWith(MARK)) { const whole = gather(d), rest = { ...d }; for (const k of MORE) delete rest[k]; cb({ ...ev, data: { ...rest, canvas_data: whole ?? '', ...(whole === null ? { _oversize: true } : {}) } }); return; }
        if (s.startsWith(PARTS)) { cb({ ...ev, data: { ...d, canvas_data: cache.get(s) ?? '', ...(cache.has(s) ? {} : { _oversize: true }) } }); return; }
        cb(ev);
      });
    },
  };
  return new Proxy(own, { get: (t, k) => (k in t ? t[k] : maps()[k]) });
}
