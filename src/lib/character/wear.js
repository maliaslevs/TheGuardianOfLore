import * as THREE from 'three';
import { bodyShape, melt } from './body/shape';
import { buildFigure } from './buildFigure';
import { parseAppearance } from './catalog';
import { disposeProc } from './mesh';
import { liftPiece, meshesIn } from './pieces';
import { allPartDims } from './rig/bodyShape';
import { BONES } from './rig/skeleton';
import { hold } from './steady';
import { WEAR_KINDS, kindNamed } from './wearKinds';

// Uploaded hair and clothes, fitted to whoever wears them. A model of a garment is a still shape of any size: here it is
// laid on the body as that is made (arms held away, legs a little apart, see body/shape.js), kept off the skin, and given
// to the bones, so that it takes every pose. Hair and hats are fitted to the head and go with it.
const { min, max, abs, hypot, round, floor, atan2, asin, PI, cos, sin } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), smooth = (t) => { const k = clamp(t); return k * k * (3 - 2 * k); }, median = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), INDEX = Object.fromEntries(BONES.map((b, i) => [b.id, i])), OFF = 0.0105; // (over the shorts and the band of the body itself)

// ---- the body ------------------------------------------------------------------
const shapes = new WeakMap(), nets = new WeakMap();
// the body of a rig, as something to dress (an uploaded body: about that of our own figure in its size)
function bodyOf(rig, a) {
  if (rig.shape) return rig.shape; let S = shapes.get(rig); if (S) return S; const k = rig.dims.H, d = allPartDims({ ...a, body: { ...a.body, height: 1, build: 1, torso: 1, head: 1, arms: 1, legs: 1 }, shape: { ...a.shape, parts: {} } });
  const dims = Object.fromEntries(Object.entries(d).map(([id, p]) => [id, { ...p, len: p.len * k, width: p.width * k, depth: p.depth * k }])); S = bodyShape(dims, rig.rest, 0.5, 0.05 * k); shapes.set(rig, S); return S;
}
// how far from the trunk and the legs a place is; the arms don't count
const near = (S, x, y, z) => { S.away(x, y, z); return melt(S.info.trunk, S.info.leg, 0.045); };
// the same, read from a grid: for trying many ways to lie on it
function netOf(S) {
  let n = nets.get(S); if (n) return n; const c = 0.03, lo = [-0.5, S.y.crotch - 0.45, -0.36], N = [34, Math.ceil((S.y.head + 0.12 - lo[1]) / c), 25], D = new Float32Array(N[0] * N[1] * N[2]);
  for (let k = 0, i = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let h = 0; h < N[0]; h++) D[i++] = near(S, lo[0] + h * c, lo[1] + j * c, lo[2] + k * c);
  n = (x, y, z) => { let X = (x - lo[0]) / c, Y = (y - lo[1]) / c, Z = (z - lo[2]) / c; X = clamp(X, 0, N[0] - 1.001); Y = clamp(Y, 0, N[1] - 1.001); Z = clamp(Z, 0, N[2] - 1.001); const a = X | 0, b = Y | 0, d = Z | 0, u = X - a, v = Y - b, w = Z - d, i = a + N[0] * (b + N[1] * d), q = N[0], r = N[0] * N[1]; return ((D[i] * (1 - u) + D[i + 1] * u) * (1 - v) + (D[i + q] * (1 - u) + D[i + q + 1] * u) * v) * (1 - w) + ((D[i + r] * (1 - u) + D[i + r + 1] * u) * (1 - v) + (D[i + r + q] * (1 - u) + D[i + r + q + 1] * u) * v) * w; };
  nets.set(S, n); return n;
}
// how far the trunk reaches at a height, from (0, zc), to a side (0: the front)
const reach = (S, y, t, zc) => { let r = 0.32; for (let k = 0; k < 30; k++) { S.away(sin(t) * r, y, zc + cos(t) * r); const v = S.info.trunk; if (abs(v) < 0.0006) break; r = max(0.02, r - v * 0.85); } return r; };
const middle = (S, y) => { const f = reach(S, y, 0, 0), b = reach(S, y, PI, 0); return (f - b) / 2; };

