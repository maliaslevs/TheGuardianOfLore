// Doors that lead to other doors: in another building, on another planet or in a pocket dimension.
// Each side of a door has a link of its own, kept on the opening: o.tp = { [side]: link }
//   side: the id of the room you go through it from, or 'out' when that is outdoors
//   link: { w, m, f, d, r: the planet, floorplan, floor, door and side it comes out at, l: the land that stands on (r 'out' only), n: its name, g: colour of its glow, '' for none }
// The door at the other end leads back in the same way.
import { base44 } from '@/api/base44Client';
import { newestPlan } from '@/hooks/usePlanSaver';
import { addRect } from '@/lib/floorplanGeom';
import { clearAt, emptyPlan, freeSpot, isWindow, newSeed, openingKind, parsePlan, PLAN_FULL, refreshFloor, serializePlan, tAtS, wallLength, wallSamples } from '@/lib/floorplan';
import { markSent } from '@/lib/planFeed';
import { itemDef } from '@/lib/floorplanItems';
import { metresOf } from '@/lib/room/planLook';
import { findPlace } from '@/lib/room/place';

export const OUT = 'out', GLOW = '#8f7bff';
export const linkOf = (o, side) => (side && o?.tp?.[side]) || null;
export const canLink = (o) => !!o && !isWindow(o.kind);
export const roomLabel = (r) => r?.name || 'Unnamed room';

// Where a link goes, as an address in the app
export const hrefOf = (l) => (l.r === OUT
  ? `/world/${l.w}/map?${new URLSearchParams({ map: l.l, walk: l.m, door: l.d })}`
  : `/world/${l.w}/room/${l.m}?${new URLSearchParams({ floor: l.f, room: l.r, from: l.d })}`);

// The sides of a floor's wall that can be stood on: room ids, and 'out'
export function sidesOf(floor, wallId) {
  const rooms = (floor._faces?.rooms || []).filter((f) => f.roomId && (f.walls.has(wallId) || f.holes?.some((h) => h.walls.has(wallId)))).map((f) => f.roomId); // (or the walls of a room in its middle)
  return rooms.length === 1 && floor._faces.outer?.has(wallId) ? [...rooms, OUT] : rooms;
}
// Every way through a building, once for each side: [{ floor, wall, o, side, room, other }]
export const doorsOf = (plan) => plan.floors.flatMap((floor) => floor.walls.flatMap((wall) => (wall.openings || []).filter(canLink).flatMap((o) => {
  const sides = sidesOf(floor, wall.id), of = (s) => floor.rooms.find((r) => r.id === s);
  return sides.map((side) => ({ floor, wall, o, side, room: of(side), other: sides.length > 1 ? sides.find((s) => s !== side) : null, beyond: of(sides.find((s) => s !== side)) }));
})));

// edits: [{ f, wall, id, side, link: the new one, or null to take it off }]
export function applyLinks(plan, edits) {
  let done = 0;
  for (const e of edits) {
    const o = plan.floors.find((f) => f.id === e.f)?.walls.find((w) => w.id === e.wall)?.openings.find((x) => x.id === e.id); if (!o) continue; done++;
    const tp = { ...o.tp }; if (e.link) tp[e.side] = e.link; else delete tp[e.side]; if (Object.keys(tp).length) o.tp = tp; else delete o.tp;
  }
  return done;
}

