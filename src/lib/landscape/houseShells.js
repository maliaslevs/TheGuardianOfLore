import { addRect, addRound, addWall, newId } from '@/lib/floorplanGeom';
import { isOwnKey, ownHouse } from './ownHouses';
import { itemDef } from '@/lib/floorplanItems';
import { SHIPS, shipPlan } from '@/lib/shipPlans';
import { VEHICLES, vehiclePlan } from '@/lib/vehicles';
import { blankFloor, emptyPlan, refreshFloor, serializePlan, wallLength, wallSamples } from '@/lib/floorplan';
import { usualColours } from './planBuilding';
import { drawShellFloor } from '@/lib/templates/draw';
import { furnishPlan } from '@/lib/templates/furnish';
import { LIGHTS } from '@/lib/templates/recipes';
import { FARM, HOMES, PUBLIC, SHOPS, TRADES } from '@/lib/templates/everyday';
import { CASTLES, CAVES, DUNGEONS, PALACES, TEMPLES, TOWERS } from '@/lib/templates/grand';
import { HARBOUR, MAGIC, SEA, SPACE, WORLD } from '@/lib/templates/faraway';

// Ready-made houses to place: only their outside stands on the map, with nothing to
// open or keep in the list of maps. Each is a small floorplan underneath, so any of
// them can be made into a floorplan of its own that fits its outside exactly.
// A pin stands for one when its look names it: building_look { shell: 'cottage', … }.
//   Lengths are squares of 1.5 m. door: the side it is on, and its kind · win: a window every so many squares
const rect = (...r) => (f) => addRect(f, ...r);
const split = (a, b) => (f) => addWall(f, a, b);
const UP = (x, y) => ({ kind: 'stairs', x, y, w: 1, h: 3, rot: 0, to: 'up' });
const IT = (kind, x, y, rot = 0) => ({ kind, x, y, rot }); // furniture as large as it usually is
const FIRST = [
  { key: 'cottage', label: 'Cottage', group: 'Homes', type: 'house', floors: [{ draw: [rect(0, 0, 6, 4), split([3.6, 0], [3.6, 4])], rooms: [['Main room', 1.8, 2], ['Bedroom', 4.8, 2]], inner: [[3.6, 3]] }] },
  { key: 'hut', label: 'Round hut', group: 'Homes', type: 'house', wall: '#c9ab80', roof: '#a88b4e', floors: [{ draw: [(f) => addRound(f, 2, 2, 2, 2)], rooms: [['Hut', 2, 2]] }], win: 9 },
  { key: 'longhouse', label: 'Longhouse', group: 'Homes', type: 'house', wall: '#b59a72', roof: '#8d7647', floors: [{ draw: [rect(0, 0, 12, 4), split([8.5, 0], [8.5, 4])], rooms: [['Hall', 4, 2], ['Store', 10, 2]], inner: [[8.5, 2]] }], win: 3.4 },
  { key: 'townhouse', label: 'Town house', group: 'Homes', type: 'inn', wall: '#e4d8bd', roof: '#93503a', floors: [{ draw: [rect(0, 0, 4, 7), split([0, 4], [4, 4])], rooms: [['Front room', 2, 5.5], ['Kitchen', 2, 2]], inner: [[1, 4]], items: [UP(3.4, 2)] }, { draw: [rect(0, 0, 4, 7), split([0, 4], [4, 4])], rooms: [['Bedroom', 2, 5.5], ['Landing', 2, 2]], inner: [[1, 4]] }] },
  { key: 'corner', label: 'Corner house', group: 'Homes', type: 'house', roof: '#7d4a37', floors: [{ draw: [rect(0, 0, 8, 4), rect(0, 4, 4, 8)], rooms: [['Hall', 4, 2], ['Kitchen', 2, 6]], inner: [[2, 4]] }] },
  { key: 'farmhouse', label: 'Farmhouse', group: 'Homes', type: 'house', wall: '#e2d6bf', roof: '#6d5a44', floors: [{ draw: [rect(0, 0, 9, 5), rect(5.5, 5, 9, 8), split([5.5, 0], [5.5, 5])], rooms: [['Kitchen', 2.7, 2.5], ['Parlour', 7.2, 2.5], ['Dairy', 7.2, 6.5]], inner: [[5.5, 4.3], [7.2, 5]], items: [UP(4.8, 2)] }, { draw: [rect(0, 0, 9, 5), split([5.5, 0], [5.5, 5])], rooms: [['Bedroom', 2.7, 2.5], ['Small bedroom', 7.2, 2.5]], inner: [[5.5, 3.8]] }] },
  { key: 'manor', label: 'Manor house', group: 'Palaces and manors', type: 'manor', floors: [0, 1].map((n) => ({ draw: [rect(0, 0, 15, 6), rect(0, 6, 5, 10), rect(10, 6, 15, 10), split([5, 0], [5, 6]), split([10, 0], [10, 6])], rooms: n ? [['Library', 2.5, 3], ['Gallery', 7.5, 3], ['Bedroom', 12.5, 3], ['West chamber', 2.5, 8], ['East chamber', 12.5, 8]] : [['Dining room', 2.5, 3], ['Great hall', 7.5, 3], ['Parlour', 12.5, 3], ['Kitchen', 2.5, 8], ['Study', 12.5, 8]], inner: [[5, 4], [10, 4], [2.5, 6], [12.5, 6]], ...(n ? {} : { items: [UP(6, 2)] }) })), door: ['s', 'double', 7.5], win: 2.4 },
  { key: 'shop', label: 'Shop', group: 'Trades', type: 'inn', wall: '#dcc79c', roof: '#55695c', floors: [{ draw: [rect(0, 0, 5, 6), split([0, 2.6], [5, 2.6])], rooms: [['Shop', 2.5, 4.4], ['Back room', 1.6, 1.3]], inner: [[1.5, 2.6]], items: [UP(4.35, 4.3)] }, { draw: [rect(0, 0, 5, 6)], rooms: [['Rooms above', 2.5, 3]] }] },
  { key: 'inn', label: 'Inn', group: 'Trades', type: 'inn', roof: '#7d4f33', floors: [{ draw: [rect(0, 0, 11, 6), rect(7, 6, 11, 10), split([7, 0], [7, 6])], rooms: [['Taproom', 3.5, 3], ['Kitchen', 9, 3], ['Store', 9, 8]], inner: [[7, 4.5], [9, 6]], items: [UP(6.3, 1.8)] }, { draw: [rect(0, 0, 11, 6), rect(7, 6, 11, 10), split([3.6, 0], [3.6, 6]), split([7, 0], [7, 6])], rooms: [['Guest room', 1.8, 3], ['Landing', 5.3, 3], ['Guest room', 9, 3], ['Innkeeper’s room', 9, 8]], inner: [[3.6, 4.5], [7, 4.5], [9, 6]] }], door: ['s', 'double'] },
  { key: 'smithy', label: 'Smithy', group: 'Trades', type: 'house', wall: '#a39a8c', roof: '#4c5258', floors: [{ draw: [rect(0, 0, 7, 5), split([4.6, 0], [4.6, 5])], rooms: [['Forge', 2.3, 2.5], ['Store', 5.8, 2.5]], inner: [[4.6, 3.6]] }], door: ['s', 'double', 2.3], win: 3.5 },
  { key: 'barn', label: 'Barn', group: 'Farm', type: 'house', wall: '#8f4a35', roof: '#5b4a3e', floors: [{ draw: [rect(0, 0, 10, 6)], rooms: [['Barn', 5, 3]] }], door: ['s', 'double'], win: 5 },
  { key: 'stable', label: 'Stable', group: 'Farm', type: 'house', wall: '#a07b52', roof: '#6d5138', floors: [{ draw: [rect(0, 0, 10, 3.6), split([2.5, 0], [2.5, 3.6]), split([5, 0], [5, 3.6]), split([7.5, 0], [7.5, 3.6])], rooms: [['Stall', 1.2, 1.8], ['Stall', 3.7, 1.8], ['Stall', 6.2, 1.8], ['Tack room', 8.8, 1.8]] }], door: ['s', 'door', 1.25, 3.75, 6.25, 8.75], win: 99 },
  { key: 'shed', label: 'Shed', group: 'Farm', type: 'house', wall: '#8a6a45', roof: '#5b4a3a', floors: [{ draw: [rect(0, 0, 2.6, 2)], rooms: [['Shed', 1.3, 1]] }], win: 99 },
  { key: 'chapel', label: 'Chapel', group: 'Temples and shrines', as: 'temple', type: 'other', wall: '#cfc7b6', roof: '#5a6470', floors: [{ draw: [rect(0, 2, 5, 11), rect(1, 0, 4, 2)], rooms: [['Nave', 2.5, 7], ['Chancel', 2.5, 1]], inner: [[2.5, 2, 'arch']] }], door: ['s', 'double'], win: 2.2 },
  { key: 'hall', label: 'Town hall', group: 'Public', type: 'manor', wall: '#d8ccb2', roof: '#4d5d6e', floors: [{ draw: [rect(0, 0, 10, 7), split([6.6, 0], [6.6, 7])], rooms: [['Hall', 3.3, 3.5], ['Clerks', 8.3, 3.5]], inner: [[6.6, 4.6]], items: [UP(7.4, 1.8)] }, { draw: [rect(0, 0, 10, 7)], rooms: [['Council chamber', 5, 3.5]] }], door: ['s', 'double', 3.3], win: 2 },
  { key: 'watchtower', label: 'Watchtower', group: 'Towers', type: 'tower', floors: [0, 1, 2].map((n) => ({ draw: [(f) => addRound(f, 2, 2, 2, 2)], rooms: [[n === 2 ? 'Lookout' : n ? 'Guard room' : 'Entrance', 2, 2]], items: n < 2 ? [{ ...IT('ladder', n ? 3.2 : 0.8, 2), w: 0.6, h: 1.2, to: 'up' }] : [] })), win: 5 },
  // docks: `decks` names the rooms under the sky, and what they are floored with; boats lie in those of water
  { key: 'jetty', label: 'Small jetty', group: 'Harbour', type: 'dock', floors: [{ draw: [rect(0, 0, 2, 8), rect(2, 0, 6, 6)], rooms: [['Jetty', 1, 4], ['Berth', 4, 3]], decks: { Jetty: 'wood', Berth: 'water' }, items: [IT('rowboat', 3.3, 2.6, 90), IT('mooring_post', 1.7, 0.7), IT('harbour_lamp', 0.4, 0.5), IT('fish_barrels', 0.55, 3.2, 90), IT('rope_coils', 0.6, 5.2, 90)], gates: [[1, 8]] }], win: 99, door: ['none'] },
  { key: 'pier', label: 'Fishing pier', group: 'Harbour', type: 'dock', floors: [{ draw: [rect(4, 3, 7, 14), rect(0, 0, 11, 3), rect(7, 3, 12, 12)], rooms: [['Pier', 5.5, 8], ['Pier head', 5.5, 1.5], ['Berth', 9, 7]], decks: { Pier: 'wood', 'Pier head': 'wood', Berth: 'water' }, open: [[5.5, 3]], items: [IT('fishing_boat', 9, 6.6, 90), IT('net_rack', 1.8, 0.6), IT('lobster_pots', 4.4, 0.6), IT('harbour_lamp', 10.5, 0.5), IT('harbour_lamp', 0.5, 2.5), IT('driftwood_bench', 7.7, 0.6), IT('fish_barrels', 4.6, 6.5, 90), IT('crate_stack', 4.9, 10.5, 90), IT('lifebuoy_post', 6.6, 12.8, 90)], gates: [[5.5, 14]] }], win: 99, door: ['none'] },
  { key: 'harbour', label: 'Harbour dock with a boathouse', group: 'Harbour', type: 'dock', floors: [{ draw: [rect(0, 10, 22, 14), rect(0, 0, 3, 10), rect(19, 0, 22, 10), rect(3, 0, 19, 10), rect(1, 14, 8, 19)], rooms: [['Quay', 11, 12], ['West jetty', 1.5, 5], ['East jetty', 20.5, 5], ['Harbour basin', 11, 5], ['Boathouse', 4.5, 16.5]], decks: { Quay: 'wood', 'West jetty': 'wood', 'East jetty': 'wood', 'Harbour basin': 'water' }, open: [[1.5, 10], [20.5, 10]], inner: [[4.5, 14, 'arch']], items: [IT('longship_moored', 5.4, 3.7, 90), IT('sail_dinghy', 11, 7.6, 90), IT('fishing_boat', 16.4, 4.8, 90), IT('harbour_crane', 14.5, 11.6, -90), IT('cargo_net', 17, 12.8), IT('barrel_cradle', 11, 13.2), IT('crate_stack', 19.6, 13), IT('fish_stall', 8, 13.3), IT('anchor_big', 9.6, 11), IT('harbour_lamp', 0.5, 0.5), IT('harbour_lamp', 21.5, 0.5), IT('harbour_lamp', 11, 10.5), IT('lobster_pots', 0.7, 4, 90), IT('net_rack', 21.4, 5, 90), IT('ships_bell', 13, 13.4), IT('boat_upturned', 3.6, 17.6, 0), IT('shipwright_bench', 6.6, 18.6, 180)], gates: [[13, 14, 2.4]] }], win: 3.5, door: ['none'] },
  { key: 'stonequay', label: 'Stone quay with a lighthouse', group: 'Harbour', type: 'dock', floors: [{ draw: [rect(0, 8, 24, 12), rect(20, 0, 24, 8), rect(0, 0, 20, 8)], rooms: [['Quay', 10, 10], ['Harbour arm', 22, 4], ['Berth', 10, 4]], decks: { Quay: 'stone', 'Harbour arm': 'stone', Berth: 'water' }, open: [[22, 8]], items: [IT('merchant_cog', 10.5, 5.4, 0), IT('rowboat', 2.4, 6.9, 180), IT('lighthouse', 22, 2), IT('harbour_crane', 7, 10, -90), IT('cargo_net', 9.6, 11.2), IT('crate_stack', 12, 11.2), IT('barrel_cradle', 14.4, 11.3), IT('harbour_lamp', 1, 8.7), IT('harbour_lamp', 16, 8.7), IT('gangplank', 16.6, 9.4, 90), IT('harbour_sign', 19, 11.3), IT('anchor_big', 3, 11)], gates: [[17.5, 12, 2.4]] }], win: 99, door: ['none'] },
  { key: 'royaldock', label: 'Royal docks with a galleon', group: 'Harbour', type: 'dock', wall: '#cfc4ae', roof: '#56616f', floors: [{ draw: [rect(0, 9, 34, 14), rect(0, 0, 4, 9), rect(30, 0, 34, 9), rect(4, 0, 30, 9), rect(12, 14, 22, 20)], rooms: [['Royal quay', 17, 11.5], ['West arm', 2, 4], ['East arm', 32, 4], ['Royal berth', 17, 4.5], ['Customs house', 17, 17]], decks: { 'Royal quay': 'stone', 'West arm': 'stone', 'East arm': 'stone', 'Royal berth': 'water' }, open: [[2, 9], [32, 9]], inner: [[17, 14, 'double']], items: [IT('galleon_moored', 17, 5, 0), IT('gondola_boat', 27, 1.6, 0), IT('swan_boat', 7, 1.6, 0), IT('lighthouse', 2, 2), IT('lighthouse', 32, 2), IT('prow_dragon', 10.5, 12.8), IT('prow_dragon', 23.5, 12.8, 180), ...[6, 12, 22, 28].map((x) => IT('harbour_lamp', x, 9.8)), IT('harbour_crane', 26, 11.6, -90), IT('cargo_net', 28.4, 12.8), IT('barrel_cradle', 5, 13.2), IT('ships_bell', 7.4, 13.2)], gates: [[8, 14, 3], [26, 14, 3]] }], win: 3, door: ['none'] },
  // boats and ships of their own, afloat: the first are the harbour's boats, the last can be walked through once made into a floorplan
  ...[['rowboat', 'Rowing boat'], ['canoe', 'Canoe'], ['gondola_boat', 'Gondola'], ['swan_boat', 'Swan boat'], ['sail_dinghy', 'Sailing dinghy'], ['fishing_boat', 'Fishing boat'], ['longship_moored', 'Longship'], ['merchant_cog', 'Merchant cog'], ['galleon_moored', 'Galleon'], ['steam_tug', 'Steam tug']].map(([boat, label]) => ({ key: `afloat_${boat}`, label, group: 'Ships and boats', type: 'dock', boat })),
  ...[['narrowboat', 'Canal boat', 'vehicle'], ['ferry', 'Ferry', 'vehicle'], ['submarine', 'Submarine', 'vehicle'], ['steamer', 'Steamship', 'ship']].map(([design, label, type]) => ({ key: `afloat_${design}`, label, group: 'Ships and boats', type, design })),
];
// …and the rest, each kind in a list of its own (see lib/templates). as: the kind of building it is offered under, where that is not its type
const MORE = [...HOMES, ...TRADES, ...SHOPS, ...FARM, ...PUBLIC, ...PALACES, ...CASTLES, ...TOWERS, ...TEMPLES, ...CAVES, ...DUNGEONS, ...WORLD, ...MAGIC, ...SEA, ...HARBOUR, ...SPACE];
const LAID = new Set(['narrowboat', 'ferry', 'submarine', 'steamer']); // (in the list above already)
const TRAVEL = [...SHIPS.filter((s) => !LAID.has(s.key)).map((s) => ({ key: s.type === 'ship' ? `afloat_${s.key}` : `space_${s.key}`, label: s.type === 'ship' ? `${s.label}, with its decks` : s.label, about: s.about, group: s.type === 'ship' ? 'Ships and boats' : 'Spaceships', type: s.type, design: s.key })), ...VEHICLES.filter((v) => v.on !== 'water').map((v) => ({ key: `ride_${v.key}`, label: v.label, about: v.about, group: 'Vehicles', type: 'vehicle', design: v.key }))];
export const SHELL_GROUPS = ['Homes', 'Trades', 'Farm', 'Public', 'Palaces and manors', 'Castles and keeps', 'Towers', 'Temples and shrines', 'Caves', 'Dungeons and tombs', 'Around the world', 'Magic and wonder', 'Under the sea', 'Harbour', 'Ships and boats', 'Space and future', 'Spaceships', 'Vehicles'];
export const HOUSE_SHELLS = ((all) => SHELL_GROUPS.flatMap((g) => all.filter((s) => s.group === g)))([...FIRST, ...MORE, ...TRAVEL]);
// those a new floorplan of a kind can start from: [[group, buildings]…]
export const shellsFor = (type) => SHELL_GROUPS.map((g) => [g, HOUSE_SHELLS.filter((s) => s.group === g && !s.boat && !s.design && (s.as || s.type) === type)]).filter(([, l]) => l.length);
export const houseShell = (key) => HOUSE_SHELLS.find((s) => s.key === key) || ownHouse(key); // (one of the app's, or one the person saved)

