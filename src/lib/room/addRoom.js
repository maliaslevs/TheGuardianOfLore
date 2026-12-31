import { poolsIn } from '@/lib/pools';
import { clonePlan, growToFit, openingBase, openingKind, openingSpan, parsePlan, refreshFloor, roomItems, serializePlan, sAtT, tAtS, wallLength, wallSamples } from '@/lib/floorplan';
import { DEFAULT_WALL_STYLE, addWall, deleteRoomWalls, inPoly, moveNodes, newId, nodeMap, roomFaceAt } from '@/lib/floorplanGeom';
import { boxOf, fitOut, hits, stepAside } from './fitOut';
import { highOf, lookOf, metresOf, planDesign } from './planLook';
import { kindOf, styleFor } from './roomSets';

// Adds rooms to a floorplan against the walls it has: where they can go, the walls, the door between,
// windows, the look and the furniture, all in the style of the building. Everything returns a new plan.
// Places are squares of the plan, as everywhere on it; sizes asked for are metres.
const LEAST = 1.3, r3 = (n) => Math.round(n * 1000) / 1000, lerp = (a, b, t) => a + (b - a) * t;
const isPane = (o) => ['window', 'slit'].includes(openingBase(o.kind)), len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
const facesWith = (f, id) => f._faces.rooms.filter((q) => q.roomId && q.walls.has(id)), faceOf = (f, id) => f._faces?.rooms.find((q) => q.roomId === id) || null;
const insideFace = (q, p) => inPoly(p, q.poly) && !(q.holes || []).some((h) => inPoly(p, h.poly));

// The outside walls of a floor that something can be built against:
//   → [{ id, room, walls (ids), a, b: its ends, n: the way out, mid, long (squares), bent, glass }]
export function sidesOf(plan, floor, only = null) {
  const nodes = nodeMap(floor), out = [];
  for (const face of floor._faces?.rooms || []) {
    if (!face.roomId || (only && only !== face.roomId)) continue; const list = [];
    for (const he of face.hes) { // round the room, wall by wall
      const w = he.wall?.id ? he.wall : floor.walls.find((q) => q.id === he.wall); if (!w || w.style?.dash === 'none' || facesWith(floor, w.id).length > 1) { list.push(null); continue; }
      const sm = wallSamples(w, nodes), P = he.from === w.b ? [...sm].reverse() : sm, a = P[0].slice(0, 2), b = P[P.length - 1].slice(0, 2), d = len(a, b) || 1, t = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], m = P[Math.floor(P.length / 2)].slice(0, 2), mid = w.c ? m : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let n = [t[1], -t[0]]; if (insideFace(face, [mid[0] + n[0] * 0.08, mid[1] + n[1] * 0.08])) n = [-n[0], -n[1]];
      const glass = w.style?.dash === 'glass' || w.style?.finish === 'glass', last = list[list.length - 1], s = { room: face.roomId, walls: [w.id], a, b, n, mid, long: d, bent: !!w.c, glass };
      if (last && !last.bent && !s.bent && last.glass === glass && last.n[0] * n[0] + last.n[1] * n[1] > 0.9995 && len(last.b, a) < 0.02) { last.b = b; last.walls.push(w.id); last.long = len(last.a, b); last.mid = [(last.a[0] + b[0]) / 2, (last.a[1] + b[1]) / 2]; } else list.push(s);
    }
    const first = list[0], end = list[list.length - 1]; if (list.length > 2 && first && end && !first.bent && !end.bent && first.glass === end.glass && first.n[0] * end.n[0] + first.n[1] * end.n[1] > 0.9995 && len(end.b, first.a) < 0.02) { first.a = end.a; first.walls.push(...end.walls); first.long = len(first.a, first.b); first.mid = [(first.a[0] + first.b[0]) / 2, (first.a[1] + first.b[1]) / 2]; list.pop(); }
    out.push(...list.filter(Boolean));
  }
  return out.map((s) => ({ ...s, id: s.walls[0] })).filter((s) => s.long * metresOf(plan) > LEAST + 0.2);
}

// where the line from p along d first meets one of these walls
const meets = (p, d, walls, nodes) => { let best = null; for (const w of walls) { const sm = wallSamples(w, nodes); for (let i = 1; i < sm.length; i++) { const [x1, y1] = sm[i - 1], [x2, y2] = sm[i], ex = x2 - x1, ey = y2 - y1, den = d[0] * ey - d[1] * ex; if (Math.abs(den) < 1e-9) continue; const t = ((x1 - p[0]) * ey - (y1 - p[1]) * ex) / den, u = ((x1 - p[0]) * d[1] - (y1 - p[1]) * d[0]) / den; if (t > 1e-4 && u > -1e-4 && u < 1.0001 && (!best || t < best.t)) best = { t, p: [p[0] + d[0] * t, p[1] + d[1] * t] }; } } return best; };

