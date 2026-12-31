import { openingBase, openingGaps, wallSamples } from '@/lib/floorplan';
import { roomFaceAt } from '@/lib/floorplanGeom';
import { WINDING, isPathed, runsOf } from '@/lib/stairs';
import { bodiesOf, box, inWalls, putClear, round, turned } from '@/lib/clearOfWalls';
import { SHOP_ROUND } from '@/lib/shopItems';
import { TOWN_ROUND } from '@/lib/townItems';
import { FARM_ROUND } from '@/lib/farmItems';
import { HARBOUR_ROUND } from '@/lib/harbourItems';
import { HOME_ROUND } from '@/lib/homeItems';
import { DEEP_ROUND } from '@/lib/deepItems';
import { REALM_ROUND } from '@/lib/realmItems';
import { SCI_ROUND } from '@/lib/sciItems';

// Furniture and the walls of a floorplan: what counts as a wall, the shape of a piece from above, and where it goes
// when it would be in a wall. (Rooms in 3D use the shapes too, in metres: see room/decor/index.js.)
const DEG = Math.PI / 180, r3 = (n) => Math.round(n * 1000) / 1000;

// These may be in a wall, or across one: columns, rock, gateways, paths, and a cannon at its gunport. (Stairs along the walls fit themselves.)
const FREE = /^(pillar|pillar_square|col_.+|boulder|stalagmites?|stalactites?|rock_columns?|rock_curtain|rubble|torii|paifang|triumph_arch|gravel_path|stepping_stones|cannon)$/;
export const mayCross = (kind) => kind === WINDING || FREE.test(kind || '');
// Only the trunk of a tree has to be clear: its leaves may reach over a wall
const LEAFY = /^(t_.+|tree|bush|pine|fruit_tree|willow|palm)$/;
const ROUND = /^(table_round|barrel|well|cauldron|fountain|birdbath|font|brazier|stool|plant|planter|stage_round|capstan|stairs_spiral|stairs_tower|lamp|stupa|yurt|tipi|roundhouse|mast|lightpost|beehive|topiary|rose_bush|mushrooms|campfire)$/;

// A piece from above, about its middle and not turned: shapes without hollows. d3: what a flight of stairs is like
export function outlineOf(kind, w, h, d3) {
  if (isPathed(kind) && kind !== WINDING && !ROUND.test(kind)) return runsOf(kind, w, h, d3).flatMap((R) => { const n = R.a.length - 1, k = Math.min(6, Math.ceil(n / 4)), at = (i) => Math.round((i / k) * n); return Array.from({ length: k }, (_, i) => { const from = at(i), to = at(i + 1) + 1; return [...R.a.slice(from, to), ...R.b.slice(from, to)]; }); });
  if (LEAFY.test(kind)) return [round(w * 0.35, h * 0.35, 8)];
  return [ROUND.test(kind) || SHOP_ROUND.includes(kind) || TOWN_ROUND.includes(kind) || SCI_ROUND.includes(kind) || REALM_ROUND.includes(kind) || FARM_ROUND.includes(kind) || HARBOUR_ROUND.includes(kind) || HOME_ROUND.includes(kind) || DEEP_ROUND.includes(kind) ? round(w, h) : box(w, h)];
}
const partsOf = (it) => { const a = (it.rot || 0) * DEG; return outlineOf(it.kind, it.w || 1, it.h || 1, it.d3).map((q) => (a ? turned(q, a) : q)); };
const stands = (it) => !mayCross(it.kind) && !it.d3?.on;

