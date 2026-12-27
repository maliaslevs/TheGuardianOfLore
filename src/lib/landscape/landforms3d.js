import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WAVE_PARS } from './waterLook';
import { ROCK_NORMAL, ROCK_PARS, rockTile } from './rockFace';

// The landforms of a map (see lib/landforms) as things that stand on it: volcanoes that smoke or pour out lava,
// mesas, arches, geysers, icebergs… From far away they are signs, large enough to see, like the trees;
// close by they shrink to a size one could walk round.
//
// Every shape is made with a radius of about 1 and its foot at height 0 (it goes on below, for land that slopes).
//   across: its true radius in metres · sign: its radius as a sign, in table units · solid: how near one can walk, in radii
//   face: it looks downhill · flat: it has to lie on top of the ground all round
export const SHAPES = {
  volcano: { across: 450, sign: 0.72, solid: 0.93 }, mesa: { across: 220, sign: 0.6, solid: 0.95 }, hill: { across: 90, sign: 0.52, solid: 0 }, cave: { across: 15, sign: 0.42, solid: 0.8, face: true },
  crater: { across: 160, sign: 0.58, solid: 0, flat: true }, sinkhole: { across: 40, sign: 0.46, solid: 0.95, flat: true }, arch: { across: 17, sign: 0.46, solid: 0 }, monolith: { across: 4, sign: 0.2, solid: 0.95 },
  waterfall: { across: 24, sign: 0.46, solid: 0.75, face: true }, geyser: { across: 9, sign: 0.36, solid: 0.45, flat: true }, hotSpring: { across: 14, sign: 0.4, solid: 0, flat: true }, oasis: { across: 45, sign: 0.52, solid: 0, flat: true },
  pond: { across: 26, sign: 0.42, solid: 0, flat: true }, iceberg: { across: 45, sign: 0.44, solid: 0.9 }, seaStack: { across: 12, sign: 0.26, solid: 0.95 },
};
const WET = new Set(['pond', 'oasis', 'hotSpring', 'waterfall', 'seaStack', 'iceberg']); // those with water that moves
const LIVELY = 24; // how large one must be on the screen, in pixels, for its smoke to move
const ROCK = [122, 110, 95], DARK = [70, 61, 53], ASH = [74, 67, 64], RED = [154, 88, 58], SAND = [214, 194, 145], WATER = [58, 128, 168], DEEP = [30, 84, 128], ICE = [226, 240, 247], ICE2 = [150, 196, 222], FOAM = [236, 246, 250], NIGHT = [18, 15, 13];

const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, k)));
const seedOf = (id) => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
// uneven round a circle, the same where it closes: −1 to 1
const wave = (a, y, q) => Math.sin(a * 2 + q + y * 2.1) * 0.45 + Math.sin(a * 3 - q * 1.7 + y * 3.3) * 0.33 + Math.sin(a * 7 + q * 2.9 - y * 5) * 0.22;