// The outline of a new room against a side: { near: [p, q] (where it begins and ends on the wall), walls: [[p, q, bend]…], poly, at: a point in it, on: [s0, s1] along the side }, or null
//   shape: 'box' | 'round' | 'cave' · w, d: squares · off: how far its middle is from the middle of the side · seed: for the shape of a cave
function outline(floor, side, { shape, w, d, off, seed = 1 }) {
  const nodes = nodeMap(floor), t = [(side.b[0] - side.a[0]) / side.long, (side.b[1] - side.a[1]) / side.long], n = side.n, half = side.long / 2 + off, base = side.bent ? [side.a[0] + t[0] * half, side.a[1] + t[1] * half] : [side.a[0] + t[0] * half, side.a[1] + t[1] * half], at = (u, v) => [base[0] + t[0] * u + n[0] * v, base[1] + t[1] * u + n[1] * v], host = floor.walls.filter((q) => faceOf(floor, side.room).walls.has(q.id));
  const bulge = side.bent ? (side.mid[0] - side.a[0]) * n[0] + (side.mid[1] - side.a[1]) * n[1] : 0, down = (u, v) => { if (!side.bent) return at(u, 0); const hit = meets(at(u, v), [-n[0], -n[1]], host, nodes); return hit ? hit.p : null; };
  if (shape === 'box') {
    const e = w / 2, far = d + bulge, p0 = down(-e, far), p1 = down(e, far); if (!p0 || !p1) return null; const f0 = at(-e, far), f1 = at(e, far);
    return { near: [p0, p1], walls: [...(side.bent ? [] : [[p1, p0]]), [p0, f0], [f0, f1], [f1, p1]], poly: [p0, f0, f1, p1], at: at(0, bulge + d / 2), on: [half - e, half + e], bulge, corners: 2 };
  }
  // a ring of curved walls, flat (or open) where it meets the building
  const many = shape === 'cave' ? 11 : 8, r = w / 2, step = (Math.PI * 2) / many, chord = r * Math.sin(step / 2), away = r * Math.cos(step / 2) + bulge, rnd = (i) => { const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453; return x - Math.floor(x); };
  const radius = Array.from({ length: many }, (_, i) => (shape === 'cave' && i > 0 && i < many - 1 ? r * lerp(0.86, 1.08, rnd(i)) : r)), ang = (i) => -Math.PI / 2 + step / 2 + i * step, on = (i, k = 1) => { const q = radius[i % many] * k; return at(Math.cos(ang(i)) * q, away + Math.sin(ang(i)) * q); };
  const start = down(chord, away), stop = down(-chord, away); if (!start || !stop) return null; const pts = Array.from({ length: many }, (_, i) => (i === 0 ? start : i === many - 1 ? stop : on(i))), walls = [];
  for (let i = 0; i < many - 1; i++) { const a = ang(i) + step / 2, q = ((radius[i] + radius[i + 1]) / 2) * (shape === 'cave' ? lerp(0.98, 1.12, rnd(i + 40)) : 1) / Math.cos(step / 2); walls.push([pts[i], pts[i + 1], at(Math.cos(a) * q, away + Math.sin(a) * q)]); }
  if (!side.bent) walls.push([stop, start]);
  return { near: [start, stop], walls, poly: walls.slice(0, many - 1).flatMap(([p, q, c]) => [p, [(p[0] + q[0] + 2 * c[0]) / 4, (p[1] + q[1] + 2 * c[1]) / 4]]).concat([stop]), at: at(0, away), on: [half - chord, half + chord], bulge, round: true };
}
// A curved wall seen from where its door is to be: the same side, turned so that the door is at its middle
function turned(floor, side, door) {
  const nodes = nodeMap(floor), t = [(side.b[0] - side.a[0]) / side.long, (side.b[1] - side.a[1]) / side.long], { n } = side, bulge = (side.mid[0] - side.a[0]) * n[0] + (side.mid[1] - side.a[1]) * n[1], host = floor.walls.filter((q) => faceOf(floor, side.room).walls.has(q.id));
  const on = (u) => meets([side.a[0] + t[0] * (side.long / 2 + u) + n[0] * (bulge + 0.6), side.a[1] + t[1] * (side.long / 2 + u) + n[1] * (bulge + 0.6)], [-n[0], -n[1]], host, nodes)?.p, m = on(door), p = on(door - 0.25), q = on(door + 0.25); if (!m || !p || !q) return side;
  const L = len(p, q), t2 = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n2 = [t2[1], -t2[0]], k = n2[0] * n[0] + n2[1] * n[1] < 0 ? -1 : 1, out = [n2[0] * k, n2[1] * k], half = side.long / 2, end = (s) => [m[0] + t2[0] * half * s - out[0] * bulge, m[1] + t2[1] * half * s - out[1] * bulge];
  return { ...side, a: end(-1), b: end(1), n: out, mid: m };
}
// Is the ground it would stand on free?
function isFree(floor, side, O) {
  const nodes = nodeMap(floor), c = O.at, small = O.poly.map((p) => { const L = len(p, c) || 1, k = Math.max(0, L - 0.12) / L; return [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]; }), near = (p) => (p[0] - side.a[0]) * side.n[0] + (p[1] - side.a[1]) * side.n[1];
  if (floor._faces.rooms.some((q) => insideFace(q, c))) return false;
  for (const w of floor.walls) { const sm = wallSamples(w, nodes), L = wallLength(sm), k = Math.max(2, Math.ceil(L / 0.15)); for (let i = 0; i <= k; i++) { const t = tAtS(sm, (L * i) / k), at = sm.find((q) => q[2] >= t) || sm[sm.length - 1], prev = sm[Math.max(0, sm.indexOf(at) - 1)], g = at[2] - prev[2] ? (t - prev[2]) / (at[2] - prev[2]) : 0, p = [lerp(prev[0], at[0], g), lerp(prev[1], at[1], g)]; if (side.bent && near(p) < O.bulge + 0.03) continue; if (inPoly(p, small)) return false; } }
  return !floor._faces.rooms.some((q) => q.roomId !== side.room && O.poly.some((p, i) => { const r = O.poly[(i + 1) % O.poly.length]; return [0.25, 0.5, 0.75].some((k) => { const m = [lerp(p[0], r[0], k), lerp(p[1], r[1], k)], z = [m[0] + (c[0] - m[0]) * 0.03, m[1] + (c[1] - m[1]) * 0.03]; return insideFace(q, z); }); }));
}
// Places for a room against a side, the best first and as large as asked for if there is space: { …outline, w, d }
//   shape · wide, deep: metres · centre: how far along the wall from its middle, in squares · door: how far along a door has to fit (wideDoor: how wide)
function* placesFor(plan, floor, side, { shape = 'box', wide, deep, centre = 0, seed = 1, door, wideDoor = 0.8 }) {
  const M = metresOf(plan), least = LEAST / M, fits = (O) => door === undefined || (O.on[0] + wideDoor / 2 < side.long / 2 + door && O.on[1] - wideDoor / 2 > side.long / 2 + door);
  for (const k of [1, 0.9, 0.8, 0.7, 0.6, 0.5]) {
    const w = Math.max((shape === 'box' ? 2.2 : 2.8) / M, (wide * k) / M), d = Math.max(2.2 / M, (deep * k) / M), held = shape === 'box' ? w : w * Math.sin(Math.PI / (shape === 'cave' ? 11 : 8)), most = side.bent ? 0 : Math.max(0, (side.long + held) / 2 - least), want = Math.max(-most, Math.min(most, centre)), tries = [want];
    if (!side.bent) for (let s = 0.25; s < most * 2; s += 0.25) tries.push(want - s, want + s); if (side.bent && shape === 'box' && w > side.long * 0.98) { const O = outline(floor, side, { shape, w: side.long * 0.98, d, off: 0, seed }); if (O && fits(O) && isFree(floor, side, O)) yield { ...O, w: side.long * 0.98, d, off: 0 }; continue; }
    for (const off of tries) { if (Math.abs(off) > most + 1e-6) continue; const O = outline(floor, side, { shape, w, d, off, seed }); if (O && fits(O) && isFree(floor, side, O)) yield { ...O, w, d, off, most }; }
  }
}
export const placeRoom = (plan, floor, side, want) => placesFor(plan, floor, side, want).next().value || null;

