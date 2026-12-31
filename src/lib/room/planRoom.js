import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createPortals } from '@/lib/room/portal';
import { FLOOR_MATERIALS, formEdges, formOutline, formStops, glassWalls, isShip, openingBase, openingForm, openingGaps, openingHeights, openingKind, wallSamples } from '@/lib/floorplan';
import { inPoly } from '@/lib/floorplanGeom';
import { linkDirs } from '@/lib/floorplanItems';
import { isPathed, openingsOf, runsOf } from '@/lib/stairs';
import { ground } from './ancientArt';
import { usualColours } from '@/lib/landscape/planBuilding';
import { createYear, snowCover } from '@/lib/landscape/yearLook';
import { createFall } from '@/lib/landscape/leafFall';
import { vehicleOf } from '@/lib/vehicles';
import { acrossFrom, furnish, givesLight, overlaps, roofsOf, seeInto } from './beyond';
import { stairsOf } from './planSync';
import { outerWalls, wallFinder } from './outerWalls';
import { caveRock, caveRoof, isCaveRoom } from './cave';
import { Builder, platingTexture, seeded } from './builder';
import { bar, buildEnds, buildRibs, buildRoof, buildShell, buildWall, foldsAlong, roofCurve, unwrapShell } from './greenhouse';
import { createFurniture, createStations, hitsOf } from './furniture';
import { marbleStone, texture, weave, woodGrain } from './officeArt';
import { storeysOf } from './storeys';
import { ARC, ARCHED_HOMES, doorHue, doorParts, openingShape } from '@/lib/doors';
import { fitStairs } from '@/lib/stairsFit';
import { FENCE_CLEAR, fenceHue, fenceOf, isFence, outerOf, stoneHome } from '@/lib/fences';
import { buildFence } from './fenceMesh';
import { fenceEnds, gapsFrom } from '@/lib/fenceEnds';
import { THICK, hangs, highOf, letsSky, metresOf, planDesign, shapeOf, stained } from './planLook';
import { lookOver, roofOver } from './sharedRoof';
import { planking } from './seaArt';
import { ashlar, flagstones } from './towerArt';
import { cobbles, furrows, hayEarth, strawBed } from './barnArt';
import { adobe, bandedPaint, chevronStone, concrete, fittedStone, mosaicFloor, stucco, tatami, zellige } from './worldArt';
import { barsOf } from '@/lib/windowBars';
import { drape, tentRoof } from './cloth';
import { berthUp, isBerth } from '@/lib/docks';
import { poolBox, poolMiddle } from '@/lib/pools';
import { digsOf } from './digs';
import { buildPools, inRing, poolRing } from './poolBuild';
import { dressDeck, landing, shoreOf, underside } from './dockRoom';
import { windowGlass } from '@/lib/grain/glass';
import { AWAY, Grime } from '@/lib/grain/grime';

// A room of a floorplan to stand in, with the plan's own walls, doors and
// windows at their true size. Metres about the middle of the room; north is −z.
const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const PASS = { door: 2.1, double: 2.3, arch: 2.5, secret: 2.1, gate: 3.1 }; // ways through, and how high they are
const ARCHED = ARCHED_HOMES;
const noise = (x, y, z) => { const s = Math.sin(x * 1.7 + z * 0.9 + 1) * Math.cos(y * 1.9 - x * 0.6) + Math.sin(z * 2.3 - y * 1.1) * 0.6 + Math.sin(x * 3.3 + y * 4.1 + z * 2.7) * 0.5 + Math.sin(x * 4.1 - z * 5.3 + y * 5.7) * 0.25; return clamp(0.5 + s * 0.24, 0, 1); };

// ── the plan's walls round one face, in metres, moved in by half their thickness ──
//   at(x, y): plan → metres · → { edges, inner: [[x, z]…], walls: [{ w, he, len, gaps, at(u, off), segs }] }
function loopOf(hes, ctx) {
  const { nodes, M, at, half } = ctx, walls = [], edges = [];
  for (const he of hes) {
    const w = he.wall, sm = wallSamples(w, nodes); if (sm.length < 2) continue; const fwd = he.from === w.a, L = sm[sm.length - 1][3] * M; if (L < 0.01) continue;
    const pts = sm.map((q) => ({ p: at(q[0], q[1]), u: q[3] * M })); if (!fwd) { pts.reverse(); for (const q of pts) q.u = L - q.u; }
    const wall = { w, he, len: L, h: half(w, he), segs: [], dash: w.style?.dash || 'solid' };
    wall.gaps = openingGaps(w, sm).map(({ o, s0, s1 }) => ({ o, kind: openingBase(o.kind), v: openingKind(o.kind), rev: !fwd, far: fwd !== !(o.flip & 2), /* hinged at its u1 end */ u0: fwd ? s0 * M : L - s1 * M, u1: fwd ? s1 * M : L - s0 * M })).sort((a, b) => a.u0 - b.u0);
    for (let i = 1; i < pts.length; i++) { const [x0, z0] = pts[i - 1].p, [x1, z1] = pts[i].p, l = Math.hypot(x1 - x0, z1 - z0); if (l < 1e-4) continue; const e = { wall, p: [x0, z0], q: [x1, z1], d: [(x1 - x0) / l, (z1 - z0) / l], n: [-(z1 - z0) / l, (x1 - x0) / l], u0: pts[i - 1].u, u1: pts[i].u }; wall.segs.push(e); edges.push(e); }
    // a point of the wall `u` metres along it, `off` metres towards the room from its middle
    wall.normal = (u) => { const S = wall.segs, i = S.findIndex((e) => u <= e.u1 + 1e-6), e = S[i < 0 ? S.length - 1 : i]; if (S.length === 1) return e.n; const j = i < 0 ? S.length - 1 : i, t = clamp((u - e.u0) / (e.u1 - e.u0), 0, 1), o = S[t > 0.5 ? Math.min(S.length - 1, j + 1) : Math.max(0, j - 1)], k = Math.abs(t - 0.5), x = lerp(e.n[0], o.n[0], k), z = lerp(e.n[1], o.n[1], k), l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
    wall.at = (u, off = 0) => { const S = wall.segs, e = S.find((q) => u <= q.u1 + 1e-6) || S[S.length - 1], t = (u - e.u0) / (e.u1 - e.u0), n = wall.normal(u); return [lerp(e.p[0], e.q[0], t) + n[0] * off, lerp(e.p[1], e.q[1], t) + n[1] * off]; };
    wall.from = 0; wall.to = L; // what of it can be seen from this side: less where another wall comes in at a sharp angle
    walls.push(wall);
  }
  // Where the faces of two walls that share a corner cross, going back from it along one side and on along the other. The
  // pieces of wall next to the corner may be shorter than a wall is thick, so it looks past them.
  // (Only where they close in on each other: between two curved wings they may also cross where the gap opens again.)
  // → { p, a, b: the walls that cross there, ua, ub: how far along each, i0, i1: which they are, counted on past the last: what is between can't be seen at all }
  const crossing = (a, b) => {
    const n = walls.length, ia = walls.indexOf(a), ib = walls.indexOf(b), far = Math.max(3, a.h * 12), ok = (w) => w.h > 0.01 && !ctx.glass?.has(w.w.id), back = [], on = []; let best = null;
    for (let i = 0, d = 0; i < n - 1 && d < far; i++) { const w = walls[(ia - i + n) % n]; if (w === b || !ok(w)) break; const us = [w.len, ...w.segs.map((e) => e.u0).reverse()]; for (let k = 1; k < us.length; k++) back.push({ w, i, u: us[k - 1], v: us[k], d: d + w.len - us[k - 1], p: w.at(us[k - 1], w.h), q: w.at(us[k], w.h) }); d += w.len; }
    for (let i = 0, d = 0; i < n - 1 && d < far; i++) { const w = walls[(ib + i) % n]; if (w === a || !ok(w)) break; const us = [0, ...w.segs.map((e) => e.u1)]; for (let k = 1; k < us.length; k++) on.push({ w, i, u: us[k - 1], v: us[k], d: d + us[k - 1], p: w.at(us[k - 1], w.h), q: w.at(us[k], w.h) }); d += w.len; }
    for (const s of back) for (const t of on) {
      if (s.w === t.w || (best && s.d + t.d > best.d)) continue; const dx = s.q[0] - s.p[0], dz = s.q[1] - s.p[1], ex = t.q[0] - t.p[0], ez = t.q[1] - t.p[1], det = dx * ez - dz * ex; if (det > -1e-9) continue;
      const k = ((t.p[0] - s.p[0]) * ez - (t.p[1] - s.p[1]) * ex) / det, m = ((t.p[0] - s.p[0]) * dz - (t.p[1] - s.p[1]) * dx) / det; if (k < 0 || k > 1 || m < 0 || m > 1) continue;
      best = { d: s.d + t.d, p: [s.p[0] + dx * k, s.p[1] + dz * k], a: s.w, b: t.w, ua: lerp(s.u, s.v, k), ub: lerp(t.u, t.v, m), na: s.i, nb: t.i };
    }
    const i0 = ia - (best?.na || 0), i1 = (ib > ia ? ib : ib + n) + (best?.nb || 0); return best && i1 - i0 < n ? { ...best, i0, i1, from: i0 + best.ua / best.a.len, to: i1 + best.ub / best.b.len } : null; // from … to: how far round the walls, counted in walls, nothing is seen
  }, cuts = [];
  const caps = [], ends = [], inner = [], N = edges.length, thin = (w) => w.dash === 'none' || w.dash === 'fence', flimsy = (w) => thin(w) || ctx.glass?.has(w.w.id);
  for (let i = 0; i < N; i++) {
    const a = edges[i], b = edges[(i + 1) % N], P = a.q, ha = a.wall.h, hb = b.wall.h, cross = a.d[0] * b.d[1] - a.d[1] * b.d[0], dot = a.d[0] * b.d[0] + a.d[1] * b.d[1], A = [P[0] + a.n[0] * ha, P[1] + a.n[1] * ha], B = [P[0] + b.n[0] * hb, P[1] + b.n[1] * hb], pokes = b.d[0] * a.n[0] + b.d[1] * a.n[1] < 0;
    if (a.wall !== b.wall) a.wall.nook1 = b.wall.nook0 = b.d[0] * a.n[0] + b.d[1] * a.n[1] > 0.17 && !thin(a.wall) && !thin(b.wall); /* (a corner one could stand in) */ let two = false, cap = false; const sharp = a.wall.w !== b.wall.w && !pokes && dot < 0.5 && a.wall.h > 0.01 && b.wall.h > 0.01 && !ctx.glass?.has(a.wall.w.id) && !ctx.glass?.has(b.wall.w.id) && (a.wall.segs.length > 1 || b.wall.segs.length > 1 || dot < -0.8 || Math.min(a.wall.len / ha, b.wall.len / hb) < 2.5) ? crossing(a.wall, b.wall) : null; if (dot > -0.6 && (a.wall !== b.wall || (a === a.wall.segs[a.wall.segs.length - 1] && b === a.wall.segs[0])) && ctx.glass?.has(a.wall.w.id) && ctx.glass.has(b.wall.w.id)) { const k = 1 / (1 + dot), only = !ctx.busy?.has(b.wall.he.from) ? 1 : 0; const u = (b.n[0] * a.d[0] + b.n[1] * a.d[1]) * k, v = (a.n[0] * b.d[0] + a.n[1] * b.d[1]) * k; a.wall.m1 = [u, u * only]; b.wall.m0 = [v, v * only]; } // where two walls of glass meet, what they stand on is cut to fit
    if (a.wall === b.wall) { const x = a.n[0] + b.n[0], z = a.n[1] + b.n[1], l = Math.hypot(x, z) || 1, k = ha / Math.max(0.3, l / 2); a.B = b.A = [P[0] + (x / l) * k, P[1] + (z / l) * k]; } else if (sharp) { a.B = b.A = sharp.p; cuts.push(sharp); } else if (Math.abs(cross) < 0.05 && dot > 0) { if (Math.abs(ha - hb) < 0.005) a.B = b.A = A; else { two = cap = true; } } else if (dot < -0.985) { const e = Math.min(ha, hb); A[0] += a.d[0] * e; A[1] += a.d[1] * e; B[0] += a.d[0] * e; B[1] += a.d[1] * e; two = cap = true; } else {
      const det = a.n[0] * b.n[1] - a.n[1] * b.n[0], x = (ha * b.n[1] - hb * a.n[1]) / det, z = (hb * a.n[0] - ha * b.n[0]) / det; if (Math.hypot(x, z) > 4 * Math.max(ha, hb, 0.02)) { two = true; cap = pokes; } else a.B = b.A = [P[0] + x, P[1] + z];
    }
    if (!two && a.wall !== b.wall && dot > 0.3) { const x = a.n[0] + b.n[0], z = a.n[1] + b.n[1], l = Math.hypot(x, z) || 1; a.wall.n1 = b.wall.n0 = [x / l, z / l]; a.wall.next = b.wall; b.wall.prev = a.wall; } // which way rock bulges where two walls meet
    if (two) { a.B = A; b.A = B; if (cap) { const l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1; caps.push({ A, B, n: [-(B[1] - A[1]) / l, (B[0] - A[0]) / l], wall: flimsy(a.wall) || (!flimsy(b.wall) && hb > ha) ? b.wall : a.wall }); } if (flimsy(a.wall) !== flimsy(b.wall)) { const open = flimsy(a.wall) ? a : b, C = open === a ? A : B, l = b.d; for (const s of [1, -1]) ends.push({ A: C, B: P, n: [l[0] * s, l[1] * s], wall: open === a ? b.wall : a.wall }); } } // and on to the middle, where the other side's own begins
    else if (a.wall !== b.wall && flimsy(a.wall) !== flimsy(b.wall)) { const open = flimsy(a.wall) ? a : b, C = a.B, wall = open === a ? b.wall : a.wall; if (Math.hypot(C[0] - P[0], C[1] - P[1]) > 0.01) for (const s of open.wall.dash === 'none' ? [-1] : [1, -1]) ends.push({ A: C, B: P, n: [open.n[0] * s, open.n[1] * s], wall }); } // the end of a wall, seen from past the opening, or over a fence from both sides
  }
  // Between two wings that stand closer than their walls are thick, the cuts of two corners may run into each other: then
  // nothing is seen of what is between them, and the walls on either side of both cross instead.
  for (let t = 0, W = walls.length, again = cuts.length > 1; again && t < 40; t++) {
    again = false; for (const x of cuts) for (const y of cuts) {
      if (again || x === y) continue; const s = [0, W, -W].find((q) => y.from + q >= x.from - 1e-6 && y.from + q < x.to - 1e-6); if (s == null) continue;
      const hit = y.to + s > x.to + 1e-6 && x.a !== y.b ? crossing(x.a, y.b) : null; cuts.splice(0, cuts.length, ...cuts.filter((q) => q !== y && (q !== x || !hit)), ...(hit ? [hit] : [])); again = true;
    }
  }
  for (const { p, a, b, ua, ub, i0, i1 } of cuts) { a.to = Math.min(a.to, ua); b.from = Math.max(b.from, ub); for (const e of a.segs) { if (e.u1 > ua) e.B = p; if (e.u0 > ua - 1e-6) e.A = p; } for (const e of b.segs) { if (e.u0 < ub) e.A = p; if (e.u1 < ub + 1e-6) e.B = p; } for (let i = i0 + 1; i < i1; i++) { const w = walls[(i + walls.length * 2) % walls.length]; w.from = w.to = w.len; for (const e of w.segs) e.A = e.B = p; } }
  if (cuts.length) edges.splice(0, edges.length, ...edges.filter((e) => Math.hypot(e.B[0] - e.A[0], e.B[1] - e.A[1]) > 1e-4));
  for (const e of edges) { inner.push(e.A); if (Math.hypot(e.B[0] - e.A[0], e.B[1] - e.A[1]) > 1e-4) inner.push(e.B); }
  return { edges, walls, caps, ends, inner };
}

const segNear = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1) : 0, px = a[0] + dx * t, pz = a[1] + dz * t; return { d: Math.hypot(x - px, z - pz), x: px, z: pz }; };
// The inside of a face as rings of points: { rings, inside(x, z), near(x, z) → { d, x, z, n, e } }
function areaOf(loops) {
  const rings = loops.map((l) => l.inner), edges = loops.flatMap((l) => [...l.edges.map((e) => ({ A: e.A, B: e.B, n: e.n, e })), ...l.caps]);
  const inside = (x, z) => inPoly([x, z], rings[0]) && !rings.slice(1).some((r) => inPoly([x, z], r));
  const near = (x, z, ok = () => true) => { let best = null; for (const q of edges) { if (!ok(q)) continue; const h = segNear(x, z, q.A, q.B); if (!best || h.d < best.d) best = { ...h, n: q.n, e: q.e, wall: q.e?.wall || q.wall }; } return best; };
  return { rings, edges, inside, near };
}

const measureFace = (face, at, back) => ({ back, area: { rings: [face.poly.map((p) => at(...p))], inside: (x, z) => inPoly(back(x, z), face.poly) } });
// One floor's walls and rooms, measured from the middle of a room. roomOf: the room a face belongs to, and round a building
// that stands in the middle of a yard, that yard
function floorOf(floor, type, M, at) {
  const nodes = new Map(floor.nodes.map((n) => [n.id, n])), byId = new Map(floor.rooms.map((r) => [r.id, r])), host = new Map((floor._faces?.rooms || []).flatMap((f) => (f.holes || []).map((h) => [h, f])));
  const roomOf = (f) => { const q = f?.roomId ? f : host.get(f); return (q?.roomId && byId.get(q.roomId)) || null; }, roofed = (r) => !!r && !r.open;
  const thick = THICK[type] || 0.35, glass = glassWalls(floor), half = (w, he) => { const d = w.style?.dash; if (d === 'none') return 0.004; if (d === 'fence') return fenceOf(w.style).thick / 2; if (glass.has(w.id)) return 0.06; const one = roofed(roomOf(he.face)), two = roofed(roomOf(he.twin?.face)); if (one !== two) return one ? 0.1 : Math.max(0.1, thick - 0.1); /* an outer wall: the drawn line is its inside face, so the room keeps the size it was drawn */ return (one ? Math.min(thick, 0.2) : 0.24) / 2; };
  const ends = {}; for (const w of floor.walls) for (const n of [w.a, w.b]) ends[n] = (ends[n] || 0) + 1; const busy = new Set(Object.keys(ends).filter((n) => ends[n] > 2)); // busy: where more than two walls meet
  // how much of a fence is left out at its two ends, where it meets walls
  let sides = null; const samples = (w) => wallSamples(w, nodes), way = (o, node) => { const s = samples(o); if (s.length < 2) return null; const [p, q] = o.a === node ? [s[0], s[1]] : [s[s.length - 1], s[s.length - 2]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return l ? [(q[0] - p[0]) / l, (q[1] - p[1]) / l] : null; };
  const endsOf = (w, at2, len) => {
    if (!sides) { sides = new Map(); for (const f of floor._faces?.rooms || []) for (const he of [...f.hes, ...(f.holes || []).flatMap((h) => h.hes)]) for (const q of [he, he.twin]) if (q) sides.set(`${q.wall.id}|${q.from}`, q); }
    const s = samples(w); if (s.length < 2) return [0, 0]; let node = w.a; // the room a side of a wall faces lies on the left of the way it runs
    return fenceEnds(w, s, floor.walls, { at: at2, len, way: (o, n) => { node = n; return way(o, n); }, half: (o, left) => { const q = sides.get(`${o.id}|${node}`); const h = half(o, (left ? q : q?.twin) || { face: null, twin: q }); return type === 'cave' || o.style?.dash === 'rough' || o.style?.finish === 'rock' ? Math.max(0, h - 0.2) : h; } }); // (rock is hollowed out here and there)
  };
  return { floor, roomOf, roofed, glass, ctx: { nodes, M, at, half, glass, busy, endsOf } };
}
// How high a room is, and its doors and windows: see withRoof
function highIn(floor, face, room, type, M) {
  const G = room.open ? null : roofOver(floor, room.id); if (G && G.host !== room) { const { usual, H } = highIn(floor, G.hostFace, G.host, type, M); return { kind: isCaveRoom(floor, room, type) ? 'cave' : type, usual, H, tall: Math.min(1.7, highOf(type, null) / 2.8) }; } // (under the ceiling of the room round it)
  const kind = isCaveRoom(floor, room, type) ? 'cave' : type, usual = kind === 'cave' ? Math.round(clamp(3 + (Math.sqrt(face.area) * M - 6) * 0.17, 3, 6.5) * 10) / 10 : highOf(type, null), H = room.open ? 3 : room.look?.high > 0 ? room.look.high : usual;
  return { kind, usual, H, tall: Math.min(1.7, (room.look?.high > 0 ? H : highOf(type, null)) / 2.8) }; // the building's doors and windows, the same from both sides
}

// Where things are in a room, without drawing it: for the furniture and the way in.
export function measureRoom(plan, floor, roomId, type) {
  const faces = floor._faces, face = faces?.rooms.find((f) => f.roomId === roomId), room = floor.rooms.find((r) => r.id === roomId); if (!face || !room) return null;
  const M = metresOf(plan), [ox, oy] = face.label, at = (x, y) => [(x - ox) * M, (y - oy) * M], on = floorOf(floor, type, M, at), { ctx, roomOf, roofed, glass } = on;
  const loops = [face.hes, ...(face.holes || []).map((h) => h.hes)].map((h) => loopOf(h, ctx)), area = areaOf(loops);
  return withRoof({ plan, floor, face, room, type, M, ox, oy, ctx, loops, area, open: !!room.open, roomOf, roofed, glass, at, back: (x, z) => [ox + x / M, oy + z / M] });
}
const curveOf = (S, face, look, ring = null) => { const C = roofCurve(face.poly.map((q) => S.at(q[0], q[1])), shapeOf(look), look.arc, { turned: !!look.turned }); return ring && C ? roofCurve(ring, shapeOf(look), look.arc, { way: C.dir }) : C; }; // glass stands on the middle of the walls, anything else on their inside
// How high the room is. kind: what it looks like, a cave or the building it is in · usual: its height unless it is
// changed, more for a wide cavern · top(x, z): the ceiling there, uneven in a cave's rock, and other shapes make curved or steep
function withRoof(S) {
  const R = highIn(S.floor, S.face, S.room, S.type, S.M), G = S.room.open ? null : roofOver(S.floor, S.room.id), C = G ? coverOf(S, G) : shaped({ ...S, tall: R.tall }, R.H, lookOver(S.floor, S.room, S.type));
  return { ...S, ...R, rock: C.rock, curve: C.curve, solid: C.solid, top: C.top, cover: G ? C : null, group: G, faces2: null };
}
function shaped(S, H, look) {
  const rock = !S.room.open && look.ceil === 'rock', curve = !S.room.open && shapeOf(look) ? curveOf(S, S.face, look, look.ceil === 'glass' ? null : S.area.rings[0]) : null, solid = !!curve && look.ceil !== 'glass';
  return { ...S, H, rock, curve, solid, top: rock ? caveRoof(S, H, S.tall) : curve ? (x, z) => H + curve.up(x, z) : () => H };
}
// Rooms under one ceiling (see sharedRoof.js), measured as the one room they are up there. sideOf(wall): whose side of a wall it is
function coverOf(S, G) {
  const had = (S.ctx.covers ||= new Map()); if (had.has(G)) return had.get(G); const { walls, faces, face } = G.whole, floor = { ...S.floor, walls, _faces: faces }, on = floorOf(floor, S.type, S.M, S.at);
  const loops = [face.hes, ...(face.holes || []).map((h) => h.hes)].map((h) => loopOf(h, on.ctx)), { H, tall } = highIn(S.floor, G.hostFace, G.host, S.type, S.M), whose = new Map(); for (const f of S.floor._faces.rooms) if (G.has(f.roomId)) for (const e of [...f.hes, ...(f.holes || []).flatMap((h) => h.hes)]) whose.set(`${e.wall.id}|${e.from}`, f.roomId);
  const C = shaped({ ...S, ...on, face, room: G.host, loops, area: areaOf(loops), open: false, tall, cover: null, group: null, sideOf: (w) => whose.get(`${w.w.id}|${w.he.from}`) }, H, lookOver(S.floor, G.host, S.type)); had.set(G, C); return C;
}

// The faces of the walls a piece of furniture can't go through, in metres: this room's, and those of the rooms it is open to
export function wallFaces(S, seen = new Set()) {
  if (S.faces2) return S.faces2; seen.add(S.room.id); const out = S.area.edges.filter((q) => (q.e?.wall || q.wall)?.dash !== 'none').map(({ A, B }) => ({ p: A, q: B, half: 0.003 }));
  for (const l of S.loops) for (const w of l.walls) { const r = w.dash === 'none' && S.roomOf(w.he.twin?.face); if (r && !r.void && !seen.has(r.id) && seen.size < 12) out.push(...wallFaces(measureFrom(S, r.id), seen)); }
  if (seen.values().next().value === S.room.id) S.faces2 = out; return out;
}

// The ways out of a room: { id, kind, o, wall, u: its middle, wide, to: the room beyond or null, name }
export const waysOf = (S) => S.loops.flatMap((l) => l.walls.flatMap((wall) => { const to = S.roomOf(wall.he.twin?.face); if (to === S.room || to?.void) return []; const pass = wall.dash === 'none' && to && wall.len > 0.5 ? [{ id: `pass-${wall.w.id}`, kind: 'none', wall, u: wall.len / 2, wide: wall.len, to }] : []; return [...pass, ...wall.gaps.filter((g) => PASS[g.kind]).map((g) => ({ id: `door-${g.o.id}`, kind: g.kind, o: g.o, wall, u: (g.u0 + g.u1) / 2, wide: g.u1 - g.u0, to }))]; }));

// ── building ──
export class Shapes { // flat shapes, gathered by what they are made of
  constructor() { this.sets = {}; }
  tri(mat, a, b, c, n, na = n, nb = n, nc = n) { const s = (this.sets[mat] ||= { p: [], n: [] }), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; if ((uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; } s.p.push(...a, ...b, ...c); s.n.push(...na, ...nb, ...nc); }
  quad(mat, a, b, c, d, n, na, nb, nc, nd) { this.tri(mat, a, b, c, n, na, nb, nc); this.tri(mat, a, c, d, n, na, nc, nd); }
  into(b) { for (const [mat, s] of Object.entries(this.sets)) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(s.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((s.p.length / 3) * 2), 2)); b.add(mat, g); } this.sets = {}; }
}
const smooth = (tris, near = 1e-3) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3)); const m = mergeVertices(g, near); m.computeVertexNormals(); m.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(m.attributes.position.count * 2), 2)); return m; };
const beamAt = (b, mat, P, Q, n, wide, deep, bevel = 0.008) => { const p = V(...P), q = V(...Q), x = q.clone().sub(p), l = x.length(); if (l < 0.004) return; x.divideScalar(l); const z = V(...n), y = z.clone().cross(x).normalize(); b.box(mat, l, wide, deep, new THREE.Matrix4().makeBasis(x, y, z).setPosition(p.add(q).multiplyScalar(0.5)), bevel); };