const OFF = [14, 9]; // where it is drawn on its sheet
const FLOORS = ['Ground floor', 'First floor', 'Second floor', 'Third floor', 'Fourth floor', 'Fifth floor'];
// one of the newer ones, written down as a list of rooms
function listPlan(s) {
  const p = emptyPlan(s.type, true), box = s.floors.flatMap((d) => Object.values(d.rooms)).map((b) => (b.length === 3 ? [b[0] - b[2], b[1] - b[2], b[0] + b[2], b[1] + b[2]] : b[0] === 'poly' ? ['min', 'max'].flatMap((m) => [0, 1].map((k) => Math[m](...b.slice(1).map((q) => q[k])))) : b[0] === 'cave' ? b.slice(1) : b));
  const [x0, y0, x1, y1] = [0, 1, 2, 3].map((k) => Math[k < 2 ? 'min' : 'max'](...box.map((b) => b[k]))); p.cols = Math.max(p.cols, Math.ceil(x1 - x0) + 8); p.rows = Math.max(p.rows, Math.ceil(y1 - y0) + 8);
  const off = [Math.round((p.cols - x1 - x0) / 2), Math.round((p.rows - y1 - y0) / 2)], first = p.floors[0].name, names = []; if (s.top) p.top = s.top; if (s.outer) p.outer = s.outer;
  p.floors = s.floors.map((d, i) => { const level = i + (s.base || 0), { floor, names: n } = drawShellFloor(s, d, level, s.names?.[i] || (level ? FLOORS[level] : first), off); names.push(n); return floor; }); return { plan: p, names };
}
// Its floorplan, new each time: { plan, building_type } · furnish: true (all of it), or 'open' (only what stands under the sky)
export function shellPlan(key, metric = true, furnish = false) {
  const s = houseShell(key); if (s.boat) { const { w, h } = itemDef(s.boat), [x, y] = OFF, p = emptyPlan('dock', metric), f = blankFloor(FLOORS[0], 0); addRect(f, x, y, x + Math.ceil(w), y + Math.ceil(h)); refreshFloor(f, 'water'); Object.assign(f.rooms[0], { name: s.label, open: true, floor: 'water' }); f.items = [{ id: newId(), kind: s.boat, x: x + Math.ceil(w) / 2, y: y + Math.ceil(h) / 2, w, h, rot: 0 }]; p.floors = [f]; return { plan: p, building_type: 'dock' }; } // (one berth, and the boat in it)
  if (s.design) return { plan: (s.type === 'vehicle' ? vehiclePlan : shipPlan)({ design: s.design, metric }).plan, building_type: s.type };
  const dress = (plan, names) => { const usual = usualColours(s.type); if (s.wall || s.roof) plan.hue = [s.wall || usual.wall, s.roof || usual.roof]; if (furnish) furnishPlan(plan, s.type, { names, fill: Object.assign({}, s.fill, ...s.floors.map((d) => d.fill || {})), light: s.deep ? 'jelly_lamp' : s.ground === 'plate' ? 'lightpost' : LIGHTS[s.type] || 'lamp', only: furnish === true ? null : furnish, seen: s.floors.flatMap((d) => d.bare || []) }); if (!metric) Object.assign(plan, { unit: 5, unit_label: 'ft' }); return { plan, building_type: s.type }; }; // (a square of 5 ft is the same but for an inch)
  if (!Array.isArray(s.floors[0].rooms)) { const { plan, names } = listPlan(s); return dress(plan, names); }
  const p = emptyPlan(s.type, true), [ox, oy] = OFF;
  p.floors = s.floors.map((d, level) => {
    const f = blankFloor(FLOORS[level], level); d.draw.forEach((go) => go(f)); refreshFloor(f, 'wood');
    f.nodes.forEach((n) => { n.x += ox; n.y += oy; }); f.walls.forEach((w) => { if (w.c) w.c = [w.c[0] + ox, w.c[1] + oy]; }); refreshFloor(f, 'wood');
    const nodes = new Map(f.nodes.map((n) => [n.id, n])), mids = f.walls.map((w) => { const sm = wallSamples(w, nodes), a = sm[0], b = sm[sm.length - 1], m = sm[Math.floor(sm.length / 2)]; return { w, L: wallLength(sm), a, b, mid: sm.length > 2 ? m : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], outer: f._faces.outer.has(w.id) }; });
    const low = Math.max(...mids.filter((q) => q.outer).map((q) => q.mid[1])), put = (w, t, width, kind) => { w.openings = [...(w.openings || []), { id: newId(), t, width, kind }]; };
    // doors between rooms, then to the street, then windows in what is left of the outside walls
    for (const [x, y, kind = 'door'] of d.inner || []) { const q = mids.filter((e) => !e.w.c).map((e) => { const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], t = ((x + ox - e.a[0]) * dx + (y + oy - e.a[1]) * dy) / (dx * dx + dy * dy); return { ...e, t, d: t < 0 || t > 1 ? 99 : Math.hypot(e.a[0] + dx * t - x - ox, e.a[1] + dy * t - y - oy) }; }).sort((e, g) => e.d - g.d)[0]; if (q?.d < 0.1) put(q.w, q.t, kind === 'arch' ? 1.4 : 0.8, kind); }
    const [, kind = 'door', ...spots] = s.door || [], south = mids.filter((q) => q.outer && (q.w.c ? q.mid[1] > low - 0.1 : Math.abs(q.a[1] - q.b[1]) < 0.01)), wide = kind === 'double' ? 1.4 : 0.8;
    if (!level && s.door?.[0] !== 'none') { const front = south.filter((q) => q.w.c || inside(f, q.mid[0], q.mid[1] - 0.2)), list = spots.length ? spots : [null]; for (const x of list) { const q = x === null ? front.sort((e, g) => g.mid[1] - e.mid[1] || g.L - e.L)[0] : front.filter((e) => (x + ox - e.a[0]) * (x + ox - e.b[0]) < 0).sort((e, g) => g.mid[1] - e.mid[1])[0]; if (q) put(q.w, x === null ? 0.5 : (x + ox - q.a[0]) / (q.b[0] - q.a[0]), wide, kind); } }
    const every = s.win || 2.8; if (every < 90) for (const q of mids) { if (!q.outer || q.L < 1.5) continue; const n = Math.max(1, Math.floor(q.L / every)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; if ((q.w.openings || []).some((o) => Math.abs(o.t - t) * q.L < o.width / 2 + 0.7)) continue; if (q.w.c && n === 1 && mids.indexOf(q) % 2) continue; put(q.w, t, 0.7, 'window'); } }
    for (const [name, x, y] of d.rooms) { const id = roomAt(f, x + ox, y + oy), r = f.rooms.find((e) => e.id === id); if (r) r.name = name; }
    if (d.decks) { // a dock: its rooms under the sky, where one walks on from one to the next, and where one comes ashore
      const on = (x, y, q) => { const dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], t = ((x + ox - q.a[0]) * dx + (y + oy - q.a[1]) * dy) / (dx * dx + dy * dy); return t > 0 && t < 1 && Math.hypot(q.a[0] + dx * t - x - ox, q.a[1] + dy * t - y - oy) < 0.1 ? t : null; };
      for (const r of f.rooms) if (d.decks[r.name]) Object.assign(r, { open: true, floor: d.decks[r.name] });
      for (const [x, y] of d.open || []) for (const q of mids) if (!q.w.c && on(x, y, q) !== null) { q.w.openings = []; q.w.style = { ...q.w.style, dash: 'none' }; }
      for (const [x, y, wide = 1.6] of d.gates || []) for (const q of mids) { const t = q.w.c ? null : on(x, y, q); if (t !== null) q.w.openings = [{ id: newId(), t, width: wide, kind: 'arch' }]; }
      for (const q of mids) if (q.w.openings?.length) { const near = f._faces.rooms.filter((e) => e.walls.has(q.w.id)).map((e) => f.rooms.find((r) => r.id === e.roomId)); if (near.every((r) => !r || r.open)) q.w.openings = q.w.openings.filter((o) => o.kind !== 'window'); }
    }
    f.items = (d.items || []).filter((it) => level < s.floors.length - 1 || it.to !== 'up').map((it) => ({ ...(it.w ? {} : { w: itemDef(it.kind).w, h: itemDef(it.kind).h }), ...it, id: newId(), x: it.x + ox, y: it.y + oy }));
    return f;
  });
  return dress(p, []);
}
const cross = (poly, x, y) => poly.reduce((on, [ax, ay], i) => { const [bx, by] = poly[(i + 1) % poly.length]; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !on : on; }, false);
const roomAt = (f, x, y) => f._faces.rooms.find((r) => cross(r.poly, x, y))?.roomId;
const inside = (f, x, y) => !!roomAt(f, x, y);

