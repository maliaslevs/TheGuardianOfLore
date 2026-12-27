import * as THREE from 'three';
import { base44 } from '@/api/base44Client';
import { KINDS } from '@/components/room/roomKinds';
import { emptyPlan, isShip, openingKind, refreshFloor, serializePlan, tAtS, wallLength, wallSamples } from '@/lib/floorplan';
import { DEFAULT_WALL_STYLE, addCave, addRound, addWall } from '@/lib/floorplanGeom';
import { addDeck } from '@/lib/shipPlans';
import { addDayNight } from './dayNight';
import { about, isOwn, putOf } from './decor';
import { lentPiece } from './decor/lent';
import { themeOf } from './design';
import { WORLD_DESIGNS } from './worlds/designs';
import { KEPT_COLOURS, THICK, lookOf, metresOf, planDefaults } from './planLook';
import { measureRoom } from './planRoom';
import { toItems } from './planSync';
import { raiseRoom } from './raise';

// A control room as a floorplan: walls, windows, a door and every piece of its
// furniture where it stands now. From then on it is a building like any other:
// it can be drawn on, given more rooms and floors, and stood on a map.

const id = () => Math.random().toString(36).slice(2, 9), r3 = (n) => Math.round(n * 1000) / 1000;
const mix = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
const GLASS = { dash: 'glass' };
const boxOf = (hw, hd) => [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
const pair = (wall, off, kind, more) => [-off, off].map((u) => [wall, u, kind, more]);

// What each kind of room is as a building. All in metres about its middle, −z north.
//   type: the kind of building · round | cave: its radius, or pts: its corners (walls numbered from the first corner on, clockwise, for a box: 0 north, 1 east, 2 south, 3 west)
//   a round one's walls: 0 east, 1 south-east, 2 south … 6 north, 7 north-east
//   glass: which walls are greenhouse glass · ways: [wall, metres from its middle, kind, { width, lo, hi }]
//   look: what is different from that building's usual look · floor: [material, colour]
const worn = (d) => Object.fromEntries(['wood', 'metal', 'fabric', ...KEPT_COLOURS.map(([k]) => k)].filter((k) => d[k]).map((k) => [k, d[k]])); // the colours its furniture goes on wearing
const FORMS = {
  ship: (l, d) => ({
    type: 'starship', high: 3.6, pts: [[-1.7, -8.5], [1.7, -8.5], [3.5, -4.4], [3.5, 6.1], [2.3, 7.4], [-2.3, 7.4], [-3.5, 6.1], [-3.5, -4.4]], glass: [0, 1, 7], floor: ['plate', mix(d.hull, d.trim, 0.45)],
    ways: [[4, 0, 'door_hatch'], ...pair(2, 2.6, 'window_octagon', { width: 1.2 }), ...pair(6, 2.6, 'window_octagon', { width: 1.2 })],
    look: { finish: 'plating', ceil: 'plating', shape: 'vault', sill: 0.35, walls: d.hull, roof: mix(d.hull, '#ffffff', 0.25), trim: d.trim, wood: mix(d.hull, d.trim, 0.72), metal: mix(d.hull, '#7d8894', 0.45), fabric: d.seats, iron: d.trim, screens: d.screens, hull: d.hull },
  }),
  office: (l, d, r) => {
    const lux = l === 'penthouse', hw = r.hw, hd = r.hd; return {
      type: lux ? 'other' : 'manor', high: 3.5, pts: boxOf(hw, hd), glass: lux ? [0] : [], floor: [lux ? 'marble' : 'wood', d.floor],
      ways: [[2, hw * 0.55, lux ? 'double_glass' : 'door_georgian'], ...(lux ? [] : [[0, 0, 'window_fanlight', { width: Math.min(3.2, hw * 0.8), lo: 0.5, hi: 3 }]])],
      look: { finish: lux ? 'plaster' : 'panel', ceil: lux ? 'plaster' : 'coffers', sill: 0, walls: d.walls, roof: mix(d.walls, '#ffffff', 0.4), trim: lux ? d.metal : d.wood, wood: d.wood, metal: d.metal, fabric: d.fabric, seats: d.seats, iron: d.metal },
    };
  },
  tower: (l, d, r) => {
    const stars = l === 'stars'; return {
      type: 'tower', high: stars ? 5.4 : 5.7, round: r.hw, floor: ['stone', d.floor],
      ways: [[2, 0, 'door_bound'], ...[5, 6, 7].map((w) => [w, 0, 'window_lancet', { width: 0.95, lo: 1, hi: 3.3 }]), ...[0, 1, 3, 4].map((w) => [w, 0, 'window_arched', { width: 0.9, lo: 3.3, hi: 4.9 }])],
      look: { finish: 'stone', ceil: 'starred', shape: 'dome', walls: d.walls, roof: d.dome, trim: d.columns, wood: d.wood, metal: d.metal, fabric: d.fabric, seats: d.seats, columns: d.columns },
    };
  },
  ancient: (l, d, r) => {
    const cave = l === 'cave', stone = l === 'stone'; return {
      type: cave ? 'cave' : 'house', high: cave ? 3.9 : 2.4, ...(cave ? { cave: r.hw } : { round: r.hw }), floor: [cave ? 'rock' : 'dirt', d.floor],
      ways: cave ? [[2, 0, 'arch_cave', { width: 2, hi: 2.3 }]] : [[2, 0, 'arch_earth', { width: 1.5, hi: 2.1 }], [6, 0, 'window', { width: 0.9, lo: 0.95, hi: 1.75 }]],
      look: cave ? { walls: d.walls, roof: d.walls, wood: d.wood, fabric: d.weave } : { finish: stone ? 'stone' : 'adobe', ceil: 'planks', shape: 'dome', arc: stone ? 1.9 : 2.7, walls: d.walls, roof: d.roof, trim: d.wood, wood: d.wood, metal: '#8a6a3e', fabric: d.weave, clay: d.clay, weave: d.weave, hides: d.hides },
    };
  },
  sea: (l, d, r) => {
    const fine = l === 'saloon', hw = r.hw, hd = r.hd; return {
      type: 'ship', high: fine ? 3.3 : 2.95, pts: fine ? boxOf(hw, hd) : [[-hw * 0.8, -hd - 0.3], [hw * 0.8, -hd - 0.3], [hw, -hd * 0.72], [hw, hd], [-hw, hd], [-hw, -hd * 0.72]], floor: ['wood', d.floor],
      ways: fine ? [[2, 0, 'door_leaded'], ...[1, 3].flatMap((w) => [-1.35, 0, 1.35].map((u) => [w, u * (hd / 2.6), 'window_round', { width: 0.8, lo: 1.35, hi: 2.15 }])), ...pair(0, hw * 0.5, 'window_round', { width: 0.8, lo: 1.35, hi: 2.15 })]
        : [[3, 0, 'door_carved'], ...[-1, 0, 1].map((u) => [0, u * hw * 0.48, 'window_leaded', { width: hw * 0.4, lo: 0.85, hi: 2.5 }])],
      look: { finish: 'planks', ceil: 'planks', walls: d.walls, roof: d.roof || mix(d.walls, '#ffffff', 0.12), trim: d.wood, wood: d.wood, metal: d.metal, fabric: d.fabric, seats: d.seats },
    };
  },
  genie: (l, d, r) => {
    const tent = l === 'tent', lamp = l === 'lamp'; return {
      type: 'other', high: tent ? 2.9 : lamp ? 3.4 : 3.6, round: r.hw + 0.1, floor: [lamp ? 'tile' : tent ? 'carpet' : 'zellige', d.rug || d.floor],
      ways: [[2, 0, 'arch_horseshoe', { width: 1.5, hi: 2.4 }], ...(tent ? [[6, 0, 'arch_ogee', { width: 1.6, hi: 2.5 }]] : [5, 6, 7].map((w) => [w, 0, lamp ? 'window_star' : 'window_mashrabiya', { width: 1, lo: 0.95, hi: 2.35 }]))],
      look: { finish: tent ? 'drapes' : lamp ? 'plaster' : 'starred', ceil: tent ? 'tent' : 'plaster', shape: 'dome', walls: tent ? d.cloth || d.fabric : lamp ? d.metal : d.walls || d.cloth, roof: tent ? d.fabric : lamp ? mix(d.metal, '#3a2410', 0.35) : d.fabric, trim: d.wood, wood: d.wood, metal: d.metal, fabric: d.fabric, seats: d.seats, rug: d.rug, cloth: d.cloth },
    };
  },
  garden: (l, d, r) => {
    const study = l === 'study'; return {
      type: 'other', high: study ? 3.3 : 2.7, pts: boxOf(r.hw, r.hd), glass: study ? [0] : [0, 1, 3], floor: [study ? 'wood' : 'tile', d.floor], ways: [[2, 0, study ? 'door_nouveau' : 'double_glass'], ...(study ? pair(1, r.hd * 0.5, 'window_arched', { width: 1.1, lo: 1.1, hi: 2.7 }) : [])],
      look: { finish: study ? 'panel' : 'brick', ceil: 'glass', shape: study ? 'dome' : 'crystal', walls: d.walls, trim: d.frame, iron: d.frame, tint: d.glass, wood: d.wood, metal: d.metal, fabric: d.fabric, leaf: d.leaf, bloom: d.bloom },
    };
  },
  eden: (l, d, r) => {
    const round = l !== 'terrace', own = { seats: d.seats, shell: d.shell, leaf: d.leaf, bloom: d.bloom, water: d.water, panel: d.panel }; return round ? {
      type: 'other', high: 3.8, round: r.hw + 0.15, floor: ['marble', d.floor], ways: [[2, 0, 'door_nouveau'], ...[5, 7].map((w) => [w, 0, 'window_round', { width: 1.9, lo: 0.95, hi: 2.85 }]), ...[0, 4].map((w) => [w, 0, 'window_round', { width: 1.5, lo: 1.45, hi: 2.95 }]), [6, 0, 'window_round', { width: 1.1, lo: 2.35, hi: 3.45 }]],
      look: { finish: 'stone', ceil: 'glass', shape: 'dome', walls: d.walls, roof: d.panel, trim: d.metal, iron: d.metal, wood: d.wood, metal: d.metal, fabric: d.fabric, ...own },
    } : {
      type: 'other', high: 3.4, pts: boxOf(r.hw, r.hd), floor: ['marble', d.floor], ways: [[2, 0, 'door_nouveau'], [0, 0, 'arch_moon', { width: 2.7, hi: 2.7 }], ...[1].flatMap((w) => pair(w, r.hd * 0.55, 'window_nouveau', { width: 1.3, lo: 0.8, hi: 2.7 }))],
      look: { finish: 'brick', ceil: 'sky', walls: d.walls, roof: d.panel, trim: d.metal, iron: d.metal, wood: d.wood, metal: d.metal, fabric: d.fabric, ...own },
    };
  },
  reef: (l, d, r) => ({
    type: 'other', high: 2.9, round: r.hw, glass: [0, 4, 5, 6, 7], floor: ['stone', d.floor], ways: [[2, 0, 'door_hatch']],
    look: { finish: 'stone', ceil: 'glass', shape: 'dome', walls: d.walls, trim: d.metal, iron: d.metal, tint: d.water, ...worn(d) },
  }),
  treehouse: (l, d, r) => ({
    type: 'house', high: 2.8, round: r.hw, floor: ['wood', d.floor], ways: [[2, 0, 'door_plank'], ...[0, 4, 5, 6, 7].map((w) => [w, 0, 'window_arched', { width: 1.5, lo: 0.85, hi: 2.35 }])],
    look: { finish: 'planks', ceil: 'planks', shape: 'dome', walls: d.walls, roof: d.panel, trim: d.columns, ...worn(d) },
  }),
  clockwork: (l, d, r) => ({
    type: 'other', high: 3.9, pts: boxOf(r.hw, r.hd), floor: ['wood', d.floor], ways: [[2, 0, 'door_iron'], ...[1, 3].flatMap((w) => pair(w, r.hd * 0.45, 'window_arched', { width: 1.2, lo: 1, hi: 2.9 }))],
    look: { finish: 'brick', ceil: 'beams', walls: d.walls, roof: mix(d.walls, d.panel, 0.5), trim: d.panel, ...worn(d) },
  }),
  ice: (l, d, r) => ({
    type: 'other', high: 3.3, round: r.hw, floor: ['marble', d.floor], ways: [[2, 0, 'arch_ogee', { width: 1.4, hi: 2.5 }], ...[0, 4, 5, 6, 7].map((w) => [w, 0, 'window_ogee', { width: 1.3, lo: 0.6, hi: 2.8 }])],
    look: { finish: 'fitted', ceil: 'glass', shape: 'dome', walls: d.walls, roof: d.panel, trim: d.columns, iron: d.columns, tint: d.water, ...worn(d) },
  }),
  alchemy: (l, d, r) => ({
    type: 'other', high: 2.7, pts: boxOf(r.hw, r.hd), floor: ['stone', d.floor], ways: [[2, 0, 'door_bound', { hi: 2.2 }], ...pair(0, r.hw * 0.5, 'window_leaded', { width: 1, lo: 1.35, hi: 2.3 })],
    look: { finish: 'stone', ceil: 'stone', shape: 'vault', walls: d.walls, roof: d.walls, trim: d.panel, ...worn(d) },
  }),
  temple: (l, d, r) => ({
    type: 'temple', high: 4, round: r.hw, floor: ['marble', d.floor], ways: [[2, 0, 'double_grand', { width: 1.6, hi: 2.6 }], ...[0, 4, 5, 6, 7].map((w) => [w, 0, 'window_arched', { width: 2.6, lo: 0.75, hi: 3.3 }])],
    look: { finish: 'stone', ceil: 'coffers', shape: 'dome', walls: d.walls, roof: d.fabric, trim: d.columns, ...worn(d) },
  }),
  desert: (l, d, r) => ({
    type: 'other', high: 3.7, pts: boxOf(r.hw, r.hd), floor: ['zellige', d.tile], ways: [[2, 0, 'door_haveli', { width: 1.6, hi: 2.6 }], [0, 0, 'arch_cusped', { width: 2.2, hi: 2.9 }], ...pair(0, r.hw * 0.66, 'window_jali', { width: 1.1, lo: 0.85, hi: 2.5 }), ...[1, 3].flatMap((w) => pair(w, r.hd * 0.5, 'window_mashrabiya', { width: 1.2, lo: 0.85, hi: 2.4 }))],
    look: { finish: 'adobe', ceil: 'sky', walls: d.walls, roof: d.walls, trim: d.columns, ...worn(d) },
  }),
  cathedral: (l, d, r) => ({
    type: 'temple', high: 6, pts: boxOf(r.hw, r.hd), floor: ['stone', d.floor], ways: [[2, 0, 'double_cathedral', { width: 1.9, hi: 3 }], [0, 0, 'window_rose', { width: 3.2, lo: 2, hi: 5.2 }], ...[1, 3].flatMap((w) => [-0.6, 0, 0.6].map((u) => [w, u * r.hd, 'window_gothic', { width: 1.2, lo: 1.5, hi: 4.8 }]))],
    look: { finish: 'stone', ceil: 'stone', shape: 'vault', walls: d.walls, roof: d.panel, trim: d.columns, ...worn(d) },
  }),
  mushroom: (l, d, r) => ({
    type: 'house', high: 3, round: r.hw, floor: ['grass', d.floor], ways: [[2, 0, 'door_circle', { width: 1.6, hi: 1.9 }], ...[5, 6, 7].map((w) => [w, 0, 'window_round', { width: 1.5, lo: 0.78, hi: 2.28 }])],
    look: { finish: 'logs', ceil: 'planks', shape: 'dome', walls: d.walls, roof: d.panel, trim: d.walls, ...worn(d) },
  }),
  hoard: (l, d, r) => ({
    type: 'cave', high: 4.6, cave: r.hw, floor: ['rock', d.floor], ways: [[2, 0, 'arch_cave', { width: 1.8, hi: 2.3 }], [7, 0, 'arch_cave', { width: 2.2, hi: 2.6 }]], look: { walls: d.walls, roof: d.walls, ...worn(d) },
  }),
  train: (l, d, r) => ({
    type: 'other', high: 2.75, pts: boxOf(r.hw, r.hd), floor: ['wood', d.floor], ways: [[2, 0, 'door_glass', { width: 1.05, hi: 2.1 }], [0, 0, 'window_wide', { width: 1.3, lo: 1, hi: 2.1 }], ...[1, 3].flatMap((w) => [-0.66, -0.22, 0.22, 0.66].map((u) => [w, u * r.hd, 'window_wide', { width: 1.4, lo: 0.98, hi: 2.12 }]))],
    look: { finish: 'panel', ceil: 'planks', shape: 'vault', arc: 0.5, walls: d.walls, roof: d.panel, trim: d.wood, ...worn(d) },
  }),
  hive: (l, d, r) => ({
    type: 'other', high: 3, round: r.hw, glass: [0, 4, 5, 6, 7], floor: ['tile', d.floor], ways: [[2, 0, 'door_nouveau', { width: 1.4, hi: 2.4 }]],
    look: { finish: 'plaster', ceil: 'glass', shape: 'dome', stain: true, walls: mix(d.panel, d.walls, 0.35), roof: d.panel, trim: d.metal, iron: d.metal, tint: d.glass, ...worn(d) },
  }),
};
// how far its walls are from its middle, from the room itself
const reachOf = (theme, look, b) => ({ hw: b.x + ({ office: 0.75, sea: 0.6, garden: 0.5, eden: 0.5 }[theme] || (WORLD_DESIGNS[theme] ? 0.5 : 0)), hd: Math.max(-b.z0, theme === 'tower' ? 0 : b.z1) + ({ office: 0.6, sea: 0.5, garden: 0.5, eden: 0.5 }[theme] || (WORLD_DESIGNS[theme] ? 0.5 : 0)) });

// all of its settings as a room of a building of that type
const fullLook = (design, F, type, tall = 0) => {
  const theme = themeOf(design), full = { ...planDefaults(type), ...Object.fromEntries(Object.entries(F.look).filter(([, v]) => v)), high: r3(F.high + tall) };
  for (const k of ['lights', 'accent', 'paper', 'ink', 'screens', 'bright', 'lamps_off', 'time', 'time_was', 'time_fixed', 'out', 'sway', 'daylight', 'weather', 'weather_much', 'hear', 'grain', 'grime', 'glass_tint', 'glass_shine', 'fine', 'prints', 'dust', 'edges', 'gloss', 'font_title', 'font_text', 'font_size', 'sky1', 'sky2']) if (design[k] !== undefined && design[k] !== '') full[k] = design[k];
  if (theme === 'ship' && !design.out) full.out = 'space'; if (!design.out && WORLD_DESIGNS[theme]?.out) full.out = WORLD_DESIGNS[theme].out; return full;
};
// …for rooms added to it: { look, floor, floor_color }
export function dressOf(design, bounds, type) { const F = formOf(design, bounds); return { look: lookOf(type, fullLook(design, F, type)), floor: F.floor[0], ...(F.floor[1] ? { floor_color: F.floor[1] } : {}) }; }

// The outline of a control room as it stands (bounds: how far one can walk in it), what it is made of and where its windows are
const lookIn = (design) => { const theme = themeOf(design), K = KINDS[theme]; return [theme, K.looks.some(([l]) => l === design.look) ? design.look : K.looks[0][0]]; };
export const formOf = (design, bounds) => { const [theme, look] = lookIn(design); return FORMS[theme](look, design, reachOf(theme, look, bounds)); };
export const kitOf = (design) => lookIn(design).join('/'); // 'theme/look': see roomSets

// How wide and deep the room is made, and how much higher (the same as in ControlRoom)
export function sizeOfRoom(design, size = {}) {
  const [w, h] = [size.width, size.depth].map((n) => Math.round((n || 8.4) * 2) / 2), free = themeOf(design) !== 'ship' && !!(design.wide || design.deep);
  return { width: (free && design.wide) || w, depth: (free && design.deep) || h, free, tall: Math.max(0, Number(design.tall) || 0) };
}

// → { plan (as it is stored), building_type, floor_id, room_id, door: the one you come in by }
//   design: the control room's settings · size: { width, depth } it is made in · metric: squares of 1.5 m rather than 5 ft
//   decks: how many the ship has, for control rooms that are ships: more are added below this one, with the same hull
//   bare: only its walls, windows and door
export function controlPlan({ design, size, metric = false, name = 'Control room', decks = 1, bare = false }) {
  const theme = themeOf(design), K = KINDS[theme], look = K.looks.some(([l]) => l === design.look) ? design.look : K.looks[0][0], { width, depth, free, tall } = sizeOfRoom(design, size);
  const room = addDayNight(K.make({ look, width, depth, free, tall, landed: true }), theme); if (tall && K.cut) raiseRoom(room, tall, K.cut[look] || K.cut.any); room.group.updateMatrixWorld(true);
  try {
    const own = [...((!bare && room.furniture?.all.values()) || [])].filter((f) => f.ready).map((f) => room.furniture.usual(f)), r = reachOf(theme, look, room.bounds), F = FORMS[theme](look, design, r);
    const plan = emptyPlan(F.type, metric), floor = plan.floors[0], M = metresOf(plan), cx = plan.cols / 2, cy = plan.rows / 2, half = (THICK[F.type] || 0.35) / 2; plan.style = 'parchment'; plan.kit = `${theme}/${look}`;
    const at = ([x, z]) => [cx + x / M, cy + z / M];
    // ── walls ──
    if (F.round) addRound(floor, cx, cy, (F.round + half) / M, (F.round + half) / M, DEFAULT_WALL_STYLE), floor.walls.forEach((w, i) => { if (F.glass?.includes(i)) w.style = { ...w.style, ...GLASS }; });
    else if (F.cave) { const q = (F.cave * 1.12 + half) / M; addCave(floor, cx - q, cy - q, cx + q, cy + q, { ...DEFAULT_WALL_STYLE, dash: 'rough' }); }
    else { const big = F.pts.map(([x, z]) => [x + Math.sign(x) * half, z + Math.sign(z) * half]); big.forEach((p, i) => addWall(floor, at(p), at(big[(i + 1) % big.length]), { style: { ...DEFAULT_WALL_STYLE, ...(F.glass?.includes(i) ? GLASS : {}) } })); }
    // ── doors and windows: the door you come in by is the first ──
    let door = '';
    const walls = [...floor.walls], nodes = new Map(floor.nodes.map((n) => [n.id, n])), middle = (w) => { const a = nodes.get(w.a), b = nodes.get(w.b); return Math.atan2((a.y + b.y) / 2 - cy, (a.x + b.x) / 2 - cx); };
    for (const [n, off, kind, more = {}] of F.ways) {
      const wall = F.cave ? walls.reduce((a, b) => (Math.abs(middle(a) - (n * Math.PI) / 4) <= Math.abs(middle(b) - (n * Math.PI) / 4) ? a : b)) : walls[n], sm = wallSamples(wall, nodes), L = wallLength(sm), { width: wide = openingKind(kind).width, ...rest } = more, w = Math.min(wide / M, L * 0.9);
      const s = Math.max(w / 2 + 0.05, Math.min(L - w / 2 - 0.05, L / 2 + off / M)), grow = rest.lo > 2 ? tall : 0, way = id(); door ||= way; (wall.openings ||= []).push({ id: way, t: tAtS(sm, s), width: r3(w), kind, flip: 0, ...Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, r3(v + grow)])) });
    }
    refreshFloor(floor, F.floor[0]); const mine = floor._faces.rooms.filter((f) => f.roomId).sort((a, b) => b.area - a.area)[0], place = floor.rooms.find((q) => q.id === mine?.roomId); if (!place) throw new Error('The control room’s walls did not close');
    // ── what it looks like ──
    const full = fullLook(design, F, F.type, tall);
    place.name = name; place.floor = F.floor[0]; if (F.floor[1]) place.floor_color = F.floor[1]; place.look = lookOf(F.type, full);
    // ── furniture ──
    const S = measureRoom(plan, floor, place.id, F.type), from = `${theme}/${look}`, kept = ((!bare && design.decor?.[look]?.items) || []).filter(Boolean), changed = new Map(kept.filter(isOwn).map((x) => [x.i, x])), names = new Map(), skin = {};
    const [mx, mz] = S.at(cx, cy), here = (x, z) => S.area.inside(x, z), list = [];
    const settle = (it) => { // where it goes in the new room: the same place, or as near as the walls let it be
      let [x, y, z] = [it.p[0] + mx, it.p[1], it.p[2] + mz]; const put = putOf(it), [, h] = it.k === 'room' ? lentPiece(it.from, it.q).size : [0, 0.6], s = it.s || 1;
      if (put === 'wall') { const n = S.area.near(x, z); if (n) { x = n.x + n.n[0] * 0.004; z = n.z + n.n[1] * 0.004; it.r = Math.atan2(n.n[0], n.n[1]); } y = Math.max((h * s) / 2, Math.min(y, S.H - (h * s) / 2 - 0.08)); } else {
        for (let i = 0; i < 200 && !here(x, z); i++) { x += (mx - x) * 0.03; z += (mz - z) * 0.03; } if (put === 'hang') y = Math.min(y, (S.top ? S.top(x, z) : S.H) - 0.01);
      }
      return { ...it, p: [r3(x), r3(y), r3(z)] };
    };
    for (const u of own) {
      const q = u.i.slice(4), c = { ...u, ...changed.get(u.i) }; if (c.off || !lentPiece(from, q)) continue; const i = id(); names.set(u.i, i);
      list.push(settle({ i, k: 'room', from, q, p: c.p, r: c.r || 0, ...Object.fromEntries(['s', 'sy', 'h', 'o'].filter((k) => c[k] !== undefined && c[k] !== 1).map((k) => [k, c[k]])), ...(c.ul !== undefined ? { ul: c.ul } : {}) }));
    }
    for (const it of kept) if (!isOwn(it) && Array.isArray(it.p) && (it.k !== 'room' || lentPiece(it.from, it.q))) { const i = id(); names.set(it.i, i); list.push(settle({ ...it, i })); }
    const sized = new Map(list.map((o) => [o.i, o.k === 'room' ? lentPiece(o.from, o.q).size : o.k === 'picture' ? ((ar) => (ar >= 1 ? [0.8, 0.8 / ar, 0.05] : [0.8 * ar, 0.8, 0.05]))(o.ar || 1) : o.k === 'plan' ? [o.w, 1, o.d] : about(o).size || [0.5, 0.5, 0.5]]));
    const big = (i) => { const o = list.find((x) => x.i === i), k = o.s || 1; return sized.get(i).map((n) => n * k); };
    floor.items = toItems(S, list, [], new Map(), big);
    // paint on its furniture goes along; that on the old walls stays behind
    for (const [k, v] of Object.entries(design.skin?.[look] || {})) { const [pid, ...part] = k.split('/'), i = names.get(pid); if (i) skin[`${i}/${part.join('/')}`] = v; } if (Object.keys(skin).length) place.look.skin = { plan: skin };
    if (isShip(F.type)) for (let n = Math.min(MOST_DECKS, decks) - 1; n > 0; n--) addDeck(plan, F.type, -1, { door: n === 1 && F.type === 'starship' });
    return { plan: serializePlan(plan), building_type: F.type, floor_id: floor.id, room_id: place.id, door };
  } finally { room.dispose(); }
}

