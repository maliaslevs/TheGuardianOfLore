import * as THREE from 'three';

// Rock that dripping water has built up: columns, stalagmites, stalactites and
// curtains of stone. See planPieces.js for how a piece is written.
const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t;
export const ROOT = 0.3; // how far they go on into the ceiling, which is seldom flat
const mesh = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
// rows of n points each, every row a closed loop
const skin = (rows, n) => { const idx = []; for (let j = 0; j + 1 < rows; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n), c = a + n, d = b + n; idx.push(a, c, b, b, c, d); } return idx; };

// An upright piece of it, fluted and lumpy, from y0 to y1. r(y): how thick · flat: its depth as a part of its width
// The same place always has the same lumps, so one piece can carry on where another ends.
export function drip(b, mat, x, z, y0, y1, r, seed = 1, flat = 1) {
  const n = 22, rows = Math.max(5, Math.min(60, Math.ceil((y1 - y0) / 0.07))) + 1, pos = [];
  for (let j = 0; j < rows; j++) {
    const y = lerp(y0, y1, j / (rows - 1)), q = Math.max(0.002, r(y)), dx = Math.sin(y * 1.9 + seed) * q * 0.12, dz = Math.cos(y * 1.6 + seed * 2) * q * 0.12;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = q * (1 + Math.sin(a * 5 + seed + y * 0.9) * 0.07 + Math.sin(a * 3 - seed * 2 + y * 2.3) * 0.06 + Math.sin(a * 9 + seed * 3) * 0.03 + Math.sin(y * 19 + seed + Math.sin(a * 2 + seed)) * 0.035); pos.push(x + dx + Math.cos(a) * k, y, z + dz + Math.sin(a) * k * flat); }
  }
  b.add(mat, mesh(pos, skin(rows, n)));
}
const spike = (b, x, z, h, r, seed) => drip(b, 'main', x, z, 0, h, (y) => { const t = 1 - y / h; return r * (0.62 * t ** 1.7 + 0.2 * t ** 0.5 + 0.28 * Math.exp(-y / 0.09)); }, seed); // up from the floor
const icicle = (b, x, z, l, r, seed) => drip(b, 'main', x, z, -l, ROOT, (y) => { const t = Math.min(1, 1 + y / l); return y > 0 ? r : r * (0.52 * t ** 1.8 + 0.2 * t ** 0.5 + 0.28 * Math.exp(y / 0.1)); }, seed); // down from the ceiling
// floor to ceiling, thinnest between; under the sky it is a stump
const column = (b, x, z, r, H, open, seed, flat = 1) => { if (open) { const h = 2.4; drip(b, 'main', x, z, 0, h, (y) => (y >= h - 1e-6 ? 0.002 : r * (0.6 + 0.4 * Math.exp(-y / 0.3)) * Math.min(1, ((h - y) / 0.25) ** 0.5)), seed, flat); return; } drip(b, 'main', x, z, 0, H + ROOT, (y) => r * (0.5 + 0.42 * Math.exp(-y / (H * 0.13)) + (y > H ? 0.5 : 0.5 * Math.exp((y - H) / (H * 0.16)))), seed, flat); };

