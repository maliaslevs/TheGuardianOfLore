import { WORLD_HIGH, WORLD_HUES, WORLD_MADE } from '@/lib/worldItems';
import { makeWorld } from '@/lib/room/decor/worldPieces';
import { barsOf } from '@/lib/windowBars';
import { FENCE_CLEAR, fenceHue, fenceOwn, outerOf } from '@/lib/fences';
import { isThemed, stairTheme, usualRail } from '@/lib/stairTheme';
import { buildFence } from '@/lib/room/fenceMesh';
import { fenceEnds, gapsFrom } from '@/lib/fenceEnds';
import { isStage, levelAt, planShape } from '../room/decor/stages';
import * as THREE from 'three';
import { addRect, addRound, inPoly } from '@/lib/floorplanGeom';
import { ARC, ARCHED_HOMES, doorHue, doorHues, doorParts, openingShape } from '@/lib/doors';
import { emptyPlan, hasRoofForm, isShip, formOutline, formEdges, formStops, glassWalls, openingKind, openingBase, openingHeights, openingGaps, openingSpan, parsePlan, refreshFloor, roomSurface, wallLength, wallSamples } from '@/lib/floorplan';
import { HANGING, itemDef, linkDirs } from '@/lib/floorplanItems';
import { bar, buildEnds, buildRoof, buildShell, roofCurve } from '../room/greenhouse';
import { letsSky, planDesign, shapeOf, stained } from '../room/planLook';
import { lookOver, roofOver } from '../room/sharedRoof';
import { storeysOf } from '../room/storeys';
import { hash, soft } from './land';
import { parseOuter } from './outerShape';
import { roofOf, wallOf } from '@/lib/grain/outside';
import { shellKey } from './houseShells';
import { PART_KEYS, as, boatName, createMarks, parseAboard, parseBoats } from './parts';
import { sunward } from './plantKit';
import { PLANTS } from './plants';
import { WHAT, yearly } from './yearLook';
import { TREES as TREES3, plantName } from './trees';
import { vehicleIn, vehicleOf } from '@/lib/vehicles';
import { dressVehicle } from './vehicleParts';
import { isBerth, onPiles, ownBoards, ownStone, plainEdge } from '@/lib/docks';
import { SEA_LEVEL, dressDock } from './dockParts';
import { poolLine, poolMiddle, widerPool } from '@/lib/pools';
import { realHue, realShape } from './realShapes';
import { mapLevel, creased, finerMoved, rocky } from '@/lib/room/finer';
import { SHOP_HIGH, SHOP_ROUND } from '@/lib/shopItems';
import { TOWN_HIGH, TOWN_ROUND } from '@/lib/townItems';
import { FARM_HIGH, FARM_ROUND } from '@/lib/farmItems';
import { AFLOAT, HARBOUR_HIGH, HARBOUR_ROUND } from '@/lib/harbourItems';
import { HOME_HIGH, HOME_ROUND } from '@/lib/homeItems';
import { DEEP_HIGH, DEEP_ROUND } from '@/lib/deepItems';
import { REALM_HIGH, REALM_ROUND } from '@/lib/realmItems';
import { SCI_HIGH, SCI_ROUND } from '@/lib/sciItems';
import { TREE_KINDS, barkKey, treeKey, treeSize } from '@/lib/treeItems';

// A floorplan as a building you can stand on the land: its own walls, doors,
// windows, floors and furniture, with a roof to suit the kind of building.
// Lengths are metres about the middle of the plan; north is −z, as on the plan.

const LOOK = {
  house: { wall: '#dccfb4', roof: '#9a5139', high: 2.9, pitch: 0.85, band: '#6b4c32' },
  inn: { wall: '#d9c7a2', roof: '#7d5c3c', high: 3, pitch: 0.95, band: '#5d4229' },
  manor: { wall: '#cfc4ae', roof: '#56616f', high: 3.6, pitch: 0.8, band: '#b3a78f' },
  other: { wall: '#cdc2ab', roof: '#7a6048', high: 3.1, pitch: 0.75, band: '#94866d' },
  temple: { wall: '#e8e0cf', roof: '#5f9288', high: 5, pitch: 0.45, band: '#cfc4ae', dome: true },
  castle: { wall: '#aaa295', roof: '#4f5f7b', high: 4.4, band: '#978f81', thick: 0.9, teeth: true },
  tower: { wall: '#b3a996', roof: '#53657d', high: 3.7, band: '#9d9382', thick: 0.65, teeth: true, steep: true },
  dungeon: { wall: '#8a8578', roof: '#77726a', high: 2.7, band: '#6f6a60', thick: 0.7 },
  ship: { wall: '#8a6139', roof: '#b48a58', high: 2.4, band: '#5d3f25', rail: true },
  starship: { wall: '#cfd6dc', roof: '#b4bdc6', high: 2.7, band: '#56616c', thick: 0.4, pitch: 0.55, bevel: 0.95 },
  vehicle: { wall: '#8a5a34', roof: '#5d4430', high: 2.4, band: '#3b332c', thick: 0.14, pitch: 0.9, bevel: 0.34 },
  cave: { wall: '#8d8576', roof: '#8d8576', high: 3 },
  dock: { wall: '#9a7650', roof: '#6d5a47', high: 2.7, band: '#5d4229', pitch: 0.8, thick: 0.24 },
};
// another roof than the usual one (see ROOF_FORMS)
const topOf = (type, top) => { const strong = type === 'castle' || type === 'tower', plain = { teeth: false, steep: false, dome: false }; return !hasRoofForm(type) ? {} : { gentle: { ...plain, pitch: 0.4 }, steep: { ...plain, tall: true, ...(strong ? { steep: true } : { pitch: 1.7 }) }, flat: { ...plain, pitch: 0, flat: true }, battlements: { ...plain, pitch: 0, flat: true, teeth: true }, dome: { dome: true, domed: true, steep: false }, mill: { ...plain, sails: true } }[top] || {}; };
const lookOf = (type, v = null) => (type === 'vehicle' && v ? { ...LOOK.vehicle, wall: v.wall, roof: v.roof, band: v.band } : LOOK[type] || LOOK.other);
export const usualColours = (type, v = null) => { const { wall, roof } = lookOf(type, v); return { wall, roof }; };
// the colours a plan has of its own (hue: [walls, roof], see serializePlan), read without opening it
export const hueIn = (data) => { const head = String(data || '').slice(0, 700), m = /"hue":\["(#[0-9a-f]{6})","(#[0-9a-f]{6})"\]/i.exec(head), coat = /"coat":\{"hue":"(#[0-9a-f]{6})"/i.exec(head.split('"floors"')[0].split('"z":')[0]); return m || coat ? { ...(m ? { wall: m[1], roof: m[2] } : {}), ...(coat ? { wall: coat[1] } : {}) } : null; }; // (coat: painted from outside, see room/outerWalls.js)
export const mapColours = (map) => ({ ...usualColours(map?.building_type, map?.building_type === 'vehicle' ? vehicleIn(map.canvas_data) : null), ...hueIn(map?.canvas_data) });

// how a place stands on the map, kept on its pin: { turn (degrees clockwise), size, wall, roof, and for a kingdom flag, arms (a picture on it), seat }
export function parseLook(v) {
  let r = v; if (typeof v === 'string') { try { r = JSON.parse(v || '{}'); } catch { r = {}; } }
  const hex = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : undefined);
  return { turn: (((Number(r?.turn) || 0) % 360) + 360) % 360, size: Math.max(0.25, Math.min(8, Number(r?.size) || 1)), wall: hex(r?.wall), roof: hex(r?.roof), ...Object.fromEntries(PART_KEYS.map((k) => [k, hex(r?.[k])])), boats: parseBoats(r?.boats), aboard: parseAboard(r?.aboard), flag: hex(r?.flag), arms: /^(https?:\/\/|data:image\/)/.test(r?.arms || '') ? r.arms : undefined, seat: ['castle', 'banner'].includes(r?.seat) ? r.seat : undefined, inner: ['booth', 'tent', 'shed', 'hut'].includes(r?.inner) ? r.inner : undefined, shell: shellKey(r?.shell), outer: parseOuter(r?.outer), sea: ['mermaid', 'atlantis', 'drawn'].includes(r?.sea) ? r.sea : undefined, deep: r?.deep ? true : undefined, wm: wallOf(r?.wm), rm: roofOf(r?.rm), gr: r?.gr !== undefined && r.gr !== '' && Number.isFinite(Number(r.gr)) && Number(r.gr) !== 1 ? Math.max(0, Math.min(2, Number(r.gr))) : undefined }; // wood, trim, stone, glass, sail: the colours of its other parts, boats: those of the boats moored there (see parts.js) · aboard: what is inside its boats (see lib/boats.js) · wm, rm: what its walls and roof are made of (see lib/grain/outside) · sea: how a town is built where it lies under the sea (see seaTown.js) · deep: a building that stands on the sea bed · inner: bigger on the inside (see biggerInside.js) · shell: a ready-made house (see houseShells.js) · outer: another shape outside (see outerShape.js)
}

// A plan with nothing drawn yet stands as a plain building of its kind.
function stand(type) {
  const p = emptyPlan(type), f = p.floors[0];
  if (type === 'tower') { addRound(f, 14, 14, 2.6, 2.6); refreshFloor(f); p.floors = [0, 1, 2].map((level) => ({ ...f, id: `s${level}`, level })); return p; }
  if (type === 'dock') { addRect(f, 9, 12, 11, 22); addRect(f, 9, 9, 17, 12); addRect(f, 11, 12, 17, 18); refreshFloor(f); for (const r of f._faces.rooms) { const room = f.rooms.find((q) => q.id === r.roomId); if (room) Object.assign(room, { open: true, floor: r.label[0] > 11 && r.label[1] > 12 ? 'water' : 'wood' }); } refreshFloor(f); return p; }
  if (type === 'castle') { addRect(f, 8, 8, 20, 18); for (const [x, y] of [[8, 8], [20, 8], [20, 18], [8, 18]]) addRound(f, x, y, 1.8, 1.8); } else if (type === 'manor') { addRect(f, 8, 10, 22, 15); addRect(f, 8, 15, 12, 20); } else addRect(f, 9, 9, type === 'temple' ? 19 : 16, 14);
  refreshFloor(f); const w = f.walls.find((q) => Math.abs(q.id.length) > 0 && !q.c); if (w) w.openings = [{ id: 'd', t: 0.5, width: 1, kind: 'door' }];
  return p;
}

// The spot of a plan its building stands on a map by: the middle of all its walls, in squares. drawn: whether there are any yet
export function planMiddle(given, type = 'other') {
  const on = (f) => f.walls.length && (isShip(type) || f.level >= 0), drawn = given.floors.some(on), plan = drawn ? given : stand(type); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const f of plan.floors) { if (!on(f)) continue; const nodes = new Map(f.nodes.map((n) => [n.id, n])); for (const w of f.walls) { const sm = wallSamples(w, nodes); if (sm.length < 2) continue; sm.forEach(([x, y], i) => { if (sm.length > 12 && i % 4 && i !== sm.length - 1) return; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); } } // (as roughly as planBuilding below looks at them)
  return Number.isFinite(x0) ? { at: [(x0 + x1) / 2, (y0 + y1) / 2], size: [x1 - x0, y1 - y0], drawn } : { at: [plan.cols / 2, plan.rows / 2], size: [0, 0], drawn: false };
}