// ---- the garment ---------------------------------------------------------------
// its parts, and all of their corners in one row
function partsOf(object, item) {
  object.updateMatrixWorld(true); const all = new Map(); meshesIn(object).forEach((m, i) => { const g = m.geometry, n = floor((g.index ? g.index.count : g.attributes.position?.count || 0) / 3); if (n && m.visible) all.set(i, Array.from({ length: n }, (_, t) => t)); });
  const whole = liftPiece(object, { name: '', tris: all }), turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(((item.rotX || 0) * PI) / 180, ((item.rotY || 0) * PI) / 180, 0)), parts = whole.children.map((m) => { m.geometry.applyMatrix4(turn); return { geo: m.geometry, mat: m.material, name: m.name }; });
  let n = 0; for (const p of parts) { p.from = n; n += p.geo.attributes.position.count; } const P = new Float32Array(n * 3); for (const p of parts) P.set(p.geo.attributes.position.array, p.from * 3);
  const box = new THREE.Box3(), v = V(); for (let i = 0; i < P.length; i += 3) box.expandByPoint(v.fromArray(P, i)); const c = box.getCenter(V()); for (let i = 0; i < P.length; i += 3) { P[i] -= c.x; P[i + 1] -= c.y; P[i + 2] -= c.z; }
  // points all over it, however few corners it has
  const tris = [], area = []; let sum = 0; const A = V(), B = V(), C = V(); for (const p of parts) { const x = p.geo.index.array; for (let i = 0; i < x.length; i += 3) { const t = [p.from + x[i], p.from + x[i + 1], p.from + x[i + 2]]; A.fromArray(P, t[0] * 3); B.fromArray(P, t[1] * 3).sub(A); C.fromArray(P, t[2] * 3).sub(A); sum += B.cross(C).length(); tris.push(t); area.push(sum); } }
  const M = 9000, points = new Float32Array(M * 3); for (let i = 0, t = 0; i < M && tris.length; i++) { const at = ((i + 0.5) / M) * sum; while (t < tris.length - 1 && area[t] < at) t++; let u = (i * 0.754877666) % 1, w = (i * 0.569840291) % 1; if (u + w > 1) { u = 1 - u; w = 1 - w; } const [a, b, q] = tris[t]; for (let k = 0; k < 3; k++) points[i * 3 + k] = P[a * 3 + k] * (1 - u - w) + P[b * 3 + k] * u + P[q * 3 + k] * w; }
  return { parts, P, n, points, w: box.max.x - box.min.x, h: box.max.y - box.min.y, d: box.max.z - box.min.z };
}
const sampled = (P, most) => { const n = P.length / 3, step = max(1, n / most), out = []; for (let i = 0; i < n; i += step) { const k = floor(i) * 3; out.push(P[k], P[k + 1], P[k + 2]); } return Float32Array.from(out); };
// the hole of a tube at some height: how near its middle it comes, all round → { r: [16], zc } (NaN where it is open)
function hole(P, y0, y1) {
  let a = Infinity, b = -Infinity; for (let i = 0; i < P.length; i += 3) if (P[i + 1] >= y0 && P[i + 1] <= y1) { a = min(a, P[i + 2]); b = max(b, P[i + 2]); } const zc = (a + b) / 2, r = new Array(16).fill(NaN);
  for (let i = 0; i < P.length; i += 3) if (P[i + 1] >= y0 && P[i + 1] <= y1) { const x = P[i], z = P[i + 2] - zc, k = (round((atan2(x, z) / (2 * PI)) * 16) + 16) % 16, d = hypot(x, z); if (!(r[k] <= d)) r[k] = d; } return { r, zc };
}
const roundness = (S, y, h) => { const zc = middle(S, y); return { zc, k: median(h.r.map((r, i) => (r > 0 ? reach(S, y, (i / 16) * 2 * PI, zc) / r : NaN)).filter((v) => v > 0)) }; };
// where trousers part into legs, or null: a skirt. Down to there, some of the cloth goes across the middle
export function crotchOf({ P, h, parts }) {
  const rows = 60, mid = new Uint8Array(rows), at = (y) => clamp(floor((y / h + 0.5) * rows), 0, rows - 1);
  for (const p of parts) { const x = p.geo.index.array; for (let i = 0; i < x.length; i += 3) for (let k = 0; k < 3; k++) { const a = (p.from + x[i + k]) * 3, b = (p.from + x[i + ((k + 1) % 3)]) * 3; if (P[a] < 0 !== P[b] < 0) { const t = P[a] / (P[a] - P[b]); mid[at(P[a + 1] + (P[b + 1] - P[a + 1]) * t)] = 1; } } }
  let r = rows - 1; while (r >= 0 && !mid[r]) r--; let miss = 0, low = r; for (; r >= 0 && miss < 5; r--) if (mid[r]) { low = r; miss = 0; } else miss += 1; return miss >= 5 && low > rows * 0.1 ? (low / rows - 0.5) * h : null;
}

// Tries ways to lie on the body: near to it, but not in it
function settle(S, P, start, free) {
  const D = netOf(S), Q = sampled(P, 900), cost = (o) => { let c = 0, n = 0; for (let i = 0; i < Q.length; i += 3) { const x = Q[i] * o.s * o.x, y = Q[i + 1] * o.s + o.ty, z = Q[i + 2] * o.s * o.z + o.tz; if (abs(x) > 0.3) continue; const d = D(x, y, z); n += 1; c += d < 0 ? min(1, -d / 0.03) * 1.7 : min(1, d / 0.07); } return c / max(1, n) + 0.12 * abs(Math.log(o.s / start.s)) + (free.prior?.(o) || 0); };
  let best = { ...start }, c0 = cost(best); const t = (o) => { const c = cost(o); if (c < c0) { c0 = c; best = o; } };
  for (const k of [0.8, 0.86, 0.93, 1, 1.07, 1.15, 1.25]) for (let i = -7; i <= 7; i++) for (const z of [-0.04, 0, 0.04]) t({ ...start, s: start.s * k, ty: start.ty + i * free.ty / 7, tz: start.tz + z });
  for (let step = 1; step > 0.1; step *= 0.6) for (const [k, by] of [['s', 0.05 * best.s], ['ty', 0.02], ['tz', 0.02], ['x', 0.05], ['z', 0.05]]) for (const q of [-1, 1]) { const o = { ...best, [k]: best[k] + q * by * step }; if (o.x > start.x * 0.85 && o.x < start.x * 1.2 && o.z > start.z * 0.85 && o.z < start.z * 1.25) t(o); }
  return best;
}
const moved = (P, f) => { const out = new Float32Array(P.length), q = [0, 0, 0]; for (let i = 0; i < P.length; i += 3) { f(P[i], P[i + 1], P[i + 2], q); out[i] = q[0]; out[i + 1] = q[1]; out[i + 2] = q[2]; } return out; };

