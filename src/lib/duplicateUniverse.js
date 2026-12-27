import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { UNIVERSE_PARTS as PARTS } from '@/lib/universeParts';
import { isStored, readLong, saveDoc } from '@/lib/longText';
import { ownerOf } from '@/lib/room/officeRef';

const LONG = ['body', 'sheet_data', 'text_content', 'annotations']; // a document's texts, which may be kept in pieces
const OWN = new Set(['id', 'created_date', 'updated_date', 'created_by', 'created_by_id', 'is_sample', 'app_id', 'entity_name']); // the server's own
const bare = (r) => Object.fromEntries(Object.entries(r).filter(([k, v]) => !OWN.has(k) && !k.startsWith('_') && v !== null && v !== undefined));
const ID = /[0-9a-f]{24}/g;

const zip = (text) => { const u = deflateSync(strToU8(text), { level: 9 }); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const unzip = (z) => strFromU8(inflateSync(Uint8Array.from(atob(z), (ch) => ch.charCodeAt(0))));

// Every id of the old universe found anywhere in a value, turned into the new one's.
const remapText = (s, ids) => s.replace(ID, (id) => ids.get(id) || id);
function remap(v, ids) {
  if (typeof v === 'string') {
    if (v.startsWith('{') && v.includes('"z":"')) { try { const o = JSON.parse(v); if (typeof o.z === 'string') { const was = unzip(o.z), now = remapText(was, ids); return now === was ? v : JSON.stringify({ ...o, z: zip(now) }); } } catch { /* not squeezed after all */ } } // (large floorplans and towns)
    return remapText(v, ids);
  }
  if (Array.isArray(v)) return v.map((x) => remap(x, ids));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [remapText(k, ids), remap(x, ids)]));
  return v;
}

// In batches the server takes: at most 100 records and about a megabyte.
async function inBatches(list, fn) {
  for (let i = 0; i < list.length;) { let n = 0, size = 0; while (i + n < list.length && n < 100 && (n === 0 || size < 1e6)) { size += JSON.stringify(list[i + n]).length; n++; } await fn(list.slice(i, i + n), i); i += n; }
}

async function readParts(oldId) {
  const E = base44.entities, found = {}; let worldIds = [ownerOf(oldId)];
  for (const [name, by] of PARTS) {
    const lists = [];
    if (typeof by === 'object') { const from = (found[by.parent] || []).map((r) => r.id); for (let i = 0; i < from.length; i += 100) lists.push(await fetchAll(E[name], { [by.key]: { $in: from.slice(i, i + 100) } })); } else {
      if (by.includes('u')) lists.push(await fetchAll(E[name], { universe_id: oldId }));
      if (by.includes('w')) for (let i = 0; i < worldIds.length; i += 100) lists.push(await fetchAll(E[name], { world_id: { $in: worldIds.slice(i, i + 100) } }));
    }
    if (name === 'MapPin') for (let maps = found.WorldMap.map((m) => m.id), i = 0; i < maps.length; i += 100) lists.push(await fetchAll(E.MapPin, { map_id: { $in: maps.slice(i, i + 100) } })); // (older pins don't say which planet they are on)
    found[name] = [...new Map(lists.flat().map((r) => [r.id, r])).values()]; if (name === 'World') worldIds = [ownerOf(oldId), ...found.World.map((w) => w.id)];
  }
  return found;
}

/**
 * Copies a universe with everything in it: planets, maps, lore, documents,
 * boards, languages, trade and the rest. Everything in the copy points at the
 * copy's own things. All is read first, so nothing is made if that fails.
 */
export async function duplicateUniverse(sourceUniverse, newName, branchOpts) {
  const E = base44.entities, oldId = sourceUniverse.id, source = await E.Universe.get(oldId).catch(() => sourceUniverse), found = await readParts(oldId);
  const { parent_universe_id: _p, branch_stardate: _s, branch_note: _n, ...look } = bare(source);
  const made = await E.Universe.create({
    ...look, name: newName || `${source.name} (Copy)`,
    ...(branchOpts ? { parent_universe_id: branchOpts.parent_universe_id || '', branch_stardate: branchOpts.branch_stardate ?? null, branch_note: branchOpts.branch_note || '', default_event_stardate: branchOpts.branch_stardate ?? source.default_event_stardate } : {}),
  });
  const ids = new Map([[oldId, made.id]]), first = {};
  for (const [name] of PARTS) {
    const list = found[name].map((r) => { const b = bare(r); if (name === 'Document') for (const f of LONG) if (isStored(b[f])) b[f] = ''; return b; }); first[name] = [];
    await inBatches(list, async (batch, at) => {
      const sent = batch.map((r) => remap(r, ids)), back = await E[name].bulkCreate(sent);
      sent.forEach((r, i) => { first[name].push(r); ids.set(found[name][at + i].id, back[i].id); });
    });
  }
  // what pointed at something that hadn't been made yet
  const own = remap({ room_design: look.room_design }, ids); if (own.room_design && own.room_design !== look.room_design) await E.Universe.update(made.id, own);
  for (const [name] of PARTS) {
    const fixes = first[name].flatMap((r, i) => { const patch = {}; for (const [k, v] of Object.entries(r)) { const n = remap(v, ids); if (JSON.stringify(n) !== JSON.stringify(v)) patch[k] = n; } return Object.keys(patch).length ? [{ id: ids.get(found[name][i].id), ...patch }] : []; });
    await inBatches(fixes, (batch) => E[name].bulkUpdate(batch));
  }
  for (const d of found.Document) { // long texts, pieces and all
    const long = LONG.filter((f) => isStored(d[f])); if (!long.length) continue; const patch = {};
    for (const f of long) patch[f] = remapText(await readLong(d, f), ids);
    await saveDoc(ids.get(d.id), patch);
  }
  return made;
}
