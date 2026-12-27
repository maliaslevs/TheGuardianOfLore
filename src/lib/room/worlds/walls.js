import * as THREE from 'three';
import { PI, Q, TAU, V, ball, rod, tube } from '../roomKit';

// Walls with openings of any shape, straight or bent round a room, for the halls in this folder.
//   put(u, y, out): a point of the wall — u metres along it (to the right, seen from inside), y up, `out` metres behind its face
export const bentWall = (R) => (u, y, out = 0) => { const r = R + out; return [Math.sin(u / R) * r, y, -Math.cos(u / R) * r]; };
export const flatWall = (m) => (u, y, out = 0) => { const p = V(u, y, -out).applyMatrix4(m); return [p.x, p.y, p.z]; };

// An opening: { u: its middle, w: its width, lo, hi, form } · → [bottom, top] at x metres from its middle
const TOPS = {
  rect: () => 1, arch: (k) => Math.sqrt(Math.max(0, 1 - k * k)), gothic: (k) => (Math.sqrt(Math.max(0, 4 - (k + 1) ** 2)) / Math.sqrt(3)), ogee: (k) => 0.64 * Math.sqrt(Math.max(0, 1 - k * k)) + 0.36 * (1 - k) ** 2.4,
  hex: (k) => 1 - k, cusped: (k) => Math.sqrt(Math.max(0, 1 - k * k)) * (0.86 + 0.14 * Math.abs(Math.cos(k * PI * 2.5))), cave: (k, x) => Math.sqrt(Math.max(0, 1 - k ** 2.6)) * (0.93 + 0.07 * Math.sin(x * 7 + 1)),
};
const RISE = { rect: 0, arch: 0.5, gothic: 0.87, ogee: 0.75, hex: 0.29, cusped: 0.55, cave: 0.55 };
export function spanOf(h, x) {
  const k = Math.min(1, Math.abs(x) / (h.w / 2)); if (h.form === 'round') { const c = (h.lo + h.hi) / 2, r = ((h.hi - h.lo) / 2) * Math.sqrt(Math.max(0, 1 - k * k)); return [c - r, c + r]; }
  const rise = Math.min(h.w * (RISE[h.form] || 0), (h.hi - h.lo) * (h.form === 'hex' ? 0.45 : 0.85)); return [h.form === 'hex' && h.lo > 0.05 ? h.lo + rise * k : h.lo, h.hi - rise + rise * TOPS[h.form || 'rect'](k, x)];
}
const across = (h, n = h.form && h.form !== 'rect' ? 22 : 6) => Array.from({ length: n + 1 }, (_, i) => (h.form === 'hex' || h.form === 'rect' || !h.form ? i / n - 0.5 : -Math.cos((i / n) * PI) / 2) * h.w);
// its outline, from the bottom left up and over, then back along the bottom
export const outline = (h, grow = 0) => { const g = grow ? { ...h, w: h.w + grow * 2, lo: h.lo > 0.02 ? h.lo - grow : h.lo, hi: h.hi + grow } : h, xs = across(g), top = xs.map((x) => [x, spanOf(g, x)[1]]), low = xs.map((x) => [x, spanOf(g, x)[0]]).reverse(); return [[xs[0], spanOf(g, xs[0])[0]], ...top, ...low]; };