// Trousers: waist on waist, crotch on crotch, cuffs on ankles, and each leg round its own
function trousers(S, g, gc, item) {
  const { P, points, h } = g, top = h / 2, low = -h / 2, at = (id) => V().setFromMatrixPosition(S.J[id].matrixWorld); let bc = S.y.crotch + 0.05; while (bc > S.y.crotch - 0.12 && near(S, 0, bc, 0) < 0) bc -= 0.004; bc -= 0.008;
  const bt = S.y.hips + (S.y.waist - S.y.hips) * 0.62, ankle = at('foot_L').y - 0.012, band = hole(points, top - h * 0.09, top), fit = roundness(S, bt - 0.02, band), size = clamp(fit.k * 1.05 || (bt - ankle) / h, (0.2 * (bt - ankle)) / h, (1.3 * (bt - ankle)) / h);
  // how long they are goes by their waist: a low crotch says little. One that hangs low may, a little
  bc -= clamp((top - gc) * size - (bt - bc), 0, 0.05); const long = (gc - low) * size, full = size * h > (bt - ankle) * 0.74, bl = full ? ankle : max(ankle, bc - long), Y = (y) => (y >= gc ? bc + ((y - gc) / (top - gc)) * (bt - bc) : bl + ((y - low) / (gc - low)) * (bc - bl)), k = size * (item.scale || 1);
  // the middle of each leg, all the way down
  const R = 24, rows = [-1, 1].map((s) => Array.from({ length: R }, () => [Infinity, -Infinity, Infinity, -Infinity])); for (let i = 0; i < P.length; i += 3) { if (P[i + 1] > gc) continue; const q = rows[P[i] > 0 ? 1 : 0][clamp(floor(((P[i + 1] - low) / (gc - low)) * R), 0, R - 1)]; q[0] = min(q[0], P[i]); q[1] = max(q[1], P[i]); q[2] = min(q[2], P[i + 2]); q[3] = max(q[3], P[i + 2]); }
  const mids = rows.map((l) => { const m = l.map((q) => (q[1] > -Infinity ? [(q[0] + q[1]) / 2, (q[2] + q[3]) / 2] : null)); for (let i = 0; i < R; i++) m[i] ||= m.slice(i).find(Boolean) || m.slice(0, i).reverse().find(Boolean) || [0, 0]; return m.map((_, i) => { let x = 0, z = 0, n = 0; for (let j = max(0, i - 3); j <= min(R - 1, i + 3); j++) { x += m[j][0]; z += m[j][1]; n++; } return [x / n, z / n]; }); });
  const legs = [['R', -1], ['L', 1]].map(([s]) => { const a = at(`upperLeg_${s}`), b = at(`lowerLeg_${s}`), c = at(`foot_${s}`); return (y) => { const [p, q] = y > b.y ? [a, b] : [b, c], t = clamp((y - p.y) / (q.y - p.y)); return [p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t]; }; });
  return moved(P, (x, y, z, q) => {
    const y1 = Y(y), zt = fit.zc + (z - band.zc) * k; q[1] = y1 + (item.offsetY || 0); const t = smooth((gc + (top - gc) * 0.12 - y) / ((gc - low) * 0.3)); if (t <= 0) { q[0] = x * k; q[2] = zt; return; }
    const s = x > 0 ? 1 : 0, r = clamp(((y - low) / (gc - low)) * R - 0.5, 0, R - 1), i = floor(r), j = min(R - 1, i + 1), u = r - i, m = mids[s], mx = m[i][0] * (1 - u) + m[j][0] * u, mz = m[i][1] * (1 - u) + m[j][1] * u, b = legs[s](y1); q[0] = x * k * (1 - t) + (b[0] + (x - mx) * k) * t; q[2] = zt * (1 - t) + (b[1] + (z - mz) * k) * t;
  });
}