// A new door in a room, like one there already is, in the longest clear stretch of its walls: { floor, wall, o, side }, or null where there is no space
export function addDoor(plan, floor, roomId, like) {
  const M = metresOf(plan), from = like?.M || M, nodes = new Map(floor.nodes.map((n) => [n.id, n])), face = floor._faces?.rooms.find((f) => f.roomId === roomId); let best = null;
  for (const wall of floor.walls) {
    if (!face?.walls.has(wall.id) || ['none', 'fence'].includes(wall.style?.dash)) continue; const sm = wallSamples(wall, nodes), L = wallLength(sm);
    for (const k of [0.5, 0.15, 0.85]) { const clear = clearAt(wall, sm, L * k), n = clear + (floor._faces.outer?.has(wall.id) ? 0.5 : 0) + (k === 0.5 ? 0.1 : 0); if (!best || n > best.n) best = { wall, sm, s: L * k, clear, n }; }
  }
  if (!best || best.clear * M < 0.6) return null;
  const { kind = 'door', c, mc, width = openingKind('door').width / from } = like?.o || {}, wide = Math.min((width * from) / M, best.clear * 0.9), s = freeSpot(best.wall, best.sm, best.s, wide); if (s === null) return null;
  const o = { id: Math.random().toString(36).slice(2, 9), t: tAtS(best.sm, s), width: wide, kind, flip: 0, ...(c ? { c } : {}), ...(mc ? { mc } : {}), ...(openingKind(kind).form === 'cave' ? { sd: newSeed() } : {}) };
  (best.wall.openings ||= []).push(o); return { floor, wall: best.wall, o, side: roomId };
}

// A small building with one room, for a place that has none yet, standing on its land
export async function makeArrival({ worldId, name, land }) {
  const plan = emptyPlan('other'), floor = plan.floors[0]; addRect(floor, 10, 8, 14, 12); refreshFloor(floor, 'wood'); if (floor.rooms[0]) floor.rooms[0].name = 'Arrival hall';
  const id = () => Math.random().toString(36).slice(2, 9), back = floor.walls.find((w) => { const [p, q] = [w.a, w.b].map((n) => floor.nodes.find((m) => m.id === n)); return p.y === 8 && q.y === 8; }), thing = (kind, x, y) => { const d = itemDef(kind); return { id: id(), kind, x, y, w: d.w, h: d.h, rot: 0 }; };
  if (back) (back.openings ||= []).push({ id: id(), t: 0.5, width: 1.2 / metresOf(plan), kind: 'window', flip: 0 }); floor.items = ['rug', 'table', 'lamp'].map((k, i) => thing(k, i ? 12.9 : 12, i ? 9 : 10));
  const map = await base44.entities.WorldMap.create({ world_id: worldId, name, scale_type: 'interior', map_kind: 'floorplan', building_type: 'other', ...(land ? { parent_map_id: land.id } : {}), width: 800, height: 600, on_globe: false, canvas_data: serializePlan(plan) });
  if (land) await base44.entities.MapPin.create({ map_id: land.id, world_id: worldId, label: name, linked_map_id: map.id, x: (land.width || 800) / 2, y: (land.height || 600) / 2 }).catch((err) => console.error('It was not put on the map', err));
  return map;
}

// The land a building stands on, or null
export const landOf = async (map, plan, maps) => { const f = plan.floors.find((q) => q.rooms.length); if (!f) return null; const p = await findPlace({ map_id: map.id, floor_id: f.id, room_id: f.rooms[0].id }, maps).catch(() => null); return p?.land || null; };

// Changes doors in a floorplan that isn't open here. fn(plan) → false: nothing to change
export async function editFar(mapId, fn) {
  const map = await base44.entities.WorldMap.get(mapId), was = newestPlan(map), plan = parsePlan(was, map.building_type); if (fn(plan) === false) return true;
  const s = serializePlan(plan); if (s.length > PLAN_FULL && s.length > (was || '').length) throw new Error('full');
  markSent(mapId, s, map.canvas_data || ''); const back = await base44.entities.WorldMap.update(mapId, { canvas_data: s }); if (back && 'id' in back && back.canvas_data !== s) throw new Error('the server did not keep the plan'); return true;
}

// Takes the far end's way back off, if it still leads here
export const unlinkFar = (link, here) => editFar(link.m, (plan) => { const f = plan.floors.find((q) => q.id === link.f), wall = f?.walls.find((w) => w.openings?.some((o) => o.id === link.d)), back = linkOf(wall?.openings.find((o) => o.id === link.d), link.r); return back?.m === here.m && back.d === here.d && back.r === here.r ? applyLinks(plan, [{ f: f.id, wall: wall.id, id: link.d, side: link.r, link: null }]) > 0 : false; });