const sheetOf = (cols, put, out, scale) => { // cols: [[u, y0, y1] …] → a sheet between them
  const pos = [], uv = [], nor = [], idx = []; for (const [u, y0, y1] of cols) { const a = put(u - 0.01, 0, out), c = put(u + 0.01, 0, out), dx = c[0] - a[0], dz = c[2] - a[2], l = Math.hypot(dx, dz) || 1; for (const y of [y0, y1]) { pos.push(...put(u, y, out)); uv.push(u / scale, y / scale); nor.push(-dz / l, 0, dx / l); } }
  for (let i = 0; i < cols.length - 1; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
};
// The wall itself, from u0 to u1. top: its height, or height(u)
export function wall(b, mat, put, u0, u1, top, holes = [], { base = 0, step = 0.3, scale = 2.4, out = 0 } = {}) {
  const up = typeof top === 'function' ? top : () => top, run = (a, z, f) => { const n = Math.max(1, Math.ceil((z - a) / step)); return Array.from({ length: n + 1 }, (_, i) => f(a + ((z - a) * i) / n)); }, all = [...holes].sort((p, q) => p.u - q.u); let at = u0;
  for (const h of all) { const a = h.u - h.w / 2, z = h.u + h.w / 2; if (a - at > 0.002) b.add(mat, sheetOf(run(at, a, (u) => [u, base, up(u)]), put, out, scale), {}); const xs = across(h); if (h.lo > base + 0.02) b.add(mat, sheetOf(xs.map((x) => [h.u + x, base, spanOf(h, x)[0]]), put, out, scale), {}); b.add(mat, sheetOf(xs.map((x) => [h.u + x, Math.min(up(h.u + x), spanOf(h, x)[1]), up(h.u + x)]), put, out, scale), {}); at = z; }
  if (u1 - at > 0.002) b.add(mat, sheetOf(run(at, u1, (u) => [u, base, up(u)]), put, out, scale), {});
}
// The thickness of the wall round an opening, a moulding on its face, and its glass
//   deep: how thick · jamb, frame, glass: what they are made of (glass: '' for none) · thick: of the moulding
export function dressHole(b, put, h, { deep = 0.3, jamb = 'panel', frame = 'metal', thick = 0.05, glass = 'pane', back = 0.6 } = {}) {
  const line = outline(h), P = (list, out) => list.map(([x, y]) => put(h.u + x, y, out)), pos = [], idx = []; line.forEach(([x, y]) => { const up = Math.max(y, 0.004); pos.push(...put(h.u + x, up, 0), ...put(h.u + x, up, deep)); }); /* (a sill lies just over the floor, not in it) */ for (let i = 0; i < line.length - 1; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 1);
  if (jamb && deep) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(line.flatMap(([x, y]) => [(x + y) / 2, 0, (x + y) / 2, deep / 2]), 2)); g.setIndex(idx); const flat = g.toNonIndexed(); flat.computeVertexNormals(); b.add(jamb, flat, {}); }
  if (frame) moulding(b, frame, P(h.lo <= 0.02 ? line.slice(0, Math.ceil(line.length / 2) + 1) : line, -0.01), thick, h.form);
  if (glass) pane(b, glass, put, h, deep * back);
}
// a rounded moulding along a line of points; corners stay sharp for squared shapes
export function moulding(b, mat, pts, r, form = '') { if (!form || form === 'rect' || form === 'hex') { const keep = pts.filter((p, i) => { if (!i || i === pts.length - 1) return true; const a = V(...pts[i - 1]).sub(V(...p)), c = V(...pts[i + 1]).sub(V(...p)); return a.length() > 0.001 && c.length() > 0.001 && a.normalize().dot(c.normalize()) > -0.9999; }); for (let i = 1; i < keep.length; i++) if (V(...keep[i]).distanceTo(V(...keep[i - 1])) > 0.004) rod(b, mat, keep[i - 1], keep[i], r, r, 8); for (const p of keep) b.add(mat, ball(r, 8), { p }); } else { if (Math.abs(pts[0][1] - pts[pts.length - 1][1]) < 0.01 && V(...pts[0]).distanceTo(V(...pts[pts.length - 1])) < 0.02) for (const p of [pts[0], pts[Math.floor(pts.length / 2)]]) b.add(mat, ball(r, 8), { p }); const some = pts.filter((p, i) => !i || V(...p).distanceTo(V(...pts[i - 1])) > 0.012); b.add(mat, tube(some, r, some.length * 3, 8), {}); } }
// what fills it: one sheet, its picture (if any) from corner to corner
export function pane(b, mat, put, h, out) { const xs = across(h), pos = [], uv = [], idx = []; for (const x of xs) for (const y of spanOf(h, x)) { pos.push(...put(h.u + x, y, out)); uv.push(x / h.w + 0.5, (y - h.lo) / (h.hi - h.lo)); } for (let i = 0; i < xs.length - 1; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); b.add(mat, g, {}); }
// a straight bar across it, from one point to another, only where it is open
export function bar(b, mat, put, h, [x0, y0], [x1, y1], r, out, n = 60) { let from = null, last = null; const done = () => { if (from && last && Math.hypot(last[0] - from[0], last[1] - from[1]) > 0.03) rod(b, mat, put(h.u + from[0], from[1], out), put(h.u + last[0], last[1], out), r, r, 6); from = last = null; }; for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n, [lo, hi] = Math.abs(x) <= h.w / 2 ? spanOf(h, x) : [1, 0]; if (y >= lo && y <= hi) { from ||= [x, y]; last = [x, y]; } else done(); } done(); }
// kind: 'cross' | 'panes' | 'diamond' | 'screen' (a carved lattice) | 'twin' | 'cobweb'
export function bars(b, mat, put, h, kind, r = 0.016, out = 0.16) {
  const w = h.w / 2, H = h.hi - h.lo, line = (p, q) => bar(b, mat, put, h, p, q, r, out); if (kind === 'cross') { line([0, h.lo], [0, h.hi]); line([-w, h.lo + H * 0.62], [w, h.lo + H * 0.62]); }
  else if (kind === 'panes') { const n = Math.max(2, Math.round(h.w / 0.42)), m = Math.max(2, Math.round(H / 0.5)); for (let i = 1; i < n; i++) line([-w + (h.w * i) / n, h.lo], [-w + (h.w * i) / n, h.hi]); for (let j = 1; j < m; j++) line([-w, h.lo + (H * j) / m], [w, h.lo + (H * j) / m]); }
  else if (kind === 'diamond' || kind === 'screen') { const g = kind === 'screen' ? 0.17 : 0.27, L = h.w + H; for (let d = -L; d < L; d += g) for (const s of [-1, 1]) line([-w, h.lo + d], [w, h.lo + d + s * h.w]); if (kind === 'screen') for (let j = 0; j * (g / 2) < H; j++) for (let i = 0; i * g < h.w + g; i++) { const x = -w + i * g + (j % 2 ? g / 2 : 0), y = h.lo + (j * g) / 2; if (Math.abs(x) > w - 0.03) continue; const [lo, hi] = spanOf(h, x); if (y > lo + 0.03 && y < hi - 0.03) b.add(mat, new THREE.OctahedronGeometry(r * 2.1), { p: put(h.u + x, y, out) }); } }
  else if (kind === 'twin') { line([0, h.lo], [0, h.hi]); for (const e of [-1, 1]) for (let i = 0; i < 10; i++) { const p = (t) => [e * w * 0.5 + Math.cos(PI * t) * w * 0.5, h.hi - h.w * 0.62 + Math.sin(PI * t) * w * 0.8]; line(p(i / 10), p((i + 1) / 10)); } }
}

