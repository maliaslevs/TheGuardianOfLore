import { base44 } from '@/api/base44Client';
import { openingBase, parsePlan, wallSamples } from '@/lib/floorplan';
import { ASSETS, CULTURE_BUILDINGS } from '@/lib/town/assets';
import { parseTownDoc } from '@/lib/town/townDoc';
import { parseLook } from '@/lib/landscape/planBuilding';
import { inPoly } from '@/lib/floorplanGeom';

// Where a planet's office is: which room of which building, which way its
// windows face, and the spot on the land where the building stands.

export { parseRef } from './officeRef';
const isTown = (m) => ['town', 'city', 'hamlet', 'village'].includes(m?.map_kind) || m?.scale_type === 'town';
const TREES = { tree: 'oak', pine: 'pine', forest: 'oak', bush: 'bush' }, NOT_HOMES = ['stall', 'well'];
const HOMES = new Set([...ASSETS.Buildings, ...CULTURE_BUILDINGS].map((a) => a.id).filter((id) => !NOT_HOMES.includes(id)));
// A town's buildings and trees, for the view.
export const townStamps = (map) => parseTownDoc(map.canvas_data, map.seed).stamps.map((s) => ({ ...s, tree: TREES[s.stampId], house: HOMES.has(s.stampId) })).filter((s) => s.tree || s.house);
const rectOf = (m) => { try { const r = JSON.parse(m?.parent_rect || 'null'); return r && Number.isFinite(r.x) ? r : null; } catch { return null; } };
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const compass = ([x, y]) => COMPASS[(Math.round(Math.atan2(x, -y) / (Math.PI / 4)) + 8) % 8];

// The map whose coast a planet's ship sails along: a whole land rather than a part of one.
export const seaMap = (maps) => maps.filter((m) => m.map_kind !== 'floorplan' && !isTown(m)).sort((a, b) => !!a.parent_map_id - !!b.parent_map_id || String(a.created_date || '').localeCompare(String(b.created_date || '')))[0] || null;

// The room's size in metres, how many windows it has and where the main ones look.
export function readRoom(plan, floor, room) {
  const face = floor._faces?.rooms.find((f) => f.roomId === room.id), metre = plan.unit * (plan.unit_label === 'm' ? 1 : 0.3048);
  if (!face) return { width: 8, depth: 8, heading: [0, -1], windows: 0 };
  const nodes = new Map(floor.nodes.map((n) => [n.id, n])), out = {};
  let windows = 0;
  for (const w of floor.walls) {
    if (!face.walls.has(w.id)) continue;
    const sm = wallSamples(w, nodes); if (sm.length < 2) continue;
    const a = sm[0], b = sm[sm.length - 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len]; if (inPoly([mid[0] + n[0] * 0.2, mid[1] + n[1] * 0.2], face.poly)) n = [-n[0], -n[1]];
    const panes = (w.openings || []).filter((o) => ['window', 'slit'].includes(openingBase(o.kind))); windows += panes.length;
    const outer = floor._faces.outer?.has(w.id), score = panes.reduce((s, o) => s + (o.width || 1) * 10, 0) + (outer ? len * 0.1 : 0), k = `${Math.round(n[0] * 4)},${Math.round(n[1] * 4)}`;
    (out[k] ||= { n, score: 0 }).score += score;
  }
  const heading = Object.values(out).sort((p, q) => q.score - p.score)[0]?.n || [0, -1];
  // across and along, seen by someone facing the windows
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, y] of face.poly) { const u = x * -heading[1] + y * heading[0], v = x * heading[0] + y * heading[1]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const fit = (n) => Math.max(7.4, Math.min(11, n)); // big enough for the furniture
  return { width: fit((u1 - u0) * metre), depth: fit((v1 - v0) * metre), heading, windows, area: face.area };
}

// the pin of the boat it is the inside of (see lib/boats.js). id: that pin, where one came in by it
async function boatPin(building, id = null) {
  const has = (p) => (p.building_look || '').includes('"aboard"') && Object.values(parseLook(p.building_look).aboard || {}).includes(building.id);
  return (await base44.entities.MapPin.filter(id ? { id } : { world_id: building.world_id }).catch(() => [])).filter(has)[0] || null;
}
// ref: { map_id, floor_id, room_id } · boat: the pin of the boat one came into it by
// → pin: the one it stands on · afloat: it is the inside of a boat
// → { status: 'none' | 'gone' | 'unplaced' | 'placed', … } · north: the way the top of the plan points, on the map
export async function findPlace(ref, maps) {
  if (!ref) return { status: 'none' };
  const building = maps.find((m) => m.id === ref.map_id); if (!building) return { status: 'gone' };
  const plan = parsePlan(building.canvas_data, building.building_type), floor = plan.floors.find((f) => f.id === ref.floor_id) || plan.floors.find((f) => f.rooms.some((r) => r.id === ref.room_id));
  const room = floor?.rooms.find((r) => r.id === ref.room_id); if (!room) return { status: 'gone', building };
  const base = { building, floor, room, level: Math.max(0, floor.level || 0), north: [0, -1], ...readRoom(plan, floor, room), ...(ref.made && ref.size ? { width: ref.size[0], depth: ref.size[1] } : {}) };
  const pinTo = async (id) => (await base44.entities.MapPin.filter({ linked_map_id: id }).catch(() => [])).sort((a, b) => String(a.created_date || '').localeCompare(String(b.created_date || '')))[0]; // the first place it was put
  const pin = (ref.boat && await boatPin(building, ref.boat)) || (await pinTo(building.id)) || (!ref.boat && await boatPin(building)), afloat = !!pin && pin.linked_map_id !== building.id, host = pin && maps.find((m) => m.id === pin.map_id);
  if (!host) return { status: 'unplaced', ...base };
  if (!isTown(host)) { const a = (parseLook(pin.building_look).turn * Math.PI) / 180, turned = ([hx, hy]) => [hx * Math.cos(a) - hy * Math.sin(a), hx * Math.sin(a) + hy * Math.cos(a)]; base.heading = turned(base.heading); base.north = turned(base.north); }
  if (!isTown(host)) return { status: 'placed', ...base, land: host, x: pin.x, y: pin.y, where: host.name, sunk: !afloat && !!parseLook(pin.building_look).deep, pin, afloat };
  const town = { map: host, x: pin.x, y: pin.y }, r = rectOf(host), parent = maps.find((m) => m.id === host.parent_map_id);
  if (parent && r) return { status: 'placed', ...base, pin, afloat, town, land: parent, x: r.x + (pin.x / (host.width || 800)) * r.w, y: r.y + (pin.y / (host.height || 600)) * r.h, where: `${host.name}, ${parent.name}` };
  const tp = await pinTo(host.id), tl = tp && maps.find((m) => m.id === tp.map_id);
  return { status: 'placed', ...base, pin, afloat, town, land: tl || null, x: tp?.x, y: tp?.y, where: tl ? `${host.name}, ${tl.name}` : host.name };
}