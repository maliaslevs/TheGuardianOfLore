import * as THREE from 'three';
import { seeded } from '../builder';
import { branch } from './realmParts';
import { M4, PI, Q, TAU, V, ball, cyl, lathe, ring, rod, shape, slab, spin, tube, within } from './shopParts';

// What the furniture (deepPieces.js) and the small things (deepGoods.js) of mermaids and of Atlantis are both built from:
// shells, corals, kelp, the creatures of the reef, fluted columns and merfolk.
//   b: a Builder · mat: the name of what a part is made of · m: where · k: how big, in metres
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t);
export const turn = (x, y, z, rx = 0, ry = 0, rz = 0, k = 1) => M4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(k) ? V(...k) : V(k, k, k));

// a surface through f(u, v) → [x, y, z], where u and v go from 0 to 1 · its front is where u goes right and v goes up
export function sheet(b, mat, f, nu, nv, { flip = false, m = {} } = {}) {
  const pos = [], uv = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = j * (nu + 1) + i, q = p + nu + 1; if (flip) idx.push(p, q + 1, p + 1, p, q, q + 1); else idx.push(p, p + 1, q + 1, p, q + 1, q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); b.add(mat, g, m);
}
const along = (list, t) => { const x = clamp(t, 0, 1) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x)), e = x - i, a = list[i], b = list[i + 1], p = list[i - 1] ?? a, q = list[i + 2] ?? b, k = (0.5 * (2 * a + (b - p) * e + (2 * p - 5 * a + 4 * b - q) * e * e + (3 * a - p - 3 * b + q) * e ** 3)); return clamp(k, Math.min(a, b) * 0.96, Math.max(a, b) * 1.04); };
// a body that goes through points and is as thick as it says at each of them
//   squash: [[x, y, z], k] thinner in that direction · scaly: rows of scales on it · ends: [first, last] how much of it is a rounded end, 0 for one cut straight
export function worm(b, mat, pts, rs, { n = pts.length * 6, sides = 12, squash = null, scaly = 0, ends = [0, 0], m = {} } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), F = c.computeFrenetFrames(n, false), P = Array.from({ length: n + 1 }, (_, i) => c.getPointAt(i / n)), A = squash && V(...squash[0]).normalize(), o = V(0, 0, 0), cap = (t) => { const e = ends[0] && t < ends[0] ? 1 - t / ends[0] : ends[1] && t > 1 - ends[1] ? 1 - (1 - t) / ends[1] : 0; return Math.sqrt(Math.max(0.0004, 1 - e * e)); };
  sheet(b, mat, (u, v) => { const end = v === 0 || v === 1, i = Math.round(v * (n + 2)) - 1, k = clamp(i, 0, n), t = k / n, a = u * TAU, r = end ? 0 : along(rs, t) * cap(t) * (scaly ? 1 + 0.05 * Math.abs(Math.sin(u * PI * Math.round(sides / 4) + (Math.floor(t * scaly) % 2) * Q)) * (1 - ((t * scaly) % 1)) : 1); o.copy(F.normals[k]).multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[k], Math.sin(a)); if (A) o.addScaledVector(A, -o.dot(A) * (1 - squash[1])); return [P[k].x + o.x * r, P[k].y + o.y * r, P[k].z + o.z * r]; }, sides, n + 2, { m });
}

// ── shells ──
// half a scallop: its hinge at the origin, its fan k high, its hollow towards +z
//   cup: how deep · wavy: its lip goes in and out, as a giant clam's does · inn: what it is lined with
export function scallop(b, m, k, { mat = 'main', inn = 'nacre', cup = 0.26, ribs = 9, spread = 1.2, t = 0.022, wavy = 0, ears = true, fine = 1 } = {}) {
  within(b, m, () => {
    const P = (u, v) => { const s = 2 * u - 1, A = s * spread, w = Math.cos(s * ribs * PI), R = k * v * Math.cos(A * 0.8) ** 0.6 * (1 + (0.03 + wavy) * w * v * v), x = Math.sin(A) * R, y = Math.cos(A) * R, d = Math.hypot(x, y - k * 0.5) / (k * 0.55); return [x, y, k * (cup * Math.min(1.35, d * d) + 0.022 * w * v * (1 - 0.2 * v) + wavy * 0.7 * w * v ** 3)]; };
    const nu = Math.round(ribs * 8 * fine), nv = Math.round(11 * fine), e = t * k; sheet(b, inn, P, nu, nv); sheet(b, mat, (u, v) => { const [x, y, z] = P(u, v); return [x, y, z - e]; }, nu, nv, { flip: true });
    sheet(b, mat, (s, v) => { const [x, y, z] = s < 0.2 ? P(0, s / 0.2) : s > 0.8 ? P(1, (1 - s) / 0.2) : P((s - 0.2) / 0.6, 1); return [x, y, z - e * (1 - v)]; }, Math.round((nu / 0.6) * 1), 1, { flip: true });
    if (ears) b.add(mat, slab(shape([[-0.3, -0.03], [0.3, -0.03], [0.27, 0.05], [0.13, 0.13], [-0.13, 0.13], [-0.27, 0.05]].map(([x, y]) => [x * k, y * k])), k * 0.035, k * 0.008), { p: [0, 0, k * (cup * 0.83 - 0.05)] });
  });
}
// where on the lip of such a shell, s from -1 (left) to 1 (right) · for pearls to sit on
export const lipOf = (k, s, { cup = 0.26, spread = 1.2 } = {}) => { const A = s * spread, R = k * Math.cos(A * 0.8) ** 0.6, x = Math.sin(A) * R, y = Math.cos(A) * R, d = Math.hypot(x, y - k * 0.5) / (k * 0.55); return [x, y, k * cup * Math.min(1.35, d * d)]; };
export const pearl = (b, x, y, z, r, mat = 'pearl') => b.add(mat, ball(r, r > 0.03 ? 26 : 12, r > 0.03 ? 18 : 9), { p: [x, y, z] });
// a string of pearls through points
export const pearls = (b, pts, r, { mat = 'pearl', closed = false, step = r * 2.05 } = {}) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), closed), n = Math.max(2, Math.round(c.getLength() / step)); for (let i = 0; i < n + (closed ? 0 : 1); i++) { const p = c.getPointAt(i / n); b.add(mat, ball(r, 9, 7), { p: [p.x, p.y, p.z] }); } };

