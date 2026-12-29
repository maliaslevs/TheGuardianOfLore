import * as THREE from 'three';
import { isPlain } from '@/lib/room/finer';

// What the trees and small plants of the 3D map (`plants`, `trees`, `morePlants`) are made of.
// Every shape can be made at three levels: close (true), for the few right by the eye and in rooms,
// with single leaves and boughs; fine ('mid'), for those not much further; and plain (false), for the
// thousands behind them. Which one is being made is `detail.fine` and `detail.close`.
export const detail = { fine: false, close: false, lush: false }; // lush: for a room, where there are only a few of them
export const making = (fine, make) => { const { fine: was, close } = detail; detail.fine = !!fine; detail.close = fine === true && !isPlain(); try { return make(); } finally { detail.fine = was; detail.close = close; } };

// The colour of the trunk and that of the leaves are left open: `part` says which of the two a
// corner takes (0 trunk, 1 leaves) and `color` how light or dark it is, or how far its own colour is from it.
export const WOOD = 0, LEAF = 1, TAU = Math.PI * 2;
const linear = (hex) => new THREE.Color(hex).toArray();
// what turns the colour `base` into `hex`: stripes and blossoms keep their place beside any colour chosen instead
export const dye = (hex, base) => { const a = linear(hex), b = linear(base); return a.map((v, i) => Math.min(4, v / Math.max(0.02, b[i]))); };
export const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// a colour out of a row of them, from 0 to 1, each running into the next
export const along = (row, t) => { const k = Math.max(0, Math.min(1, t)) * (row.length - 1), i = Math.min(row.length - 2, Math.floor(k)); return blend(row[i], row[i + 1], k - i); };
export const chance = (i, n = 1) => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); };

// tint: a `dye`, or one for every height: (0 at the foot – 1 at the top) → dye
export const piece = (g, part, low = 0.6, high = 1, tint = null) => {
  const geo = g.index ? g.toNonIndexed() : g, p = geo.attributes.position, col = new Float32Array(p.count * 3);
  geo.computeBoundingBox(); const { min, max } = geo.boundingBox, h = max.y - min.y || 1;
  for (let i = 0; i < p.count; i++) { const t = (p.getY(i) - min.y) / h, k = low + (high - low) * t, c = typeof tint === 'function' ? tint(t) : tint; if (c) for (let q = 0; q < 3; q++) col[i * 3 + q] = k * c[q]; else col.fill(k, i * 3, i * 3 + 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('part', new THREE.BufferAttribute(new Float32Array(p.count).fill(part), 1)); geo.deleteAttribute('uv'); return geo;
};
export const UP = new THREE.Vector3(0, 1, 0);
export const UPSIDE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
const sidesOf = (n) => (detail.close ? Math.ceil(n * 2) : detail.fine ? Math.ceil(n * 1.5) : Math.max(3, Math.round(n * 0.7)));
// a length of wood from one point to another · end: it stops there, and is closed · ribs: long folds in it, as a cactus has
export const limb = (a, b, r0, r1, { part = WOOD, sides = 6, low = 0.72, high = 1, end = false, ribs = 0, tint } = {}) => { if (end && detail.close && r1 > 0.02) return bough([a, a.map((v, i) => (v + b[i]) / 2), b], r0, r1, { part, sides: ribs ? ribs * 2 : sides, segs: 8, low, high, dome: Math.min(0.5, (r1 * 1.15) / Math.hypot(...b.map((v, i) => v - a[i]))), ridges: ribs }); const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, sidesOf(sides), 1, !end); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate(...a); return piece(g, part, low, high, tint); };
// a trunk, wider where it meets the ground
export const trunk = (h, r, sides = 8) => (detail.fine ? bough([[0, 0, 0], [0, h * 0.5, 0], [0, h, 0]], r * 0.92, r * 0.62, { sides, segs: 5, flare: 0.5 }) : limb([0, 0, 0], [0, h, 0], r, r * 0.62, { sides }));

// Leaves are lit from the same side whichever of their faces is seen, so none turn black from below. For a material's onBeforeCompile.
export const LEAFLIGHT = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0')); };
// The order to go through a plant's corners in so that every leaf shows the side the light falls on, for where another material than that is used
export function sunward(g) {
  const p = g.attributes.position, n = g.attributes.normal, ix = g.index, out = new Uint32Array(ix ? ix.count : p.count), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Vector3();
  for (let i = 0; i < out.length; i += 3) { const [x, y, z] = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)); a.fromBufferAttribute(p, x); b.fromBufferAttribute(p, y).sub(a); c.fromBufferAttribute(p, z).sub(a); const back = b.cross(c).dot(m.fromBufferAttribute(n, x)) < 0; out[i] = x; out[i + 1] = back ? z : y; out[i + 2] = back ? y : z; }
  return out;
}
export const leaflit = (m) => { m.onBeforeCompile = LEAFLIGHT; m.customProgramCacheKey = () => 'leaflight'; return m; };