const between = (n, m) => { if (!m || n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0.86) return n; const v = n.map((q, i) => q + m[i]), l = Math.hypot(...v); return v.map((q) => q / l); }; // the light where two sides meet, if they hardly bend
// A moulding of one shape all along a line. along: [(a, b) => a point], one for each place on it · shape: its outline there, [[a, b]…]
function sweep(sh, mat, along, shape) {
  const mid = [0, 1].map((c) => shape.reduce((n, p) => n + p[c], 0) / shape.length), rows = along.map((at) => ({ p: shape.map((q) => at(...q)), c: at(...mid) }));
  const face = (a, b, c, d, from, put) => { const n = V(...b).sub(V(...a)).cross(V(...d).sub(V(...a))); if (n.lengthSq() < 1e-14) n.copy(V(...c).sub(V(...b)).cross(V(...d).sub(V(...b)))); if (n.lengthSq() < 1e-14) return; n.normalize(); if (n.dot(V(...a).add(V(...c)).multiplyScalar(0.5).sub(V(...from))) < 0) n.negate(); if (put) put(n.toArray()); else sh.quad(mat, a, b, c, d, n.toArray()); };
  for (let j = 1; j < shape.length; j++) { const n = []; /* (light turns evenly round a bend, and breaks at a corner) */ for (let i = 1; i < rows.length; i++) { const A = rows[i - 1], B = rows[i]; face(A.p[j - 1], B.p[j - 1], B.p[j], A.p[j], A.c.map((v, k) => (v + B.c[k]) / 2), (v) => (n[i] = v)); } for (let i = 1; i < rows.length; i++) if (n[i]) { const A = rows[i - 1], B = rows[i], a = between(n[i], n[i - 1]), b = between(n[i], n[i + 1]); sh.quad(mat, A.p[j - 1], B.p[j - 1], B.p[j], A.p[j], n[i], a, b, b, a); } }
  for (const [end, next] of [[rows[0], rows[1]], [rows[rows.length - 1], rows[rows.length - 2]]]) for (let j = 2; j < shape.length; j++) face(end.p[0], end.p[j - 1], end.p[j], end.p[j], next.c);
}

// What a material is for: [whose room, which part, the colour of its own a door has]
const partOf = (name) => { if (name === 'floor') return ['r0', 'floor']; const [k, part] = name.split('|'); return part.startsWith('wall~') ? [k, part] : [k, ...part.split('~')]; };
// A door, built from its design: see lib/doors.js
//   P(u, y, off): a point of the wall · arc: its upper edge, where it is divided
export function drawDoorIn(b, sh, g, { k, P, N, planky, arc, straight }) {
  const mid = N((g.u0 + g.u1) / 2), norm = (u) => (straight ? mid : N(u)), box = (m, u, y, z, w, h, d) => { const n = norm(u); b.box(m, w, h, d, { p: P(u, y, z), r: [0, Math.atan2(n[0], n[2]), 0] }, Math.min(0.004, d / 3)); };
  const f = { ...g, line: g.line || openingShape(g.v.key, { u0: g.u0, u1: g.u1, lo: g.lo, hi: g.hi }).line, stops: g.stops || arc.map((q) => q[0]) };
  for (const p of doorParts(f, { planky })) {
    const hue = doorHue(g.o, p.m), m = `${k}|${p.m}${hue ? `~${hue}` : ''}`;
    if (p.t === 'fill') for (let i = 1; i < arc.length; i++) { const [u0, y0] = arc[i - 1], [u1, y1] = arc[i]; sh.quad(m, P(u0, g.bot(u0), 0.02), P(u1, g.bot(u1), 0.02), P(u1, y1, 0.02), P(u0, y0, 0.02), mid); }
    else if (p.t === 'pane') sh.quad(m, P(p.u0, p.y0, 0), P(p.u1, p.y0, 0), P(p.u1, p.y1, 0), P(p.u0, p.y1, 0), mid);
    else if (p.t === 'bar') { const flat = straight || Math.abs(p.a[0] - p.b[0]) < 0.3, n = flat ? 1 : Math.ceil(Math.abs(p.a[0] - p.b[0]) / 0.25); for (let i = 0; i < n; i++) { const at = (t) => [lerp(p.a[0], p.b[0], t), lerp(p.a[1], p.b[1], t)], q = at(i / n), e = at((i + 1) / n); beamAt(b, m, P(...q, p.z), P(...e, p.z), norm((q[0] + e[0]) / 2), p.w, p.d, p.r); } }
    else if (p.t === 'box') { if (p.m === 'glass') sh.quad(m, P(p.u - p.w / 2, p.y - p.h / 2, p.z), P(p.u + p.w / 2, p.y - p.h / 2, p.z), P(p.u + p.w / 2, p.y + p.h / 2, p.z), P(p.u - p.w / 2, p.y + p.h / 2, p.z), mid); else box(m, p.u, p.y, p.z, p.w, p.h, p.d); }
    else { const n = norm(p.u), r = [0, Math.atan2(n[0], n[2]), 0], small = p.r < 0.025, mid2 = p.r < 0.06; b.add(m, p.t === 'ball' ? new THREE.SphereGeometry(p.r, small ? 8 : mid2 ? 11 : 16, small ? 5 : mid2 ? 6 : 10) : p.t === 'disc' ? new THREE.CircleGeometry(p.r, 28) : new THREE.TorusGeometry(p.r, p.w, 8, 26), { p: P(p.u, p.y, p.z), r }); }
  }
}

// The names a greenhouse's parts go by among a room's materials.
const GLAZED = { frame: 'glaze', plinth: 'plinth' }, partsOf = (sh, k) => ({ quad: (p, ...a) => sh.quad(`${k}|${GLAZED[p] || p}`, ...a), tri: (p, ...a) => sh.tri(`${k}|${GLAZED[p] || p}`, ...a) });
// How high a building's wall is from outside, where this room is behind it
const outerHigh = (S, room, H, R = highIn(S.floor, S.floor._faces.rooms.find((f) => f.roomId === room.id), room, S.type, S.M)) => (S.eave ? S.eave(room, R.H) : Math.max(H, R.H));

const outsideMat = (k, w) => { const o = outerOf(w.style); return o ? `${k}|wall~${o[0]}~${o[2]}` : `${k}|outside`; }; // what a wall is made of on the outside

