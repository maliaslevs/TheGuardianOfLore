import * as THREE from 'three';
import { BED_HUES, bedShape } from '@/lib/sea/bedShapes';

// Rocks, plants and wreckage that can be put in a town under the sea. The rocks and plants are those that grow on the sea bed
// itself (lib/sea/bedShapes.js). Drawn by the pen of settlement.js, as all in seaTown.js: (u, v) across and down in parts of
// its own size, y up. From above: lib/town/drawSeaBed.js.
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), WOOD = ['#6b5a45', '#5f503d', '#76644c', '#54493b'], RUST = '#7a4f38', IRON = '#5b5550', CLAY = ['#b8754e', '#a8684a', '#c48a5e', '#96614a'], BRONZE = '#6f9a86', GOLD = '#d9b14a', AMBER = '#ffe3a1', CORALS = ['#ef6f61', '#f39a4e', '#d65a92', '#f2c14b', '#9a6bd0', '#4fb7a5'];
const pick = (r, l) => l[Math.floor(r() * l.length)];

const kept = new Map(); // shapes made once: a town may hold a hundred of them
const shapes = (kind, seed, fine) => { const id = `${kind} ${seed} ${fine}`; if (!kept.has(id)) { const parts = bedShape(kind, seed, fine), B = new THREE.Box3(); for (const [, g] of parts) { g.computeBoundingBox(); B.union(g.boundingBox); } kept.set(id, { parts, B }); } return kept.get(id); };
// one of them, `wide` across and `high`, in one of the colours it is found in
const grow = (p, r, kind, { wide = 0.9, high = 0.6, u = 0, v = 0, y = 0, fine = 0.42, hue = null, as = null, ry = r() * TAU } = {}) => { // as: which of its colours, the same as when it is drawn from above
  const [hues, others = {}] = BED_HUES[kind], main = hue || (as === null ? pick(r, hues) : hues[as % hues.length]), { parts, B } = shapes(kind, 1 + Math.floor(r() * 3), p.close ? fine * 1.8 : fine), k = wide / Math.max(B.max.x - B.min.x, B.max.z - B.min.z), h = high / B.max.y;
  for (const [part, geo] of parts) p.put('trim', geo.clone().scale(k, h, k), part === 'main' ? main : others[part] || main, { u, v, y, ry });
};
const tube = (pts, r0, r1 = r0, seg = 6, round = 6) => { const c = new THREE.CatmullRomCurve3(pts.map((q) => V(...q))), g = new THREE.TubeGeometry(c, seg, 1, round, false), a = g.attributes.position, m = V(0, 0, 0); for (let i = 0; i <= seg; i++) { c.getPointAt(i / seg, m); const w = r0 + ((r1 - r0) * i) / seg; for (let j = 0; j <= round; j++) { const n = i * (round + 1) + j; a.setXYZ(n, m.x + (a.getX(n) - m.x) * w, m.y + (a.getY(n) - m.y) * w, m.z + (a.getZ(n) - m.z) * w); } } return g; };
const lathe = (pts, n = 14) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const chain = (p, pts, links, size, col = RUST) => { const c = new THREE.CatmullRomCurve3(pts.map((q) => V(...q))); for (let i = 0; i < links; i++) { const t = (i + 0.5) / links, m = c.getPoint(t), d = c.getTangent(t); p.put('trim', new THREE.TorusGeometry(size, size * 0.3, 5, 9).scale(1, 0.72, 1), col, { u: m.x, y: m.y, v: m.z, ry: -Math.atan2(d.z, d.x), rz: Math.asin(Math.max(-1, Math.min(1, d.y))), rx: i % 2 ? 1.3 : 0.2 }); } };
// what has settled on a wreck since
const settled = (p, r, at) => at.forEach(([u, v, y = 0, size = 0.16], i) => (i % 3 === 2 ? grow(p, r, 'lettuce', { wide: size, high: size * 0.8, u, v, y, fine: 0.26 }) : grow(p, r, i % 2 ? 'barrel' : 'rose', { wide: size, high: size * 0.9, u, v, y, fine: 0.26, hue: CORALS[Math.floor(r() * 6)] })));

