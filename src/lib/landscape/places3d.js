import { mapKind } from '@/lib/mapKinds';
import { townEdge } from '@/lib/town/townDoc';
import { pointInPolygon } from '@/lib/borderSnap';
import { shellMap, shellOn } from './houseShells';
import { parseLook } from './planBuilding';
import { SETTLEMENTS, TOWN_M } from './settlement';

// What can stand on the 3D map: buildings (floorplans), hamlets, towns, cities and
// kingdoms. Each stands wherever a pin links to its map.
export const PLACE_KINDS = ['floorplan', 'hamlet', 'town', 'city', 'kingdom'];
export const placeKind = (map) => { const k = map ? mapKind(map) : ''; return PLACE_KINDS.includes(k) ? k : null; };
// what a pin stands for: the map it links to, or one of the ready-made houses
export const standsOn = (pin, byId) => { const m = byId.get(pin?.linked_map_id); return m || (pin?.linked_map_id ? null : shellMap(shellOn(pin))); };
export const isSettlement = (map) => SETTLEMENTS.includes(placeKind(map));
export const KIND_WORD = { floorplan: 'building', hamlet: 'hamlet', town: 'town', city: 'city', kingdom: 'kingdom' };

const read = (v) => { try { return v ? JSON.parse(v) : null; } catch { return null; } };
export const rectOf = (m) => { const r = read(m?.parent_rect); return r && Number.isFinite(r.x) && r.w > 0 && r.h > 0 ? r : null; };
export const KINGDOM_AREA = { w: 120, h: 90 }; // a new kingdom's land, in map units

// A map's area moves along when its pin is moved: the new parent_rect, or null when it stays.
export function followRect(map, from, to, parentId) {
  const r = rectOf(map); if (!r || map.parent_map_id !== parentId) return null; const m = Math.max(r.w, r.h) * 0.05;
  if (from.x < r.x - m || from.x > r.x + r.w + m || from.y < r.y - m || from.y > r.y + r.h + m) return null; const n = (v) => +v.toPrecision(7);
  return JSON.stringify({ x: n(r.x + to.x - from.x), y: n(r.y + to.y - from.y), w: r.w, h: r.h });
}

