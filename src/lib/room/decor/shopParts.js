import * as THREE from 'three';
import { seeded } from '../builder';
import { detail, finer } from '../finer';
import { leafShapes } from './lushPieces';

// Parts that shop furniture (shopPieces.js) and what is sold in it (goodsPieces.js) are both built from:
// bottles, jars, crystals, moss, books… (Nothing here may use pieces.js while it loads: it is part of it.)
//   b: a Builder · mat: the name of what a part is made of · p: where, in metres · s: how big
export const PI = Math.PI, TAU = PI * 2, Q = PI / 2;
export const V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4();
export const lathe = (pts, n = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
export const cyl = (a, b, h, n = 18, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
export const ball = (r, w = 14, h = 10, ...cut) => new THREE.SphereGeometry(r, w, h, ...cut);
export const ring = (r, t, n = 30, arc = TAU, sides = 7) => new THREE.TorusGeometry(r, t, sides, n, arc);
export const tube = (pts, r, n = 20, sides = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n, r, sides);
export const shape = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y, cx, cy], i) => (i ? (cx === undefined ? s.lineTo(x, y) : s.quadraticCurveTo(cx, cy, x, y)) : s.moveTo(x, y))); s.closePath(); return s; };
export const slab = (s, d, bevel = 0) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 12 });
export const rod = (b, mat, p, q, r0, r1 = r0, n = 9) => { const A = V(...p), B = V(...q), d = B.clone().sub(A); if (d.lengthSq() < 1e-10) return; b.add(mat, cyl(r1, r0, d.length(), n), M4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), V(1, 1, 1))); };
export const at = (x, y, z, ry = 0) => M4().makeRotationY(ry).setPosition(x, y, z), tilt = (x, y, z, rx, ry = 0, rz = 0) => M4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
export const within = (b, m, f) => { const o = b.base.clone(); b.base.multiply(m); f(); b.base.copy(o); };
export const flat = (g) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); return q; };
// the same turned shape with its corners rounded off
export const smooth = (pts, n = 24, k = 3) => { const c = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))), m = (pts.length - 1) * k; return lathe(Array.from({ length: m + 1 }, (_, i) => { const p = c.getPoint(i / m); return [Math.max(0.0005, p.x), p.y]; }), n); };
// a flat ribbon through some points, w wide, its face up (or towards `up`)
export const ribbon = (b, mat, pts, w, up = [0, 1, 0], n = 22) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), U = V(...up), g = new THREE.PlaneGeometry(1, 1, 2, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = 0.5 - p.getY(i), e = c.getPoint(t), d = c.getTangent(t), s = d.cross(U).normalize().multiplyScalar(p.getX(i) * w); p.setXYZ(i, e.x + s.x, e.y + s.y, e.z + s.z); } g.computeVertexNormals(); b.add(mat, g, {}); };
export const spin = (n, f, off = 0) => { for (let i = 0; i < n; i++) f(off + (i / n) * TAU, i); };
export const corners = (x, z, f) => { for (const s of [-1, 1]) for (const t of [-1, 1]) f(s * x, t * z, s, t); };
export const lumpy = (g, amount, seed) => { if (detail.fine) g = finer(g, M4().makeScale(0.12, 0.12, 0.12), detail.fine).clone(); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (Math.sin(x * 31 + seed) * Math.cos(y * 27 + seed * 2) + Math.sin(z * 33 + seed * 3) * 0.6) * amount; p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; };
export const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r() * list.length))];
export const POTIONS = ['amethyst', 'sapphire', 'emerald', 'amber', 'ruby', 'rosy', 'aqua'];

// ── candles ──
export const flame = (b, x, y, z, k = 1) => b.add('flame', ball(0.012, 8, 6), { p: [x, y + 0.018 * k, z], s: [k * 0.85, k * 2.1, k * 0.85] });
// a fat candle with wax that has run down it
export const candle = (b, x, y, z, h, r = 0.02) => { b.add('wax', lathe([[0.001, 0], [r * 1.06, 0], [r, h * 0.3], [r * 0.97, h * 0.92], [r * 1.02, h], [r * 0.7, h - r * 0.22], [0.001, h - r * 0.3]], 11), { p: [x, y, z] }); spin(3, (a, i) => b.add('wax', ball(r * 0.2, 5, 4), { p: [x + Math.cos(a) * r * 0.95, y + h * (0.6 + i * 0.13), z + Math.sin(a) * r * 0.95], s: [1, 2.6, 1] }), x * 40); flame(b, x, y + h - r * 0.1, z, Math.min(1.5, r / 0.016)); };