// A surface through f(u, v) → [x, y, z], u and v from 0 to 1. su, sv: how often its pattern repeats
export function skin(f, n, m, [su, sv] = [1, 1]) { const pos = [], uv = [], idx = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { pos.push(...f(i / n, j / m)); uv.push((i / n) * su, (j / m) * sv); } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
// the same, but every facet flat
export const facets = (g) => { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; };
// A dome on a ring of radius R at height y, h high. → point(a, t): t from the ring (0) to the crown (1)
export const domeAt = (R, y, h) => (a, t) => { const q = t * Q; return [Math.sin(a) * R * Math.cos(q), y + Math.sin(q) * h, -Math.cos(a) * R * Math.cos(q)]; };
export const domeSkin = (point, { from = 0, to = 1, a0 = -PI, a1 = PI, n = 72, m = 18, tile = [8, 3] } = {}) => skin((u, v) => point(a0 + (a1 - a0) * u, from + (to - from) * v), n, m, tile);
// n ribs up it, and rings round it at these heights
export function ribs(b, mat, point, n, r, { from = 0, to = 1, turn = 0, rounds = [], thin = r * 0.8 } = {}) { for (let i = 0; i < n; i++) { const a = turn + (i / n) * TAU; b.add(mat, tube(Array.from({ length: 15 }, (_, j) => point(a, from + ((to - from) * j) / 14)), r, 28, 8), {}); } for (const t of rounds) { const [, y] = point(0, t), R = Math.abs(point(0, t)[2]); b.add(mat, new THREE.TorusGeometry(R, thin, 8, 96), { p: [0, y, 0], r: [Q, 0, 0] }); } }
// uneven, for rock, roots and snow
export const rough = (x, y, z, s = 1) => (Math.sin(x * 2.1 * s + y * 1.3 * s + 0.7) + Math.sin(y * 2.7 * s - z * 1.9 * s + 2.1) + Math.sin(z * 2.3 * s + x * 1.1 * s + 4.2)) / 3 + (Math.sin(x * 5.3 * s - z * 4.1 * s) + Math.sin(y * 6.1 * s + x * 3.7 * s + 1.3)) * 0.16;
// A sheet through P(u, v) cut into cells at these us and vs (0 to 1); open(i, j) leaves a cell out. tile: repeats of its pattern
export function cells(b, mat, P, us, vs, open = () => false, [su, sv] = [4, 4], fine = 1) { for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < us.length - 1; i++) { if (open(i, j)) continue; const [u0, u1, v0, v1] = [us[i], us[i + 1], vs[j], vs[j + 1]], g = skin((p, q) => P(u0 + (u1 - u0) * p, v0 + (v1 - v0) * q), fine, fine), a = g.attributes.uv; for (let k = 0; k < a.count; k++) a.setXY(k, (u0 + (u1 - u0) * a.getX(k)) * su, (v0 + (v1 - v0) * a.getY(k)) * sv); b.add(mat, g, {}); } }
// The inside of something grown or worn: P(a, y01) → point, a from −π to π; closed(a, y) says where there is no wall. In one piece.
export function hollow(b, mat, P, shut, n = 340, m = 84, [su, sv] = [9, 3]) { const pos = [], uv = [], ix = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { pos.push(...P(-PI + (i / n) * TAU, j / m)); uv.push((i / n) * su, (j / m) * sv); } const at = (k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, q = [a, a + 1, a + n + 2, a + n + 1]; if (q.every((k) => shut(...at(k)))) continue; ix.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal; for (let j = 0; j <= m; j++) { const a = j * (n + 1), z = a + n, v = V(N.getX(a) + N.getX(z), N.getY(a) + N.getY(z), N.getZ(a) + N.getZ(z)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(z, v.x, v.y, v.z); } b.add(mat, g, {}); }
// is this point of a round wall inside an opening?
export const within = (R, h0, x, y, z, more = 0.13) => { const h = { ...h0, w: h0.w + more * 2, lo: h0.lo - (h0.lo > 0.05 ? more : 0), hi: h0.hi + more }; let u = Math.atan2(x, -z) * R; if (h.u > PI * R * 0.8 && u < 0) u += TAU * R; const d = u - h.u; if (Math.abs(d) >= h.w / 2) return false; const [lo, hi] = spanOf(h, d); return y > lo - 0.01 && y < hi; };
