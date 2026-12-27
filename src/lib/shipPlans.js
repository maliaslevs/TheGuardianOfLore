import { emptyPlan, blankFloor, buildingType, openingKind, refreshFloor } from './floorplan';
import { DEFAULT_WALL_STYLE, addWall, bendThrough, inPoly, newId } from './floorplanGeom';
import { itemDef, linkDirs } from './floorplanItems';
import { lookOf, metresOf, planDefaults } from './room/planLook';

// Ships with several decks, of the sea and of space, as floorplans: a hull on
// every deck, cut into rooms by bulkheads, with stairs or a lift that line up
// from the lowest deck to the highest. Everything can be changed afterwards.
// Lengths are metres: x from the stern (0) to the bow, y across, port (−) to starboard (+).

const SQ = 1.524, r3 = (n) => Math.round(n * 1000) / 1000, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const swell = (t, stern, full, taper, nose = 0) => (t < full ? lerp(stern, 1, Math.sin((t / full) * (Math.PI / 2))) : t < taper ? 1 : nose + (1 - nose) * Math.pow(Math.max(0, 1 - ((t - taper) / (1 - taper)) ** 2), 0.62));
// like: laid out like that one · half: how wide the hull is at each part of its length, 0–1 · stops: where its sides bend · hall: where the stairs are
export const SHIPS = [
  { key: 'sloop', type: 'ship', label: 'Sloop', about: 'A small, quick sailing ship', long: 18, wide: 6, most: 3, usual: 2, hall: 0.2, half: (t) => swell(t, 0.78, 0.4, 0.5), stops: [0.12, 0.3, 0.5, 0.68, 0.82, 0.92, 0.98] },
  { key: 'galleon', type: 'ship', label: 'Galleon', about: 'Gun decks below, a quarterdeck above', long: 36, wide: 10, most: 8, usual: 4, hall: 0.19, half: (t) => swell(t, 0.72, 0.45, 0.55), stops: [0.12, 0.3, 0.45, 0.6, 0.74, 0.86, 0.94, 0.985] },
  { key: 'caravel', type: 'ship', like: 'galleon', label: 'Caravel', about: 'Small enough for a river mouth, stout enough for an ocean', long: 25, wide: 8, most: 5, usual: 3, hall: 0.21, half: (t) => swell(t, 0.7, 0.4, 0.52), stops: [0.12, 0.3, 0.46, 0.62, 0.76, 0.88, 0.96] },
  { key: 'frigate', type: 'ship', like: 'galleon', label: 'Frigate', about: 'Long, fast and full of guns', long: 48, wide: 11.5, most: 8, usual: 5, hall: 0.17, half: (t) => swell(t, 0.66, 0.36, 0.62), stops: [0.08, 0.2, 0.36, 0.52, 0.66, 0.8, 0.9, 0.96, 0.99] },
  { key: 'riverboat', type: 'ship', like: 'steamer', label: 'River steamer', about: 'Broad and shallow, with a saloon and a promenade', long: 42, wide: 11, most: 6, usual: 3, hall: 0.42, half: (t) => swell(t, 0.86, 0.12, 0.8), stops: [0.05, 0.12, 0.3, 0.5, 0.7, 0.8, 0.9, 0.96, 0.99] },
  { key: 'steamer', type: 'ship', label: 'Steamship', about: 'A liner with cabins, funnels and an engine room', long: 60, wide: 13, most: 10, usual: 5, hall: 0.42, half: (t) => swell(t, 0.62, 0.14, 0.72), stops: [0.05, 0.14, 0.3, 0.5, 0.72, 0.82, 0.9, 0.96, 0.99] },
  { key: 'scout', type: 'starship', label: 'Scout ship', about: 'Small and fast, for a handful of crew', long: 20, wide: 8, most: 3, usual: 2, hall: 0.4, half: (t) => swell(t, 0.72, 0.3, 0.45, 0.2), stops: [0.15, 0.3, 0.45, 0.62, 0.78, 0.9, 0.97] },
  { key: 'freighter', type: 'starship', label: 'Freighter', about: 'Broad and square, with room for cargo', long: 38, wide: 14, most: 6, usual: 3, hall: 0.46, straight: true, half: (t) => (t < 0.08 ? lerp(0.8, 1, t / 0.08) : t < 0.74 ? 1 : lerp(1, 0.45, (t - 0.74) / 0.26)), stops: [0.08, 0.4, 0.74] },
  { key: 'cruiser', type: 'starship', label: 'Star cruiser', about: 'A great ship with a bridge, laboratories and quarters', long: 64, wide: 18, most: 12, usual: 5, hall: 0.46, half: (t) => swell(t, 0.6, 0.3, 0.5, 0.14), stops: [0.1, 0.2, 0.3, 0.5, 0.65, 0.78, 0.88, 0.95, 0.985] },
  { key: 'shuttle', type: 'starship', label: 'Shuttle', about: 'Down to a planet and back, with one good room', long: 14, wide: 6.6, most: 2, usual: 1, hall: 0.3, half: (t) => swell(t, 0.8, 0.3, 0.42, 0.12), stops: [0.15, 0.3, 0.42, 0.6, 0.76, 0.88, 0.95] },
  { key: 'colonyship', type: 'starship', label: 'Colony ship', about: 'Cabins, gardens and stores for a journey of years', long: 80, wide: 24, most: 10, usual: 6, hall: 0.4, half: (t) => swell(t, 0.7, 0.2, 0.7, 0.18), stops: [0.06, 0.2, 0.38, 0.55, 0.7, 0.8, 0.88, 0.95, 0.985] },
  { key: 'station', type: 'starship', label: 'Space station', about: 'Eight sides, with a deck for every need', long: 44, wide: 44, most: 9, usual: 4, hall: 0.44, straight: true, half: (t) => Math.min(1, 0.42 + (Math.min(t, 1 - t) / 0.29) * 0.58), stops: [0.29, 0.5, 0.71] },
  { key: 'saucer', type: 'starship', label: 'Saucer', about: 'A round ship, one deck on another', long: 26, wide: 26, most: 6, usual: 3, hall: 0.42, half: (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), stops: [0.01, 0.05, 0.12, 0.25, 0.4, 0.6, 0.75, 0.88, 0.95, 0.99] },
];
export const shipsOf = (type) => SHIPS.filter((s) => s.type === type);
export const SHIP_SIZES = [[0.8, 'Smaller'], [1, 'Usual size'], [1.3, 'Larger'], [1.7, 'Huge']];
const HALL = 4.6; // metres of the ship given to the stairs

