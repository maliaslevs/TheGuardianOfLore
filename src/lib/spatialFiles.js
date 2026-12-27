// Spatial arrangement files: where every galaxy, solar system and celestial body sits
// and what it orbits. Uploading applies the layout to bodies with matching names and
// creates any bodies that don't exist yet in this universe.
import { base44 } from '@/api/base44Client';
import { triggerDownload, safeName } from '@/lib/worldExport';

const KIND = 'guardian-of-lore-spatial-arrangement';
const STRIP = ['id', 'created_date', 'updated_date', 'created_by_id', 'created_by', 'is_sample', 'universe_id'];

// Per type: the fields that make up the arrangement, and which of them point at other records.
const LAYOUT = {
  Galaxy: { fields: ['orbit_radius', 'orbit_speed', 'orbit_offset'], refs: { parent_galaxy_id: 'Galaxy' } },
  SolarSystem: {
    fields: ['position_x', 'position_y', 'position_z', 'orbit_radius', 'orbit_speed', 'orbit_offset'],
    refs: { galaxy_id: 'Galaxy', parent_body_id: 'World' },
  },
  World: { fields: ['orbit_radius', 'orbit_speed', 'orbit_offset'], refs: { system_id: 'SolarSystem', parent_id: 'World' } },
};
const TYPES = Object.keys(LAYOUT);

const clean = (r) => { const o = { ...r }; STRIP.forEach((k) => delete o[k]); return o; };

export async function downloadSpatialArrangement(universe) {
  const lists = await Promise.all(TYPES.map((t) => base44.entities[t].filter({ universe_id: universe.id }, 'name', 5000)));
  const file = { kind: KIND, version: 1, universe: universe.name, exported_at: new Date().toISOString(),
    records: Object.fromEntries(TYPES.map((t, i) => [t, lists[i]])) };
  triggerDownload(new Blob([JSON.stringify(file)], { type: 'application/json' }), `${safeName(universe.name)}_arrangement.json`);
}

export async function uploadSpatialArrangement(universe, file) {
  let d;
  try { d = JSON.parse(await file.text()); } catch { d = null; }
  if (d?.kind !== KIND) throw new Error('This file is not a spatial arrangement from The Guardian of Lore.');
  const recs = d.records || {};
  const ids = { Galaxy: {}, SolarSystem: {}, World: {} };
  let created = 0, moved = 0;

  // 1: match each record to an existing one by name, or create it (links come in step 2).
  for (const type of TYPES) {
    const existing = await base44.entities[type].filter({ universe_id: universe.id }, 'name', 5000);
    const byName = Object.fromEntries(existing.map((e) => [(e.name || '').toLowerCase(), e.id]));
    for (const r of recs[type] || []) {
      const match = byName[(r.name || '').toLowerCase()];
      if (match) { ids[type][r.id] = match; continue; }
      const data = clean(r);
      Object.keys(LAYOUT[type].refs).forEach((k) => delete data[k]);
      const n = await base44.entities[type].create({ ...data, universe_id: universe.id });
      ids[type][r.id] = n.id;
      created += 1;
    }
  }

  // 2: apply positions, orbits and parent links to every matched or created record.
  for (const type of TYPES) {
    const { fields, refs } = LAYOUT[type];
    const updates = (recs[type] || []).map((r) => {
      const u = { id: ids[type][r.id] };
      fields.forEach((f) => { if (r[f] !== undefined) u[f] = r[f]; });
      Object.entries(refs).forEach(([k, refType]) => { u[k] = r[k] ? (ids[refType][r[k]] || '') : ''; });
      return u;
    });
    for (let i = 0; i < updates.length; i += 200) await base44.entities[type].bulkUpdate(updates.slice(i, i + 200));
    moved += updates.length;
  }
  return { created, moved };
}