// ── crystals ──
// one, standing along +y: six-sided, with a point
export const crystal = (b, mat, m, h, r) => b.add(mat, flat(lathe([[0.0005, 0], [r * 0.78, 0], [r, h * 0.16], [r * 0.9, h * 0.72], [r * 0.12, h * 0.98], [0.0005, h]], 6)), m);
// a bunch of them growing out of one place
export const crystals = (b, mats, x, y, z, k = 1, n = 7, seed = 1, lean = 0.62) => { const r = seeded(seed); for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * 0.5, t = i ? lean * (0.45 + r() * 0.55) : 0.05, h = k * (i ? 0.45 + r() * 0.4 : 1) * 0.2, q = i ? k * 0.026 : 0; crystal(b, mats[i % mats.length], M4().makeRotationY(a).multiply(M4().makeRotationX(t)).setPosition(x + Math.sin(a) * q, y - 0.004, z + Math.cos(a) * q), h, k * (0.02 + r() * 0.009)); } };
// a cut gem, its flat top up
export const gem = (b, mat, m, r) => b.add(mat, flat(lathe([[0.0005, -r * 0.85], [r, 0], [r * 0.62, r * 0.36], [0.0005, r * 0.36]], 8)), m);
// a gem with a domed face, for a setting
export const cabochon = (b, mat, m, r, n = 12) => b.add(mat, flat(new THREE.IcosahedronGeometry(r, 1)), m instanceof THREE.Matrix4 ? m.clone().multiply(M4().makeScale(1, 0.5, 1)) : { ...m, s: [1, 0.5, 1] }, n);