// ── what is on each deck, from the stern to the bow ──
//   k: how big this deck's hull is beside the ship's · to: where it ends, 0–1 (nothing: the bow) · split: cabins to port and starboard of a passage, `each` metres long · fill: how it is furnished · open: under the sky
const room = (name, fill, more = {}) => ({ name, fill, ...more });
const cabins = (name, fill, more = {}) => ({ name: 'Passage', fill: 'none', split: { name, fill, each: 3.6 }, ...more });
const SEA_DOWN = {
  sloop: [{ name: 'Lower deck', aft: room('Pantry', 'stores'), main: room('Crew’s berths', 'hammocks'), fore: room('Hold', 'cargo') }, { name: 'Hold', dry: true, aft: room('Spirit store', 'barrels'), main: room('Cargo hold', 'cargo'), fore: room('Cable locker', 'ropes') }],
  galleon: [{ name: 'Gun deck', aft: room('Officers’ mess', 'mess'), main: room('Gun deck', 'guns', { ports: true }), fore: room('Sail store', 'ropes') }, { name: 'Crew deck', aft: room('Surgeon’s cabin', 'surgeon'), main: room('Crew’s berths', 'hammocks'), fore: room('Galley', 'galley') }, { name: 'Orlop deck', aft: room('Brig', 'brig'), main: cabins('Store', 'stores'), fore: room('Cable tier', 'ropes') }],
  steamer: [{ name: 'Cabin deck', aft: cabins('Cabin', 'cabin'), main: cabins('Cabin', 'cabin'), fore: room('Crew’s berths', 'hammocks') }, { name: 'Engine deck', aft: room('Workshop', 'workshop'), main: room('Engine room', 'engine'), fore: room('Coal store', 'stores') }, { name: 'Service deck', aft: room('Laundry', 'stores'), main: room('Kitchens', 'galley'), fore: room('Larder', 'barrels') }],
};
const HOLD = { name: 'Hold', dry: true, aft: room('Spirit room', 'barrels'), main: room('Cargo hold', 'cargo'), fore: room('Ballast store', 'stores') };
const SPACE_MID = [
  { name: 'Crew deck', aft: cabins('Quarters', 'pods'), main: room('Mess hall', 'mess'), fore: room('Lounge', 'lounge') },
  { name: 'Science deck', aft: room('Garden', 'garden'), main: cabins('Laboratory', 'lab', { each: 5 }), fore: room('Observatory', 'lounge', { glass: true }) },
  { name: 'Habitat deck', aft: cabins('Cabin', 'pods'), main: cabins('Cabin', 'pods'), fore: room('Library', 'library') },
  { name: 'Medical deck', aft: room('Stores', 'cargo'), main: room('Infirmary', 'infirmary'), fore: room('Training room', 'gym') },
];

