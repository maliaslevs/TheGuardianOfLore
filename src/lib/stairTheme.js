import { material, roomSurface } from '@/lib/floorplan';
import { roomFaceAt } from '@/lib/floorplanGeom';
import { linkDirs, isLink } from '@/lib/floorplanItems';
import { planDefaults, planDesign } from '@/lib/room/planLook';
import { isCaveRoom } from '@/lib/room/cave';
import { footOf } from '@/lib/stairs';

// Stairs are made like the room they lead to, unless something else is chosen for them: metal in a spaceship, stone in a
// castle, boards in a cottage. This works out what each of their parts is made of; the floorplan, rooms and the 3D map all use it.
//   a stair's d3.sm: how it is made · '' as usual · 'to' the room it leads to · 'here' the room it stands in · 'own' as its kind comes
//   (d3.fl, made of the floor of its room, goes before that for the steps)
export const isThemed = (kind) => /^(stairs|ramp|ladder$)/.test(kind || '') && kind !== 'stairs_log';
export const SCI_STAIRS = ['stairs_glow', 'stairs_glowturn', 'stairs_glowcurve', 'stairs_helix', 'stairs_glass', 'stairs_grate', 'stairs_moving'];
const ownFirst = new Set(SCI_STAIRS); // these come in a look of their own; only the opening they go through is like the room
export const usualMake = (kind) => (ownFirst.has(kind) ? 'own' : 'to');
export const makeOf = (kind, sm) => sm || usualMake(kind);
export const MAKES = [['to', 'The room they lead to'], ['here', 'The room they stand in'], ['own', 'Their own look'], ['floor', 'The floor of this room']];

const shade = (hex, to, t) => { const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16); return `#${[16, 8, 0].map((s) => { const v = (a >> s) & 255; return Math.round(v + (((b >> s) & 255) - v) * t).toString(16).padStart(2, '0'); }).join('')}`; };
const hexed = (c, or) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : or);
// the pattern (room/finishes.js) of a wall, and of a floor that steps can be made of
const WALLS = { plaster: 'plaster', timber: 'plaster', panel: 'grain', drapes: 'plaster', stone: 'blocks', brick: 'bricks', planks: 'boards', logs: 'boards', rock: 'rock', fitted: 'fitted', chevron: 'chevron', adobe: 'adobe', concrete: 'concrete', stucco: 'stucco', painted: 'banded', starred: 'zellige', plating: 'plating', glass: 'plaster' };
const FLOORS = { stone: 'blocks', wood: 'grain', tile: 'marble', marble: 'marble', plate: 'plating', rock: 'rock', barn: 'boards', cobble: 'blocks', mosaic: 'marble', zellige: 'zellige' };
const FAMILY = { plating: 'metal', stone: 'stone', brick: 'stone', fitted: 'stone', chevron: 'stone', adobe: 'stone', concrete: 'stone', stucco: 'stone', painted: 'stone', starred: 'stone', rock: 'rock' };

// what a room's look makes of the parts of a stair: { f: a pattern, or tone: a kind of paint, c: its colour }
export function themeOfRoom(room, kind) {
  const d = planDesign(kind, room?.look), usual = planDefaults(kind), finish = d.finish === 'glass' ? usual.finish : d.finish, fam = FAMILY[finish] || 'wood', walls = hexed(d.walls, usual.walls), trim = hexed(d.trim, usual.trim), metal = hexed(d.metal, usual.metal);
  const floor = room && !room.void && FLOORS[material(room.floor).key], hard = floor && !(fam === 'metal' && floor !== 'plating' && floor !== 'grain'), ground = hard && hexed(roomSurface(room).color, null);
  const tread = ground ? { f: floor, c: ground } : { metal: { f: 'plating', c: shade(walls, trim, 0.35) }, stone: { f: 'blocks', c: walls }, rock: { f: 'rock', c: walls }, wood: { f: 'grain', c: hexed(d.wood, usual.wood) } }[fam];
  const side = { metal: { tone: 'gunmetal', c: shade(trim, walls, 0.2) }, stone: { tone: 'smooth', c: shade(walls, '#1c1a18', 0.12) }, rock: { f: 'rock', c: shade(walls, '#1c1a18', 0.1) }, wood: { f: 'grain', c: trim } }[fam];
  return { fam, tread, side, lining: { f: WALLS[finish] || 'plaster', c: walls }, frame: fam === 'stone' ? { f: 'blocks', c: shade(walls, '#ffffff', 0.12) } : side,
    rail: { metal: { tone: 'metal', c: metal }, stone: { tone: 'iron', c: '#4a4a4e' }, rock: { f: 'grain', c: trim }, wood: { f: 'grain', c: shade(trim, '#120a06', 0.15) } }[fam],
    carving: fam === 'metal' ? side : fam === 'wood' ? { f: 'grain', c: trim } : { tone: 'smooth', c: shade(walls, '#ffffff', 0.25) }, metal: { tone: 'metal', c: metal }, cloth: { tone: 'fabric', c: hexed(d.fabric, usual.fabric) },
    ...(fam === 'metal' && { rl: { fence: 'lightrail', color: hexed(d.screens, '#39c6ff') } }) };
}

