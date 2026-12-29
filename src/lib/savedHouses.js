import { base44 } from '@/api/base44Client';
import { isShip, parsePlan, serializePlan } from '@/lib/floorplan';
import { dropOwn, keepOwn, ownHouse, ownHouses } from '@/lib/landscape/ownHouses';
import { parseOuter } from '@/lib/landscape/outerShape';
import { PART_KEYS } from '@/lib/landscape/parts';

// Floorplans saved as ready-made houses: on the user's account, so they can be placed in
// any world. Each is a copy: the floorplan may change or go, and it stays as it was saved.
// One that is taken off the list is kept (retired), as houses on maps may still be of it.
let asked = null; const sought = new Set();
export const readOwnHouses = () => (asked ||= (async () => {
  const all = []; let cursor = null;
  do { const page = await base44.entities.SavedHouse.filter({}, { limit: 50, ...(cursor ? { cursor } : {}) }); all.push(...page.items); cursor = page.has_more ? page.next_cursor : null; } while (cursor);
  keepOwn(all, true);
})().catch((err) => { asked = null; console.error('Your ready-made houses did not load', err); }));
// before pins of these are drawn. One made on another device since is read too (looked for once).
export async function housesFor(keys) {
  await readOwnHouses(); const news = keys.filter((k) => !ownHouse(k) && !sought.has(k)); if (!news.length || !asked) return;
  news.forEach((k) => sought.add(k)); asked = null; await readOwnHouses();
}

export const savedFrom = (mapId) => ownHouses().filter((h) => h.source && h.source === mapId);
// Its drawing as it is kept: without measurements, and without doors that lead elsewhere (they belong to the one it was copied from).
function copyOf(map, look) {
  const plan = parsePlan(map.canvas_data, map.building_type); if (!plan.floors.some((f) => f.walls.length && (isShip(map.building_type) || f.level >= 0))) return null; // (nothing drawn yet)
 
  for (const f of plan.floors) { f.rulers = []; for (const w of f.walls) for (const o of w.openings || []) delete o.tp; }
  if (look?.outer !== undefined) { const o = look.outer && parseOuter(look.outer); if (o?.k) plan.outer = o; else delete plan.outer; } // (the shape it has outside where it stands)
  return serializePlan(plan);
}
// look: how the floorplan looks where it stands, if it does · over: the key of the one it takes the place of
export async function saveHouse({ map, look = null, name, universeId = '', over = null }) {
  await readOwnHouses(); const canvas_data = copyOf(map, look); if (!canvas_data) throw new Error('empty');
  const data = { name, building_type: map.building_type || 'house', wall: look?.wall || '', roof: look?.roof || '', ...Object.fromEntries(PART_KEYS.map((k) => [k, look?.[k] || ''])), boats: look?.boats ? JSON.stringify(look.boats) : '', wall_made: look?.wm || '', roof_made: look?.rm || '', source_map_id: map.id, from_universe: universeId || '', canvas_data }, E = base44.entities.SavedHouse;
  const was = over && ownHouse(over), rec = was ? await E.update(was.id, data) : await E.create({ ...data, retired: false }), id = was?.id || rec.id;
  keepOwn([{ ...data, id, retired: false }]); return ownHouse(`my-${id}`);
}
const change = async (key, patch) => { const h = ownHouse(key); if (!h) return; await base44.entities.SavedHouse.update(h.id, patch); keepOwn([{ id: h.id, name: h.label, building_type: h.type, wall: h.wall, roof: h.roof, ...Object.fromEntries(PART_KEYS.map((k) => [k, h[k]])), boats: h.boats, wall_made: h.wm, roof_made: h.rm, source_map_id: h.source, from_universe: h.universe, retired: h.retired, canvas_data: h.canvas, ...patch }]); };
export const renameHouse = (key, name) => change(key, { name });
export const retireHouse = (key, retired = true) => change(key, { retired });
export const deleteHouse = async (key) => { const h = ownHouse(key); if (!h) return; await base44.entities.SavedHouse.delete(h.id); dropOwn(h.id); };
// the floorplan of one, to make a map of. Links to lore cards only go along inside their own universe.
export function ownPlan(key, universeId) {
  const h = ownHouse(key); if (!h) return null; const plan = parsePlan(h.canvas, h.type);
  if (!h.universe || h.universe !== universeId) for (const f of plan.floors) for (const q of [...f.rooms, ...(f.items || [])]) delete q.lore_id;
  return { plan, building_type: h.type };
}