// Sleeves: which way each points, if it is a tube round an arm at all
function sleevesOf(P, S, o) {
  const out = {}; for (const s of ['L', 'R']) for (const held of [true, false]) { // held out to the side, however short, or else hanging
    if (out[s]) continue;
    const e = V().setFromMatrixPosition(S.J[`upperArm_${s}`].matrixWorld), el = V().setFromMatrixPosition(S.J[`lowerArm_${s}`].matrixWorld), k = s === 'L' ? 1 : -1, l = []; for (let i = 0; i < P.length; i += 3) { const x = P[i] * o.s * o.x * k - e.x * k, y = P[i + 1] * o.s + o.ty - e.y, z = P[i + 2] * o.s * o.z + o.tz - e.z; if (x > 0.015 && y > (held ? -0.14 : -0.62) && hypot(x, y) > (held ? 0.03 : 0.09)) l.push([x, y, z]); }
    if (l.length < 40) continue; const far = [...l].sort((a, b) => hypot(b[0], b[1]) - hypot(a[0], a[1])), tip = far.slice(0, max(8, floor(l.length * 0.12))), mx = tip.reduce((q, p) => q + p[0], 0) / tip.length, my = tip.reduce((q, p) => q + p[1], 0) / tip.length, a = atan2(mx, -my), u = [sin(a), -cos(a)], len = hypot(mx, my); if (held ? len < 0.045 || a < 0.76 : len < 0.12) continue;
    // all round the arm, a hand's breadth down?
    const bins = new Set(), by = new Set(), thick = []; for (const p of l) { const t = p[0] * u[0] + p[1] * u[1]; if (t < min(0.05, len * 0.3) || t > len) continue; const side = p[0] * u[1] - p[1] * u[0], r = hypot(side, p[2]); if (r > 0.02 && r < 0.16) { const q = floor(((atan2(p[2], side) + PI) / (2 * PI)) * 7.999); bins.add(q); if (t < 0.17 && r < 0.12) by.add(q); if (t > len * 0.35 && t < len * 0.8) thick.push(r); } } if (bins.size < 7 || by.size < 6) continue; // (a wide skirt is no sleeve: that begins at the shoulder)
    out[s] = { r: max(0.05, thick.sort((q, p) => q - p)[floor(thick.length * 0.95)] || 0.07), a, to: atan2((el.x - e.x) * k, -(el.y - e.y)), e, k };
  } return out;
}
// The body everything is tried on: an average one. What fits that is then carried over to whoever wears it, by where their
// waist, ribs and neck are, and by how much wider they are there, all the way round
let average = null;
const averageBody = () => { if (!average) { const f = buildFigure({ ...parseAppearance(''), quick: true }); average = { S: f.shape, dims: f.partDims }; disposeProc(f.group); } return average; };
const LEVELS = 26, ROUND = 24;
function carry(S0, S) {
  const marks = (q) => [q.y.crotch - 1, q.y.crotch, q.y.hips, q.y.waist, q.y.ribs, q.y.neck, q.y.head, q.y.head + 1], a = marks(S0), b = marks(S), knees = (S.y.crotch / S0.y.crotch); b[0] = b[1] - knees;
  const level = (y) => { let i = 0; while (i < a.length - 2 && y > a[i + 1]) i++; return b[i] + ((y - a[i]) / (a[i + 1] - a[i])) * (b[i + 1] - b[i]); };
  const lo = S0.y.hips - 0.02, hi = S0.y.neck - 0.02, mid = [], F = []; for (let i = 0; i < LEVELS; i++) { const y = lo + ((hi - lo) * i) / (LEVELS - 1), y1 = level(y), m0 = middle(S0, y), m1 = middle(S, y1); mid.push([m0, m1]); F.push(Array.from({ length: ROUND }, (_, k) => clamp(reach(S, y1, (k / ROUND) * 2 * PI, m1) / reach(S0, y, (k / ROUND) * 2 * PI, m0), 0.6, 2.6))); }
  const at = (i, k) => F[clamp(i, 0, LEVELS - 1)][(k + ROUND) % ROUND], G = F.map((l, i) => l.map((_, k) => (at(i, k) * 2 + at(i - 1, k) + at(i + 1, k) + at(i, k - 1) + at(i, k + 1)) / 6));
  return (x, y, z, q) => { const v = clamp(((y - lo) / (hi - lo)) * (LEVELS - 1), 0, LEVELS - 1.001), i = v | 0, u = v - i, m0 = mid[i][0] * (1 - u) + mid[i + 1][0] * u, m1 = mid[i][1] * (1 - u) + mid[i + 1][1] * u, t = ((atan2(x, z - m0) / (2 * PI) + 1) % 1) * ROUND, k = (t | 0) % ROUND, w = t - (t | 0), n = (k + 1) % ROUND, f = (G[i][k] * (1 - w) + G[i][n] * w) * (1 - u) + (G[i + 1][k] * (1 - w) + G[i + 1][n] * w) * u; q[0] = x * f; q[1] = level(y); q[2] = m1 + (z - m0) * f; };
}
function onTrunk(S, dims, g, kind, item) {
  const { P, points, h, w } = g, { S: S0, dims: D0 } = averageBody(), wide = item.scale || 1; let o;
  if (kind === 'skirt') { const bt = S0.y.hips + (S0.y.waist - S0.y.hips) * 0.7, band = hole(points, h * 0.4, h / 2), fit = roundness(S0, bt - 0.03, band), k = (fit.k || 0.4 / w) * 1.04; o = { s: k, x: 1, z: 1, ty: bt - (h / 2) * k, tz: fit.zc - band.zc * k }; }
  else {
    let y = 0, k = 0, zc = 0, thin = Infinity; const bw = S0.y.waist + (S0.y.ribs - S0.y.waist) * 0.45, m = middle(S0, bw), girth = Array.from({ length: 16 }, (_, i) => reach(S0, bw, (i / 16) * 2 * PI, m));
    // its waist: where its hole is narrowest
    for (let r = 0.12; r <= (kind === 'dress' ? 0.75 : 0.6); r += 0.04) { const q = hole(points, (r - 0.03 - 0.5) * h, (r + 0.03 - 0.5) * h), l = q.r.filter((v) => v > 0), mid = median(l); if (l.length > 9 && mid < thin) { thin = mid; y = (r - 0.5) * h; zc = q.zc; k = median(q.r.map((v, i) => (v > 0 ? girth[i] / v : NaN)).filter((v) => v > 0)); } }
    // it covers at least the chest, and doesn't reach above the chin
    const usual = kind === 'dress' ? [0.4, 1.0] : [0.26, 0.52], H = S0.y.neck; if (!(k > 0)) k = (H * 0.45) / h; k = clamp(k * 1.03, (usual[0] * H) / h, (usual[1] * H) / h);
    const chin = S0.y.head + 0.02, chest = S0.y.ribs + (S0.y.neck - S0.y.ribs) * 0.35, rim = []; for (let i = 0; i < points.length; i += 3) if (points[i + 1] > h * 0.46) rim.push(abs(points[i])); const slim = median(rim); // (how wide it is at its top: does it go round the neck?)
    const prior = (q) => { const top = (h / 2) * q.s + q.ty, neck = slim * q.s < 0.07 ? abs(top - S0.y.neck - 0.015) * 5 : 0; return neck + max(0, top - chin) * 6 + max(0, chest - top) * 6 + abs(y * q.s + q.ty - bw) * 1.2; }; o = settle(S0, points, { s: k, x: 1, z: 1, ty: bw - y * k, tz: m - zc * k }, { ty: 0.22, prior });
  }
  const arms = kind !== 'skirt' && w * o.s > 0.3 ? sleevesOf(points, S0, o) : {}, sleeve = new Float32Array(P.length / 3), over = carry(S0, S), J = (id) => V().setFromMatrixPosition(S.J[id].matrixWorld); let n = 0;
  for (const [s, v] of Object.entries(arms)) { const e = J(`upperArm_${s}`), el = J(`lowerArm_${s}`), e0 = V().setFromMatrixPosition(S0.J[`lowerArm_${s}`].matrixWorld); v.here = e; v.long = e.distanceTo(el) / v.e.distanceTo(e0); v.wide = clamp(dims[`upperArm_${s}`].width / D0[`upperArm_${s}`].width, 0.7, 2) * wide; v.u = [sin(v.to), -cos(v.to)]; }
  const out = moved(P, (x0, y0, z0, q) => {
    const x = x0 * o.s * o.x, y = y0 * o.s + o.ty, z = z0 * o.s * o.z + o.tz, s = arms[x > 0 ? 'L' : 'R']; n += 1; over(x, y, z, q); q[0] *= wide; q[2] *= wide; q[1] += item.offsetY || 0; if (!s) return;
    const X = (x - s.e.x) * s.k, Y = y - s.e.y, along = X * sin(s.a) - Y * cos(s.a), off = -(X * cos(s.a) + Y * sin(s.a)), t = smooth((along + 0.02) / 0.09) * smooth((X + 0.05) / 0.06) * (off < 0 ? 1 : smooth((s.r * 1.4 - off) / (s.r * 0.35))); if (t <= 0) return; sleeve[n - 1] = t;
    // turned to go down the arm, as long and wide as that is
    const b = (s.to - s.a) * t, c = cos(b), d = sin(b), Xr = X * c - Y * d, Yr = X * d + Y * c, l = Xr * s.u[0] + Yr * s.u[1], p = Xr * -s.u[1] + Yr * s.u[0], ax = l * s.long * s.u[0] - p * s.wide * s.u[1], ay = l * s.long * s.u[1] + p * s.wide * s.u[0];
    q[0] += (s.here.x + ax * s.k - q[0]) * t; q[1] += (s.here.y + ay - q[1]) * t; q[2] += (s.here.z + (z - s.e.z) * s.wide - q[2]) * t;
  }); return { P: out, sleeve };
}
function shoes(S, g, item) {
  const { P } = g, half = [[], []]; for (let i = 0; i < P.length; i += 3) half[P[i] > 0 ? 1 : 0].push(i); const one = min(half[0].length, half[1].length) < P.length / 3 / 5 || g.w < g.d * 0.75, k0 = item.scale || 1, out = [];
  const lay = (list, s, flip) => { const b = new THREE.Box3(), v = V(); for (const i of list) b.expandByPoint(v.set(P[i] * flip, P[i + 1], P[i + 2])); const f = V().setFromMatrixPosition(S.J[`foot_${s}`].matrixWorld), d = S.foot, z = b.max.z - b.min.z, k = ((d.len * 1.14) / z) * k0, kx = max(k, (d.width * 1.12) / (b.max.x - b.min.x)), c = b.getCenter(V()), to = new Float32Array(P.length); for (const i of list) { to[i] = f.x + (P[i] * flip - c.x) * kx; to[i + 1] = (P[i + 1] - b.min.y) * k - 0.004 + (item.offsetY || 0); to[i + 2] = f.z - d.len * 0.33 + (P[i + 2] - b.min.z) * k; } return to; };
  if (one) { const all = Array.from({ length: P.length / 3 }, (_, i) => i * 3); out.push(lay(all, 'R', 1), lay(all, 'L', -1)); return { two: out }; }
  const a = lay(half[0], 'R', 1), b = lay(half[1], 'L', 1); return { P: a.map((v, i) => v + b[i]) };
}