// Everything round one face. k: the name its materials begin with · side: 'room' | 'yard' | 'out'
function buildFace(b, sh, S, { k, side, look, H, type, seeThrough = () => true, skirt = 0, crowned = false, G }) {
  const arched = ARCHED.has(type), out = side === 'out', madeOf = (q) => q.style?.finish || (q.style?.dash === 'rough' ? 'rock' : look.finish), /* a wall drawn as rough rock is rock, unless it has been faced with something */ rockOf = (q) => (side === 'room' ? madeOf(q) === 'rock' : S.type === 'cave'), /* only rock is uneven: masonry stands straight */ planky = !['manor', 'temple', 'other'].includes(type), flatN = (n) => [n[0], 0, n[1]], rocks = {}, lips = {};
  const soft = (m, f, d) => { for (const [p, q, r] of [[f[0], f[1], f[2]], [f[0], f[2], f[3]]]) { const n = V(...q).sub(V(...p)).cross(V(...r).sub(V(...p))); if (n.length() > 1e-9) (lips[m] ||= []).push(...p, ...(n.dot(d) > 0 ? [...q, ...r] : [...r, ...q])); } }; // rock round an opening, all one surface
  for (const loop of S.loops) for (const wall of loop.walls) {
    const mixed = loop.walls.some((q) => q.dash !== 'none' && !S.glass.has(q.w.id) && rockOf(q.w)); // a smooth wall may meet rock at its ends
    const { w, he, h, len, gaps } = wall, other = S.roomOf(he.twin?.face), yard = side !== 'room' && !S.roofed(other); const bare = wall.dash === 'none', roof = side === 'room' && S.rock ? (x, z) => S.top(x, z) + 0.2 : null; if ((bare || isFence(w.style)) && side === 'room') hang(sh, S, wall, k);
    if (side === 'room' && G && (bare || isFence(w.style)) && !S.roofed(other) && !S.rock && !S.curve && !letsSky(look)) { // a covered walk is open here: a beam carries its roof
      const top = Math.max(H + 0.2, G.eave(S.room, H) + 0.06), foot = H - 0.16; for (const e of wall.segs) beamAt(b, `${k}|${arched ? 'stone' : 'trim'}`, [e.p[0], (top + foot) / 2, e.p[1]], [e.q[0], (top + foot) / 2, e.q[1]], flatN(e.n), top - foot, Math.max(0.36, h * 2 + 0.04), 0.012); } if (bare && (out || !gaps.length)) continue; // no wall, but a door can still stand there
    if (isFence(w.style)) { // whichever of the two sides comes first builds it, facing out from a yard
      if ((out && other) || G?.built.has(w)) continue; G?.built.add(w); /* (one that stands by itself belongs to no room) */ const away = !other || he.from === w.b, s = away ? -1 : 1, to = (u) => (away ? len - u : u), at = { home: S.type, up: S.floor.level > 0, inner: !!other?.open && !!S.roomOf(he.face)?.open, roofed: side === 'room' || S.roofed(other) };
      const cut = S.ctx.endsOf(w, at, len), a0 = (away ? he.from === w.b : he.from === w.a) ? cut[0] : cut[1], L = len - cut[0] - cut[1]; // (its u may run the other way than the wall's own)
      buildFence(w.style, { at, len: L, gaps: gapsFrom(gaps.map((g) => ({ u0: Math.min(to(g.u0), to(g.u1)), u1: Math.max(to(g.u0), to(g.u1)), open: g.kind === 'arch' })), a0, L), curved: wall.segs.length > 1, P: (u, z) => wall.at(to(u + a0), z * s), N: (u) => wall.normal(to(u + a0)).map((v) => v * s), put: (m, g) => b.add(`${k}|fence~${m}~${fenceHue(w.style, m === 'sprig' ? 'leaf' : m, at)}${m === 'outside' && outerOf(w.style) ? `~${w.style.outer}` : ''}`, g, {}) });
      continue;
    }
    const plain = side !== 'room', R = plain && !yard ? highIn(S.floor, S.floor._faces.rooms.find((f) => f.roomId === other.id), other, S.type, S.M) : null, high = yard ? 1.9 : R ? outerHigh(S, other, H, R) : H, tall = side === 'room' ? S.tall : R ? R.tall : Math.min(1.7, H / 2.8), base = out ? -skirt : 0;
    const wf = madeOf(w), own = !plain && (wf !== look.finish || w.style?.finish || w.style?.paint); // a wall can have its own look, whatever its room's
    const mat = own ? `${k}|wall~${wf}~${w.style?.paint || ''}` : plain ? outsideMat(k, w) : `${k}|wall`, glassy = S.glass.has(w.id), rocky = !glassy && rockOf(w);
    // how high each opening is, all along it
    const half = plain && !rocky && S.roofed(S.roomOf(he.face)) !== S.roofed(S.roomOf(he.twin?.face)), back = half ? 0 : -h, proud = half ? 0.002 : 0; // the outside of an outer wall lines its openings only as far as the middle, just over the room's own lining
    const holes = gaps.filter((g) => g.kind !== 'secret' && (!plain || seeThrough(wall))).map((g) => {
      const [lo, top] = openingHeights(g.o, tall), hi = Math.min(top, high - 0.22); return { ...g, ...openingShape(g.o.kind, { u0: g.u0, u1: g.u1, lo: Math.min(lo, hi - 0.2), hi, arched, home: type, o: g.o, rev: g.rev }), kind: g.kind };
    });
    const at0 = (u) => holes.filter((g) => u > g.u0 && u < g.u1).sort((p, q) => p.lo - q.lo), span = (u) => holes.find((g) => u > g.u0 && u < g.u1), upTo = (u) => { if (!roof || !rocky) return high; const [x, z] = spot(u); return roof(x, z); }; // into the rock above
    // the face of the wall: columns between the ends, corners and openings
    const first = wall.segs[0], last = wall.segs[wall.segs.length - 1], { from: near, to: past } = wall, stops = new Set([near, past]); for (const e of wall.segs) stops.add(e.u1); for (const g of holes) { stops.add(g.u0); stops.add(g.u1); if (g.form) for (const t of formStops(g.form)) stops.add(lerp(g.u0, g.u1, (t + 1) / 2)); if (g.rise) for (let i = 1; i < ARC; i++) stops.add(lerp(g.u0, g.u1, (1 - Math.cos((i / ARC) * PI)) / 2)); } if (rocky) { const along = (e, [x, z]) => e.u0 + (x - e.p[0]) * e.d[0] + (z - e.p[1]) * e.d[1], u0 = Math.max(near, along(first, first.A)) + 0.04, u1 = Math.min(past, along(last, last.B)) - 0.04; /* (none beyond a corner: the wall would fold back on itself there) */ const set = [...stops]; for (let u = 0.2; u < len; u += 0.2) if (!span(u) && u > u0 && u < u1 && !set.some((q) => Math.abs(q - u) < 0.03)) stops.add(u); }
    const us = [...stops].filter((u) => u >= near && u <= past).sort((p, q) => p - q).filter((u, i, all) => !i || u - all[i - 1] > 1e-4), spot = (u) => (u <= near + 1e-6 ? first.A : u >= past - 1e-6 ? last.B : wall.at(u, h)), curved = wall.segs.length > 1;
    const into = !plain && wall.he.twin && !S.roofed(other) ? h + S.ctx.half(w, wall.he.twin) - 0.12 : 0, tops = (u) => (roof ? upTo(u) : high); // how far there is to carve
    // rock is pushed back here and there, but not where it meets something
    // Where two rock walls meet, both must be carved alike or a gap opens: to the same depth, and shallower near an opening in either of them.
    const isRock = (w2) => !!w2 && !S.glass.has(w2.w.id) && rockOf(w2.w) && w2.dash !== 'none', n0 = isRock(wall.prev) && wall.n0, n1 = isRock(wall.next) && wall.n1, bend = Math.min(0.6, (past - near) / 2), /* all measured from where the walls really cross: a bent one may end a little before its corner */ by = (w2, far) => (w2 ? w2.gaps.filter((g) => g.kind !== 'secret' && (!plain || seeThrough(w2))).map((g) => { const [lo, top] = openingHeights(g.o, tall); return { d: far ? w2.to - g.u1 : g.u0 - w2.from, lo: Math.min(lo, Math.min(top, high - 0.22) - 0.2) }; }) : []), before = by(n0 && wall.prev, true), after = by(n1 && wall.next, false);
    const shut = plain && !seeThrough(wall) ? gaps.map((g) => ({ u0: g.u0, u1: g.u1, lo: openingHeights(g.o, tall)[0] })) : holes;
    const fade = (d, lo, y) => (plain ? Math.hypot(Math.max(0, d), Math.max(0, lo - y)) / 0.4 : y > lo - 0.3 ? d / 0.4 : 1);
    const push = (u, y) => { if (!rocky) return 0; const ease = Math.min(0.5, past - near) /* (a short one too is carved as deep as the next where they meet) */; let e = Math.min(n0 ? 1 : (u - near) / ease, n1 ? 1 : (past - u) / ease); for (const g of before) e = Math.min(e, fade(u - near + g.d, g.lo, y)); for (const g of after) e = Math.min(e, fade(past - u + g.d, g.lo, y)); for (const g of shut) e = Math.min(e, fade(u < g.u0 ? g.u0 - u : u > g.u1 ? u - g.u1 : 0, g.lo, y)); const deep = lerp(Math.min(0.11, h * 0.92) /* (no further than the floor and the ceiling reach) */, Math.max(h * 1.1, Math.min(0.3, into)), clamp(Math.min(y, tops(u) - y - 0.2) / 0.5, 0, 1)), k = Math.min(n0 ? (u - near) / bend : 1, n1 ? (past - u) / bend : 1); return clamp(e, 0, 1) * lerp(0.09, deep, clamp(k, 0, 1)); };
    const pt = (u, y) => { const [x, z] = spot(u); if (!rocky) return [x, y, z]; const m = wall.normal(u), a0 = n0 ? clamp(1 - (u - near) / bend, 0, 1) : 0, a1 = n1 ? clamp(1 - (past - u) / bend, 0, 1) : 0, rest = 1 - a0 - a1, n = [0, 1].map((c) => m[c] * rest + (a0 && n0[c] * a0) + (a1 && n1[c] * a1)), q = push(u, y) * (plain ? -0.45 * noise(x, y, z) * (1 - clamp(y / high, 0, 1) ** 4) /* outside it only swells a little, and meets the eaves */ : noise(x, y, z) - (type === 'cave' ? 1.15 * (y / high) ** 3 : 0)); return [x - n[0] * q, y, z - n[1] * q]; };
    const edge = (u) => rowsOf(base, upTo(u), holes.filter((g) => u > g.u0 - 1e-4 && u < g.u1 + 1e-4).flatMap((g) => [g.bot(u), g.top(u)])), beside = (u) => rocky || (mixed && (u <= near + 1e-6 || u >= past - 1e-6)), rise = (u, a, b) => (b - a < 1e-6 ? [a] : [a, ...(beside(u) ? edge(u).filter((y) => y > a + 1e-6 && y < b - 1e-6) : []), b]);
    const sheet = (u0, u1, a0, a1, b0, b1) => { if (Math.max(b0 - a0, b1 - a1) < 1e-3) return; const n = flatN(wall.normal((u0 + u1) / 2)), n0 = !rocky && curved ? flatN(wall.normal(u0)) : n, n1 = !rocky && curved ? flatN(wall.normal(u1)) : n; if (!rocky && !beside(u0) && !beside(u1)) { sh.quad(mat, pt(u0, a0), pt(u1, a1), pt(u1, b1), pt(u0, b0), n, n0, n1, n1, n0); return; } zip(rise(u0, a0, b0).map((y) => [pt(u0, y), n0]), rise(u1, a1, b1).map((y) => [pt(u1, y), n1]), (p, q, t) => { if (!rocky) { sh.tri(mat, p[0], q[0], t[0], n, p[1], q[1], t[1]); return; } const o = p[0], c = q[0], d = t[0], x = (c[1] - o[1]) * (d[2] - o[2]) - (c[2] - o[2]) * (d[1] - o[1]), z = (c[0] - o[0]) * (d[1] - o[1]) - (c[1] - o[1]) * (d[0] - o[0]); (rocks[mat] ||= []).push(...o, ...(x * n[0] + z * n[2] > 0 ? [...c, ...d] : [...d, ...c])); }); };
    // the dirt on it (see grime.js); a wall nobody sees through has windows laid on it, with a sill each
    const soiled = (u0, u1, a0, a1, b0, b1, g = null) => {
      if (rocky || !sh.grime || !DIRTY(S.type) || Math.max(b0 - a0, b1 - a1) < 0.02) return; const cuts = [u0, u1], flat = plain && !seeThrough(wall) ? gaps.filter((q) => (q.kind === 'window') && q.u1 > u0 && q.u0 < u1) : []; for (const q of flat) for (const u of [q.u0, q.u1]) if (u > u0 + 1e-3 && u < u1 - 1e-3) cuts.push(u); cuts.sort((p, q) => p - q);
      const end = (u) => { const [x, z] = spot(u), n = wall.normal(u); return { p: [x + n[0] * 0.003, z + n[1] * 0.003], from: wall.nook0 ? u - near : AWAY, to: wall.nook1 ? past - u : AWAY }; }, y = (u, p, q) => lerp(p, q, (u - u0) / (u1 - u0 || 1));
      for (let i = 1; i < cuts.length; i++) { const c0 = cuts[i - 1], c1 = cuts[i], w0 = flat.find((q) => (c0 + c1) / 2 > q.u0 && (c0 + c1) / 2 < q.u1), sillAt = w0 ? openingHeights(w0.o, tall)[0] : 0, below = w0 ? { y: sillAt, u0: w0.u0, u1: w0.u1 } : g && g.kind === 'window' && g.lo > 0.15 ? { y: g.lo, u0: g.u0 - 0.07, u1: g.u1 + 0.07 } : null, high2 = [y(c0, b0, b1), y(c1, b0, b1)], put = (lo, hi, under) => sh.grime.sheet(end(c0), end(c1), { low: lo, high: hi, tall: under || g ? null : roof ? null : high, below: under, at: [c0, c1], out: plain }); const lo = [y(c0, a0, a1), y(c1, a0, a1)];
        if (w0) { put(lo, [sillAt, sillAt], below); put([openingHeights(w0.o, tall)[1], openingHeights(w0.o, tall)[1]].map((v) => Math.min(v, high - 0.2)), high2, null); } else put(lo, high2, below); }
    };
    if (glassy) { // seen from both sides, so it is only built once
      const inside = [S.room, other].filter((q) => q && S.roofed(q)), tops2 = inside.map((q) => { const own = highIn(S.floor, S.floor._faces.rooms.find((f) => f.roomId === q.id), q, S.type, S.M).H; return G.covered.has(q.id) ? Math.max(own, G.eave(q)) : own; }), up = inside.length ? Math.max(...tops2) : 1.9;
      if (!G.built.has(w)) { G.built.add(w); const key = G.key([S.room, other], k); buildWall(partsOf(sh, key), wall, up, { sleek: type === 'starship', sill: G.sill([S.room, other]), holes, stops: us, glass: (side === 'room' || seeThrough(wall)) && (!S.roofed(other) || G.sees(other)) ? 'glass' : 'pane' }); }
      if (out && skirt > 0.1) bar(partsOf(sh, k), 'plinth', [...wall.at(0)].flatMap((v, i) => (i ? [-skirt / 2, v] : [v])), [...wall.at(len)].flatMap((v, i) => (i ? [-skirt / 2, v] : [v])), 0.3, skirt, [0, 1, 0], { p: wall.m0 || [0, 0], q: wall.m1 || [0, 0] });
    } else if (!bare) for (let i = 1; i < us.length; i++) { const u0 = us[i - 1], u1 = us[i], y0 = upTo(u0), y1 = upTo(u1); let a0 = base, a1 = base; for (const g of at0((u0 + u1) / 2)) { if (Math.max(g.bot(u0), g.bot(u1)) > base) { sheet(u0, u1, a0, a1, Math.max(a0, g.bot(u0)), Math.max(a1, g.bot(u1))); soiled(u0, u1, a0, a1, Math.max(a0, g.bot(u0)), Math.max(a1, g.bot(u1)), g); } a0 = Math.max(a0, g.top(u0)); a1 = Math.max(a1, g.top(u1)); } sheet(u0, u1, a0, a1, Math.max(y0, a0), Math.max(y1, a1)); soiled(u0, u1, a0, a1, Math.max(y0, a0), Math.max(y1, a1)); } // round the openings, which may be over one another
    if (side === 'room' && S.curve && !S.solid && !glassy && !bare) for (const e of wall.segs) sh.quad(`${k}|stone`, [e.A[0], high, e.A[1]], [e.B[0], high, e.B[1]], [e.q[0] - e.n[0] * h, high, e.q[1] - e.n[1] * h], [e.p[0] - e.n[0] * h, high, e.p[1] - e.n[1] * h], [0, 1, 0]); // the top of the wall, seen under curved glass
    if (yard && !out && !bare && !glassy) { const n = Math.max(1, wall.segs.length); for (let i = 0; i < n; i++) { const e = wall.segs[i]; beamAt(b, `${k}|stone`, [e.p[0], high + 0.03, e.p[1]], [e.q[0], high + 0.03, e.q[1]], flatN(e.n), 0.08, h * 2 + 0.1, 0.012); } } // a coping along the top
    if (side === 'yard' && !yard && !bare && !crowned && !glassy) for (const e of wall.segs) { // the edge of the house's roof, or its battlements
      const n = e.n, d = e.d, L = Math.hypot(e.B[0] - e.A[0], e.B[1] - e.A[1]); beamAt(b, `${k}|${arched ? 'stone' : 'trim'}`, [e.A[0], high - 0.02, e.A[1]], [e.B[0], high - 0.02, e.B[1]], flatN(n), 0.16, 0.2, 0.02);
      if (['castle', 'tower', 'dungeon'].includes(type)) { const m = Math.max(1, Math.round(L / 1.3)); for (let i = 0; i < m; i++) { const t0 = (i + 0.2) / m, t1 = (i + 0.8) / m; beamAt(b, `${k}|stone`, [lerp(e.A[0], e.B[0], t0), high + 0.5, lerp(e.A[1], e.B[1], t0)], [lerp(e.A[0], e.B[0], t1), high + 0.5, lerp(e.A[1], e.B[1], t1)], flatN(n), 0.95, 0.3, 0.02); } } else if (type !== 'cave' && !isShip(type)) { const q = (P, along, off, y) => [P[0] + n[0] * off + d[0] * along, y, P[1] + n[1] * off + d[1] * along], up = [n[0] * 0.6, 0.8, n[1] * 0.6]; for (let i = 0; i < 9; i++) { const o0 = 0.42 - i * 0.3, o1 = o0 - 0.34, y = high - 0.08 + i * 0.225; sh.quad(`${k}|tiles`, q(e.A, -0.3, o0, y), q(e.B, 0.3, o0, y), q(e.B, 0.3, o1, y + 0.255), q(e.A, -0.3, o1, y + 0.255), up); sh.quad(`${k}|tiles`, q(e.A, -0.3, o0, y - 0.05), q(e.B, 0.3, o0, y - 0.05), q(e.B, 0.3, o0, y), q(e.A, -0.3, o0, y), flatN(n)); } sh.quad(`${k}|beam`, q(e.A, -0.3, 0.42, high - 0.13), q(e.B, 0.3, 0.42, high - 0.13), q(e.B, 0.3, -0.1, high + 0.24), q(e.A, -0.3, -0.1, high + 0.24), [0, -1, 0]); }
    }
    if (out && !glassy) for (const e of wall.segs) beamAt(b, `${k}|trim`, [e.A[0], high + 0.02, e.A[1]], [e.B[0], high + 0.02, e.B[1]], flatN(e.n), 0.18, 0.5, 0.02);
    if (plain && !seeThrough(wall)) for (const g of gaps) { // into a room that isn't drawn: dark glass, or a shut door
      if (g.kind === 'secret') continue; const n = flatN(wall.normal((g.u0 + g.u1) / 2)), a = wall.at(g.u0, h + 0.012), c = wall.at(g.u1, h + 0.012), glass = g.kind === 'window' || g.kind === 'slit', [lo, top] = openingHeights(g.o, tall), hi = Math.min(top, high - 0.2), form = openingForm(g.o, g.u1 - g.u0, hi - lo, g.rev), bends = wall.segs.map((e) => e.u1).filter((u) => u > g.u0 + 0.01 && u < g.u1 - 0.01); /* on a round wall they bend with it, or the middle of them would be inside the stone */ if (form) { const n2 = [n[0], 0, n[2]], q = (t, y, off = 0.012) => { const [x, z] = wall.at(lerp(g.u0, g.u1, (t + 1) / 2), h + off); return [x, lerp(lo, hi, y), z]; }, T = [...formStops(form), ...bends.map((u) => ((u - g.u0) / (g.u1 - g.u0)) * 2 - 1)].sort((p, r) => p - r), O = formOutline(form).flatMap((p, i, all) => { const r = all[(i + 1) % all.length], cuts = bends.length ? 4 : 1; return Array.from({ length: cuts }, (_, j) => [lerp(p[0], r[0], j / cuts), lerp(p[1], r[1], j / cuts)]); }); for (let i = 1; i < T.length; i++) { const [b0, t0] = formEdges(form, T[i - 1]), [b1, t1] = formEdges(form, T[i]); sh.quad(`${k}|${glass ? 'pane' : g.kind === 'arch' || g.v.see ? 'dim' : doorHue(g.o, 'door') ? `door~${doorHue(g.o, 'door')}` : 'trim'}`, q(T[i - 1], b0), q(T[i], b1), q(T[i], t1), q(T[i - 1], t0), n2); } O.forEach((p, i) => { const r = O[(i + 1) % O.length]; if (g.v.form !== 'cave') beamAt(b, `${k}|trim`, q(...p), q(...r), n, 0.1, 0.05, 0); else if (p[1] > 0.02 || r[1] > 0.02) beamAt(b, `${k}|stone`, q(...p), q(...r), n, 0.14 + 0.1 * Math.abs(Math.sin(i * 1.9)), 0.07, 0.01); }); continue; }
      const us2 = [g.u0, ...bends, g.u1], line2 = us2.map((u) => wall.at(u, h + 0.012)); for (let i = 1; i < line2.length; i++) { const p = line2[i - 1], q = line2[i]; sh.quad(`${k}|${glass || g.v.glass ? 'pane' : g.kind === 'arch' || g.v.see ? 'dim' : doorHue(g.o, 'door') ? `door~${doorHue(g.o, 'door')}` : 'trim'}`, [p[0], lo, p[1]], [q[0], lo, q[1]], [q[0], hi, q[1]], [p[0], hi, p[1]], bends.length ? flatN(wall.normal((us2[i - 1] + us2[i]) / 2)) : n); }
      if (g.kind === 'slit') continue; const at = (t, y) => { const u = lerp(g.u0, g.u1, t), [x, z] = bends.length ? wall.at(u, h + 0.012) : [lerp(a[0], c[0], t), lerp(a[1], c[1], t)]; return [x, y, z, u]; }, bar = (p, q, wide) => { const all = Math.abs(p[3] - q[3]) > 0.01 ? [p, ...bends.map((u) => { const [x, z] = wall.at(u, h + 0.012); return [x, p[1], z, u]; }), q] : [p, q]; for (let i = 1; i < all.length; i++) beamAt(b, `${k}|trim`, all[i - 1].slice(0, 3), all[i].slice(0, 3), bends.length ? flatN(wall.normal((all[i - 1][3] + all[i][3]) / 2)) : n, wide, 0.05, 0); }; bar(at(0, lo), at(0, hi), 0.1); bar(at(1, lo), at(1, hi), 0.1); bar(at(0, hi), at(1, hi), 0.12); if (!glass) continue; bar(at(0, lo), at(1, lo), 0.12); bar(at(0.5, lo), at(0.5, hi), 0.05); bar(at(0, (lo + hi) / 2), at(1, (lo + hi) / 2), 0.045); }
    if (out || (plain && !seeThrough(wall))) continue;

    // ── doors and windows ──
    const mid = (g) => (g.u0 + g.u1) / 2, P = (u, y, off) => { const [x, z] = wall.at(u, off); return [x, y, z]; }, N = (u) => flatN(wall.normal(u));
    for (const g of holes) {
      if (side === 'room' && other && other !== S.room && !other.open && G && !G.sees(other) && (g.v.see || ['window', 'slit', 'arch'].includes(g.kind))) sh.quad(`${k}|dim`, P(g.u0, g.lo, -0.06), P(g.u1, g.lo, -0.06), P(g.u1, g.hi, -0.06), P(g.u0, g.hi, -0.06), N(mid(g))); // into the dark of a room that isn't drawn
      const mouth = g.v.form === 'cave', steps = g.rise ? ARC : curved ? 4 : 1, arc = rocky ? us.filter((u) => u > g.u0 - 1e-4 && u < g.u1 + 1e-4).map((u) => [u, g.top(u)]) : g.form ? g.stops.map((u) => [u, g.top(u)]) : Array.from({ length: steps + 1 }, (_, i) => { const u = g.rise ? lerp(g.u0, g.u1, (1 - Math.cos((i / steps) * PI)) / 2) : lerp(g.u0, g.u1, i / steps); return [u, g.top(u)]; });
      const line = g.form ? ((O) => [...O, O[0]])(formOutline(g.form)).map(([t, y]) => [lerp(g.u0, g.u1, (t + 1) / 2), lerp(g.lo, g.hi, y)]) : [[g.u0, g.lo], ...arc, [g.u1, g.lo]], glass = g.kind === 'window', opens = PASS[g.kind], n = N(mid(g)), c = P(mid(g), (g.lo + g.hi) / 2, 0), room = glassy ? `${k}|glaze` : plain ? mat : `${k}|wall`;
      const lit = line.map(([u1, y1], i) => { if (!i || mouth) return null; const [u0, y0] = line[i - 1]; if (Math.hypot(u1 - u0, y1 - y0) < 1e-6) return null; const a = P(u0, y0, h), q = P(u1, y1, h), d = V(...q).sub(V(...a)).cross(V(...P(u0, y0, -h)).sub(V(...a))).normalize(); if (d.dot(V(...c.map((v, j) => v - (a[j] + q[j]) / 2))) < 0) d.negate(); return d.toArray(); }); // which way each side of the opening faces
      for (let i = 1; i < line.length; i++) { const [u0, y0] = line[i - 1], [u1, y1] = line[i]; if (Math.hypot(u1 - u0, y1 - y0) < 1e-6) continue; /* (however short: a slit is left where one is missing) */ if (mouth && g.lo < 0.05 && y0 < 1e-3 && y1 < 1e-3) continue; /* the floor goes on through */ if (mouth) { // the way through is uneven too, the same from either side
          const nook = (u, y, f) => { const off = lerp(h, -h, f), [x, , z] = P(u, y, off), k2 = Math.sin(f * PI) * 0.16 * clamp((y - g.lo) / 0.4, 0, 1) * noise(x * 2.1, y * 2.1, z * 2.1), l = Math.hypot(mid(g) - u, (g.lo + g.hi) * 0.45 - y) || 1; return P(u + ((mid(g) - u) / l) * k2, Math.max(0, y + (((g.lo + g.hi) * 0.45 - y) / l) * k2), off); }, m = rocky ? mat : `${k}|wall~rock~${doorHue(g.o, 'frame') || ''}`;
          for (let j = 0; j < 7; j++) { const f = [nook(u0, y0, j / 7), nook(u1, y1, j / 7), nook(u1, y1, (j + 1) / 7), nook(u0, y0, (j + 1) / 7)], d = V(...f[2]).sub(V(...f[0])).cross(V(...f[3]).sub(V(...f[1]))).normalize(); if (d.dot(V(c[0] - f[0][0], c[1] - f[0][1], c[2] - f[0][2])) < 0) d.negate(); soft(m, f, d); } continue;
        } const l = lit[i], a = between(l, lit[i - 1]), q = between(l, lit[i + 1]); const at = (u, y, off) => P(u, y, off).map((v, j) => v + l[j] * proud); if (rocky && Math.abs(u1 - u0) < 1e-6) { const ys = [y0, ...edge(u0).filter((y) => y > Math.min(y0, y1) + 1e-6 && y < Math.max(y0, y1) - 1e-6), y1]; if (y1 < y0) ys.splice(1, ys.length - 2, ...ys.slice(1, -1).reverse()); for (let j = 1; j < ys.length; j++) sh.quad(room, at(u0, ys[j - 1], h), at(u0, ys[j], h), at(u0, ys[j], back), at(u0, ys[j - 1], back), l); continue; } sh.quad(room, at(u0, y0, h), at(u1, y1, h), at(u1, y1, back), at(u0, y0, back), l, a, q, q, a); }
      if (g.lo > 0.05 && !g.form) { const along = rocky ? us.filter((u) => u > g.u0 - 1e-4 && u < g.u1 + 1e-4) : [g.u0, g.u1]; for (let i = 1; i < along.length; i++) sh.quad(room, P(along[i - 1], g.lo + proud, h), P(along[i], g.lo + proud, h), P(along[i], g.lo + proud, back), P(along[i - 1], g.lo + proud, back), [0, 1, 0]); if (glass) beamAt(b, `${k}|trim`, P(g.u0 - 0.07, g.lo + 0.012, h + 0.03), P(g.u1 + 0.07, g.lo + 0.012, h + 0.03), n, 0.05, 0.16, 0.012); }
      if (mouth) { // the lip of rock round it, uneven and swelling out of the wall, worn away towards the opening
        const pts = line.slice(0, -1), n2 = pts.length, ring = pts.map((p, i) => { const a = pts[(i + n2 - 1) % n2], e = pts[(i + 1) % n2]; let nx = -(e[1] - a[1]), ny = e[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const [x, y, z] = P(p[0], p[1], 0), s = noise(x * 1.7, y * 1.7, z * 1.7), wide = (rocky ? 0.16 : 0.2) + 0.2 * s, foot = ny < -0.4 ? clamp((p[1] - g.lo) / 0.07, 0, 1) : 1, out3 = foot * ((rocky ? 0.05 : 0.07) + 0.1 * noise(z * 2.3 + 4, y * 2.1, x * 2.3)); /* running out along the floor */ const to = (k2, off) => P(p[0] + nx * wide * k2, Math.max(0, p[1] + ny * wide * k2), h + off); return { y: p[1], rows: [to(0, 0), to(0.05, out3 * 0.42), to(0.16, out3 * 0.75), to(0.32, out3 * 0.94), to(0.5, out3), to(0.68, out3 * 0.88), to(0.84, out3 * 0.6), to(0.95, out3 * 0.22), to(1, -0.02)] }; });
        const m = rocky ? mat : `${k}|wall~rock~${doorHue(g.o, 'frame') || ''}`, from = P(mid(g), 0, h - 0.6), face = N(mid(g)); ring.forEach((p, i) => { const q = ring[(i + 1) % n2]; if (p.y < 1e-3 && q.y < 1e-3) return; for (let j = 1; j < p.rows.length; j++) { const f = [p.rows[j - 1], q.rows[j - 1], q.rows[j], p.rows[j]], d = V(...f[2]).sub(V(...f[0])).cross(V(...f[3]).sub(V(...f[1]))); if (d.length() < 1e-7) continue; d.normalize(); if (d.x * face[0] + d.z * face[2] < 0 || (j === 1 && Math.abs(d.x * face[0] + d.z * face[2]) < 0.05 && d.dot(V(from[0] - f[0][0], 0, from[2] - f[0][2])) > 0)) d.negate(); soft(m, f, d); } });
      }
      // a surround on the wall
      if (!mouth && !rocky && g.kind !== 'slit') { const own = opens ? doorHue(g.o, 'frame') : '', mats = `${k}|${glassy ? 'glaze' : ['stone', 'brick', 'fitted', 'chevron'].includes(wf) ? 'stone' : 'trim'}${own ? `~${own}` : ''}`, t = wf === 'stone' ? 0.17 : 0.11; if (g.form) { const out2 = line.slice(1).map((p, i, all) => { const a = all[(i + all.length - 1) % all.length], e = all[(i + 1) % all.length]; let nx = 0, ny = 0; for (const [m, q] of [[a, p], [p, e]]) { const l = Math.hypot(q[0] - m[0], q[1] - m[1]) || 1; nx += -(q[1] - m[1]) / l; ny += (q[0] - m[0]) / l; } const l = Math.hypot(nx, ny) || 1, s = Math.min(1.6, 2 / l) * (t / 2); return [p[0] + (nx / l) * s, p[1] + (ny / l) * s]; }); out2.forEach((p, i) => { const q = out2[(i + 1) % out2.length]; if (opens && line[i + 1][1] < 0.02 && line[((i + 1) % out2.length) + 1][1] < 0.02) return; /* (nothing across the floor of a doorway) */ const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, x = ((q[0] - p[0]) / l) * 0.009, y = ((q[1] - p[1]) / l) * 0.009; beamAt(b, mats, P(p[0] - x, p[1] - y, h + 0.012), P(q[0] + x, q[1] + y, h + 0.012), N((p[0] + q[0]) / 2), t + 0.015, 0.055, out2.length > 12 ? 0.002 : 0.01); }); /* (each a little long, so no notches show round a curve) */ } else if (g.rise) { // a round arch: one ring of stone, bent along with the wall
        const along = line.filter((p, i) => !i || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > 1e-3).map((p, i, all) => { let nx = 0, ny = 0; for (const [m, q] of [[all[i - 1], p], [p, all[i + 1]]]) if (m && q) { const l = Math.hypot(q[0] - m[0], q[1] - m[1]); nx -= (q[1] - m[1]) / l; ny += (q[0] - m[0]) / l; } const l = Math.hypot(nx, ny) || 1, k = Math.min(1.3, 2 / l) || 1; return (off, out3) => P(p[0] + (nx / l) * off * (i && i < all.length - 1 ? k : 1), p[1] + (ny / l) * off * (i && i < all.length - 1 ? k : 1), h + out3); }); sweep(sh, mats, along, [[0, -0.01], [0, 0.03], [0.01, 0.04], [t - 0.01, 0.04], [t, 0.03], [t, -0.01]]);
      } else for (let i = 1; i < line.length; i++) { const [u0, y0] = line[i - 1], [u1, y1] = line[i], grow = i === 1 || i === line.length - 1 ? 0 : 0.02, up = (y, u) => (g.rise ? y + (t / 2) * Math.max(0.2, (y - (g.hi - g.rise)) / (g.rise || 1)) : y + t / 2), side2 = (u) => (u === g.u0 ? u - t / 2 : u === g.u1 ? u + t / 2 : u + (g.rise ? ((u - mid(g)) / (g.u1 - g.u0)) * t : 0)); const flat = i > 1 && i < line.length - 1; beamAt(b, mats, P(flat ? side2(u0) - (g.rise ? 0 : 0.0) : side2(u0), flat ? up(y0, u0) : y0 + (i === 1 ? 0 : g.rise ? 0 : t), h + 0.012), P(side2(u1), flat ? up(y1, u1) : y1 + (i === 1 && !g.rise ? t : 0), h + 0.012), N((u0 + u1) / 2), t + grow, 0.055, 0.01); } }
      if (glass) {
        if (g.form) { const T = formStops(g.form).map((t) => lerp(g.u0, g.u1, (t + 1) / 2)); for (let i = 1; i < T.length; i++) sh.quad(`${k}|glass`, P(T[i - 1], g.bot(T[i - 1]), 0), P(T[i], g.bot(T[i]), 0), P(T[i], g.top(T[i]), 0), P(T[i - 1], g.top(T[i - 1]), 0), n); } else for (let i = 1; i < arc.length; i++) { const [u0, y0] = arc[i - 1], [u1, y1] = arc[i]; sh.quad(`${k}|glass`, P(u0, g.lo, 0), P(u1, g.lo, 0), P(u1, y1, 0), P(u0, y0, 0), n); }
        for (let i = 1; i < line.length; i++) beamAt(b, `${k}|frame`, P(line[i - 1][0], line[i - 1][1], 0), P(line[i][0], line[i][1], 0), N((line[i - 1][0] + line[i][0]) / 2), 0.09, 0.07, 0.008); if (!g.form) beamAt(b, `${k}|frame`, P(g.u0, g.lo + 0.03, 0), P(g.u1, g.lo + 0.03, 0), n, 0.08, 0.07, 0.008);
        const wide = g.u1 - g.u0, nx = Math.max(2, Math.round(wide / 0.42)), ny = Math.max(2, Math.round((g.hi - g.lo) / 0.42)), thin = planky ? 0.028 : 0.036, tall2 = g.hi - g.lo;
        if (g.v.bars) { for (const q of barsOf(g.v, g)) beamAt(b, `${k}|frame`, P(...q.a, 0), P(...q.b, 0), N((q.a[0] + q.b[0]) / 2), q.w, Math.min(0.045, q.w + 0.012), 0.002); continue; }
        if (g.v.rose) { const at = (a, r) => P(mid(g) + Math.cos(a) * (wide / 2) * r, (g.lo + g.hi) / 2 + Math.sin(a) * (tall2 / 2) * r, 0), m = 12; for (let i = 0; i < m; i++) { const a = (i / m) * PI * 2; beamAt(b, `${k}|frame`, at(a, 0.3), at(a, 0.99), n, 0.045, 0.045, 0.004); for (let j = 0; j < 6; j++) { const p = (q) => a + ((q / 6) * PI * 2) / m, r = (q) => 0.7 + 0.16 * Math.sin((q / 6) * PI); beamAt(b, `${k}|frame`, at(p(j), r(j)), at(p(j + 1), r(j + 1)), n, 0.036, 0.04, 0.004); } } for (let j = 0; j < 24; j++) beamAt(b, `${k}|frame`, at((j / 24) * PI * 2, 0.3), at(((j + 1) / 24) * PI * 2, 0.3), n, 0.05, 0.05, 0.004); continue; } // spokes, a ring in the middle, and an arch between each two
        for (let i = 1; i < nx; i++) { const u = lerp(g.u0, g.u1, i / nx), main = nx % 2 === 0 && i === nx / 2; beamAt(b, `${k}|frame`, P(u, g.bot(u), 0), P(u, g.top(u), 0), n, main ? 0.06 : thin, main ? 0.06 : 0.035, 0.004); }
        for (let j = 1; j < ny; j++) { const y = lerp(g.lo, g.hi, j / ny); let a = g.u0, e = g.u1; if (g.form) { const on = Array.from({ length: 81 }, (_, i) => lerp(g.u0, g.u1, i / 80)).filter((u) => y >= g.bot(u) && y <= g.top(u)); if (on.length < 2) continue; a = on[0]; e = on[on.length - 1]; } if (g.rise && y > g.hi - g.rise) { const q = Math.sqrt(Math.max(0, 1 - ((y - g.hi + g.rise) / g.rise) ** 2)) * wide / 2; a = mid(g) - q; e = mid(g) + q; } const m = curved ? 5 : 1; for (let i = 0; i < m; i++) beamAt(b, `${k}|frame`, P(lerp(a, e, i / m), y, 0), P(lerp(a, e, (i + 1) / m), y, 0), n, thin, 0.03, 0.004); }
      }
      if (opens && g.kind !== 'arch') drawDoorIn(b, sh, g, { k, P, N, planky, arc, straight: !curved }); // the door itself
    }
    if (rocky && !plain && !bare) for (const g of gaps) if (g.kind === 'secret') { // in rock, a hidden door is only a crack that follows the stone
      const top = Math.min(openingHeights(g.o, tall)[1], high - 0.2), rise = Math.min((g.u1 - g.u0) / 2, top * 0.3), side2 = Array.from({ length: 25 }, (_, i) => [0, ((top - rise) * i) / 24]), over = Array.from({ length: 27 }, (_, i) => { const a = ((i + 1) / 28) * PI; return [(1 - Math.cos(a)) / 2, top - rise + rise * Math.sin(a)]; }), line = [...side2, ...over, ...side2.map(([, y]) => [1, y]).reverse()].map(([t, y], i) => { const u = lerp(g.u0, g.u1, t) + (Math.sin(i * 0.9 + g.u0 * 5) + Math.sin(i * 2.3) * 0.5) * 0.012, n = N(u), [x, yy, z] = pt(u, Math.max(0.005, y + Math.sin(i * 1.7) * 0.01)); return { u, at: [x + n[0] * 0.002, yy, z + n[2] * 0.002] }; });
      for (let i = 1; i < line.length; i++) beamAt(b, `${k}|crack`, line[i - 1].at, line[i].at, N((line[i - 1].u + line[i].u) / 2), 0.003 + 0.004 * Math.abs(Math.sin(i * 0.7)), 0.012, 0); }
    if (!rocky) for (const g of gaps) if (g.kind === 'secret' && !plain) { const top = Math.min(openingHeights(g.o)[1], high - 0.2), n = N(mid(g)); for (const u of [g.u0, g.u1]) beamAt(b, `${k}|dim`, P(u, 0.01, h + 0.001), P(u, top, h + 0.001), n, 0.007, 0.006, 0); beamAt(b, `${k}|dim`, P(g.u0, top, h + 0.001), P(g.u1, top, h + 0.001), n, 0.007, 0.006, 0); }

    // ── what the wall is covered with ──
    if (plain || rocky || bare || glassy) continue;
    // lengths of wall with nothing in the way between two heights
    const runs = (y0, y1, pad = 0) => { const list = []; let from = near; const part = (q) => { if (!q.form) return q; const on = Array.from({ length: 61 }, (_, i) => lerp(q.u0, q.u1, i / 60)).filter((u) => q.bot(u) < y1 && q.top(u) > y0); return on.length ? { u0: on[0], u1: on[on.length - 1] } : null; }; /* (only as much of it as is open there) */ for (const g of [...holes.filter((q) => q.lo < y1 && q.hi > y0).map(part).filter(Boolean), { u0: past + pad, u1: past + pad }]) { const to = Math.min(past, g.u0 - pad); if (to - from > 0.03) list.push([from, to]); from = Math.max(from, g.u1 + pad); } return list; };
    const strip = (mat2, y, tallness, deep, pad = 0.11, bevel = 0.008) => { if (Math.abs(y - tallness / 2) < 1e-3) { tallness += 0.02; y -= 0.01; } /* (what stands on the floor goes a little into it: daylight from under it would shine on its lower edge) */ for (const [u0, u1] of runs(y - tallness / 2, y + tallness / 2, pad)) { const cuts = [u0, u1]; if (curved) { // one piece all along a curve
        const along = [u0, ...wall.segs.map((e) => e.u1).filter((u) => u > u0 + 0.01 && u < u1 - 0.01), u1].map((u) => { const [x, z] = spot(u), n = (u <= 1e-6 && wall.n0) || (u >= len - 1e-6 && wall.n1) || wall.normal(u); return (off, up) => [x + n[0] * off, y + up, z + n[1] * off]; }), t = tallness / 2; sweep(sh, mat2, along, [[-0.01, t], [deep - bevel, t], [deep, t - bevel], [deep, bevel - t], [deep - bevel, -t], [-0.01, -t]]); continue;
      } for (let i = 1; i < cuts.length; i++) { const p = spot(cuts[i - 1]), q = spot(cuts[i]), n = N((cuts[i - 1] + cuts[i]) / 2); beamAt(b, mat2, [p[0] + (n[0] * deep) / 2, y, p[1] + (n[2] * deep) / 2], [q[0] + (n[0] * deep) / 2, y, q[1] + (n[2] * deep) / 2], n, tallness, deep, bevel); } } };
    const trim = `${k}|trim`, f = wf;
    if (f === 'plaster') strip(trim, 0.07, 0.14, 0.022);
    if (f === 'timber') { strip(trim, 0.1, 0.2, 0.05); strip(trim, high - 0.1, 0.2, 0.06); strip(trim, Math.min(1.35, high * 0.48), 0.13, 0.045); const m = Math.max(1, Math.round(len / 1.25)); for (let i = 0; i <= m; i++) { const u = clamp((i / m) * len, 0.08, len - 0.08), g = holes.find((q) => u > q.u0 - 0.24 && u < q.u1 + 0.24), n = N(u); const post = (y0, y1) => y1 - y0 > 0.2 && beamAt(b, trim, P(u, y0, h + 0.02), P(u, y1, h + 0.02), n, 0.15, 0.055, 0.012); if (!g) post(0, high); else post(g.hi + 0.12, high); if (i < m && !curved && !holes.some((q) => q.u1 > u && q.u0 < u + len / m) && i % 2 === 0) beamAt(b, trim, P(u + 0.06, 0.2, h + 0.018), P(u + len / m - 0.06, Math.min(1.3, high * 0.47), h + 0.018), n, 0.12, 0.045, 0.01); } }
    if (f === 'panel') { const top = Math.min(1.15, high * 0.4); strip(trim, 0.09, 0.18, 0.04); strip(trim, top, 0.06, 0.05); strip(trim, top - 0.07, 0.05, 0.03); strip(trim, high - 0.05, 0.1, 0.09, 0, 0.03); strip(trim, high - 0.14, 0.06, 0.045, 0, 0.02); for (const [u0, u1] of runs(0.2, top, 0.13)) { const m = Math.max(1, Math.round((u1 - u0) / 0.62)), wide = (u1 - u0) / m; for (let i = 0; i < m; i++) { const u = u0 + wide * (i + 0.5), n = N(u); beamAt(b, trim, P(u, 0.18, h + 0.006), P(u, top - 0.08, h + 0.006), n, wide, 0.012, 0); if (wide > 0.25) { beamAt(b, trim, P(u, 0.27, h + 0.016), P(u, top - 0.17, h + 0.016), n, wide - 0.14, 0.018, 0.008); beamAt(b, trim, P(u, 0.33, h + 0.026), P(u, top - 0.23, h + 0.026), n, wide - 0.26, 0.014, 0.006); } } } }
    if (f === 'plating') { strip(trim, 0.08, 0.16, 0.03); strip(trim, high - 0.06, 0.12, 0.05); strip(`${k}|strip`, high - 0.17, 0.03, 0.02); }
    if (f === 'planks') { strip(trim, 0.09, 0.18, 0.045); strip(trim, high - 0.09, 0.18, 0.06); const m = Math.max(1, Math.round(len / 1.7)); for (let i = 0; i <= m; i++) { const u = clamp((i / m) * len, 0.07, len - 0.07), g = holes.find((q) => u > q.u0 - 0.2 && u < q.u1 + 0.2); if (!g) beamAt(b, trim, P(u, 0, h + 0.03), P(u, high, h + 0.03), N(u), 0.14, 0.08, 0.016); } }
    if (f === 'logs') { const r = 0.13, rows = Math.floor(high / (r * 1.8)); for (let j = 0; j <= rows; j++) { const y = r * 0.8 + j * r * 1.8; if (y > high) break; for (const [u0, u1] of runs(y - r, y + r, 0.12)) { const m = curved ? Math.max(1, Math.ceil((u1 - u0) / 0.6)) : 1; for (let i = 0; i < m; i++) { const p = V(...P(lerp(u0, u1, i / m), y, h - 0.03)), q = V(...P(lerp(u0, u1, (i + 1) / m), y, h - 0.03)), l = p.distanceTo(q), g = new THREE.CylinderGeometry(r, r, l, 14, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize())); b.add(`${k}|log`, g, { p: p.add(q).multiplyScalar(0.5).toArray() }); } } } }
    if (f === 'stone' && high > 2.6) strip(`${k}|stone`, 0.12, 0.24, 0.04, 0.17, 0.014);
    if (f === 'drapes') { strip(`${k}|gold`, high - 0.06, 0.05, 0.05, 0); for (const [u0, u1] of runs(0.05, high - 0.3, 0.06)) drape(b, `${k}|cloth`, `${k}|gold`, (u, off) => wall.at(u, h + off), (u) => wall.normal(u), u0, u1, high - 0.08); for (const g of holes) if (g.hi < high - 0.35) drape(b, `${k}|cloth`, null, (u, off) => wall.at(u, h + off), (u) => wall.normal(u), g.u0 - 0.06, g.u1 + 0.06, high - 0.08, g.hi + 0.08); }
  }
  for (const [mat, t] of Object.entries(lips)) b.add(mat, smooth(t));
  for (const [mat, t] of Object.entries(rocks)) b.add(mat, round(smooth(t, 1e-4), S, side === 'room' && S.rock)); // (points any further apart are not one: moved together, they would leave the edge of a door)
  for (const loop of S.loops) for (const [i, c] of [...loop.caps, ...loop.ends].entries()) { const beyond = S.roomOf(c.wall.he.twin?.face), yard = side !== 'room' && !S.roofed(beyond); if (c.wall.dash === 'none' || c.wall.dash === 'fence' || S.glass.has(c.wall.w.id)) continue; const high = yard ? 1.9 : side === 'room' ? H : outerHigh(S, beyond, H), base = out ? -skirt : 0; const m = side === 'room' ? `${k}|wall` : outsideMat(k, c.wall.w), n = [c.n[0], 0, c.n[1]], end = i >= loop.caps.length, l = Math.hypot(c.B[0] - c.A[0], c.B[1] - c.A[1]) || 1, B = end ? c.B.map((v, j) => v + ((v - c.A[j]) / l) * 0.002) : c.B /* (a hair over the other room's half) */, rows = loop.walls.some((w) => w.dash !== 'none' && !S.glass.has(w.w.id) && rockOf(w.w)) ? rowsOf(base, high) : [base, high], [p, q] = [c.A, B].map(([x, z]) => rows.map((y) => [[x, y, z]])); zip(p, q, (a, d, e) => sh.tri(m, a[0], d[0], e[0], n)); }
}