function decksOf(ship, n) {
  const count = (name, i) => (i ? `${name} ${i + 1}` : name);
  if (ship.type === 'starship') {
    const great = ship.long > 30, bridge = { name: 'Bridge deck', ...(great ? { stern: room('Captain’s quarters', 'captain', { to: 'half' }), aft: room('Conference room', 'mess') } : { aft: room('Captain’s quarters', 'captain') }), main: null, fore: room('Bridge', 'bridge', { glass: true }) };
    if (n === 1) return [{ ...bridge, stern: null, name: 'Main deck', level: 0, door: true, aft: room('Engine room and quarters', 'reactor') }];
    const out = [{ name: 'Engineering deck', k: n > 2 ? 0.88 : 1, level: 0, door: true, aft: room('Engine room', 'reactor'), main: null, fore: room('Cargo bay', 'cargo') }];
    for (let i = 0; i < n - 2; i++) { const D = SPACE_MID[i % SPACE_MID.length]; out.push({ ...D, name: count(D.name, Math.floor(i / SPACE_MID.length)), level: i + 1 }); }
    if (n > 4) out[n - 2].k = 0.91;
    return [...out, { ...bridge, level: n - 1, k: 0.78 }];
  }
  const kind = ship.like || ship.key, up = { sloop: 0, galleon: n < 3 ? 0 : n < 6 ? 1 : 2, steamer: n < 2 ? 0 : Math.min(3, Math.floor(n / 2)) }[kind], down = n - 1 - up, out = [];
  const steam = kind === 'steamer', back = steam ? 0.14 : 0, front = steam ? 0.76 : null; // where the deckhouse begins and ends
  out.push(steam
    ? { name: 'Main deck', level: 0, stern: room('Aft deck', 'deck', { open: true, to: back }), aft: cabins('Stateroom', 'cabin'), main: room('Dining saloon', 'mess', { to: front }), fore: room('Fore deck', 'foredeck', { open: true }) }
    : { name: 'Main deck', level: 0, aft: room('Captain’s cabin', 'captain'), main: null, fore: room('Main deck', up ? 'waist' : 'helmdeck', { open: true }) });
  for (let i = 1; i <= up; i++) {
    const last = i === up, pull = steam ? 0.05 * i : 0;
    if (steam) out.push(last ? { name: 'Boat deck', level: i, from: back + pull, end: front - pull, slim: 1 - 0.14 * i, aft: room('Boat deck', 'funnels', { open: true }), main: null, fore: room('Bridge', 'wheelhouse', { glass: true }) } : { name: i === 1 ? 'Promenade deck' : 'Upper deck', level: i, from: back + pull, end: front - pull, slim: 1 - 0.14 * i, aft: cabins('Stateroom', 'cabin'), main: room(i === 1 ? 'Ballroom' : 'Library', i === 1 ? 'lounge' : 'library'), fore: null });
    else out.push(last ? { name: up > 1 ? 'Poop deck' : 'Quarterdeck', level: i, end: 'hall', openHall: true, aft: room(up > 1 ? 'Poop deck' : 'Quarterdeck', 'helmdeck', { open: true }), main: null, fore: null } : { name: 'Quarterdeck', level: i, end: 'hall', aft: room('Great cabin', 'captain'), main: null, fore: null });
  }
  const list = SEA_DOWN[kind], order = down < 1 ? [] : steam && down < 3 ? list.slice(2 - down, 2) : down === 1 ? [list[0]] : kind === 'sloop' ? list : [...Array.from({ length: down - 1 }, (_, i) => { const D = list[i % list.length]; return { ...D, name: count(D.name, Math.floor(i / list.length)), }; }), HOLD];
  order.forEach((D, i) => out.push({ ...D, level: -1 - i, slim: 1 - 0.07 * i, under: i > 0 }));
  return out;
}