// Loose leaves. put(i) → { p: where, n: which way it is lit from, f: which way it faces, s: how long }
function cards(count, put, part, low, high, tint, shade = 0) { // shade: how much lighter or darker than the next each can be
  const v = [], ns = [], n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3(), f = new THREE.Vector3(), q = [0, 1, 2, 3].map(() => new THREE.Vector3());
  for (let i = 0; i < count; i++) {
    const c = put(i), turn = chance(i, 9) * TAU; n.set(...c.n).normalize(); f.set(...(c.f || c.n)).normalize(); a.set(Math.cos(turn), 0.3, Math.sin(turn)); a.addScaledVector(f, -a.dot(f)).normalize(); b.crossVectors(f, a); o.set(...c.p);
    q[0].copy(o).addScaledVector(a, -c.s * 0.5); q[1].copy(o).addScaledVector(b, -c.s * 0.27).addScaledVector(f, c.s * 0.1); q[2].copy(o).addScaledVector(a, c.s * 0.5); q[3].copy(o).addScaledVector(b, c.s * 0.27).addScaledVector(f, c.s * 0.1);
    for (const k of [0, 1, 2, 0, 2, 3]) { v.push(q[k].x, q[k].y, q[k].z); ns.push(n.x, n.y, n.z); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3)); const out = piece(g, part, low, high, tint); out.userData = { core: 0, cards: 6 }; if (shade) { const c = out.attributes.color.array; for (let i = 0; i < count; i++) { const k = 1 + (chance(i, 13) - 0.45) * shade; for (let j = i * 18; j < i * 18 + 18; j++) c[j] *= k; } } return out;
}
// core, cards: how many corners the solid part of it has, which comes first, and then each single leaf (see leafFall)
const joined = (list, cards) => { const g = new THREE.BufferGeometry(); g.userData = { core: list[0].attributes.position.count, cards }; for (const k of ['position', 'normal', 'color', 'part']) { const size = list[0].attributes[k].itemSize, all = new Float32Array(list.reduce((n, x) => n + x.attributes[k].array.length, 0)); let at = 0; for (const x of list) { all.set(x.attributes[k].array, at); at += x.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(all, size)); } return g; };
const ballSpot = (i, seed) => { const u = chance(i, seed) * 2 - 1, a = chance(i, seed + 1) * TAU, k = Math.sqrt(1 - u * u); return [k * Math.cos(a), u, k * Math.sin(a)]; };

