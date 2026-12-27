// Full-world backup: downloads every record that belongs to a planet as one JSON
// file, and restores such a file into a planet as new copies (links remapped).
import { base44 } from '@/api/base44Client';
import { triggerDownload, safeName } from '@/lib/worldExport';
import { continentToMap } from '@/lib/mapFiles';

const MAX = 5000;
const KIND = 'guardian-of-lore-world-backup';
const TYPES = ['LoreEntry', 'TimelineEvent', 'TradeGood', 'Recipe', 'Taxon', 'Continent', 'River', 'WorldMap'];
const STRIP = ['id', 'created_date', 'updated_date', 'created_by_id', 'created_by', 'is_sample'];

const clean = (r) => { const o = { ...r }; STRIP.forEach((k) => delete o[k]); return o; };

export async function downloadWorldBackup(world) {
  const lists = await Promise.all(TYPES.map((t) => base44.entities[t].filter({ world_id: world.id }, '-created_date', MAX)));
  const backup = {
    kind: KIND, version: 1, exported_at: new Date().toISOString(),
    world: clean(world),
    records: Object.fromEntries(TYPES.map((t, i) => [t, lists[i]])),
  };
  triggerDownload(new Blob([JSON.stringify(backup)], { type: 'application/json' }), `${safeName(world.name)}_backup.json`);
}

export async function restoreWorldBackup(world, file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { data = null; }
  if (data?.kind !== KIND) throw new Error('This file is not a world backup from The Guardian of Lore.');
  const recs = data.records || {};
  const ids = {};
  const remap = (s) => (typeof s === 'string' ? s.replace(/[a-f0-9]{24}/g, (m) => ids[m] || m) : s);
  const prep = (r) => {
    const o = clean(r);
    o.world_id = world.id;
    if ('universe_id' in o) o.universe_id = world.universe_id;
    return o;
  };
  const createAll = async (type, rows, transform = (o) => o) => {
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200);
      const created = await base44.entities[type].bulkCreate(chunk.map((r) => transform(prep(r))));
      (created || []).forEach((n, j) => { if (n?.id && chunk[j]?.id) ids[chunk[j].id] = n.id; });
    }
    return rows.length;
  };

  let total = 0;
  for (const c of recs.Continent || []) {
    const n = await base44.entities.WorldMap.create(continentToMap(prep(c)));
    ids[c.id] = n.id;
    total += 1;
  }
  total += await createAll('Recipe', recs.Recipe || []);
  total += await createAll('TradeGood', recs.TradeGood || []);
  total += await createAll('Taxon', recs.Taxon || []);
  total += await createAll('WorldMap', recs.WorldMap || []);
  total += await createAll('River', recs.River || [], (o) => ({ ...o, continent_id: remap(o.continent_id) }));
  total += await createAll('LoreEntry', recs.LoreEntry || [], (o) => ({ ...o, linked_recipe_ids: remap(o.linked_recipe_ids) }));

  // Lore links point at other lore entries, so remap them once every entry exists.
  const loreFix = (recs.LoreEntry || []).filter((e) => ids[e.id] && (e.relationships || e.link_exclusions))
    .map((e) => ({ id: ids[e.id], relationships: remap(e.relationships), link_exclusions: remap(e.link_exclusions) }));
  for (let i = 0; i < loreFix.length; i += 200) await base44.entities.LoreEntry.bulkUpdate(loreFix.slice(i, i + 200));

  total += await createAll('TimelineEvent', recs.TimelineEvent || [], (o) => ({
    ...o, linked_entry_ids: remap(o.linked_entry_ids), source_lore_entry_id: remap(o.source_lore_entry_id),
  }));
  return total;
}