// ── furniture ──
// Each `fill` puts things along the hull, down the middle or in the corners; whatever has no space is left out.
const LONG = { bed: 1, sleeppod: 1, hammock: 1 };
function furnish(P, R, sea) {
  const { put, box } = P, { a, b, side } = R, long = b - a, mid = (a + b) / 2, sides = side ? [side] : [-1, 1], light = sea ? 'lamp' : 'lightpost';
  const edge = (x, w) => Math.min(R.half(x - w / 2), R.half(x + w / 2)); // the hull's inside there
  //   along the hull, its back to it: every `gap` metres
  const along = (kind, { gap = 0.5, turn = 0, most = 99, from = a, to = b, which = sides } = {}) => { const [w, d] = P.size(kind), lay = LONG[kind] && side && Math.abs(side) && R.deep < d + 1.15, [u, v] = lay || turn ? [d, w] : [w, d]; for (const s of which) { let n = 0; for (let x = from + 0.35 + u / 2; x <= to - 0.35 - u / 2 && n < most; x += 0.15) { const y = s * (edge(x, u) - v / 2 - 0.12); if (put(kind, x, y, lay || turn ? 90 : s < 0 ? 0 : 180, [u, v])) { n++; x += u + gap - 0.15; } } } };
  const middle = (kind, { gap = 1.2, rot = 90, most = 99, y = 0 } = {}) => { const [w, d] = P.size(kind), [u, v] = rot % 180 ? [d, w] : [w, d], n = Math.min(most, Math.max(1, Math.floor((long - 2 + gap) / (u + gap)))), at = []; for (let i = 0; i < n; i++) { const x = mid + (i - (n - 1) / 2) * (u + gap); if (put(kind, x, y, rot, [u, v])) at.push(x); } return at; };
  const against = (kind, end, y = 0) => { const [w, d] = P.size(kind); return put(kind, end < 0 ? a + d / 2 + 0.14 : b - d / 2 - 0.14, y, end < 0 ? 270 : 90, [d, w]); }; // its back to the bulkhead aft (−1) or forward (1)
  const tables = (most) => { for (const x of middle('table', { gap: 1.6, rot: 0, most })) for (const s of [-1, 1]) for (const k of [-0.7, 0.7]) put('chair', x + k, s * 1.15, s < 0 ? 0 : 180); };
  const lit = (n = Math.max(1, Math.min(4, Math.round(long / 7)))) => { for (let i = 0; i < n; i++) { const x = a + (long * (i + 0.5)) / n; for (const [dx, s] of [[0, 1], [0.9, 1], [-0.9, 1], [0, -1], [1.6, 1], [1.6, -1], [-1.6, -1]]) { const q = side || s; if (put(light, x + dx, q * (edge(x + dx, 0.6) - 0.42), 0)) break; } } };
  const chief = () => { if (!side) { against('bed_double', -1, 0); put('desk', b - 1.5, -(edge(b - 1.5, 2) - 0.8), 0); put('chair', b - 1.5, -(edge(b - 1.5, 2) - 1.75), 180); } };
  const F = {
    none() {}, deck() { along('bench', { gap: 3, most: 2 }); along('rope', { most: 1 }); }, foredeck() { put('capstan', mid - long * 0.12, 0, 0); along('rope', { most: 1, gap: 4 }); },
    waist() { put('mast', a + long * 0.12, 0, 0); put('mast', a + long * 0.62, 0, 0); put('capstan', a + long * 0.36, 0, 0); along('cannon', { gap: 1.7, most: 4, from: a + 1.6, to: a + long * 0.6 }); along('rope', { most: 1 }); along('barrel', { most: 2 }); },
    helmdeck() { put('helm', side ? mid : a + Math.min(1.6, long * 0.3), 0, 90); if (long > 6) { put('mast', a + long * 0.36, 0, 0); put('capstan', a + long * 0.62, 0, 0); } along('barrel', { most: 1 }); along('rope', { most: 1 }); },
    funnels() { const n = long > 12 ? 2 : 1; for (let i = 0; i < n; i++) put('funnel', a + (long * (i + 0.5)) / n, 0, 0); along('bench', { gap: 2.4, most: 4 }); },
    wheelhouse() { put('helm', b - 2.4, 0, 90); put('maptable', a + Math.min(2.4, long * 0.35), 0, 90); along('counter', { most: 1 }); lit(1); },
    captain() { chief(); along('bookshelf', { most: 1, which: [1] }); along('chest', { most: 1 }); put('rug', mid, 0, 90, null, true); along('wardrobe', { most: 1 }); lit(1); },
    mess() { tables(6); along('counter', { most: 1, which: [1] }); along('barrel', { most: 2, which: [-1] }); lit(); }, lounge() { put('rug', mid, 0, 90, null, true); for (const x of middle('table_round', { gap: 3, most: 3 })) for (const [i, k] of [[1.35, 270], [-1.35, 90]]) put('chair', x + i, 0, k + 180); along('bench', { gap: 1.5, most: 2 }); along('plant', { gap: 4, most: 2 }); lit(); },
    hammocks() { lit(); along('hammock', { gap: 0.9 }); middle('chest', { gap: 2.6, most: 4 }); }, guns() { lit(); along('cannon', { gap: 1.9 }); middle('crate', { gap: 4, most: 3 }); },
    galley() { along('oven', { gap: 1, most: 2, which: [-1] }); along('counter', { most: 2, which: [1] }); middle('table', { most: 2, gap: 2 }); along('shelves', { most: 1 }); along('barrel', { most: 2 }); lit(); },
    surgeon() { along('bed', { most: 2, which: [-1] }); along('shelves', { most: 1, which: [1] }); along('desk', { most: 1, which: [1] }); lit(1); }, brig() { along('cage', { gap: 0.6, most: 2 }); along('stool', { most: 1 }); lit(1); },
    stores() { lit(); along('shelves', { gap: 0.3, most: 2 }); along('crate', { gap: 0.4, most: 2 }); along('sack', { most: 1 }); }, barrels() { lit(); along('barrel', { gap: 0.25, most: 9 }); }, ropes() { lit(); along('rope', { gap: 0.5, most: 3 }); along('chest', { most: 1 }); },
    cargo() { lit(); along(sea ? 'crate' : 'cargo', { gap: 0.35, most: sea ? 9 : 5 }); if (R.deep > 3.4) middle(sea ? 'crate' : 'cargo', { gap: 1.8, most: 5 }); along(sea ? 'barrel' : 'crate', { gap: 0.3, most: 4 }); },
    cabin() { along('bed', { most: 1 }); along('chest', { most: 1 }); lit(1); }, pods() { along('sleeppod', { gap: 0.7, most: 2 }); along('desk', { most: 1 }); lit(1); },
    workshop() { along('anvil', { most: 1 }); along('shelves', { most: 2 }); middle('table', { most: 2, gap: 2 }); lit(1); }, engine() { middle('boiler', { gap: 1.4, rot: 0, most: 4 }); along('sack', { gap: 1.4, most: 3 }); lit(); },
    reactor() { middle('reactor', { gap: 5, rot: 0, most: 3 }); along('console', { gap: 1.4, most: 3 }); if (!side) for (const s of [-1, 1]) against('console', -1, s * Math.min(2.6, R.half(a + 1) * 0.55)); lit(1); },
    bridge() { put('console', b - 1.9, 0, 90); put('flightseat', b - 3.1, 0, 270); for (const s of [-1, 1]) { put('console', b - 3.9, s * 1.75, 90); put('flightseat', b - 5, s * 1.75, 270); } if (long > 15) for (const s of [-1, 1]) for (const [u, v] of [[6.4, 3.6], [9, 2.2]]) { put('console', b - u, s * v, 90); put('flightseat', b - u - 1.1, s * v, 270); } if (long > 8) put('flightseat', a + 2.6, 0, 270); along('console', { gap: 1.2, most: 1, to: a + long * 0.6 }); lit(1); },
    lab() { along('counter', { most: 1 }); along('console', { most: 1 }); along('shelves', { most: 1 }); lit(1); }, garden() { along('planter', { gap: 0.4 }); middle('veg_patch', { gap: 1, most: 4 }); lit(); }, library() { along('bookshelf', { gap: 0.3, most: 4 }); tables(2); lit(); },
    infirmary() { along('sleeppod', { gap: 1, most: 4 }); along('counter', { most: 1 }); along('console', { most: 1 }); lit(); }, gym() { along('bench', { gap: 1, most: 2 }); along('weapon_rack', { most: 1 }); lit(1); },
  };
  box(a, b); (F[R.fill] || F.none)();
}