// a clump of leaves: uneven, softly lit, and near by with leaves standing out of it
export const clump = (r, x, y, z, sy = 1, { light = 1, part = LEAF, fine = 1, wide = 1, tint, leafy = part === LEAF && r > 0.06 } = {}) => {
  const near = detail.fine, close = detail.close, g = new THREE.IcosahedronGeometry(r, close && !leafy ? fine + 2 : near ? fine + 1 : fine), p = g.attributes.position, n = g.attributes.normal, f = 0.25 / r;
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), k = (close && leafy ? 0.91 : 1) + Math.sin((X * 31 + Y * 47 + Z * 23) * f) * 0.12 + (near ? Math.sin((X * 53 - Y * 29 + Z * 61) * f) * 0.05 : 0), nx = X / wide, ny = Y / sy, nz = Z / wide, l = Math.hypot(nx, ny, nz) || 1; p.setXYZ(i, X * k * wide, Y * k * sy, Z * k * wide); n.setXYZ(i, nx / l, ny / l, nz / l); }
  g.translate(x, y, z); const low = 0.52 * light, deep = close && leafy ? 0.74 : 1, body = piece(g, part, low * deep, light * deep, tint); /* (the leaves of the nearest stand out against the shade between them) */ if (!near || !leafy) return body; const seed = 3 + Math.round((x * 13 + y * 7 + z * 17) * 10);
  const many = close ? Math.round((r < 0.06 ? 60 : fine ? 300 : 170) * Math.min(1.6, Math.max(1, Math.sqrt(sy)))) : fine ? 54 : 34; // (close by: more leaves, and smaller, some of them standing well out)
  return joined([body, cards(many, (i) => { const [a, b, c] = ballSpot(i, seed), k = close ? 0.9 + chance(i, 8) * 0.2 : 1.03, o = close ? 1.5 : 0.9; return { p: [x + a * r * wide * k, y + b * r * sy * k, z + c * r * wide * k], n: [a * 0.9 + (chance(i, 4) - 0.5) * 0.9, b + 0.35, c * 0.9 + (chance(i, 5) - 0.5) * 0.9], ...(close && { f: [a + (chance(i, 10) - 0.5) * o, b + 0.3 + (chance(i, 12) - 0.5) * o, c + (chance(i, 11) - 0.5) * o] }), s: close ? Math.min(r * (0.27 + chance(i, 6) * 0.2), 0.066 + chance(i, 7) * 0.034) : r * (0.32 + chance(i, 6) * 0.22) }; }, part, low * 1.12, light * 1.12, tint, close ? 0.42 : 0)], 6);
};
// an airy layer of small leaves with nothing solid in it
export const spray = (r, x, y, z, sy = 0.3, { light = 1, part = LEAF, tint, many = 1, leaf = 1 } = {}) => { const near = detail.fine, close = detail.close, seed = 5 + Math.round((x * 19 + y * 11 + z * 7) * 10); return cards(Math.round((close ? 200 : near ? 120 : 26) * many), (i) => { const [a, b, c] = ballSpot(i, seed), k = Math.cbrt(0.12 + 0.88 * chance(i, 7)); return { p: [x + a * r * k, y + b * r * sy * k, z + c * r * k], n: [a * 0.7, 0.7 + b * 0.5, c * 0.7], f: [chance(i, 10) - 0.5, 0.15 + chance(i, 8) * 0.5, chance(i, 11) - 0.5], s: r * leaf * (close ? 0.19 + chance(i, 6) * 0.13 : near ? 0.24 + chance(i, 6) * 0.16 : 0.58) }; }, part, 0.7 * light, light * 1.05, tint, close ? 0.3 : 0); };
// Boughs all round a tier of a fir tree, in rows, each a folded spray of needles that hangs towards its tip.
function boughs(r, h, y, x, z, part, light, tint) {
  const v = [], ns = [], rows = Math.max(3, Math.min(6, Math.round(h / 0.075))), seed = Math.round((r * 31 + y * 17) * 10), add = (n, ...ps) => ps.forEach((p) => { v.push(...p); ns.push(...n); });
  for (let j = 0; j < rows; j++) {
    const t = 0.24 + (0.76 * j) / (rows - 1), many = Math.round(7 + 9 * t), long = r * (0.36 + 0.3 * t), out = r * t; // (t: how far down the tier)
    for (let i = 0; i < many; i++) {
      const q = i + j * 40, a = ((i + (j % 2) * 0.5 + (chance(q, seed) - 0.5) * 0.5) / many) * TAU, c = Math.cos(a), s = Math.sin(a), tip = out * (1.02 + chance(q, seed + 1) * 0.14), root = Math.max(0, tip - long), top = y + h * (1 - t), w = ((out * TAU) / many) * (0.62 + chance(q, seed + 2) * 0.16), fall = h * (0.1 + chance(q, seed + 3) * 0.05);
      const at = (d, side, up) => [x + c * d - s * side, top + up, z + s * d + c * side], mid = root + (tip - root) * 0.62, R = at(root, 0, h * 0.13 + fall * 0.2), M = at(mid, 0, h * 0.03), T = at(tip, 0, -fall), A = at(mid - long * 0.12, w, -fall * 0.75), B = at(mid - long * 0.12, -w, -fall * 0.75), k = (chance(q, seed + 4) - 0.5) * 0.5, lit = (e) => { const p = [c * 0.75 - s * e, 0.62 + k * 0.4, s * 0.75 + c * e], l = Math.hypot(...p); return p.map((o) => o / l); }, L = lit(0.42), N = lit(-0.42);
      add(L, R, M, A, M, T, A); add(N, R, B, M, M, B, T);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3)); return piece(g, part, 0.62 * light, 1.06 * light, tint);
}
// a tier of a fir tree; near by its rim is made of branches, and right by the eye all of it
export const cone = (r, h, y, { sides = 10, light = 1, part = LEAF, x = 0, z = 0, tint } = {}) => {
  if (!detail.fine || sides < 6) { const g = new THREE.ConeGeometry(r, h, sidesOf(sides)); g.translate(x, y + h / 2, z); return piece(g, part, 0.6 * light, light, tint); }
  if (detail.close && r > 0.05) { const g = new THREE.ConeGeometry(r * 0.72, h * 0.96, sides * 2, 1, true); g.translate(x, y + h * 0.5, z); return joined([piece(g, part, 0.34 * light, 0.8 * light, tint), boughs(r, h, y, x, z, part, light, tint)], 12); }
  const n = sides * 2, g = new THREE.ConeGeometry(r, h, n, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i), t = 0.5 - p.getY(i) / h, tip = Math.cos((Math.atan2(X, Z) * n) / 2), k = 1 + tip * 0.13 * t + Math.sin(t * 9) * 0.05; p.setXYZ(i, X * k, p.getY(i) - (tip > 0 ? h * 0.05 * t : 0), Z * k); }
  g.computeVertexNormals(); g.translate(x, y + h / 2, z); return piece(g, part, 0.6 * light, light, tint);
};
// a palm's leaf: narrow leaflets on both sides of a rib, hanging a little
function feather(a, long, wide, y, rise, fall, part, tint) {
  const v = [], ns = [], c = Math.cos(a), s = Math.sin(a), n = 22, at = (t) => [long * t, y + rise * Math.sin(t * 2.2) - fall * t * t], put = (r, side, h) => [c * r - s * side, h, s * r + c * side], add = (m, ...ps) => ps.forEach((p) => { v.push(...p); ns.push(c * m[0] - s * m[1], m[2], s * m[0] + c * m[1]); });
  for (let i = 0; i < 8; i++) { const [r0, h0] = at(i / 8), [r1, h1] = at((i + 1) / 8), w = 0.007 * (1.1 - i / 8); add([0, 0, 1], put(r0, -w, h0), put(r1, -w, h1), put(r1, w, h1), put(r0, -w, h0), put(r1, w, h1), put(r0, w, h0)); }
  for (let i = 0; i < n; i++) for (const e of [-1, 1]) {
    const t = 0.1 + (0.9 * i) / (n - 1), [r, h] = at(t), [r2, h2] = at(Math.min(1, t + 0.05)), l = wide * 2.1 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.8)) + 0.012, on = l * (0.5 + t * 0.5), drop = l * (0.3 + chance(i, 3 + e) * 0.22), m = [0.25, e * 0.35, 0.9];
    const A = put(r, 0, h), B = put(r2, 0, h2 + 0.001), M = put(r + on * 0.55, e * l * 0.55, h - drop * 0.25), T = put(r + on, e * l, h - drop); if (e > 0) add(m, A, M, B, B, M, T); else add(m, A, B, M, B, T, M);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3)); return piece(g, part, 0.72, 1.04, tint);
}
export const round = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i)).flat();
// a leaf that arches out from the middle · split: right by the eye it is seen to be made of many narrow ones, like a palm's
export const frond = (a, long, wide, y, rise, fall, part = LEAF, steps = 5, tint = null, split = false) => { if (split && detail.close) return feather(a, long, wide, y, rise, fall, part, tint); const N = detail.close ? Math.ceil(steps * 2.4) : detail.fine ? Math.ceil(steps * 1.6) : Math.max(2, steps - 1), v = [], c = Math.cos(a), s = Math.sin(a), at = (t) => [long * t, y + rise * Math.sin(t * 2.2) - fall * t * t], half = (t) => wide * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) + 0.002; const spot = (t, side) => { const [r, h] = at(t), w = half(t) * side; return [c * r - s * w, h - Math.abs(side) * wide * 0.35, s * r + c * w]; }; for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N; for (const e of [-1, 1]) { const q = [spot(t0, 0), spot(t1, 0), spot(t1, e), spot(t0, e)]; v.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return piece(g, part, 0.7, 1, tint); };
export const firs = (list) => list.map(([r, h, y, light]) => cone(r, h, y, { light }));