// Kept off the skin: what is in it comes out, and draws what is beside it along
function keepOff(S, g, P, sleeve, off0 = OFF) {
  // flat pieces cut across what is round: the larger they are, the more room they need
  const edges = []; for (const p of g.parts) { const x = p.geo.index.array, st = 3 * max(1, floor(x.length / 3 / 400)); for (let i = 0; i < x.length; i += st) { const a = (p.from + x[i]) * 3, b = (p.from + x[i + 1]) * 3; edges.push(hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2])); } } const e = median(edges) || 0, off = off0 + min(0.014, (e * e) / 0.25);
  const n = P.length / 3, weld = new Map(), same = new Int32Array(n); for (let i = 0; i < n; i++) { const k = `${round(g.P[i * 3] * 20000)},${round(g.P[i * 3 + 1] * 20000)},${round(g.P[i * 3 + 2] * 20000)}`; let j = weld.get(k); if (j === undefined) weld.set(k, (j = i)); same[i] = j; }
  const away = (x, y, z, t) => { S.away(x, y, z); const b = melt(S.info.trunk, S.info.leg, 0.045); return t > 0.5 ? min(S.info.arm, b + (t - 0.5) * 0.2) : b; }, E = 0.004, D = new Float32Array(n * 3), way = V();
  const push = (i, x, y, z, m) => { const t = sleeve ? sleeve[i] : 0, d = away(x, y, z, t); if (d >= m) return false; way.set(away(x + E, y, z, t) - away(x - E, y, z, t), away(x, y + E, z, t) - away(x, y - E, z, t), away(x, y, z + E, t) - away(x, y, z - E, t)); if (way.lengthSq() < 1e-12) way.set(x, 0, z); way.normalize().multiplyScalar(min(0.12, m - d + max(0, m + d) * 0.1)); return true; };
  for (let i = 0; i < n; i++) if (same[i] === i && push(i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], off)) way.toArray(D, i * 3);
  const next = []; for (const p of g.parts) { const x = p.geo.index.array; for (let i = 0; i < x.length; i += 3) for (let k = 0; k < 3; k++) next.push(same[p.from + x[i + k]], same[p.from + x[i + ((k + 1) % 3)]]); }
  const sum = new Float32Array(n * 3), cnt = new Float32Array(n); for (let it = 0; it < 6; it++) { sum.fill(0); cnt.fill(0); for (let e = 0; e < next.length; e += 2) { const a = next[e], b = next[e + 1]; for (let k = 0; k < 3; k++) { sum[a * 3 + k] += D[b * 3 + k]; sum[b * 3 + k] += D[a * 3 + k]; } cnt[a]++; cnt[b]++; } for (let i = 0; i < n; i++) if (cnt[i]) for (let k = 0; k < 3; k++) { const v = sum[i * 3 + k] / cnt[i]; D[i * 3 + k] = D[i * 3 + k] * 0.45 + v * 0.55; } }
  const out = new Float32Array(n * 3); for (let i = 0; i < n; i++) if (same[i] === i) { let x = P[i * 3] + D[i * 3], y = P[i * 3 + 1] + D[i * 3 + 1], z = P[i * 3 + 2] + D[i * 3 + 2]; for (let k = 0; k < 2 && push(i, x, y, z, off * 0.9); k++) { x += way.x; y += way.y; z += way.z; } out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z; }
  for (let i = 0; i < n; i++) if (same[i] !== i) { const j = same[i] * 3; out[i * 3] = out[j]; out[i * 3 + 1] = out[j + 1]; out[i * 3 + 2] = out[j + 2]; } return out;
}