// ── making shapes: triangles with a colour each ──
function maker(q) {
  const pos = [], col = [], rock = [], c1 = new THREE.Color(); let n = 0;
  const tri = (a, b, c, rgb) => { const k = 0.97 + hash(++n + q) * 0.06; c1.setRGB(...rgb.map((v) => Math.min(1, (v * k) / 255)), THREE.SRGBColorSpace); for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); col.push(c1.r, c1.g, c1.b); rock.push(m.stone); } };
  const m = {
    stone: 0.9, // how much of it is bare rock
    tri, quad(a, b, c, d, rgb) { tri(a, b, c, rgb); tri(a, c, d, rgb); },
    // a shape turned on a wheel, then knocked about. rows: [[height, radius], …] from the foot up (or in and down again)
    //   colour(height, angle, row) · bend([x, y, z]): moves a corner
    round(rows, { seg = 26, rough = 0.08, at = [0, 0, 0], colour, bend = (p) => p, spin = 0, stretch = 1, fine = 3, stone = () => 0.9 }) {
      seg = Math.round(seg * (fine > 1 ? 1.7 : 1)); const all = []; // rows between the rows, so its flanks can be uneven: [height, radius, which row it leads up to]
      rows.forEach(([y, r], j) => { if (!j) { all.push([y, r, 0]); return; } const [y0, r0] = rows[j - 1]; for (let k = 1; k <= fine; k++) { const t = k / fine; all.push([y0 + (y - y0) * t, r0 + (r - r0) * t, j]); } });
      const big = Math.max(...rows.map((v) => v[1])), ring = all.map(([y, r], j) => Array.from({ length: seg }, (_, i) => { const a = (i / seg) * Math.PI * 2 + spin, near = hash(i * 7.3 + j * 13.1 + q) - 0.5, gully = Math.sin(a * 17 + q * 2 + y * 4 + Math.sin(a * 5 + q) * 2) * 0.16, w = 1 + (wave(a, y, q) + gully + near * 0.42) * rough; return bend([at[0] + Math.cos(a) * r * w * stretch, at[1] + y + (r > 0.001 && j ? (hash(i * 3.1 + j * 5.7 + q) - 0.5) * rough * 0.3 * Math.min(r, big * 0.6) : 0), at[2] + Math.sin(a) * r * w]); }));
      for (let j = 1; j < all.length; j++) for (let i = 0; i < seg; i++) { const k = (i + 1) % seg, a = ((i + 0.5) / seg) * Math.PI * 2 + spin, row = all[j][2], y = (all[j][0] + all[j - 1][0]) / 2, high = rows[row][0] - rows[row - 1][0], rgb = colour(y + (hash(i * 1.9 + j * 4.3 + q) - 0.5 + wave(a * 2, y, q)) * Math.abs(high) * 0.3, a, row); m.stone = stone(row, y); if (all[j - 1][1] > 0.001) tri(ring[j - 1][i], ring[j][i], ring[j - 1][k], rgb); if (all[j][1] > 0.001) tri(ring[j][i], ring[j][k], ring[j - 1][k], rgb); } m.stone = 0.9;
    },
    // a sheet of water, deeper towards the middle where `inner` says so
    disc(y, r, rgb, { at = [0, 0], seg = 24, rough = 0.06, stretch = 1, inner = null } = {}) {
      m.stone = -1; const edge = (i, k) => { const a = (i / seg) * Math.PI * 2, w = (1 + wave(a, 0, q) * rough) * k; return [at[0] + Math.cos(a) * r * w * stretch, y, at[1] + Math.sin(a) * r * w]; };
      const rings = inner ? 6 : 1; for (let i = 0; i < seg; i++) for (let n = 0; n < rings; n++) { const c = inner ? mix(inner, rgb, ((n + 0.5) / rings) ** 1.6) : rgb, a = n / rings, b = (n + 1) / rings; if (n) m.quad(edge(i, a), edge(i + 1, a), edge(i + 1, b), edge(i, b), c); else tri([at[0], y, at[1]], edge(i + 1, b), edge(i, b), c); } m.stone = 0.9;
    },
    geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('stone', new THREE.Float32BufferAttribute(rock, 1)); if (!pos.length) return g; const round = toCreasedNormals(g, 0.75); if (round !== g) g.dispose(); round.computeBoundingSphere(); return round; },
  };
  return m;
}