// ── one deck ──
function drawDeck(ship, D, G) {
  const { L, W, M, cx, cy, sea, dirs } = G, f = blankFloor(D.name, D.level), h0 = G.hall[0], h1 = G.hall[1], slim = D.slim || 1, k = D.k || 1, small = (t) => (0.5 + (t - 0.5) * k) * L, X0 = small(D.from || 0), X1 = D.end === 'hall' ? h1 : small(D.end || 1);
  const half = (x) => (ship.half(clamp(0.5 + (x / L - 0.5) / k, 0, 1)) * W * slim * k) / 2, at = (x, y) => [cx + (x - L / 2) / M, cy + y / M], solid = { ...DEFAULT_WALL_STYLE, width: 1.3, color: sea ? '#4a3424' : '#5b6470' }, thin = { ...DEFAULT_WALL_STYLE, color: solid.color };
  const rail = sea ? { ...DEFAULT_WALL_STYLE, dash: 'fence', fence: 'rail', fh: 1.1 } : { ...DEFAULT_WALL_STYLE, dash: 'fence', fence: 'iron', fh: 1.1 };
  // the rooms from stern to bow
  const hallRoom = room(sea ? (D.level < 0 ? 'Companionway' : 'Stair hall') : D.door ? 'Airlock' : 'Lift hall', 'none', D.openHall ? { open: true } : {}), parts = [];
  const add = (r, a, b) => { if (r && b - a > 0.8) parts.push({ ...r, a, b }); };
  const start = !D.stern ? X0 : D.stern.to === 'half' ? lerp(X0, h0, 0.48) : D.stern.to * L; add(D.stern, X0, start); add(D.aft, start, h0); parts.push({ ...hallRoom, a: h0, b: h1, hall: true });
  if (X1 > h1 + 0.8) { const end = D.main?.to ? D.main.to * L : X1, cut = D.main && D.fore ? (D.main.to ? end : lerp(h1, X1, 0.62)) : D.main ? X1 : h1; if (D.main) add(D.main, h1, cut); if (D.fore) add(D.fore, D.main ? cut : h1, X1); }
  for (let i = parts.length - 1; i > 0; i--) if (parts[i].open && parts[i - 1].open) { const p = parts[i - 1].hall ? parts[i] : parts[i - 1]; parts.splice(i - 1, 2, { ...p, a: parts[i - 1].a, b: parts[i].b, stairs: true }); } // one deck under the sky, not two
  const open = (w, x0, y0, x1, y1, kind, s, more = {}) => { const long = Math.hypot(x1 - x0, y1 - y0), wide = more.width || openingKind(kind).width, { width: _w, ...rest } = more; if (long < wide + 0.2) return; (w.openings ||= []).push({ id: newId(), t: r3(clamp(s / long, (wide / 2 + 0.06) / long, 1 - (wide / 2 + 0.06) / long)), width: r3(wide / M), kind, flip: 0, ...rest }); };
  const door = sea ? ['door_plank', {}] : ['door_hatch', {}];
  // the hull, a stretch at a time
  const lights = !D.under && !D.dry; let boarded = 0;
  for (const p of parts) {
    const stops = [p.a, ...ship.stops.map(small).filter((x) => x > p.a + 0.35 && x < p.b - 0.35), p.b], glassy = p.glass && !p.open;
    for (let i = 1; i < stops.length; i++) for (const s of [-1, 1]) {
      const [a, b] = [stops[i - 1], stops[i]], ha = half(a), hb = half(b), P = at(a, s * ha), Q = at(b, s * hb), m = at((a + b) / 2, s * half((a + b) / 2)), front = glassy && (a + b) / 2 > p.a + (p.b - p.a) * 0.25; if (ha < 0.02 && hb < 0.02) continue;
      const w = addWall(f, P, Q, { c: ship.straight ? null : bendThrough({ x: P[0], y: P[1] }, { x: Q[0], y: Q[1] }, m).map(r3), style: p.open ? rail : front ? { ...solid, dash: 'glass' } : solid }); if (!w || front) continue; const long = Math.hypot(b - a, hb - ha);
      if (p.open) { if (sea && !D.level && !(boarded & (s < 0 ? 1 : 2)) && long > 2.4 && (p.fill !== 'deck' || !parts.some((q) => q.open && q !== p))) { boarded |= s < 0 ? 1 : 2; open(w, a, ha, b, hb, 'arch_square', long / 2, { width: 1.3 }); } continue; }
      if (D.door && p.hall && s > 0 && !(boarded & 4)) { boarded |= 4; open(w, a, ha, b, hb, 'door_hatch', long / 2, { width: 1.5, hi: 2.3 }); f.door = w.openings?.[0]?.id; continue; }
      if (!lights || long < 1.5) continue; const every = p.ports ? 3.1 : p.split ? p.split.each : sea ? 3 : 4.4, n = Math.max(1, Math.round(long / every)); for (let k = 0; k < n; k++) open(w, a, ha, b, hb, sea ? (p.ports ? 'window' : 'window_round') : 'window_octagon', (long * (k + 0.5)) / n, sea ? (p.ports ? { width: 0.9, lo: 0.45, hi: 1.25 } : { width: 0.6, lo: 1.15, hi: 1.75 }) : { width: 0.9, lo: 1.05, hi: 1.95 });
    }
  }
  // the ends, where they are flat
  for (const [x, p] of [[parts[0].a, parts[0]], [parts.at(-1).b, parts.at(-1)]]) { const h = half(x); if (h < 0.05) continue; const bow = x > h0, glassy = p.glass && bow, w = addWall(f, at(x, -h), at(x, h), { style: p.open ? rail : glassy ? { ...solid, dash: 'glass' } : solid }); if (w && !p.open && !glassy && lights) { const n = sea ? 3 : 2; if (h > 1.4) for (let k = 0; k < n; k++) open(w, 0, -h, 0, h, sea ? 'window_arched' : 'window_octagon', (2 * h * (k + 0.5)) / n, sea ? { width: Math.min(1, h * 0.4), lo: 0.8, hi: 1.8 } : { width: 1, lo: 1, hi: 2 }); } }
  // bulkheads, each with a door in the middle
  for (let i = 1; i < parts.length; i++) { const x = parts[i].a, h = half(x), w = addWall(f, at(x, -h), at(x, h), { style: parts[i].open || parts[i - 1].open ? solid : thin }); if (w) open(w, 0, -h, 0, h, ...[door[0]], h, door[1]); }
  const rooms = [];
  for (const p of parts) {
    const inside = (x) => half(x) - 0.2; if (!p.split) { rooms.push({ ...p, side: 0, half: inside, deep: half((p.a + p.b) / 2), spot: [(p.a + p.b) / 2, 0] }); continue; }
    const q = 0.85, n = Math.max(1, Math.round((p.b - p.a) / p.split.each)); rooms.push({ ...p, side: 0, half: () => q, deep: q, spot: [(p.a + p.b) / 2, 0] });
    for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const a = lerp(p.a, p.b, k / n), b = lerp(p.a, p.b, (k + 1) / n), w = addWall(f, at(a, s * q), at(b, s * q), { style: thin }); if (w) open(w, a, 0, b, 0, door[0], (b - a) / 2, door[1]); if (k) addWall(f, at(a, s * q), at(a, s * half(a)), { style: thin }); rooms.push({ name: p.split.name, fill: p.split.fill, a, b, side: s, near: q, half: inside, deep: half((a + b) / 2) - q, spot: [(a + b) / 2, (s * (q + half((a + b) / 2))) / 2], number: true }); }
  }
  refreshFloor(f, buildingType(ship.type).floor);
  // ── names and floors ──
  const seen = {}; for (const r of rooms) { const [x, y] = at(...r.spot), face = f._faces.rooms.find((q) => q.roomId && inPoly([x, y], q.poly) && !(q.holes || []).some((h) => inPoly([x, y], h.poly))), R = face && f.rooms.find((q) => q.id === face.roomId); if (!R) continue; seen[r.name] = (seen[r.name] || 0) + 1; R.name = r.number ? `${r.name} ${seen[r.name]}` : r.name; R.floor = sea ? 'wood' : r.fill === 'garden' ? 'grass' : ['captain', 'lounge', 'library'].includes(r.fill) ? 'carpet' : 'plate'; if (R.floor === 'carpet') R.floor_color = '#4d6379'; if (r.open) R.open = true; if (r.glass && !r.open) R.look = lookOf(ship.type, { ...planDefaults(ship.type), sill: 0.75, iron: sea ? '#5d3f25' : '#56616c' }); }
  // ── stairs, then furniture where there is space ──
  const taken = [], size = (kind) => { const d = itemDef(kind); return [d.w * SQ, d.h * SQ]; };
  let here = null; const free = (x, y, u, v) => { if (here && (x - u / 2 < here.a + 0.08 || x + u / 2 > here.b - 0.08)) return false; if (here && Math.abs(y) + v / 2 > Math.min(here.half(x - u / 2), here.half(x + u / 2)) + 0.02) return false; if (here?.side && Math.abs(y) - v / 2 < here.near + 0.12) return false; return !taken.some((t) => Math.abs(t.x - x) < (t.u + u) / 2 && Math.abs(t.y - y) < (t.v + v) / 2); };
  const place = (kind, x, y, rot, more = {}) => { const d = itemDef(kind), [px, py] = at(x, y); f.items.push({ id: newId(), kind, x: r3(px), y: r3(py), w: r3((d.w * SQ) / M), h: r3((d.h * SQ) / M), rot, ...more }); };
  const middle = (h0 + h1) / 2, i = G.order.indexOf(D.level), above = i < G.order.length - 1, below = i > 0;
  if (sea) { const lane = (k) => (k % 2 ? 1 : -1) * Math.min(1.45, half(middle) - 0.95); if (above) { place('stairs_ship', middle, lane(i), dirs, { to: 'up' }); taken.push({ x: middle, y: lane(i), u: 3.4, v: 1.3 }); } if (below) taken.push({ x: middle, y: lane(i - 1), u: 3.4, v: 1.3 }); } else if (above || below) { const y = -Math.min(1.9, half(middle) - 1.15); place('lift', middle, y, 180, { to: above && below ? 'both' : above ? 'up' : 'down' }); taken.push({ x: middle, y, u: 1.9, v: 1.9 }); }
  if (G.furnished) {
    for (const r of rooms) if (!r.open) for (const x of r.side ? [] : [r.a, r.b]) taken.push({ x, y: 0, u: 2, v: 1.3 }); else for (const x of [r.a, r.b]) if (x > parts[0].a + 0.1 && x < parts.at(-1).b - 0.1) taken.push({ x, y: 0, u: 2.2, v: 1.5 });
    for (const r of rooms) if (r.side) taken.push({ x: (r.a + r.b) / 2, y: r.side * r.near, u: 1.2, v: 1.9 });
    if (sea && !D.level) for (const r of rooms) if (r.open) for (const s of [-1, 1]) for (const w of f.walls) for (const o of w.openings || []) if (o.kind === 'arch_square') { const n = new Map(f.nodes.map((q) => [q.id, q])), A = n.get(w.a), B = n.get(w.b), x = ((A.x + B.x) / 2 - cx) * M + L / 2; if (x > r.a && x < r.b) taken.push({ x, y: s * half(x), u: 1.8, v: 2.4 }); }
    for (const r of rooms) { const put = (kind, x, y, rot, box = null, flat = false) => { const [w, d] = size(kind), [u, v] = box || (rot % 180 ? [d, w] : [w, d]); if (!free(x, y, u, v) && !(flat && Math.abs(y) + v / 2 < r.half(x))) return false; if (!flat) taken.push({ x, y, u: u + 0.12, v: v + 0.12 }); place(kind, x, y, rot); return true; }; here = r; furnish({ put, size, box: () => {} }, r, sea); }
    here = null; const hallLight = rooms.find((r) => r.hall); if (hallLight) { here = hallLight; for (const [x, s] of [[h0 + 0.7, -1], [h0 + 0.7, 1], [h1 - 0.7, 1], [h1 - 0.7, -1]]) { const y = s * (hallLight.half(x) - 0.45); if (free(x, y, 0.6, 0.6)) { place(sea ? 'lamp' : 'lightpost', x, y, 0); break; } } here = null; }
  }
  return f;
}