// What a place holds, measured from its pin:
//   kids: places that stand inside it, [{ id, map, look, x, y, r }] (x, y in its own map units; dx, dy from its pin in the open map's units, for a kingdom)
//   edge: a kingdom's border, [[dx, dy]…] in the open map's units, or a town's in metres · bordered: a border drawn on the open map already follows it
export function insideOf(map, pin, { pins = [], maps = [], here = [], territories = [], depth = 0 } = {}) {
  const kind = placeKind(map); if (!kind || kind === 'floorplan' || depth > 1) return { kids: [], edge: null };
  const W = map.width || 800, H = map.height || 600, byId = new Map(maps.map((m) => [m.id, m])), taken = new Set(kind === 'kingdom' ? here.map((p) => p.linked_map_id).filter(Boolean) : []); // (a town also pinned on the open map stands there already)
  const r0 = kind === 'kingdom' ? rectOf(map) : null, own = r0 && pin && map.parent_map_id === pin.map_id && followRect(map, pin, pin, pin.map_id) ? r0 : null, w = r0?.w || KINGDOM_AREA.w, h = r0?.h || KINGDOM_AREA.h;
  const ox = own ? own.x - pin.x : -w / 2, oy = own ? own.y - pin.y : -h / 2, out = ([x, y]) => [ox + (x / W) * w, oy + (y / H) * h];
  const kids = pins.filter((p) => p.map_id === map.id && p.linked_map_id !== map.id && !(p.linked_map_id && taken.has(p.linked_map_id))).map((p) => ({ p, m: standsOn(p, byId) })).filter(({ m }) => { const k = placeKind(m); return k && k !== 'kingdom' && (kind === 'kingdom' || k === 'floorplan'); })
    .map(({ p, m }) => ({ id: p.id, map: m, look: p.building_look, x: p.x, y: p.y, r: 6 / TOWN_M / 1.6, ...(kind === 'kingdom' ? { d: out([p.x, p.y]) } : {}) }));
  if (kind === 'kingdom' && pin) for (let i = kids.length - 1; i >= 0; i--) { const k = kids[i]; if (k.map.shell && here.some((p) => !p.linked_map_id && p.building_look === k.look && Math.hypot(p.x - pin.x - k.d[0], p.y - pin.y - k.d[1]) < 0.2)) kids.splice(i, 1); } // (nor a house that was copied from there)
  if (kind !== 'kingdom') { const t = townEdge(map); return { kids, edge: t && t.edge.map(([x, y]) => [(x - t.at[0]) * TOWN_M, (y - t.at[1]) * TOWN_M]) }; } // (a town's, in metres)
  const drawn = read(map.focus_outline); let edge = (Array.isArray(drawn) && drawn.length > 2 ? drawn : Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * Math.PI * 2, q = (v) => Math.sign(v) * Math.abs(v) ** 0.6; return [(0.5 + q(Math.cos(a)) * 0.5) * W, (0.5 + q(Math.sin(a)) * 0.5) * H]; })).map(out);
  const at = edge.map(([x, y]) => [x + (pin?.x || 0), y + (pin?.y || 0)]), near = ([x, y], pts) => pts.some((p) => Math.hypot((p[0] ?? p.x) - x, (p[1] ?? p.y) - y) < Math.max(1, w * 0.02));
  const bordered = !!pin && territories.some((t) => { const pts = typeof t.points === 'string' ? read(t.points) : t.points; return Array.isArray(pts) && pts.length > 2 && at.filter((q) => near(q, pts)).length > at.length * 0.8; });
  return { kids, edge, bordered };
}
export const insideSig = (o) => [o.bordered ? 1 : 0, o.edge, o.kids.filter((k) => !k.map.shell).map((k) => [k.id, ...(k.d ? [k.x, k.y, k.d, k.look] : []), k.map.updated_date, (k.map.canvas_data || '').length])];
// the ready-made houses in it, which come and go without the land being drawn again, and where a town's other buildings stand
export const housesSig = (o) => JSON.stringify(o.kids.map((k) => (k.map.shell || !k.d ? [k.id, k.x, k.y, k.look, k.map.shell && k.map.id] : k.inside?.kids.length ? [k.id, housesSig(k.inside)] : 0)).filter(Boolean));
// The bordered place a spot lies in: { pin, map, x, y (on its own map), turn, size } or null. metres: to one unit of the map the spot is on
export function placeAt(x, y, pins, byId, metres) {
  for (const pin of pins) {
    const map = byId.get(pin.linked_map_id), t = map && isSettlement(map) && townEdge(map); if (!t) continue; const q = townSpots(pin, t.at, metres), at = q.into(x, y);
    if (pointInPolygon(at, t.edge)) return { pin, map, x: Math.round(at[0] * 1000) / 1000, y: Math.round(at[1] * 1000) / 1000, turn: q.turn, size: q.size };
  }
  return null;
}
// Where a spot on a town's map lies on the map its pin is on, and the other way round.
export function townSpots(pin, at, metres) {
  const { turn, size } = parseLook(pin.building_look), a = (turn * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), k = (TOWN_M * size) / metres;
  return { turn, size, out: (x, y) => { const u = (x - at[0]) * k, v = (y - at[1]) * k; return [pin.x + u * c - v * n, pin.y + u * n + v * c]; }, into: (x, y) => { const u = (x - pin.x) / k, v = (y - pin.y) / k; return [at[0] + u * c + v * n, at[1] - u * n + v * c]; } };
}
// a look as it is on the land, told in the town's own terms (which may itself be turned or larger)
export const lookInside = (look, { turn, size }) => { const l = parseLook(look), n = { ...l, turn: (((l.turn - turn) % 360) + 360) % 360, size: Math.round((l.size / size) * 1000) / 1000 }; for (const k of Object.keys(n)) if (!n[k] || (k === 'size' && n[k] === 1)) delete n[k]; return n; };