// Rock is built of small pieces. All that share an edge going up have the same points along it, or specks of sky show between
// them: every so often from the floor, and at the bottom and top of the openings there.
const ROW = 0.18, rowsOf = (base, top, at = []) => { const set = [base, top, ...at].filter((y) => y >= base && y <= top), out = [...set]; for (let y = base + ROW; y < top; y += ROW) if (!set.some((q) => Math.abs(q - y) < 0.05)) out.push(y); return out.sort((p, q) => p - q).filter((y, i, all) => !i || y - all[i - 1] > 1e-6); };
// The surface between two such edges, whatever points each has. left, right: from the bottom up · put(a, b, c)
function zip(left, right, put) { const y = (p) => p[0][1]; let i = 0, j = 0; while (i < left.length - 1 || j < right.length - 1) { const a = left[i], b = right[j]; if (j >= right.length - 1 || (i < left.length - 1 && y(left[i + 1]) <= y(right[j + 1]))) put(a, b, left[++i]); else put(a, b, right[++j]); } }

// Light that turns gently where rock walls meet each other and the roof, as if it were all one surface.
const lean = (n, i, x, y, z, k) => { const a = lerp(n.getX(i), x, k), b = lerp(n.getY(i), y, k), c = lerp(n.getZ(i), z, k), l = Math.hypot(a, b, c) || 1; n.setXYZ(i, a / l, b / l, c / l); };
function round(g, S, roofed) {
  const p = g.attributes.position, n = g.attributes.normal, corners = S.loops.flatMap((l) => l.walls.flatMap((w) => [w.n0 && { at: w.segs[0].A, n: w.n0 }, w.n1 && { at: w.segs[w.segs.length - 1].B, n: w.n1 }].filter(Boolean)));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let c = null, d = 0.7; for (const q of corners) { const e = Math.hypot(q.at[0] - x, q.at[1] - z); if (e < d) { d = e; c = q; } } if (c) lean(n, i, c.n[0], n.getY(i), c.n[1], 1 - d / 0.7);
    if (roofed) { const k = 1 - clamp((S.top(x, z) - y) / 0.5, 0, 1); if (k > 0) { const nx = n.getX(i), nz = n.getZ(i), l = Math.hypot(nx, nz) || 1; lean(n, i, (nx / l) * 0.7, -0.7, (nz / l) * 0.7, k); } }
  } return g;
}
function meet(g, S) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const q = S.area.near(p.getX(i), p.getZ(i), (e) => (e.e?.wall || e.wall)?.dash !== 'none'), k = q ? 1 - clamp(q.d / 0.5, 0, 1) : 0; if (k > 0) lean(n, i, q.n[0] * 0.7, -0.7, q.n[1] * 0.7, k); } return g; }
// Where two rooms open into each other under ceilings of different heights: what fills the step between them.
function hang(sh, S, wall, k) {
  const r = S.roomOf(wall.he.twin?.face); if (!r || r.open || r === S.room || S.group?.has(r.id)) return; const O = measureFrom(S, r.id), bent = !!(S.curve || O.curve), uneven = !!(S.rock || O.rock); if (!S.rock && !O.rock && !bent && Math.abs(S.H - O.H) < 0.02) return;
  // how high each comes along the wall. One that curves is flat between its folds, and one of rock between the points it was divided at (see fine): gaps open beside it if this isn't
  const n = Math.max(1, Math.ceil(wall.len / (bent ? 0.12 : 0.3))), more = bent ? 0.03 : 0.1, least = bent || uneven ? 0.002 : 0.01, tidy = (us) => us.sort((p, q) => p - q).filter((u, i) => !i || u - us[i - 1] > 1e-5), even = Array.from({ length: n + 1 }, (_, i) => (i / n) * wall.len);
  const [low, top] = [O, S].map((Q) => { const us = tidy(Q.rock ? wall.segs.flatMap((e) => [e.u0, e.u1, ...rimAlong(Q, e.p, e.q).map((t) => lerp(e.u0, e.u1, t))]) : Q.solid && Q.curve.barrel ? wall.segs.flatMap((e) => [e.u0, e.u1, ...foldsAlong(Q.curve, e.p, e.q).map((t) => lerp(e.u0, e.u1, t))]) : [...even]), y = us.map((u) => Q.top(...wall.at(u, 0))); return { us, at: (u) => { let i = 1; while (i < us.length - 1 && us[i] < u) i++; return lerp(y[i - 1], y[i], clamp((u - us[i - 1]) / (us[i] - us[i - 1]), 0, 1)); } }; });
  const spot = (u) => { const [x, z] = wall.at(u, 0); return { u, x, z, low: low.at(u), top: top.at(u) }; }, line = tidy([...low.us, ...top.us]).map(spot).flatMap((q, i, all) => { const p = all[i - 1], a = p && p.top - p.low, b = q.top - q.low; return p && a * b < 0 ? [spot(lerp(p.u, q.u, a / (a - b))), q] : [q]; }); // and where one goes above the other
  for (let i = 1; i < line.length; i++) { const p = line[i - 1], q = line[i], m = wall.normal((p.u + q.u) / 2); if (Math.max(p.top - p.low, q.top - q.low) > least) sh.quad(`${k}|${S.rock ? 'roof' : S.curve && !S.solid ? 'glass' : 'wall'}`, [p.x, Math.min(p.low, p.top + more), p.z], [q.x, Math.min(q.low, q.top + more), q.z], [q.x, q.top + more, q.z], [p.x, p.top + more, p.z], [m[0], 0, m[1]]);
    // a curved ceiling stops a hair short of the line between them, and a flat one only just meets it: strips hidden just above the edge of each cover that
    const over = (p.top + q.top - p.low - q.low) / 2; if (over > 0.001 || ((bent || uneven) && over > -0.001 && S.room.id < r.id)) for (const [y, s] of [...(bent ? [['top', 0.007]] : []), ['low', O.rock ? -0.003 : O.curve ? -0.007 : -0.05]]) { const at = (e, k) => [e.x + m[0] * k, e[y] + 0.002, e.z + m[1] * k]; sh.quad(`${k}|${S.curve && !S.solid ? 'glass' : 'wall'}`, at(p, s), at(q, s), at(q, -Math.sign(s) * 0.001), at(p, -Math.sign(s) * 0.001), [0, -1, 0]); } }
}