// Each: (m: a maker, soil: the colour of the ground there, state, glow: a maker for what shines by itself)
//   → { high, puffs: [{ at, n, rise, wide, size, colour, quick }] }
const BUILD = {
  volcano(m, soil, state, glow, q) {
    const hot = state === 'erupting', slope = (y, a) => mix(mix(soil, ASH, 0.25 + y * 1.6 + wave(a, y, q) * 0.12), DARK, Math.max(0, y - 0.45) * 1.6 + Math.max(0, Math.sin(a * 9 + q) - 0.5) * Math.max(0, Math.min(1, y * 2.6 - 0.1)) * 0.8);
    m.round([[-0.5, 1.45], [0, 1], [0.12, 0.82], [0.26, 0.62], [0.42, 0.44], [0.58, 0.3], [0.68, 0.23], [0.66, 0.17], [0.56, 0.1], [0.55, 0]], { rough: 0.085, seg: 30, stone: (j, y) => Math.min(1, 0.25 + y * 2.2), colour: (y, a, j) => (j > 6 ? (hot ? [120, 40, 20] : NIGHT) : slope(y, a)) });
    if (hot) {
      glow.disc(0.6, 0.15, [255, 150, 40], { inner: [255, 214, 110] });
      const flank = [[0.68, 0.23], [0.58, 0.3], [0.42, 0.44], [0.26, 0.62], [0.12, 0.82], [0, 1]], N = 26;
      for (let s = 0; s < 6; s++) { // streams of lava down its sides, crusted over at their edges
        const a0 = s * 1.05 + q, end = s % 2 ? 0.55 + hash(s + q) * 0.15 : 0.98; let was = null;
        for (let i = 0; i <= N; i++) {
          const t = (i / N) * end * (flank.length - 1), k = Math.min(flank.length - 2, Math.floor(t)), f = t - k, y = flank[k][0] + (flank[k + 1][0] - flank[k][0]) * f, r = flank[k][1] + (flank[k + 1][1] - flank[k][1]) * f, a = a0 + Math.sin(i * 0.42 + s * 2) * 0.1 + Math.sin(i * 0.93 + s) * 0.03, w = ((0.026 + (i / N) * 0.022 + hash(i * 3.3 + s) * 0.014) / r) * Math.min(1, (N - i + 0.6) / 4);
          const p = (b, up) => { const z = r * (1 + (wave(b, y, q) + Math.sin(b * 17 + q * 2 + y * 4 + Math.sin(b * 5 + q) * 2) * 0.16) * 0.085) + 0.016 + up; return [Math.cos(b) * z, y + 0.008 + up, Math.sin(b) * z]; }, now = [p(a - w, -0.006), p(a - w * 0.5, 0.004), p(a + w * 0.5, 0.004), p(a + w, -0.006)];
          if (was) { const cool = i / N, crust = mix([214, 66, 16], [96, 30, 18], cool * 0.8 + hash(i + s * 9) * 0.3), core = mix([255, 190, 74], [236, 92, 22], cool + (hash(i * 5 + s) - 0.5) * 0.4); [crust, core, crust].forEach((c, n) => glow.quad(was[n], was[n + 1], now[n + 1], now[n], c)); } was = now;
        }
      }
    }
    return { high: 0.7, puffs: state === 'dormant' ? [] : [{ at: [0, 0.68, 0], n: hot ? 20 : 11, rise: hot ? 1.5 : 0.85, wide: hot ? 0.42 : 0.16, size: hot ? 0.21 : 0.1, colour: hot ? [92, 84, 82] : [186, 182, 178], quick: hot ? 0.16 : 0.1 }, ...(hot ? [{ at: [0, 0.6, 0], n: 12, rise: 0.42, wide: 0.2, size: 0.028, colour: [255, 160, 50], quick: 0.7, fall: true, shine: true }] : [])] };
  },
  mesa(m, soil) {
    m.round([[-0.5, 1.35], [0, 1], [0.1, 0.84], [0.17, 0.76], [0.3, 0.74], [0.32, 0.71], [0.46, 0.69], [0.5, 0.66], [0.51, 0]], { rough: 0.09, seg: 30, stretch: 1.12, stone: (j) => (j === 8 ? 0.12 : j < 2 ? 0.3 : 1), colour: (y, a, j) => (j === 8 ? mix(soil, RED, 0.3) : j < 3 ? mix(soil, RED, 0.55) : j % 2 ? mix(RED, [96, 52, 38], 0.35) : mix(RED, SAND, 0.32)) });
    return { high: 0.5 };
  },
  hill(m, soil) {
    const grass = (y, a) => mix(soil, [255, 255, 235], Math.max(0, y) * 0.25 + wave(a, y, 1) * 0.03); m.round([[-0.5, 1.4], [0, 1], [0.13, 0.8], [0.25, 0.56], [0.32, 0.3], [0.345, 0]], { rough: 0.05, seg: 28, stretch: 1.2, stone: () => 0.08, colour: grass });
    m.round([[-0.5, 1], [0, 0.66], [0.1, 0.5], [0.18, 0.28], [0.2, 0]], { rough: 0.05, seg: 22, at: [0.85, 0, 0.35], stone: () => 0.08, colour: grass }); return { high: 0.34 };
  },
  cave(m, soil, state, glow, q) {
    const cut = (p) => [p[0], p[1], Math.min(p[2], 0.55 + p[0] * p[0] * 0.05)]; // a flat face, with the mouth in it
    m.round([[-0.7, 1.15], [0, 1], [0.3, 0.92], [0.55, 0.74], [0.74, 0.45], [0.8, 0]], { rough: 0.17, bend: cut, stone: (j) => (j > 3 ? 0.35 : 1), colour: (y, a, j) => (j > 3 ? mix(ROCK, soil, 0.6) : mix(ROCK, DARK, 0.25 + wave(a, y, q) * 0.2)) });
    const N = 12, arc = (r, h, z) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * Math.PI, w = 1 + (hash(i + q) - 0.5) * 0.14; return [Math.cos(a) * r * w, Math.max(-0.35, Math.sin(a) * h * w - 0.02), z]; }), inner = arc(0.36, 0.5, 0.6), outer = arc(0.5, 0.63, 0.64);
    for (let i = 0; i < N; i++) { m.tri([0, -0.02, 0.6], inner[i], inner[i + 1], NIGHT); m.quad(inner[i], outer[i], outer[i + 1], inner[i + 1], mix(ROCK, DARK, hash(i * 3 + q) * 0.6)); const back = (p) => [p[0] * 1.08, p[1] * 1.08, 0.42]; m.quad(outer[i], back(outer[i]), back(outer[i + 1]), outer[i + 1], ROCK); }
    m.quad([0.5, -0.35, 0.62], [-0.5, -0.35, 0.62], [-0.38, 0, 0.6], [0.38, 0, 0.6].map((v) => v), NIGHT); return { high: 0.8 };
  },
  crater(m, soil) {
    m.round([[-0.5, 1.5], [0, 1.08], [0.1, 0.9], [0.17, 0.78], [0.13, 0.66], [0.07, 0.5], [0.05, 0.3], [0.05, 0]], { rough: 0.07, seg: 32, stone: (j) => (j < 2 ? 0.1 : 0.7), colour: (y, a, j) => (j > 5 ? mix(DARK, soil, 0.25) : j > 3 ? mix(ROCK, DARK, 0.55) : mix(soil, ROCK, Math.max(0, y * 6))) }); return { high: 0.17 };
  },
  sinkhole(m, soil) {
    m.round([[-0.5, 1.7], [0, 1.12], [0.04, 0.96], [0.045, 0.84], [0.03, 0.74], [0.025, 0]], { rough: 0.16, seg: 22, stone: (j) => (j < 2 ? 0.1 : j > 4 ? 0 : 0.9), colour: (y, a, j) => (j > 4 ? NIGHT : j > 3 ? DARK : j > 2 ? mix(ROCK, DARK, 0.4) : mix(soil, ROCK, j > 1 ? 0.5 : 0)) }); return { high: 0.1 };
  },
  arch(m, soil, state, glow, q) {
    const N = 18, seg = 9, ring = Array.from({ length: N + 1 }, (_, i) => { const t = i / N, a = t * Math.PI, leg = t < 0.16 || t > 0.84, thick = 0.2 + (leg ? 0.09 : 0) + (hash(i + q) - 0.5) * 0.05, cx = Math.cos(a) * 0.68, cy = i === 0 || i === N ? -0.6 : Math.sin(a) * 0.88 - 0.05; return Array.from({ length: seg }, (_, k) => { const b = (k / seg) * Math.PI * 2, w = thick * (1 + (hash(i * 9 + k * 3 + q) - 0.5) * 0.26); return [cx + Math.cos(a) * Math.cos(b) * w * (i && i < N ? 1 : 1.2), cy + Math.sin(a) * Math.cos(b) * w, Math.sin(b) * w * 1.15]; }); });
    for (let i = 0; i < N; i++) for (let k = 0; k < seg; k++) { const n = (k + 1) % seg, y = ring[i][k][1]; m.quad(ring[i][k], ring[i + 1][k], ring[i + 1][n], ring[i][n], Math.floor(y * 7 + 9) % 2 ? mix(RED, SAND, 0.3) : mix(RED, ROCK, 0.35)); } return { high: 1.05 };
  },
  monolith(m, soil) { m.round([[-1.2, 1.3], [0, 1], [1.2, 0.94], [2.8, 0.86], [3.9, 0.7], [4.3, 0.36], [4.4, 0]], { seg: 9, rough: 0.12, stretch: 0.72, colour: (y, a) => mix(ROCK, mix(DARK, soil, 0.2), y < 0.6 ? 0.55 : 0.12 + wave(a, y, 2) * 0.15) }); return { high: 4.4 }; },
  waterfall(m, soil, state, glow, q) {
    const cut = (p) => [p[0], p[1], Math.min(p[2], 0.12 + Math.abs(p[0]) * 0.1)];
    m.round([[-0.7, 1.15], [0, 1], [0.35, 0.95], [0.7, 0.92], [0.98, 0.84], [1, 0]], { rough: 0.14, stretch: 1.05, bend: cut, stone: (j) => (j === 5 ? 0.1 : 1), colour: (y, a, j) => (j === 5 ? soil : Math.floor(y * 6 + 9) % 2 ? mix(ROCK, DARK, 0.3) : ROCK) });
    m.stone = -2; const W = 16, down = [[1.03, -0.75], [1.03, 0.14], [0.99, 0.21], [0.88, 0.26], [0.6, 0.3], [0.3, 0.33], [0.03, 0.37]]; // strands of water, each breaking into foam at its own height
    const at = (i, k) => { const [y, z] = down[k], t = i / W - 0.5, edge = i === 0 || i === W; return [t * (0.4 + k * 0.022) + (edge ? 0 : (hash(i * 3 + q) - 0.5) * 0.014) + Math.sin(k * 1.4 + i * 0.7) * (k > 1 ? 0.006 : 0), y, z + (k > 1 ? Math.cos(t * Math.PI) * 0.035 + (hash(i * 5 + k) - 0.5) * 0.018 : 0)]; };
    for (let i = 0; i < W; i++) for (let k = 0; k + 1 < down.length; k++) { const white = k < 1 ? 0.04 : Math.min(0.96, 0.22 + k * 0.1 + hash(i * 7 + q) * 0.42 + (hash(i * 11 + k * 3) - 0.5) * 0.2); m.quad(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), mix(WATER, FOAM, white)); }
    m.round([[-0.6, 0.72], [0.02, 0.56], [0.05, 0.5], [0.03, 0.46]], { at: [0, 0, 0.6], rough: 0.1, seg: 20, fine: 2, colour: () => mix(soil, ROCK, 0.6) }); m.disc(0.045, 0.48, WATER, { at: [0, 0.6], inner: mix(WATER, FOAM, 0.35) });
    return { high: 1.03, puffs: [{ at: [0, 0.05, 0.42], n: 9, rise: 0.26, wide: 0.3, size: 0.08, colour: FOAM, quick: 0.35 }] };
  },
  geyser(m, soil, state) {
    m.round([[-0.6, 1.3], [0, 1], [0.1, 0.76], [0.17, 0.5], [0.26, 0.3], [0.3, 0.2], [0.24, 0.12], [0.22, 0]], { rough: 0.08, stone: (j) => (j < 2 ? 0.1 : j > 5 ? 0 : 0.5), colour: (y, a, j) => (j > 5 ? DEEP : mix(mix(soil, SAND, 0.5 + y * 2), [236, 228, 206], y * 1.6)) });
    return { high: state === 'quiet' ? 0.3 : 2.4, puffs: state === 'quiet' ? [{ at: [0, 0.3, 0], n: 5, rise: 0.6, wide: 0.12, size: 0.07, colour: FOAM, quick: 0.12 }] : [{ at: [0, 0.25, 0], n: 26, rise: 2.1, wide: 0.34, size: 0.17, colour: FOAM, quick: 0.55 }, { at: [0, 0.25, 0], n: 14, rise: 1.5, wide: 0.62, size: 0.06, colour: ICE2, quick: 0.6, fall: true }] };
  },
  hotSpring(m, soil) {
    m.round([[-0.6, 1.35], [0, 1.05], [0.06, 0.94], [0.075, 0.84], [0.05, 0.78]], { rough: 0.07, stretch: 1.15, fine: 2, stone: (j) => (j < 2 ? 0.1 : 0.3), colour: (y, a, j) => (j < 2 ? soil : j === 2 ? [226, 158, 74] : [214, 196, 96]) }); m.disc(0.058, 0.82, [66, 176, 178], { inner: [28, 112, 168], stretch: 1.15, rough: 0.07 });
    return { high: 0.08, puffs: [{ at: [0, 0.08, 0], n: 9, rise: 0.75, wide: 0.6, size: 0.11, colour: FOAM, quick: 0.11, from: 0.5 }] };
  },
  oasis(m, soil, state, glow, q) {
    m.round([[-0.5, 1.4], [0, 1.08], [0.035, 0.98], [0.05, 0.86], [0.03, 0.62]], { rough: 0.1, stretch: 1.1, fine: 2, stone: () => 0.1, colour: (y, a, j) => (j < 2 ? soil : j < 3 ? mix(soil, [112, 142, 72], 0.75) : SAND) }); m.disc(0.036, 0.66, WATER, { inner: DEEP, stretch: 1.1, rough: 0.1 });
    m.stone = 0; for (let t = 0; t < 7; t++) { // palms round the water
      const a = t * 0.9 + hash(t + q) * 0.5, r = 0.78 + hash(t * 3 + q) * 0.14, x = Math.cos(a) * r * 1.1, z = Math.sin(a) * r, H = 0.34 + hash(t * 5 + q) * 0.16, lx = Math.cos(a + 2) * 0.09, lz = Math.sin(a + 2) * 0.09, top = [x + lx, H, z + lz], w = 0.016;
      for (let k = 0; k < 4; k++) { const b = (k / 4) * 6.283, c = ((k + 1) / 4) * 6.283; m.quad([x + Math.cos(b) * w * 1.5, 0, z + Math.sin(b) * w * 1.5], [top[0] + Math.cos(b) * w, H, top[2] + Math.sin(b) * w], [top[0] + Math.cos(c) * w, H, top[2] + Math.sin(c) * w], [x + Math.cos(c) * w * 1.5, 0, z + Math.sin(c) * w * 1.5], [128, 98, 66]); }
      for (let k = 0; k < 8; k++) { const b = (k / 8) * 6.283 + t, L = 0.17, s = 0.035, d = [Math.cos(b), Math.sin(b)], mid = [top[0] + d[0] * L * 0.55, H + 0.045, top[2] + d[1] * L * 0.55], end = [top[0] + d[0] * L, H - 0.045, top[2] + d[1] * L], green = k % 2 ? [62, 118, 52] : [82, 140, 62], side = (p, e) => [p[0] - d[1] * e, p[1], p[2] + d[0] * e]; for (const [u, v] of [[s, -s], [-s, s]]) { m.tri(top, side(mid, u), side(mid, v), green); m.tri(side(mid, u), end, side(mid, v), green); } }
    }
    return { high: 0.5 };
  },
  pond(m, soil) {
    m.round([[-0.5, 1.4], [0, 1.06], [0.035, 0.98], [0.04, 0.9], [0.02, 0.84]], { rough: 0.11, stretch: 1.2, fine: 2, stone: (j) => (j < 2 ? 0.08 : 0.3), colour: (y, a, j) => (j < 2 ? soil : j < 3 ? mix(soil, [96, 122, 66], 0.4) : mix(soil, DARK, 0.4)) }); m.disc(0.028, 0.89, WATER, { inner: DEEP, stretch: 1.2, rough: 0.11 }); return { high: 0.05 };
  },
  iceberg(m, soil, state, glow, q) {
    const ice = (y, a) => (y < 0.04 ? ICE2 : mix(ICE, ICE2, 0.25 + wave(a, y * 4, q) * 0.35)); m.round([[-0.12, 1.02], [0.03, 1], [0.22, 0.8], [0.5, 0.52], [0.78, 0.26], [0.94, 0]], { seg: 10, rough: 0.26, fine: 2, stone: () => 0.22, colour: ice }); m.round([[-0.1, 0.56], [0.02, 0.52], [0.24, 0.36], [0.44, 0]], { seg: 7, rough: 0.24, at: [-0.82, 0, 0.3], fine: 2, stone: () => 0.22, colour: ice }); m.disc(0.012, 1.16, mix(WATER, FOAM, 0.55), { rough: 0.16 }); return { high: 0.94 };
  },
  seaStack(m, soil) {
    m.disc(0.03, 1.5, mix(WATER, FOAM, 0.45), { rough: 0.2 }); m.round([[-0.8, 1.15], [0.1, 1.05], [0.7, 0.82], [1.4, 0.78], [2.1, 0.7], [2.8, 0.66], [3.1, 0.4], [3.2, 0]], { seg: 12, rough: 0.16, stone: (j) => (j > 5 ? 0.15 : 1), colour: (y, a, j) => (j > 5 ? [116, 134, 82] : j < 2 ? DARK : j % 2 ? ROCK : mix(ROCK, DARK, 0.28)) }); m.round([[-0.6, 0.55], [0.3, 0.46], [1.1, 0.34], [1.3, 0]], { seg: 8, rough: 0.2, at: [1.45, 0, 0.55], colour: () => mix(ROCK, DARK, 0.3) }); return { high: 3.2 };
  },
};

