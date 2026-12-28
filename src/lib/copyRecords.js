// Everything on one planet, read whole and put back linked to one another:
// used by a planet's own backup (see worldBackup.js). Reading, linking and long
// texts work as in the backup of a whole account (see lib/backup).
import { base44 } from '@/api/base44Client';
import { relinker, through } from '@/lib/backup/links';
import { LONG, codeOf, pool, readAll, steady } from '@/lib/backup/records';
import { createDoc, isStored, readLong, saveDoc } from '@/lib/longText';
import { UNIVERSE_PARTS } from '@/lib/universeParts';

// set by the server, or by us while reading; never copied
const OWN = ['id', 'created_date', 'updated_date', 'created_by_id', 'created_by', 'is_sample', 'app_id', 'entity_name', 'is_deleted', 'deleted_date', 'environment', 'drawing_missing', 'text_missing'];
export const clean = (r) => Object.fromEntries(Object.entries(r).filter(([k, v]) => !OWN.includes(k) && !/^[_$]/.test(k) && v != null));

const when = (r) => String(r.created_date || '');
// Every record matching a query, oldest first so copies keep their order.
export async function everything(type, query) {
  try { return (await readAll(type, query)).sort((a, b) => (when(a) < when(b) ? -1 : when(a) > when(b) ? 1 : 0)); }
  catch (err) { if (codeOf(err) === 404) return []; throw err; } // a kind of record this app doesn't have yet
}

// ── what belongs to a planet ──
const OF_WORLD = [...UNIVERSE_PARTS.filter(([, by]) => typeof by === 'string' && by.includes('w')).map(([t]) => t), 'MapTemplate'];
// found through the record they are part of
const PARTS = [
  ['MapPin', 'map_id', 'WorldMap'], ['Lexeme', 'language_id', 'Language'], ['Affix', 'language_id', 'Language'], ['WritingSystem', 'language_id', 'Language'],
  ['WritingCharacter', 'writing_system_id', 'WritingSystem'], ['ConlangFont', 'writing_system_id', 'WritingSystem'],
  ['FamilyBoardCard', 'board_id', 'FamilyBoard'], ['FamilyBoardLink', 'board_id', 'FamilyBoard'],
];
// Copied in this order, so most links can be set as a record is made.
const ORDER = [...new Set([...UNIVERSE_PARTS.map(([t]) => t), 'MapTemplate'])];

// → { recs: { LoreEntry: […], WorldMap: […], … }, problems: [text…] }. Large maps and long documents come whole.
//   all: also the plans of series that none of its books are in (any more)
export async function gatherWorld(world, { all = false } = {}) {
  const recs = {}, seen = new Set(), problems = [];
  const add = (type, rows) => { const list = (recs[type] ||= []); for (const r of rows) if (!seen.has(`${type}:${r.id}`)) { seen.add(`${type}:${r.id}`); list.push(r); } };
  const get = async (type, query) => add(type, await everything(type, query));
  await pool(OF_WORLD, 5, (t) => get(t, { world_id: world.id }));
  // cards the planet's places have on a universe-wide board stay with the universe
  recs.TimelineBoardCard = recs.TimelineBoardCard.filter((r) => !String(r.board_id).startsWith('universe:'));
  for (const [type, field, of] of PARTS) { const from = (recs[of] || []).map((r) => r.id), some = []; for (let i = 0; i < from.length; i += 100) some.push(from.slice(i, i + 100)); await pool(some, 3, (ids) => get(type, { [field]: { $in: ids } })); }
  await pool([...new Set(recs.TimelineBoardCard.map((r) => r.board_id))], 5, (b) => get('TimelineBoardLink', { board_id: b }));
  if (recs.TimelineEvent.length && world.universe_id) {
    const events = new Set(recs.TimelineEvent.map((e) => e.id));
    add('CelestialSnapshot', (await everything('CelestialSnapshot', { universe_id: world.universe_id })).filter((s) => events.has(s.event_id)));
  }
  // Series belong to the universe: a planet takes along the plans and misleads of the books that are on it
  if (world.universe_id && (all || recs.Document.length)) {
    const [series, misleads] = await Promise.all(['BookSeries', 'Mislead'].map((t) => everything(t, { universe_id: world.universe_id })));
    const names = new Set(recs.Document.map((d) => String(d.series || '').trim()).filter(Boolean)), docs = new Set(recs.Document.map((d) => d.id));
    const mine = series.filter((s) => all || names.has(String(s.name || '').trim())), has = new Set(mine.map((s) => s.id));
    add('BookSeries', mine); add('Mislead', misleads.filter((m) => all || has.has(m.series_id) || docs.has(m.document_id)));
  }
  for (const m of recs.WorldMap) if (m.drawing_missing) problems.push(`Part of the map “${m.name || 'Untitled'}” could not be read.`);
  await pool(recs.Document.filter((d) => LONG.some((f) => isStored(d[f]))), 4, async (d) => {
    const as = { ...d };
    for (const f of LONG) if (isStored(as[f])) try { d[f] = await steady(() => readLong(as, f), true); } catch (err) { console.error('Document text', d.id, f, err); d[f] = ''; d.text_missing = true; problems.push(`Part of the document “${d.title || 'Untitled'}” could not be read.`); }
  });
  return { recs, problems };
}