const WOOD = '#6a4a2e', DARK = '#2b241d', STONE = as('stone', '#8f877a'), LIP = as('stone', '#a49b8c');
// what a ready-made boat is made of: its hull is of bare wood, or painted
const BARE_HULL = new Set(['rowboat', 'canoe', 'longship_moored', 'merchant_cog', 'galleon_moored']), BOAT_PARTS = { wood: 'wood', dark: 'wood', light: 'wood', tarred: 'wood', sailcloth: 'sail', glass: 'glass' }, boatPart = (kind, p, c, name) => { const part = p === 'main' ? (BARE_HULL.has(kind) ? 'wood' : 'trim') : BOAT_PARTS[p]; return part ? as(name ? `${name}.${part}` : part, c) : c; }; // (name: of one moored at a dock, see boatName)
const KERB = 0.3, EARTHY = { grass: '#75654a', dirt: '#7d6547', tilled: '#6a4d33', hay: '#7d6547', straw: '#7d6547' }; // how wide the edge of a yard is, and its colour where the yard is no paving
const WOODEN = new Set(['house', 'inn', 'ship', 'dock', 'cave']); // whose beams, sills and window frames are of wood
const HUES = { door: ['#4a3322', '#5a3f2a', '#6b4c33'], iron: ['#262423', '#302e2d', '#403d3b'], brass: ['#96722f', '#ad873b', '#c39c4c'], pane: ['#fff', '#fff', '#fff'], paper: ['#e9e0c8', '#e9e0c8', '#e9e0c8'], dim: ['#15110d', '#15110d', '#15110d'] }; // what a door is made of
const TALL = { ...SHOP_HIGH, ...TOWN_HIGH, ...SCI_HIGH, ...REALM_HIGH, ...FARM_HIGH, ...HARBOUR_HIGH, ...HOME_HIGH, ...DEEP_HIGH, coachseat: 1.05, bunk: 1.7, drivewheel: 1.05, locobox: 1.7, coalheap: 0.7, luggage: 0.8, grabpole: 2.3, periscope: 2.3, rug: 0.04, bed: 0.55, bed_double: 0.55, hammock: 0.6, wardrobe: 2, bookshelf: 2, shelves: 1.8, weapon_rack: 1.7, armor_stand: 1.7, statue: 2.2, pillar: 99, pillar_square: 99, rock_column: 99, rock_columns: 99, stalagmite: 1.4, stalagmites: 1.2, chair: 0.5, stool: 0.45, bench: 0.45, pew: 0.5, garden_bench: 0.45, throne: 1.6, fireplace: 1.6, oven: 1.2, forge: 1.2, cage: 2, banner: 2, stairs: 1.4, stairs_spiral: 2, stairs_tower: 2, stairs_curved: 1.2, stairs_stone: 1.2, stairs_corner: 1.4, stairs_turn: 1.4, stairs_grand: 1.2, stairs_split: 1.2, stairs_ship: 1.6, stairs_log: 2, ladder_rope: 2.4, stairs_winding: 0.05, stairs_glow: 1.2, stairs_glowturn: 1.4, stairs_glowcurve: 1.2, stairs_helix: 2, stairs_glass: 1.2, stairs_grate: 1.4, stairs_moving: 1.4, ladder: 2.2, lift: 2.2, console: 1.1, flightseat: 1.1, sleeppod: 1, reactor: 2.4, cargo: 1, lightpost: 2.2, capstan: 1, funnel: 5.4, boiler: 1.6, ramp: 0.8, trapdoor: 0.06, stepping_stones: 0.06, gravel_path: 0.05, pool: 0.1, lily_pond: 0.1, bones: 0.15, rubble: 0.35, torch: 1.6, lamp: 1, rope: 0.25, chains: 0.8, mast: 99, plant: 1, flowers: 0.4, flower_bed: 0.35, veg_patch: 0.3, hedge: 1.3, planter: 0.5 };
const REAL = new Set(Object.keys({ ...SHOP_HIGH, ...TOWN_HIGH, ...SCI_HIGH, ...REALM_HIGH, ...FARM_HIGH, ...HARBOUR_HIGH, ...HOME_HIGH, ...DEEP_HIGH })); // furniture shown as it is, when it stands in the open
// The rest of what stands in the open, stairs and stages too, is shown as it is as well, only more plainly; these are better as they are drawn here.
const DRAWN = new Set(['pool', 'lily_pond', 'fountain', 'gravel_path', 'rock_column', 'rock_columns', 'stalagmite', 'stalagmites']), PLAIN = 5000, YARDFUL = 90000; // most triangles in one of them, and in all of one building's
const TUFTS = { flower_bed: [0.12, 0.34, 0.14, '#5c8440', '#d0506e', '#f2c94c', '#6d9450'], flowers: [0, 0.34, 0.14, '#5c8440', '#d0506e', '#f2c94c'], veg_patch: [0.1, 0.46, 0.15, '#5f8f3f', '#7aa64a', '#4f7a38'], planter: [0.42, 0.3, 0.13, '#5c8440', '#d0506e', '#6d9450'] }; // how high, how far apart, how big, colours
const madeAs = (it, like) => { const e = it.d3 || {}, D = itemDef(it.kind), own = Object.fromEntries(Object.entries({ hi: e.hi, st: e.st, ra: e.ra, wy: e.wy, tw: e.tw, cw: e.cw, mi: e.mi, rl: e.rl || usualRail(it.kind, like), to: D.link ? (linkDirs(it).length > 1 ? 'both' : linkDirs(it)[0]) : undefined }).filter(([, v]) => v !== undefined && v !== null)); return Object.keys(own).length ? own : undefined; };
const TREE_KIND = Object.fromEntries(TREE_KINDS.map((k) => [treeKey(k), k]));
const TREES = { tree: ['oak', 7], pine: ['pine', 8], fruit_tree: ['oak', 4.5], willow: ['willow', 7], palm: ['palm', 7], bush: ['bush', 4], rose_bush: ['bush', 3.4], topiary: ['bush', 4] };
const ROUND = new Set([...SHOP_ROUND, ...TOWN_ROUND, ...SCI_ROUND, ...REALM_ROUND, ...FARM_ROUND, ...HARBOUR_ROUND, ...HOME_ROUND, ...DEEP_ROUND, 'grabpole', 'periscope', 'lift', 'reactor', 'lightpost', 'capstan', 'funnel', 'stage_round', 'barrel', 'well', 'fountain', 'table_round', 'cauldron', 'brazier', 'font', 'birdbath', 'pillar', 'campfire', 'stool', 'pool', 'lily_pond', 'boulder', 'beehive', 'stairs_spiral', 'stairs_tower', 'stairs_helix']);