// under a top the cloth lies closer, or it would stick out through that. low: how far down that hangs
function tuck(S, P, low) { const n = P.length / 3, E = 0.004, v = V(); for (let i = 0; i < n; i++) { const j = i * 3, x = P[j], y = P[j + 1], z = P[j + 2], t = smooth((y - low + 0.05) / 0.08); if (t <= 0) continue; const d = near(S, x, y, z); if (d <= 0.004) continue; v.set(near(S, x + E, y, z) - near(S, x - E, y, z), near(S, x, y + E, z) - near(S, x, y - E, z), near(S, x, y, z + E) - near(S, x, y, z - E)); if (v.lengthSq() < 1e-12) continue; v.normalize().multiplyScalar(-(d - 0.004) * 0.95 * t); P[j] += v.x; P[j + 1] += v.y; P[j + 2] += v.z; } return P; }

// which bones each corner goes with. hangs: it falls free from the hips down, as a skirt does
function weightsOf(S, P, sleeve, hangs) {
  const n = P.length / 3, si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), hip = V().setFromMatrixPosition(S.J.upperLeg_L.matrixWorld), knee = V().setFromMatrixPosition(S.J.lowerLeg_L.matrixWorld), wide = max(0.05, hip.x);
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let w; const down = hangs ? smooth((hip.y - y + 0.03) / 0.2) : 0;
    if (down > 0) { const l = smooth((x / (wide * 1.5) + 1) / 2), low = smooth((knee.y - y + 0.05) / 0.14) * 0.75; w = [['pelvis', 1 - down], ['upperLeg_L', l * down * (1 - low)], ['upperLeg_R', (1 - l) * down * (1 - low)], ['lowerLeg_L', l * down * low], ['lowerLeg_R', (1 - l) * down * low]].sort((a, b) => b[1] - a[1]).slice(0, 4); }
    else { S.away(x, y, z); if (!(sleeve?.[i] > 0)) S.info.arm = 9; else if (sleeve[i] > 0.6) S.info.arm = min(S.info.arm, S.info.trunk - 0.05); w = S.weigh(x, y, z); }
    if (down > 0) { const d = near(S, x, y, z), free = smooth((d - 0.03) / 0.08); if (free < 1) { S.away(x, y, z); S.info.arm = 9; const by = new Map(w.map(([id, v]) => [id, v * free])); for (const [id, v] of S.weigh(x, y, z)) by.set(id, (by.get(id) || 0) + v * (1 - free)); w = [...by].sort((q, e) => e[1] - q[1]).slice(0, 4); } } // (what lies on the body goes with it)
    const sum = w.reduce((q, e) => q + e[1], 0) || 1; if (!w.length) { si[i * 4] = INDEX.pelvis; sw[i * 4] = 1; } w.forEach(([id, v], k) => { si[i * 4 + k] = INDEX[id]; sw[i * 4 + k] = v / sum; });
  } return { si, sw };
}