// ── bottles ── [radius, height] from the bottom; the first `full` of them hold what is in it
const BOTTLES = [
  { full: 5, pts: [[0.0005, 0], [0.034, 0], [0.047, 0.022], [0.049, 0.05], [0.036, 0.082], [0.014, 0.1], [0.013, 0.128], [0.019, 0.132]] }, // round
  { full: 4, pts: [[0.0005, 0], [0.034, 0], [0.036, 0.006], [0.036, 0.1], [0.026, 0.116], [0.012, 0.126], [0.012, 0.15], [0.018, 0.154]] }, // straight
  { full: 4, pts: [[0.0005, 0], [0.048, 0], [0.052, 0.008], [0.028, 0.068], [0.014, 0.098], [0.012, 0.13], [0.018, 0.134]] }, // like a cone
  { full: 6, pts: [[0.0005, 0], [0.026, 0], [0.034, 0.03], [0.022, 0.062], [0.032, 0.092], [0.026, 0.116], [0.011, 0.132], [0.011, 0.156], [0.016, 0.16]] }, // with a waist
  { full: 4, pts: [[0.0005, 0], [0.022, 0], [0.026, 0.01], [0.025, 0.12], [0.012, 0.16], [0.01, 0.2], [0.015, 0.204]] }, // tall and thin
];
//   n: how many sides · top: 'cork' | 'gem' (a cut stopper) | '' · tag: a paper label round it
export function bottle(b, i, mat, p, s = 1, { top = 'cork', tag = false, n = 12, turn = 0, metal = 'gold' } = {}) {
  const F = BOTTLES[((i % BOTTLES.length) + BOTTLES.length) % BOTTLES.length], end = F.pts[F.pts.length - 1], body = F.pts.slice(0, F.full);
  b.add(mat, lathe([...body.map(([r, y]) => [Math.max(0.0005, r * 0.9), y * 0.97 + 0.002]), [0.0005, body[body.length - 1][1] * 0.97 + 0.002]], n), { p, s }); b.add('glass', lathe(F.pts, n), { p, s });
  if (top === 'cork') b.add('cork', cyl(end[0] * 0.8, end[0] * 0.62, 0.024, 8), { p: [p[0], p[1] + (end[1] + 0.006) * s, p[2]], s });
  if (top === 'gem') { b.add(metal, ring(end[0] * 1.02, 0.0032, 14, TAU, 5), { p: [p[0], p[1] + end[1] * s, p[2]], r: [Q, 0, 0], s }); b.add('quartz', flat(lathe([[0.0005, 0], [0.007, 0.002], [0.022, 0.022], [0.016, 0.044], [0.0005, 0.056]], 6)), { p: [p[0], p[1] + (end[1] + 0.002) * s, p[2]], s }); }
  if (tag) { const y = [0.042, 0.055, 0.03, 0.03, 0.065][BOTTLES.indexOf(F)], h = 0.015, wide = (q) => { const j = Math.max(1, F.pts.findIndex((e) => e[1] >= q)), [a, c] = [F.pts[j - 1], F.pts[j]]; return a[0] + ((c[0] - a[0]) * (q - a[1])) / Math.max(1e-6, c[1] - a[1]) + 0.0014; }; b.add('paper', new THREE.CylinderGeometry(wide(y + h), wide(y - h), h * 2, 8, 1, true, turn - 0.75, 1.5), { p: [p[0], p[1] + y * s, p[2]], s }); }
}
// a jar with a lid: what it is filled with is a heap of small things (bits) or one thing
//   what: the names of what its bits are made of · lid: what the lid is made of
export function jar(b, p, r, h, what, { lid = 'gold', bits = 60, seed = 1, size = 0.16, sunk = 0.8, n = 20, long = 1 } = {}) {
  const [x, y, z] = p, q = seeded(seed); b.add('glass', lathe([[0.0005, 0], [r * 0.94, 0], [r, h * 0.05], [r, h * 0.78], [r * 0.8, h * 0.9], [r * 0.8, h]], n), { p });
  b.add(what[0], cyl(r * 0.9, r * 0.9, h * (sunk - 0.12), n), { p: [x, y + 0.004 + (h * (sunk - 0.12)) / 2, z] });
  for (let i = 0; i < bits; i++) { const a = q() * TAU, side = i % 3, k = side ? 0.9 : Math.sqrt(q()) * 0.85; b.add(what[i % what.length], new THREE.OctahedronGeometry(r * size, 0), { p: [x + Math.cos(a) * r * k, y + (side ? q() * h * (sunk - 0.1) + h * 0.03 : h * (sunk - 0.12)), z + Math.sin(a) * r * k], r: [q() * 3, q() * 3, q() * 3], s: [0.7, long, 0.7] }); }
  if (lid) { b.add(lid, lathe([[0.0005, 0], [r * 0.86, 0], [r * 0.9, h * 0.03], [r * 0.86, h * 0.07], [r * 0.3, h * 0.11], [r * 0.09, h * 0.13], [r * 0.14, h * 0.18], [0.0005, h * 0.21]], n), { p: [x, y + h, z] }); b.add(lid, ring(r * 0.82, r * 0.035, n, TAU, 5), { p: [x, y + h * 0.93, z], r: [Q, 0, 0] }); }
}
// a pot of stoneware with a cloth or cork over it
export const crock = (b, mat, p, r, h, lid = 'cork') => { b.add(mat, lathe([[0.0005, 0], [r * 0.74, 0], [r, h * 0.32], [r * 0.94, h * 0.66], [r * 0.62, h * 0.86], [r * 0.68, h * 0.95], [0.0005, h * 0.95]], 18), { p }); b.add(lid, lathe([[0.0005, 0], [r * 0.56, 0], [r * 0.6, h * 0.05], [r * 0.5, h * 0.11], [0.0005, h * 0.12]], 14), { p: [p[0], p[1] + h * 0.94, p[2]] }); };
// a bowl, and a heap in it
export const bowl = (b, mat, p, r, h, what, seed = 1, bits = 46) => { const q = seeded(seed), [x, y, z] = p; b.add(mat, lathe([[0.0005, 0], [r * 0.4, 0], [r * 0.44, h * 0.12], [r * 0.34, h * 0.2], [r * 0.8, h * 0.62], [r, h], [r * 0.95, h], [r * 0.74, h * 0.66], [0.0005, h * 0.5]], 28), { p }); b.add(what[0], ball(r * 0.86, 18, 8, 0, TAU, 0, Q), { p: [x, y + h * 0.72, z], s: [1, 0.36, 1] }); for (let i = 0; i < bits; i++) { const a = i * 2.4, k = Math.sqrt((i + 0.5) / bits) * 0.88; b.add(what[i % what.length], new THREE.OctahedronGeometry(r * 0.13, 0), { p: [x + Math.cos(a) * r * k, y + h * 0.76 + r * 0.31 * Math.sqrt(Math.max(0, 1 - k * k)), z + Math.sin(a) * r * k], r: [q() * 3, q() * 3, q() * 3], s: [1, 0.45, 0.8] }); } };

