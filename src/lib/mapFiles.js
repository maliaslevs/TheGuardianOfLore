// Map files: download any map, with everything on it, as a portable JSON file, and
// create a map from such a file, or a landmass from a grayscale heightmap image.
import { keepAboard } from '@/lib/boats';
import { base44 } from '@/api/base44Client';
import { loadMapTerrain } from '@/lib/loadMapTerrain';
import { heightmapToBytes, bytesToHeightmap, uploadHeightmap } from '@/lib/heightmapFile';
import { fetchAll } from '@/lib/fetchAll';
import { triggerDownload, safeName } from '@/lib/worldExport';

const KIND = 'guardian-of-lore-map';
const MAX_SIDE = 400;

const toBase64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromBase64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

// What is drawn on a map, each kind of record with the field that says which map it is on.
const ON_IT = [['River', 'continent_id'], ['Road', 'map_id'], ['TradeRoute', 'map_id'], ['Territory', 'map_id'], ['MapLabel', 'map_id'], ['MapPin', 'map_id'], ['MapEraLayer', 'map_id']];
const OWN = ['id', 'created_date', 'updated_date', 'created_by', 'created_by_id', 'is_sample', 'app_id', 'entity_name'];
const bare = (r) => Object.fromEntries(Object.entries(r).filter(([k, v]) => !OWN.includes(k) && !k.startsWith('_') && v != null));

// Everything that makes up the map: its land, paint and town or floorplan, and all that is drawn or pinned on it.
export async function downloadMapFile(map) {
  const e = base44.entities;
  const [whole, world, ...lists] = await Promise.all([e.WorldMap.get(map.id), e.World.get(map.world_id).catch(() => null), ...ON_IT.map(([name, key]) => fetchAll(e[name], { [key]: map.id }))]);
  const file = { kind: KIND, version: 2, name: whole.name || 'Map', id: whole.id, world_id: whole.world_id, universe_id: world?.universe_id || '', seed: whole.seed || '', map: bare(whole), records: Object.fromEntries(ON_IT.map(([name], i) => [name, lists[i].map((r) => ({ id: r.id, ...bare(r) }))])) };
  if (whole.heightmap_url && whole.cols) {
    const t = await loadMapTerrain(whole);
    Object.assign(file, { cols: t.cols, rows: t.rows, sea_level: t.seaLevel, heightmap: toBase64(heightmapToBytes(t.heightmap, t.cols, t.rows)) });
  }
  triggerDownload(new Blob([JSON.stringify(file)], { type: 'application/json' }), `${safeName(whole.name)}_map.json`);
}