// The solid walls near a place, as they are drawn; open archways are ways through. box: [x0, y0, x1, y1]
export function solidWalls(floor, near = null, only = null) {
  const nodes = new Map(floor.nodes.map((n) => [n.id, n])), out = [];
  for (const w of floor.walls) {
    const d = w.style?.dash; if (d === 'none' || (only && !only.has(w.id))) continue; const a = nodes.get(w.a), b = nodes.get(w.b); if (!a || !b) continue;
    if (near) { const c = w.c || [a.x, a.y]; if (Math.max(a.x, b.x, c[0]) < near[0] || Math.min(a.x, b.x, c[0]) > near[2] || Math.max(a.y, b.y, c[1]) < near[1] || Math.min(a.y, b.y, c[1]) > near[3]) continue; }
    const half = d === 'fence' ? 0.05 : (floor._faces?.outer?.has(w.id) ? 0.12 : 0.07) * (w.style?.width || 1) * (d === 'rough' ? 1.35 : 1), all = wallSamples(w, nodes), sm = all.length > 9 ? all.filter((_, i) => i % 2 === 0 || i === all.length - 1) : all;
    const open = w.openings?.length ? openingGaps(w, all).filter((g) => openingBase(g.o.kind) === 'arch').map((g) => [g.s0 - half, g.s1 + half]) : []; // (a piece of wall goes on past its ends by half its thickness)
    for (let i = 1; i < sm.length; i++) {
      const p = sm[i - 1], q = sm[i], L = q[3] - p[3]; if (L < 1e-6) continue; let bits = [[p[3], q[3]]]; for (const [s, e] of open) bits = bits.flatMap(([m, n]) => (e <= m || s >= n ? [[m, n]] : [[m, s], [e, n]].filter(([x, y]) => y - x > 0.01)));
      for (const [m, n] of bits) { const at = (s) => { const t = (s - p[3]) / L; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }; out.push({ p: at(m), q: at(n), half, id: w.id }); }
    }
  }
  return out;
}
const reach = (it) => Math.hypot(it.w || 1, it.h || 1) / 2, about = (x, y, r) => [x - r, y - r, x + r, y + r];
const LET = 0.06; // squares: less than this isn't really in the way

// Is it through a wall?
export const isThrough = (floor, it, walls = solidWalls(floor, about(it.x, it.y, reach(it) + 0.2))) => stands(it) && inWalls(it.x, it.y, partsOf(it), walls, { bare: true }) > LET;
// Everything on a floor that is
export function allThrough(floor) {
  const items = (floor?.items || []).filter(stands); if (!items.length || !floor.walls.length) return [];
  const size = 6, cells = new Map(), key = (x, y) => `${Math.floor(x / size)},${Math.floor(y / size)}`, every = (x0, y0, x1, y1, f) => { for (let i = Math.floor(x0 / size); i <= Math.floor(x1 / size); i++) for (let j = Math.floor(y0 / size); j <= Math.floor(y1 / size); j++) f(`${i},${j}`); };
  for (const w of solidWalls(floor)) { const n = Math.max(1, Math.ceil(Math.hypot(w.q[0] - w.p[0], w.q[1] - w.p[1]) / (size / 2))); for (let i = 0; i <= n; i++) { const k = key(w.p[0] + ((w.q[0] - w.p[0]) * i) / n, w.p[1] + ((w.q[1] - w.p[1]) * i) / n); if (!cells.has(k)) cells.set(k, new Set()); cells.get(k).add(w); } }
  return items.filter((it) => { const r = reach(it) + size / 2, near = new Set(); every(it.x - r, it.y - r, it.x + r, it.y + r, (k) => cells.get(k)?.forEach((w) => near.add(w))); return near.size && isThrough(floor, it, [...near]); });
}

// Which side of the walls a piece is on: where its middle is, but for stairs that go round a corner, where a step of them is
export function sideOf(floor, it) { const parts = partsOf(it), mid = [it.x, it.y]; if (parts.length === 1 || (roomFaceAt(floor._faces, mid) && isThrough(floor, it))) return mid; const b = bodiesOf(parts).sort((p, q) => Math.hypot(...p) - Math.hypot(...q))[0]; return [it.x + b[0], it.y + b[1]]; }
export const bent = (it) => partsOf(it).length > 1;