const newName = (plan, name) => { const had = new Set(plan.floors.flatMap((f) => f.rooms.map((r) => r.name))); if (!had.has(name)) return name; for (let n = 2; ; n++) if (!had.has(`${name} ${n}`)) return `${name} ${n}`; };
// what a room of this style looks like, beside the one whose look it takes after
function lookFor(type, like, S, key) {
  const { skin: _s, lone: _l, shelf_rows: _r, ...own } = planDesign(type, like?.look), H = highOf(type, like), high = Math.min(H, S.high || H, key === 'corridor' ? 2.9 : 9), box = S.shape === 'box' || key === 'corridor', shape = own.shape === 'dome' && box ? 'vault' : own.shape === 'crystal' && !box ? 'dome' : own.shape;
  return lookOf(type, { ...own, high: r3(high), shape, ...(shape !== own.shape && !S.look?.arc ? { arc: undefined } : {}), ...S.look, ...(box && own.shape === 'dome' ? { arc: Math.min(S.look?.arc || 1.1, 1.1) } : {}), ...(key === 'corridor' ? { arc: Math.min(S.look?.arc || own.arc || 0.5, 0.5) } : {}) });
}
export const openingOf = (S, which, M, high) => { const [kind, more = {}] = S[which], { width, lo, hi, ...hue } = more, top = high - 0.2; return { id: newId(), kind, flip: 0, ...(width ? { width: r3(width / M) } : {}), ...(hi ? { hi: r3(Math.min(hi, top)) } : {}), ...(lo ? { lo: r3(Math.min(lo, Math.min(hi || top, top) - 0.4)) } : {}), ...hue }; };