// ── green things ──
// moss over a patch: clumps with little shoots standing out of them. where: [[x, z, r]…] on top of y
export const moss = (b, where, y, seed = 3, mats = ['leaf', 'moss2'], tall = 0.014) => { const q = seeded(seed); where.forEach(([x, z, r], j) => { b.add(mats[j % mats.length], lumpy(ball(r, 12, 7), 0.12, seed + j), { p: [x, y, z], s: [1, 0.32, 1] }); const n = Math.round(24 + r * 700); for (let i = 0; i < n; i++) { const a = i * 2.4, k = Math.sqrt((i + 0.5) / n), h = tall * (0.6 + q() * 0.9); b.add(mats[(i + j) % mats.length], new THREE.ConeGeometry(0.0024, h, 3), { p: [x + Math.cos(a) * r * k, y + r * 0.3 * Math.sqrt(Math.max(0, 1 - k * k)) + h * 0.35, z + Math.sin(a) * r * k], r: [(q() - 0.5) * 1.3, q() * 6, (q() - 0.5) * 1.3] }); } }); };
const VINE = { ivy: () => leafShapes.ivyLeaf(0.055), fern: () => leafShapes.blade(0.026, 0.07, 0.5, 3), pearl: () => ball(0.009, 6, 5) };
// a plant that trails down from p, `long` of it · out: how far from the wall · blooms: what its flowers are made of
export function vine(b, p, long, { seed = 1, kind = 'ivy', wide = 0.06, blooms = '', mat = 'leaf', scale = 1 } = {}) {
  const q = seeded(seed), [x, y, z] = p, pts = [], n = Math.max(3, Math.round(long / 0.09)); let px = x; for (let i = 0; i <= n; i++) { pts.push([px, y - (i / n) * long, z + Math.sin(i * 0.9 + seed) * 0.012]); px += (q() - 0.5) * wide; } b.add(mat, tube(pts, 0.0028, n * 2, 4), {});
  const geo = VINE[kind](), curve = new THREE.CatmullRomCurve3(pts.map((e) => V(...e))), m = Math.round(long / (kind === 'pearl' ? 0.02 : 0.032)); for (let i = 0; i < m; i++) { const e = curve.getPoint((i + 0.4) / m), a = i * 2.4 + q(), k = scale * (0.7 + q() * 0.6) * (1 - (i / m) * 0.35); b.add(blooms && i % 5 === 2 ? blooms : mat, geo, M4().makeRotationY(Math.sin(a) * 1.1).multiply(M4().makeRotationX(1.9 + q() * 0.7)).multiply(M4().makeRotationZ((q() - 0.5) * 1.6)).multiply(M4().makeScale(k, k, k)).setPosition(e.x + Math.sin(a) * 0.012, e.y, e.z + 0.006)); }
}
// a sprig lying down or standing: a stem with leaves in pairs, along +y
export const sprig = (b, m, long, { mat = 'leaf', blooms = '', n = 7, w = 0.018 } = {}) => within(b, m, () => { rod(b, 'bark', [0, 0, 0], [0, long, 0], 0.0018, 0.001, 5); for (let i = 1; i <= n; i++) for (const s of [-1, 1]) b.add(blooms && i > n * 0.55 ? blooms : mat, leafShapes.blade(w, w * 2.4, 0.3, 3), M4().makeRotationZ(s * -0.95).setPosition(0, (long * i) / (n + 0.4), 0)); });
// a flower with five petals, lying on what is under it, facing +y
export const bloom = (b, mat, heart, p, r, turn = 0) => { spin(5, (a) => b.add(mat, ball(r * 0.5, 6, 4), M4().makeRotationY(a).multiply(M4().makeTranslation(0, 0, r * 0.52)).multiply(M4().makeScale(0.72, 0.28, 1)).setPosition(p[0] + Math.sin(a) * r * 0.52, p[1] + r * 0.12, p[2] + Math.cos(a) * r * 0.52)), turn); b.add(heart, ball(r * 0.2, 6, 4), { p: [p[0], p[1] + r * 0.2, p[2]] }); };
// herbs tied in a bunch, hanging from p
export const bunch = (b, p, long, { mat = 'sage', blooms = '', seed = 1, n = 15 } = {}) => { const q = seeded(seed), [x, y, z] = p; b.add('rope', ring(0.012, 0.005, 12, TAU, 5), { p: [x, y - 0.03, z], r: [Q, 0, 0] }); for (let i = 0; i < n; i++) { const a = i * 2.4, k = 0.08 + q() * 0.32; b.add(mat, leafShapes.blade(0.026, long * (0.75 + q() * 0.4), 0.25, 3), M4().makeRotationY(a).multiply(M4().makeRotationX(PI - k)).setPosition(x, y - 0.028, z)); if (blooms && i % 2) b.add(blooms, new THREE.OctahedronGeometry(0.012, 0), { p: [x + Math.sin(a) * long * k * 0.9, y - 0.03 - long * (0.75 + q() * 0.2), z + Math.cos(a) * long * k * 0.9], s: [1, 1.7, 1] }); } };