// ---- the head --------------------------------------------------------------------
const AZ = 24, EL = 12, binOf = (x, y, z, r) => { const e = clamp(floor((asin(clamp(y / r, -1, 1)) / PI + 0.5) * EL), 0, EL - 1), a = floor((atan2(x, z) / (2 * PI) + 0.5) * AZ) % AZ; return e * AZ + a; };
// how far the head reaches in every direction from its middle
function skullOf(rig, sock) {
  const R = new Float32Array(AZ * EL), d = rig.partDims.head, v = V(), add = (x, y, z) => { const r = hypot(x, y, z), b = binOf(x, y, z, r); if (r > R[b]) R[b] = r; };
  for (let e = 0; e < EL; e++) for (let a = 0; a < AZ; a++) { const el = ((e + 0.5) / EL - 0.5) * PI, az = ((a + 0.5) / AZ - 0.5) * 2 * PI, u = [cos(el) * sin(az), sin(el), cos(el) * cos(az)]; R[e * AZ + a] = 1 / hypot(u[0] / (d.width / 2), u[1] / (d.len / 2), u[2] / (d.depth / 2)); }
  if (rig.kind === 'figure' && rig.parts.head) { sock.updateWorldMatrix(true, false); const inv = sock.matrixWorld.clone().invert(), real = new Float32Array(AZ * EL); let most = 0, face = null; rig.parts.head.traverse((m) => { if (m.isMesh && m.geometry.attributes.zone && m.geometry.attributes.position.count > most) { most = m.geometry.attributes.position.count; face = m; } }); if (face) { face.updateWorldMatrix(true, false); const M = inv.multiply(face.matrixWorld), p = face.geometry.attributes.position, old = R.slice(); R.fill(0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); add(v.x, v.y, v.z); } real.set(R); for (let i = 0; i < R.length; i++) R[i] = real[i] > old[i] * 0.8 ? real[i] : old[i]; } }
  return R;
}
function onHead(R0, g, hat, item, hair) {
  const R = hat ? R0.map((v, i) => v * (floor(i / AZ) >= EL / 2 ? 1 + hair : 1)) : R0;
  const { P, w, h } = g, Q = sampled(g.points, 3000), top = R[(EL - 1) * AZ], side = R[floor(EL / 2) * AZ + floor(AZ * 0.75)], inner = new Float32Array(AZ * EL), wt = new Float32Array(AZ * EL);
  for (let e = 0; e < EL; e++) for (let a = 0; a < AZ; a++) { const el = ((e + 0.5) / EL - 0.5) * 180, front = cos(((a + 0.5) / AZ - 0.5) * 2 * PI); wt[e * AZ + a] = cos((el * PI) / 180) * (el > (hat ? 45 : 35 + 10 * front) ? 1 : !hat && el > -5 && front < 0.35 ? 0.35 : 0); }
  const cost = (o) => { let blind = 0; inner.fill(0); for (let i = 0; i < Q.length; i += 3) { const x = Q[i] * o.s, y = Q[i + 1] * o.s + o.ty, z = Q[i + 2] * o.s + o.tz, r = hypot(x, y, z); if (r > side * 2.4 || r < 1e-6) continue; const b = binOf(x, y, z, r); if (!inner[b] || r < inner[b]) inner[b] = r; if (z > side * 0.5 && y < side * 0.1 && r < side * 1.35 && (hat || abs(x) < side * 0.6)) blind += 1; } let c = 0, n = 0; for (let i = 0; i < inner.length; i++) { if (!wt[i]) continue; n += wt[i]; const q = inner[i] / R[i]; c += wt[i] * (!q ? 0.55 : q < 1.01 ? min(1.6, (1.01 - q) * 7) : min(0.9, (q - 1.01) * 3)); } return c / n + min(hat ? 0.5 : 0.2, blind / (hat ? 60 : 250)); }; // (a hat stays out of the eyes, if it can)
  let best = null, c0 = Infinity; const t = (o) => { const c = cost(o); if (c < c0) { c0 = c; best = o; } }, s0 = (side * 2) / w;
  for (let i = 0; i < 16; i++) { const s = s0 * 0.95 * 1.115 ** i; for (let j = 0; j < 9; j++) { const ty = top * (hat ? 0.9 + j * 0.2 : 0.98 + j * 0.09) - (h / 2) * s; for (let k = -4; k <= 4; k++) t({ s, ty, tz: k * side * 0.2 }); } }
  for (let step = 1; step > 0.08; step *= 0.6) for (let n = 0; n < 2; n++) for (const [k, by] of [['s', best.s * 0.05], ['ty', side * 0.09], ['tz', side * 0.1]]) for (const q of [-1, 1]) t({ ...best, [k]: best[k] + q * by * step });
  const k = item.scale || 1, o = best; return moved(P, (x, y, z, q) => { q[0] = x * o.s * k; q[1] = (y * o.s + o.ty) * k + (item.offsetY || 0); q[2] = (z * o.s + o.tz) * k; const r = hypot(...q); if (r < side * 2) { const e = asin(clamp(q[1] / r, -1, 1)), m = R[binOf(q[0], q[1], q[2], r)] * (hat ? 1.02 : 1.015); if (e > -0.2 && r < m) { const f = m / r; q[0] *= f; q[1] *= f; q[2] *= f; } } });
}

// ---- on ----------------------------------------------------------------------------
const kept = new Map(), keyOf = (rig, item, asset, S) => JSON.stringify([asset.id, asset.pieces || '', item.slot, item.scale, item.rotX, item.rotY, item.offsetY, rig.kind, rig.headUp || 1, S ? Object.values(S.J).map((o) => o.matrixWorld.elements.slice(12, 15).map((v) => +v.toFixed(4))) : 0, rig.partDims.chest, rig.partDims.stomach, rig.partDims.pelvis, rig.partDims.head, rig.partDims.upperLeg_L]);
// joints for bones that are only read, not drawn: an uploaded body's own bones turn in ways of their own
function followers(rig) { if (rig.wearBones) return rig.wearBones; const l = BONES.map((b) => { const o = new THREE.Bone(); o.name = `wear:${b.id}`; rig.group.add(o); return o; }); const go = () => BONES.forEach((b, i) => { rig.at(b.id, l[i].position); l[i].quaternion.copy(rig.frame(b.id)); l[i].updateMatrixWorld(true); }); rig.follow.push(go); if (rig.pose) go(); rig.wearBones = l; return l; }

// how far down what is worn above trousers hangs, 0: nothing is
const hemOver = (S, a) => (a.customs?.some((x) => x.slot === 'top' || x.slot === 'dress') ? S.y.hips : !a.torso || a.torso === 'none' || a.torso === 'shirt' || a.customs?.some((x) => x.slot === 'body') ? 0 : a.torso === 'jacket' ? S.y.hips - 0.03 : a.torso === 'robe' ? 0.1 : S.y.crotch - 0.24);