// how large one is unless asked otherwise, in metres: [across, out]. A round one needs a little more to hold as much
export const usualSize = (K, shape) => (shape === 'box' ? [K.wide, K.deep] : [Math.round(Math.max(K.wide, K.deep) * 2.3) / 2, 0]);

// ── adding one ──
//   ask: { side (its id), kind, shape, wide, deep, centre, name, kit: 'theme/look', like: the id of the room it takes after (or dress: { look, floor, floor_color }), bare: no furniture, door: how far along the side its door has to be (squares from the middle), slim: how wide it can be at most, in metres }
//   → { plan, floor (id), room (id), moved: how much furniture made way, blocked: what still stands before the new door } or { error }
export function addRoom(plan0, floorId, type, ask) {
  const floor = plan0.floors.find((f) => f.id === floorId), side = floor && sidesOf(plan0, floor).find((s) => s.id === ask.side || s.walls.includes(ask.side)); if (!side) return { error: 'That wall is no longer free.' }; if (side.bent && Math.abs(ask.door || 0) > 0.05) return addRoom2(plan0, floor, type, { ...ask, door: 0, centre: undefined }, turned(floor, side, ask.door)); return addRoom2(plan0, floor, type, ask, side);
}
function addRoom2(plan0, floor, type, ask, side) {
  const S = styleFor(ask.kit, type), K = kindOf(S, ask.kind), shape = ask.shape || (K.key === 'corridor' ? 'box' : S.shape), seed = ask.seed || 1 + Math.floor(Math.random() * 999); let n = 0, next = null, error = 'There is no space for a room against this wall.';
  for (const O of placesFor(plan0, floor, side, { shape, wide: ask.wide || usualSize(K, shape)[0], deep: ask.deep || usualSize(K, shape)[1], centre: ask.centre ?? ask.door ?? 0, seed, door: ask.door, wideDoor: Math.min(S.door[1]?.width || openingKind(S.door[0]).width, ask.slim || 1.4) / metresOf(plan0) })) { const r = build(plan0, floor.id, type, ask, { side, S, K, shape, O }); if (r.error) error = r.error; else { r.bad = r.gaps * 2 + r.blocked.length; if (!r.bad) return r; if (!next || r.bad < next.bad) next = r; } if (++n > 11) break; } // (one that closes in the space between two others, or has something before its door, only where nothing else fits)
  return next || { error };
}
// Is every room that was there still there, as large as it was, with its doors whole, and does it all come back when it is saved?
function stillWhole(plan0, plan, floorId, type) {
  const was = plan0.floors.find((f) => f.id === floorId), now = plan.floors.find((f) => f.id === floorId), tight = (f) => { const nodes = nodeMap(f), out = new Set(); for (const w of f.walls) if (w.openings?.length) { const L = wallLength(wallSamples(w, nodes)); for (const o of w.openings) if (!isPane(o) && (o.width || 1) > L + 0.01) out.add(o.id); } return out; };
  if (was.rooms.some((r) => { const p = faceOf(was, r.id), q = faceOf(now, r.id); return p && (!q || Math.abs(q.area - p.area) > Math.max(0.05, p.area * 0.01)); })) return false;
  const had = tight(was); if ([...tight(now)].some((id) => !had.has(id))) return false;
  return comesBack(plan, floorId, type);
}
const comesBack = (plan, floorId, type = 'other') => { const now = plan.floors.find((f) => f.id === floorId), back = parsePlan(serializePlan(plan), type).floors.find((f) => f.id === floorId); return !!back && now.rooms.every((r) => !faceOf(now, r.id) || faceOf(back, r.id)); };
function build(plan0, floorId, type, ask, { side, S, K, shape, O }) {
  const plan = clonePlan(plan0), floor = plan.floors.find((f) => f.id === floorId), M = metresOf(plan);
  const nodes = nodeMap(floor), t = [(side.b[0] - side.a[0]) / side.long, (side.b[1] - side.a[1]) / side.long], along = (p) => (p[0] - side.a[0]) * t[0] + (p[1] - side.a[1]) * t[1];
  // it may not begin in the middle of a door
  if (floor.walls.some((w) => { if (!faceOf(floor, side.room).walls.has(w.id)) return false; const sm = wallSamples(w, nodes); return (w.openings || []).some((o) => { const g = openingSpan(o, sm); return !isPane(o) && O.near.some((p) => len(p, g.mid) < g.width / 2 + 0.12); }); })) return { error: 'There is a door in the way.' };
  // windows that would look into it go, and glass becomes a wall
  for (const id of side.walls) { const w = floor.walls.find((q) => q.id === id), sm = wallSamples(w, nodes); w.openings = (w.openings || []).filter((o) => { if (!isPane(o)) return true; const g = openingSpan(o, sm), [p, q] = [along(g.p0), along(g.p1)].sort((x, y) => x - y); return q < O.on[0] + 0.02 || p > O.on[1] - 0.02; }); }
  const host = floor.rooms.find((r) => r.id === side.room), like = ask.dress || floor.rooms.find((r) => r.id === ask.like) || plan.floors.flatMap((f) => f.rooms).find((r) => r.id === ask.like) || host, paint = floor.walls.find((w) => w.id === side.walls[0])?.style, style = { ...DEFAULT_WALL_STYLE, color: paint?.color || DEFAULT_WALL_STYLE.color, width: paint?.width || 1, dash: shape === 'cave' ? 'rough' : ['dashed', 'dotted'].includes(paint?.dash) ? paint.dash : 'solid' };
  for (const [p, q, c = null] of O.walls) addWall(floor, p, q, { c, style }); refreshFloor(floor, like.floor);
  const face = roomFaceAt(floor._faces, O.at), room = face && floor.rooms.find((r) => r.id === face.roomId); if (!room || plan0.floors.some((f) => f.rooms.some((r) => r.id === room.id))) return { error: 'The walls of the new room did not close.' };
  const had = new Set(plan0.floors.flatMap((f) => f.rooms.map((r) => r.id))), gaps = floor.rooms.filter((r) => r !== room && !had.has(r.id)); for (const q of gaps) { const big = (faceOf(floor, q.id)?.area || 0) * M * M > 6; Object.assign(q, { name: big ? newName(plan, 'Courtyard') : '', ...(big ? { open: true } : { void: true }) }); } // what is left closed in between them
  room.name = ask.name?.trim() || newName(plan, K.name); room.floor = like.floor; if (like.floor_color) room.floor_color = like.floor_color; if (K.key === 'garden' && !['space', 'marble', 'deep', 'ice', 'eastern'].includes(S.fam)) { room.floor = 'grass'; delete room.floor_color; }
  room.look = lookFor(type, like, S, K.key); if (!Object.keys(room.look).length) delete room.look; room.set = K.key;
  const high = highOf(type, room);
  // ── the walls it shares ──
  for (const w of floor.walls) if (face.walls.has(w.id) && facesWith(floor, w.id).length > 1) { w.openings = (w.openings || []).filter((o) => !isPane(o)); if (w.style.dash === 'glass' || w.style.finish === 'glass') w.style = { ...w.style, dash: 'solid', finish: '' }; }
  const joined = joinUp(plan, floor, type, S, side.room, room.id, { want: ask.door === undefined ? null : [side.a[0] + t[0] * (side.long / 2 + ask.door), side.a[1] + t[1] * (side.long / 2 + ask.door)], slim: ask.slim }); if (!joined) return { error: 'There is no space for a door between the two.' };
  // the way in from outside, if that was the door it now has
  const outer = () => floor.walls.filter((w) => face.walls.has(w.id) && facesWith(floor, w.id).length === 1), way = (w) => (w.openings || []).some((o) => !isPane(o)), far = (w) => { const sm = wallSamples(w, nodeMap(floor)), m = sm[Math.floor(sm.length / 2)], p = w.c ? m : [(sm[0][0] + sm[sm.length - 1][0]) / 2, (sm[0][1] + sm[sm.length - 1][1]) / 2]; return (p[0] - side.mid[0]) * side.n[0] + (p[1] - side.mid[1]) * side.n[1]; };
  if (joined.had && S.fam !== 'space' && !floor.walls.some((w) => facesWith(floor, w.id).length === 1 && way(w))) { const w = outer().sort((a, b) => far(b) - far(a))[0], o = openingOf(S, 'door', M, high), L = w && wallLength(wallSamples(w, nodeMap(floor))); if (w && L * M > 0.8) (w.openings ||= []).push({ ...o, width: Math.min(o.width || openingKind(o.kind).width / M, L - 0.12), t: 0.5 }); }
  // ── windows in the walls outside ──
  if (S.win && K.windows) {
    const wide = (S.win[1].width || 1) / M, pick = [], n2 = nodeMap(floor);
    for (const w of outer().filter((q) => !way(q))) { const sm = wallSamples(w, n2), L = wallLength(sm), k = w.c ? (L > wide * 1.15 ? 1 : 0) : Math.floor((L - 0.5 / M + 0.8 / M) / (wide + 0.9 / M)); for (let i = 0; i < Math.min(3, k); i++) pick.push({ w, sm, s: (L * (i + 0.5)) / Math.min(3, k), far: far(w) - Math.abs((i + 0.5) / Math.min(3, k) - 0.5) * 0.5 - i * 0.001 }); }
    for (const q of pick.sort((a, b) => b.far - a.far).slice(0, K.windows)) (q.w.openings ||= []).push({ ...openingOf(S, 'win', M, high), t: tAtS(q.sm, q.s) });
  }
  if (!ask.bare) fitOut(floor, room, type, K.list, { M, H: high, from: S.from });
  if (!stillWhole(plan0, plan, floor.id, type)) return { error: 'There is something in the way.' };
  const [dx, dy] = growToFit(plan); return { plan, gaps: gaps.length, floor: floor.id, room: room.id, door: joined.door, blocked: joined.blocked, moved: joined.moved || 0, shift: [dx, dy] };
}
// Puts a door in the wall two rooms share, unless there is one: → { door: its id, blocked: what stands before it } or null
//   want: about where, and with slim (how wide it can be, in metres) just there · S: the style
function joinUp(plan, floor, type, S, a, b, { want = null, slim = 0 } = {}) {
  const M = metresOf(plan), nodes = nodeMap(floor), shared = floor.walls.filter((w) => { const q = facesWith(floor, w.id).map((x) => x.roomId); return q.includes(a) && q.includes(b); }), had = shared.flatMap((w) => { const sm = wallSamples(w, nodes); return (w.openings || []).filter((o) => !isPane(o)).map((o) => ({ id: o.id, far: want ? len(openingSpan(o, sm).mid, want) : 0 })); }).sort((p, q) => p.far - q.far)[0]; if (had) return { door: had.id, blocked: [], had: true };
  const high = Math.min(...[a, b].map((id) => highOf(type, floor.rooms.find((r) => r.id === id)))), D = openingOf(S, 'door', M, high), usual = Math.min(D.width || openingKind(D.kind).width / M, slim ? slim / M : 9), list = [], here = [a, b].flatMap((id) => roomItems(floor, floor.rooms.find((r) => r.id === id))).filter((it) => it.kind !== 'rug' && !it.d3?.up && !(it.d3?.k && (it.d3.t || 0) < 0.05) && !(it.d3?.y > 1.9));
  for (const w of shared) { const sm = wallSamples(w, nodes), L = wallLength(sm), width = Math.min(usual, L - 0.12); if (width * M < 0.62) continue; const lo = width / 2 + 0.05, hi = L - lo; for (let s = lo; s <= hi + 1e-6; s += Math.max(0.05, (hi - lo) / 40 || 1)) { const g = openingSpan({ t: tAtS(sm, s), width }, sm), door = boxOf({ x: g.mid[0], y: g.mid[1], w: width + 0.1, h: 2, rot: (Math.atan2(g.p1[1] - g.p0[1], g.p1[0] - g.p0[0]) * 180) / Math.PI }), before = here.filter((it) => hits(boxOf(it), door)); list.push({ w, sm, s, width, before, off: (want ? len(g.mid, want) : Math.abs(s - L / 2) + (6 - Math.min(6, L)) * 0.2) + before.length * (slim ? 0.05 : 1.6) + (usual - width) * 3 }); } }
  const best = list.sort((p, q) => p.off - q.off)[0]; if (!best) return null; const o = { ...D, width: r3(best.width), t: tAtS(best.sm, best.s) }; (best.w.openings ||= []).push(o); let before = best.before.map((it) => it.id); for (const id of [a, b]) before = stepAside(floor, floor.rooms.find((r) => r.id === id), type, before, M);
  return { door: o.id, blocked: before, moved: best.before.length - before.length };
}
// The door to come into a room by, from another one: the one between them, or else any it has
export const wayInto = (floor, id, from = '') => { const ways = floor ? waysFrom(floor, id) : []; return (ways.find((w) => w.to.id === from) || ways[0])?.id || floor?.walls.filter((w) => faceOf(floor, id)?.walls.has(w.id)).flatMap((w) => w.openings || []).find((o) => !isPane(o))?.id || ''; };
// The doors of a room into others: [{ id, o: the opening, wall, at: [x, y], to: the room behind it }]
export function waysFrom(floor, id) {
  const nodes = nodeMap(floor); return floor.walls.flatMap((w) => { const q = facesWith(floor, w.id).map((x) => x.roomId); if (!q.includes(id) || q.length < 2) return []; const to = floor.rooms.find((r) => r.id === q.find((x) => x !== id)), sm = wallSamples(w, nodes); return !to || to.void ? [] : (w.openings || []).filter((o) => !isPane(o)).map((o) => ({ id: o.id, o, wall: w.id, at: openingSpan(o, sm).mid.slice(0, 2), to })); });
}
export const boxOfRoom = (floor, id) => { const p = faceOf(floor, id)?.poly || [[0, 0], [1, 1]], xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
export const doorAt = (floor, id) => { for (const w of floor.walls) for (const o of w.openings || []) if (o.id === id) return { id, wall: w.id, at: openingSpan(o, wallSamples(w, nodeMap(floor))).mid.slice(0, 2) }; return null; };
// The rooms that touch this one with no door between
export const besideOf = (floor, id) => { const out = new Map(); for (const w of floor.walls) { const q = facesWith(floor, w.id).map((x) => x.roomId); if (q.length > 1 && q.includes(id)) { const to = q.find((x) => x !== id), way = (w.openings || []).some((o) => !isPane(o)) || w.style?.dash === 'none'; out.set(to, out.get(to) || way); } } return out; };
export function joinRooms(plan0, floorId, type, kit, a, b) { const plan = clonePlan(plan0), floor = plan.floors.find((f) => f.id === floorId), done = joinUp(plan, floor, type, styleFor(kit, type), a, b); return done ? { plan, ...done } : { error: 'There is no space for a door between them.' }; }

// ── changing them ──
// Takes a room out. Walls it shares stay, without the doors that led into it (unless that would leave a room with no way in, or it is `stay`: the door a control room always has).
export function removeRoom(plan0, floorId, id, stay = '') {
  const plan = clonePlan(plan0), floor = plan.floors.find((f) => f.id === floorId), room = floor?.rooms.find((r) => r.id === id); if (!room) return { error: 'That room is no longer there.' };
  const gone = new Set(roomItems(floor, room).map((it) => it.id)), shared = floor.walls.filter((w) => { const q = facesWith(floor, w.id).map((x) => x.roomId); return q.length > 1 && q.includes(id); }), left = (r) => floor.walls.filter((w) => faceOf(floor, r)?.walls.has(w.id) && !shared.includes(w)).some((w) => (w.openings || []).some((o) => !isPane(o)));
  for (const w of shared) { const to = facesWith(floor, w.id).map((x) => x.roomId).find((x) => x !== id); if (left(to)) w.openings = (w.openings || []).filter((o) => isPane(o) || o.id === stay); }
  const wet = new Set(poolsIn(floor, new Set([id]))); floor.pools = (floor.pools || []).filter((p) => !wet.has(p));
  deleteRoomWalls(floor, room, floor._faces); floor.items = floor.items.filter((it) => !gone.has(it.id)); floor.rooms = floor.rooms.filter((r) => r.id !== id); refreshFloor(floor, room.floor); return { plan };
}
// What stands in a room, put in anew: another kind of room, or the same again
export function furnishAs(plan0, floorId, type, kit, id, key) {
  const plan = clonePlan(plan0), floor = plan.floors.find((f) => f.id === floorId), room = floor?.rooms.find((r) => r.id === id); if (!room) return { error: 'That room is no longer there.' };
  const S = styleFor(kit, type), K = kindOf(S, key), was = kindOf(S, room.set || 'empty'), gone = new Set(roomItems(floor, room).filter((it) => !it.to).map((it) => it.id)); floor.items = floor.items.filter((it) => !gone.has(it.id));
  if (!room.name || room.name.replace(/ \d+$/, '') === was.name || /^Room \d+$/.test(room.name)) { room.name = ''; room.name = newName(plan, K.name); } room.set = K.key; fitOut(floor, room, type, K.list, { M: metresOf(plan), H: highOf(type, room), from: S.from }); return { plan };
}
// Moves one straight outside wall of a room in or out (squares), when nothing is in the way
export function pushSide(plan0, floorId, sideId, by) {
  const plan = clonePlan(plan0), floor = plan.floors.find((f) => f.id === floorId), side = sidesOf(plan, floor).find((s) => s.id === sideId); if (!side || side.bent) return { error: 'That wall can’t be moved.' };
  const set = new Set(side.walls), ids = [...new Set(floor.walls.filter((w) => set.has(w.id)).flatMap((w) => [w.a, w.b]))], nodes = nodeMap(floor), n = side.n, area = faceOf(floor, side.room).area, M = metresOf(plan);
  for (const w of floor.walls) { if (set.has(w.id) || (!ids.includes(w.a) && !ids.includes(w.b))) continue; const [p, q] = ids.includes(w.a) ? [nodes.get(w.a), nodes.get(w.b)] : [nodes.get(w.b), nodes.get(w.a)], L = Math.hypot(q.x - p.x, q.y - p.y) || 1, k = ((q.x - p.x) * n[0] + (q.y - p.y) * n[1]) / L; if (w.c || k > -0.999) return { error: 'The walls beside it aren’t straight, so this one is best moved on the full floorplan.' }; if (by < 0 && L + by < 1.4 / M) return { error: 'That is as small as it can be.' }; if (by < 0) for (const o of w.openings || []) { const sm = wallSamples(w, nodes), s = sAtT(sm, o.t), far = ids.includes(w.a) ? s : wallLength(sm) - s; if (far - (o.width || 1) / 2 < -by) return { error: 'There is a door or window in the way.' }; } }
  const other = floor.rooms.length, keep = new Map(); for (const w of floor.walls) if (!set.has(w.id) && w.openings?.length && (ids.includes(w.a) || ids.includes(w.b))) { const sm = wallSamples(w, nodes), start = ids.includes(w.a); keep.set(w, w.openings.map((o) => [o, start ? wallLength(sm) - sAtT(sm, o.t) : sAtT(sm, o.t), start])); }
  if (by > 0) { const t = [(side.b[0] - side.a[0]) / side.long, (side.b[1] - side.a[1]) / side.long], O = { poly: [side.a, [side.a[0] + n[0] * by, side.a[1] + n[1] * by], [side.b[0] + n[0] * by, side.b[1] + n[1] * by], side.b], at: [side.mid[0] + n[0] * by * 0.5, side.mid[1] + n[1] * by * 0.5], bulge: 0 }; void t; if (!isFree(floor, side, O)) return { error: 'There is something in the way.' }; }
  const room = floor.rooms.find((r) => r.id === side.room), mine = roomItems(floor, room); moveNodes(floor, ids, n[0] * by, n[1] * by); const after = nodeMap(floor); for (const [w, list] of keep) { const sm = wallSamples(w, after), L = wallLength(sm); for (const [o, s, start] of list) o.t = tAtS(sm, start ? L - s : s); } // (doors in the walls that got longer stay where they were)
  if (by < 0) for (const it of mine) { const reach = Math.abs(Math.cos(((it.rot || 0) * Math.PI) / 180) * n[0] + Math.sin(((it.rot || 0) * Math.PI) / 180) * n[1]), half = ((it.w || 1) * reach + (it.h || 1) * Math.sqrt(Math.max(0, 1 - reach * reach))) / 2, over = (it.x - side.a[0]) * n[0] + (it.y - side.a[1]) * n[1] + half - by * -1 * -1 + 0.16; if (over > 0) { it.x = r3(it.x - n[0] * over); it.y = r3(it.y - n[1] * over); } } // what stood against it comes along
  refreshFloor(floor, room.floor); if (floor.rooms.length !== other || !faceOf(floor, room.id)) return { error: 'That would open the room up.' }; void area; if (!comesBack(plan, floorId)) return { error: 'There is something in the way.' }; const shift = growToFit(plan); return { plan, shift };
}
// Every added room in another style: walls, floors, ceilings, doors, windows and colours, and the furniture too if asked
//   like: the id of the room the look comes from · keep: ids of rooms to leave alone
export function restyle(plan0, type, kit, { like, look, floor: ground, colour, keep = [], furnish = false }) {
  const plan = clonePlan(plan0), S = styleFor(kit, type), M = metresOf(plan); plan.kit = kit; const model = plan.floors.flatMap((f) => f.rooms).find((r) => r.id === like); if (model && look) { model.look = look; model.floor = ground; if (colour) model.floor_color = colour; else delete model.floor_color; }
  for (const f of plan.floors) {
    const mine = f.rooms.filter((r) => r.set && !keep.includes(r.id) && r.id !== like); if (!mine.length) continue; const ids = new Set(mine.map((r) => r.id));
    for (const r of mine) { r.look = lookFor(type, model, { ...S, shape: f.walls.some((w) => faceOf(f, r.id)?.walls.has(w.id) && w.c) ? 'round' : 'box' }, r.set); if (r.floor !== 'grass') { r.floor = model.floor; if (model.floor_color) r.floor_color = model.floor_color; else delete r.floor_color; } }
    for (const w of f.walls) { const on = facesWith(f, w.id).filter((q) => ids.has(q.roomId)); if (!on.length) continue; const high = Math.min(...on.map((q) => highOf(type, f.rooms.find((r) => r.id === q.roomId)))); w.openings = (w.openings || []).flatMap((o) => { const pane = isPane(o), which = pane ? 'win' : 'door'; if (pane && !S.win) return []; const next = openingOf(S, which, M, high); return [{ ...next, id: o.id, t: o.t, ...(o.link ? { link: o.link } : {}), width: Math.min(next.width || o.width || 1, wallLength(wallSamples(w, nodeMap(f))) * 0.92) }]; }); }
    if (furnish) for (const r of mine) { const gone = new Set(roomItems(f, r).filter((it) => !it.to).map((it) => it.id)); f.items = f.items.filter((it) => !gone.has(it.id)); fitOut(f, r, type, kindOf(S, r.set).list, { M, H: highOf(type, r), from: S.from }); }
  }
  return { plan };
}
