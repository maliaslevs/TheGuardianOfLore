// Full planet backup: every record that belongs to a planet as one JSON file,
// and putting such a file back into a planet.
import { base44 } from '@/api/base44Client';
import { isBuiltIn } from '@/lib/sea/cards';
import { triggerDownload, safeName } from '@/lib/worldExport';
import { continentToMap } from '@/lib/mapFiles';
import { clean, copyRecords, everything, gatherWorld, relink, relinkExisting } from '@/lib/copyRecords';

const KIND = 'guardian-of-lore-world-backup';
// Universe-wide lists a planet's records may point at. They go along, so the
// planet can be put back in another universe.
const SHARED = ['Era', 'EvolutionLevel', 'Biome'];
const sharedOf = async (universeId) => Object.fromEntries(await Promise.all(SHARED.map(async (t) => [t, universeId ? (await everything(t, { universe_id: universeId })).filter((r) => !r.world_id) : []])));

const WHOSE = ['created_by', 'created_by_id', 'app_id', 'entity_name', 'is_sample']; // not written in the file, so it can be given to someone else
const unsigned = (recs) => Object.fromEntries(Object.entries(recs).map(([t, l]) => [t, l.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !WHOSE.includes(k))))]));

// Resolves to what could not be read, if anything (a list of sentences).
export async function downloadWorldBackup(world) {
  const [fresh, { recs, problems }, shared] = await Promise.all([base44.entities.World.get(world.id), gatherWorld(world), sharedOf(world.universe_id)]);
  const backup = {
    kind: KIND, version: 2, exported_at: new Date().toISOString(),
    world_id: world.id, universe_id: world.universe_id || '', world: clean(fresh), records: unsigned(recs), shared: unsigned(shared),
  };
  triggerDownload(new Blob([JSON.stringify(backup)], { type: 'application/json' }), `${safeName(world.name)}_backup.json`);
  return problems;
}

export async function readWorldBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { data = null; }
  if (data?.kind !== KIND) throw new Error('This file is not a planet backup from The Guardian of Lore.');
  const records = data.records || {};
  // the first version didn't say which planet it came from
  const any = Object.values(records).flat().find((r) => r.world_id) || {};
  return { ...data, world: data.world || {}, records, shared: data.shared || {}, world_id: data.world_id || any.world_id || '', universe_id: data.universe_id || any.universe_id || '' };
}

const count = (recs) => Object.values(recs).reduce((n, l) => n + l.length, 0);
// What the restore question needs to know.
export async function lookBeforeRestore(world, data) {
  const { recs: here } = await gatherWorld(world, { all: true });
  const ids = new Set(Object.values(here).flat().map((r) => r.id));
  return {
    here, total: count(data.records),
    still: Object.values(data.records).flat().filter((r) => ids.has(r.id)).length,
    empty: !here.LoreEntry.length && !here.WorldMap.length && !here.TimelineEvent.length,
  };
}

const key = (s) => String(s || '').trim().toLowerCase();
// A planet has one of each of these: one already here is used instead of a second.
const NAMED = ['Era', 'CareerGroup', 'BookSeries'];
// Built-in lists are the same on every planet: an entry nobody changed isn't added twice.
const LISTS = ['TradeGood', 'Recipe', 'Taxon', 'Career'];
const LOOSE = ['world_id', 'universe_id', 'group_id', 'sort_order', 'order'];
const content = (r) => JSON.stringify(Object.entries(clean(r)).filter(([k, v]) => !LOOSE.includes(k) && v !== '' && v !== '[]' && v !== false).sort(([a], [b]) => (a < b ? -1 : 1)));

// A planet's place in space and its name are its own, whatever backup it gets.
const PLACE = ['name', 'has_local_name', 'local_name', 'universe_id', 'system_id', 'parent_id', 'is_pocket_universe', 'pocket_timeline_world_id', 'pocket_card_id'];
const ORBIT = ['orbit_radius', 'orbit_speed', 'orbit_offset', 'semi_major_axis_au', 'semi_major_axis_km', 'eccentricity', 'inclination_deg', 'retrograde_orbit'];