// ── books and papers ──
// a closed book lying down, its spine along −x: w across, h thick, d long
export const tome = (b, mat, m, w, h, d, { bands = 0, trim = 'gold', page = 'paper' } = {}) => within(b, m, () => {
  const t = Math.min(0.008, h * 0.16); for (const y of [t / 2, h - t / 2]) b.box(mat, w, t, d, { p: [0, y, 0] }, 0.002); b.add(mat, new THREE.CylinderGeometry(h / 2, h / 2, d, 12, 1, false, PI, PI), { p: [-w / 2 + 0.002, h / 2, 0], r: [Q, 0, 0], s: [0.55, 1, 1] }); b.box(page, w - 0.012, h - t * 2, d - 0.014, { p: [0.002, h / 2, 0] }, 0);
  for (let i = 0; i < bands; i++) b.add(trim, new THREE.CylinderGeometry(h / 2 + 0.0018, h / 2 + 0.0018, 0.006, 12, 1, false, PI, PI), { p: [-w / 2 + 0.002, h / 2, ((i + 0.5) / bands - 0.5) * d * 0.94], r: [Q, 0, 0], s: [0.58, 1, 1] });
});
// books standing in a row from x0 to x1, their backs towards +z
export const row = (b, x0, x1, y, z, deep, seed, tall, tones = ['accent', 'fabric', 'oldleather', 'tomegreen', 'tomeplum'], trim = 'gold') => { const r = seeded(seed); let x = x0; while (x < x1 - 0.02) { const t = 0.022 + r() * 0.03, h = tall * (0.72 + r() * 0.28); if (x + t > x1) break; b.box(pick(tones, r), t, h, deep, { p: [x + t / 2, y + h / 2, z] }, 0); if (r() < 0.5) for (const k of [0.16, 0.8]) b.box(trim, t * 0.96, 0.005, 0.002, { p: [x + t / 2, y + h * k, z + deep / 2 + 0.0008] }, 0); x += t + 0.0015; } };
// an open book: two leaves that curve down to the middle, w across in all, d long
export const openBook = (b, cover, w, d, { ribbon: tape = '', page = 'paper', thick = 0.028 } = {}) => {
  b.box(cover, w + 0.02, 0.008, d + 0.02, { p: [0, 0.004, 0] }, 0.003); for (const s of [-1, 1]) { const n = 12, g = new THREE.BoxGeometry(w / 2 - 0.006, thick, d, n, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = Math.abs((p.getX(i) + s * (w / 4)) / (w / 2)), top = p.getY(i) > 0; p.setX(i, p.getX(i) + s * (w / 4)); p.setY(i, 0.008 + (top ? thick * (0.3 + 0.85 * Math.sin(Math.min(1, u * 1.25) * Q) - 0.32 * u * u) : 0)); } g.computeVertexNormals(); b.add(page, g, {}); }
  if (tape) ribbon(b, tape, [[0, 0.034, -d / 2 + 0.004], [0.002, 0.023, -d * 0.25], [0.004, 0.022, d * 0.2], [0.008, 0.026, d / 2 - 0.004], [0.016, 0.006, d / 2 + 0.022], [0.03, 0.004, d / 2 + 0.115]], 0.026);
};
// how high the page of an open book is at u (−1 … 1 across it)
export const pageAt = (u, thick = 0.028) => { const a = Math.abs(u); return 0.0085 + thick * (0.3 + 0.85 * Math.sin(Math.min(1, a * 1.25) * Q) - 0.32 * a * a); };
// drawn on a page: a star in a ring, about p, flat
export const pentacle = (b, mat, p, r, points = 5, t = 0.0012) => { b.add(mat, ring(r, t, 34, TAU, 4), { p, r: [Q, 0, 0] }); b.add(mat, ring(r * 0.86, t * 0.7, 34, TAU, 4), { p, r: [Q, 0, 0] }); const e = (i) => [p[0] + Math.sin((i / points) * TAU) * r * 0.86, p[1], p[2] - Math.cos((i / points) * TAU) * r * 0.86], step = points === 6 ? 2 : points === 7 ? 3 : 2; for (let i = 0; i < points; i++) rod(b, mat, e(i), e(i + step), t * 0.8, t * 0.8, 4); };
export const scroll = (b, m, long, r, { tie = 'accent', page = 'paper' } = {}) => within(b, m, () => { b.add(page, cyl(r, r, long, 14), { r: [0, 0, Q] }); for (const s of [-1, 1]) b.add('dark', ring(r * 0.5, r * 0.07, 12, TAU, 4), { p: [(s * long) / 2, 0, 0], r: [0, Q, 0] }); if (tie) b.add(tie, cyl(r * 1.05, r * 1.05, long * 0.09, 14, true), { r: [0, 0, Q] }); });