const beyond = (plan, floor, dir) => (plan?.floors || []).filter((f) => f.rooms?.length && f._faces && (dir === 'down' ? f.level < floor.level : f.level > floor.level)).sort((a, b) => (dir === 'down' ? b.level - a.level : a.level - b.level))[0] || null;
const roomIn = (floor, x, y) => { const all = (floor?._faces?.rooms || []).filter((f) => f.roomId), face = roomFaceAt(floor._faces, [x, y]), at = face?.roomId ? face : all.sort((a, b) => Math.hypot(a.label[0] - x, a.label[1] - y) - Math.hypot(b.label[0] - x, b.label[1] - y))[0]; return at && floor.rooms.find((r) => r.id === at.roomId); };
//   it: { id, kind, x, y, w, h, rot, to, d3 }, in squares of the plan · far: it is the other end of stairs of another storey, shown here
//   → the parts (see themeOfRoom), own: only the opening is made like the room; null for what isn't themed
export function stairTheme(plan, floor, it, type, far = false) {
  if (!isThemed(it?.kind) || !floor?._faces) return null; const [x, y] = footOf(it), kindOf = (f, r) => (r && isCaveRoom(f, r, type) ? 'cave' : type), made = (f, own) => { const r = roomIn(f, x, y), th = themeOfRoom(r, kindOf(f, r)); if (it.kind === 'ladder') th.tread = th.fam === 'metal' ? { tone: 'gunmetal', c: th.metal.c } : th.fam === 'wood' ? th.side : { f: 'grain', c: '#7a5a3a' }; /* (never of stone) */ return own ? { ...th, own: true } : th; };
  const dir = linkDirs(it)[0], next = beyond(plan, floor, dir), sm = it.d3?.sm;
  // One flight looks the same from both its ends: the end below says what it is made of, unless only the other one is really there
  if (next && (far || (dir === 'down' && !sm))) {
    const M = plan.unit * (plan.unit_label === 'm' ? 1 : 0.3048), back = dir === 'down' ? 'up' : 'down', end = (next.items || []).filter((q) => isThemed(q.kind) && isLink(q) && linkDirs(q).includes(back)).map((q) => ({ q, d: Math.hypot(q.x - it.x, q.y - it.y) * M })).filter((e) => e.d < 1.5).sort((a, b) => a.d - b.d)[0]?.q;
    if (end) { const how = makeOf(end.kind, end.d3?.sm); return how === 'here' ? made(next) : made(floor, how === 'own'); }
  }
  const how = makeOf(it.kind, sm); return how === 'here' ? made(floor) : made(next || floor, how === 'own');
}
// the railing (a fence's style) they have when none is chosen, where that isn't the plain one their kind comes with
export const SCI_RAILS = { stairs_glow: 'lightrail', stairs_glowturn: 'lightrail', stairs_glowcurve: 'glassrail', stairs_helix: 'lightrail', stairs_glass: 'glassrail', stairs_grate: 'deckrail', stairs_moving: 'glassrail' };
export const usualRail = (kind, th) => (SCI_RAILS[kind] ? { fence: SCI_RAILS[kind] } : th?.rl && !th.own && kind !== 'stairs_stone' && /^stairs/.test(kind) ? th.rl : undefined); // (stone steps come without one)
// what one of its parts is made of here, or null when it is as it comes · part: its name in room/decor
export function themedPart(th, part) {
  if (!th || part === 'mask' || part === 'pitdeep' || part.startsWith('fx~')) return null; if (part === 'pitblock') return th.lining; if (part === 'wood' || part === 'plinth') return th.frame; if (th.own) return null;
  return { main: th.tread, pitmain: th.tread, pitstone: th.tread, pitlight: th.tread, light: th.tread, string: th.side, pitwood: th.side, dark: th.rail, iron: th.rail, carving: th.carving, metal: th.metal, cloth: th.cloth }[part] || null;
}
// its colours on the 2D plan, by the names of its drawing's parts
export const themeHues = (th) => (!th || th.own ? null : { main: th.tread.c, dark: th.rail.c, iron: th.rail.c, stone: th.carving.c, cloth: th.cloth.c, metal: th.metal.c });