// The same for everything that stands on a map: a map of its own, the same one for every house of a kind.
const made = new Map();
export function shellMap(key) {
  const s = houseShell(key); if (!s) return null; if (s.own) return s.map;
  if (!made.has(key)) { const { plan, building_type } = shellPlan(key, true, 'open'); made.set(key, { ...(s.airy ? { airy: true } : {}), ...(s.floors?.some((d) => d.yards) ? { yards: true } : {}), id: `shell:${key}`, shell: key, name: s.label, map_kind: 'floorplan', scale_type: 'interior', building_type, canvas_data: serializePlan(plan), hues: { ...(s.wall ? { wall: s.wall } : {}), ...(s.roof ? { roof: s.roof } : {}) } }); }
  return made.get(key);
}

// a saved one is still itself while the person's own houses are being read
export const shellKey = (k) => houseShell(k)?.key || (isOwnKey(k) ? k : undefined);
// which house a pin stands for, if any
export function shellOn(pin) { const v = pin?.building_look; if (!v || pin.linked_map_id || !v.includes('"shell"')) return null; try { return shellKey(JSON.parse(v).shell) || null; } catch { return null; } }
// A street of them should not look all the same: each a little different in colour and size.
const WALLS = ['#e6dcc6', '#dccdae', '#d6c4a4', '#cfc0a5', '#d9cfc0', '#c9b48f'], ROOFS = ['#9a5139', '#84492f', '#6d5a44', '#7d5c3c', '#5f6b72', '#a3664a'];
const VARIED = new Set(['cottage', 'townhouse', 'corner', 'farmhouse', 'terrace', 'courtyard_house', 'garret']);
export const variedLook = (key, r = Math.random) => { const s = houseShell(key), own = VARIED.has(key), pick = (l) => l[Math.floor(r() * l.length)]; return { shell: key, size: Math.round((0.95 + r() * 0.12) * 100) / 100, ...(own ? { wall: pick(WALLS), roof: pick(ROOFS) } : {}), ...(s.deep ? { deep: true } : {}) }; };
