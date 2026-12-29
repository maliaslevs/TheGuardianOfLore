// The ready-made houses a person saved from their own floorplans (see lib/savedHouses.js).
// Kept here once read, so whatever draws a house finds them beside the ones that come with the app.
//   key: "my-" and the id of its SavedHouse record
import { partHues } from './parts';

export const OWN_GROUP = 'Yours';
const KEY = /^my-[0-9a-z-]+$/i, houses = new Map(), subs = new Set(); let version = 0;
export const isOwnKey = (k) => typeof k === 'string' && KEY.test(k);
export const ownKey = (id) => `my-${id}`;
export const ownHouse = (key) => houses.get(key) || null;
export const ownHouses = () => [...houses.values()].filter((h) => !h.retired).sort((a, b) => a.label.localeCompare(b.label));
export const retiredHouses = () => [...houses.values()].filter((h) => h.retired);
export const ownVersion = () => version;
export const onOwnHouses = (fn) => { subs.add(fn); return () => subs.delete(fn); };

const shape = (r) => {
  const key = ownKey(r.id), hues = { ...(r.wall ? { wall: r.wall } : {}), ...(r.roof ? { roof: r.roof } : {}), ...partHues(r), ...(r.wall_made ? { wm: r.wall_made } : {}), ...(r.roof_made ? { rm: r.roof_made } : {}) };
  return { key, id: r.id, own: true, label: r.name || 'Building', group: OWN_GROUP, type: r.building_type || 'house', ...hues, retired: !!r.retired, source: r.source_map_id || '', universe: r.from_universe || '', canvas: r.canvas_data || '',
    // what stands on the map; a changed one is a new thing to draw
    map: { id: `shell:${key}:${++version}`, shell: key, name: r.name || 'Building', map_kind: 'floorplan', scale_type: 'interior', building_type: r.building_type || 'house', canvas_data: r.canvas_data || '', hues } };
};
const told = () => { version += 1; subs.forEach((fn) => fn()); };
export const keepOwn = (recs, whole = false) => { if (whole) houses.clear(); recs.forEach((r) => { if (!r.drawing_missing) houses.set(ownKey(r.id), shape(r)); }); told(); };
export const dropOwn = (id) => { houses.delete(ownKey(id)); told(); };