// ── corals and weeds ──
// a branching coral that grows up from m · h: about how high
export function coral(b, mat, m, h, seed = 1, { r = h * 0.05, depth = 3, lean = 0.55, tip = '' } = {}) {
  const q = seeded(seed); within(b, m, () => {
    b.add(mat, lathe([[r * 2.3, 0], [r * 1.7, r * 0.5], [r * 1.05, r * 1.5]], 12), {});
    const grow = (p, d, len, w, left) => {
      const side = V(q() - 0.5, 0, q() - 0.5).multiplyScalar(len * 0.3), e = p.clone().addScaledVector(d, len), mid = p.clone().lerp(e, 0.5).add(side); branch(b, mat, [p.toArray(), mid.toArray(), e.toArray()], w, w * 0.74, 5, 7); b.add(tip && !left ? tip : mat, ball(w * (left ? 0.75 : 0.9), 8, 6), { p: e.toArray() });
      if (!left) return; const n = q() < 0.4 ? 3 : 2, a0 = q() * TAU; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU + (q() - 0.5) * 0.7, l = lean * (0.7 + q() * 0.6); grow(e, d.clone().add(V(Math.cos(a) * l, 0.16, Math.sin(a) * l)).normalize(), len * (0.66 + q() * 0.2), w * 0.74, left - 1); }
    };
    const n = 2 + Math.round(q() * 1.4), a0 = q() * TAU; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU; grow(V(0, r * 0.8, 0), V(Math.cos(a) * lean * 0.75, 1, Math.sin(a) * lean * 0.75).normalize(), h * 0.36, r, depth - 1); }
  });
}
// a sea fan: a net of twigs in one plane, facing ±z
export function seaFan(b, mat, m, h, seed = 1, { depth = 5, wide = 0.42 } = {}) {
  const q = seeded(seed), ends = []; within(b, m, () => {
    const grow = (x, y, a, len, w, left) => { const X = x + Math.sin(a) * len, Y = y + Math.cos(a) * len, z = (q() - 0.5) * h * 0.012; rod(b, mat, [x, y, 0], [X, Y, z], w, w * 0.72, 6); b.add(mat, ball(w * 0.76, 6, 5), { p: [X, Y, z] }); ends.push([X, Y, z, left]); if (!left) return; const s = wide * (0.8 + q() * 0.4); grow(X, Y, a - s, len * (0.72 + q() * 0.1), w * 0.72, left - 1); grow(X, Y, a + s, len * (0.72 + q() * 0.1), w * 0.72, left - 1); if (left > 2) grow(X, Y, a * 0.6, len * 0.8, w * 0.68, left - 2); };
    b.add(mat, lathe([[h * 0.07, 0], [h * 0.045, h * 0.015], [h * 0.022, h * 0.05]], 12), {}); grow(0, 0, 0, h * 0.26, h * 0.02, depth);
    for (let i = 0; i < ends.length; i++) { let near = 0; for (let j = i + 1; j < ends.length && near < 2; j++) { const d = Math.hypot(ends[i][0] - ends[j][0], ends[i][1] - ends[j][1]); if (d < h * 0.1 && d > h * 0.02) { near++; rod(b, mat, ends[i].slice(0, 3), ends[j].slice(0, 3), h * 0.0036, h * 0.0036, 4); } } }
  });
}
// a clump of tube sponges
export function tubes(b, mat, m, h, seed = 1, n = 7) { const q = seeded(seed); within(b, m, () => { for (let i = 0; i < n; i++) { const a = i * 2.4 + q(), d = i ? h * (0.1 + 0.07 * Math.sqrt(i)) : 0, H = h * (i ? 0.45 + q() * 0.45 : 1), r = h * (0.075 + q() * 0.03); b.add(mat, lathe([[r * 0.62, 0], [r * 0.85, H * 0.4], [r, H * 0.86], [r * 1.08, H], [r * 0.9, H * 1.01], [r * 0.72, H * 0.9], [r * 0.6, H * 0.6], [0.0005, H * 0.55]], 16), turn(Math.cos(a) * d, 0, Math.sin(a) * d, Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22)); } }); }
// a brain coral: a round stone with a maze on it
export function brain(b, mat, m, r, seed = 1) { const g = ball(r, 60, 30, 0, TAU, 0, Q * 1.12), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, f = Math.sin(x * 9 + Math.sin(z * 7 + seed) * 1.7) * Math.cos(z * 8 + Math.sin(x * 6 + y * 5) * 1.8 + y * 4), k = 1 - 0.07 * (1 - Math.min(1, Math.abs(f) * 2.6)); p.setXYZ(i, x * r * k, y * r * k * 0.78, z * r * k); } g.computeVertexNormals(); b.add(mat, g, m); }
// table coral: thin plates one over the other
export function plates(b, mat, m, r, h, seed = 1) { const q = seeded(seed); within(b, m, () => { [[1, 0.45], [0.8, 0.72], [0.52, 1]].forEach(([k, y], j) => { const s = q() * 6, x = (q() - 0.5) * r * 0.3, z = (q() - 0.5) * r * 0.3; rod(b, mat, [x * 0.3, 0, z * 0.3], [x, y * h, z], r * 0.14, r * 0.1, 10); for (const e of [0, 1]) sheet(b, mat, (u, v) => { const a = u * TAU, R = r * k * v * (1 + 0.06 * Math.sin(a * 5 + s) + 0.03 * Math.sin(a * 11)), w = 0.05 * r * Math.sin(a * 4 + s) * v; return [x + Math.cos(a) * R, y * h + r * 0.16 * v * v + w - e * r * 0.035 * (1.2 - v), z - Math.sin(a) * R]; }, 44, 5, { flip: !!e }); if (j < 2) for (let i = 0; i < 18; i++) { const a = q() * TAU, d = Math.sqrt(q()) * r * k * 0.85; b.add(mat, ball(r * 0.03, 6, 5), { p: [x + Math.cos(a) * d, y * h + r * 0.16 * (d / (r * k)) ** 2 + r * 0.01, z + Math.sin(a) * d] }); } }); }); }
export function anemone(b, mat, m, r, seed = 1, { tip = 'nacre', n = 38 } = {}) { const q = seeded(seed); within(b, m, () => { b.add(mat, lathe([[r * 0.62, 0], [r * 0.5, r * 0.2], [r * 0.56, r * 0.46], [r * 0.62, r * 0.52], [0.0005, r * 0.5]], 22), {}); for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt((i + 0.5) / n), h = r * (0.75 + q() * 0.4) * (1.15 - d * 0.4), o = d * r * 0.52, e = o + d * r * (0.45 + q() * 0.3), w = (q() - 0.5) * r * 0.3, c = Math.cos(a), s = Math.sin(a); b.add(mat, tube([[c * o, r * 0.44, s * o], [c * lerp(o, e, 0.4) + w * 0.3, r * 0.44 + h * 0.5, s * lerp(o, e, 0.4)], [c * e + w, r * 0.44 + h * (1 - d * 0.35), s * e + w]], r * 0.042, 7, 6), {}); b.add(tip, ball(r * 0.06, 8, 6), { p: [c * e + w, r * 0.44 + h * (1 - d * 0.35), s * e + w] }); } }); }
// one long leaf of weed that grows up from m and bends towards +z
export const frond = (b, mat, m, long, wide, bend = 0.6, { ripple = 0.12, seed = 0, nv = 14 } = {}) => sheet(b, mat, (u, v) => { const x = (u - 0.5) * wide * Math.sin(PI * (v * 0.93 + 0.055)) ** 0.6, e = Math.abs(u - 0.5) * 2; return [x, (Math.sin(bend * v) / bend) * long, ((1 - Math.cos(bend * v)) / bend) * long + ripple * wide * Math.sin(v * 12 + seed + u * 2) * e]; }, 4, nv, { m });
// giant kelp: a stem with leaves and little floats all the way up
export function kelp(b, m, h, seed = 1, { mat = 'main', stem = mat, float = 'kelpgold', lean = 0.1, leaf = 0.3, step = 0.13, down = false } = {}) {
  const q = seeded(seed), s = down ? -1 : 1, wob = (y) => [Math.sin(y * 2.2 + seed) * lean * (y / h) * h * 0.5, y * s, Math.cos(y * 1.7 + seed * 2) * lean * (y / h) * h * 0.5]; within(b, m, () => {
    b.add(stem, tube(Array.from({ length: 8 }, (_, i) => wob((i / 7) * h)), 0.009, 26, 7), {}); const n = Math.round(h / step);
    for (let i = 1; i <= n; i++) { const y = (i / n) * h * 0.98, [x, Y, z] = wob(y), a = i * 2.5 + q(), l = leaf * (0.75 + q() * 0.5) * (1 - 0.35 * (i / n) ** 3), up = down ? -0.35 : 0.35; frond(b, mat, turn(x, Y, z).multiply(M4().makeRotationY(a)).multiply(M4().makeRotationX(Q - up - q() * 0.5)), l, l * 0.19, down ? -0.7 : 0.9, { seed: i, nv: 12 }); b.add(float, ball(0.017, 10, 8), { p: [x + Math.sin(a) * 0.022, Y, z + Math.cos(a) * 0.022], s: [1, 1.35, 1] }); }
    frond(b, mat, turn(...wob(h), down ? PI : 0, seed), leaf * 0.9, leaf * 0.22, 0.5, { seed });
  });
}
export const seagrass = (b, mat, m, h, seed = 1, n = 12, r = 0.09) => { const q = seeded(seed); within(b, m, () => { for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt(i / n) * r; frond(b, mat, turn(Math.cos(a) * d, 0, Math.sin(a) * d, 0, q() * TAU), h * (0.6 + q() * 0.5), h * 0.06, 0.35 + q() * 0.6, { ripple: 0.4, seed: i, nv: 9 }); } }); };
// sand heaped under things, with pebbles in it
export const sandbed = (b, w, d, h = 0.05, seed = 1, mat = 'beachsand') => { const q = seeded(seed); sheet(b, mat, (u, v) => { const a = u * TAU, k = 1 + 0.07 * Math.sin(a * 3 + seed) + 0.04 * Math.sin(a * 7 + seed * 2); return [Math.cos(a) * (w / 2) * v * k, h * (1 - v ** 2.6) + 0.004 * Math.sin(v * 24) * (1 - v), -Math.sin(a) * (d / 2) * v * k]; }, 48, 10, { flip: true }); for (let i = 0; i < 14; i++) { const a = q() * TAU, r = 0.75 + q() * 0.2; b.add(i % 3 ? 'pebble' : 'nacre', ball(0.014 + q() * 0.02, 9, 6), { p: [Math.cos(a) * (w / 2) * r, h * 0.3, Math.sin(a) * (d / 2) * r], s: [1.2, 0.55, 1] }); } };