// → { plan, building_type }
//   design: one of SHIPS · decks: how many · size: 1 is the usual · furnished · metric: squares of 1.5 m rather than 5 ft
export function shipPlan({ design = 'galleon', decks, size = 1, furnished = true, metric = false } = {}) {
  const ship = SHIPS.find((s) => s.key === design) || SHIPS[1], n = Math.round(clamp(Number(decks) || ship.usual, 1, ship.most)), plan = emptyPlan(ship.type, metric), M = metresOf(plan), k = clamp(Number(size) || 1, 0.8, 2);
  plan.vehicle = ship.key; // which one it is, for the routes it may travel (see travelOf in vehicles.js)
  const L = ship.long * k, W = ship.wide * Math.max(k, 0.9), list = decksOf(ship, n), x = ship.hall * L, order = list.map((d) => d.level).sort((a, b) => a - b);
  plan.cols = Math.max(plan.cols, Math.ceil(L / M) + 8); plan.rows = Math.max(plan.rows, Math.ceil(W / M) + 8);
  const G = { L, W, M, cx: plan.cols / 2, cy: plan.rows / 2, sea: ship.type === 'ship', hall: [x, x + HALL], dirs: 90, order, furnished };
  let door = null; plan.floors = list.map((D) => { const f = drawDeck(ship, D, G); if (f.door) { door = f.door; delete f.door; } return f; }).sort((a, b) => a.level - b.level);
  return { plan, building_type: ship.type, door };
}