// ── copying ──
// Swaps old record ids for new ones anywhere in a value: a link field, or
// inside the text of a list, a room's design, a map's layers, a large floorplan…
export const relink = (value, ids) => through(value, relinker(ids));
const isBig = (r) => LONG.some((f) => typeof r[f] === 'string' && r[f].length > 6000);

// Requests of a sensible size: at most 100 records or about 900 KB.
function* batches(rows) {
  let part = [], size = 0;
  for (const r of rows) {
    const n = JSON.stringify(r).length;
    if (part.length && (part.length >= 100 || size + n > 900000)) { yield part; part = []; size = 0; }
    part.push(r); size += n;
  }
  if (part.length) yield part;
}

// Points records at their new neighbours: rows are [type, id, fields as they are, fields with old links].
async function relinkAll(rows, ids) {
  const fixes = {}, link = relinker(ids);
  for (const [type, id, now, from] of rows) {
    const patch = {};
    for (const [k, v] of Object.entries(from)) { const next = through(v, link); if (JSON.stringify(next) !== JSON.stringify(now[k])) patch[k] = next; }
    if (Object.keys(patch).length) (fixes[type] ||= []).push({ id, ...patch });
  }
  for (const [type, list] of Object.entries(fixes)) {
    if (type === 'Document') await pool(list, 3, ({ id, ...patch }) => steady(() => saveDoc(id, patch)));
    else for (const part of batches(list)) await steady(() => base44.entities[type].bulkUpdate(part));
  }
}

// Makes a copy of every record in `recs` that `ids` (old id → new id) doesn't
// already answer for, and adds the new ones to `ids`. Returns how many it made.
export async function copyRecords(recs, ids) {
  const made = [], keep = (type, r, id, sent) => { ids.set(r.id, id); made.push([type, id, sent, clean(r)]); };
  const types = [...new Set([...ORDER, ...Object.keys(recs)])].filter((t) => recs[t]?.length);
  try {
    for (const type of types) {
      const todo = recs[type].filter((r) => !ids.has(r.id)), big = type === 'Document' ? todo.filter(isBig) : [], rows = todo.filter((r) => !big.includes(r));
      let i = 0;
      for (const part of batches(rows.map(clean))) {
        const send = part.map((r) => relink(r, ids)), back = await steady(() => base44.entities[type].bulkCreate(send));
        if (back?.length !== part.length) throw new Error(`Some ${type} records could not be copied.`);
        part.forEach((r, j) => keep(type, rows[i + j], back[j].id, send[j]));
        i += part.length;
      }
      for (const r of big) { const send = relink(clean(r), ids), d = await steady(() => createDoc(send)); keep(type, r, d.id, send); } // a long document goes in on its own, text and all
    }
    await relinkAll(made, ids); // links to records that were made later
  } catch (err) {
    err.made = made.length;
    throw err;
  }
  return made.length;
}

// Existing records that still point at an old id (of something since restored).
export const relinkExisting = (recs, ids) => {
  const moved = new Map([...ids].filter(([a, b]) => a !== b));
  return moved.size ? relinkAll(Object.entries(recs).flatMap(([type, rows]) => rows.filter((r) => !r.drawing_missing && !r.text_missing).map((r) => { const o = clean(r); return [type, r.id, o, o]; })), moved) : null;
};