// ── the creatures ──
// a jellyfish: the middle of its bell at m · r: of the bell · long: its tails, in bells · part: goes before the names of its parts ('turn:' and so on)
export function jelly(b, m, r, { bell = 'main', heart = 'light', veil = 'main', tails = 11, long = 4, seed = 1 } = {}) {
  const q = seeded(seed); within(b, m, () => {
    const dome = (k, y0) => (u, v) => { const a = u * TAU, th = (1 - v) * 1.8, R = r * k * Math.sin(th) * (1 + 0.035 * Math.cos(a * 9) * (1 - v) ** 3); return [Math.cos(a) * R, y0 + r * k * 0.86 * Math.cos(th) - r * 0.05 * Math.cos(a * 9) * (1 - v) ** 6, -Math.sin(a) * R]; }; sheet(b, bell, dome(1, 0), 54, 14);
    b.add(heart, ball(r * 0.36, 22, 14), { p: [0, r * 0.26, 0], s: [1, 0.6, 1] }); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; b.add(veil, new THREE.TorusGeometry(r * 0.17, r * 0.03, 7, 24), turn(Math.cos(a) * r * 0.37, r * 0.6, Math.sin(a) * r * 0.37, Q + Math.sin(a) * 0.5, -Math.cos(a) * 0.5, 0)); }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.8, l = r * long * (0.45 + q() * 0.18), s = q() * 6; for (const e of [0, 1]) sheet(b, veil, (u, v) => { const y = -v * l, w = r * 0.24 * (1 - v * 0.7) * (0.6 + 0.4 * Math.sin(v * 21 + s)), d = r * 0.16 + (u - 0.5) * w, t = a + Math.sin(v * 5 + s) * 0.5 + (e ? 0.8 : 0) * u; return [Math.cos(t) * d + Math.sin(v * 4 + s) * r * 0.16 * v, y + r * 0.14, Math.sin(t) * d + Math.cos(v * 3.4 + s) * r * 0.16 * v]; }, 3, 22); }
    for (let i = 0; i < tails; i++) { const a = (i / tails) * TAU, l = r * long * (0.7 + q() * 0.35), s = q() * 6, pts = Array.from({ length: 8 }, (_, j) => { const v = j / 7, R = r * (0.95 - v * 0.2) + Math.sin(v * 7 + s) * r * 0.12 * v; return [Math.cos(a + v * 0.3) * R, -r * 0.18 - v * l, Math.sin(a + v * 0.3) * R]; }); b.add(veil, tube(pts, r * 0.013, 22, 5), {}); }
  });
}
// a seahorse, its tail curled at y = 0, looking to +x · h: how high
export function seahorse(b, m, h, { mat = 'main', fin = mat, eye = 'slick', bridle = '' } = {}) {
  within(b, m.clone().multiply(M4().makeScale(h, h, h)), () => {
    const curl = Array.from({ length: 12 }, (_, i) => { const t = i / 11, a = PI + (1 - t) * 6.9, r = 0.018 + t * 0.098; return [0.09 + Math.cos(a) * r, 0.125 + Math.sin(a) * r, 0]; }), up = [[-0.055, 0.25, 0], [-0.07, 0.36, 0], [-0.04, 0.47, 0], [-0.005, 0.58, 0], [-0.03, 0.69, 0], [-0.045, 0.78, 0], [-0.01, 0.865, 0], [0.05, 0.86, 0]];
    worm(b, mat, [...curl, ...up], [0.006, 0.011, 0.015, 0.019, 0.022, 0.025, 0.028, 0.031, 0.034, 0.037, 0.04, 0.043, 0.053, 0.072, 0.088, 0.085, 0.06, 0.05, 0.058, 0.05], { n: 120, sides: 16, squash: [[0, 0, 1], 0.78] });
    const c = new THREE.CatmullRomCurve3([...curl, ...up].map((p) => V(...p))), rs = [0.006, 0.011, 0.015, 0.019, 0.022, 0.025, 0.028, 0.031, 0.034, 0.037, 0.04, 0.043, 0.053, 0.072, 0.088, 0.085, 0.06, 0.05, 0.058, 0.05]; for (let i = 3; i < 34; i++) { const t = i / 38, p = c.getPointAt(t), d = c.getTangentAt(t), r = along(rs, t); b.add(mat, ring(r * 1.0, r * 0.075, 22, TAU, 6), M4().makeBasis(V(0, 0, 1), d.clone().cross(V(0, 0, 1)).normalize(), d).setPosition(p).multiply(M4().makeScale(0.79, 1.01, 1))); }
    worm(b, mat, [[0.05, 0.862, 0], [0.11, 0.835, 0], [0.18, 0.8, 0], [0.215, 0.785, 0]], [0.047, 0.03, 0.021, 0.026], { n: 16, sides: 12 }); b.add(mat, ball(0.058, 20, 14), { p: [0.025, 0.862, 0], s: [1.05, 0.95, 0.82] });
    for (const s of [-1, 1]) { b.add(eye, ball(0.0145, 14, 10), { p: [0.052, 0.876, s * 0.038] }); b.add(mat, ring(0.017, 0.005, 16, TAU, 6), { p: [0.052, 0.876, s * 0.038] }); b.add(fin, slab(shape([[0, -0.03], [-0.075, -0.045, -0.04, -0.06], [-0.085, 0.02, -0.1, -0.01], [0, 0.035, -0.04, 0.05]]), 0.005, 0.001), turn(-0.02, 0.8, s * 0.045, 0, s * 0.5, 0)); }
    for (const [x, y, a, l] of [[-0.02, 0.905, 0.5, 0.075], [0.012, 0.918, 0.1, 0.09], [0.044, 0.912, -0.35, 0.07], [-0.045, 0.875, 1, 0.055], [-0.075, 0.8, 1.35, 0.045], [-0.085, 0.72, 1.6, 0.04]]) b.add(mat, new THREE.ConeGeometry(0.016, l, 9), { p: [x - Math.sin(a) * l * 0.4, y + Math.cos(a) * l * 0.4, 0], r: [0, 0, a] });
    for (const z of [-0.004, 0.004]) sheet(b, fin, (u, v) => { const a = 1.9 + v * 1.9, R = 0.075 + u * (0.095 + 0.016 * Math.sin(v * 30)); return [0.03 + Math.cos(a) * R * 1.25, 0.53 + Math.sin(a) * R * 1.05, z + 0.006 * Math.sin(v * 30) * u]; }, 4, 30, { flip: z < 0 });
    if (bridle) { b.add(bridle, ring(0.034, 0.005, 24, TAU, 7), turn(0.105, 0.838, 0, 0, Q, 0.45)); for (const s of [-1, 1]) b.add(bridle, tube([[0.1, 0.84, s * 0.034], [0.03, 0.84, s * 0.056], [-0.05, 0.76, s * 0.05], [-0.075, 0.66, s * 0.05]], 0.0045, 22, 6), {}); }
  });
}
// an octopus sitting on the floor · k: how far its arms reach from its middle
export function octopus(b, m, k, { mat = 'main', under = 'nacre', eye = 'slick', gold = 'kelpgold', seed = 1, up = [1, 4] } = {}) {
  const q = seeded(seed); within(b, m.clone().multiply(M4().makeScale(k, k, k)), () => {
    worm(b, mat, [[0, 0.14, 0.06], [0, 0.26, 0.04], [0, 0.42, -0.03], [0, 0.6, -0.11], [0, 0.78, -0.2]], [0.2, 0.165, 0.205, 0.235, 0.225, 0.16], { n: 44, sides: 32, ends: [0, 0.34] }); for (const s of [-1, 1]) { b.add(mat, ball(0.075, 18, 12), { p: [s * 0.125, 0.36, 0.11] }); b.add(gold, ball(0.052, 18, 12), { p: [s * 0.148, 0.372, 0.145] }); b.add(eye, ball(0.03, 14, 10), { p: [s * 0.166, 0.375, 0.18], s: [1.4, 0.55, 0.8] }); }
    for (let i = 0; i < 8; i++) { const a0 = (i / 8) * TAU + 0.39 + (q() - 0.5) * 0.2, w = (q() < 0.5 ? -1 : 1) * (0.6 + q() * 0.8), lift = up.includes(i), end = 0.85 + q() * 0.15, pts = [], N = 13; for (let j = 0; j <= N; j++) { const t = j / N; if (t < 0.68) { const R = lerp(0.12, end * 0.86, t / 0.68), a = a0 + w * 0.5 * Math.sin((t / 0.68) * 2.6), y = lift ? 0.12 + 0.1 * Math.sin(t * 7) + (t > 0.3 ? (t - 0.3) * 1.0 : 0) : 0.05 + 0.13 * (1 - t / 0.68) ** 2 + 0.022 * Math.sin(t * 13 + i); pts.push([Math.sin(a) * R, y, Math.cos(a) * R]); } else { const e = (t - 0.68) / 0.32, l = pts[Math.floor(0.68 * N)] || pts[pts.length - 1], r = 0.09 * (1 - e * 0.72), A = e * 6.4, base = pts.base || (pts.base = [...l]), dx = Math.sin(a0), dz = Math.cos(a0); pts.push(lift ? [base[0] + dx * (Math.sin(A) * r + e * 0.05), base[1] + 0.09 - Math.cos(A) * r, base[2] + dz * (Math.sin(A) * r + e * 0.05)] : [base[0] + dx * Math.sin(A) * r * 1.2 + dz * w * (1 - Math.cos(A)) * r, 0.04, base[2] + dz * Math.sin(A) * r * 1.2 - dx * w * (1 - Math.cos(A)) * r]); } }
      worm(b, mat, pts, [0.085, 0.078, 0.07, 0.06, 0.05, 0.04, 0.032, 0.026, 0.02, 0.01], { n: 64, sides: 12 }); if (lift) { const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))); for (let j = 6; j < 22; j++) { const t = j / 24, p = c.getPointAt(t), r = lerp(0.075, 0.018, t); b.add(under, ball(r * 0.34, 8, 6), { p: [p.x + Math.sin(a0) * r * 0.8, p.y - r * 0.2, p.z + Math.cos(a0) * r * 0.8] }); } } }
  });
}
// a sea turtle looking to +z · k: how long its shell is
export function turtle(b, m, k, { shell = 'main', skin = 'turtleskin', rim = 'kelpgold', swim = false } = {}) {
  within(b, m.clone().multiply(M4().makeScale(k, k, k)), () => {
    const top = (x, z) => 0.235 * Math.sqrt(Math.max(0, 1 - (x / 0.42) ** 2 - (z / 0.52) ** 2)) ** 1.1; sheet(b, shell, (u, v) => { const a = u * TAU, x = Math.cos(a) * 0.415 * v, z = -Math.sin(a) * 0.515 * v; return [x, 0.08 + top(x, z), z]; }, 48, 14, { flip: true });
    b.add(rim, ball(1, 40, 14), { p: [0, 0.07, 0], s: [0.445, 0.045, 0.54] });
    const plate = (x, z, r, sx = 1) => { const e = 0.01, y = top(x, z), n = V(-(top(x + e, z) - top(x - e, z)) / (2 * e), 1, -(top(x, z + e) - top(x, z - e)) / (2 * e)).normalize(); b.add(shell, cyl(r * 0.8, r, 0.02, 6), M4().compose(V(x, 0.082 + y, z), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n), V(sx, 1, 1))); b.add(rim, cyl(r * 1.1, r * 1.16, 0.012, 6), M4().compose(V(x, 0.079 + y, z), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n), V(sx, 1, 1))); };
    for (let i = 0; i < 5; i++) plate(0, 0.34 - i * 0.165, 0.09, 1.1); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) plate(s * 0.215, 0.25 - i * 0.165, 0.085 - (i === 0 || i === 3 ? 0.012 : 0), 0.9);
    worm(b, skin, [[0, 0.09, 0.4], [0, 0.125, 0.52], [0, 0.155, 0.63], [0, 0.155, 0.72], [0, 0.135, 0.8]], [0.08, 0.068, 0.086, 0.082, 0.05], { n: 30, sides: 20, ends: [0, 0.22] }); for (const s of [-1, 1]) b.add('slick', ball(0.016, 12, 9), { p: [s * 0.066, 0.18, 0.7] });
    for (const x of [-1, 1]) { const up = swim ? 0.16 : 0; worm(b, skin, [[x * 0.26, 0.07, 0.26], [x * 0.42, 0.075 + up * 0.35, 0.35], [x * 0.58, 0.06 + up * 0.8, 0.33], [x * 0.71, 0.04 + up * 1.2, 0.2], [x * 0.79, 0.024 + up * 1.3, 0.02], [x * 0.81, 0.018 + up * 1.2, -0.12]], [0.075, 0.085, 0.1, 0.1, 0.075, 0.025], { n: 40, sides: 16, squash: [[0, 1, 0], 0.24], ends: [0, 0.12] }); worm(b, skin, [[x * 0.2, 0.06, -0.34], [x * 0.32, 0.045, -0.47], [x * 0.39, 0.03 - up * 0.2, -0.58], [x * 0.4, 0.022 - up * 0.4, -0.7]], [0.055, 0.07, 0.085, 0.04], { n: 26, sides: 14, squash: [[0, 1, 0], 0.26], ends: [0, 0.2] }); }
    b.add(skin, new THREE.ConeGeometry(0.03, 0.12, 10), { p: [0, 0.06, -0.57], r: [-Q, 0, 0] });
  });
}
// a manta ray flying to +z · k: from wing tip to wing tip
export function ray(b, m, k, { top = 'main', under = 'nacre' } = {}) {
  within(b, m.clone().multiply(M4().makeScale(k, k, k)), () => {
    const P = (u, v, e) => { const s = 2 * u - 1, A = Math.abs(s), c0 = 0.24 - 0.3 * A ** 1.5, c1 = -0.26 + 0.16 * A ** 0.7 - 0.1 * A ** 3, z = lerp(c1, Math.max(c1, c0), v), t = 0.065 * (1 - A) ** 1.6 * Math.sin(PI * clamp(v, 0, 1)) ** 0.6; return [s * 0.5, 0.17 * A ** 2.2 + e * t + 0.012 * Math.sin(v * 4) * A, z]; }; sheet(b, top, (u, v) => P(u, v, 1), 40, 14, { flip: true }); sheet(b, under, (u, v) => P(u, v, -0.7), 40, 14);
    b.add(top, tube([[0, 0.01, -0.24], [0.01, 0.02, -0.45], [-0.02, 0.01, -0.68], [0.03, 0.03, -0.95]], 0.006, 26, 7), {}); b.add(top, slab(shape([[0, 0], [-0.05, 0.035], [-0.055, 0]]), 0.006, 0.002), { p: [0.003, 0.03, -0.2], r: [0, Q * -1, 0] }); for (const s of [-1, 1]) { b.add('slick', ball(0.011, 12, 9), { p: [s * 0.1, 0.03, 0.162] }); worm(b, top, [[s * 0.082, 0.004, 0.16], [s * 0.09, 0.002, 0.23], [s * 0.082, -0.004, 0.29], [s * 0.05, -0.012, 0.325]], [0.034, 0.032, 0.026, 0.01], { n: 18, sides: 10, squash: [[1, 0, 0], 0.3], ends: [0, 0.2] }); }
    for (const [x, z, r] of [[0.1, 0.06, 0.03], [-0.12, 0.02, 0.026], [0.2, -0.02, 0.018], [-0.22, 0, 0.016], [0.03, -0.1, 0.02]]) { const A = Math.abs(x) * 2; b.add(under, ball(r, 12, 8), { p: [x, 0.17 * A ** 2.2 + 0.06 * (1 - A) ** 1.6, z], s: [1, 0.12, 0.8] }); }
  });
}
// a dolphin that leaps along +x, the top of its leap at m · k: how long
export function dolphin(b, m, k, { mat = 'main', belly = mat, arch = 0.2 } = {}) {
  within(b, m.clone().multiply(M4().makeScale(k, k, k)), () => {
    const y = (x) => -arch * (x * 2) ** 2, at = (x) => [x, y(x), 0]; worm(b, mat, [at(0.48), at(0.42), at(0.36), at(0.28), at(0.12), at(-0.06), at(-0.24), at(-0.4), at(-0.5)], [0.016, 0.027, 0.068, 0.093, 0.108, 0.115, 0.113, 0.103, 0.086, 0.064, 0.043, 0.027, 0.017], { n: 60, sides: 22, squash: [[0, 0, 1], 0.9], ends: [0.02, 0] }); worm(b, belly, [[0.3, y(0.3) - 0.03, 0], [0.12, y(0.12) - 0.032, 0], [-0.1, y(-0.1) - 0.028, 0], [-0.26, y(-0.26) - 0.018, 0]], [0.03, 0.093, 0.082, 0.03], { n: 24, sides: 18, squash: [[0, 0, 1], 0.9] });
    const fin = (pts, t = 0.016) => slab(shape(pts), t, 0.004); b.add(mat, fin([[0.07, 0], [-0.085, 0.13, 0.0, 0.11], [-0.075, 0, -0.045, 0.05]]), turn(-0.02, 0.095, -0.008)); for (const s of [-1, 1]) { b.add(mat, fin([[0.04, 0], [-0.1, -0.15, 0.0, -0.1], [-0.045, 0, -0.03, -0.05]]), turn(0.2, y(0.2) - 0.05, s * 0.07, s * -0.7, 0, 0)); b.add(mat, fin([[0.03, 0], [-0.085, 0.14, 0.02, 0.1], [-0.05, 0, -0.035, 0.05]]), turn(-0.48, y(-0.48), 0, s * Q, 0, 0.62)); b.add('slick', ball(0.009, 10, 8), { p: [0.35, y(0.35) + 0.008, s * 0.055] }); }
  });
}