// A whole map from such a file, as a new map of this planet.
async function restoreMap(world, d, name) {
  const e = base44.entities, here = d.world_id === world.id, akin = d.universe_id && d.universe_id === world.universe_id, recs = d.records || {};
  const [maps, cards] = await Promise.all([fetchAll(e.WorldMap, { world_id: world.id }), fetchAll(e.LoreEntry, { world_id: world.id })]);
  const known = new Set([...maps, ...cards].map((r) => r.id)), ids = new Map();
  const remap = (s) => s.replace(/[0-9a-f]{24}/g, (id) => ids.get(id) || id);
  const { heightmap_url: _h, parent_map_id: over, parent_rect, ...rest } = d.map;
  const rec = { ...rest, name, world_id: world.id };
  if (over && known.has(over)) Object.assign(rec, { parent_map_id: over, ...(parent_rect ? { parent_rect } : {}) }); // cut from a map that is still here
  if (d.heightmap) { rec.heightmap_url = await uploadHeightmap(bytesToHeightmap(fromBase64(d.heightmap), d.cols, d.rows), d.cols, d.rows, name); rec.cols = d.cols; rec.rows = d.rows; }
  if (!here) { delete rec.appears_era_id; delete rec.gone_era_id; delete rec.era_presence; } // the eras of another planet
  if (rec.globe_lat != null && maps.some((m) => m.globe_lat === rec.globe_lat && (m.globe_lng || 0) === (rec.globe_lng || 0))) rec.globe_lng = (((rec.globe_lng || 0) + 40 + 540) % 360) - 180; // beside the one it was made from
  const made = await e.WorldMap.create(rec); ids.set(d.id, made.id);
  try {
    for (const [kind, key] of ON_IT) {
      const list = (recs[kind] || []).filter((r) => here || (kind !== 'MapEraLayer' && !(kind === 'Territory' && r.era_id)));
      for (let i = 0; i < list.length; i += 100) {
        const back = await e[kind].bulkCreate(list.slice(i, i + 100).map((r) => {
          const o = { ...bare(r), world_id: world.id, [key]: made.id };
          if (o.universe_id) o.universe_id = world.universe_id;
          if (o.road_ids) o.road_ids = typeof o.road_ids === 'string' ? remap(o.road_ids) : o.road_ids.map((x) => ids.get(x) || x);
          if (!here) { delete o.founded_era_id; delete o.until_era_id; delete o.founded_date; delete o.fall_date; delete o.landform_states; }
          if (!akin) { delete o.goods; delete o.portal_to; }
          if (o.linked_map_id === d.id) o.linked_map_id = made.id;
          else if (o.linked_map_id && !known.has(o.linked_map_id)) delete o.linked_map_id;
          if (o.building_look) o.building_look = keepAboard(o.building_look, (id) => known.has(id));
          if (o.lore_entry_id && !known.has(o.lore_entry_id)) delete o.lore_entry_id;
          return o;
        }));
        back.forEach((n, j) => ids.set(list[i + j].id, n.id));
      }
    }
  } catch (err) { console.error(err); throw new Error(`"${name}" was added, but not everything drawn on it. Delete it and try again.`); }
  return made;
}

async function imageToHeightmap(file) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
  const cols = Math.max(2, Math.round(img.width * k));
  const rows = Math.max(2, Math.round(img.height * k));
  const canvas = document.createElement('canvas');
  canvas.width = cols; canvas.height = rows;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, cols, rows);
  const px = ctx.getImageData(0, 0, cols, rows).data;
  const grid = [];
  for (let y = 0; y < rows; y++) {
    const row = new Float32Array(cols);
    for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4;
      row[x] = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
    }
    grid.push(row);
  }
  return { grid, cols, rows };
}

export async function uploadMapFile(world, file) {
  let name = file.name.replace(/\.[^.]+$/, '');
  let grid, cols, rows, sea = 0.4, seed = name;
  if (file.type.startsWith('image/')) {
    ({ grid, cols, rows } = await imageToHeightmap(file));
  } else {
    let d;
    try { d = JSON.parse(await file.text()); } catch { d = null; }
    if (d?.kind !== KIND) throw new Error('Use a map file downloaded from this app, or a grayscale heightmap image.');
    name = d.name || name;
    if (d.version >= 2 && d.map) return restoreMap(world, d, name);
    ({ cols, rows } = d);
    grid = bytesToHeightmap(fromBase64(d.heightmap), cols, rows);
    sea = d.sea_level ?? 0.4;
    seed = d.seed || name;
  }
  const heightmap_url = await uploadHeightmap(grid, cols, rows, name);
  return base44.entities.WorldMap.create(continentToMap({ world_id: world.id, name, heightmap_url, cols, rows, sea_level: sea, seed }));
}

// Map Studio works with WorldMap records; older landmass records convert to one.
export function continentToMap(c) {
  const pick = ['world_id', 'name', 'heightmap_url', 'cols', 'rows', 'sea_level', 'seed', 'globe_lat', 'globe_lng', 'globe_scale', 'globe_rotation'];
  const o = { scale_type: 'world', width: 800, height: 600 };
  pick.forEach((k) => { if (c[k] != null) o[k] = c[k]; });
  return o;
}