//   given: { plan: already parsed, bare: ids of rooms that have no roof } · fine: for when the eye is near: rounder where it bends, and smooth there (see buildings.js)
export function planBuilding(canvasData, type = 'other', given = null, fine = false) {
  const began = performance.now();
  let plan = given?.plan || parsePlan(canvasData, type); const drawn = plan.floors.some((f) => f.walls.length && (isShip(type) || f.level >= 0));
  if (!drawn) plan = stand(type);
  const veh = type === 'vehicle' ? vehicleOf(plan) : null, look = { ...lookOf(type, veh), ...topOf(type, plan.top) }, M = plan.unit * (plan.unit_label === 'm' ? 1 : 0.3048), HIGH = look.high, thick = look.thick || 0.35;
  const levels = [...new Set(plan.floors.filter((f) => f.walls.length && (isShip(type) || f.level >= 0)).map((f) => f.level))].sort((a, b) => a - b);
  const tiers = storeysOf(plan, type), eaveOf = (r) => (r.room?.id ? tiers.eave(r.room) : HIGH), ownOf = (r) => (r.room?.id ? tiers.own(r.room) : HIGH); // as high as the rooms are inside
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const storeys = levels.map((level) => {
    const floors = plan.floors.filter((f) => f.level === level && f.walls.length), rooms = [], walls = [], items = [], pools = [], glazed = new Set();
    for (const f of floors) {
      const nodes = new Map(f.nodes.map((n) => [n.id, n])), byId = new Map(f.rooms.map((r) => [r.id, r]));
      const here = f._faces.rooms.map((face) => { const room = byId.get(face.roomId) || {}, xs = face.poly.map((p) => p[0]), ys = face.poly.map((p) => p[1]); return { face, room, floor: f.id, open: !!room.open || !!given?.bare?.has(room.id), box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; });
      for (const h of here) { h.over = h.room.id && !h.room.open ? roofOver(f, h.room.id) : null; h.look = h.over ? lookOver(f, h.room, type) : planDesign(type, h.room.look); h.bare = !h.open && letsSky(h.look); } glassWalls(f).forEach((id) => glazed.add(id));
      rooms.push(...here);
      for (const w of f.walls) { let sm = wallSamples(w, nodes); if (sm.length < 2) continue; const every = (k) => sm.filter((_, i) => i % k === 0 || i === sm.length - 1), rough = sm.length > 12 ? every(4) : sm; if (rough !== sm) sm = fine ? every(2) : rough; rough.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }); const round = here.find((r) => r.face.holes?.some((h) => h.walls.has(w.id))); walls.push({ w, sm, outer: f._faces.outer.has(w.id) && !(round && !round.open), rooms: here.filter((r) => r === round || r.face.walls.has(w.id)) }); } // (round: the room it stands in the middle of)
      items.push(...f.items); pools.push(...(f.pools || []));
    }
    return { level, name: floors[0].name, rooms, walls, items, pools, glazed };
  });
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, X = (x) => (x - cx) * M, Z = (y) => (y - cy) * M, width = Math.max(1, (x1 - x0) * M), depth = Math.max(1, (y1 - y0) * M), body = Math.max(width, depth), lift = type !== 'vehicle' ? 0 : veh ? veh.lift : 0.6, sunk = type !== 'vehicle' ? Math.max(1.2, body * 0.22) : veh?.on === 'water' ? Math.max(0.5, lift + 0.9) : Math.min(0.42, Math.max(0.12, lift * 0.45)); let extent = body; // a vehicle stands on its wheels, not on the ground

  // ── shapes, gathered by what they are made of ──
  const marks = createMarks(), DOORWOOD = as(type === 'starship' ? 'trim' : 'wood', WOOD), BEAM = look.band ? as(WOODEN.has(type) ? 'wood' : 'trim', look.band) : DOORWOOD, partOf = (to, col) => (to === 'glass' || to === 'clear' ? (col?.part ? col : typeof col === 'number' || col === '#fff' ? as('glass', 1) : null) : to === 'trim' && col?.part ? col : null); // (see parts.js)
  const mass = { walls: [], trim: [], glass: [], roof: [], inside: [], clear: [], soil: [] }, tint = { walls: [], trim: [], glass: [], roof: [], inside: [], clear: [], soil: [] }, green = { trim: [] }, seen = new Map(); // (green: the corners of plants out of doors, see `yearly` in yearLook)
  const rgb = (c) => { if (c.part) c = c.c; if (typeof c === 'number') return [c, c, c]; if (!seen.has(c)) { const q = new THREE.Color(c); seen.set(c, [q.r, q.g, q.b]); } return seen.get(c); };
  const tri = (to, a, b, c, col) => { mass[to].push(...a, ...b, ...c); const k = rgb(col), of = partOf(to, col); tint[to].push(...k, ...k, ...k); if (of) marks.note(to, of, mass[to], mass[to].length / 3 - 3); };
  const quad = (to, a, b, c, d, col) => { tri(to, a, b, c, col); tri(to, a, c, d, col); };
  const block = (to, x, y, z, w, h, d, col, turn = 0) => { const c = Math.cos(turn), s = Math.sin(turn), at = (i, j, k) => { const u = (i * w) / 2, v = (k * d) / 2; return [x + u * c - v * s, y + j * h, z + u * s + v * c]; }; quad(to, at(-1, 0, 1), at(1, 0, 1), at(1, 1, 1), at(-1, 1, 1), col); quad(to, at(1, 0, -1), at(-1, 0, -1), at(-1, 1, -1), at(1, 1, -1), col); quad(to, at(1, 0, 1), at(1, 0, -1), at(1, 1, -1), at(1, 1, 1), col); quad(to, at(-1, 0, -1), at(-1, 0, 1), at(-1, 1, 1), at(-1, 1, -1), col); quad(to, at(-1, 1, 1), at(1, 1, 1), at(1, 1, -1), at(-1, 1, -1), col); };
  const boats = [], moored = {}, things = []; // of a dock: what floats in it, and which corners of the shapes are its; and what stands on its boards (see harbourLife.js)
  const lies = [], bends = []; // when fine: shapes whose light is known, [what of, first corner, how each lies], and what is to be smooth where it bends, [what of, from, to, how sharp a corner may be]
  const bend = (to, from, sharp = 0.5) => { const n = mass[to].length / 3; if (!fine || n === from) return; const last = bends.findLast((q) => q[0] === to); if (last && last[2] === from && last[3] === sharp) last[2] = n; else bends.push([to, from, n, sharp]); };
  const shape = (to, made, x, y, z, col, scale = 1, turn = 0) => {
    let geo = made; if (fine && to !== 'inside') { if (geo.type === 'IcosahedronGeometry' && !geo.parameters.detail) geo = geo.parameters.radius * scale > 0.5 ? rocky(new THREE.IcosahedronGeometry(geo.parameters.radius, 3).rotateY(x * 3 + y * 5), 0.17, geo.parameters.radius, 0.4) : new THREE.IcosahedronGeometry(geo.parameters.radius, 1); else geo = finerMoved(geo, mapLevel(), scale); }
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, own = col ? null : g.attributes.color, lie = fine && g.attributes.normal, order = lie && own ? sunward(g) : null, first = mass[to].length / 3, light = lie && new Float32Array(p.count * 3), what = to === 'trim' && g.attributes.yearly, k = col && rgb(col), c = Math.cos(turn), s = Math.sin(turn);
    for (let e = 0; e < p.count; e++) {
      const i = order ? order[e] : e, u = p.getX(i) * scale, v = p.getZ(i) * scale; if (what) { const k = what.getX(i), a = what.getY(i) * scale, b = what.getZ(i) * scale; green[to].push(mass[to].length / 3, k, ...(k === WHAT.TWIG ? [a * c - b * s, a * s + b * c] : [x, z])); }
      mass[to].push(x + u * c - v * s, y + p.getY(i) * scale, z + u * s + v * c); if (own) tint[to].push(own.getX(i), own.getY(i), own.getZ(i)); else tint[to].push(...k); if (light) { const a = lie.getX(i), b = lie.getZ(i); light[e * 3] = a * c - b * s; light[e * 3 + 1] = lie.getY(i); light[e * 3 + 2] = a * s + b * c; }
    }
    const of = col && partOf(to, col); if (of) marks.note(to, of, mass[to], first); if (light) lies.push([to, first, light]); if (g !== geo) g.dispose(); geo.dispose();
  };
  // a stretch of wall along points [[x, z]], from height a to b
  const run = (to, pts, t, a, b, col) => {
    if (pts.length < 2 || b - a < 0.01) return; const L = [], R = [], h = t / 2;
    pts.forEach((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1, nx = -(r[1] - q[1]) / l, nz = (r[0] - q[0]) / l; L.push([p[0] + nx * h, p[1] + nz * h]); R.push([p[0] - nx * h, p[1] - nz * h]); });
    const v = (p, y) => [p[0], y, p[1]];
    for (let i = 1; i < pts.length; i++) { quad(to, v(L[i - 1], a), v(L[i], a), v(L[i], b), v(L[i - 1], b), col); quad(to, v(R[i], a), v(R[i - 1], a), v(R[i - 1], b), v(R[i], b), col); quad(to, v(L[i - 1], b), v(L[i], b), v(R[i], b), v(R[i - 1], b), col); quad(to, v(R[i - 1], a), v(R[i], a), v(L[i], a), v(L[i - 1], a), col); }
    const e = pts.length - 1; quad(to, v(R[0], a), v(L[0], a), v(L[0], b), v(R[0], b), col); quad(to, v(L[e], a), v(R[e], a), v(R[e], b), v(L[e], b), col);
  };
  // the dirt on the outside of a wall (see `packed` in lib/grain/grime): below a sill and from its ends, or below the eaves and from the corners it could gather in
  const clean = ['ship', 'starship', 'vehicle', 'dock', 'cave'].includes(type) || !!given;
  const soil = (pts, t, a, b, says) => { for (const side of [1, -1]) { const far = t / 2 + 0.012, line = pts.map((p, i) => { const q = pts[Math.max(0, i - 1)], r = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return [p[0] - ((r[1] - q[1]) / l) * far * side, p[1] + ((r[0] - q[0]) / l) * far * side]; }); let u = 0; const L = pts.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0), on = says(side); if (!on) continue;
    for (let i = 1; i < line.length; i++) { const v = u + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]), P = line[i - 1], Q = line[i]; for (const [p, y, s] of [[P, a, u], [Q, a, v], [Q, b, v], [P, a, u], [Q, b, v], [P, b, u]]) { mass.soil.push(p[0], y, p[1]); tint.soil.push(...on(y, s, L)); } u = v; } } };
  const slab = (to, face, y, col) => { const ring = (p) => p.map((q) => new THREE.Vector2(X(q[0]), Z(q[1]))), a = ring(face.poly), holes = (face.holes || []).map((h) => ring(h.poly)); if (THREE.ShapeUtils.isClockWise(a)) a.reverse(); holes.forEach((h) => { if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); }); const all = [...a, ...holes.flat()]; let f = []; try { f = THREE.ShapeUtils.triangulateShape(a, holes); } catch { /* a room too odd to fill */ } for (const [i, j, k] of f) tri(to, [all[i].x, y, all[i].y], [all[k].x, y, all[k].y], [all[j].x, y, all[j].y], col); };
  // the part of a wall between two distances along it (squares → metres)
  const part = (sm, a, b, more = 0) => { const at = (s) => { for (let i = 1; i < sm.length; i++) if (s <= sm[i][3] || i === sm.length - 1) { const d = sm[i][3] - sm[i - 1][3] || 1, k = Math.max(0, Math.min(1, (s - sm[i - 1][3]) / d)); return [X(sm[i - 1][0] + (sm[i][0] - sm[i - 1][0]) * k), Z(sm[i - 1][1] + (sm[i][1] - sm[i - 1][1]) * k)]; } return [0, 0]; }; const out = [at(a), ...sm.filter((q) => q[3] > a + 1e-3 && q[3] < b - 1e-3).map((q) => [X(q[0]), Z(q[1])]), at(b)], push = (p, q) => { const l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1; return [p[0] + ((p[0] - q[0]) / l) * more, p[1] + ((p[1] - q[1]) / l) * more]; }; if (more) { const n = out.length - 1; if (a <= 1e-3) out[0] = push(out[0], out[1]); if (b >= sm[sm.length - 1][3] - 1e-3) out[n] = push(out[n], out[n - 1]); } return out; };

  const within = (r, x, y) => x >= r.box[0] && y >= r.box[1] && x <= r.box[2] && y <= r.box[3] && inPoly([x, y], r.face.poly) && !r.face.holes.some((h) => inPoly([x, y], h.poly));
  const over = (i, x, y) => storeys.slice(i + 1).some((s) => s.rooms.some((r) => within(r, x, y)));
  const roofed = (i, x, y, h) => storeys[i].rooms.some((r) => !r.open && !r.bare && Math.abs(eaveOf(r) - h) < 0.01 && within(r, x, y)) && !over(i, x, y), higher = (i, x, y, h) => storeys[i].rooms.some((r) => !r.open && eaveOf(r) > h + 0.01 && within(r, x, y));
  let top = levels.length ? tiers.base(levels[levels.length - 1]) + tiers.high(levels[levels.length - 1]) : HIGH; const tops = [], ends = []; let tallest = 0, yardful = 0;
  const mark = () => Object.fromEntries(Object.entries(mass).map(([k, v]) => [k, v.length / 3]));

  const grounded = !isShip(type) && !['vehicle', 'dock', 'cave'].includes(type), kerbOf = (room) => EARTHY[room?.floor] || (room?.floor_color ? roomSurface(room).line : STONE); // grounded: it stands on the ground with its walls
  const deepOf = ({ outer, rooms }) => (rooms.length > 0 && rooms.every((r) => r.open) ? 0.22 : outer ? thick : Math.min(thick, 0.18)); // how thick a wall is
  storeys.forEach((st, i) => {
    const base = tiers.base(st.level), low = i === 0, leafy = fine || 'mid'; let curved = []; const shut = () => { for (const [k, from] of curved) bend(k, from); curved = []; };
    for (const { w, sm, outer, rooms } of st.walls) {
      shut(); if (w.c && fine) curved = ['walls', 'trim', 'inside', 'clear', 'glass'].map((k) => [k, mass[k].length / 3]);
      const indoors = rooms.filter((r) => !r.open), EAVE = indoors.length ? Math.max(...indoors.map(eaveOf)) : HIGH, scale = Math.min(1.7, (indoors.length ? Math.max(...indoors.map(ownOf)) : HIGH) / 2.8);
      const L = wallLength(sm), under = rooms.some((r) => !r.open), yard = rooms.length > 0 && !under, style = w.style?.dash, fenced = style === 'fence', bare = style === 'none'; if (L < 0.02) continue;
      if (low && grounded && outer && rooms.length && (yard || fenced || bare)) run('trim', part(sm, 0, L, KERB / 2), KERB, -sunk, 0.25, kerbOf(rooms[0].room)); // the floor of a yard lies a step above the ground: a kerb goes down from its edge, so that nothing shows under it
      if (bare && !w.openings?.length) continue;
      if (type === 'dock' && low && !bare && plainEdge(type, w, rooms.map((r) => r.room))) { // the edge of a deck: a beam along its boards, left out where one goes on or off
        if (!rooms.every((r) => isBerth(type, r.room)) && !(rooms.length > 1 && rooms.every((r) => !isBerth(type, r.room)))) columns(openingGaps(w, sm).map((g) => ({ ...g, lo: 0 })), L, (a, b, list) => { if (!list.length) run('trim', part(sm, a, b, 0.05), 0.2, base + 0.24, base + 0.4, rooms.some((r) => onPiles(r.room)) ? BEAM : LIP); }); continue;
      }
      const cave = type === 'cave', faced = !cave && outerOf(w.style), dye = w.style?.coat?.hue || ((cave || faced) && plan.coat?.hue), to = cave ? 'inside' : dye || faced ? 'trim' : 'walls', shade = dye || (cave ? look.wall : faced ? faced[2] : outer ? 1 : 0.94), own = (dye || faced) && !cave ? 0.02 : 0, t = deepOf({ outer, rooms }) + own * 2, more = t / 2 - own * 2; // (own: one with a colour of its own stands out a little and ends a little short, or it would flicker with the next at the corner)
      if (low && outer && !cave && !bare && type !== 'dock' && (type === 'vehicle' || (!yard && !fenced))) run('trim', part(sm, 0, L, more + 0.06), t + (type === 'vehicle' ? 0.05 : 0.14), -sunk, type === 'vehicle' ? 0.24 : 0.32, isShip(type) ? BEAM : STONE);
      if (fenced) { // the same fence as inside, plainer, facing out from its yard
        const both = rooms.length > 1, he = rooms.length && !both ? [...rooms[0].face.hes, ...(rooms[0].face.holes || []).flatMap((h) => h.hes)].find((e) => e.wall === w) : null, back = !!he && he.from === w.a, whole = L * M, s = (u) => (back ? whole - u : u) / M;
        const at = (u) => { const [p] = part(sm, Math.max(0, Math.min(L, s(u))), L); if (u >= 0 && u <= whole) return p; const n = way(u), over = u < 0 ? u : u - whole; return [p[0] + n[1] * over, p[1] - n[0] * over]; }, way = (u) => { const q = Math.max(0, Math.min(L, s(u))), [a] = part(sm, Math.max(0, q - 0.05), L), [b] = part(sm, Math.min(L, q + 0.05), L), l = (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) * (back ? -1 : 1); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
        const stand = { home: type, up: st.level > 0, inner: rooms.length > 1 && rooms.every((r) => r.open), roofed: rooms.some((r) => r.room.id && !r.room.open) }, plainly = type !== 'cave' && !fenceOwn(w.style) && !outerOf(w.style); // a wall like the building's is painted with it
        const cut = type === 'cave' ? [0, 0] : fenceEnds(w, sm, st.walls.map((q) => q.w), { at: stand, len: whole, half: (o) => deepOf(st.walls.find((q) => q.w === o)) / 2, way: (o, node) => { const { sm: s } = st.walls.find((q) => q.w === o), [p, q] = o.a === node ? [s[0], s[1]] : [s[s.length - 1], s[s.length - 2]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return l ? [(q[0] - p[0]) / l, (q[1] - p[1]) / l] : null; } }), a0 = cut[back ? 1 : 0], long = whole - cut[0] - cut[1];
        buildFence(w.style, { at: stand, len: long, coarse: true, curved: !!w.c, sink: low ? 0.6 : 0, y0: base, gaps: gapsFrom(openingGaps(w, sm).map((g) => { const u = [g.s0 * M, g.s1 * M].map((v) => (back ? whole - v : v)); return { u0: Math.min(...u), u1: Math.max(...u), open: openingBase(g.o.kind) === 'arch' }; }), a0, long), P: (u, z) => { const p = at(u + a0), n = way(u + a0); return [p[0] + n[0] * z, p[1] + n[1] * z]; }, N: (u) => way(u + a0), put: (m, g) => (FENCE_CLEAR.has(m) ? shape('glass', g, 0, 0, 0, 1) : m === 'outside' && plainly ? shape('walls', g, 0, 0, 0, 1) : shape('trim', g, 0, 0, 0, fenceHue(w.style, m, stand))) });
        continue;
      }
      if (st.glazed.has(w.id) && !bare) { // a greenhouse's: a low wall, and glass in a frame of iron
        const own = rooms.find((r) => r.look.finish === 'glass') || rooms[0], iron = own?.look.iron || '#2b332f', H = yard ? 1.7 : EAVE, sill = Math.min(H - 0.8, own?.look.sill ?? 0.6), gaps = openingGaps(w, sm).filter((g) => openingBase(g.o.kind) !== 'secret').map((g) => ({ ...g, hi: Math.min(H - 0.25, openingHeights(g.o, yard ? 1 : scale)[1]), lo: openingHeights(g.o, yard ? 1 : scale)[0] })), pane = (a, b, lo, hi) => { if (b - a > 1e-3 && hi - lo > 0.02) run('clear', part(sm, a, b), 0.05, base + lo, base + hi, 1); };
        columns(gaps.filter((g) => !g.lo), L, (a, b, list) => { if (sill > 0.05 && !list.length) run('walls', part(sm, a, b), 0.3, base, base + sill, own?.look.walls || 1); pane(a, b, Math.max(sill, ...list.map((g) => g.hi)), H); });
        for (const g of gaps) { if (g.lo) shapedPane(sm, g, base + g.lo, base + g.hi, 0.06, iron); else doorway(sm, doorShape({ ...g, kind: openingBase(g.o.kind) }, g.hi), base, 0.1, iron); }
        const n = Math.max(1, Math.round((L * M) / 1.5)); for (let k = 0; k <= n; k++) { const s = (L * k) / n; if (gaps.some((g) => !g.lo && s > g.s0 && s < g.s1)) continue; const [p] = part(sm, s, L); block('trim', p[0], base + sill, p[1], 0.12, H - sill, 0.12, iron); } for (const y of [H - 0.16, sill + (H - sill) * 0.55]) run('trim', part(sm, 0, L), 0.12, base + y, base + y + (y > H - 0.2 ? 0.16 : 0.08), iron);
        continue;
      }
      const H = yard ? (i ? 1 : 1.7) : cave ? HIGH - 0.4 : EAVE, tall = yard ? Math.min(1.7, H / 2.8) : scale, gaps = openingGaps(w, sm).map((g) => ({ ...g, kind: openingBase(g.o.kind) })).filter((g) => g.kind !== 'secret').map((g) => { const [lo, hi] = openingHeights(g.o, tall), form = openingKind(g.o.kind).form; if (yard && !(lo > 0)) return { ...g, lo: 0, hi: H, way: true }; const top2 = Math.min(hi, H - 0.25); if (!(lo > 0) && ['door', 'double', 'gate', 'arch'].includes(g.kind)) return doorShape(g, top2); return { ...g, form, lo: Math.min(lo, top2 - 0.2), hi: top2 }; }), piece = (a, b, lo, hi) => { if (b - a > 1e-3 && !bare) run(to, part(sm, a, b, more), t, base + lo, base + hi, shade); };
      const airy = (side, s) => { const [p] = part(sm, s, L), [q] = part(sm, Math.max(0, s - 0.05), L), [r] = part(sm, Math.min(L, s + 0.05), L), l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; return (d) => [(p[0] - ((r[1] - q[1]) / l) * d * side) / M + cx, (p[1] + ((r[0] - q[0]) / l) * d * side) / M + cy]; }, roofedAt = ([x, y]) => st.rooms.some((r) => !r.open && within(r, x, y));
      const grubby = !clean && !bare && !st.glazed.has(w.id), open2 = {}, isOut = (side) => (open2[side] ??= !roofedAt(airy(side, L / 2)(t / 2 + 0.25))), nooks = {}, nook = (side, end) => (nooks[`${side}${end}`] ??= (() => { const at = airy(side, end ? L : 0)(t / 2 + 0.3), n = airy(side, end ? L - 0.05 : 0.05)(t / 2 + 0.3), dx = at[0] - n[0], dy = at[1] - n[1], l = Math.hypot(dx, dy) || 1; return roofedAt([at[0] + (dx / l) * (0.5 / M), at[1] + (dy / l) * (0.5 / M)]); })());
      const eaves = (a, b, lo) => { if (grubby && H - lo > 0.05) soil(part(sm, a, b), t, base + lo, base + H, (side) => isOut(side) && ((y, s, all) => [-(base + H - y) - 0.001, nook(side, 0) ? a * M + s - t / 2 : 60, nook(side, 1) ? (L - b) * M + all - s - t / 2 : 60])); }, sills = (a, b, lo, g) => { if (grubby && g.kind === 'window') soil(part(sm, a, b), t, base + lo, base + g.lo, (side) => isOut(side) && ((y, s, all) => [base + g.lo - y, (a - g.s0) * M + s + 0.08, (g.s1 - b) * M + all - s + 0.08])); };
      // the wall round its openings, which can be over one another; shaped windows are set on it
      columns(gaps.flatMap((g) => (g.lo || g.way ? (g.form ? [] : [g]) : opened(g))), L, (a, b, list) => { let y = 0; for (const g of list) { piece(a, b, y, g.lo); if (g.lo - y > 0.1) sills(a, b, y, g); y = Math.max(y, g.hi); } piece(a, b, y, H); eaves(a, b, y); });
      for (const g of gaps) {
        const { lo, hi: roofline } = g, mid = part(sm, g.s0, g.s1);
        const shows = outer || indoors.length < 2 || roofline > Math.min(...indoors.map(eaveOf)); // also onto a yard, or over a lower roof
        if (g.shape) { if (shows) doorway(sm, g, base, t, BEAM); continue; }
        if (g.form) { if (shows) shapedPane(sm, g, base + lo, base + roofline, t, BEAM); continue; }
        if (g.way) { if (g.kind !== 'arch') run('trim', mid, 0.08, base + 0.05, base + H * 0.9, DOORWOOD); continue; }
        if (!shows) continue;
        if (lo) { run('glass', mid, 0.08, base + lo, base + roofline, 1); if (g.kind === 'window') { run('trim', part(sm, g.s0, g.s1), t + 0.16, base + lo - 0.1, base + lo, BEAM); const c = part(sm, (g.s0 + g.s1) / 2 - 0.03, (g.s0 + g.s1) / 2 + 0.03); run('trim', c, 0.14, base + lo, base + roofline, BEAM); } } else if (g.kind !== 'arch') run('trim', mid, 0.1, base, base + roofline, g.kind === 'gate' ? as(DOORWOOD.part, '#3d3026') : DOORWOOD);
        if (!lo) run('trim', part(sm, Math.max(0, g.s0 - 0.12), Math.min(L, g.s1 + 0.12)), t + 0.14, base + roofline, base + Math.min(H, roofline + 0.2), BEAM);
      }
      if (outer && !yard && !bare && look.band && !cave) run('trim', part(sm, 0, L, more + 0.03), t + 0.1, base + H - 0.22, base + H + 0.02, BEAM);
    }
    shut(); if (low && type === 'vehicle' && st.walls.some((q) => q.w.style?.dash !== 'none')) for (const r of st.rooms) slab('trim', r.face, -sunk + 0.02, '#2b2d30'); // its underside
    for (const r of st.rooms) if (!isBerth(type, r.room)) slab(r.open ? 'trim' : 'inside', r.face, base + (low ? 0.24 : 0.02), r.open && !r.room.floor_color ? (ownBoards(type, r.room) ? as('wood', roomSurface(r.room).line) : ownStone(type, r.room) ? as('stone', roomSurface(r.room).line) : roomSurface(r.room).line) : roomSurface(r.room).color);
    for (const p of st.pools) { const o = st.rooms.find((r) => within(r, ...poolMiddle(p))); if (o && (o.open || o.bare)) { const poly = poolLine(p, 5), top = base + (low ? 0.24 : 0.02), high = p.edge === 'raised' ? 0.42 : 0.03; slab('trim', { poly: widerPool(poly, 0.26 / M) }, top + high, as('stone', p.edge === 'rocks' ? '#8f887c' : '#cfc8ba')); slab('trim', { poly }, top + high + 0.02, p.water); } }
    for (const it of st.items) { // furniture under the roof, gardens in the open
      const def = itemDef(it.kind), x = X(it.x), z = Z(it.y), w = (it.w || def.w || 1) * M, d = (it.h || def.h || 1) * M, turn = ((it.rot || 0) * Math.PI) / 180, wet = type === 'dock' && low && st.rooms.some((r) => isBerth(type, r.room) && within(r, it.x, it.y)), y = wet ? SEA_LEVEL : base + (low ? 0.24 : 0.02) + levelAt(st.items, M, it), out = !st.rooms.some((r) => !r.open && within(r, it.x, it.y)), to = out ? 'trim' : 'inside', under = it.d3?.fl && st.rooms.find((r) => r.room && within(r, it.x, it.y)), like = isThemed(it.kind) ? stairTheme(plan, plan.floors.find((f) => f.items?.includes(it)), it, type) : null, col = (under && roomSurface(under.room).color) || it.color || (like && !like.own && like.tread.c) || def.col || '#a08a6a';
      if (out && over(i, it.x, it.y)) continue; if (HANGING.has(it.kind) || (isShip(type) && it.kind === 'mast') || it.kind === 'burner') continue; if (it.kind === 'decor' && (!(it.d3?.t > 0.2) || it.d3.y > 0.3)) continue; // small things, and things on walls and tables
      if (TREES[it.kind]) { const [kind, h] = TREES[it.kind]; shape(to, out ? yearly(PLANTS[kind](leafy), kind, true) : PLANTS[kind]('mid'), x, y - 0.1, z, null, Math.min(h, out ? 99 : HIGH - 0.4) * Math.max(0.6, Math.min(1.6, w / (def.w * M || 1))), turn); continue; }
      const grows = TREE_KIND[it.kind]; if (grows) { // the trees and plants of the brushes, as they are in the room
        const inn = st.rooms.find((r) => !r.open && within(r, it.x, it.y)), s = treeSize(grows), up = (it.d3?.sy || 1) * (it.d3?.s || 1); let k = Math.min(w, d) / s.wide; if (inn) k = Math.min(k, Math.max(0.3, eaveOf(inn) - 0.2) / s.high);
        const plant = PLANTS[plantName([grows, it.colors?.[barkKey(grows)] || TREES3[grows].bark, it.color || TREES3[grows].leaf])](!inn && leafy).translate(-s.cx, 0, -s.cz).scale(1, up, 1); shape(to, out ? yearly(plant, grows, true) : plant, x, y, z, null, k, turn); continue;
      }
      if (WORLD_MADE[it.kind]) { // built as it is in the room, more plainly
        const inn = st.rooms.find((r) => !r.open && within(r, it.x, it.y)), made = WORLD_MADE[it.kind], up = (it.d3?.sy || 1) * (it.d3?.s || 1), B = { base: new THREE.Matrix4(), add(m, geo, q) { const mat = q?.isMatrix4 ? q : new THREE.Matrix4().compose(new THREE.Vector3(...(q?.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(q?.r || [0, 0, 0]))), new THREE.Vector3(...(Array.isArray(q?.s) ? q.s : [q?.s || 1, q?.s || 1, q?.s || 1]))); geo.applyMatrix4(new THREE.Matrix4().makeScale(1, up, 1).multiply(this.base).multiply(mat)); shape(to, geo, x, y, z, m === 'main' ? it.color || WORLD_HUES[made.main] : it.colors?.[m] || WORLD_HUES[m], 1, turn); } };
        makeWorld(B, it.kind, w, d, { H: inn ? eaveOf(inn) - 0.1 : WORLD_HIGH[it.kind], open: !inn }, true); continue;
      }
      const plain = out && !REAL.has(it.kind) && !DRAWN.has(it.kind) && it.kind !== 'decor' && yardful < YARDFUL, asIs = (o) => (fine && yardful < YARDFUL && realShape(it.kind, w, d, { ...o, most: o.most && o.most * 4, fine })) || realShape(it.kind, w, d, o), real = out && REAL.has(it.kind) ? asIs({ wet }) : plain ? asIs({ most: PLAIN, own: madeAs(it, like) }) : null; if (real) { if (plain) yardful += real.n; const quayside = type === 'dock' && low && !given, ownFrom = quayside && AFLOAT.has(it.kind) && it.kind !== 'sea_buoy' && Object.fromEntries(Object.entries(mass).map(([k, v]) => [k, v.length / 3])); if (quayside && !ownFrom && real.high > 0.4 && it.kind !== 'gangplank') things.push([x, z, Math.max(Math.min(w, d) / 2, Math.max(w, d) * 0.42)]); const alone = quayside && AFLOAT.has(it.kind) && st.rooms.length === 1, name = ownFrom && !alone ? boatName(it.kind, moored) : '', hued = under ? { ...it, floor: col } : it, up = (it.d3?.sy || 1) * (it.d3?.s || 1); for (const { part: p, geo } of real.list) shape(to, up === 1 ? geo : geo.clone().scale(1, up, 1), x, y, z, alone || name ? boatPart(it.kind, p, realHue(p, hued, type, like), name) : realHue(p, hued, type, like), 1, turn); if (ownFrom) boats.push({ id: it.id, name: name || it.kind, high: real.high * up, kind: it.kind, x, z, turn, len: w, beam: d, from: ownFrom, to: Object.fromEntries(Object.entries(mass).map(([k, v]) => [k, v.length / 3])) }); tallest = Math.max(tallest, y + real.high * up); top = Math.max(top, tallest);
        if (TUFTS[it.kind]) { const [low, step, size, ...hues2] = TUFTS[it.kind], nx = Math.max(1, Math.round((w * 0.84) / step)), nz = Math.max(1, Math.round((d * 0.8) / step)), c = Math.cos(turn), n = Math.sin(turn); for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const u = ((a + 0.5) / nx - 0.5) * w * 0.84 + (hash(a, b) - 0.5) * step * 0.4, v = ((b + 0.5) / nz - 0.5) * d * 0.8 + (hash(b, a + 7) - 0.5) * step * 0.4, r = size * (0.8 + hash(a + 3, b) * 0.4); shape(to, new THREE.IcosahedronGeometry(r, 0), x + u * c - v * n, y + low + r * 0.5, z + u * n + v * c, hues2[Math.floor(hash(a + 11, b + 5) * hues2.length)]); } } // what grows in it, too small to be drawn leaf by leaf
        continue; }
      const inn = st.rooms.find((r) => !r.open && within(r, it.x, it.y)), h = Math.min((inn ? eaveOf(inn) : it.kind === 'funnel' ? 9 : HIGH) - 0.3, it.d3?.t ?? (isStage(it) ? planShape(it, M).H * (it.d3?.s || 1) : (TALL[it.kind] ?? 0.85) * (it.d3?.sy || 1))); if (/^(rock_col|stalagm)/.test(it.kind)) shape(to, new THREE.CylinderGeometry(w * (/^rock/.test(it.kind) ? 0.34 : 0.05), w * 0.42, h, 10).translate(0, h / 2, 0).scale(1, 1, d / w), x, y, z, col, 1, turn); else if (ROUND.has(it.kind)) shape(to, new THREE.CylinderGeometry(w / 2, w / 2, h, 12).translate(0, h / 2, 0), x, y, z, col); else block(to, x, y, z, w * 0.94, h, d * 0.94, col, turn);
      if (it.kind === 'well') { for (const s of [-1, 1]) block(to, x + (s * w) / 2, y, z, 0.12, 2.2, 0.12, WOOD); shape(to, new THREE.ConeGeometry(w * 0.85, 0.9, 4).rotateY(Math.PI / 4), x, y + 2.6, z, look.roof); }
      if (it.kind === 'fountain') { shape(to, new THREE.CylinderGeometry(w * 0.43, w * 0.43, 0.05, 14), x, y + h, z, '#7fb0cf'); shape(to, new THREE.CylinderGeometry(w * 0.07, w * 0.1, 1.4, 8), x, y + 1.2, z, col); }
    }
    const before = mark();
    if (!given) for (const r of st.rooms) { // glass roofs, and ceilings that come out above the building's own
      const form = !r.open && (r.bare || !plan.top) && shapeOf(r.look); /* (a kind of roof chosen for the whole building covers its ceilings) */ if ((!r.bare && !form) || r.look.ceil === 'sky' || over(i, ...r.face.label) || (form && r.over && r.over.host !== r.room)) continue; /* (one roof over all that share it) */ const y = base + eaveOf(r), poly = form && r.over ? r.over.whole.face.poly : r.face.poly, C = form && roofCurve(poly.map((q) => [X(q[0]), Z(q[1])]), form, r.look.arc, { turned: !!r.look.turned }), l = r.look; if (C && !r.bare) { const from = mass.roof.length / 3; buildShell((p, a, b, c) => tri('roof', a, b, c, 1), '', C, y + 0.07, { side: 1, coarse: fine ? 'some' : true }); bend('roof', from, C.kind === 'gable' ? 0.1 : 0.5); buildEnds((e, a, b, c, d) => quad('walls', a, b, c, d, 1), C, poly.map((p, k, a) => { const q = a[(k + 1) % a.length]; return { A: [X(p[0]), Z(p[1])], B: [X(q[0]), Z(q[1])] }; }), y + 0.07, { coarse: fine ? 'some' : true }); top = Math.max(top, y + C.peak); continue; } if (!C) { slab('clear', r.face, y, 1); r.face.poly.forEach((p, k, a) => { const q = a[(k + 1) % a.length]; bar({ quad: (_, a1, b1, c1, d1) => quad('trim', a1, b1, c1, d1, l.iron) }, 'frame', [X(p[0]), y, Z(p[1])], [X(q[0]), y, Z(q[1])], 0.16); }); continue; }
      const shades = { st0: l.accent, st1: l.metal, st2: l.fabric, st3: '#ffffff', st4: l.accent }, put = (p) => (p === 'frame' ? ['trim', l.iron] : ['clear', shades[p] || 1]);
      buildRoof({ quad: (p, a, b, c, d) => quad(put(p)[0], a, b, c, d, put(p)[1]), tri: (p, a, b, c) => tri(put(p)[0], a, b, c, put(p)[1]) }, C, y, { stain: stained(l), plain: !fine }); top = Math.max(top, y + C.peak);
    }
    for (const h of [...new Set(st.rooms.filter((r) => !r.open && !r.bare).map((r) => Math.round(eaveOf(r) * 100) / 100))].sort((a, b) => a - b)) crown(st, i, base + h, h);
    ends.push({ before, after: mark() });
  });

  // a wall from end to end, divided where its openings begin and end: each(from, to, the openings there from the bottom up)
  function columns(gaps, L, each) { const at = [...new Set([0, L, ...gaps.flatMap((g) => [g.s0, g.s1])])].sort((a, b) => a - b); for (let k = 1; k < at.length; k++) { const m = (at[k - 1] + at[k]) / 2; if (at[k] - at[k - 1] > 1e-4) each(at[k - 1], at[k], gaps.filter((g) => g.s0 < m && g.s1 > m).sort((a, b) => a.lo - b.lo)); } }
  // a door, gate or archway: its outline in metres, the gap it leaves in the wall, and how it is drawn on both sides
  function doorShape(g, hi) { return { ...g, lo: 0, hi, shape: openingShape(g.o.kind, { u0: 0, u1: (g.s1 - g.s0) * M, lo: 0, hi, arched: ARCHED_HOMES.has(type), home: type, o: g.o, steps: fine ? ARC : 14 }) }; }
  function opened(g) { if (!g.shape) return g.form ? [] : [g]; const { stops, bot, top: up } = g.shape; if (stops.length < 3) return [g];
    if (g.shape.v.form === 'octagon') return stops.slice(1).flatMap((e, i) => { const a = stops[i], n = Math.max(1, Math.ceil(Math.max(Math.abs(up(e) - up(a)), Math.abs(bot(e) - bot(a))) / 0.09)); return Array.from({ length: n }, (_, k) => { const p = a + ((e - a) * k) / n, q = a + ((e - a) * (k + 1)) / n; return { ...g, s0: g.s0 + p / M, s1: g.s0 + q / M, lo: Math.min(bot(p), bot(q)), hi: Math.max(up(p), up(q)) }; }); }); // (slanted corners, in steps small enough for the frame to cover)
    return stops.slice(1).map((u, i) => { const m = (stops[i] + u) / 2; return { ...g, s0: g.s0 + stops[i] / M, s1: g.s0 + u / M, lo: bot(m), hi: up(m) }; }); }
  function doorway(sm, g, y0, t, frame) {
    const { shape: S } = g, L = wallLength(sm), at = (u, y, side, off) => { const s = Math.max(0, Math.min(L, g.s0 + u / M)), [p] = part(sm, s, L), [a] = part(sm, Math.max(0, s - 0.05), L), [b] = part(sm, Math.min(L, s + 0.05), L), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return { p: [p[0] - dz * side * off, y0 + y, p[1] + dx * side * off], n: [-dz * side, 0, dx * side] }; };
    const face = (to, q, col) => { const [a, b, c, d] = q.map((e) => e.p), u = [0, 1, 2].map((k) => c[k] - a[k]), v = [0, 1, 2].map((k) => d[k] - b[k]), n = q[0].n, out = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[0] * v[1] - u[1] * v[0]) * n[2]; if (out >= 0) quad(to, a, b, c, d, col); else quad(to, d, c, b, a, col); };
    const c = S.u1 / 2, m = S.hi / 2, rim = 0.13, grown = S.line.map(([u, y], i, all) => { const a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)]; let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; if (nx * (u - c) + ny * (y - m) < 0) { nx = -nx; ny = -ny; } if (y < 0.02) { nx = Math.sign(u - c) * (S.form === 'round' ? 0 : 1); ny = 0; } else if (S.line.length < 5) { nx = Math.sign(u - c); ny = 1; } return [u + nx * rim, Math.max(0, y + ny * rim)]; });
    const hues = (m) => { const h = doorHue(g.o, m); return h ? doorHues(h) : HUES[m] && m !== 'door' ? HUES[m] : HUES.door.map((c) => as(DOORWOOD.part, c)); }, rimHue = doorHue(g.o, 'frame') || (S.v.form === 'cave' ? (type === 'cave' ? '#6f685d' : STONE) : frame), parts = S.kind === 'arch' ? [] : doorParts({ ...S, far: !!((g.o.flip || 0) & 2) }, { planky: !['manor', 'temple', 'other'].includes(type) });
    for (const side of [-1, 1]) {
      const d = t / 2 + 0.05, inner = S.v.form === 'cave' ? S.line.map(([u, y], i) => [u - (grown[i][0] - u) * 0.6, Math.max(0, y - (grown[i][1] - y) * 0.6)]) : S.line; /* (an uneven rim reaches in a little, over the steps of the wall's edge) */ inner.forEach((p, i) => { const j = (i + 1) % S.line.length, q = inner[j]; if (S.line[i][1] < 0.02 && S.line[j][1] < 0.02) return; face('trim', [at(...p, side, d), at(...q, side, d), at(...grown[j], side, d), at(...grown[i], side, d)], rimHue); quad('trim', at(...grown[i], side, d).p, at(...grown[j], side, d).p, at(...grown[j], side, 0).p, at(...grown[i], side, 0).p, rimHue); quad('trim', at(...grown[i], side, 0).p, at(...grown[j], side, 0).p, at(...grown[j], side, d).p, at(...grown[i], side, d).p, rimHue); });
      if (S.v.form === 'octagon') S.line.forEach(([u, y], i) => { const [u2, y2] = S.line[(i + 1) % S.line.length], into = (a, b) => [a + (c - a) * 0.03, b + (m - b) * 0.015], p = into(u, y), q = into(u2, y2), k = [at(...p, side, d + 0.004).p, at(...q, side, d + 0.004).p, at(...q, side, 0.01).p, at(...p, side, 0.01).p]; quad('trim', ...k, rimHue); quad('trim', ...[...k].reverse(), rimHue); face('trim', [at(...p, side, d + 0.004), at(...q, side, d + 0.004), at(u2, y2, side, d + 0.004), at(u, y, side, d + 0.004)], rimHue); }); // (the frame goes through the wall, over the steps of its slanted corners)
      const front = side * 1, flat = (z) => 0.03 + z * 0.7;
      if (S.v.glass) for (let i = 1; i < S.stops.length; i++) { const [a, b] = [S.stops[i - 1], S.stops[i]]; face('glass', [at(a, S.bot(a), front, 0.02), at(b, S.bot(b), front, 0.02), at(b, S.top(b), front, 0.02), at(a, S.top(a), front, 0.02)], 1); }
      for (const p of parts) {
        const col = hues(p.m)[(p.s || 0) + 1], to = p.m === 'pane' ? 'glass' : 'trim', z = flat(p.z || 0) + (p.d ? p.d * 0.3 : 0);
        if (p.t === 'fill') for (let i = 1; i < S.stops.length; i++) { const [a, b] = [S.stops[i - 1], S.stops[i]]; face('trim', [at(a, S.bot(a), front, 0.028), at(b, S.bot(b), front, 0.028), at(b, S.top(b), front, 0.028), at(a, S.top(a), front, 0.028)], hues(p.m)[0]); }
        else if (p.t === 'bar') { const dx = p.b[0] - p.a[0], dy = p.b[1] - p.a[1], l = Math.hypot(dx, dy) || 1, ex = (-dy / l) * (p.w / 2), ey = (dx / l) * (p.w / 2); face(to, [at(p.a[0] - ex, p.a[1] - ey, front, z), at(p.b[0] - ex, p.b[1] - ey, front, z), at(p.b[0] + ex, p.b[1] + ey, front, z), at(p.a[0] + ex, p.a[1] + ey, front, z)], col); }
        else if (p.t === 'box') face(to, [at(p.u - p.w / 2, p.y - p.h / 2, front, z), at(p.u + p.w / 2, p.y - p.h / 2, front, z), at(p.u + p.w / 2, p.y + p.h / 2, front, z), at(p.u - p.w / 2, p.y + p.h / 2, front, z)], to === 'glass' ? 1 : col);
        else if (p.t === 'ball' || p.t === 'disc') { const n = p.r > 0.05 ? 5 : 1, r = p.r; for (let i = 0; i < n; i++) { const q = (k) => { const a = (k / (n * 2)) * Math.PI; return [p.u + Math.cos(a) * r, a]; }; if (n === 1) { face(to, [[0, -r], [r, 0], [0, r], [-r, 0]].map(([x, y]) => at(p.u + x, p.y + y, front, z)), col); continue; } const A = q(i * 2), B = q(i * 2 + 2), y = (a) => Math.sin(a) * r; face(to, [at(A[0], p.y - y(A[1]), front, z), at(B[0], p.y - y(B[1]), front, z), at(B[0], p.y + y(B[1]), front, z), at(A[0], p.y + y(A[1]), front, z)], to === 'glass' ? 1 : col); } }
        else if (p.t === 'ring' && p.r > 0.045) for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, b = ((i + 1) / 10) * Math.PI * 2, q = (e, r) => at(p.u + Math.cos(e) * r, p.y + Math.sin(e) * r, front, z); face('trim', [q(a, p.r - p.w), q(b, p.r - p.w), q(b, p.r + p.w), q(a, p.r + p.w)], col); }
      }
    }
  }
  // a window of any shape, standing a little out of both sides of its wall, in a frame
  function shapedPane(sm, g, lo, hi, t, frame) {
    const form = openingKind(g.o.kind).form, L = wallLength(sm), mid = (g.s0 + g.s1) / 2, half = (g.s1 - g.s0) / 2, rim = 0.1, T = form ? formStops(form) : [-1, 1], O = form ? formOutline(form) : [[-1, 1], [1, 1], [1, 0], [-1, 0]], edges = (v) => (form ? formEdges(form, v) : [0, 1]);
    const at = (v, y, side, off, grow = 0) => { const s = mid + v * half, [p] = part(sm, Math.max(0, Math.min(L, s)), L), [a] = part(sm, Math.max(0, s - 0.05), L), [b] = part(sm, Math.min(L, s + 0.05), L), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, o = side * (t / 2 + off); return { p: [p[0] + dx * v * grow - dz * o, lo + (hi - lo) * y + (y * 2 - 1) * grow, p[1] + dz * v * grow + dx * o], n: [-dz * side, 0, dx * side] }; };
    const face = (to, q, col) => { const [a, b, c, d] = q.map((e) => e.p), u = [0, 1, 2].map((k) => c[k] - a[k]), v = [0, 1, 2].map((k) => d[k] - b[k]), n = q[0].n, out = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[0] * v[1] - u[1] * v[0]) * n[2]; if (out >= 0) quad(to, a, b, c, d, col); else quad(to, d, c, b, a, col); };
    for (const side of [-1, 1]) {
      for (let k = 1; k < T.length; k++) { const [b0, t0] = edges(T[k - 1]), [b1, t1] = edges(T[k]); face('trim', [at(T[k - 1], b0, side, 0.05, rim), at(T[k], b1, side, 0.05, rim), at(T[k], t1, side, 0.05, rim), at(T[k - 1], t0, side, 0.05, rim)], frame); face('glass', [at(T[k - 1], b0, side, 0.07), at(T[k], b1, side, 0.07), at(T[k], t1, side, 0.07), at(T[k - 1], t0, side, 0.07)], 1); }
      O.forEach((p, k) => { const q = O[(k + 1) % O.length], a = at(...p, side, 0.05, rim), b = at(...q, side, 0.05, rim), c = at(...q, side, -0.02, rim), d = at(...p, side, -0.02, rim); quad('trim', a.p, b.p, c.p, d.p, frame); quad('trim', d.p, c.p, b.p, a.p, frame); });
      const w = 0.03 / half, h = 0.03 / (hi - lo), [b, e] = edges(0); face('trim', [at(-w, b, side, 0.09), at(w, b, side, 0.09), at(w, e, side, 0.09), at(-w, e, side, 0.09)], frame);
      if (openingKind(g.o.kind).bars) { const k = openingKind(g.o.kind), hw = half * M, G = { u0: -hw, u1: hw, lo: 0, hi: hi - lo, bot: (u) => edges(u / hw)[0] * (hi - lo), top: (u) => edges(u / hw)[1] * (hi - lo) }; for (const { a, b, w: thick2 } of barsOf(k, G, true)) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * Math.max(0.018, thick2 / 2), ny = ((b[0] - a[0]) / l) * Math.max(0.018, thick2 / 2), q = (p, s) => at((p[0] + nx * s) / hw, (p[1] + ny * s) / (hi - lo), side, 0.09); face('trim', [q(a, -1), q(b, -1), q(b, 1), q(a, 1)], frame); } continue; }
      if (['round', 'quatrefoil', 'octagon', 'keyhole'].includes(form) || !form) { const y = form === 'keyhole' ? 0.66 : 0.5; face('trim', [at(-1, y - h, side, 0.09), at(1, y - h, side, 0.09), at(1, y + h, side, 0.09), at(-1, y + h, side, 0.09)], frame); }
    }
  }

  // What covers the rooms of a storey that are h high, wherever nothing stands on them.
  function crown(st, i, y, h) {
    const lines = []; let far = 0, turn = 0; // the building's own direction: that of its longest straight wall
    for (const { sm, w } of st.walls) { const l = wallLength(sm); if (!w.c && l > far) { far = l; turn = Math.atan2(sm[1][1] - sm[0][1], sm[1][0] - sm[0][0]); } }
    turn -= Math.round(turn / (Math.PI / 2)) * (Math.PI / 2); const c = Math.cos(turn), s = Math.sin(turn), to = (x, z) => [x * c + z * s, -x * s + z * c], back = (u, v) => [u * c - v * s, u * s + v * c];
    // its edges: where the roofed part ends, at the open air or against a higher storey
    for (const [k, { walls }] of storeys.slice(i).entries()) for (const { sm, rooms } of walls) {
      if (!k && !rooms.length) continue;
      for (let q = 1; q < sm.length; q++) { const [ax, ay] = sm[q - 1], [bx, by] = sm[q], l = Math.hypot(bx - ax, by - ay); if (l < 1e-4) continue; const n = Math.max(1, Math.round(l)), nx = (-(by - ay) / l) * 0.06, ny = ((bx - ax) / l) * 0.06;
        for (let e = 0; e < n; e++) { const p0 = [ax + ((bx - ax) * e) / n, ay + ((by - ay) * e) / n], p1 = [ax + ((bx - ax) * (e + 1)) / n, ay + ((by - ay) * (e + 1)) / n], mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2, a = roofed(i, mx + nx, my + ny, h), b = roofed(i, mx - nx, my - ny, h); if (a === b) continue; const o = a ? [mx - nx, my - ny] : [mx + nx, my + ny]; lines.push({ a: to(X(p0[0]), Z(p0[1])), b: to(X(p1[0]), Z(p1[1])), wall: over(i, ...o) || higher(i, ...o, h), raw: [[X(p0[0]), Z(p0[1])], [X(p1[0]), Z(p1[1])]] }); } }
    }
    if (!lines.length) return;
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity; for (const l of lines) for (const [u, v] of [l.a, l.b]) { u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const last = i === storeys.length - 1, round = !look.flat && (type === 'castle' || type === 'tower' || look.domed) ? st.rooms.filter((r) => { if (r.open || Math.abs(eaveOf(r) - h) > 0.01 || r.face.walls.size < 6 || over(i, ...r.face.label)) return false; let len = 0; r.face.poly.forEach((p, k, a) => { const q = a[(k + 1) % a.length]; len += Math.hypot(p[0] - q[0], p[1] - q[1]); }); return (4 * Math.PI * r.face.area) / (len * len) > 0.9; }).map((r) => ({ x: X((r.box[0] + r.box[2]) / 2), z: Z((r.box[1] + r.box[3]) / 2), r: ((r.box[2] - r.box[0] + r.box[3] - r.box[1]) / 4) * M })) : [];
    const steep = look.steep && last && !round.length, pitch = type === 'cave' ? 1.1 : steep ? 1.5 : look.pitch || 0, most = look.bevel ? look.bevel : steep ? HIGH * 3.4 : HIGH * (type === 'temple' ? 0.9 : 1.5) * (look.tall ? 1.6 : 1), out = type === 'cave' ? 1.8 : look.bevel ? 0.05 : pitch ? 0.45 : 0.02;
    const near = (u, v) => { let eave = Infinity, wall = Infinity; for (const l of lines) { const dx = l.b[0] - l.a[0], dy = l.b[1] - l.a[1], k = Math.max(0, Math.min(1, ((u - l.a[0]) * dx + (v - l.a[1]) * dy) / (dx * dx + dy * dy))), d = Math.hypot(u - l.a[0] - dx * k, v - l.a[1] - dy * k); if (l.wall) wall = Math.min(wall, d); else eave = Math.min(eave, d); } return [eave, wall]; };
    const inPlan = (u, v) => { const [x, z] = back(u, v); return roofed(i, x / M + cx, z / M + cy, h); };
    // { up: height above the walls, keep: ≥ 0 where there is roof }
    const at = (u, v) => { const [eave, wall] = near(u, v), inn = inPlan(u, v), d = Math.min(eave, wall); let up = eave === Infinity ? 0 : Math.min(most, (inn ? eave : -Math.min(eave, 0.6)) * pitch); if (type === 'cave') up = Math.min(5.5, (inn ? eave + out : out - eave) * pitch) * (0.7 + soft(u * 0.23 + 5, v * 0.23) * 0.7 + (fine ? (soft(u * 0.8, v * 0.8 + 7) - 0.5) * 0.26 + (soft(u * 2.1 + 3, v * 2.1) - 0.5) * 0.12 : 0)) - HIGH; return { up, keep: (inn ? d : -d) + (inn || eave <= wall ? out : 0.02) }; };
    const crest = { i, up: (x, z) => { const [u, v] = to(x, z), q = at(u, v); return q.keep >= 0 ? y + q.up : null; } }; tops.push(crest);

    const bendy = type === 'cave' || st.walls.some((q) => q.w.c), w = u1 - u0, d = v1 - v0, tones = (n) => 0.93 + hash(n, i + 3) * 0.12; let area = 0; for (const r of st.rooms) if (!r.open) area += r.face.area * M * M;
    const box = pitch && !look.bevel && type !== 'cave' && type !== 'temple' && !steep && lines.every((l) => !l.wall && [[l.a, l.b]].every(([p, q]) => (Math.abs(p[0] - u0) < 0.05 && Math.abs(q[0] - u0) < 0.05) || (Math.abs(p[0] - u1) < 0.05 && Math.abs(q[0] - u1) < 0.05) || (Math.abs(p[1] - v0) < 0.05 && Math.abs(q[1] - v0) < 0.05) || (Math.abs(p[1] - v1) < 0.05 && Math.abs(q[1] - v1) < 0.05)));
    const P = (u, h, v) => { const [x, z] = back(u, v); return [x, h, z]; };
    if (box) { // a plain oblong: two slopes and a gable at each end
      const long = w >= d, half = (long ? d : w) / 2, rise = Math.min(most * 1.2, half * pitch), slope = rise / half, a0 = (long ? u0 : v0) - 0.35, a1 = (long ? u1 : v1) + 0.35, m = long ? (v0 + v1) / 2 : (u0 + u1) / 2, Q = (a, h, b) => (long ? P(a, h, b) : P(b, h, a)), o = half + 0.5, e = y - 0.5 * slope, k = y + rise;
      for (const g of [-1, 1]) { const strips = 5; for (let q = 0; q < strips; q++) { const f = q / strips, n = (q + 1) / strips, lift = 0.035 * (strips - q); quad('roof', Q(a0, e + (k - e) * f + lift, m + g * o * (1 - f)), Q(a1, e + (k - e) * f + lift, m + g * o * (1 - f)), Q(a1, e + (k - e) * n + lift, m + g * o * (1 - n)), Q(a0, e + (k - e) * n + lift, m + g * o * (1 - n)), tones(q + g)); }
        quad('roof', Q(a0, e - 0.18, m + g * o), Q(a1, e - 0.18, m + g * o), Q(a1, e + 0.175, m + g * o), Q(a0, e + 0.175, m + g * o), 0.7);
        const end = g < 0 ? a0 + 0.35 : a1 - 0.35, rim = g < 0 ? a0 : a1; tri('walls', Q(end, y, m - half), Q(end, y, m + half), Q(end, k, m), 1); for (const h of [-1, 1]) quad('trim', Q(rim, e - 0.2, m + h * o), Q(rim, k - 0.2, m), Q(rim, k + 0.05, m), Q(rim, e + 0.18, m + h * o), BEAM); }
      crest.up = (x, z) => { const [u, v] = to(x, z), b = Math.abs((long ? v : u) - m); return b < half ? y + rise - b * slope : null; }; top = Math.max(top, k);
    } else {
      const g = type === 'vehicle' ? Math.max(0.28, Math.sqrt(w * d) / 60) : Math.max(M / 2, Math.max(w, d) / (fine && bendy ? 132 : 84)) * (fine && bendy && Math.max(w, d) < 26 ? 0.6 : 1), from = mass.roof.length / 3, n = Math.ceil((w + out * 2 + g) / g) + 1, r = Math.ceil((d + out * 2 + g) / g) + 1, su = u0 - Math.ceil(out / g + 0.01) * g, sv = v0 - Math.ceil(out / g + 0.01) * g, pts = []; let high = 0;
      for (let b = 0; b <= r; b++) for (let a = 0; a <= n; a++) { const u = su + a * g, v = sv + b * g, q = at(u, v); pts.push({ u, v, h: q.up, k: q.keep }); }
      const cutAt = (p, q) => { const t = p.k / (p.k - q.k); return { u: p.u + (q.u - p.u) * t, v: p.v + (q.v - p.v) * t, h: p.h + (q.h - p.h) * t, k: 0, rim: true }; };
      for (let b = 0; b < r; b++) for (let a = 0; a < n; a++) {
        const q = b * (n + 1) + a, A = pts[q], B = pts[q + 1], C = pts[q + n + 2], E = pts[q + n + 1]; if (A.k < 0 && B.k < 0 && C.k < 0 && E.k < 0) continue;
        const col = type === 'cave' ? 0.8 + hash(a, b) * 0.3 : 0.95 + hash(Math.floor(a / 2), b) * 0.08;
        for (const t of A.h + C.h >= B.h + E.h ? [[A, B, C], [A, C, E]] : [[A, B, E], [B, C, E]]) {
          const poly = []; t.forEach((p, k) => { const m = t[(k + 1) % 3]; if (p.k >= 0) poly.push(p); if ((p.k >= 0) !== (m.k >= 0)) poly.push(cutAt(p, m)); });
          const f = poly.map((p) => { high = Math.max(high, p.h); return P(p.u, y + p.h + 0.05, p.v); }); for (let k = 2; k < f.length; k++) { tri('roof', f[0], f[k], f[k - 1], col); if (fine && type === 'cave') [poly[0], poly[k], poly[k - 1]].forEach((p, e) => tint.roof.fill(0.74 + soft(p.u * 0.9 + 3, p.v * 0.9) * 0.28 + soft(p.u * 3.1, p.v * 3.1 + 9) * 0.16, tint.roof.length - 9 + e * 3, tint.roof.length - 6 + e * 3)); } // (bare rock, not laid in squares)
          if (type !== 'cave') poly.forEach((p, k) => { const m = poly[(k + 1) % poly.length]; if (p.rim && m.rim) quad('roof', [f[k][0], f[k][1] - 0.28, f[k][2]], [f[(k + 1) % f.length][0], f[(k + 1) % f.length][1] - 0.28, f[(k + 1) % f.length][2]], f[(k + 1) % f.length], f[k], 0.7); });
        }
      }
      if (bendy) bend('roof', from, type === 'cave' ? 0.9 : 0.3); top = Math.max(top, y + high);
    }
    if (!pitch) for (const l of lines) { // walls that carry on above a flat roof
      if (l.wall || round.some((q) => Math.abs(Math.hypot((l.raw[0][0] + l.raw[1][0]) / 2 - q.x, (l.raw[0][1] + l.raw[1][1]) / 2 - q.z) - q.r) < 0.5)) continue; const [p, q] = l.raw, m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], h = look.teeth ? 0.75 : look.rail ? 0.85 : 0.35;
      run('walls', [p, q], look.rail ? 0.14 : Math.max(0.35, thick * 0.7), y, y + h, 1); if (look.teeth) run('walls', [p, m], Math.max(0.35, thick * 0.7), y + h, y + h + 0.75, 1.03); top = Math.max(top, y + 1.5);
    }
    if (look.domed) for (const q of round) { shape('roof', new THREE.SphereGeometry(q.r + 0.3, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), q.x, y, q.z, 1); shape('trim', new THREE.SphereGeometry(0.22, 10, 8), q.x, y + q.r + 0.4, q.z, BEAM); top = Math.max(top, y + q.r + 0.7); }
    else for (const q of round) { const h = q.r * (look.tall ? 3.3 : 2) + 1.5, low = fine ? 0.2 : 0, g = new THREE.ConeGeometry(q.r + 0.55, h + low, 20).translate(0, (h - low) / 2 - 0.1, 0); /* (over the rim of what is under it) */ shape('roof', g, q.x, y, q.z, 1); top = Math.max(top, y + h); }
    if (look.sails && last) { // a windmill's sails, on its south side
      const x = back((u0 + u1) / 2, (v0 + v1) / 2)[0], front = Math.max(...lines.flatMap((l) => l.raw.map((p) => p[1]))), hub = y + 0.4, long = Math.min(hub - 1.2, Math.max(5, (u1 - u0) * 0.95)), z = front + 1.15; shape('trim', new THREE.CylinderGeometry(0.2, 0.26, 2.4, 10).rotateX(Math.PI / 2), x, hub, z - 0.7, as('wood', '#5a4632')); shape('trim', new THREE.SphereGeometry(0.42, 12, 8), x, hub, z + 0.35, as('wood', '#5a4632'));
      for (let k = 0; k < 4; k++) { const by = (g) => shape('trim', g, x, hub, z + 0.2, as('sail', k % 2 ? '#e9dfc8' : '#e3d8bf')), turnBy = (k / 4) * Math.PI * 2 + 0.4; by(new THREE.BoxGeometry(1.5, long * 0.76, 0.05).translate(0.86, long * 0.58, 0).rotateZ(turnBy)); shape('trim', new THREE.BoxGeometry(0.2, long, 0.16).translate(0, long / 2, 0.04).rotateZ(turnBy), x, hub, z + 0.2, as('wood', '#6b5138')); for (let q = 0; q < 6; q++) shape('trim', new THREE.BoxGeometry(1.6, 0.07, 0.1).translate(0.8, long * (0.2 + q * 0.152), 0.03).rotateZ(turnBy), x, hub, z + 0.2, as('wood', '#7a5f43')); }
      top = Math.max(top, hub + long); extent = Math.max(extent, long * 2); }
    if (look.dome && last && !(look.domed && round.length)) { const r = st.rooms.filter((q) => !q.open).sort((a, b) => b.face.area - a.face.area)[0]; if (r && Math.abs(eaveOf(r) - h) < 0.01) { const c = r.face.holes?.length ? [(r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2] : r.face.label, x = X(c[0]), z = Z(c[1]), [u, v] = to(x, z), R = Math.min(9, Math.min(...near(u, v)) * 0.62), b = y + at(u, v).up; if (R > 1) { shape('walls', new THREE.CylinderGeometry(R, R, R * 1.1, 20).translate(0, R * 0.1, 0), x, b, z, 1); shape('roof', new THREE.SphereGeometry(R * 1.06, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), x, b + R * 0.6, z, 1); shape('trim', new THREE.ConeGeometry(R * 0.08, R * 0.7, 8), x, b + R * 1.95, z, '#d6b25a'); top = Math.max(top, b + R * 2.3); } } }
  }

  // chimneys over the hearths, masts and sails, and the way into a cave
  if (type !== 'cave' && !isShip(type)) storeys.forEach((st, i) => st.items.forEach((it) => { if (!['fireplace', 'oven', 'forge'].includes(it.kind)) return; const x = X(it.x), z = Z(it.y), t = tops.find((q) => q.i >= i && q.up(x, z) !== null); if (!t || !st.rooms.some((r) => !r.open && within(r, it.x, it.y))) return; const y = t.up(x, z); block('roof', x, y - 1.4, z, 0.9, 2.7, 0.7, 0.62, ((it.rot || 0) * Math.PI) / 180); top = Math.max(top, y + 1.3); }));
  if (type === 'starship' && storeys.length) { // engines at the blunt end, fins, and feet to stand on
    const wide = width >= depth, edge = (list) => list.flatMap((s) => s.walls.filter((w) => w.outer).flatMap(({ sm }) => sm.map((p) => (wide ? [X(p[0]), Z(p[1])] : [Z(p[1]), X(p[0])])))), ring = edge(storeys), us = ring.map((p) => p[0]), a = Math.min(...us), b = Math.max(...us), len = b - a, spread = (u0, u1) => { const v = ring.filter((p) => p[0] >= u0 && p[0] <= u1).map((p) => p[1]); return v.length ? [Math.min(...v), Math.max(...v)] : [0, 0]; }, at = (u, v) => (wide ? [u, v] : [v, u]);
    const A = spread(a, a + len * 0.06), B = spread(b - len * 0.06, b), wa = A[1] - A[0], wb = B[1] - B[0], hull = tiers.base(levels[levels.length - 1]) + tiers.high(levels[levels.length - 1]), glow = mass.glass, round = Math.abs(wa - wb) < Math.max(width, depth) * 0.06 && wa < Math.min(width, depth) * 0.75;
    if (!round && glow) {
      const s = wa >= wb ? -1 : 1, end = s < 0 ? a : b, [v0, v1] = s < 0 ? A : B, w = v1 - v0, r = Math.min(hull * 0.3, w * 0.2, 2.4), n = w > r * 7 ? 3 : 2, turn = wide ? Math.PI / 2 : 0;
      for (let k = 0; k < n; k++) { const v = (v0 + v1) / 2 + (k - (n - 1) / 2) * Math.min(w / n, r * 2.5), y = hull * 0.5, put = (geo, to, u, col) => { const [x, z] = at(end + s * u, v); shape(to, geo.rotateX(Math.PI / 2), x, y, z, col, 1, turn); };
        put(new THREE.CylinderGeometry(r * 0.92, r * 0.92, r * 1.5, 22), 'trim', r * 0.6, BEAM); put(new THREE.CylinderGeometry(s < 0 === wide ? r * 1.12 : r * 0.9, s < 0 === wide ? r * 0.9 : r * 1.12, r * 0.8, 22, 1, true), 'trim', r * 1.6, '#3d464f'); put(new THREE.CylinderGeometry(r * 0.8, r * 0.8, 0.1, 22), 'glass', r * 1.42, 1); }
      const L = Math.min(len * 0.22, 14), H = Math.max(2.5, Math.min(hull * 0.8, 9)); for (const [side, v] of [[-1, spread(end - s * len * 0.2 - 1, end - s * len * 0.2 + 1)[0]], [1, spread(end - s * len * 0.2 - 1, end - s * len * 0.2 + 1)[1]]]) { // swept back
        const y = hull * 0.62, P = (u, out, up) => { const [x, z] = at(end - s * u, v + side * out); return [x, y + up, z]; }, root = [P(L * 0.4, -0.3, 0), P(L * 1.5, -0.3, 0)], tip = [P(-L * 0.25, H * 0.85, H * 0.5), P(L * 0.25, H * 0.85, H * 0.5)], down = (p) => [p[0], p[1] - 0.28, p[2]];
        for (const q of [[root[0], root[1], tip[1], tip[0]], [root[0], root[1], tip[1], tip[0]].map(down).reverse(), [root[1], down(root[1]), down(tip[1]), tip[1]], [tip[1], down(tip[1]), down(tip[0]), tip[0]], [tip[0], down(tip[0]), down(root[0]), root[0]]]) { quad('trim', ...q, BEAM); quad('trim', ...[...q].reverse(), BEAM); } }
    }
    const low = edge([storeys.reduce((p, q) => (q.level < p.level ? q : p))]), lu = low.map((p) => p[0]), la = Math.min(...lu), ll = Math.max(...lu) - la; /* the feet go under the lowest deck, which can be smaller */
    for (const t of round ? [0.3, 0.7] : [0.2, 0.62]) { const u = la + ll * t, vs = low.filter((p) => Math.abs(p[0] - u) <= ll * 0.12).map((p) => p[1]); if (!vs.length) continue; const v0 = Math.min(...vs), v1 = Math.max(...vs); for (const v of [v0 + 0.1, v1 - 0.1]) { const [x, z] = at(u, v); block('trim', x, -0.6, z, 1.1, 0.95, 1.1, '#3d464f'); } }
    if (round) for (let k = 0; k < 28; k++) { const g = (k / 28) * Math.PI * 2, st = storeys[Math.floor((storeys.length - 1) / 2)], y = tiers.base(st.level) + tiers.high(st.level) - 0.5; shape('glass', new THREE.IcosahedronGeometry(0.2, 0), Math.cos(g) * (width / 2 + 0.12), y, Math.sin(g) * (depth / 2 + 0.12), 1); }
  }
  if (veh && storeys.length) { // wheels, an engine or horses, a balloon…
    const before = mark(), cars = storeys[0].rooms.map((r) => ({ x0: X(r.box[0]), x1: X(r.box[2]), z0: Z(r.box[1]), z1: Z(r.box[3]), open: r.open })), far = dressVehicle({ ...veh, band: BEAM }, { shape, block, quad, tri, gored: fine ? (m) => { const from = [m, 'trim'].map((k) => [k, mass[k].length / 3]); return () => from.forEach(([k, n]) => bend(k, n, 0.9)); } : undefined }, { cars, lift, roofed: storeys[0].rooms.some((r) => !r.open), top: storeys.at(-1).rooms.some((r) => !r.open) ? top : tiers.base(levels.at(-1)) + 1 });
    top = Math.max(top, far.top); extent = Math.max(body, Math.max(-far.x0, far.x1, far.z) * 2); if (given) ends.push({ before, after: mark() });
  }
  if (type === 'ship' && storeys.length) {
    const roofDeck = tiers.base(levels[levels.length - 1]) + tiers.high(levels[levels.length - 1]), tall = storeys.some((s) => s.items.some((q) => q.kind === 'funnel')), own = storeys.flatMap((s, i) => s.items.filter((q) => q.kind === 'mast' && !over(i, q.x, q.y)).map((q) => { const top2 = s.rooms.find((r) => within(r, q.x, q.y)); return [X(q.x), Z(q.y), top2?.open ? tiers.base(s.level) + 0.3 : tiers.base(s.level) + tiers.high(s.level)]; })), wide = width >= depth, at = own.length || tall ? own : [-0.2, 0.18].map((k) => (wide ? [k * width, 0] : [0, k * depth])), h = Math.max(8, extent * 0.6);
    for (const [x, z, foot = roofDeck] of at) { const deck = foot; shape('roof', new THREE.CylinderGeometry(0.14, 0.24, h, 8).translate(0, h / 2, 0), x, deck - 0.3, z, 0.7); const s = Math.min(wide ? depth : width, h) * 0.62; for (const [a, b, k] of [[0.3, 0.62, 1], [0.66, 0.9, 0.78]]) { const n = fine ? 16 : 6, from = mass.glass.length / 3, pt = (q, y) => { const e = -s * k + (2 * s * k * q) / n, bulge = Math.cos(((q / n) - 0.5) * Math.PI) * s * 0.28; return wide ? [x + 0.2 + bulge, deck + h * y, z + e] : [x + e, deck + h * y, z - 0.2 - bulge]; }; for (let q = 0; q < n; q++) quad('glass', pt(q, a), pt(q + 1, a), pt(q + 1, b), pt(q, b), as('sail', 1)); bend('glass', from); } }
    if (at.length) top = Math.max(top, Math.max(...at.map((q) => q[2] ?? roofDeck)) + h);
  }
  let quay = null; if (type === 'dock' && storeys.length && !given) { quay = dressDock(storeys[0], { M, X, Z, part, run, block, shape, within }); if (!storeys.some((s) => s.rooms.some((r) => !r.open))) top = Math.max(1.5, tallest); }
  if (type === 'cave' && storeys.length) {
    const doors = storeys[0].walls.filter((w) => w.outer).flatMap(({ w, sm }) => (w.openings || []).map((o) => openingSpan(o, sm).mid)), ys = storeys[0].walls.filter((w) => w.outer).flatMap(({ sm }) => sm), low = ys.reduce((a, b) => (b[1] > a[1] ? b : a), ys[0] || [cx, cy]), m = doors[0] || low, x = X(m[0]), z = Z(m[1]), l = Math.hypot(x, z) || 1, nx = x / l, nz = z / l, turn = Math.atan2(-nx, nz);
    shape('trim', new THREE.CylinderGeometry(1.5, 1.5, 3, 14, 1, false).rotateX(Math.PI / 2).scale(1, 1.35, 1), x + nx * 0.9, 0.7, z + nz * 0.9, DARK, 1, turn); for (const [a, b, r] of [[-1.7, 0.4, 0.9], [1.7, 0.4, 1], [-1.2, 2.1, 0.75], [1.2, 2.1, 0.8], [0, 2.75, 0.85]]) shape('roof', new THREE.IcosahedronGeometry(r, 0), x + nx * 2.1 - nz * a, b, z + nz * 2.1 + nx * a, 0.85 + hash(a, b) * 0.2);
  }
  // a ship of the sea is boarded at its main deck, a little above the water; the decks below are under it
  const boarding = (type === 'ship' && storeys.find((s) => s.level >= 0)) || storeys[0], below = type === 'ship' ? levels.filter((l) => l < 0).length : 0, sink = type === 'dock' ? SEA_LEVEL : type === 'vehicle' ? -lift : type !== 'ship' ? 0 : below && levels.some((l) => l >= 0) ? tiers.base(boarding.level) - (below > 1 ? 2.2 : 1.1) : HIGH * 0.55;
  // for walking up to it: its outside walls [ax, az, bx, bz, half as thick], and its ways in
  const footing = () => {
    const walls = [], doors = [], st = boarding; if (!st) return { walls, doors }; const sheds = type === 'dock' && st.rooms.some((r) => !r.open), inn = (x, y) => st.rooms.find((r) => within(r, x, y) && !(sheds && r.open) && !isBerth(type, r.room)), cave = type === 'cave', made = grounded ? 'stone' : type === 'starship' ? 'metal' : null;
    const way = (w, sm, s, wide, id, kind) => { const L = wallLength(sm), [p] = part(sm, s, L), [a] = part(sm, Math.max(0, s - 0.05), L), [b] = part(sm, Math.min(L, s + 0.05), L), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], on = (k) => inn((p[0] + n[0] * k) / M + cx, (p[1] + n[1] * k) / M + cy), q = [0.3, 0.8], one = on(q[0]) || on(q[1]), two = on(-q[0]) || on(-q[1]), room = one || two; if (!room?.room.id || (one && two)) return; const k = one ? -1 : 1, deep = cave ? 2.4 : 0; doors.push({ id, kind, room: room.room.id, floor: room.floor, x: p[0] + n[0] * k * deep, z: p[1] + n[1] * k * deep, nx: n[0] * k, nz: n[1] * k, wide: cave ? 3 : wide * M, wall: thick / 2, ...(made && id ? { sill: room.open ? 0.25 : 0.32 } : {}) }); };
    for (const { w, sm, outer, rooms } of st.walls) { if (type === 'dock' ? w.style?.dash === 'none' || plainEdge(type, w, rooms.map((r) => r.room)) || (rooms.every((r) => r.open) && w.style?.dash !== 'fence') : !outer || w.style?.dash === 'none') continue; for (let i = 1; i < sm.length; i++) walls.push([X(sm[i - 1][0]), Z(sm[i - 1][1]), X(sm[i][0]), Z(sm[i][1]), thick / 2 + (cave ? 1.6 : 0)]); for (const o of w.openings || []) if (['door', 'double', 'arch', 'gate'].includes(openingBase(o.kind))) { const g = openingSpan(o, sm); way(w, sm, (g.s0 + g.s1) / 2, g.s1 - g.s0, o.id, openingBase(o.kind)); } }
    if (!doors.length) { const low = st.walls.filter((q) => q.outer).map((q) => ({ ...q, y: q.sm.reduce((n, v) => n + v[1], 0) / q.sm.length })).sort((a, b) => b.y - a.y); for (const q of low) { way(q.w, q.sm, wallLength(q.sm) / 2, 1.2, '', 'door'); if (doors.length) break; } } // no door drawn: in by the south side
    // (see doorSteps.js) steps: what those before its doors are made of · foot: its outside edges, and deep: how far they reach down · floors: what one stands on inside them
    const low = made === 'stone' ? { deep: sunk, foot: st.walls.filter((q) => q.outer && q.rooms.length).flatMap(({ w, sm, rooms }) => { const plain = rooms.every((r) => r.open) || ['fence', 'none'].includes(w.style?.dash); return sm.slice(1).map((q, i) => [X(sm[i][0]), Z(sm[i][1]), X(q[0]), Z(q[1]), plain ? KERB / 2 : thick / 2 + 0.07]); }), floors: st.rooms.map((r) => ({ poly: r.face.poly.map((q) => [X(q[0]), Z(q[1])]), y: 0.24 })) } : {};
    return { walls, doors, ...(made ? { steps: made, ...low } : {}), ...(quay || {}), ...(quay ? { things } : {}) };
  };
  // a gable has the paint of the wall below it
  const dyed = given ? [] : storeys.flatMap((st) => st.walls.filter(({ w }) => w.style?.coat?.hue)); if (dyed.length) { const base = new THREE.Color(plan.coat?.hue || plan.hue?.[0] || usualColours(type, veh).wall), done = mark(), lines = storeys.flatMap((st) => st.walls.filter(({ w }) => w.style?.dash !== 'none' && w.style?.dash !== 'fence').flatMap(({ w, sm }) => sm.slice(1).map((q, i) => { const a = [X(sm[i][0]), Z(sm[i][1])], b = [X(q[0]), Z(q[1])], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { a, d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l], l, y: tiers.base(st.level), hue: w.style?.coat?.hue }; }))), bases = [...new Set(lines.map((q) => q.y))].sort((a, b) => a - b);
    ends.forEach(({ before, after }) => { const p = mass.walls; for (let i = before.walls * 3; i < (after || done).walls * 3; i += 9) { const like = (a, b) => [0, 1, 2].every((k) => p[a + k] === p[b + k]), end = (after || done).walls * 3, first = i + 18 <= end && like(i, i + 9) && like(i + 6, i + 12), second = !first && i - 9 >= before.walls * 3 && like(i, i - 9) && like(i + 3, i - 3), two = first || second /* the halves of a panel stay together */, mid = (k) => (two ? (p[i + k] + p[i + (first ? 6 : 3) + k]) / 2 : (p[i + k] + p[i + 3 + k] + p[i + 6 + k]) / 3), x = mid(0), z = mid(2), ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2], nx = uy * vz - uz * vy, nz = ux * vy - uy * vx, nl = Math.hypot(nx, nz) || 1; const y = mid(1), on = bases.findLast((b) => b <= y + 0.02) ?? bases[0]; let best = null, far = 2.4; for (const q of lines) { const t = Math.max(0, Math.min(q.l, (x - q.a[0]) * q.d[0] + (z - q.a[1]) * q.d[1])), d = Math.hypot(x - q.a[0] - q.d[0] * t, z - q.a[1] - q.d[1] * t) + (Math.abs(nx * q.d[0] + nz * q.d[1]) / nl > 0.4 ? 0.6 : 0) + (q.y === on ? 0 : 0.5); if (d < far) { far = d; best = q; } } if (!best?.hue) continue; const c = rgb(best.hue); for (let k = 0; k < 9; k++) tint.walls[i + k] = c[k % 3] / Math.max(0.02, [base.r, base.g, base.b][k % 3]); } }); }
  const all = mark(); if (ends.length && !(given && veh)) ends[ends.length - 1].after = all;
  if (given) return { mass, tint, ends, middle: [cx, cy], colours: { ...usualColours(type, veh), ...(plan.hue ? { wall: plan.hue[0], roof: plan.hue[1] } : {}), ...(plan.coat?.hue ? { wall: plan.coat.hue } : {}) }, drawn };
  const geo = Object.fromEntries(Object.entries(mass).filter(([, v]) => v.length).map(([k, v]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tint[k], 3)); if (marks.of(k)) g.userData.parts = marks.of(k); g.computeVertexNormals(); if (fine) smooth(k, g, lies, bends); if (green[k]?.length) { const l = green[k], y = new Float32Array(v.length); for (let i = 0; i < l.length; i += 4) y.set([l[i + 1], l[i + 2], l[i + 3]], l[i] * 3); g.setAttribute('yearly', new THREE.BufferAttribute(y, 3)); } return [k, g]; }));
  return { geo, storeys: storeys.map((s, i) => ({ name: s.name, level: s.level, ...ends[i] })), width, depth, extent, height: top, sink, boats, colours: { ...usualColours(type, veh), ...(plan.hue ? { wall: plan.hue[0], roof: plan.hue[1] } : {}), ...(plan.coat?.hue ? { wall: plan.coat.hue } : {}) }, drawn, walk: fine ? null : footing(), near: fine || given || performance.now() - began > 260 ? null /* (it would hold the picture up) */ : () => planBuilding(canvasData, type, null, true) };
}
// the light on what is round: as it lies on the shapes themselves, and evenly over what bends
function smooth(k, g, lies, bends) {
  const n = g.attributes.normal; for (const [to, from, end, sharp] of bends) if (to === k) { const part = new THREE.BufferGeometry(); part.setAttribute('position', new THREE.BufferAttribute(g.attributes.position.array.slice(from * 3, end * 3), 3)); const now = creased(part, sharp).attributes.normal.array; for (let i = 0; i < now.length; i += 3) if (now[i] || now[i + 1] || now[i + 2]) n.array.set(now.subarray(i, i + 3), from * 3 + i); }
  for (const [to, first, a] of lies) if (to === k) n.array.set(a, first * 3);
}

// Only what covers the building: { parts: { roof, walls, trim, glass: { pos, col } }, middle: [x, y] on the plan, colours }.
// Metres about the middle, up from the floor of the lowest storey.
export function planRoofs(plan, type, bare) {
  const b = planBuilding(null, type, { plan, bare }); if (!b.drawn) return null; const parts = {};
  for (const k of ['roof', 'walls', 'trim', 'glass']) { const pos = [], col = []; for (const { before, after } of b.ends) for (let i = before[k] * 3; i < after[k] * 3; i++) { pos.push(b.mass[k][i]); col.push(b.tint[k][i]); } if (pos.length) parts[k] = { pos, col }; }
  return { parts, middle: b.middle, colours: b.colours };
}