// A trunk or branch that bends through several points, with colours of its own running over it.
//   paint(t, a, i): the dye at t (0 foot – 1 top) and angle a, on the i-th ring · bands: each ring one colour, with an edge · wavy: how much the rings sway
//   flare: how much wider at the foot · dome: rounded off at the top · ridges, twist: long folds, and how often they go round
export function bough(pts, r0, r1, { sides = 7, segs = 10, part = WOOD, low = 0.78, high = 1, paint = null, bands = false, wavy = 0, flare = 0, ridges = 0, twist = 0, dome = false } = {}) {
  const near = detail.fine, close = detail.close, cap = dome === true ? 0.2 : dome, S = detail.close ? Math.ceil(sides * 2.2) : near ? Math.ceil(sides * 1.5) : Math.max(4, Math.round(sides * 0.75)), N = near || bands ? segs : Math.max(2, Math.round(segs * 0.5)), line = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), dir = new THREE.Vector3(...pts.at(-1)).sub(new THREE.Vector3(...pts[0])).normalize(), ref = Math.abs(dir.x) < 0.8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
  const c = new THREE.Vector3(), T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), rings = [];
  for (let i = 0; i <= N; i++) { const ring = []; for (let j = 0; j <= S; j++) {
    const a = ((j % S) / S) * TAU, t = close && cap && !paint ? (i < 3 ? (i / 2) * (1 - cap) : 1 - cap + cap * Math.sin(((i - 2) / (N - 2)) * Math.PI * 0.5)) : Math.max(0, Math.min(1, (i + (i && i < N ? wavy * Math.sin(a * 2 + i * 0.8) + wavy * 0.6 * Math.sin(a - i * 0.5) : 0)) / N)); line.getPoint(t, c); line.getTangent(t, T); A.copy(ref).addScaledVector(T, -ref.dot(T)).normalize(); B.crossVectors(A, T);
    const r = (r0 + (r1 - r0) * t) * (1 + flare * Math.exp(-t * 9)) * (cap && t > 1 - cap ? Math.sqrt(Math.max(close ? 0 : 0.02, 1 - ((t - 1 + cap) / cap) ** 2)) : 1) * (ridges ? 1 + 0.09 * Math.cos(ridges * a + twist * t * TAU) : 1), x = Math.cos(a), z = Math.sin(a), nx = A.x * x + B.x * z, ny = A.y * x + B.y * z, nz = A.z * x + B.z * z, n = [nx, ny, nz];
    if (close && (ridges || cap)) { const w = ridges ? 0.09 * ridges * Math.sin(ridges * a + twist * t * TAU) : 0, e = cap && t > 1 - cap ? (t - 1 + cap) / cap : 0, q = Math.sqrt(1 - e * e), v = [nx * q + (B.x * x - A.x * z) * w * q + T.x * e, ny * q + (B.y * x - A.y * z) * w * q + T.y * e, nz * q + (B.z * x - A.z * z) * w * q + T.z * e], l = Math.hypot(...v) || 1; n.splice(0, 3, v[0] / l, v[1] / l, v[2] / l); } // (light falls into its folds, and over its end)
    ring.push({ p: [c.x + nx * r, c.y + ny * r, c.z + nz * r], n, t, a: (j / S) * TAU });
  } rings.push(ring); }
  const v = [], ns = [], col = [], lit = (t, q) => { const k = low + (high - low) * t; return q ? q.map((w) => w * k) : [k, k, k]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const q = [rings[i][j], rings[i + 1][j], rings[i + 1][j + 1], rings[i][j + 1]], one = bands && paint?.((i + 0.5) / N, 0, i); for (const k of [0, 1, 2, 0, 2, 3]) { v.push(...q[k].p); ns.push(...q[k].n); col.push(...lit(q[k].t, one || paint?.(q[k].t, q[k].a, i))); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(ns, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(v.length / 3).fill(part), 1)); return g;
}