// ── another deck on a ship that is there already ──
const insideOf = (f, x, y) => f._faces?.rooms.find((q) => q.roomId && inPoly([x, y], q.poly) && !(q.holes || []).some((h) => inPoly([x, y], h.poly)));
// the walls round the outside of a deck
export function outlineOf(f) { const all = new Set((f._faces?.rooms || []).filter((q) => q.roomId)), hes = [...all].flatMap((q) => [...q.hes, ...(q.holes || []).flatMap((h) => h.hes)]), n = new Map(); for (const e of hes) n.set(e.wall, (n.get(e.wall) || 0) + 1); return [...n].filter(([, c]) => c === 1).map(([w]) => w); }
// A deck above (dir 1) or below (−1) the last one, with the same hull, joined to it by stairs or a lift where there is space for them.
//   → the new floor, already in the plan (blank, when there is no hull to follow)
export function addDeck(plan, type, dir, { door = false } = {}) {
  const levels = plan.floors.map((f) => f.level), level = dir > 0 ? Math.max(...levels) + 1 : Math.min(...levels) - 1, from = plan.floors.find((f) => f.level === level - dir), def = buildingType(type).floor, M = metresOf(plan), sea = type !== 'starship', boat = type === 'ship';
  // (in anything but a spaceship the way through is stairs)
  const base = dir > 0 ? 'Upper deck' : 'Lower deck', same = plan.floors.filter((f) => f.name.startsWith(base)).length, f = blankFloor(same ? `${base} ${same + 1}` : base, level), hull = from ? outlineOf(from) : []; plan.floors.push(f);
  if (!hull.length) return refreshFloor(f, def, false);
  const nodes = new Map(from.nodes.map((n) => [n.id, n])), roofed = from.rooms.some((r) => !r.open), sky = boat && dir > 0 && roofed, rail = { ...DEFAULT_WALL_STYLE, dash: 'fence', fence: 'rail', fh: 1.1 }, plain = { ...DEFAULT_WALL_STYLE, width: 1.3, color: sea ? '#4a3424' : '#5b6470' };
  for (const w of hull) { const a = nodes.get(w.a), b = nodes.get(w.b); addWall(f, [a.x, a.y], [b.x, b.y], { c: w.c ? [...w.c] : null, style: sky ? rail : plain }); }
  refreshFloor(f, def); if (f.rooms.length === 1) f.rooms[0].name = f.name; for (const r of f.rooms) { r.floor = def; if (sky) r.open = true; }
  // stairs that come out on both decks, clear of walls, doors and whatever stands there
  const lower = dir > 0 ? from : f, upper = dir > 0 ? f : from, fits = (x, y, u, v, clear, crowded) => {
    const pad = clear / M;
    for (const on of [lower, upper]) { const home = insideOf(on, x, y); if (!home) return false; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if (insideOf(on, x + i * (u / 2 + pad), y + j * (v / 2 + pad)) !== home) return false;
      if (!crowded) for (const it of on.items || []) { if (['rug'].includes(it.kind) || (it.kind === 'decor' && it.d3?.up)) continue; const turned = Math.abs(Math.round((it.rot || 0) / 90)) % 2, r = [it.w || 1, it.h || 1]; if (Math.abs(it.x - x) < (r[turned ? 1 : 0] + u) / 2 + 0.1 && Math.abs(it.y - y) < (r[turned ? 0 : 1] + v) / 2 + 0.1) return false; }
      const at = new Map(on.nodes.map((n) => [n.id, n])); for (const q of on.walls) for (const o of q.openings || []) { if (o.lo > 0) continue; const a = at.get(q.a), b = at.get(q.b); if (Math.hypot(lerp(a.x, b.x, o.t) - x, lerp(a.y, b.y, o.t) - y) < Math.max(u, v) / 2 + (crowded === 'tight' ? 0.25 : 1) / M) return false; } }
    return true;
  };
  const shared = !sea && (from.items || []).find((it) => it.kind === 'lift' && insideOf(f, it.x, it.y)); // the lift goes on up or down
  if (shared) { if (!linkDirs(shared).includes(dir > 0 ? 'up' : 'down')) shared.to = 'both'; f.items.push({ ...shared, id: newId(), to: dir > 0 ? 'down' : 'up' }); } else {
    const xs = f.nodes.map((n) => n.x), ys = f.nodes.map((n) => n.y), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2], spots = [];
    for (let x = x0; x <= x1; x += 0.25) for (let y = y0; y <= y1; y += 0.25) spots.push([x, y, Math.hypot(x - mx, y - my)]); spots.sort((a, b) => a[2] - b[2]);
    const fine = () => { const all = []; for (let x = x0; x <= x1; x += 0.08) for (let y = y0; y <= y1; y += 0.08) all.push([x, y, Math.hypot(x - mx, y - my)]); return all.sort((a, b) => a[2] - b[2]); }; // for the smallest of vehicles
    // a crowded deck gets a ladder instead, and never no way through at all
    find: for (const [kind, clear, crowded] of [[sea ? 'stairs_ship' : 'lift', 0.45], [sea ? 'stairs_ship' : 'lift', 0.15], ['ladder', 0.2], ['ladder', 0.02], ['ladder', 0.02, true], ['ladder', 0, 'tight']]) {
      const d = itemDef(kind), [w, h] = [(d.w * SQ) / M, (d.h * SQ) / M];
      for (const [x, y] of crowded === 'tight' ? fine() : spots) { const turn = fits(x, y, w, h, clear, crowded) ? 0 : w !== h && fits(x, y, h, w, clear, crowded) ? 90 : null; if (turn === null) continue; const it = { kind, x: r3(x), y: r3(y), w: r3(w), h: r3(h), rot: turn }; if (kind !== 'lift') lower.items.push({ id: newId(), ...it, to: 'up' }); else for (const [on, to] of [[lower, 'up'], [upper, 'down']]) on.items.push({ id: newId(), ...it, to }); break find; }
    }
  }
  if (door) { const n = new Map(f.nodes.map((q) => [q.id, q])), long = (q) => Math.hypot(n.get(q.a).x - n.get(q.b).x, n.get(q.a).y - n.get(q.b).y), wall = f.walls.filter((q) => q.style.dash !== 'fence' && !q.c).sort((a, b) => long(b) - long(a))[0] || f.walls[0]; if (wall && long(wall) * M > 1.8) (wall.openings ||= []).push({ id: newId(), t: 0.5, width: r3(1.4 / M), kind: sea ? 'door_plank' : 'door_hatch', flip: 0 }); }
  return f;
}