// Where a piece goes when it is wanted at (x, y). from: the side of the walls it is on (where the mouse is, or where it was)
//   → { x, y, fits }: fits is false when it is too big for the room, and then it is where it goes into the walls least
export function placeClear(floor, it, x = it.x, y = it.y, from = null) {
  if (!stands(it)) return { x, y, fits: true };
  const far = reach(it) * 3 + 1.5, walls = solidWalls(floor, about(x, y, far)), parts = partsOf(it); if (!walls.length || inWalls(x, y, parts, walls) < 1e-4) return { x, y, fits: true };
  const q = putClear(x, y, parts, walls, { from: from || sideOf(floor, it) }); return { x: r3(q.x), y: r3(q.y), fits: q.fits };
}
// The piece after a change (turned, bigger, flipped, moved): moved clear of the walls. If it was clear before and there is no room for the
// change, only as much of it as there is room for. → { it, stopped }
export function changeClear(floor, was, to) {
  if (!stands(to)) return { it: to, stopped: false }; const side = sideOf(floor, was), at = placeClear(floor, to, to.x, to.y, side); if (at.fits) return { it: { ...to, x: at.x, y: at.y }, stopped: false };
  if (isThrough(floor, was)) return { it: { ...to, x: at.x, y: at.y }, stopped: false }; // it was through one already: as well as can be
  const grows = (to.w || 1) > (was.w || 1) || (to.h || 1) > (was.h || 1); if (!grows || (to.rot || 0) !== (was.rot || 0)) return { it: was, stopped: true };
  let lo = 0, hi = 1, best = null; const mix = (a = 1, b = 1, t) => Math.floor((a + (b - a) * t) * 20 + 1e-6) / 20; for (let i = 0; i < 8; i++) { const t = (lo + hi) / 2, one = { ...to, w: to.w === was.w ? to.w : mix(was.w, to.w, t), h: to.h === was.h ? to.h : mix(was.h, to.h, t) }, p = placeClear(floor, one, was.x, was.y, side); if (p.fits) { lo = t; best = { ...one, x: p.x, y: p.y }; } else hi = t; }
  return { it: best || was, stopped: true };
}
// After walls have been drawn or moved: what they went through moves out of their way. before: the floor as it was · moved: ids of things
// that were moved themselves. Changes the items; what was through a wall already is left alone.
export function outOfWalls(before, floor, moved = null) {
  const items = (floor.items || []).filter(stands); if (!items.length || !before) return 0; let n = 0;
  const node = (f) => new Map(f.nodes.map((q) => [q.id, q])), A = node(before), B = node(floor), had = new Map(before.walls.map((w) => [w.id, w])), was = new Map((before.items || []).map((it) => [it.id, it])), same = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) < 1e-6, xy = (m, id) => { const q = m.get(id); return [q?.x ?? NaN, q?.y ?? NaN]; };
  const fresh = new Set(floor.walls.filter((w) => { const o = had.get(w.id); return !o || !same(xy(A, o.a), xy(B, w.a)) || !same(xy(A, o.b), xy(B, w.b)) || !same(o.c || [0, 0], w.c || [0, 0]) || (o.style?.dash || '') !== (w.style?.dash || ''); }).map((w) => w.id)); if (fresh.size * items.length > 1e6) return 0;
  const changed = fresh.size ? solidWalls(floor, null, fresh) : [], left = behind(before, floor, fresh);
  for (const it of items) {
    const o = was.get(it.id), r = reach(it) + 0.2, near = moved?.has(it.id) ? solidWalls(floor, about(it.x, it.y, r)) : changed.filter((w) => Math.min(w.p[0], w.q[0]) < it.x + r && Math.max(w.p[0], w.q[0]) > it.x - r && Math.min(w.p[1], w.q[1]) < it.y + r && Math.max(w.p[1], w.q[1]) > it.y - r);
    const back = moved?.has(it.id) ? null : left(it); if (back) { const at = placeClear(floor, it, ...back, back); if (at.fits) { it.x = at.x; it.y = at.y; n++; continue; } }
    if (!near.length || !isThrough(floor, it, near) || (o && isThrough(before, o))) continue; const at = placeClear(floor, it); if (at.fits) { it.x = at.x; it.y = at.y; n++; }
  } return n;
}
// A wall pushed over a piece takes it along: where in its room a piece was left behind, out of doors, goes. → (it) => [x, y] or null
function behind(before, floor, fresh) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const old = before._faces, now = floor._faces; if (!fresh.size || !old || !now) return () => null;
  for (const f of [before, floor]) { const at = new Map(f.nodes.map((n) => [n.id, n])); for (const w of f.walls) if (fresh.has(w.id)) for (const [x, y] of wallSamples(w, at)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  return (it) => { const p = [it.x, it.y]; if (it.x < x0 || it.x > x1 || it.y < y0 || it.y > y1 ) return null; const here = roomFaceAt(now, p)?.roomId, id = roomFaceAt(old, p)?.roomId, face = id && (!here || here === id) && now.rooms.find((f) => f.roomId === id); if (!face) return null;
    let best = null; face.poly.forEach((a, i) => { const b = face.poly[(i + 1) % face.poly.length], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1e-6) return; const t = Math.max(0.01, Math.min(0.99, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (l * l))), q = [a[0] + dx * t, a[1] + dy * t], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (best && d >= best.d) return; for (const s of [1, -1]) { const c = [q[0] - (dy / l) * 0.03 * s, q[1] + (dx / l) * 0.03 * s]; if (roomFaceAt(now, c)?.roomId === id) { best = { d, c }; return; } } }); return best && (!here || (best.d < 0.05 && isThrough(floor, it))) ? best.c : null; }; // (or right in the middle of the wall)
}
