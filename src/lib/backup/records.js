// Everything an account holds, read for a backup or to compare one with it.
import { base44 } from '@/api/base44Client';
import { UNIVERSE_PARTS } from '@/lib/universeParts';
import { isStored, readLong } from '@/lib/longText';
import { ownerOf, universeOf } from '@/lib/room/officeRef';

// Not tied to one universe
const SHARED = ['CharacterAsset', 'LoreCategory', 'ResourceCategory', 'RecipeTemplate', 'SpaceTemplate', 'CustomTheme', 'DocumentFormat', 'SavedHouse'];
// All that a backup holds, in an order where most things come after what they point at.
// Left out on purpose: MapPart and DocumentPart (pieces of large maps and documents, which are
// saved whole here), RestoredRecords, User and AppSetting, and SharedCard and
// CommunityReport (the community page: only the server reads those, and each shared card is a copy of a lore card). (A new entity belongs in one of these lists.)
export const TYPES = ['Universe', ...UNIVERSE_PARTS.map(([t]) => t), ...SHARED];
const EVERYONES = ['GalaxyTemplate', 'MapTemplate', 'SpaceTemplate', 'WorldTemplate']; // until 27 December 2026 the server also showed other people's…
const BY_PLANET = ['MapLabel', 'Road', 'TradeRoute']; // …and these too, so they are asked for by planet
const PAGE = { WorldMap: 40, SavedHouse: 40, Document: 60, MapTemplate: 60, GalaxyTemplate: 60, LoreEntry: 250 }; // the ones with long texts, fewer at a time
export const LONG = ['body', 'sheet_data', 'text_content', 'annotations']; // a document's texts

const NAMES = {
  Universe: ['universe', 'universes'], World: ['planet or other body', 'planets and other bodies'], LoreEntry: ['lore card', 'lore cards'], WorldMap: ['map', 'maps'], MapPin: ['map pin', 'map pins'],
  TimelineEvent: ['timeline event', 'timeline events'], TradeGood: ['resource', 'resources'], TradeRoute: ['trade route', 'trade routes'], TradePrice: ['price', 'prices'], Recipe: ['recipe', 'recipes'], Career: ['career', 'careers'], Taxon: ['taxon', 'taxa'],
  Document: ['document', 'documents'], BookSeries: ['series plan', 'series plans'], Mislead: ['mislead', 'misleads'], Language: ['language', 'languages'], Lexeme: ['word', 'words'], MediaAsset: ['picture in the library', 'pictures in the library'], SolarSystem: ['solar system', 'solar systems'], Galaxy: ['galaxy', 'galaxies'],
  Era: ['era', 'eras'], River: ['river', 'rivers'], Road: ['road', 'roads'], Territory: ['border', 'borders'], SavedHouse: ['saved building', 'saved buildings'], Board: ['board', 'boards'], CharacterAsset: ['3D model', '3D models'],
};
export const nameOf = (type, n = 2) => (NAMES[type] || ['other thing', 'other things'])[n === 1 ? 0 : 1];
export const isNamed = (type) => type in NAMES;
export const count = (recs) => Object.values(recs).reduce((n, l) => n + l.length, 0);

// ── talking to the server ──
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const codeOf = (err) => err?.status || err?.response?.status || 0;
// Reading is tried again after any slip; writing only when the server says it did nothing yet (429).
export async function steady(fn, reading = false) {
  for (let go = 0; ; go++) {
    try { return await fn(); } catch (err) { const code = codeOf(err); if (go >= 5 || !(code === 429 || (reading && ![400, 401, 403, 404].includes(code)))) throw err; await wait(700 * 2 ** go); }
  }
}
export async function pool(list, width, fn) { const queue = [...list]; await Promise.all(Array.from({ length: width }, async () => { while (queue.length) await fn(queue.shift()); })); }

export const readAll = async (type, query, onPage) => {
  const out = new Map(); let cursor = null;
  do {
    const page = await steady(() => base44.entities[type].filter(query, { limit: PAGE[type] || 500, ...(cursor ? { cursor } : {}) }), true);
    for (const r of page.items) out.set(r.id, r); onPage?.(page.items.length); cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  return [...out.values()];
};

// → { recs: { LoreEntry: […], … }, problems: [text…], me }. Long documents and large maps come whole.
export async function readAccount(onStep = () => {}) {
  const me = await steady(() => base44.auth.me(), true), recs = Object.fromEntries(TYPES.map((t) => [t, []])), problems = []; let found = 0, done = 0;
  const low = (s) => String(s || '').toLowerCase(), mine = (r) => (r.created_by ? low(r.created_by) === low(me.email) : !r.created_by_id || !me.id || r.created_by_id === me.id);
  const got = (n) => { found += n; onStep({ done, total: TYPES.length, found }); };
  const read = async (type, queries) => {
    try { const lists = []; for (const q of queries) lists.push(await readAll(type, q, got)); recs[type] = [...new Map(lists.flat().filter(mine).map((r) => [r.id, r])).values()].sort((a, b) => (String(a.created_date) < String(b.created_date) ? -1 : String(a.created_date) > String(b.created_date) ? 1 : 0)); }
    catch (err) { if (codeOf(err) !== 404) throw err; console.warn('No such kind of record here yet', type); }
    done += 1; got(0);
  };
  await pool(TYPES.filter((t) => !BY_PLANET.includes(t)), 4, (t) => read(t, [EVERYONES.includes(t) ? { created_by: me.email } : {}]));
  const worlds = [...recs.Universe.map((u) => ownerOf(u.id)), ...recs.World.map((w) => w.id)], byPlanet = []; for (let i = 0; i < worlds.length; i += 100) byPlanet.push({ world_id: { $in: worlds.slice(i, i + 100) } });
  await pool(BY_PLANET, 3, (t) => read(t, byPlanet));
  for (const m of recs.WorldMap) if (m.drawing_missing) problems.push(`Part of the map “${m.name || 'Untitled'}” could not be read.`);
  await pool(recs.Document.filter((d) => LONG.some((f) => isStored(d[f]))), 4, async (d) => {
    for (const f of LONG) if (isStored(d[f])) try { d[f] = await steady(() => readLong({ ...d }, f), true); } catch (err) { console.error('Document text', d.id, f, err); d[f] = ''; d.text_missing = true; problems.push(`Part of the document “${d.title || 'Untitled'}” could not be read.`); }
  });
  return { recs, problems, me };
}

// ── which universe a record is part of ('' when it is shared by all of them) ──
export function universeFinder(recs) {
  const at = Object.fromEntries(['Universe', 'World', 'WorldMap', 'Language', 'WritingSystem', 'Document', 'Board', 'FamilyBoard'].map((t) => [t, new Map((recs[t] || []).map((r) => [r.id, r]))]));
  const find = (type, r, deep = 0) => {
    if (!r || deep > 4) return ''; if (type === 'Universe') return r.id; if (r.universe_id && at.Universe.has(r.universe_id)) return r.universe_id; const own = universeOf(r.world_id); if (own && at.Universe.has(own)) return own;
    for (const [key, of] of [['world_id', 'World'], ['map_id', 'WorldMap'], ['language_id', 'Language'], ['writing_system_id', 'WritingSystem'], ['document_id', 'Document']]) if (r[key] && at[of].has(r[key])) return find(of, at[of].get(r[key]), deep + 1);
    const b = String(r.board_id || '').split(':').pop(); if (b) { if (at.Universe.has(b)) return b; for (const of of ['World', 'Board', 'FamilyBoard']) if (at[of].has(b)) return find(of, at[of].get(b), deep + 1); }
    return '';
  };
  return find;
}