// ── Atlantis ──
// the wave that curls over and over, along x from the middle of m · n: how many, r: how high
export const waves = (b, mat, m, w, n, r, t = r * 0.13) => within(b, m, () => { const s = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * s, pts = [[x - s * 0.5, 0, 0]]; for (let j = 0; j <= 14; j++) { const e = j / 14, a = PI * 1.15 - e * 7.6, R = r * 0.5 * (1 - e * 0.78); pts.push([x + s * 0.06 + Math.cos(a) * R * 1.05, r * 0.52 + Math.sin(a) * R, 0]); } b.add(mat, tube(pts, t, 40, 6), {}); } b.add(mat, cyl(t, t, w, 6), { r: [0, 0, Q] }); });
// a fluted column from m up · broken: how far down its broken top reaches, crown: with a capital
export function column(b, m, r, h, { mat = 'main', trim = 'orichalc', base = true, crown = true, broken = 0, seed = 1, flutes = 16 } = {}) {
  within(b, m, () => {
    const y0 = base ? r * 0.62 : 0, y1 = crown && !broken ? h - r * 0.95 : h; if (base) { b.box(mat, r * 2.9, r * 0.28, r * 2.9, { p: [0, r * 0.14, 0] }, r * 0.05); b.add(mat, lathe([[r * 1.36, r * 0.27], [r * 1.4, r * 0.36], [r * 1.3, r * 0.45], [r * 1.12, r * 0.48], [r * 1.16, r * 0.56], [r * 1.05, r * 0.64]], 40), {}); }
    const jag = (a) => (broken ? broken * (0.5 + 0.34 * Math.sin(a + seed) + 0.1 * Math.sin(a * 3 + seed * 2) + 0.06 * Math.sin(a * 7 + seed)) : 0), R = (a, t) => r * (1 - 0.13 * t + 0.03 * Math.sin(PI * t)) * (1 - 0.075 * Math.abs(Math.sin((a * flutes) / 2)) ** 1.5);
    sheet(b, mat, (u, v) => { const a = u * TAU, y = lerp(y0, y1 - jag(a), v), c = R(a, (y - y0) / (y1 - y0)); return [Math.cos(a) * c, y, -Math.sin(a) * c]; }, flutes * 6, 12); if (broken) sheet(b, mat, (u, v) => { const a = u * TAU, y = y1 - lerp(jag(a), broken * 0.5, v ** 0.6) + (v > 0 && v < 1 ? r * 0.12 * Math.sin(a * 5 + v * 9 + seed) : 0), c = R(a, (y1 - jag(a) - y0) / (y1 - y0)) * (1 - v); return [Math.cos(a) * c, y, -Math.sin(a) * c]; }, flutes * 3, 5);
    if (crown && !broken) { b.add(trim, ring(r * 0.93, r * 0.055, 40, TAU, 8), { p: [0, y1 - r * 0.05, 0], r: [Q, 0, 0] }); b.add(mat, lathe([[r * 0.88, y1], [r * 0.95, y1 + r * 0.2], [r * 1.22, y1 + r * 0.5], [r * 1.34, y1 + r * 0.62], [r * 1.3, y1 + r * 0.68]], 40), {}); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; scallop(b, M4().makeRotationY(a).multiply(turn(0, y1 + r * 0.12, r * 1.0, 0.35)), r * 0.62, { mat: trim, inn: trim, cup: -0.12, ribs: 5, ears: false, fine: 0.7 }); } b.box(mat, r * 2.7, r * 0.27, r * 2.7, { p: [0, h - r * 0.135, 0] }, r * 0.04); }
  });
}
// a trident standing on m · h: how high
export function trident(b, m, h, { shaft = 'main', head = 'main', grip = '' } = {}) {
  within(b, m, () => { const s = h * 0.2, y = h - s * 1.3, r = h * 0.0105; rod(b, shaft, [0, 0, 0], [0, y, 0], r, r * 0.95, 14); b.add(head, lathe([[0.0005, 0], [r * 1.5, r], [r * 1.7, r * 3], [r, r * 6]], 14), {}); b.add(head, lathe([[r, 0], [r * 2.1, r], [r * 1.3, r * 2.6], [r * 2.4, r * 4], [r * 1.5, r * 6], [r * 1.2, r * 8]], 18), { p: [0, y - r * 5, 0] }); if (grip) for (const g of [0.34, 0.58]) b.add(grip, cyl(r * 1.25, r * 1.25, h * 0.07, 14), { p: [0, h * g, 0] });
    const tip = (x, Y, k, a = 0) => b.add(head, slab(shape([[0, 0.36], [0.13, -0.08], [0.045, -0.02], [-0.045, -0.02], [-0.13, -0.08]].map(([p, q]) => [p * s * k, q * s * k])), s * 0.045 * k, s * 0.012), turn(x, Y, -s * 0.022 * k, 0, 0, a)); rod(b, head, [0, y, 0], [0, y + s * 0.98, 0], r * 1.15, r * 0.7, 12); tip(0, y + s * 0.96, 0.95); for (const q of [-1, 1]) { worm(b, head, [[0, y + s * 0.02, 0], [q * s * 0.24, y + s * 0.06, 0], [q * s * 0.4, y + s * 0.26, 0], [q * s * 0.38, y + s * 0.55, 0], [q * s * 0.36, y + s * 0.8, 0]], [r * 1.1, r * 1.3, r * 1.2, r, r * 0.7], { n: 26, sides: 10 }); tip(q * s * 0.36, y + s * 0.78, 0.8, q * 0.04); worm(b, head, [[q * s * 0.12, y + s * 0.02, 0], [q * s * 0.26, y - s * 0.1, 0], [q * s * 0.36, y - s * 0.04, 0], [q * s * 0.33, y + s * 0.03, 0]], [r * 0.7, r * 0.6, r * 0.45, r * 0.2], { n: 14, sides: 8 }); } });
}
// a boulder with flat, worn sides, in place of a ball · r: how big, s: longer and shorter in some directions
export const boulder = (b, mat, m, r, seed = 1, s = [1, 0.75, 1]) => {
  const q = seeded(seed * 7 + 3), cuts = Array.from({ length: 15 }, (_, i) => { const y = 1 - ((i + 0.5) / 15) * 2, R = Math.sqrt(1 - y * y), a = i * 2.4 + q() * 0.9; return [V(Math.cos(a) * R, y + (q() - 0.5) * 0.3, Math.sin(a) * R).normalize(), 0.78 + q() * 0.27]; });
  const g = ball(1, 30, 20), p = g.attributes.position, d = V(0, 0, 0); for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); let k = 0; for (const [n, e] of cuts) k += Math.max(0, d.dot(n) / e) ** 13; k = k ** (-1 / 13) * (1 + 0.012 * Math.sin(d.x * 14 + seed) * Math.cos(d.z * 13 + d.y * 9)); p.setXYZ(i, d.x * k * r * s[0], d.y * k * r * s[1], d.z * k * r * s[2]); }
  g.computeVertexNormals(); const n = g.attributes.normal, W = 31; for (let j = 0; j <= 20; j++) { const a = j * W, e = a + 30; if (j === 0 || j === 20) { d.set(0, j ? -1 : 1, 0); for (let i = 0; i < W; i++) n.setXYZ(a + i, 0, d.y, 0); } else { d.set(n.getX(a) + n.getX(e), n.getY(a) + n.getY(e), n.getZ(a) + n.getZ(e)).normalize(); n.setXYZ(a, d.x, d.y, d.z); n.setXYZ(e, d.x, d.y, d.z); } } b.add(mat, g, m);
};
// a wave carved in stone, seen from its side: it runs along +x and curls over there · w: how long, h: how high, t: how thick, across z
export const crest = (b, mat, m, w, h, t = 0.1) => {
  const back = new THREE.CatmullRomCurve3([[-0.5, 0], [-0.34, 0.1], [-0.16, 0.34], [0.02, 0.66], [0.2, 0.9], [0.42, 1], [0.64, 0.94], [0.76, 0.78], [0.74, 0.62], [0.62, 0.54], [0.52, 0.6], [0.53, 0.69]].map(([x, y]) => V(x, y, 0))), front = new THREE.CatmullRomCurve3([[0.58, 0.69], [0.6, 0.77], [0.5, 0.83], [0.36, 0.77], [0.27, 0.58], [0.26, 0.36], [0.34, 0.14], [0.5, 0]].map(([x, y]) => V(x, y, 0))), P = [...back.getPoints(44), ...front.getPoints(28)];
  const s = new THREE.Shape(P.map((p) => new THREE.Vector2(p.x * w, p.y * h))), e = Math.min(t * 0.3, h * 0.06), g = new THREE.ExtrudeGeometry(s, { depth: t - e * 2, bevelEnabled: true, bevelSize: e * 0.7, bevelThickness: e, bevelOffset: -e * 0.7, bevelSegments: 4, curveSegments: 8 }); g.translate(0, 0, e - t / 2); b.add(mat, g, m);
};
// a fish of the reef swimming to +x · L: how long · stripes: [[where along it, how wide]…] in the colour stripe
export function reefFish(b, m, L, { mat = 'main', fin = mat, stripes = [], stripe = 'nacre', deep = 0.46 } = {}) {
  within(b, m.clone().multiply(M4().makeScale(L, L, L)), () => {
    const H = (t) => (t < 0.86 ? Math.sin(PI * clamp(t / 0.92, 0, 1) ** 0.72) ** 0.8 * deep * 0.5 + 0.02 : 0) || 0, h = (t) => Math.max(t > 0.7 ? 0.048 : 0, H(t)), body = (g, a, e) => (u, v) => { const t = lerp(a, e, v), A = u * TAU, r = t <= 0 || t >= 1 ? 0 : h(t) + g; return [0.42 - t * 0.78, Math.sin(A) * r, Math.cos(A) * r * 0.42]; };
    sheet(b, mat, body(0, 0, 1), 22, 24, { flip: true }); for (const [t, w] of stripes) sheet(b, stripe, body(0.006, t - w / 2, t + w / 2), 22, 4, { flip: true });
    const f = (pts, p, r = [0, 0, 0]) => b.add(fin, slab(shape(pts), 0.012, 0.004), turn(...p, ...r)); f([[0.02, 0], [-0.2, 0.2, -0.08, 0.17], [-0.15, 0, -0.1, 0.1], [-0.2, -0.2, -0.1, -0.1], [0.02, 0, -0.08, -0.17]], [-0.34, 0, -0.006]); f([[0.16, 0], [-0.02, 0.13, 0.08, 0.12], [-0.22, 0.09], [-0.2, -0.05]], [0, deep * 0.44, -0.006]); f([[0.06, 0], [-0.06, -0.13, 0.02, -0.1], [-0.18, -0.07], [-0.16, 0.04]], [-0.06, -deep * 0.42, -0.006]);
    for (const s of [-1, 1]) { b.add(fin, slab(shape([[0, 0.03], [-0.14, 0.05, -0.08, 0.07], [-0.12, -0.05, -0.17, 0], [0, -0.03]]), 0.008, 0.003), turn(0.14, -0.03, s * 0.085, 0, s * 0.6, 0)); b.add('nacre', ball(0.031, 12, 9), { p: [0.29, 0.045, s * 0.05] }); b.add('slick', ball(0.021, 12, 9), { p: [0.297, 0.047, s * 0.064] }); }
  });
}
export function gear(b, mat, m, r, teeth, t = 0.02, spokes = 5) { const s = new THREE.Shape(), d = r * 0.12; for (let i = 0; i < teeth; i++) for (const [e, R] of [[0, r - d], [0.22, r], [0.5, r], [0.72, r - d]]) { const a = ((i + e) / teeth) * TAU; if (!i && !e) s.moveTo(Math.cos(a) * R, Math.sin(a) * R); else s.lineTo(Math.cos(a) * R, Math.sin(a) * R); } s.closePath(); for (let i = 0; i < spokes; i++) { const h = new THREE.Path(), a0 = (i / spokes) * TAU + 0.16, a1 = ((i + 1) / spokes) * TAU - 0.16; h.absarc(0, 0, r * 0.72, a0, a1, false); h.absarc(0, 0, r * 0.26, a1 - 0.1, a0 + 0.1, true); h.closePath(); s.holes.push(h); } within(b, m, () => { b.add(mat, new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: t * 0.1, bevelThickness: t * 0.1, bevelSegments: 1, curveSegments: 10 }), { p: [0, 0, -t / 2] }); b.add(mat, cyl(r * 0.12, r * 0.12, t * 2, 16), { r: [Q, 0, 0] }); }); }
export const fluke = (b, mat, m, k) => b.add(mat, slab(shape([[-0.06, 0], [-0.6, 0.52, -0.3, 0.1], [-0.1, 0.36, -0.32, 0.44], [0, 0.29, -0.03, 0.31], [0.1, 0.36, 0.03, 0.31], [0.6, 0.52, 0.32, 0.44], [0.06, 0, 0.3, 0.1]].map((p) => p.map((v) => v * k))), 0.018 * k, 0.012 * k), m.clone().multiply(M4().makeTranslation(0, 0, -0.009 * k)));