const long = (o, k) => Math.min(1.7, (o.H || 2.7) * 0.4) * k;
// where each stalactite of a group hangs: [x, z, how long, how thick]
const MANY = [[0, 0, 1, 0.17], [0.27, 0.12, 0.62, 0.12], [-0.26, 0.17, 0.74, 0.13], [-0.13, -0.27, 0.48, 0.11], [0.2, -0.24, 0.8, 0.12], [-0.41, -0.09, 0.34, 0.08], [0.42, -0.05, 0.4, 0.08], [0.05, 0.36, 0.42, 0.09], [0.13, 0.06, 0.3, 0.07]];
const places = (w, d) => MANY.map(([x, z, l, r]) => [x * w, z * d, l, r * Math.min(w, d)]);
// a curtain of stone, w wide, folded through d. down(x): how far it hangs · up: how far it goes up
export function curtain(b, mat, w, d, down, up) {
  const m = 90, rows = 18, pos = [], fold = (x) => Math.sin((x / w) * 13) * d * 0.24 + Math.sin((x / w) * 5 + 1) * d * 0.14, edge = (x) => Math.max(0, 1 - Math.abs((x / w) * 2) ** 6) ** 0.5;
  for (let j = 0; j < rows; j++) for (let i = 0; i < m * 2; i++) { const s = j / (rows - 1), front = i < m, k = front ? i / (m - 1) : 1 - (i - m) / (m - 1), x = (k - 0.5) * w, y = lerp(-down(x) * edge(x), up, s), thick = 0.004 + edge(x) * (0.01 + (0.045 + 0.02 * Math.sin(x * 34) + 0.012 * Math.sin(x * 71 + 1)) * Math.min(1, Math.max(0, (y + down(x)) / 0.7)) + Math.sin(y * 17 + x * 5) * 0.004); pos.push(x + Math.sin(y * 2) * 0.012, y, fold(x) + (front ? 1 : -1) * thick); }
  b.add(mat, mesh(pos, skin(rows, m * 2)));
}
const hem = (w, l) => (x) => l * (0.5 + 0.22 * Math.sin((x / w) * 6 + 0.6) + 0.1 * Math.sin((x / w) * 17)) * (1 - 0.5 * Math.abs((x / w) * 2) ** 3) + 0.04;

// What each hangs by once it is lowered: more of the same rock (see cords.js)
const by = { one: (w, d) => ({ kind: 'rock', at: [[0, 0, 0, Math.min(w, d) * 0.45, 3]] }), many: (w, d) => ({ kind: 'rock', at: places(w, d).map(([x, z, , r], i) => [x, z, 0, r, i * 2 + 1]) }), curtain: (w, d) => ({ kind: 'curtain', at: [[0, 0, 0, w, d]] }) };

export const ROCK_ONE = (b, w, d, o) => { const h = Math.min(1.7, (o.open ? 3 : o.H || 2.7) * 0.5), k = Math.min(w, d); spike(b, 0, 0, h, k * 0.5, 3); spike(b, k * 0.3, k * 0.22, h * 0.36, k * 0.2, 6); spike(b, -k * 0.28, k * 0.26, h * 0.24, k * 0.16, 8); };
export const ROCK_PIECES = {
  rock_column: ['rock', 0.92, (b, w, d, o) => column(b, 0, 0, w / 2, o.H || 2.7, o.open, 2, d / w), { rises: true }],
  rock_columns: ['rock', 0.94, (b, w, d, o) => { const H = o.H || 2.7; column(b, -w * 0.24, -d * 0.04, w * 0.25, H, o.open, 4, Math.min(1.2, (d / w) * 1.6)); column(b, w * 0.2, d * 0.08, w * 0.19, H, o.open, 7); column(b, w * 0.37, -d * 0.2, w * 0.11, H, o.open, 11); spike(b, w * 0.02, d * 0.33, H * 0.22, w * 0.09, 5); spike(b, -w * 0.4, d * 0.3, H * 0.13, w * 0.07, 9); if (!o.open) b.base.multiply(new THREE.Matrix4().makeTranslation(0, H, 0)), icicle(b, w * 0.03, -d * 0.26, H * 0.24, w * 0.08, 6), icicle(b, -w * 0.02, d * 0.2, H * 0.16, w * 0.07, 8); }, { rises: true }],
  stalagmites: ['rock', 0.94, (b, w, d, o) => { const h = Math.min(1.9, (o.open ? 3 : o.H || 2.7) * 0.5); places(w, d).forEach(([x, z, l, r], i) => spike(b, x, z, h * l * (i ? 0.85 : 1), r * 1.25, i * 2 + 1)); }],
  stalactite: ['rock', 0.9, (b, w, d, o) => icicle(b, 0, 0, long(o, 1), Math.min(w, d) * 0.45, 3), { put: 'hang', by: by.one }],
  stalactites: ['rock', 0.94, (b, w, d, o) => places(w, d).forEach(([x, z, l, r], i) => icicle(b, x, z, long(o, l), r, i * 2 + 1)), { put: 'hang', by: by.many }],
  rock_curtain: ['rock', 0.96, (b, w, d, o) => curtain(b, 'main', w, d, hem(w, long(o, 1)), ROOT), { put: 'hang', by: by.curtain }],
};