// Puts an uploaded garment on. object: the model (see loadCharacterMesh) · item: { slot: a kind of wearKinds, scale, rotX, rotY, offsetY, color }
export function wear(rig, a, object, item, asset) {
  const head = WEAR_KINDS[item.slot].on === 'head', S = head && rig.kind !== 'figure' ? null : bodyOf(rig, a), over = item.slot === 'bottom' && S && hemOver(S, a), key = keyOf(rig, item, asset, S) + (over || '') + (item.slot === 'hat' ? a.hair : ''); let made = kept.get(key);
  if (!made) {
    const g = partsOf(object, item), fitted = (P, w) => g.parts.map((p) => { const n = p.geo.attributes.position.count, geo = p.geo.clone(); geo.setAttribute('position', new THREE.BufferAttribute(P.slice(p.from * 3, (p.from + n) * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(normals(p, P, g), 3)); if (w) { geo.setAttribute('skinIndex', new THREE.BufferAttribute(w.si.slice(p.from * 4, (p.from + n) * 4), 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(w.sw.slice(p.from * 4, (p.from + n) * 4), 4)); } geo.userData.kept = true; return { geo, mat: p.mat, name: p.name }; });
    if (head) made = fitted(onHead(skullOf(rig, rig.sockets.head), g, item.slot === 'hat', item, a.hair === 'bald' || a.customs?.some((x) => x.slot === 'hair') ? 0.02 : { wild: 0.24, curly: 0.2, coily: 0.2, mohawk: 0.1 }[a.hair] ?? 0.12));
    else {
      S.foot = rig.partDims.foot_L || { len: 0.25 * rig.dims.H, width: 0.09 * rig.dims.H }; let sleeve = null, hangs = false, list;
      if (item.slot === 'bottom') { const c = crotchOf(g); hangs = c === null; list = [keepOff(S, g, hangs ? onTrunk(S, rig.partDims, g, 'skirt', item).P : trousers(S, g, c, item), null)]; if (over) tuck(S, list[0], over); }
      else if (item.slot === 'shoes') { const s = shoes(S, g, item); list = s.two || [s.P]; }
      else { const t = onTrunk(S, rig.partDims, g, item.slot, item); sleeve = t.sleeve; hangs = true; list = [keepOff(S, g, t.P, sleeve, item.slot === 'top' ? OFF * 1.5 : OFF)]; }
      made = list.flatMap((P, i) => { const l = fitted(P, weightsOf(S, P, sleeve, hangs)); if (list.length > 1 && i) l.forEach(({ geo }) => { const x = geo.index.array.slice(); for (let k = 0; k < x.length; k += 3) [x[k], x[k + 1]] = [x[k + 1], x[k]]; geo.setIndex(new THREE.BufferAttribute(x, 1)); }); return l; });
    }
    kept.set(key, made); if (kept.size > 24) { const [k, old] = kept.entries().next().value; kept.delete(k); old.forEach((x) => x.geo.dispose()); }
  } else { kept.delete(key); kept.set(key, made); }
  const paint = (m) => (item.color ? new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.7, side: THREE.DoubleSide }) : m), out = new THREE.Group(); out.name = asset.name || 'worn'; out.userData.worn = item.slot;
  if (head) { for (const x of made) { const m = new THREE.Mesh(x.geo, paint(x.mat)); m.castShadow = m.receiveShadow = true; m.name = x.name; if (item.color) m.userData.ownMat = true; out.add(m); } rig.sockets.head.add(out); return out; }
  const skeleton = new THREE.Skeleton(rig.kind === 'figure' ? BONES.map((b) => rig.joints[b.id]) : followers(rig), BONES.map((b) => S.J[b.id].matrixWorld.clone().invert())), all = [], one = new THREE.Matrix4();
  for (const x of made) { const m = new THREE.SkinnedMesh(x.geo, paint(x.mat)); m.bind(skeleton, one); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.name = x.name; if (item.color) m.userData.ownMat = true; out.add(m); all.push(m); }
  if (item.slot === 'shoes') for (const id of ['foot_L', 'foot_R']) rig.parts?.[id]?.scale.set(0.84, 0.9, 0.84); // the foot goes into the shoe
  // the body's own shorts and band lie closer under it, so that they don't come through
  const under = { bottom: ['shorts'], dress: ['shorts', 'band'], top: ['band'] }[item.slot]; if (under && rig.kind === 'figure') rig.group.traverse((m) => { if (!under.includes(m.userData.layer) || m.userData.closer) return; const geo = m.geometry.clone(), p = geo.attributes.position, n = geo.attributes.normal; geo.userData = {}; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) - n.getX(i) * 0.0045, p.getY(i) - n.getY(i) * 0.0045, p.getZ(i) - n.getZ(i) * 0.0045); m.geometry = geo; m.userData.closer = true; });
  hold(skeleton, all); rig.group.add(out); rig.moved(); return out;
}
// the way each corner faces, now that it lies elsewhere. Corners at one place that faced one way still do
function normals(p, P, g) {
  if (!g.nor) { const n = P.length / 3, at = new Map(), id = new Int32Array(n), N0 = new Float32Array(n * 3); for (const q of g.parts) N0.set(q.geo.attributes.normal.array, q.from * 3); let k = 0; for (let i = 0; i < n; i++) { const s = `${round(g.P[i * 3] * 20000)},${round(g.P[i * 3 + 1] * 20000)},${round(g.P[i * 3 + 2] * 20000)},${round(N0[i * 3] * 4)},${round(N0[i * 3 + 1] * 4)},${round(N0[i * 3 + 2] * 4)}`; let j = at.get(s); if (j === undefined) at.set(s, (j = k++)); id[i] = j; } g.nor = { id, k }; }
  const { id, k } = g.nor, F = new Float32Array(k * 3), a = V(), b = V(), c = V(); for (const q of g.parts) { const x = q.geo.index.array; for (let i = 0; i < x.length; i += 3) { const [i0, i1, i2] = [q.from + x[i], q.from + x[i + 1], q.from + x[i + 2]]; a.fromArray(P, i0 * 3); b.fromArray(P, i1 * 3).sub(a); c.fromArray(P, i2 * 3).sub(a); b.cross(c); for (const j of [i0, i1, i2]) { F[id[j] * 3] += b.x; F[id[j] * 3 + 1] += b.y; F[id[j] * 3 + 2] += b.z; } } }
  const n = p.geo.attributes.position.count, out = new Float32Array(n * 3), old = p.geo.attributes.normal; for (let i = 0; i < n; i++) { a.fromArray(F, id[p.from + i] * 3); if (a.lengthSq() < 1e-20) a.fromBufferAttribute(old, i); a.normalize().toArray(out, i * 3); } return out;
}

// What a piece of clothing without a telling name looks like: the names inside its file first, then its shape
export function kindBy(object) {
  const names = []; object.traverse((o) => names.push(o.name, o.material?.name)); const said = kindNamed(names.filter(Boolean).join(' ')); if (said && said !== 'hair' && said !== 'hat') return said;
  const g = partsOf(object, {}); if (g.h < g.d * 0.95 && g.h < g.w * 1.3) return 'shoes'; if (crotchOf(g) !== null && g.h > g.w * 1.1) return 'bottom'; return g.h > g.w * 1.5 ? 'dress' : 'top';
}