let puffy = null; const puff = () => (puffy ||= new THREE.IcosahedronGeometry(1, 1));

// their colours, with the cracks and faces of bare rock over them where they are stone (see rockFace)
//   stone −1: still water, −2: water that falls (see waterLook)
function stony(waters) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), none = { value: new THREE.Vector3() };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { crags: { value: rockTile() }, seatWide: none, seatFine: none }, waters, { waveDot: { value: 1e6 }, waveWide: none, waveFine: none });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float stone; varying float vStone; varying vec3 vAt, vLie, vOwn;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvOwn = position; vAt = position * length(modelMatrix[2].xyz); vLie = normal; vStone = stone;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt, vOwn; varying float vStone;\n${ROCK_PARS}\n${WAVE_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nif (vStone > .02) { float light, broad; vec4 r = rockFace(vAt, dFdx(vAt), dFdy(vAt), normalize(vLie), length(vViewPosition), light, broad); diffuseColor.rgb *= clamp(1. + (light * 1.7 + r.w * .7) * vStone, .25, 1.9); rockBy = vStone; rockLean = r.xyz * 1.7; }
float wet = step(vStone, -.5), falls = step(vStone, -1.5);
if (falls > .5) { // streaks and drops, all on their way down
  float t = waveTime * .45, a = texture2D(waveTile, vec2(vOwn.x * 1.7, vOwn.y * .32 + t)).r, b = texture2D(waveTile, vec2(vOwn.x * 4.3 + .4, vOwn.y * .8 + t * 2.1)).r, over = smoothstep(.75, 1., abs(normalize(cross(dFdx(vAt), dFdy(vAt))).y));
  waveFoam = smoothstep(.75, 1.25, a + b * .8 + (1. - vOwn.y) * .22) * (1. - over * .9); diffuseColor.rgb = mix(mix(diffuseColor.rgb * .75, vec3(.1, .27, .36), .55), vec3(.86, .92, .95), waveFoam); waveLean = vec3(a - .5, 0., b - .5) * .6;
} else if (wet > .5) { diffuseColor.rgb = waterHue(diffuseColor.rgb, vAt.xz, length(vViewPosition), 1e4, .7); waveLean *= .3; } // (a pond has no swell)`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor - rockBy * (.14 + dot(rockLean, rockLean) * .1), .3, 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${ROCK_NORMAL}\nnormal = normalize(normal - (viewMatrix * vec4(waveLean, 0.)).xyz * wet);`)
      .replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0\nif (wet > .5) outgoingLight = waterShine(outgoingLight, normal, normalize(vViewPosition), directionalLights[0].direction, directionalLights[0].color);\n#endif\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'landform'; return mat;
}