// One of the ready-made styles, as it comes: 'theme/look'
export function designOf(from) {
  const [theme, look] = from.split('/'), K = KINDS[theme], P = K.presets.find((p) => (p.d.look || K.defaults.look) === look); return { ...K.defaults, ...P?.d, theme, look };
}
export const STYLES = Object.entries(KINDS).map(([theme, K]) => ({ theme, icon: K.icon, looks: K.looks.map(([l, label]) => ({ from: `${theme}/${l}`, label })) }));

// The fields of a new map that is this control room as a building
export const MOST_DECKS = 8;
export const controlFields = (room) => ({ building_type: room.building_type, canvas_data: room.plan });
// Makes the floorplan and, when it is the planet's own (mine), moves the control room into it
// → { map, ref: { map_id, floor_id, room_id, door, plan: 1 } }
export async function buildControlRoom({ world, name, design, size, metric, mine = true, decks = 1 }) {
  const made = controlPlan({ design, size, metric, decks }), map = await base44.entities.WorldMap.create({ world_id: world.id, name, scale_type: 'interior', map_kind: 'floorplan', width: 800, height: 600, on_globe: false, ...controlFields(made) });
  const ref = { map_id: map.id, floor_id: made.floor_id, room_id: made.room_id, door: made.door, plan: 1 }; if (mine) await setOffice(world.id, ref).catch(async (err) => { await base44.entities.WorldMap.delete(map.id).catch((e) => console.error(e)); throw err; }); return { map, ref }; // (nothing half made is left behind)
}
export async function setOffice(worldId, ref) {
  const office_room = ref ? JSON.stringify(ref) : '', back = await base44.entities.World.update(worldId, { office_room }); if (back && 'id' in back && (back.office_room || '') !== office_room) throw new Error('office_room not kept (Publish needed?)'); return office_room;
}