// Adds a backup's records to a planet, linked to one another.
//   missing:  leave alone what the planet still has, bring back only what is gone
//   settings: also give the planet the settings it had in the backup
// Returns { added, kept, world }: how many were added and left alone, and the planet if it changed.
export async function restoreWorldBackup(world, data, { here, missing = true, settings = false }) {
  const recs = { ...data.records };
  const ids = new Map([[data.world_id, world.id], [data.universe_id, world.universe_id || '']].filter(([a]) => a));
  // older landmass records become maps
  if (recs.Continent?.length) { recs.WorldMap = [...recs.Continent.map((c) => ({ id: c.id, ...continentToMap(c) })), ...(recs.WorldMap || [])]; delete recs.Continent; }

  const hereIds = new Set(Object.values(here).flat().map((r) => r.id));
  let kept = 0;
  for (const [type, rows] of Object.entries(recs)) {
    const same = NAMED.includes(type) ? new Map((here[type] || []).map((r) => [key(r.name), r.id]))
      : LISTS.includes(type) ? new Map((here[type] || []).map((r) => [content(r), r.id])) : null;
    for (const r of rows) {
      const twin = missing && hereIds.has(r.id) ? r.id : same?.get(NAMED.includes(type) ? key(r.name) : content(r));
      if (twin) { ids.set(r.id, twin); kept += 1; }
    }
  }
  // the picture library belongs to the whole account and holds each picture once
  const pictures = (recs.MediaAsset || []).filter((r) => !ids.has(r.id) && r.url), have = new Map();
  for (let i = 0; i < pictures.length; i += 50) for (const a of await everything('MediaAsset', { url: { $in: pictures.slice(i, i + 50).map((r) => r.url) } })) have.set(a.url, a.id);
  for (const r of pictures) if (have.has(r.url)) { ids.set(r.id, have.get(r.url)); kept += 1; }
  // one calendar for a planet
  const had = [...(recs.Calendar || [])].sort((a, b) => (a.updated_date < b.updated_date ? 1 : -1))[0];
  const now = [...(here.Calendar || [])].sort((a, b) => (a.updated_date < b.updated_date ? 1 : -1))[0];
  if (now) { for (const c of recs.Calendar || []) if (!ids.has(c.id)) kept += 1; (recs.Calendar || []).forEach((c) => ids.set(c.id, now.id)); }
  else if (had) recs.Calendar = [had];

  // Universe-wide eras, levels and biomes: the ones here by the same name, or new ones if they are needed.
  const theirs = await sharedOf(world.universe_id), wanted = JSON.stringify([recs, settings ? data.world : null]), extra = {};
  for (const type of SHARED) for (const r of data.shared[type] || []) {
    const twin = theirs[type].find((x) => x.id === r.id) || theirs[type].find((x) => key(x.name) === key(r.name));
    if (twin) ids.set(r.id, twin.id);
    else if (type === 'Biome' ? recs.WorldMap?.length : wanted.includes(r.id)) (extra[type] ||= []).push(r);
  }

  let added = 0;
  try {
    if (Object.keys(extra).length) added += await copyRecords(extra, ids);
    added += await copyRecords(recs, ids);
    if (missing) await relinkExisting(here, ids); // what stayed here finds what came back
  } catch (err) {
    console.error(err);
    throw new Error(`Restoring stopped part of the way, after ${added + (err.made || 0)} records. ${missing ? 'Upload the backup again to add the rest.' : 'What was already on the planet is unchanged.'}`);
  }

  // the planet itself
  const patch = {};
  if (settings) {
    for (const [k, v] of Object.entries(data.world)) if (!PLACE.includes(k) && (data.world_id === world.id || !ORBIT.includes(k))) patch[k] = relink(v, ids);
    const levels = new Set([...theirs.EvolutionLevel.map((l) => l.id), ...ids.values()]);
    if (patch.evolution_level_id && !levels.has(patch.evolution_level_id)) patch.evolution_level_id = '';
    if (now && had) await base44.entities.Calendar.update(now.id, { ...clean(had), world_id: world.id, universe_id: world.universe_id || '' });
  }
  if (recs.TradeGood?.length) patch.goods_seeded = true; // the built-in ones aren't added on top
  if (recs.Career?.length) patch.careers_seeded = true;
  if (recs.LoreEntry?.some(isBuiltIn)) patch.sea_seeded = true;
  const changed = Object.keys(patch).length ? await base44.entities.World.update(world.id, patch) : null;
  return { added, kept, world: changed };
}