export const BED_BUILD = {
  // ── rocks ──
  rockarch: (p, r, w) => { grow(p, r, 'arch', { wide: 1, high: 0.72, y: -0.03, fine: 0.6, as: w, ry: 0 }); for (const s of [-1, 1]) grow(p, r, 'rose', { wide: 0.16, high: 0.13, u: s * 0.3, v: 0.3, hue: pick(r, CORALS) }); },
  seapinnacle: (p, r, w) => { grow(p, r, 'spire', { as: w, wide: 0.86, high: 1.5, y: -0.04, fine: 0.6 }); grow(p, r, 'whip', { wide: 0.2, high: 0.3, u: 0.36, v: 0.3 }); },
  seabasalt: (p, r, w) => grow(p, r, 'basalt', { as: w, wide: 0.96, high: 0.66, y: -0.03, fine: 0.7 }),
  rockledge: (p, r, w) => { grow(p, r, 'ledge', { as: w, wide: 0.96, high: 0.46, y: -0.03, fine: 0.6 }); grow(p, r, 'anemone', { wide: 0.16, high: 0.14, u: 0.3, v: 0.36 }); },
  seavents: (p, r) => { grow(p, r, 'vent', { wide: 0.8, high: 0.95, y: -0.03, fine: 0.6 }); for (const [u, v] of [[0.38, 0.16], [-0.34, 0.28], [0.1, 0.42]]) grow(p, r, 'worms', { wide: 0.2, high: 0.26, u, v, fine: 0.36 }); },
  // ── what grows there ──
  tablecoral: (p, r, w) => { grow(p, r, 'table', { as: w, wide: 0.96, high: 0.5, fine: 0.5 }); grow(p, r, 'rose', { wide: 0.22, high: 0.18, u: 0.36, v: 0.36 }); },
  barrelsponge: (p, r, k) => { [[0, -0.08, 0.5, 0.62], [0.32, 0.16, 0.3, 0.36], [-0.28, 0.24, 0.26, 0.28]].forEach(([u, v, w, h], i) => grow(p, r, 'barrel', { wide: w, high: h, u, v, as: k + i })); },
  seawhips: (p, r, w) => { grow(p, r, 'whip', { as: w, wide: 0.62, high: 0.95 }); grow(p, r, 'pen', { wide: 0.3, high: 0.42, u: 0.3, v: 0.26 }); },
  sealettuce: (p, r) => { for (const [u, v, w] of [[0, 0, 0.52], [0.3, 0.2, 0.34], [-0.26, 0.24, 0.3], [-0.14, -0.3, 0.32]]) grow(p, r, 'lettuce', { wide: w, high: w * 0.75, u, v, fine: 0.36 }); },
  redweed: (p, r) => { for (const [u, v, w, h] of [[0, 0, 0.5, 0.62], [0.28, 0.2, 0.36, 0.42], [-0.26, 0.18, 0.34, 0.46]]) grow(p, r, 'feather', { wide: w, high: h, u, v, fine: 0.26 }); },
  // ── wreckage ──
  // the bow of a ship that broke in two, leaning, open where she broke
  wreckbow: (p, r) => {
    const tilt = 0.2, S = Math.sin(tilt), C = Math.cos(tilt), at = (x, y, z) => [x, y * C - z * S - 0.03, y * S + z * C], wide = (x) => 0.25 * Math.max(0, 1 - Math.max(0, (x + 0.42) / 0.86) ** 2.4), high = (x) => 0.36 + 0.13 * Math.max(0, x + 0.2) ** 1.4, keel = (x) => 0.32 * Math.max(0, (x - 0.12) / 0.32) ** 2.2 * 0.5, on = (x, k, s) => { const a = (k * Math.PI) / 2; return at(x, keel(x) + (1 - Math.cos(a)) ** 0.8 * (high(x) - keel(x)), Math.sin(a) ** 0.75 * wide(x) * s); };
    const N = 9, M = 7, X = (i) => -0.42 + (i / N) * 0.86; for (const s of [-1, 1]) for (let k = 0; k < M; k++) for (let i = 0; i < N; i++) { if (i < 3 && r() < 0.62 - i * 0.2) continue; if (s > 0 && i === 4 && k > 1 && k < 4) continue; const a = X(i), b = X(i + 1), lo = k / M, hi = (k + 0.93) / M; p.quad('walls', on(a, lo, s), on(b, lo, s), on(b, hi, s), on(a, hi, s), WOOD[(k + i * 2) % 3], 0.9 + r() * 0.2); }
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) p.put('trim', tube([0.04, 0.3, 0.6, 0.85, 1 + (i < 3 ? r() * 0.08 : 0)].map((k) => on(X(i) + 0.01, k, s * 0.95)), 0.016, 0.012, 7, 5), WOOD[3]);
    p.quad('walls', on(-0.1, 0.72, -1), on(0.3, 0.72, -1), on(0.3, 0.72, 1), on(-0.1, 0.72, 1), WOOD[2]); p.put('trim', tube([at(0.24, 0.02, 0), at(0.38, 0.14, 0), at(0.445, 0.32, 0), at(0.46, 0.54, 0)], 0.026, 0.022, 8, 7), WOOD[3]); p.put('trim', tube([at(0.12, 0.42, 0), at(0.48, 0.56, 0), at(0.78, 0.7, 0)], 0.024, 0.012, 5, 8), WOOD[3]);
    settled(p, r, [[-0.36, 0.3], [0.1, -0.34, 0, 0.2], [0.36, 0.26], [-0.2, -0.26, 0, 0.14]]);
  },
  // nothing left of her but her keel and her ribs
  wreckribs: (p, r) => {
    p.put('trim', tube([[-0.52, 0.12, 0], [-0.44, 0, 0], [0, -0.02, 0], [0.42, 0.01, 0], [0.54, 0.24, 0]], 0.03, 0.026, 12, 7), WOOD[3]); for (let i = 0; i < 10; i++) { const x = -0.4 + i * 0.088, w = 0.25 * (1 - Math.abs(i - 4.3) ** 2.4 / 62), h = 0.36 + Math.abs(i - 4.5) * 0.012; for (const s of [-1, 1]) { const left = r() < 0.24 ? 0.45 + r() * 0.3 : 0.92 + r() * 0.1, P = (t) => { const a = t * 1.62; return [x + (t * t * (i - 4.5)) * 0.006, (1 - Math.cos(a)) * h, Math.sin(a) ** 0.8 * w * s]; }; p.put('trim', tube([0.02, 0.25, 0.5, 0.75, 1].map((t) => P(t * left)), 0.021, 0.013, 7, 6), WOOD[i % 4]); } }
    for (const [x, z, a, l] of [[-0.1, 0.3, 0.2, 0.42], [0.24, -0.32, -0.3, 0.34], [-0.34, -0.26, 0.8, 0.26]]) p.box('walls', x, z, l, 0.05, -0.02, 0.022, WOOD[1], a); settled(p, r, [[0.12, 0.12, 0, 0.13], [-0.3, 0.16, 0, 0.15], [0.4, -0.12, 0, 0.14], [-0.08, -0.2, 0, 0.12]]);
  },
  // an anchor half sunk in the sand, and her chain
  seaanchor: (p, r) => {
    const lean = 0.42, S = Math.sin(lean), C = Math.cos(lean), at = (x, y, z = 0) => [x, y * C - z * S, y * S + z * C - 0.18]; p.put('trim', tube([at(0, -0.1), at(0, 0.3), at(0, 0.82)], 0.036, 0.026, 6, 8), RUST); const ends = [-0.34, -0.3, -0.2, 0, 0.2, 0.3, 0.34].map((x) => at(x, -0.08 + (x / 0.34) ** 2 * 0.22)); p.put('trim', tube(ends, 0.034, 0.03, 16, 8), RUST);
    for (const s of [-1, 1]) { const [u, y, v] = at(s * 0.33, 0.17); p.put('trim', new THREE.ConeGeometry(0.085, 0.17, 4).scale(1, 1, 0.35), RUST, { u, y, v, rx: lean, rz: s * 0.5 }); } { const [u, y, v] = at(0, 0.89); p.put('trim', new THREE.TorusGeometry(0.07, 0.016, 8, 18), RUST, { u, y, v, rx: lean + 0.3 }); }
    p.put('trim', tube([at(-0.3, 0.72, 0.01), at(0, 0.73, 0.01), at(0.3, 0.72, 0.01)], 0.03, 0.03, 4, 6), WOOD[1]); const top = at(0, 0.86); chain(p, [top, [0.14, top[1] * 0.45, top[2] + 0.12], [0.24, 0.03, 0.3], [0.05, 0.02, 0.42], [-0.3, 0.02, 0.36]], 17, 0.036); settled(p, r, [[-0.3, 0.02, 0, 0.16], [0.32, 0.06, 0, 0.13]]);
  },
  seacannons: (p, r) => {
    const gun = () => lathe([[0.001, -0.02], [0.03, 0], [0.034, 0.03], [0.02, 0.05], [0.085, 0.07], [0.09, 0.1], [0.078, 0.12], [0.074, 0.34], [0.08, 0.35], [0.066, 0.38], [0.054, 0.68], [0.068, 0.71], [0.07, 0.74], [0.05, 0.75], [0.036, 0.75], [0.034, 0.66]], 16).rotateZ(-Math.PI / 2); // (it lies along u)
    p.put('trim', gun(), IRON, { u: -0.36, v: -0.12, y: 0.07, ry: 0.22 }); p.put('trim', gun(), RUST, { u: -0.22, v: 0.3, y: 0.07, ry: 0.62, rz: 0.12 }); p.box('walls', 0.02, -0.14, 0.4, 0.2, -0.03, 0.03, WOOD[1], -0.22); [[0, 0], [0.09, 0], [0.045, 0.078], [0.045, 0.026, 1], [-0.05, 0.09], [0.17, 0.05]].forEach(([u, v, up]) => p.put('trim', new THREE.SphereGeometry(0.046, 10, 8), IRON, { u: u + 0.22, v: v + 0.18, y: up ? 0.11 : 0.036 })); settled(p, r, [[-0.4, 0.14, 0, 0.18], [0.4, -0.2, 0, 0.15], [0.04, -0.36, 0, 0.14]]);
  },
  // the jars of a trader of long ago
  amphorae: (p, r) => {
    const jar = () => { const g = lathe([[0.001, -0.02], [0.02, 0], [0.06, 0.1], [0.095, 0.24], [0.1, 0.34], [0.075, 0.42], [0.035, 0.46], [0.03, 0.54], [0.045, 0.56], [0.034, 0.57], [0.022, 0.54]], 14); return g; };
    const lay = [[-0.3, -0.14, 0, 1.5], [-0.12, -0.2, 0.3, 1.45], [0.1, -0.16, -0.2, 1.52], [0.3, -0.06, 0.2, 1.42], [-0.2, 0.16, 2.9, 1.5], [0.06, 0.2, 3.3, 1.45], [-0.02, -0.02, 0.1, 1.4, 0.16], [0.3, 0.3, 1.2, 0.35], [-0.38, 0.3, 4.2, 0.5]]; lay.forEach(([u, v, ry, rx, y = 0], i) => { const col = CLAY[i % 4], put = { u, v, y: y + (rx > 1 ? 0.075 : -0.05), ry, rx }; p.put('trim', jar(), col, put); for (const s of [-1, 1]) p.put('trim', tube([[s * 0.074, 0.4, 0], [s * 0.1, 0.47, 0], [s * 0.075, 0.53, 0], [s * 0.03, 0.535, 0]], 0.012, 0.01, 6, 5), col, put); }); settled(p, r, [[0.4, -0.26, 0, 0.14], [-0.02, 0.4, 0, 0.12]]);
  },
  // people of the land came down in this, once
  divingbell: (p, r) => {
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; p.put('trim', tube([[Math.cos(a) * 0.4, -0.04, Math.sin(a) * 0.4], [Math.cos(a) * 0.36, 0.12, Math.sin(a) * 0.36], [Math.cos(a) * 0.3, 0.26, Math.sin(a) * 0.3]], 0.026, 0.022, 4, 6), RUST); } p.put('trim', new THREE.TorusGeometry(0.4, 0.034, 8, 30).rotateX(Math.PI / 2), RUST, { y: 0.02 });
    p.put('walls', lathe([[0.3, 0.24], [0.335, 0.22], [0.335, 0.3], [0.315, 0.32], [0.3, 0.6], [0.24, 0.82], [0.13, 0.93], [0.001, 0.96]], 28), BRONZE); for (const [y, q] of [[0.3, 0.33], [0.6, 0.303], [0.8, 0.25]]) p.put('trim', new THREE.TorusGeometry(q, 0.014, 7, 30).rotateX(Math.PI / 2), GOLD, { y }); for (const a of [Math.PI / 2, Math.PI / 2 + 1.5, Math.PI / 2 - 1.5]) { const u = Math.cos(a) * 0.3, v = Math.sin(a) * 0.3, ry = Math.PI / 2 - a; p.put('glass', new THREE.SphereGeometry(0.075, 12, 8).scale(1, 1, 0.45), AMBER, { u, v, y: 0.5, ry }); p.put('trim', new THREE.TorusGeometry(0.082, 0.018, 7, 20), GOLD, { u, v, y: 0.5, ry }); }
    p.put('trim', new THREE.TorusGeometry(0.06, 0.016, 7, 16), RUST, { y: 1.01 }); chain(p, [[0, 1.05, 0], [0.06, 1.2, 0.02], [0.22, 1.02, 0.12], [0.42, 0.3, 0.26], [0.46, 0.02, 0.36], [0.2, 0.02, 0.46]], 24, 0.034); settled(p, r, [[-0.4, 0.26, 0, 0.18], [0.34, -0.32, 0, 0.14], [-0.18, -0.42, 0, 0.13]]);
  },
};
export const BED_SMALL = ['tablecoral', 'barrelsponge', 'seawhips', 'sealettuce', 'redweed', 'seaanchor', 'seacannons', 'amphorae'];
export const BED_WILD = [['tablecoral', 14, 30], ['barrelsponge', 8, 18], ['seawhips', 9, 18], ['sealettuce', 9, 18], ['redweed', 10, 22], ['rockledge', 14, 32], ['seapinnacle', 14, 30]];
