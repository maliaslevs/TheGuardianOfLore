// The app can be open in several windows at once (or browser tabs, or a room's computer). Each tells
// the others what it has saved, so that a page showing the same thing can offer to show it anew.
// Maps and floorplans put such changes in by themselves (lib/planFeed.js, lib/mapStore.js).
const air = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('guardian-windows');
const WRITES = new Set(['create', 'update', 'delete', 'bulkCreate', 'bulkUpdate', 'updateMany', 'deleteMany']);
const PARENTS = ['world_id', 'universe_id', 'board_id', 'language_id', 'document_id'];

// What has been saved, in short: { name: the kind of record, type, ids, in: what they belong to, keys: what was changed (null: anything) }
export function newsOf(name, type, args, result) {
  const rows = (Array.isArray(result) ? result : [result]).filter((r) => r && typeof r === 'object'), given = Array.isArray(args[0]) ? args[0] : [];
  const ids = [...(typeof args[0] === 'string' ? [args[0]] : []), ...rows.map((r) => r.id), ...given.map((r) => r?.id)].filter(Boolean), from = [...rows, ...given, ...(typeof args[0] === 'string' ? [] : [args[0]])];
  return { name, type, ids: [...new Set(ids)].slice(0, 500), in: [...new Set(from.flatMap((r) => PARENTS.map((k) => r?.[k])).filter((v) => typeof v === 'string' && v))], keys: type === 'update' && args[1] ? Object.keys(args[1]) : null };
}

// The same records, but the other windows hear of every change.
export function telling(entities) {
  if (!air) return entities; const made = new Map();
  const heard = (name, e) => { const ways = new Map(); return new Proxy(e, { get: (t, way) => {
    const f = t[way]; if (typeof f !== 'function' || !WRITES.has(way)) return typeof f === 'function' ? f.bind(t) : f;
    if (!ways.has(way)) ways.set(way, async (...a) => { const r = await t[way](...a); try { air.postMessage(newsOf(name, way, a, r)); } catch { /* only news */ } return r; }); return ways.get(way);
  } }); };
  return new Proxy(entities, { get: (t, k) => { const e = t[k]; if (typeof k !== 'string' || !e || typeof e !== 'object') return e; if (made.get(k)?.of !== e) made.set(k, { of: e, as: heard(k, e) }); return made.get(k).as; } });
}

// What each page is made of. (none: it has nothing to show anew, or does so itself)
const LORE = ['LoreEntry'], DOCS = ['Document', 'DocumentFolder'], BOARDS = ['Board'], BOARD = ['Board', 'TimelineBoardCard', 'TimelineBoardLink'], TIMES = ['TimelineEvent', 'Era', 'TimelineStoryline'];
const PAGES = { lore: LORE, documents: DOCS, boards: BOARDS, timeline: TIMES, taxonomy: ['Taxon'], economy: ['TradeGood', 'Career', 'CareerGroup'], series: ['BookSeries', 'Mislead', 'Document'], registry: ['World', 'SolarSystem', 'Galaxy'], library: [...LORE, ...DOCS, ...BOARDS, 'Language', 'TradeGood'], home: ['World', ...LORE] };
const ONE = { lore: ['LoreEntry', 'card'], documents: ['Document', 'document'], boards: ['Board', 'board'], resource: ['TradeGood', 'resource'] };
const QUIET = new Set(['clock', 'room_design', 'office_room', 'careers_seeded', 'sea_seeded', 'sea_life', 'evolution_level_id', 'view_x', 'view_y', 'view_zoom', 'sort_order', 'order']); // (kept as one goes along)

// Does this news change what is on the page at `path`? → what to call it ('card', 'page'…), or null
export function changes(path, news) {
  const { name, ids = [], in: of = [], keys } = news || {}; if (!name || (keys?.length && keys.every((k) => QUIET.has(k)))) return null;
  const [, area, id, section, one] = path.split('/'), unsure = news.type?.startsWith('delete');
  if (area === '' || area === undefined) return name === 'Universe' ? 'page' : null;
  if (area === 'multiversal') return PAGES.library.includes(name) ? 'page' : null;
  if (area === 'language') return (name === 'Language' && ids.includes(id)) || (['Lexeme', 'Affix', 'WritingSystem'].includes(name) && of.includes(id)) ? 'language' : null;
  if (area !== 'world' && area !== 'universe') return null;
  if (section === 'settings') return (name === 'World' || name === 'Universe' ? ids.includes(id) : name === 'Calendar' && of.includes(id)) ? 'page' : null;
  if (one && ONE[section]) { const [kind, word] = ONE[section]; return (name === kind && ids.includes(one)) || (section === 'boards' && BOARD.includes(name) && of.includes(one)) ? word : null; }
  return PAGES[section]?.includes(name) && (of.includes(id) || (unsure && !of.length)) ? 'page' : null;
}

export const hearOthers = (f) => { if (!air) return () => {}; const on = (e) => f(e.data); air.addEventListener('message', on); return () => air.removeEventListener('message', on); };