// Someone of the merfolk, down to where the tail begins: that is at m, and the crown of their head is about k above it. They look to +z.
//   arms: [left, right] each [elbow, hand] in parts of k · hair: how long · beard, crown · vest: a coat of scales up to the collar bones
export function merfolk(b, m, k, { mat = 'main', scales = mat, hairs = mat, gilt = mat, arms = [[[-0.27, 0.36, 0.02], [-0.3, 0.17, 0.12]], [[0.27, 0.36, 0.02], [0.3, 0.17, 0.12]]], hair = 0.7, beard = false, crown = false, broad = 1, seed = 1, look = 0 } = {}) {
  const q = seeded(seed); within(b, m.clone().multiply(M4().makeScale(k, k, k)), () => {
    const ys = [-0.02, 0.09, 0.19, 0.31, 0.43, 0.53, 0.575, 0.62, 0.7], wx = [0.15, 0.135, 0.115, 0.14, 0.168, 0.165, 0.09, 0.05, 0.05].map((v, i) => v * (i > 2 && i < 6 ? broad : 1)), wz = [0.115, 0.1, 0.085, 0.1, 0.115, 0.09, 0.062, 0.05, 0.052], body = (g, lo, hi) => (u, v) => { const t = lerp(lo, hi, v), a = u * TAU; return [Math.cos(a) * (along(wx, t) + g), along(ys, t), -Math.sin(a) * (along(wz, t) + g)]; };
    sheet(b, mat, body(0, 0, 1), 34, 34); sheet(b, scales, (u, v) => { const p = body(0.007 + 0.004 * Math.abs(Math.sin(u * PI * 22 + (Math.floor(v * 18) % 2) * Q)) * (1 - ((v * 18) % 1)), 0, 0.6)(u, v); return p; }, 66, 54); b.add(gilt, ring(1, 0.055, 44, TAU, 8), { p: [0, along(ys, 0.6), 0], r: [Q, 0, 0], s: [along(wx, 0.6) + 0.008, along(wz, 0.6) + 0.008, 0.22] });
    within(b, turn(0, 0.8, 0.008, 0, look, 0), () => {
      b.add(mat, ball(0.1, 26, 20), { s: [0.8, 1.08, 0.9] }); b.add(mat, ball(0.05, 16, 12), { p: [0, -0.066, 0.034], s: [0.95, 0.8, 0.95] }); worm(b, mat, [[0, 0.02, 0.083], [0, -0.008, 0.099], [0, -0.024, 0.101]], [0.007, 0.012, 0.012], { n: 8, sides: 8 }); for (const s of [-1, 1]) { b.add(mat, ball(0.013, 12, 8), { p: [s * 0.032, 0.013, 0.078], s: [1.25, 0.6, 0.6] }); worm(b, mat, [[s * 0.014, 0.03, 0.088], [s * 0.034, 0.036, 0.083], [s * 0.054, 0.027, 0.068]], [0.003, 0.006, 0.003], { n: 8, sides: 6 }); b.add(scales, slab(shape([[0, -0.03], [0.065, -0.02, 0.03, -0.03], [0.05, 0.005], [0.075, 0.02], [0.045, 0.03], [0.06, 0.055], [0, 0.03, 0.03, 0.05]]), 0.004, 0.001), turn(s * 0.074, 0, 0.004, 0, s > 0 ? -0.4 : PI + 0.4, 0)); } b.add(mat, ball(0.017, 12, 8), { p: [0, -0.046, 0.084], s: [1.1, 0.42, 0.5] });
      b.add(hairs, ball(0.104, 24, 16, 0, TAU, 0, Q * 1.05), turn(0, 0.014, -0.009, -0.5, 0, 0, [0.88, 1.06, 1])); const n = 17; for (let i = 0; i < n; i++) { const t = i / (n - 1), a = lerp(-2.25, 2.25, t) + PI, x = Math.sin(a), z = Math.cos(a), l = hair * (0.8 + q() * 0.35), s = q() * 6, w = 0.016 + q() * 0.007; worm(b, hairs, [[x * 0.05, 0.09, z * 0.05 - 0.005], [x * 0.088, 0.03, z * 0.088 - 0.006], [x * 0.105, -0.09, z * 0.1 - 0.02], [x * 0.14 + Math.sin(s) * 0.02, -0.09 - l * 0.4, z * 0.12 - 0.035], [x * 0.17 + Math.sin(s + 2) * 0.045, -0.09 - l * 0.75, z * 0.12 - 0.045 + Math.cos(s) * 0.03], [x * 0.2 + Math.sin(s + 4) * 0.05, -0.09 - l, z * 0.13 - 0.03]], [w * 0.8, w * 1.1, w * 1.2, w * 1.1, w * 0.8, 0.004], { n: 26, sides: 7 }); }
      if (beard) for (let i = 0; i < 11; i++) { const t = (i / 10) * 2 - 1, s = q() * 6, l = 0.24 * (1 - Math.abs(t) * 0.45) * (0.85 + q() * 0.3); worm(b, hairs, [[t * 0.066, -0.035 + Math.abs(t) * 0.02, 0.078 - Math.abs(t) * 0.045], [t * 0.07, -0.09, 0.092 - Math.abs(t) * 0.04], [t * 0.06 + Math.sin(s) * 0.014, -0.09 - l * 0.55, 0.115 - Math.abs(t) * 0.03], [t * 0.035 + Math.sin(s + 2) * 0.02, -0.09 - l, 0.11]], [0.011, 0.018, 0.015, 0.003], { n: 18, sides: 7 }); }
      if (crown) { b.add(gilt, cyl(0.093, 0.09, 0.03, 34, true), { p: [0, 0.066, -0.006], s: [0.94, 1, 1.04] }); spin(9, (a, i) => { const h = i % 2 ? 0.055 : 0.095, x = Math.sin(a) * 0.088, z = Math.cos(a) * 0.095 - 0.006; b.add(gilt, new THREE.ConeGeometry(0.0125, h, 8), { p: [x, 0.078 + h / 2, z] }); pearl(b, x, 0.08 + h, z, 0.0095, gilt); }); }
    });
    arms.forEach(([e, h], i) => { const s = i ? 1 : -1, S = [s * 0.158 * broad, 0.505, -0.002]; worm(b, mat, [S, [lerp(S[0], e[0], 0.5) + s * 0.012, lerp(S[1], e[1], 0.5), lerp(S[2], e[2], 0.5)], e, [lerp(e[0], h[0], 0.45), lerp(e[1], h[1], 0.45), lerp(e[2], h[2], 0.45)], h], [0.054, 0.045, 0.036, 0.035, 0.024], { n: 28, sides: 14 }); b.add(mat, ball(0.055, 16, 12), { p: S }); const d = V(h[0] - e[0], h[1] - e[1], h[2] - e[2]).normalize(); b.add(mat, ball(0.034, 14, 10), { p: [h[0] + d.x * 0.02, h[1] + d.y * 0.02, h[2] + d.z * 0.02], s: [1, 1.05, 0.9] }); b.add(gilt, ring(0.03, 0.006, 20, TAU, 6), M4().compose(V(lerp(e[0], h[0], 0.82), lerp(e[1], h[1], 0.82), lerp(e[2], h[2], 0.82)), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d), V(1, 1, 1))); });
  });
}
// the tail that goes with them: from the hips through points, with its fin at the end of it
export function tail(b, pts, k, { mat = 'main', fin = mat, spread = 0.62, roll = 0 } = {}) { worm(b, mat, pts, [0.118 * k, 0.14 * k, 0.13 * k, 0.108 * k, 0.085 * k, 0.062 * k, 0.04 * k, 0.03 * k], { n: 72, sides: 32, scaly: 24 }); const A = V(...pts[pts.length - 2]), B = V(...pts[pts.length - 1]), d = B.clone().sub(A).normalize(); fluke(b, fin, M4().compose(B.addScaledVector(d, -0.03 * k), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d), V(1, 1, 1)).multiply(M4().makeRotationY(roll)), k * spread); }
export { starfish, whelk } from './seaGoods';
