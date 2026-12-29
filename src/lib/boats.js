import { base44 } from '@/api/base44Client';
import { doorsOf, OUT } from '@/lib/doorLinks';
import { addRect } from '@/lib/floorplanGeom';
import { emptyPlan, parsePlan, refreshFloor, serializePlan } from '@/lib/floorplan';
import { itemDef } from '@/lib/floorplanItems';
import { AFLOAT } from '@/lib/harbourItems';
import { houseShell, shellPlan } from '@/lib/landscape/houseShells';
import { boatName } from '@/lib/landscape/parts';
import { parseLook } from '@/lib/landscape/planBuilding';
import { SHIPS, shipPlan } from '@/lib/shipPlans';
import { vehiclePlan } from '@/lib/vehicles';

// Going aboard: every boat on a map can have an inside, which may be far bigger than its hull. The inside is a floorplan
// like any other. Which one it is, is kept in the look of the pin the boat stands on: { aboard: { [boat]: map id } }
//   boat: 'hull' for a ready-made boat by itself · its name for one at a ready-made dock (see boatName) · the id of its piece for one drawn on a
//   floorplan · 't' and its number for one drawn on a town's map · 'visiting_ship', 'visiting_boat' for those that only call at a harbour

export const HULL = 'hull';
export const isBoat = (kind) => AFLOAT.has(kind) && kind !== 'sea_buoy';
export const boatLabel = (kind) => (kind === 'boat' ? 'Boat' : itemDef(kind)?.label || 'Boat');
export const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);

// What can be inside: [key, name, about, how it is made]
const ship = (design) => ({ size, metric }) => shipPlan({ design, size, metric }), craft = (design) => ({ size, metric }) => vehiclePlan({ design, size, metric }), house = (key) => ({ metric }) => shellPlan(key, metric, true);
const blank = ({ metric }) => { const plan = emptyPlan('ship', metric), f = plan.floors[0]; addRect(f, 10, 7, 20, 13); refreshFloor(f, 'wood'); if (f.rooms[0]) f.rooms[0].name = 'Cabin'; const n = new Map(f.nodes.map((q) => [q.id, q])), low = [...f.walls].sort((a, b) => n.get(b.a).y + n.get(b.b).y - n.get(a.a).y - n.get(a.b).y)[0]; if (low) low.openings = [{ id: 'gangway', t: 0.5, width: 0.7, kind: 'door', flip: 0 }]; return { plan, building_type: 'ship' }; };
const ships = Object.fromEntries(SHIPS.map((s) => [s.key, s]));
const deck = (key, label = ships[key].label) => [key, label, ships[key].about, ship(key), true];
export const INSIDES = [
  ['Ships', [deck('sloop'), deck('caravel'), deck('galleon'), deck('frigate'), deck('riverboat'), deck('steamer'),
    ['narrowboat', 'Canal boat', 'One long cosy cabin', craft('narrowboat'), true], ['submarine', 'Submarine', 'Under the waves', craft('submarine'), true], deck('scout')]],
  ['Not like a ship at all', [['cottage', 'Cottage', 'A small home', house('cottage')], ['tavern', 'Tavern', 'A bar, a hearth and rooms', house('tavern')], ['meadhall', 'Mead hall', 'Long tables and a fire', house('meadhall')],
    ['greatlibrary', 'Great library', 'Shelves upon shelves', house('greatlibrary')], ['palace', 'Palace round a garden', 'As grand as it gets', house('palace')], ['crystalcave', 'Crystal caverns', 'A cave in a boat', house('crystalcave')]]],
  ['To fill yourself', [['blank', 'One empty room', 'Draw the rest as you like', blank]]],
];
const every = INSIDES.flatMap(([, l]) => l);
export const insideOf = (key) => { const q = every.find((e) => e[0] === key); return q && { key: q[0], label: q[1], about: q[2], make: q[3], sized: !!q[4] }; };
const USUAL = { swan_boat: 'palace', fishing_boat: 'caravel', longship_moored: 'meadhall', merchant_cog: 'caravel', galleon_moored: 'galleon', steam_tug: 'steamer', hover_skiff: 'scout' };
export const usualInside = (kind) => USUAL[kind] || 'cottage';

// → a new floorplan to be the inside of a boat. on: the map its pin is on
export async function makeInside({ worldId, on, choice, size = 1, metric = true, name }) {
  const { plan, building_type } = insideOf(choice).make({ size, metric });
  return base44.entities.WorldMap.create({ world_id: worldId, name, scale_type: 'interior', map_kind: 'floorplan', building_type, parent_map_id: on, width: 800, height: 600, on_globe: false, canvas_data: serializePlan(plan) });
}
// a name nothing else on the planet has yet
export const insideName = (called, maps) => { const base = `Inside the ${lower(called)}`, has = new Set(maps.map((m) => m.name)); let n = 1; while (has.has(n > 1 ? `${base} ${n}` : base)) n++; return n > 1 ? `${base} ${n}` : base; };

const slim = (look) => Object.fromEntries(Object.entries(look).filter(([, v]) => v));
export const aboardOf = (look, boat) => parseLook(look).aboard?.[boat] || '';
// a pin's look with another inside for that boat, as it is kept
export const lookAboard = (look, boat, mapId) => { const l = parseLook(look); return JSON.stringify(slim({ ...l, aboard: { ...l.aboard, [boat]: mapId } })); };
// The insides of a ready-made dock's boats, once that has become this floorplan: from the names of its boats to the ids of their pieces
export function carryAboard(aboard, plan) {
  if (!aboard) return undefined; const seen = {}, out = {}; for (const it of plan.floors.flatMap((f) => f.items || [])) { if (!isBoat(it.kind)) continue; const to = aboard[boatName(it.kind, seen)] || aboard[HULL]; if (to) out[it.id] = to; }
  return Object.keys(out).length ? out : undefined;
}
// only those whose floorplans are known
export const keepAboard = (look, known) => { if (!look?.includes?.('"aboard"')) return look; const l = parseLook(look), kept = Object.entries(l.aboard || {}).filter(([, id]) => known(id)); return JSON.stringify(slim({ ...l, aboard: kept.length ? Object.fromEntries(kept) : undefined })); };

// where one comes in: by its own way in from outside, on the lowest floor above the ground or water → { floor, room, id: the door } or null
export function wayIn(map) {
  let plan; try { plan = parsePlan(map.canvas_data, map.building_type); } catch { return null; }
  const by = doorsOf(plan).filter((d) => d.side !== OUT && d.other === OUT).sort((a, b) => Math.abs(a.floor.level) - Math.abs(b.floor.level))[0]; if (by) return { floor: by.floor.id, room: by.side, id: by.o.id };
  const drawn = (f) => f.rooms.find((r) => !r.void && f._faces?.rooms.some((q) => q.roomId === r.id)), floor = [...plan.floors].sort((a, b) => Math.abs(a.level) - Math.abs(b.level)).find(drawn); return floor ? { floor: floor.id, room: drawn(floor).id } : null;
}
// a ready-made boat, ship or vehicle, by itself
export const wholeCraft = (map) => { const s = map?.shell && houseShell(map.shell); return !!s && !s.own && !!(s.boat || s.design); };