/** One landform: { solid, glow (or null), puffs, high }, with a radius of about 1 */
export function shapeLandform(type, state, soil = [120, 140, 84], q = 7) {
  const m = maker(q), glow = maker(q + 3), made = (BUILD[type] || BUILD.hill)(m, soil, state, glow, q), g = glow.geometry(), shines = g.attributes.position.count > 0; if (!shines) g.dispose(); return { solid: m.geometry(), glow: shines ? g : null, puffs: made.puffs || [], high: made.high };
}

// near: the map seen close up (see closeUp) · group: where to draw
// list: [{ id, type, state, size, at: {x, z}, soil: [r, g, b] }]
export function createLandforms({ near, group: to, list }) {
  const m = near.metre, real = near.real, all = new Map(), group = new THREE.Group(); group.name = 'landforms'; to.add(group);
  const rock = stony(near.waters), hot = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), M = new THREE.Matrix4(), v = new THREE.Vector3(), turn = new THREE.Quaternion(), big = new THREE.Vector3();
  // how large it is drawn: between a sign and its true size, as the trees are
  const sizeOf = (c, grow) => { const true1 = c.shape.across * m * c.size, sign = Math.max(true1, c.shape.sign * c.size), k = real < 1 ? Math.max(0, Math.min(1, Math.log(grow) / Math.log(real))) : 1; return sign ** (1 - k) * true1 ** k; };
  for (const { id, type, state, size = 1, at, soil } of list) {
    const shape = SHAPES[type] || SHAPES.hill, made = shapeLandform(type, state, soil, seedOf(id)), g = new THREE.Group(), body = new THREE.Mesh(made.solid, rock); body.castShadow = !shape.flat; body.receiveShadow = true; body.userData.landform = id; g.add(body); if (made.glow) g.add(new THREE.Mesh(made.glow, hot));
    g.matrixAutoUpdate = false; const puffs = made.puffs.map((p) => { const mat = p.shine ? new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...p.colour.map((n) => n / 255), THREE.SRGBColorSpace) }) : new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...p.colour.map((n) => n / 255), THREE.SRGBColorSpace), roughness: 1, transparent: true, opacity: 0.62, depthWrite: false }), mesh = new THREE.InstancedMesh(puff(), mat, p.n); mesh.frustumCulled = false; g.add(mesh); return { p, mesh }; });
    group.add(g); all.set(id, { id, type, shape, size, x: at.x, z: at.z, g, body, puffs, high: made.high, made, yaw: null, y: null, s: 0, q: seedOf(id) });
  }
  // where its foot is, and which way is downhill (looked up again when it has changed size, or the land its shape)
  const settle = (c) => {
    const h = (a, r) => near.heightHere(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r), here = near.heightHere(c.x, c.z); let y = here;
    c.lx = c.lz = 0; if (c.shape.flat || c.type === 'hill') { // it leans with the land it lies on
      const R = c.s * 0.8, hs = Array.from({ length: 8 }, (_, i) => h((i * Math.PI) / 4, R)); hs.forEach((v, i) => { c.lx += (v * Math.cos((i * Math.PI) / 4)) / (4 * R); c.lz += (v * Math.sin((i * Math.PI) / 4)) / (4 * R); }); y = hs.reduce((n, v) => n + v, here) / 9;
      let over = here - y; hs.forEach((v, i) => { over = Math.max(over, v - y - (c.lx * Math.cos((i * Math.PI) / 4) + c.lz * Math.sin((i * Math.PI) / 4)) * R); }); y += Math.max(0, Math.min((c.s * 0.12) / near.flat, over)) * (c.type === 'hill' ? 0.3 : 0.9);
    } c.y = Math.max(0, y);
    if (c.shape.face && c.yaw === null) { const R = (c.shape.across * c.size * near.metre) / 2; let low = Infinity; c.yaw = 0; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, n = h(a, R) + h(a, R * 1.8); if (n < low - 1e-6) { low = n; c.yaw = Math.PI / 2 - a; } } }
  };
  const api = {
    all, group,
    // true when one of them changed size
    place(fresh = false) {
      let any = false; for (const c of all.values()) { const s = sizeOf(c, near.grow), grown = Math.abs(s - c.s) > c.s * 1e-4; if (grown || fresh || c.flat !== near.flat) { if (fresh) c.yaw = null; c.s = s; c.flat = near.flat; settle(c); c.g.position.set(c.x, c.y, c.z); c.g.scale.set(s, s / near.flat, s); c.g.rotation.y = c.shape.face ? c.yaw : (c.q % 63) / 10; c.g.updateMatrix(); if (c.lx || c.lz) c.g.matrix.premultiply(M.set(1, 0, 0, 0, c.lx, 1, c.lz, -c.lx * c.x - c.lz * c.z, 0, 0, 1, 0, 0, 0, 0, 1)); any = true; } } return any;
    },
    // smoke, steam and spray, as they are at a moment
    stir(t, only = null) {
      for (const c of all.values()) { if (only && !only.has(c.id)) continue; for (const { p, mesh } of c.puffs) { for (let i = 0; i < p.n; i++) { const own = hash(i * 7.7 + c.q), k = (t * p.quick + i / p.n + own * 0.05) % 1, a = own * 6.283 + i * 2.4, out = (p.from || 0) * hash(i + 3) + p.wide * k, up = p.fall ? p.rise * 4 * k * (1 - k) * (0.6 + own * 0.6) : p.rise * k ** 0.85; v.set(p.at[0] + Math.cos(a) * out + (p.fall ? 0 : k * k * p.wide * 0.9), p.at[1] + up, p.at[2] + Math.sin(a) * out); big.setScalar(p.size * (p.fall ? 1 - k * 0.5 : 0.45 + k * 1.1) * Math.min(1, k * 9) * Math.min(1, (1 - k) * 3.5)); mesh.setMatrixAt(i, M.compose(v, turn, big)); } mesh.instanceMatrix.needsUpdate = true; } }
    },
    // those whose smoke is worth moving, seen from here · pixel: pixels in a unit at a distance of 1
    lively(eye, pixel) { const on = new Set(); for (const c of all.values()) if ((c.puffs.length || WET.has(c.type)) && (c.s * pixel) / Math.max(1e-9, Math.hypot(c.x - eye.x, c.y * near.flat - eye.y, c.z - eye.z)) > LIVELY) on.add(c.id); return on; },
    top: (id) => { const c = all.get(id); return c && { x: c.x, y: c.y * near.flat + c.high * c.s, z: c.z, big: Math.max(1, c.high) * c.s }; },
    // the ground they take up, at a given size of the trees
    cover: (grow) => [...all.values()].map((c) => ({ x: c.x, z: c.z, r: sizeOf(c, grow) * (c.type === 'hill' ? 0 : c.shape.flat ? 1.3 : 1.08) })).filter((c) => c.r),
    // out of the way of someone walking
    pushed(x, z) { for (const c of all.values()) { const r = c.shape.solid * c.s, d = Math.hypot(x - c.x, z - c.z); if (r && d < r && d > 1e-9) return { x: c.x + ((x - c.x) / d) * r, z: c.z + ((z - c.z) / d) * r }; } return null; },
    hit(ray) { if (!group.visible) return null; const h = ray.intersectObjects([...all.values()].map((c) => c.body), false)[0]; return h && { id: h.object.userData.landform, distance: h.distance }; },
    dispose() { to.remove(group); rock.dispose(); hot.dispose(); all.forEach((c) => { c.made.solid.dispose(); c.made.glow?.dispose(); c.puffs.forEach(({ mesh }) => { mesh.material.dispose(); mesh.dispose(); }); }); },
  };
  api.place(true); api.stir(3); return api;
}