// ── cabinets ──
// A carved case with a cupboard or drawers below and shelves above, its back at z = −d/2.
//   drawer: about how big a drawer is · tags: a paper label on each
//   base: how high the cupboard is · rows: shelves · bays: how many side by side · arch: the shelves end in arches · doors: 'doors' | 'drawers'
//   → { shelves: [{ x0, x1, y, z, deep, gap, bay, row }], ledge: [y, z, how deep], top, bays }
export function carved(b, w, h, d, { base = 0.8, rows = 4, bays = Math.max(1, Math.round(w / 0.95)), arch = false, doors = 'doors', main = 'main', trim = 'dark', knob = 'gold', crown = true, back = true, drawer = [0.42, 0.2], tags = false } = {}) {
  const sd = base > 0.2 ? d * 0.68 : d - 0.03, zs = -d / 2 + sd / 2, post = 0.055, bw = (w - post) / bays, top = h - (crown ? 0.17 : 0.03), out = [];
  if (back) b.box(trim, w - 0.02, h - 0.1, 0.018, { p: [0, h / 2, -d / 2 + 0.009] }, 0);
  b.box(main, w + 0.02, 0.085, d, { p: [0, 0.0425, 0] }, 0.012);
  if (base > 0.2) {
    b.box(main, w - 0.02, base - 0.11, d - 0.05, { p: [0, 0.08 + (base - 0.11) / 2, -0.02] }, 0.006); b.box(main, w + 0.06, 0.045, d + 0.03, { p: [0, base - 0.01, 0.005] }, 0.016); b.box(trim, w + 0.01, 0.02, d - 0.03, { p: [0, base - 0.042, -0.01] }, 0);
    const zf = d / 2 - 0.045, y0 = 0.11, y1 = base - 0.07; for (let i = 0; i < bays; i++) { const x = -w / 2 + post / 2 + bw * (i + 0.5), cw = bw - 0.07;
      if (doors === 'drawers') { const n = Math.max(2, Math.round((y1 - y0) / drawer[1])), m = Math.max(1, Math.round(cw / drawer[0])); for (let j = 0; j < n; j++) for (let k = 0; k < m; k++) { const dw = cw / m - 0.018, dh = (y1 - y0) / n - 0.02, dx = x - cw / 2 + (cw / m) * (k + 0.5), dy = y0 + ((y1 - y0) / n) * (j + 0.5); b.box(main, dw, dh, 0.022, { p: [dx, dy, zf + 0.012] }, tags ? 0 : 0.007); b.box(trim, dw - 0.05, dh - 0.05, 0.004, { p: [dx, dy, zf + 0.0245] }, 0); b.box(main, dw - 0.062, dh - 0.062, 0.006, { p: [dx, dy, zf + 0.026] }, 0); if (tags) { b.box('paper', 0.062, 0.03, 0.002, { p: [dx, dy + 0.018, zf + 0.0305] }, 0); b.box('ink', 0.04, 0.003, 0.001, { p: [dx, dy + 0.018, zf + 0.032] }, 0); } const ky = dy - (tags ? 0.022 : 0); b.add(knob, ring(0.018, 0.0032, 8, PI, 4), { p: [dx, ky, zf + 0.034], r: [0, 0, PI] }); b.add(knob, ball(0.007, 6, 4), { p: [dx, ky + 0.002, zf + 0.032] }); } }
      else { const hd = y1 - y0; for (const s of [-1, 1]) { const dw = cw / 2 - 0.008, dx = x + (s * cw) / 4; b.box(main, dw, hd, 0.022, { p: [dx, y0 + hd / 2, zf + 0.012] }, 0.007); b.box(trim, dw - 0.07, hd - 0.08, 0.004, { p: [dx, y0 + hd / 2, zf + 0.0245] }, 0); b.box(main, dw - 0.095, hd - 0.105, 0.012, { p: [dx, y0 + hd / 2, zf + 0.026] }, 0.005); b.add(main, ring(Math.min(dw, hd) * 0.2, 0.006, 22, TAU, 5), { p: [dx, y0 + hd / 2, zf + 0.033] }); b.add(main, flat(ball(Math.min(dw, hd) * 0.09, 8, 4)), { p: [dx, y0 + hd / 2, zf + 0.032], s: [1, 1, 0.5] }); b.add(knob, ball(0.011, 10, 8), { p: [x + s * 0.022, y0 + hd * 0.55, zf + 0.034] }); } } }
  }
  const y0 = base > 0.2 ? base + 0.0125 : 0.085, gap = (top - y0) / rows;
  for (let i = 0; i <= bays; i++) { const x = -w / 2 + post / 2 + bw * i; b.box(main, post * 0.72, top - y0, sd, { p: [x, (top + y0) / 2, zs] }, 0); const zc = zs + sd / 2 - 0.004, H = top - y0; b.add(main, lathe([[0.0005, 0], [0.036, 0], [0.036, 0.03], [0.024, 0.045], [0.03, 0.07], [0.021, 0.1], [0.02, H * 0.42], [0.031, H * 0.47], [0.031, H * 0.49], [0.02, H * 0.54], [0.019, H - 0.13], [0.03, H - 0.1], [0.022, H - 0.075], [0.034, H - 0.04], [0.036, H], [0.0005, H]], 12), { p: [x, y0, zc] }); }
  for (let r = 0; r < rows; r++) for (let i = 0; i < bays; i++) { const x0 = -w / 2 + post + bw * i - 0.005, x1 = x0 + bw - post + 0.01, y = y0 + gap * r; if (r) { b.box(main, x1 - x0 + 0.01, 0.022, sd - 0.02, { p: [(x0 + x1) / 2, y - 0.011, zs - 0.004] }, 0); b.box(main, x1 - x0 + 0.01, 0.034, 0.014, { p: [(x0 + x1) / 2, y - 0.017, zs + sd / 2 - 0.014] }, 0.004); } out.push({ x0: x0 + 0.012, x1: x1 - 0.012, y, z: zs, deep: sd - 0.05, gap: gap - 0.05, bay: i, row: r }); }
  if (arch) for (let i = 0; i < bays; i++) { const x = -w / 2 + post / 2 + bw * (i + 0.5), a = (bw - post) / 2, s = new THREE.Shape(); s.moveTo(-a, 0); s.lineTo(-a, 0.02); const lift = Math.min(gap * 0.55, a * 0.8); s.moveTo(-a, 0.03); s.lineTo(a, 0.03); s.lineTo(a, -lift); s.absellipse(0, -lift, a - 0.012, lift - 0.006, 0, PI, false); s.lineTo(-a, -lift); s.closePath(); b.add(main, slab(s, 0.026, 0.004), { p: [x, top - 0.02, zs + sd / 2 - 0.032] }); b.add(knob, flat(ball(0.018, 6, 4)), { p: [x, top - 0.006, zs + sd / 2 + 0.002], s: [1, 1.3, 0.6] }); }
  if (crown) { b.box(main, w + 0.02, 0.06, sd + 0.02, { p: [0, top + 0.03, zs + 0.008] }, 0.006); b.box(trim, w + 0.03, 0.018, sd + 0.03, { p: [0, top + 0.068, zs + 0.012] }, 0); b.box(main, w + 0.09, 0.045, sd + 0.07, { p: [0, top + 0.098, zs + 0.022] }, 0.016); b.box(main, w + 0.14, 0.03, sd + 0.1, { p: [0, top + 0.134, zs + 0.034] }, 0.01); const n = Math.round((w + 0.04) / 0.085); for (let i = 0; i < n; i++) b.box(main, 0.034, 0.03, 0.02, { p: [-w / 2 + ((i + 0.5) / n) * w, top + 0.045, zs + sd / 2 + 0.026] }, 0); }
  else b.box(main, w + 0.04, 0.03, sd + 0.03, { p: [0, h - 0.015, zs + 0.01] }, 0.008);
  return { shelves: out, ledge: [base + 0.0125, d / 2 - (d - sd) / 2, d - sd], top: crown ? top + 0.149 : h, bays, zs, sd };
}
// Sets things out along a shelf from x0 to x1. put(x, z, k, i): one thing, k from 0 to 1 · step: how far apart
export const along = (S, seed, step, put, { front = 0.18, jitter = 0.35 } = {}) => { const r = seeded(seed), n = Math.max(1, Math.floor((S.x1 - S.x0) / step)); for (let i = 0; i < n; i++) { const x = S.x0 + ((i + 0.5) / n) * (S.x1 - S.x0) + (r() - 0.5) * step * jitter * 0.4, z = S.z + S.deep * front * (r() - 0.25); put(x, z, r(), i, r); } };
// a sheet of glass with its frame, standing: from (x0, y0) to (x1, y1) at z; across and up: how many panes
export const pane = (b, x0, x1, y0, y1, z, { across = 1, up = 1, frame = 'main', t = 0.022, bar = 0.008, glass = 'glass', lattice = false } = {}) => {
  const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; b.box(glass, w - t, h - t, 0.003, { p: [cx, cy, z] }, 0); for (const s of [-1, 1]) { b.box(frame, t, h, t, { p: [cx + (s * (w - t)) / 2, cy, z] }, 0); b.box(frame, w, t, t, { p: [cx, cy + (s * (h - t)) / 2, z] }, 0); }
  if (lattice) { const g = 0.11, A = w - t, B = h - t; for (const s of [-1, 1]) for (let k = -Math.ceil((A + B) / g / 2); k <= (A + B) / g / 2; k++) { const c = k * g, cut = []; for (const X of [-A / 2, A / 2]) { const Y = s * (X - c); if (Math.abs(Y) <= B / 2 + 1e-6) cut.push([X, Y]); } for (const Y of [-B / 2, B / 2]) { const X = c + s * Y; if (Math.abs(X) < A / 2 - 1e-6) cut.push([X, Y]); } if (cut.length >= 2) rod(b, frame, [cx + cut[0][0], cy + cut[0][1], z], [cx + cut[1][0], cy + cut[1][1], z], bar * 0.45, bar * 0.45, 4); } return; }
  for (let i = 1; i < across; i++) b.box(frame, bar, h - t, bar, { p: [x0 + (w * i) / across, cy, z] }, 0); for (let i = 1; i < up; i++) b.box(frame, w - t, bar, bar, { p: [cx, y0 + (h * i) / up, z] }, 0);
};
// a round wicker basket: r at its rim, h high · handle: with one over the top
export const basket = (b, mat, r, h, { handle = false, rows = Math.round(h / 0.026), foot = 0.72 } = {}) => { for (let i = 0; i <= rows; i++) { const t = i / rows, R = r * (foot + (1 - foot) * t ** 0.7); b.add(mat, ring(R, 0.0125, 36, TAU, 5), { p: [0, 0.012 + t * (h - 0.02), 0], r: [Q, 0, 0] }); } const n = Math.round(r * 70); spin(n, (a) => { const p = []; for (let i = 0; i <= 4; i++) { const t = i / 4, R = r * (foot + (1 - foot) * t ** 0.7) + 0.009; p.push([Math.cos(a) * R, 0.01 + t * (h - 0.02), Math.sin(a) * R]); } b.add(mat, tube(p, 0.0055, 6, 4), {}); }); b.add(mat, cyl(r * foot, r * foot, 0.012, 28), { p: [0, 0.01, 0] }); for (const [d, y] of [[0, 0], [0.012, 0.012]]) b.add(mat, ring(r + 0.004 + d * 0.3, 0.014, 40, TAU, 6), { p: [0, h + y - 0.006, 0], r: [Q, 0, 0] }); if (handle) { const H = h + r * 1.15; for (const o of [-0.009, 0.009]) b.add(mat, tube([[-r, h * 0.7, o], [-r * 0.98, h + r * 0.35, -o], [-r * 0.6, H - r * 0.16, o], [0, H, -o], [r * 0.6, H - r * 0.16, o], [r * 0.98, h + r * 0.35, -o], [r, h * 0.7, o]], 0.0115, 34, 6), {}); } };