// The floor or ceiling of a face, all the way to the middle of its walls.
function slabOf(face, at, y) {
  const ring = (p) => p.map((q) => new THREE.Vector2(...at(q[0], q[1]))), a = ring(face.poly), holes = (face.holes || []).map((h) => ring(h.poly)); if (THREE.ShapeUtils.isClockWise(a)) a.reverse(); holes.forEach((h) => { if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); });
  const all = [...a, ...holes.flat()]; let f = []; try { f = THREE.ShapeUtils.triangulateShape(a, holes); } catch { /* an impossible shape */ } return f.map((t) => t.map((i) => [all[i].x, y, all[i].y]));
}
// The openings stairs and ladders going up make in a room's ceiling, as rings like a room's holes, so its beams stop at them
// (only those wholly inside the room). Sizes as the pieces cut them, with a little room for their frames.
const WELLS = ['stairs', 'stairs_spiral', 'ladder'];
function stairWells(S, H = S.H, all = false) { // all: those that reach out of the room too
  const out = []; if (S.open) return out;
  for (const it of S.floor.items || []) {
    if (!(WELLS.includes(it.kind) || isPathed(it.kind)) || !linkDirs(it).includes('up')) continue;
    const s = it.d3?.s || 1, w = ((it.w || 1) * S.M) / s, d = ((it.h || 1) * S.M) / s, [X, Z] = S.at(it.x, it.y), r = (-(it.rot || 0) * PI) / 180, c = Math.cos(r), n = Math.sin(r);
    let list = null, pts; if (isPathed(it.kind)) list = openingsOf(runsOf(it.kind, w, d, it.d3), H / s); else if (it.kind === 'stairs_spiral') pts = Array.from({ length: 28 }, (_, i) => [Math.cos((i / 28) * 2 * PI) * (w / 2 + 0.08), Math.sin((i / 28) * 2 * PI) * (w / 2 + 0.08)]);
    else { const W = Math.min(0.5, w * 0.8), q = Math.max(0.8, W + 0.3), [cz, hw, hd] = it.kind === 'ladder' ? [-d / 2 + q * 0.2, q / 2 + 0.1, q / 2 + 0.1] : [-d * 0.17, w / 2 + 0.09, d * 0.31 + 0.1]; pts = [[-hw, cz - hd], [hw, cz - hd], [hw, cz + hd], [-hw, cz + hd]]; }
    for (const one of list || [pts]) { const ring = one.map(([x, z]) => [X + (x * c + z * n) * s, Z + (-x * n + z * c) * s]); if (all || ring.every(([x, z]) => S.area.inside(x, z))) out.push(ring); }
  }
  return out;
}
// A floor with pools let into it. Where they lie clear of its walls and of each other it is laid round them in one piece; otherwise they are cut out of it
function sinkIn(flat, face, at, rings) {
  const edges = [face.poly, ...(face.holes || []).map((h) => h.poly)].map((p) => p.map((q) => at(q[0], q[1]))), y = flat[0]?.[0][1] ?? 0, hit = (p, q) => p.some((a, i) => { const b = p[(i + 1) % p.length]; return q.some((c, j) => { const d = q[(j + 1) % q.length], s = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]); return s(a, b, c) > 0 !== s(a, b, d) > 0 && s(c, d, a) > 0 !== s(c, d, b) > 0; }); });
  const clear = rings.every((r, i) => inRing(edges[0], ...r[0]) && !edges.slice(1).some((e) => inRing(e, ...r[0]) || inRing(r, ...e[0])) && !edges.some((e) => hit(r, e)) && !rings.some((q, j) => j !== i && (inRing(q, ...r[0]) || (j > i && hit(r, q))))); if (!clear) return cutOut(flat, rings);
  const v2 = (r, cw) => { const l = r.map((q) => new THREE.Vector2(...q)); if (THREE.ShapeUtils.isClockWise(l) !== cw) l.reverse(); return l; }, a = v2(edges[0], false), holes = [...edges.slice(1), ...rings].map((r) => v2(r, true)), all = [...a, ...holes.flat()]; let f = []; try { f = THREE.ShapeUtils.triangulateShape(a, holes); } catch { return cutOut(flat, rings); } return f.map((t) => t.map((i) => [all[i].x, y, all[i].y]));
}
// What is left of flat triangles ([[x, y, z] ×3]) once the rings ([[x, z]…], openings in the floor above) are taken out of them
function cutOut(tris, rings) {
  const y = tris[0]?.[0][1] ?? 0, holes = rings.flatMap((r) => { let f = []; try { f = THREE.ShapeUtils.triangulateShape(r.map((p) => new THREE.Vector2(p[0], p[1])), []); } catch { /* an impossible shape */ } return f.map((t) => { const q = t.map((i) => r[i]); return (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0 ? [q[0], q[2], q[1]] : q; }); });
  const clip = (poly, a, b, left) => { const side = (p) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * (left ? 1 : -1), out = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q); if (sp >= 0) out.push(p); if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return out.length >= 3 ? out : null; };
  let polys = tris.map((t) => t.map((p) => [p[0], p[2]]));
  for (const h of holes) { const next = []; for (let poly of polys) for (let i = 0; i < 3 && poly; i++) { const outside = clip(poly, h[i], h[(i + 1) % 3], false); if (outside) next.push(outside); poly = clip(poly, h[i], h[(i + 1) % 3], true); } polys = next; } // (what is inside all three sides is the opening)
  return polys.flatMap((p) => p.slice(2).map((_, i) => [p[0], p[i + 1], p[i + 2]].map(([x, z]) => [x, y, z])));
}
// Lines across a room, cut where it ends: [[x0, z0, x1, z1]…] · dir: the way they run
function across(rings, dir, gap, from = 0) {
  const [dx, dz] = dir, side = [-dz, dx], out = []; let lo = Infinity, hi = -Infinity; for (const [x, z] of rings[0]) { const v = x * side[0] + z * side[1]; lo = Math.min(lo, v); hi = Math.max(hi, v); } const n = Math.max(1, Math.round((hi - lo) / gap)), step = (hi - lo) / n;
  for (let i = 0; i < n; i++) { const v = lo + step * (i + 0.5) + from, cuts = []; for (const r of rings) for (let j = 0, k = r.length - 1; j < r.length; k = j++) { const va = r[k][0] * side[0] + r[k][1] * side[1] - v, vb = r[j][0] * side[0] + r[j][1] * side[1] - v; if (va > 0 === vb > 0) continue; const t = va / (va - vb); cuts.push(lerp(r[k][0], r[j][0], t) * dx + lerp(r[k][1], r[j][1], t) * dz); } cuts.sort((p, q) => p - q); for (let j = 1; j < cuts.length; j += 2) if (cuts[j] - cuts[j - 1] > 0.2) out.push([dx * cuts[j - 1] + side[0] * v, dz * cuts[j - 1] + side[1] * v, dx * cuts[j] + side[0] * v, dz * cuts[j] + side[1] * v]); }
  return out;
}
// the same lines, less what lies over these holes (which may touch, overlap or reach past the walls)
function lessHoles(lines, holes, dir, wide) {
  if (!holes.length) return lines; const [dx, dz] = dir, side = [-dz, dx];
  return lines.flatMap(([x0, z0, x1, z1]) => {
    const from = x0 * dx + z0 * dz, to = x1 * dx + z1 * dz, v0 = x0 * side[0] + z0 * side[1], gone = [];
    for (const r of holes) for (const off of [-wide, 0, wide]) { const cuts = []; for (let j = 0, k = r.length - 1; j < r.length; k = j++) { const va = r[k][0] * side[0] + r[k][1] * side[1] - v0 - off, vb = r[j][0] * side[0] + r[j][1] * side[1] - v0 - off; if (va > 0 === vb > 0) continue; const t = va / (va - vb); cuts.push(lerp(r[k][0], r[j][0], t) * dx + lerp(r[k][1], r[j][1], t) * dz); } cuts.sort((p, q) => p - q); for (let j = 1; j < cuts.length; j += 2) gone.push([cuts[j - 1] - 0.08, cuts[j] + 0.08]); }
    gone.sort((p, q) => p[0] - q[0]); const out = []; let at = from; for (const [a, b] of [...gone, [to, to]]) { if (Math.min(a, to) - at > 0.2) out.push([dx * at + side[0] * v0, dz * at + side[1] * v0, dx * Math.min(a, to) + side[0] * v0, dz * Math.min(a, to) + side[1] * v0]); at = Math.max(at, b); } return out;
  });
}
// split wherever an edge is too long; both sides of an edge split it alike, so no cracks open
function fine(tris, max) {
  const long = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]) > (typeof max === 'number' ? max : max((a[0] + b[0]) / 2, (a[2] + b[2]) / 2)), mid = (a, b) => [(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2];
  for (let pass = 0; pass < 9 && tris.length < 16000; pass++) { let cut = false; tris = tris.flatMap(([a, b, c]) => { const q = [long(a, b), long(b, c), long(c, a)], n = q.filter(Boolean).length; if (!n) return [[a, b, c]]; cut = true; if (n === 3) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]]; } while (n === 1 ? !q[0] : q[2]) { [a, b, c] = [b, c, a]; q.push(q.shift()); } const x = mid(a, b); if (n === 1) return [[a, x, c], [x, b, c]]; const y = mid(b, c); return [[x, b, y], [a, x, y], [a, y, c]]; }); if (!cut) break; }
  return tris;
}
// A room's ceiling as it lies flat, and that of a rock one in the small pieces it is bent from. Those are kept with the room's
// outline: a room open to this one needs the very same points along the edge they share (see hang)
const lidOf = (S, H) => (S.voids?.length ? cutOut(slabOf(S.face, S.at, H), S.voids) : slabOf(S.face, S.at, H)), sheets = new WeakMap();
function rockSheet(S, tris = lidOf(S, S.H)) {
  const key = [S.ox, S.oy, S.M, tris[0]?.[0][1], tris.length].join(), had = sheets.get(S.face); if (had?.key === key) return Array.from({ length: had.at.length / 9 }, (_, i) => [0, 3, 6].map((k) => [had.at[i * 9 + k], had.at[i * 9 + k + 1], had.at[i * 9 + k + 2]]));
  const most = clamp((Math.sqrt(S.face.area) * S.M) / 60, 0.2, 0.6), list = fine(tris, (x, z) => (S.area.near(x, z).d < 0.45 ? Math.min(0.14, most) : most)); /* finer by the walls, where it bends most */ sheets.set(S.face, { key, at: Float64Array.from(list.flat(2)) }); return list;
}
// how far along the line from p to q it has a point, 0 to 1
function rimAlong(S, p, q) { const dx = q[0] - p[0], dz = q[1] - p[1], l = dx * dx + dz * dz || 1, out = []; for (const t of rockSheet(S)) for (const [x, , z] of t) { const k = ((x - p[0]) * dx + (z - p[1]) * dz) / l; if (k > 1e-6 && k < 1 - 1e-6 && Math.abs((x - p[0]) * dz - (z - p[1]) * dx) < 1e-6 * Math.sqrt(l)) out.push(k); } return out; }
// A ceiling of plaster, wood or stone that rises above the walls, with its beams and the walls below it carried on up.
const RIBS = { plating: { arches: 1.7, along: 0, wide: 0.14, deep: 0.12 }, beams: { arches: 1.15, along: 0, wide: 0.15, deep: 0.2, trusses: 3.4 }, planks: { arches: 1.7, along: 0, wide: 0.11, deep: 0.13 }, coffers: { arches: 1.3, along: 1.3, wide: 0.18, deep: 0.18 }, stone: { arches: 3, along: 0, wide: 0.32, deep: 0.2, ridge: false }, starred: { arches: 1.15, along: 0, wide: 0.11, deep: 0.1 } };
// gold stars painted on a ceiling, flat or curved: large ones here and there, small ones between
function paintStars(sh, S, k, H, up = () => 0) {
  const r = seeded(29), all = S.area.rings.flat(), gone = [...stairWells(S, H, true), ...(S.voids || [])], [x0, x1, z0, z1] = [0, 1].flatMap((c) => [Math.min(...all.map((p) => p[c])), Math.max(...all.map((p) => p[c]))]), step = Math.max(0.62, Math.sqrt(((x1 - x0) * (z1 - z0)) / 420)); let n = 0;
  for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) {
    n += 1; const px = x + (r() - 0.5) * step * 0.7, pz = z + (r() - 0.5) * step * 0.7, s = n % 3 ? 0.045 + r() * 0.03 : 0.1 + r() * 0.05, a = r() * 6.3; if (!S.area.inside(px, pz) || S.area.near(px, pz).d < s + 0.16 || gone.some((h) => inPoly([px, pz], h))) continue; const e = 0.05, y = up(px, pz), dx = (up(px + e, pz) - y) / e, dz = (up(px, pz + e) - y) / e, L = Math.hypot(dx, dz, 1); if (L > 4) continue; // (where it stands nearly upright, by the wall)
    const N = [dx / L, -1 / L, dz / L], U = [1 / Math.hypot(1, dx), dx / Math.hypot(1, dx), 0], W = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]], at = (t, q) => [0, 1, 2].map((c) => [px, H + y, pz][c] + N[c] * 0.016 + (U[c] * Math.cos(t) + W[c] * Math.sin(t)) * q), pt = (i) => at(a + (i * Math.PI) / 8, i % 2 ? s * 0.24 : i % 4 ? s * 0.55 : s); for (let i = 0; i < 16; i++) sh.tri(`${k}|star`, at(0, 0), pt(i), pt(i + 1), N);
  }
}
function solidCeiling(sh, S, k, c, H, joins) {
  const C = S.curve, holes = S.area.rings.slice(1), to = partsOf(sh, k); buildShell((p, ...a) => sh.tri(`${k}|${p}`, ...a), 'roof', C, H, { less: holes.length ? (tris) => cutOut(tris, holes) : null });
  if (c === 'starred') paintStars(sh, S, k, H, C.up); if (RIBS[c]) buildRibs(to, c === 'stone' ? 'stone' : 'beam', C, H, { holes: [...holes, ...stairWells(S, H)], ...RIBS[c] });
  buildEnds((e, a, b, d, f) => { const w = e.e?.wall || e.wall, n = [e.n[0], 0, e.n[1]]; if (joins(w)) return; const glass = w && S.glass.has(w.w.id), l = 0.002 / (Math.hypot(b[0] - a[0], b[2] - a[2]) || 1), lap = ([x, y, z], s, down = 0) => (glass ? [x, y, z] : [x + (b[0] - a[0]) * l * s, y - down, z + (b[2] - a[2]) * l * s]); /* (a hair over the next piece, and over the top of the wall below, so nothing shows along the seams) */ sh.quad(`${(!glass && w && S.keyAt?.(w)) || k}|${glass ? 'glass' : 'wall'}`, lap(a, -1, 0.02), lap(b, 1, 0.02), lap(d, 1), lap(f, -1), n); if (glass) bar(to, 'frame', f, d, 0.1, 0.1); }, C, S.area.edges, H, { foot: (e) => { // where it comes down to the top of a wall: a lip hidden behind it, so no daylight shows between them (nearly upright, or one who looks almost straight up sees past it)
    const w = e.e?.wall || e.wall, { A, B, n } = e, L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (!w || w.dash === 'none' || w.dash === 'fence' || S.glass.has(w.w.id)) return;
    const dx = ((B[0] - A[0]) / L) * 0.012, dz = ((B[1] - A[1]) / L) * 0.012, up = ([x, z], s) => { const on = S.area.inside(x + dx * s * 2, z + dz * s * 2) ? 0 : s; return [x - n[0] * 0.001 + dx * on, H + 0.06, z - n[1] * 0.001 + dz * on]; }; // (reaching past the corners, but not out into the room)
    sh.quad(`${S.keyAt?.(w) || k}|wall`, [A[0], H - 0.001, A[1]], [B[0], H - 0.001, B[1]], up(B, 1), up(A, -1), [n[0], 0, n[1]]);
  } });
  // over the tops of the walls, out to their middle, as a flat ceiling goes: some of them step back behind the end of a railing, or are uneven rock
  for (const { A, B, e } of S.area.edges) { const w = e?.wall; if (!w || w.dash === 'none' || S.glass.has(w.w.id)) continue; const far = (P, p) => [lerp(P[0], p[0], 1.4), H, lerp(P[1], p[1], 1.4)]; sh.quad(`${k}|roof`, [A[0], H, A[1]], [B[0], H, B[1]], far(B, e.q), far(A, e.p), [0, -1, 0]); }
}
function buildCeiling(b, sh, S, k, look, H, flat) {
  const c = look.ceil, rings = S.area.rings, mat = `${k}|roof`, joins = (w) => { const r = w?.dash === 'none' && S.roomOf(w.he.twin?.face); return !!r && !r.open && r !== S.room; }; /* open to the next room: see hang */ if (c === 'sky') return;
  if (S.solid) { solidCeiling(sh, S, k, c, H, joins); return; }
  if (S.curve && !flat) { buildRoof(partsOf(sh, k), S.curve, H, { holes: (S.face.holes || []).map((h) => h.poly.map((q) => S.at(q[0], q[1]))), stain: stained(look), ends: (x, z) => { const q = S.area.near(x, z); return !joins(q?.e?.wall || q?.wall); } }); return; }
  const tris = lidOf(S, H);
  if (c === 'rock') { const list = rockSheet(S, tris), known = new Map(), low = (q) => { const id = `${q[0].toFixed(3)},${q[2].toFixed(3)}`; if (!known.has(id)) known.set(id, S.top(q[0], q[2])); return [q[0], known.get(id), q[2]]; }, g = smooth(list.flatMap((t) => t.flatMap(low))), n = g.attributes.normal; let way = 0; for (let i = 0; i < n.count; i++) way += n.getY(i); if (way > 0) { for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; } b.add(mat, meet(g, S)); return; }
  if (c === 'tent') { tentRoof(b, [`${k}|cloth`, `${k}|cloth2`], `${k}|gold`, rings[0], [0, 0], H); for (const t of tris) sh.tri(`${k}|dim`, ...t.map((q) => [q[0], H + 0.02, q[2]]), [0, -1, 0]); return; }
  for (const t of tris) sh.tri(c === 'glass' ? `${k}|glass` : mat, ...t, [0, -1, 0]);
  const long = S.loops[0].edges.reduce((m, e) => (Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]) > m.l ? { l: Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]), d: e.d } : m), { l: 0, d: [1, 0] }).d; let a = [0, 0, 0, 0]; for (const [x, z] of rings[0]) { const u = x * long[0] + z * long[1], v = -x * long[1] + z * long[0]; a = [Math.min(a[0], u), Math.max(a[1], u), Math.min(a[2], v), Math.max(a[3], v)]; } const wide = a[1] - a[0] >= a[3] - a[2], short = wide ? [-long[1], long[0]] : long, other = wide ? long : [-long[1], long[0]];
  const wells = [...stairWells(S, H, true), ...(S.voids || [])], bars = (dir, gap, t, d, y) => { for (const [x0, z0, x1, z1] of lessHoles(across(rings, dir, gap), wells, dir, d / 2 + 0.02)) beamAt(b, mats, [x0, y, z0], [x1, y, z1], [-dir[1], 0, dir[0]], d, t, 0.014); }, mats = c === 'glass' ? `${k}|glaze` : `${k}|beam`;
  if (c === 'starred') { paintStars(sh, S, k, H); bars(short, 1.9, 0.12, 0.09, H - 0.045); } if (c === 'beams') { bars(short, 1.05, 0.15, 0.2, H - 0.1); if (Math.min(a[1] - a[0], a[3] - a[2]) > 4.5) bars(other, 3.4, 0.24, 0.26, H - 0.28); } if (c === 'plating') { bars(short, 1.9, 0.16, 0.1, H - 0.05); if (Math.min(a[1] - a[0], a[3] - a[2]) > 1.6) for (const [x0, z0, x1, z1] of lessHoles(across(rings, other, Math.max(1.9, (wide ? a[3] - a[2] : a[1] - a[0]) / 2)), wells, other, 0.16)) beamAt(b, `${k}|strip`, [x0, H - 0.1, z0], [x1, H - 0.1, z1], [-other[1], 0, other[0]], 0.03, 0.09, 0.006); } if (c === 'planks') bars(short, 0.9, 0.12, 0.15, H - 0.07); if (c === 'coffers') { bars(short, 1.3, 0.2, 0.2, H - 0.1); bars(other, 1.3, 0.2, 0.2, H - 0.1); } if (c === 'glass') { bars(short, 0.8, 0.05, 0.08, H - 0.03); bars(other, 1.6, 0.06, 0.1, H - 0.03); }
}

// limewash, smoothed with a trowel
function plaster() {
  const N = 1024, c = document.createElement('canvas'), r = seeded(3); c.width = c.height = N; const x = c.getContext('2d'); x.fillStyle = '#ece9e3'; x.fillRect(0, 0, N, N);
  const all = (px, py, m, f) => { for (const p of [0, N, -N]) for (const q of [0, N, -N]) if (px + p > -m && px + p < N + m && py + q > -m && py + q < N + m) f(px + p, py + q); };
  for (let i = 0; i < 190; i++) { const s = 60 + r() * 170, d = r() < 0.5, a = 0.02 + r() * 0.04; all(r() * N, r() * N, s, (p, q) => { const g = x.createRadialGradient(p, q, 0, p, q, s); g.addColorStop(0, d ? `rgba(120,100,78,${a})` : `rgba(255,255,255,${a * 2})`); g.addColorStop(1, 'rgba(200,190,175,0)'); x.fillStyle = g; x.fillRect(p - s, q - s, s * 2, s * 2); }); }
  for (let i = 0; i < 900; i++) { const a = r() * 6.3, l = 30 + r() * 90, b = r() * 1.2 - 0.6; x.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(110,95,78,.028)'; x.lineWidth = 2 + r() * 7; x.lineCap = 'round'; all(r() * N, r() * N, 130, (p, q) => { x.beginPath(); x.moveTo(p, q); x.quadraticCurveTo(p + Math.cos(a) * l * 0.5, q + Math.sin(a) * l * 0.5, p + Math.cos(a + b) * l, q + Math.sin(a + b) * l); x.stroke(); }); }
  for (let i = 0; i < 9000; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.2)' : 'rgba(80,68,54,.09)'; x.fillRect(r() * N, r() * N, 1 + r() * 2, 1 + r() * 2); }
  return texture(c, true);
}
const rock = () => ground(9, { grit: 1, blotch: 0.15, cracks: 2 });
// how many blades of grass, or loose stalks, to a square metre; and two bent stalks lying about
const STREWN = { grass: 60, hay: 34, straw: 80 };
const STALKS = [[-0.1, 0, 0.02, 0.02], [0.01, 0.05, -0.07, 0.06]].flatMap(([x, z, dx, dz]) => { const L = 0.17, a = Math.atan2(dz - z, dx - x), c = Math.cos(a), s = Math.sin(a), w = 0.004, p = [[0, 0.004], [L / 2, 0.028], [L, 0.008]], at = ([l, y], k) => [x + c * l - s * w * k, y, z + s * l + c * w * k]; return [0, 1].flatMap((i) => [at(p[i], -1), at(p[i + 1], 1), at(p[i + 1], -1), at(p[i], -1), at(p[i], 1), at(p[i + 1], 1)].flat()); });
const GROUND = { stone: () => flagstones(3), wood: () => woodGrain(3, 6), tile: () => marbleStone(5, true), marble: () => marbleStone(9), carpet: () => weave(4, true), dirt: () => ground(7), tilled: () => furrows(6), rock, grass: () => ground(4), hay: () => hayEarth(5), straw: () => strawBed(8), barn: () => planking(11, 5, 1.3), cobble: () => cobbles(6), tatami: () => tatami(), mosaic: () => mosaicFloor(), zellige: () => zellige(), water: null, plate: () => platingTexture(11, 3) };
const TILE = { stone: 2.4, wood: 2.2, tile: 1.8, marble: 3, carpet: 0.7, dirt: 2.2, tilled: 2.032, rock: 2.4, grass: 2.4, hay: 2.6, straw: 2, barn: 2.2, cobble: 1.7, tatami: 3.64, mosaic: 2.4, zellige: 1.6, water: 3, plate: 3 };
const WALL = { concrete: ['concrete', 2.4], stucco: ['stucco', 1.6], plaster: ['plaster', 3], timber: ['plaster', 3], panel: ['plaster', 3], drapes: ['plaster', 3], stone: ['ashlar', 2.2], brick: ['brick', 0.95], planks: ['boards', 1.5], logs: ['boards', 1.5], rock: ['rock', 2.6], fitted: ['fitted', 2.6], chevron: ['chevron', 1.9], adobe: ['adobe', 2.2], painted: ['painted', 1.6], starred: ['starred', 1.2], plating: ['plating', 2.8] };

const METAL = { roughness: 0.45, metalness: 0.25 }, DIRTY = (type) => !['starship', 'cave', 'vehicle'].includes(type);
//   S: from measureRoom · design: the room's look · from: what you came in by (a door's or a stair's id) · busy: [{ x, z, r }] furniture to keep clear of
export function createPlanRoom({ S, design, from = '', busy = [], beside = [] }) {
  const { type, floor, room: mine, H, open } = S, group = new THREE.Group(), b = new Builder(), sh = Object.assign(new Shapes(), { grime: new Grime() }), textures = {}, mats = {}, tiles = {}, looks = new Map();
  const vehicle = type === 'vehicle' ? vehicleOf(S.plan) : null, skin = type !== 'vehicle' ? type : ['plating', 'plaster'].includes(vehicle?.look.finish) ? 'starship' : 'ship'; // a vehicle is built like one ship or the other
  const tex = (k, f) => (textures[k] ||= f()), art = { plaster: () => plaster(), ashlar: () => ashlar(5, type === 'dungeon' ? 1.6 : 1), brick: () => ashlar(12, 0.8), boards: () => planking(4, 6, 0.6), rock, wood: () => woodGrain(6), fitted: () => fittedStone(), chevron: () => chevronStone(), adobe: () => adobe(), concrete: () => concrete(), stucco: () => stucco(), painted: () => bandedPaint(), starred: () => zellige(), plating: () => platingTexture(7, 4) };
  const dock = type === 'dock', sunk = berthUp(type, mine), lay = (y = 0) => b.base.makeTranslation(0, y - sunk, 0); // sunk: how much lower than the boards of a dock this room lies; everything is built from those
  const kit = createFurniture(group, b), { stations, add } = createStations(group, kit);

  // ── which rooms can be seen from here ──
  const seen = new Map([[mine.id, S]]), glimpse = (r) => { if (!r || seen.has(r.id) || (seen.size > 6 && !r.void)) return; if (floor._faces.rooms.some((f) => f.roomId === r.id)) seen.set(r.id, measureFrom(S, r.id)); };
  const showing = (Q) => { for (const l of Q.loops) for (const wall of l.walls) { const to = Q.roomOf(wall.he.twin?.face); if (to && to !== Q.room && (wall.dash === 'none' || wall.dash === 'fence' || Q.glass.has(wall.w.id) || wall.gaps.some((g) => seeInto(g) || g.v.see || g.v.glass || (Q.open && to.open)))) glimpse(to); } };
  showing(S); for (const Q of [...seen.values()].slice(1)) if (Q.open || seen.size < 4) showing(Q);

  // The roofed rooms of a storey that can be looked into from outside, past a fence or where there is no wall: covered walks, galleries, and what lies open behind them
  const airy = (on) => { const all = on.floor._faces?.rooms || [], clear = (e) => ['none', 'fence'].includes(e.wall.style?.dash), hes = (f) => [...f.hes, ...(f.holes || []).flatMap((h) => h.hes)], has = (f) => on.roofed(on.roomOf(f)), got = new Set(all.filter((f) => has(f) && hes(f).some((e) => clear(e) && !on.roofed(on.roomOf(e.twin?.face)))));
    for (const f of got) for (const e of hes(f)) { const r = clear(e) && on.roomOf(e.twin?.face), q = r && on.roofed(r) && all.find((x) => x.roomId === r.id); if (q) got.add(q); }
    const d = (f) => Math.hypot(...S.at(f.label[0], f.label[1])); return [...got].sort((p, q) => d(p) - d(q)).slice(0, 12).map((f) => f.roomId); };
  // Outdoors, or through a window, the rest of the building can be seen too: other wings and houses, and into rooms whose windows face these
  const near = new Set(seen.keys()), lookAt = (Q) => (Q === S ? design : lookOver(Q.floor, Q.room, type)), looksOut = (Q) => Q.open || letsSky(lookAt(Q)) || Q.loops.some((l) => l.walls.some((w) => { const to = Q.roomOf(w.he.twin?.face); return (!to || to.open) && (w.dash === 'none' || w.dash === 'fence' || Q.glass.has(w.w.id) || w.gaps.some(seeInto)); })), outlook = [...seen.values()].some(looksOut);
  if (outlook) {
    const rest = floor._faces.rooms.filter((f) => f.roomId && !seen.has(f.roomId)).map((f) => measureFrom(S, f.roomId)), d = (Q) => Q.area.near(0, 0)?.d || 0;
    for (const Q of rest.filter((q) => q.open).sort((p, q) => d(p) - d(q)).slice(0, 16)) seen.set(Q.room.id, Q);
    for (const id of airy(S)) if (!seen.has(id)) seen.set(id, measureFrom(S, id));
    for (const Q of acrossFrom(S, rest.filter((q) => !q.open && !seen.has(q.room.id))).slice(0, 7)) seen.set(Q.room.id, Q);
  }
  // the other storeys, each as high as it stands above this one
  const levels = [...new Set(S.plan.floors.filter((f) => f.walls.length && (isShip(type) || f.level >= 0)).map((f) => f.level))].sort((p, q) => p - q), mineAt = levels.includes(floor.level) ? levels.indexOf(floor.level) : floor.level, tiers = storeysOf(S.plan, type), upTo = (f) => tiers.base(f.level) - tiers.base(floor.level), under = levels.length > 0 && mineAt > 0;
  const roofless = open || letsSky(design), others = outlook ? S.plan.floors.filter((f) => f !== floor && levels.includes(f.level) && f.rooms.length && !(upTo(f) > 0 && (H + (S.curve?.rise || 0) > tiers.high(floor.level) + 0.1 ? overlaps(S, f) : roofless && !open && overlaps(S, f, 0.6)))) : [];
  const { covered } = tiers, eave = (r, own) => (covered.has(r.id) || tiers.set(r) ? tiers.eave(r) : Math.max(tiers.usual, own || 0)); // how high its walls go on the outside: as on the 3D map
  const crowned = outlook && type !== 'cave' && levels.length > 0 && others.length === S.plan.floors.filter((f) => f !== floor && levels.includes(f.level) && f.rooms.length).length, noRoof = new Set(S.plan.floors.flatMap((f) => (f._faces?.rooms || []).flatMap((q) => { const r = f.rooms.find((x) => x.id === q.roomId); if (!r || r.open) return []; return letsSky(r === mine ? design : lookOver(f, r, type)) ? [r.id] : []; })));

  // ── openings in the floor ("open to below"): from underneath, the room goes on up through them; from beside one, the storey below is seen ──
  const storey = (up, from = floor) => S.plan.floors.filter((f) => f.rooms.length && f._faces && (up ? f.level > from.level : f.level < from.level)).sort((p, q) => (up ? p.level - q.level : q.level - p.level))[0] || null;
  const meets = (P, Q) => P.area.rings[0].some(([x, z]) => Q.area.inside(x, z)) || Q.area.rings[0].some(([x, z]) => P.area.inside(x, z));
  const upper = !open && !S.curve && !S.rock && design.ceil !== 'tent' ? storey(true) : null, known = new Map(), wellsOn = (f) => { if (!known.has(f)) { const on = floorOf(f, type, S.M, S.at); known.set(f, f._faces.rooms.filter((q) => on.roomOf(q)?.void).map((q) => ({ ...measureFrom({ ...S, ...on }, q.roomId), up: upTo(f) }))); } return known.get(f); }; // the openings in a storey's floor
  const holes = upper ? wellsOn(upper).filter((V) => meets(V, S.cover || S)) : [], voids = holes.map((V) => V.area.rings[0]);

  const drawn = (wall) => { const q = S.roomOf(wall.he.twin?.face); return !q || q.open || seen.has(q.id); };
  // what every wall of glass needs to know: which are built already, whose colours they have, and what is behind them
  const keys = new Map([...seen.keys()].map((id, i) => [id, `r${i}`])), lookFor = (r) => (r === mine ? design : planDesign(type, r.look)), of = (rooms) => rooms.find((r) => r && lookFor(r).finish === 'glass') || rooms.find(Boolean);
  const inside = new Set(others.flatMap((f) => airy(floorOf(f, type, S.M, S.at)))); // those of the other storeys
  const G = { built: new Set(), covered, eave, sees: (r) => seen.has(r.id) || inside.has(r.id), key: (rooms, k) => keys.get(of(rooms.filter((r) => r && keys.has(r.id)))?.id) || k, sill: (rooms) => { const r = of(rooms); return (r && lookFor(r).sill) ?? 0.6; } };
  const lid = (Q, high) => (covered.has(Q.room.id) && !Q.rock && !Q.curve ? high - 0.05 : high); // a flat ceiling hangs just under the storey above it
  // one ceiling for all the rooms under it, once they are drawn · cut: the openings in it
  let lids = 0; const drawnOver = new Set(), overAll = (Q, { to = sh, cut = [], high = Q.H, wide = false } = {}) => {
    const C = Q.cover, U = Q.group; if (!C || drawnOver.has(C)) return; drawnOver.add(C); const here = U.has(mine.id); if (here || wide) for (const p of C.area.rings[0]) lids = Math.max(lids, Math.hypot(...p)); const k = here ? 'r0' : `o${drawnOver.size}`, look = here ? design : lookOver(Q.floor, U.host, type), at = new Map([...looks].filter(([, L]) => L.Q.room && U.has(L.Q.room.id)).map(([key, L]) => [L.Q.room.id, key])); // (this room's own is painted as part of it)
    if (!here) looks.set(k, { Q: { ...C, room: null }, look, own: false, high: C.H, C, over: U }); buildCeiling(b, to, { ...C, keyAt: (w) => at.get(C.sideOf(w)), voids: C.curve ? [] : cut }, k, look, high, !here && U.rooms.some((id) => covered.has(id)));
  };
  // Pools: the floors have openings where they are. up: how high the floor lies
  const sunkIn = [], dry = (flat, f, up, face) => { const here = (f.pools || []).filter((p) => { const [x0, y0, x1, y1] = poolBox(p), xs = face.poly.map((q) => q[0]), ys = face.poly.map((q) => q[1]); return x1 > Math.min(...xs) && x0 < Math.max(...xs) && y1 > Math.min(...ys) && y0 < Math.max(...ys); }); if (!here.length) return flat; const mid = here.filter((p) => inPoly(poolMiddle(p), face.poly)); for (const p of mid) if (!sunkIn.some((q) => q.pool === p)) sunkIn.push({ pool: p, up }); return sinkIn(flat, face, S.at, here.map((p) => poolRing(p, S.at))); };
  lay(); let n = 0; for (const Q of seen.values()) {
    if (dock) Q.up = berthUp(type, Q.room) - sunk;
    const k = `r${n++}`, own = Q === S, look = lookAt(Q), high = Q.H; looks.set(k, { Q, look, own, high });
    buildFace(b, sh, Q.open ? { ...Q, eave } : Q, { k, side: Q.open ? 'yard' : 'room', crowned, seeThrough: Q.open ? drawn : undefined, G, look, H: Q.open ? H0(type) : high, type: Q.kind }); if (!Q.open && !Q.cover) buildCeiling(b, sh, voids.length && !Q.curve ? { ...Q, voids } : Q, k, look, lid(Q, high), covered.has(Q.room.id) && !own);
    if (!own && !Q.open) for (const l of Q.loops) for (const w of l.walls) { // as far as can be seen: what lies past the last of them isn't drawn, so its openings are dark
      const to = Q.roomOf(w.he.twin?.face); if (!to || to.open || seen.has(to.id) || Q.glass.has(w.w.id)) continue;
      for (const g of w.gaps) { if (!(seeInto(g) || g.v.glass) || g.kind === 'secret') continue; const [nx, nz] = w.normal((g.u0 + g.u1) / 2), N = [nx, 0, nz], [x0, z0] = w.at(g.u0, -0.02), [x1, z1] = w.at(g.u1, -0.02); const [lo, top] = openingHeights(g.o, Q.tall), hi = Math.min(top, high - 0.05); sh.quad(`${k}|dim`, [x0, lo, z0], [x1, lo, z1], [x1, hi, z1], [x0, hi, z0], N); }
    }
    if (!own && Q.room.void) continue; // (an opening down to the storey below: see below)
    for (const t of (isBerth(type, Q.room) ? slabOf(Q.face, S.at, berthUp(type, Q.room)) : dry(slabOf(Q.face, S.at, 0), floor, 0, Q.face))) sh.tri(own ? 'floor' : `${k}|floor`, ...t, [0, 1, 0]);
    if (dock && !isBerth(type, Q.room)) { dressDeck(b, sh, Q, k, beamAt); for (const t of slabOf(Q.face, S.at, underside())) sh.tri(`${k}|beam`, ...t, [0, -1, 0]); }
  }
  const lidOver = (Q) => (Q.group?.rooms.some((id) => covered.has(id)) && !Q.rock && !Q.curve ? Q.H - 0.05 : Q.H); for (const Q of seen.values()) overAll(Q, { cut: voids, high: lidOver(Q) });
  // the outside of the building: what a window in a corner looks along, and a yard's house walls
  const outer = new Set(), outsides = (Q) => Q.loops.flatMap((l) => l.walls.map((w) => w.he.twin?.face)).filter((f) => f && !Q.roomOf(f)); for (const Q of seen.values()) for (const f of outsides(Q)) outer.add(f); let reachOut = 0;
  const around = (on) => { const all = new Set(); for (const f of on.floor._faces?.rooms || []) for (const he of [...f.hes, ...(f.holes || []).flatMap((h) => h.hes)]) { const q = he.twin?.face; if (q && !on.roomOf(q)) all.add(q); } return all; }; if (outlook) around(S).forEach((f) => outer.add(f));
  // one look for all of it; what is seen through is drawn from inside
  if (outer.size) looks.set('o0', { Q: { room: null }, look: design, own: false, high: H0(type) });
  const shell = (on, faces, y, skirt, seeThrough) => { const flat = new Shapes(); lay(y); for (const f of faces) { const Q = { ...S, ...on, face: f, room: null, eave, loops: [loopOf(f.hes, on.ctx)] }; for (const [x, z] of Q.loops[0].inner) reachOut = Math.max(reachOut, Math.hypot(x, z)); buildFace(b, flat, Q, { k: 'o0', side: 'out', look: design, H: H0(type), type, skirt, seeThrough, G }); } flat.into(b); lay(); };
  const deep = 14, beneath = (on, y) => { for (const f of on.floor._faces.rooms) if (on.roomOf(f) && !on.roomOf(f).void) for (const t of slabOf(f, S.at, y - 0.03)) sh.tri('roofs', ...t, [0, -1, 0]); // (a storey that juts out over the one below, or its terrace)
    const clear = [...around(on), ...on.floor._faces.rooms.filter((f) => !on.roofed(on.roomOf(f)))]; // and under its outer walls, which are thicker than those inside
    for (const f of clear) for (const hes of [f.hes, ...(f.holes || []).map((h) => h.hes)]) for (const e of loopOf(hes, on.ctx).edges) if (on.roofed(on.roomOf(e.wall.he.twin?.face)) && e.wall.dash !== 'none' && e.wall.dash !== 'fence') sh.quad('o0|outside', [e.p[0], y - 0.045, e.p[1]], [e.q[0], y - 0.045, e.q[1]], [e.B[0], y - 0.045, e.B[1]], [e.A[0], y - 0.045, e.A[1]], [0, -1, 0]); };
  // a wall between a low room and a higher one goes on up above the roof of the low one
  const steps = (on, y) => { const outward = [...around(on)].flatMap((f) => loopOf(f.hes, on.ctx).edges.map((e) => ({ e, o: on.roomOf(e.wall.he.twin?.face) }))), same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02; for (const f of on.floor._faces.rooms) { const r = on.roomOf(f); if (!on.roofed(r)) continue; const look = r === mine ? design : lookOver(on.floor, r, type); if (r === mine && !letsSky(look)) continue; const topOf = (q, face) => eave(q, highIn(on.floor, face, q, type, S.M).H), low = r === mine ? H : seen.has(r.id) ? seen.get(r.id).H : topOf(r, f);
    for (const hes of [f.hes, ...(f.holes || []).map((h) => h.hes)]) for (const wall of loopOf(hes, on.ctx).walls) { const g = wall.he.twin?.face, o = on.roomOf(g); if (o === r || !on.roofed(o) || on.glass.has(wall.w.id) || wall.dash === 'none' || wall.dash === 'fence') continue; const high = topOf(o, on.floor._faces.rooms.find((q) => q.roomId === o.id)); if (high < low + 0.03) continue;
      for (const e of wall.segs) { const back = shapeOf(look), P = (p, n) => (back ? [e[p][0] - e.n[0] * 0.03, e[p][1] - e.n[1] * 0.03] : e[n]), a = P('p', 'A'), c = P('q', 'B'), n0 = wall.normal(e.u0), n1 = wall.normal(e.u1), m0 = [n0[0], 0, n0[1]], m1 = [n1[0], 0, n1[1]]; sh.quad('o0|outside', [a[0], y + low, a[1]], [c[0], y + low, c[1]], [c[0], y + high, c[1]], [a[0], y + high, a[1]], [e.n[0], 0, e.n[1]], m0, m1, m1, m0);
        for (const [node, from] of [[e.p, a], [e.q, c]]) { /* and across the thickness of an outer wall, out to where the higher room's own begins */ const hit = outward.find((w) => w.o === o && (same(w.e.p, node) || same(w.e.q, node))); if (!hit) continue; const to = same(hit.e.p, node) ? hit.e.A : hit.e.B, l = Math.hypot(to[0] - from[0], to[1] - from[1]); if (l < 0.01 || l > 2.5) continue; const [u, v] = node === e.p ? [to, from] : [from, to]; sh.quad('o0|outside', [u[0], y + low, u[1]], [v[0], y + low, v[1]], [v[0], y + high, v[1]], [u[0], y + high, u[1]], [e.n[0], 0, e.n[1]]); } } } } }; // (behind the glass, where it has a glass gable)
  shell(S, outer, 0, dock ? 0.3 : under && outlook ? 0.05 : deep, (wall) => { const r = S.roomOf(wall.he.twin?.face); return !!r && seen.has(r.id); }); if (under && outlook) beneath(S, 0); if (outlook) steps(S, 0);
  const distant = (f, q0, look, y) => { const U = roofOver(f, q0.roomId), q = U ? U.whole.face : q0; if (U && U.hostFace !== q0) return; const C = curveOf(S, q, look); if (!C) return; if (look.ceil === 'glass') { buildRoof(partsOf(sh, 'o0'), C, y, { plain: true }); return; } // and any other raised ceiling, wherever it comes out above the building's own roof
    buildShell((p, ...a) => sh.tri('o0|shell', ...a), '', C, y + 0.07, { side: 1 }); buildEnds((e, a, b, c, d) => { const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; sh.quad('o0|outside', a, b, c, d, [(b[2] - a[2]) / l, 0, -(b[0] - a[0]) / l]); }, C, q.poly.map((p, i, all) => ({ A: S.at(...p), B: S.at(...all[(i + 1) % all.length]) })), y + 0.07); }; // a greenhouse's roof from outside, where the room itself isn't drawn
  const aloft = (Q, y, o) => { const to = new Shapes(); lay(y); overAll(Q, { ...o, to }); to.into(b); lay(); }; // the ceiling over rooms of another storey
  const yards = []; for (const f of others) { const on = floorOf(f, type, S.M, S.at), y = upTo(f), low = f.level === levels[0]; shell(on, around(on), y, low && !dock ? deep : 0.002 /* (more would lie in the wall below, which may have another paint) */, () => false); if (!low) beneath(on, y); steps(on, y);
    for (const q of f._faces.rooms) { const o = on.roomOf(q); if (!o || o.open) continue; const e = highIn(f, q, o, type, S.M), look = lookOver(f, o, type), c = look.ceil, up = shapeOf(look) && !covered.has(o.id); if (up) distant(f, q, look, y + e.H); if ((up && c === 'glass') || (crowned && !noRoof.has(o.id))) continue; const top = eave(o, e.H) + (covered.has(o.id) ? -0.04 : 0.05); for (const t of slabOf(q, S.at, y + (c === 'sky' ? 0.03 : top))) sh.tri(c === 'glass' ? 'o0|pane' : 'roofs', ...t, [0, 1, 0]); } // flat roofs, glass ones, and floors open to the sky
    for (const q of f._faces.rooms) { const o = on.roomOf(q); if (!o?.open && !inside.has(o?.id)) continue; const Q = { ...measureFrom({ ...S, ...on }, o.id), up: y - sunk, eave }, k = `r${n++}`, flat = new Shapes(); const look = lookOver(f, o, type); yards.push(Q); looks.set(k, { Q, look, own: false, high: Q.H }); lay(y); if (!o.open) { buildFace(b, flat, Q, { k, side: 'room', crowned, look, H: Q.H, type: Q.kind, G }); if (!Q.cover) buildCeiling(b, flat, Q, k, look, lid(Q, Q.H), covered.has(o.id)); } else buildFace(b, flat, Q, { k, side: 'yard', crowned, look, H: H0(type), type: Q.kind, G, seeThrough: (wall) => !on.roofed(on.roomOf(wall.he.twin?.face)) }); for (const t of dry(slabOf(q, S.at, 0), f, y - sunk, q)) flat.tri(`${k}|floor`, ...t, [0, 1, 0]); flat.into(b); lay(); }
    for (const Q of yards) if (Q.cover && Q.floor === f) aloft(Q, y, { high: lidOver(Q) }); } // its yards and gardens
  // what is seen through an opening in the floor: a room of another storey, y above (or below) this floor · ground: with its floor · cut: openings in its ceiling
  const done = new Set(), elsewhere = (Q, y, { ground = true, cut = [] } = {}) => { const k = `r${n++}`, look = lookOver(Q.floor, Q.room, type), flat = new Shapes(); done.add(Q.room.id); looks.set(k, { Q, look, own: false, high: Q.H }); lay(y); buildFace(b, flat, Q, { k, side: 'room', look, H: Q.H, type: Q.kind, G }); if (!Q.cover) buildCeiling(b, flat, cut.length && !Q.curve ? { ...Q, voids: cut } : Q, k, look, lid(Q, Q.H)); if (ground) { for (const t of dry(slabOf(Q.face, S.at, 0), Q.floor, y - sunk, Q.face)) flat.tri(`${k}|floor`, ...t, [0, 1, 0]); for (const t of slabOf(Q.face, S.at, -0.04)) flat.tri(`${k}|roof`, ...t, [0, -1, 0]); yards.push({ ...Q, up: y - sunk, below: y < 0 }); } flat.into(b); lay(); };
  const rim = (ring, lo, hi) => { if (hi - lo < 0.02) return; ring.forEach((a, i) => { const c = ring[(i + 1) % ring.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = (c[1] - a[1]) / l, nz = -(c[0] - a[0]) / l; for (const s of [1, -1]) sh.quad('r0|wall', [a[0], lo, a[1]], [c[0], lo, c[1]], [c[0], hi, c[1]], [a[0], hi, a[1]], [nx * s, 0, nz * s]); }); }; // the edge of the floor round an opening
  const together = (Q, y, cut) => { for (const id of Q.group ? Q.group.rooms : [Q.room.id]) if (!done.has(id)) { const P = id === Q.room.id ? Q : measureFrom(Q, id); elsewhere(P, y, { ground: !P.room.void, cut }); } if (Q.cover) aloft(Q, y, { cut, high: lidOver(Q), wide: true }); }; // with the others under the same ceiling
  const besideOf = (V) => { const ids = new Set(); for (const l of V.loops) for (const w of l.walls) { const r = V.roomOf(w.he.twin?.face); if (r && !r.void && !r.open && (w.dash === 'none' || w.dash === 'fence')) ids.add(r.id); } return ids; };
  // up: the opening, its walls and ceiling, and the galleries round it with what stands on them. Where that ceiling is open too, on up through it · lo: the ceiling below it
  const risen = new Set(), rise = (V, lo) => {
    if (risen.has(V.room.id)) return; risen.add(V.room.id); const over = V.curve || V.rock ? null : storey(true, V.floor), more = over ? wellsOn(over).filter((W) => meets(W, V.cover || V)) : [], cut = more.map((W) => W.area.rings[0]);
    together(V, V.up, cut); for (const id of besideOf(V)) if (!done.has(id)) together(measureFrom(V, id), V.up, cut); rim(V.area.rings[0], lo, V.up); for (const W of more) rise(W, V.up + V.H);
  };
  for (const V of holes) rise(V, H);
  // down: the rooms below an opening beside this room, and those below them where it goes on down · y0: where its floor would be
  const fell = new Set(), fall = (V, y0, cut) => {
    const under = storey(false, V.floor); if (!under || fell.has(V.room.id)) return; fell.add(V.room.id); const on = floorOf(under, type, S.M, S.at), y = upTo(under), deeper = []; let top = 0;
    for (const q of under._faces.rooms) { const r = on.roomOf(q); if (!r || r.open) continue; const L = measureFrom({ ...S, ...on }, r.id); if (!meets(L, V)) continue; if (r.void) deeper.push(L); if (!done.has(r.id)) together(L, y, cut); top = Math.max(top, L.H); }
    if (top) rim(V.area.rings[0], y + top, y0); for (const L of deeper) fall(L, y, wellsOn(under).map((W) => W.area.rings[0]));
  };
  const wells = [...seen.values()].filter((V) => V !== S && V.room.void); for (const V of wells) fall(V, 0, wells.map((W) => W.area.rings[0]));
  if (outer.size || open) for (const f of floor._faces.rooms) { const r = S.roomOf(f); if (!r || r.open) continue; const R = highIn(floor, f, r, type, S.M), look = r === mine ? design : lookOver(floor, r, type); const bent = shapeOf(look), glass = look.ceil === 'glass'; if (bent && !covered.has(r.id) && !(glass && seen.has(r.id))) distant(floor, f, look, R.H); if (bent && glass && !(covered.has(r.id) && !seen.has(r.id))) continue; if (crowned && seen.has(r.id) && letsSky(look)) continue; for (const t of slabOf(f, S.at, crowned && !noRoof.has(r.id) ? Math.max(eave(r, R.H), seen.has(r.id) ? R.H : 0) + 0.03 : Math.max(eave(r, R.H), seen.has(r.id) ? R.H : 0) + (seen.has(r.id) ? 0.35 : 0.2))) sh.tri('roofs', ...t, [0, 1, 0]); }
  sh.into(b); b.base.identity();

  // ── paint ──
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...o }), wallOf = (look) => WALL[look.finish] || WALL.plaster;
  const fencePaint = (name) => {
    const [, m, , made] = name.split('~'); if (made) { const [a, t] = WALL[made]; tiles[name] = t; return std({ map: tex(a, art[a]), roughness: 0.95 }); } if (m === 'iron' || m === 'steel') return std({ roughness: m === 'steel' ? 0.32 : 0.45, metalness: 0.7 }); if (m === 'lumen' || m === 'alarm') return new THREE.MeshBasicMaterial({}); if (FENCE_CLEAR.has(m)) return m === 'field' ? new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }); if (m === 'hazard' || m === 'dark') return std({ roughness: 0.5 }); if (m === 'leaf') return std({ roughness: 1 }); if (m === 'sprig') return std({ roughness: 0.9, side: THREE.DoubleSide });
    if (m === 'outside') { const a = type === 'cave' ? 'rock' : stoneHome(type) ? 'ashlar' : skin === 'ship' ? 'boards' : skin === 'starship' ? 'plating' : 'plaster'; tiles[name] = 2.4; return std({ map: tex(a, art[a]), roughness: 0.95 }); }
    const [a, t, r] = { rubble: ['ashlar', 1.1, 1], brick: ['brick', 0.95, 0.95], stone: ['plaster', 3, 0.8], plinthstone: ['plaster', 3, 0.9], glazed: ['plaster', 3, 0.4], fitted: ['fitted', 2.2, 0.95], chevron: ['chevron', 1.9, 0.95], adobe: ['adobe', 2, 1], cap: ['plaster', 3, 0.9], rope: ['wood', 0.3, 1] }[m] || ['wood', 0.9, m === 'bark' ? 0.95 : 0.7]; tiles[name] = t; return std({ map: tex(a, art[a]), roughness: r });
  };
  const atSea = dock && (!design.out || design.out === 'sea'), paintOf = (name) => {
    if (name === 'roofs') return std({}); if (name.includes('|fence~')) return fencePaint(name); const [k, part] = partOf(name), { Q, look } = looks.get(k);
    if (part === 'floor') { const m = Q.room.floor || 'stone', t = TILE[m] || 2; tiles[name] = t; if (m === 'rock') return caveRock(std({ map: tex('rock', rock), roughness: 0.95 }), 2.4, 0.3); if (m === 'water' && atSea) return std({ visible: false }); /* (the sea itself lies there) */ return m === 'water' ? std({ roughness: 0.08, metalness: 0.1 }) : std({ map: GROUND[m] ? tex(`floor ${m}`, GROUND[m]) : null, roughness: m === 'marble' || m === 'tile' ? 0.22 : m === 'wood' ? 0.5 : m === 'plate' ? 0.42 : 0.95 }); }
    if (part === 'wall' || part.startsWith('wall~')) { const fin = part === 'wall' ? look.finish : part.split('~')[1], [a, t] = wallOf({ finish: fin }); tiles[name] = t; if (a === 'rock') return caveRock(std({ map: tex(a, art[a]), roughness: 0.95 })); return std({ map: tex(a, art[a]), ...(a === 'plating' ? METAL : { roughness: fin === 'planks' || fin === 'logs' ? 0.65 : 0.95 }) }); }
    if (part === 'outside') { const rock = type === 'cave', stone = ['castle', 'tower', 'dungeon', 'temple'].includes(type), a = rock ? 'rock' : stone ? 'ashlar' : skin === 'ship' ? 'boards' : skin === 'starship' ? 'plating' : 'plaster'; tiles[name] = 2.4; return std({ map: tex(a, art[a]), ...(a === 'plating' ? METAL : { roughness: 0.95 }) }); }
    if (part === 'strip') return new THREE.MeshBasicMaterial({}); // a strip of light
    if (part === 'roof') { const c = look.ceil, a = c === 'stone' ? 'ashlar' : c === 'rock' ? 'rock' : c === 'planks' || c === 'beams' ? 'boards' : c === 'plating' ? 'plating' : 'plaster'; tiles[name] = a === 'boards' ? 1.6 : a === 'plating' ? 3 : 2.4; return a === 'rock' ? caveRock(std({ map: tex(a, art[a]), roughness: 0.95 })) : std({ map: tex(a, art[a]), roughness: 0.9 }); }
    if (part === 'stone') { tiles[name] = 1.3; return std({ map: tex('ashlar', art.ashlar), roughness: 0.85 }); }
    if (part === 'shell') { tiles[name] = 1.6; return std({ map: tex('boards', art.boards), roughness: 0.9 }); }
    if (part === 'tiles') { tiles[name] = 0.8; return std({ map: tex('boards', art.boards), roughness: 0.9 }); }
    if (/^st\d/.test(part)) return new THREE.MeshStandardMaterial({ roughness: 0.15, transparent: true, opacity: 0.72, depthWrite: false, side: THREE.DoubleSide }); if (part === 'glaze') return std({ roughness: 0.45, metalness: 0.35 }); if (part === 'plinth' && type === 'starship') { tiles[name] = 2.8; return std({ map: tex('plating', art.plating), ...METAL }); } if (part === 'plinth') { tiles[name] = 1.3; return std({ map: tex('ashlar', art.ashlar), roughness: 0.9 }); }
    if (part === 'glass') return windowGlass();
    if (part === 'pane') return windowGlass({ solid: true, emissive: '#ffb765', emissiveIntensity: 0 });
    if (part === 'paper') return std({ color: '#f3ecda', roughness: 0.95, emissive: '#f3ddb0', emissiveIntensity: 0.12 });
    if (part === 'crack') return std({ color: '#2e2219', roughness: 1 }); if (part === 'dim') return std({ color: '#15110d', roughness: 1 }); if (part === 'iron') return std({ color: '#3a3a3e', roughness: 0.45, metalness: 0.7 }); if (part === 'star') return std({ roughness: 0.4, metalness: 0.35, emissiveIntensity: 0.32, side: THREE.DoubleSide }); if (part === 'brass' || part === 'gold') return std({ roughness: 0.3, metalness: 0.9 });
    if (part.startsWith('cloth')) { tiles[name] = 0.4; return std({ map: tex('cloth', () => weave(4)), side: THREE.DoubleSide, roughness: 0.9 }); }
    tiles[name] = part === 'log' ? 1.1 : 0.9; return std({ map: tex('wood', art.wood), roughness: 0.6 });
  };
  for (const name of Object.keys(b.parts)) mats[name] = paintOf(name);
  const rockMat = (k) => { const l = looks.get(k); return !l ? null : l.Q.rock ? mats[`${(l.Q.cover && [...looks].find(([, L]) => L.C === l.Q.cover)?.[0]) || (l.Q.cover && l.Q.cover === S.cover ? 'r0' : k)}|roof`] : l.look.finish === 'rock' ? mats[`${k}|wall`] || null : null; }; // the rock a cave is in
  const built = b.build(mats, tiles), meshes = built.userData.meshes || []; meshes.forEach((m) => { m.castShadow = !/glass|floor$|\|st\d|fence~(pane|field|lumen)/.test(m.name); m.receiveShadow = !/glass|\|st\d|fence~(pane|field|lumen)/.test(m.name); }); group.add(built); const soil = sh.grime.build(); if (soil) group.add(soil); const floorMesh = meshes.find((m) => m.name === 'floor') || new THREE.Mesh(new THREE.BufferGeometry(), std({}));
  for (const m of meshes) { const [k, part] = m.name.split('|'), C = part === 'roof' && looks.get(k)?.Q.solid && looks.get(k).Q.curve; if (C) unwrapShell(m.geometry, C, tiles[m.name]); }
  const roofs = crowned ? roofsOf(S.plan, type, { bare: noRoof, rooms: [...seen.values()].filter((Q) => !Q.open), at: S.at, base: -tiers.base(floor.level) - sunk, tex: { roof: () => (skin === 'starship' ? tex('plating', art.plating) : tex('boards', art.boards)), wall: () => (['castle', 'tower', 'dungeon', 'temple'].includes(type) ? tex('ashlar', art.ashlar) : skin === 'starship' ? tex('plating', art.plating) : skin === 'ship' ? tex('boards', art.boards) : tex('plaster', art.plaster)) } }) : null; if (roofs) group.add(roofs.group);
  const things = seen.size > 1 || yards.length ? furnish([...yards.filter((Q) => Q.below), ...[...seen.values()].slice(1), ...yards.filter((Q) => !Q.below)], (Q, rock) => { const k = [...looks].find(([, L]) => L.Q.room === Q.room)?.[0]; return rock ? rockMat(k) : meshes.find((m) => m.name === `${k}|floor`); }, undefined, wallFaces) : null; if (things) group.add(things.group);
  // a dock is reached from a shore
  const ashore = atSea && (outlook || open) ? landing(floor._faces.rooms.filter((f) => f.roomId && S.floor.rooms.some((r) => r.id === f.roomId)).map((f) => (f.roomId === mine.id ? S : measureFrom(S, f.roomId)))) : null, shore = ashore && shoreOf(ashore, seaSeed(mine.id)); if (shore) for (const m of shore.meshes) { m.position.y = -sunk; group.add(m); }
  // grass, where the ground is
  const pools = buildPools(sunkIn, S.at, S.M, cutOut); if (pools.any) group.add(pools.group); const digs = digsOf(pools.rings);
  const blades = []; for (const [k, { Q, own }] of looks) { const kind = Q.room?.floor; if (!STREWN[kind]) continue; const r = seeded(5), ring = Q.area.rings[0], xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), want = Math.min(own ? 7000 : 2500, (x1 - x0) * (z1 - z0) * STREWN[kind]), list = []; for (let i = 0; i < want * 1.6 && list.length < want; i++) { const x = lerp(x0, x1, r()), z = lerp(z0, z1, r()); if (Q.area.inside(x, z) && !pools.wet(x, z, Q.up || 0)) list.push([x, z, r()]); } if (list.length) blades.push([k, list, Q.up || 0, kind !== 'grass']); }
  const tufts = blades.map(([k, list, up, loose]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(loose ? STALKS : [-0.03, 0, 0, 0.005, 0, 0, -0.05, 0.09, 0.02, 0, 0, 0.01, 0.03, 0, 0.01, 0.045, 0.075, -0.02, -0.01, 0, -0.02, 0.018, 0, -0.02, 0.01, 0.11, -0.03], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: loose ? STALKS.length / 3 : 9 }, () => [0, 1, 0]).flat(), 3)); const m = new THREE.InstancedMesh(g, std({ side: THREE.DoubleSide, roughness: 1 }), list.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); list.forEach(([x, z, t], i) => { M4.compose(V(x, up, z), q.setFromAxisAngle(V(0, 1, 0), t * 40), V(1, 1, 1).multiplyScalar(0.6 + t * 0.8)); m.setMatrixAt(i, M4); m.setColorAt(i, c.setScalar(0.75 + ((t * 7) % 1) * 0.4)); }); m.receiveShadow = true; m.userData.straw = true; m.userData.k = k; group.add(m); return m; });

  // ── light ──
  const windows = [...S.loops].flatMap((l) => l.walls.flatMap((w) => w.gaps.filter((g) => g.kind === 'window' || g.kind === 'slit' || g.kind === 'arch').map((g) => ({ g, w })))), glazed = S.loops.flatMap((l) => l.walls.filter((w) => S.glass.has(w.w.id)).map((w) => ({ g: { kind: 'window', u0: 0, u1: w.len }, w }))), views = [...windows, ...glazed].filter(({ w }) => { const to = S.roomOf(w.he.twin?.face); return !to || to.open; }), sides = S.loops.some((l) => l.walls.some((w) => { const to = S.roomOf(w.he.twin?.face); return (!to || to.open) && (w.dash === 'none' || w.dash === 'fence' || w.gaps.some(seeInto)); })) /* a balcony: open at the sides, under a roof or not */, lit = open || letsSky(design) || views.length > 0 || sides;
  const ring = S.area.rings[0], xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), bb = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }, nearby = Math.max(-bb.x0, bb.x1, -bb.z0, bb.z1), all = Math.max(...[...seen.values()].filter((Q) => near.has(Q.room.id)).flatMap((Q) => Q.area.rings[0].map((p) => Math.hypot(...p)))), tops = Math.max(...[...seen.values()].filter((Q) => near.has(Q.room.id) && !Q.open).flatMap((Q) => Q.area.edges.map(({ A, B }) => { const x = (A[0] + B[0]) / 2, z = (A[1] + B[1]) / 2; return Math.hypot(x, z, Math.max(Q.top(...A), Q.top(...B), Q.top(x, z)) - 1); })), 0) - 1.5, reach = Math.max(nearby, Math.min(Math.max(nearby * 2 + 3, 24), Math.max(all, tops)), Math.min(32, lids)) /* the sun's shadows fall in the rooms seen from here too, and under all of a ceiling shared with this one, or open to it above or below */, size = Math.sqrt(S.face.area) * S.M;
  // All a room has of its own is the light that bounces about in it: it comes from the windows, and from the lamps, fires and candles that stand there.
  const soft = new THREE.HemisphereLight('#fff', '#888', 0.1); group.add(soft); const lamps = { all: 0, c: new THREE.Color('#fff') }, homely = S.plan.floors.some((f) => (f.items || []).some(givesLight));
  const light = (d) => {
    const k = Number(d.bright) || 1, night = room.night, day = lit && !night, share = Math.min(1.6, (lamps.all * 1.7) / (2.2 + size * 0.55)), sky = open ? 0.05 : day ? 0.62 : lit ? 0.2 : 0.3, glow = share * (open ? 0.05 : 0.15), all = sky + glow;
    soft.color.set(day ? '#fff6e8' : lit ? '#a9b8e0' : '#d3ccc0').lerp(lamps.c, glow / all); soft.groundColor.copy(soft.color).multiplyScalar(0.72); soft.intensity = k * all; room.shine = open || day ? 0.32 : Math.min(0.32, 0.13 + share * 0.12);
  };

  // ── the ways out ──
  const ways = waysOf(S).map((way) => ({ ...way, link: way.o?.tp?.[S.room.id] /* to somewhere far away: see lib/doorLinks.js */ })), portals = createPortals(ways, { high: H, tall: S.tall, arched: ARCHED_HOMES.has(type), type }), clearOf = (x, z, r = 0.3) => S.area.inside(x, z) && S.area.near(x, z).d > r && !busy.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.25);
  group.add(portals.group);
  // Shadows start a few centimetres behind what casts them, so a line of sun would show where walls meet each other and the
  // ceiling: unseen strips behind those edges keep it out. (never over a window)
  const pos = [], quad = (a, c, d, e) => pos.push(...a, ...c, ...d, ...a, ...d, ...e), sealed = new Set();
  for (const Q of seen.values()) {
    if (!near.has(Q.room.id) || Q.open || Q.rock || letsSky(lookAt(Q))) continue; const { H } = Q, K = Q.cover || Q, C = Q.solid ? K.curve : null;
    const up = (w, u0, u1) => { if (u1 - u0 < 0.01) return; const off = -w.h - 0.01, a = w.at(u0, off), c = w.at(u1, off); quad([a[0], -0.1, a[1]], [c[0], -0.1, c[1]], [c[0], H + 0.12, c[1]], [a[0], H + 0.12, a[1]]); };
    for (const l of Q.loops) for (const w of l.walls) {
      if (['none', 'fence'].includes(w.dash) || Q.glass.has(w.w.id)) continue; const outer = !Q.roofed(Q.roomOf(w.he.twin?.face)), n = w.segs.length > 1 ? Math.ceil(w.len / 0.3) : 1;
      let from = -0.12; for (const g of [...w.gaps].sort((p, q) => p.u0 - q.u0)) { for (let u = from; n > 1 && u + 0.3 < g.u0; u += 0.3) { up(w, u, u + 0.3); from = u + 0.3; } up(w, from, g.u0); from = Math.max(from, g.u1); } for (let u = from; n > 1 && u + 0.3 < w.len; u += 0.3) { up(w, u, u + 0.3); from = u + 0.3; } up(w, from, w.len + 0.12);
      for (let i = 0; i < n; i++) { const [u0, u1] = [(w.len * i) / n, (w.len * (i + 1)) / n], in2 = w.h + (C ? 0.02 : 0.35), [a, c, d, e] = [[u0, in2], [u1, in2], [u1, -w.h - (outer ? 0.12 : 0.02)], [u0, -w.h - (outer ? 0.12 : 0.02)]].map(([u, off]) => { const [x, z] = w.at(u, off); return [x, H + 0.1, z]; }); quad(a, c, d, e); }
    }
    if (sealed.has(Q.group || Q)) continue; sealed.add(Q.group || Q);
    if (!C) { const flat = slabOf(K.face, S.at, H + 0.1); for (const t of voids.length ? cutOut(flat, voids) : flat) pos.push(...t.flat()); continue; } // (over its beams too, but not where the floor above is open)
    const holes = K.area.rings.slice(1), out = (p, n) => p.map((v, i) => v - n[i] * 0.08); // over a raised ceiling: another like it, and the walls that go up to it
    buildShell((_, a, c, d, f, na, nc, nd) => pos.push(...out(a, na), ...out(c, nc), ...out(d, nd)), '', C, H, { less: holes.length ? (tris) => cutOut(tris, holes) : null });
    buildEnds((e, a, c, d, f) => { const w = e.e?.wall || e.wall; if (!w || K.glass.has(w.w.id)) return; const far = w.h * 2 + 0.01, at = ([x, y, z], n, h) => [x - e.n[0] * n, y + h, z - e.n[1] * n]; const r = w.dash === 'none' && K.roomOf(w.he.twin?.face), O = r && !r.open && r !== Q.room ? measureFrom(Q, r.id) : null, over = (p) => (O ? [p[0], Math.max(H, O.top(p[0], p[2])), p[2]] : p), [a2, c2] = [over(a), over(c)]; if (O ? Math.max(f[1] - a2[1], d[1] - c2[1]) > 0.04 : !['none', 'fence'].includes(w.dash)) quad(at(a2, far, 0), at(c2, far, 0), at(d, far, 0.12), at(f, far, 0.12)); /* (above a lower room that it opens into) */ quad(at(f, -0.1, 0.09), at(d, -0.1, 0.09), at(d, far + 0.1, 0.09), at(f, far + 0.1, 0.09)); }, C, K.area.edges, H);
  }
  if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); mats.seal = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }); const m = new THREE.Mesh(g, mats.seal); m.name = 'seal'; m.position.y = -sunk; m.castShadow = true; m.raycast = () => {}; group.add(m); }
  const inward = (way) => { const n = way.wall.normal(way.u), [mx, mz] = way.wall.at(way.u, 0); let far = way.wall.h + 1.05; while (far > way.wall.h + 0.35 && !S.area.inside(mx + n[0] * (far + 0.25), mz + n[1] * (far + 0.25))) far -= 0.1; return { x: mx + n[0] * far, z: mz + n[1] * far, mx, mz, n }; };
  for (const way of ways) { const p = inward(way), high = way.kind === 'none' ? 2 : Math.min(way.o ? openingHeights(way.o)[1] : PASS[way.kind], H - 0.2), hold = way.wall.h * 2 + 0.16; add(way.id, { c: [p.mx, high / 2 + (way.kind === 'none' ? 0.1 : 0), p.mz], size: [Math.max(0.3, way.wide - 0.04), high - 0.04, way.kind === 'none' ? 0.1 : hold], turn: Math.atan2(p.n[0], p.n[1]), stand: [p.x, p.z] }); }

  // where you come in: by the door you used, beside the stairs, or where there is most to see
  const looking = (x, z, tx, tz) => ({ x, z, yaw: Math.atan2(x - tx, z - tz), pitch: -0.06 }), centre = [0, 0], best = (list) => list.filter(([x, z]) => clearOf(x, z))[0];
  const middle = () => { const list = []; for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14; j++) { const x = lerp(bb.x0, bb.x1, i / 14), z = lerp(bb.z0, bb.z1, j / 14); if (clearOf(x, z, 0.55)) list.push([x, z]); } const m = list.reduce((q, [x, z]) => [q[0] + x / list.length, q[1] + z / list.length], [0, 0]); return list.length ? m : centre; }, mid = middle();
  const door = ways.find((q) => q.id === from || q.o?.id === from), stair = !door && beside.find((q) => q.id === from);
  const farthest = () => { const list = []; for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) { const x = lerp(bb.x0, bb.x1, i / 16), z = lerp(bb.z0, bb.z1, j / 16); if (clearOf(x, z, 0.5)) { let open2 = true; for (let t = 0.1; t < 1; t += 0.1) if (!S.area.inside(lerp(x, mid[0], t), lerp(z, mid[1], t))) open2 = false; list.push([x, z, Math.hypot(x - mid[0], z - mid[1]) - (open2 ? 0 : 50)]); } } list.sort((p, q) => q[2] - p[2]); return list[0]; };
  let home; if (door) { const p = inward(door); home = { ...looking(p.x, p.z, p.x + p.n[0], p.z + p.n[1]) }; const away = Math.hypot(mid[0] - p.x, mid[1] - p.z); if (away > 0.8) { const a = looking(p.x, p.z, ...mid), d = Math.atan2(Math.sin(a.yaw - home.yaw), Math.cos(a.yaw - home.yaw)); home.yaw += clamp(d, -0.6, 0.6); } } else if (stair) { const ringAt = Array.from({ length: 16 }, (_, i) => [stair.x + Math.sin((i / 16) * PI * 2) * (stair.r + 0.55), stair.z + Math.cos((i / 16) * PI * 2) * (stair.r + 0.55)]).sort((p, q) => Math.hypot(p[0] - mid[0], p[1] - mid[1]) - Math.hypot(q[0] - mid[0], q[1] - mid[1])), p = best(ringAt) || mid; home = looking(...p, ...(Math.hypot(p[0] - mid[0], p[1] - mid[1]) > 0.6 ? mid : [2 * p[0] - stair.x, 2 * p[1] - stair.z])); } else { const p = farthest() || mid; home = looking(p[0], p[1], ...(Math.hypot(p[0] - mid[0], p[1] - mid[1]) > 0.3 ? mid : [p[0], p[1] - 1])); }
  const pane = views.sort((p, q) => (q.g.kind === 'window') - (p.g.kind === 'window') || (q.g.u1 - q.g.u0) - (p.g.u1 - p.g.u0))[0], front = pane ? (() => { const p = inward({ wall: pane.w, u: (pane.g.u0 + pane.g.u1) / 2 }); return { ...looking(p.x, p.z, p.mx, p.mz), pitch: 0 }; })() : home;

  // ── staying inside ──
  let roomy = 0; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const x = lerp(bb.x0, bb.x1, i / 12), z = lerp(bb.z0, bb.z1, j / 12); if (S.area.inside(x, z)) roomy = Math.max(roomy, S.area.near(x, z).d); } const margin = clamp(roomy * 0.6, 0.05, 0.32);
  const keep = (me) => { for (let i = 0; i < 5; i++) { const q = S.area.near(me.x, me.z); if (!q) return; const inn = S.area.inside(me.x, me.z); if (inn && q.d >= margin - 1e-4) return; const ux = me.x - q.x, uz = me.z - q.z, d = Math.hypot(ux, uz); if (inn && d > 1e-4) { me.x = q.x + (ux / d) * margin; me.z = q.z + (uz / d) * margin; } else { me.x = q.x + q.n[0] * margin; me.z = q.z + q.n[1] * margin; } } if (!S.area.inside(me.x, me.z)) { me.x = mid[0]; me.z = mid[1]; } };

  // places against the walls for something w × h × d, clear of doors, and of windows if it would cover them
  const wallSpots = (w, h, d) => S.loops.flatMap((l) => l.walls.flatMap((wall) => {
    if (wall.dash === 'none' || wall.dash === 'fence') return []; const out = [], half = w / 2 + 0.03; for (let u = half; u <= wall.len - half + 1e-6; u += 0.2) {
      if (wall.gaps.some((g) => (PASS[g.kind] || h > 0.95) && u + half > g.u0 - 0.05 && u - half < g.u1 + 0.05)) continue; const n = wall.normal(u), sag = wall.segs.length > 1 ? 0.06 : 0, [x, z] = wall.at(u, wall.h + d / 2 + 0.03 + sag), t = [n[1], -n[0]];
      if ([[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([i, j]) => S.area.inside(x + t[0] * (i * w) / 2 + n[0] * (j * d) / 2, z + t[1] * (i * w) / 2 + n[1] * (j * d) / 2))) out.push({ x, z, r: Math.atan2(n[0], n[1]) });
    } return out;
  }));

  // the outside of the building, wall by wall, for the paint brush · is(name): is this part of it · at: whose wall a place on it is
  const outsideWalls = outerWalls(S.plan, type), facade = { walls: outsideWalls, is: (name) => { const m = /^([or]\d+)\|(outside$|wall~)/.exec(name || ''); return !!m && (m[1][0] === 'o' || m[2] === 'outside' || !!looks.get(m[1])?.Q.open); }, get at() { return (finder ||= wallFinder(outsideWalls, S.at, upTo)); } }; let finder = null;

  let content = {}, look0 = design; const colour = (m, hex, k = 1) => m.color.set(hex).multiplyScalar(k);
  const mix = (p, q, t) => `#${new THREE.Color(p).lerp(new THREE.Color(q), t).getHexString()}`;
  const above = S.group && S.group.host !== mine ? lookOver(floor, S.group.host, type) : null; // whose ceiling it is
  const paint = (d) => {
    for (const [name, m] of Object.entries(mats)) {
      if (name === 'seal') continue; if (name.includes('|fence~')) { const [, part, hue] = name.split('~'); colour(m, hue, part === 'sprig' ? 1.15 : part === 'leaf' ? 0.55 : part === 'iron' || part === 'outside' ? 1 : 1.15); continue; } if (name === 'roofs') { colour(m, '#7d5c48'); continue; } const [k, part, hue] = partOf(name), L = looks.get(k), look = L.own ? (above && (part === 'beam' || part === 'glaze') ? above : d) : L.look, wood = 1.15; if (m.userData.moss) m.userData.moss.value = part === 'floor' ? 0 : look.moss ?? 0.35;
      if (hue) { const t = { h: 0, s: 0, l: 0 }; m.color.set(hue).getHSL(t); m.color.setHSL(t.h, t.s > 0.08 ? Math.min(1, t.s * 1.5) : t.s, t.l); if (part !== 'iron' && part !== 'brass') m.color.multiplyScalar(1.25); continue; } // (a little richer, since lamplight and firelight dull it)
      if (part === 'floor') colour(m, L.Q.room.floor_color || FLOOR_MATERIALS.find((f) => f.key === (L.Q.room.floor || 'stone'))?.color || '#cbc4b5', ['marble', 'tile'].includes(L.Q.room.floor) ? 0.86 : 1.05); else if (part === 'wall') colour(m, look.walls, 1.08); else if (part.startsWith('wall~')) colour(m, part.split('~')[2] || look.walls, 1.08); else if (part === 'outside') colour(m, mix(vehicle?.wall || S.plan.hue?.[0] || planDesign(type).walls, '#ffffff', 0.1)); else if (part === 'roof') colour(m, look.roof, 1.05); else if (part === 'stone') colour(m, mix(look.walls, look.finish === 'stone' ? '#ffffff' : '#8f877a', look.finish === 'stone' ? 0.22 : 0.5)); else if (['trim', 'beam', 'door', 'frame', 'fence', 'log'].includes(part)) colour(m, part === 'log' ? mix(look.walls, look.trim, 0.35) : part === 'door' ? mix(look.trim, look.wood, 0.4) : part === 'fence' ? '#7a5a3a' : look.trim, wood); else if (part === 'brass' || part === 'gold') colour(m, look.metal); else if (part === 'star') { colour(m, look.metal, 1.2); m.emissive.set(look.metal); } else if (part === 'tiles') colour(m, '#8a5a44', 1.1); else if (part === 'shell') colour(m, S.plan.hue?.[1] || usualColours(type).roof, 1.25); else if (part === 'cloth') colour(m, look.walls, 1.1); else if (part === 'cloth2') colour(m, look.roof, 1.1); else if (part === 'strip') colour(m, look.lights, 1.35); else if (part === 'glaze') colour(m, look.iron); else if (part === 'plinth') colour(m, look.walls, 1.05); else if (part === 'glass') colour(m, look.tint);
      else if (/^st\d/.test(part)) { colour(m, [look.accent, look.metal, look.fabric, mix(look.tint, '#ffffff', 0.4), mix(look.accent, look.metal, 0.5)][part[2]]); m.emissive.copy(m.color); m.color.multiplyScalar(0.55); m.emissiveIntensity = room.night ? 0.05 : 0.36; m.opacity = part === 'st3' ? 0.3 : 0.74; }
    }
    if (roofs?.mats.walls) colour(roofs.mats.walls, mix(vehicle?.wall || S.plan.hue?.[0] || planDesign(type).walls, '#ffffff', 0.1)); for (const [name, m] of Object.entries(mats)) if (name.endsWith('|pane')) m.emissiveIntensity = room.night && homely ? 0.9 : 0;
    for (const [k, L] of looks) if (L.over ? !L.over.rooms.some((id) => near.has(id)) : L.Q.room && !near.has(L.Q.room.id) && !L.Q.open) for (const part of ['wall', 'floor', 'roof']) { const m = mats[`${k}|${part}`]; if (!m) continue; m.emissive.copy(m.color).multiply(new THREE.Color(L.look.lights)); if (m.emissiveMap !== m.map) { m.emissiveMap = m.map; m.needsUpdate = true; } m.emissiveIntensity = !things?.lights.some((l) => (L.over ? L.over.has(l.Q.room?.id) : l.Q === L.Q)) ? 0.02 : room.night ? 0.5 : 0.12; } // lamps are lit in the rooms across the way
    for (const t of tufts) { const { Q } = looks.get(t.userData.k); colour(t.material, Q.room.floor_color || (Q.room.floor === 'grass' ? '#8fae66' : '#d9b872'), 0.95); }
    look0 = d; light(d);
  };

  // The seasons, for what lies in the open: yards, the outside of the building, and what grows there. look: see `seasons`, or null ·
  // climate: how the land about it takes them → whether something is painted another way from now on
  let year = null, anew = false; const crowns = createFall(), wear = (m, how) => { if (!m || m.onBeforeCompile.yearly || m.transparent || !m.isMeshStandardMaterial) return; how(m); m.needsUpdate = true; anew = true; };
  const dress = (root) => { if (year) root.traverse((o) => { const m = o.userData.base || o.material, what = m?.userData?.grows; if (what !== undefined) wear(m, (q) => year.leaves(q, what)); crowns.dress(o); }); }; // (what is planted later, too)
  // Grass goes under the snow with its real shape, not on the graphics card alone: rays would still meet blades that nobody sees.
  let tall = 1, toldTall = 1; const mow = (k) => { k = k < 0.3 ? 0 : Math.round(k * 64) / 64; /* (stubs would only be dark dots) */ if (k === tall) return; tall = k; for (const t of tufts) { if (!looks.get(t.userData.k).Q.open) continue; const p = t.geometry.attributes.position; t.userData.whole ||= p.array.slice(); p.array.forEach((_, i, a) => { a[i] = t.userData.whole[i] * k; }); p.needsUpdate = true; t.visible = k > 0; } };
  const mown = () => { if (tall === toldTall || (Math.abs(tall - toldTall) < 0.08 && tall > 0 && tall < 1)) return false; toldTall = tall; return true; }; // (whether it stands different enough from last time for the rays to look again)
  const setSeason = (look, [green, cold] = [1, 0.7]) => {
    anew = false;
    if (!year) {
      if (!look) return false; year = createYear(); for (const [name, m] of Object.entries(mats)) { if (name === 'seal') continue; const far = name === 'roofs', [k, part] = far ? ['', ''] : partOf(name), Q = looks.get(k)?.Q; if (/^(glass|pane|paper|dim|strip|st\d)/.test(part) || !(far || k === 'o0' || Q?.open)) continue; const kind = part === 'floor' && (Q.room.floor || 'stone'); if (kind !== 'water') wear(m, (q) => year.ground(q, { bare: kind !== 'grass', fine: true })); }
      if (roofs) for (const [part, m] of Object.entries(roofs.mats)) if (!/glass|pane/i.test(part)) wear(m, (q) => year.ground(q, { bare: true, fine: true })); for (const t of tufts) if (looks.get(t.userData.k).Q.open) wear(t.material, (q) => year.blades(q, looks.get(t.userData.k).Q.room.floor !== 'grass', true));
    }
    const g = Math.min(1, Math.max(0, (green - 0.2) / 0.4)); crowns.set((look?.bare || 0) * g * g * (3 - 2 * g)); mow(1 - snowCover(look, cold)); dress(group); year.everywhere(green, cold); year.set(look); return anew;
  };

  const room = {
    sunless: !lit /* no window: it is the same at every hour */, setSeason, dress, get fell() { const grass = mown(); return crowns.fell || grass; }, group, stations, floor: floorMesh, rockMat: rockMat('r0'), facade, stairTheme: stairsOf(S), home, front, bounds: { x: 1e4, z0: -1e4, z1: 1e4 }, blocks: [], keep, high: H, hung: S.rock || S.curve || S.solid ? 0 : hangs(lookAt(S).ceil), top: S.rock || S.curve ? S.top : null, open, shadows: true, shine: 0.32, night: false, reach, extent: reachOut, lit, outlook: outlook || lit, ways, wallSpots, fitStairs: (o) => fitStairs(floor, S.face, S.M, S.at, { H, ...o }), seen: [...seen.keys()], measured: S, wallFaces: () => wallFaces(S), wet: isBerth(type, mine),
    targets: () => hitsOf(stations, content), setContent(c) { content = c; }, highlight(id) { stations.forEach((s, k) => { s.halo.material.opacity = k === id ? 0.3 : 0; }); },
    setDesign(d) { paint(d); }, beyond: things, lampsBeyond: things?.lights.filter((l) => near.has(l.Q.room?.id) || l.Q.open || l.Q.below) || [], lampsAre(all, c) { lamps.all = all; lamps.c.copy(c); light(look0); }, setPolish() {}, update(dt, still) { portals.update(dt, still); if (pools.any) pools.update(dt, still); }, ...(pools.any ? { ground: pools.ground, poolAt: pools.deepAt, digs } : {}),
    dispose() { year?.dispose(); crowns.dispose(); portals.dispose(); pools.dispose(); digs?.free(); things?.dispose(); shore?.dispose(); if (roofs) Object.values(roofs.mats).forEach((m) => m.dispose()); group.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) { o.material.dispose(); o.dispose(); } }); Object.values(mats).forEach((m) => m.dispose()); Object.values(textures).forEach((t) => t?.dispose()); stations.forEach((s) => s.places.forEach((p) => { p.halo.material.map?.dispose(); p.halo.material.dispose(); })); },
  };
  return kit.finish(room);
}
const H0 = (type) => highOf(type, null), seaSeed = (id) => [...String(id)].reduce((n, c) => (n * 7 + c.charCodeAt(0)) % 41, 3);
// another room of the same floor, measured from the middle of this one
function measureFrom(S, id) {
  const face = S.floor._faces.rooms.find((f) => f.roomId === id), room = S.floor.rooms.find((r) => r.id === id), loops = [face.hes, ...(face.holes || []).map((h) => h.hes)].map((h) => loopOf(h, S.ctx));
  return withRoof({ ...S, face, room, loops, area: areaOf(loops), open: !!room.open });
}