import { planDefaults } from '@/lib/room/planLook';

// What every kind of fence looks like, written once. Rooms and the 3D map build it (lib/room/fenceMesh.js) and the
// pickers draw it small, so they always agree.
// A fence is a wall whose style is { dash: 'fence', fence: its kind, fh: its height in metres, color }.
//   high: its usual height · thick: how deep it is, metres · col: its usual colour · mat: what it is mostly made of · flat: how the 2D plan draws it
//   where it stands (`at`): { home: the kind of building, inner: it only divides one open-air room from another, up: it is upstairs, round a balcony or a roof, roofed: it is the side of a covered walk or a hall, to be looked over }
// The first is what a courtyard has until another is chosen: a wall like the building's own, with battlements round a castle.
export const FENCES = [
  { key: '', label: 'Like the building', high: 1.7, thick: 0.44, col: '#b8ae9d', mat: 'outside', flat: 'wall', ink: '#5b5246' },
  { key: 'rail', label: 'Post and rail', high: 1.2, thick: 0.1, col: '#7a5a3a', mat: 'wood', flat: 'posts' },
  { key: 'picket', label: 'Picket', high: 1.05, thick: 0.1, col: '#efeae0', mat: 'wood', flat: 'ticks', ink: '#8d8778' },
  { key: 'cross', label: 'Crossed rails', high: 1.3, thick: 0.1, col: '#6f4e31', mat: 'wood', flat: 'posts' },
  { key: 'stable', label: 'Stable rails', high: 1.5, thick: 0.18, col: '#7d5a38', mat: 'wood', flat: 'posts' },
  { key: 'stall', label: 'Horse stall', high: 2.1, thick: 0.16, col: '#80593a', mat: 'wood', flat: 'solid' },
  { key: 'corral', label: 'Round-pole corral', high: 1.5, thick: 0.2, col: '#8c6d4c', mat: 'bark', flat: 'posts' },
  { key: 'board', label: 'Tall boards', high: 1.9, thick: 0.12, col: '#8a6a48', mat: 'wood', flat: 'solid' },
  { key: 'lattice', label: 'Garden trellis', high: 1.7, thick: 0.1, col: '#9a7a54', mat: 'wood', flat: 'ticks' },
  { key: 'wattle', label: 'Woven wattle', high: 1.1, thick: 0.12, col: '#7d6142', mat: 'bark', flat: 'weave' },
  { key: 'palisade', label: 'Palisade of logs', high: 2.6, thick: 0.26, col: '#74563a', mat: 'bark', flat: 'dots' },
  { key: 'bamboo', label: 'Bamboo', high: 1.8, thick: 0.1, col: '#b8a25e', mat: 'cane', flat: 'dots', ink: '#8d7a3a' },
  { key: 'rope', label: 'Rope and posts', high: 1, thick: 0.12, col: '#6d5036', mat: 'wood', flat: 'rope' },
  { key: 'iron', label: 'Wrought iron', high: 1.6, thick: 0.08, col: '#2f3134', mat: 'iron', flat: 'ticks' },
  { key: 'drystone', label: 'Dry-stone wall', high: 1.2, thick: 0.5, col: '#9b958a', mat: 'rubble', flat: 'wall' },
  { key: 'brick', label: 'Low brick wall', high: 1.3, thick: 0.36, col: '#a2563f', mat: 'brick', flat: 'wall' },
  { key: 'balustrade', label: 'Stone balustrade', high: 1, thick: 0.34, col: '#cfc7b6', mat: 'stone', flat: 'wall', ink: '#8f8776' },
  { key: 'fitted', label: 'Fitted stone (Inca)', high: 1.6, thick: 0.5, col: '#a8a297', mat: 'fitted', flat: 'wall' },
  { key: 'chevron', label: 'Chevron stonework (Great Zimbabwe)', high: 2.2, thick: 0.6, col: '#a39884', mat: 'chevron', flat: 'wall' },
  { key: 'adobe', label: 'Adobe wall (Pueblo and Sahel)', high: 1.8, thick: 0.45, col: '#bd9068', mat: 'adobe', flat: 'wall' },
  { key: 'tiled', label: 'Tile-topped garden wall (China)', high: 2.1, thick: 0.4, col: '#ece6d8', mat: 'stone', flat: 'wall', ink: '#8f8776' },
  { key: 'jali', label: 'Pierced stone screen (India)', high: 1.5, thick: 0.2, col: '#cf9f78', mat: 'stone', flat: 'ticks', ink: '#8d6244' },
  { key: 'yotsume', label: 'Open bamboo lattice (Japan)', high: 1.2, thick: 0.1, col: '#c0a765', mat: 'cane', flat: 'ticks', ink: '#8d7a3a' },
  { key: 'quay', label: 'Edge of a dock, with mooring posts', high: 0.85, thick: 0.22, col: '#6a4c30', mat: 'wood', flat: 'posts' },
  { key: 'quaystone', label: 'Stone edge of a quay', high: 0.4, thick: 0.5, col: '#b3aa9a', mat: 'stone', flat: 'wall', ink: '#8f8776' },
  { key: 'hedge', label: 'Clipped hedge', high: 1.4, thick: 0.6, col: '#4f7d3a', mat: 'leaf', flat: 'hedge' },
  { key: 'lightrail', label: 'Rails of light (sci-fi)', high: 1.05, thick: 0.1, col: '#2fd3f7', mat: 'lumen', flat: 'posts', sci: true },
  { key: 'glassrail', label: 'Glass panels, lit along the top (sci-fi)', high: 1.05, thick: 0.1, col: '#2fd3f7', mat: 'lumen', flat: 'solid', sci: true },
  { key: 'forcefield', label: 'Force field (sci-fi)', high: 1.15, thick: 0.14, col: '#4fcfff', mat: 'field', flat: 'rope', sci: true },
  { key: 'deckrail', label: 'Spaceship deck rail (sci-fi)', high: 1.05, thick: 0.1, col: '#8b97a3', mat: 'steel', flat: 'posts', sci: true },
  { key: 'meshrail', label: 'Metal mesh panels (sci-fi)', high: 1.1, thick: 0.08, col: '#7d8893', mat: 'steel', flat: 'ticks', sci: true },
  { key: 'barrier', label: 'Striped safety barrier (sci-fi)', high: 1, thick: 0.14, col: '#f2b51d', mat: 'hazard', flat: 'solid', sci: true },
];
const SCI = new Set(FENCES.filter((f) => f.sci).map((f) => f.key));
// what lets light through or gives it, which is painted differently from the rest
export const FENCE_LIT = new Set(['lumen', 'field', 'alarm']), FENCE_CLEAR = new Set(['pane', 'field']);
// What the outside of a wall, or a courtyard's wall, can be made of instead of what the building is: [key, label, colour]
export const OUTER_WALLS = [['stone', 'Stone blocks', '#b3ab9e'], ['brick', 'Brick', '#a2563f'], ['concrete', 'Concrete', '#aaa8a2'], ['stucco', 'Stucco', '#dccbb0'], ['plaster', 'Plaster', '#e3dac6'], ['planks', 'Planks', '#9c7850'], ['logs', 'Logs', '#84613f'], ['rock', 'Rough rock', '#a0978a'], ['fitted', 'Fitted stone (Inca)', '#a8a297'], ['chevron', 'Chevron stonework (Great Zimbabwe)', '#a39884'], ['adobe', 'Adobe (Pueblo and Sahel)', '#bd9068'], ['painted', 'Painted bands (southern Africa)', '#d8c4a2'], ['starred', 'Star tiles (Morocco)', '#8fbcbc']];
export const outerOf = (style) => OUTER_WALLS.find(([k]) => k === style?.outer) || null;
export const FENCE_MIN = 0.4, FENCE_MAX = 5;
const PLAIN = new Set(['#6b4a2b', '#2d2722']); // the colours a fence or a wall starts with: nobody chose them
export const isFence = (style) => style?.dash === 'fence';
export const fenceOf = (style) => FENCES.find((f) => f.key === style?.fence) || FENCES[0];
const FORTS = new Set(['castle', 'tower', 'dungeon']), STONE = new Set([...FORTS, 'temple']);
export const stoneHome = (home) => STONE.has(home);
export const stoneWall = (style, at) => (outerOf(style) ? ['stone', 'rock', 'fitted', 'chevron', 'adobe', 'concrete'].includes(style.outer) : stoneHome(at?.home));
export const fenceUsual = (style, at = {}) => { const f = fenceOf(style); return f.key ? f.high : at.inner ? 0.9 : at.up || at.roofed ? 1.1 : FORTS.has(at.home) ? 2.6 : f.high; };
export const fenceHigh = (style, at) => Math.max(FENCE_MIN, Math.min(FENCE_MAX, Number(style?.fh) || fenceUsual(style, at)));
export const fenceOwn = (style) => (/^#[0-9a-f]{6}$/i.test(style?.color || '') && !PLAIN.has(style.color.toLowerCase()) ? style.color : ''); // a colour somebody chose
const paler = (hex) => { const n = parseInt(hex.slice(1), 16); return `#${[16, 8, 0].map((s) => { const v = (n >> s) & 255; return Math.round(v + (255 - v) * 0.1).toString(16).padStart(2, '0'); }).join('')}`; };
export const fenceColour = (style, at) => { const f = fenceOf(style); return fenceOwn(style) || (!f.key && outerOf(style)?.[2]) || (!f.key && at?.home ? paler(planDefaults(at.home).walls) : f.col); }; // (the building's walls from outside)

const lerp = (a, b, t) => a + (b - a) * t;
// the same uneven number each time for the same place
const odd = (i, k = 1) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

// A stretch of fence `len` metres long and `h` high, from the ground up.
// → parts: { m: material, … }   u: metres along it · y: up · z: out from its middle
//   { t: 'box', u, y, z, w, h, d, r } (y: its middle) · { t: 'bar', a: [u, y], b: [u, y], w, d, z } · { t: 'pale', u, w, h, d, z, tip } a board with a point
//   { t: 'post', u, z, y0, y1, r, r1 } round · { t: 'ball', u, y, z, r } · { t: 'line', pts: [[u, y, z]…], r } · { t: 'turned', u, y0, y1, r } · { t: 'run', u0, u1, y0, y1, d, d1 } a wall · { t: 'hedge', u0, u1, h, d }
//   coarse: fewer pieces, for far away
export function fenceParts(style, len, h, { coarse = false, gate = false, at = {} } = {}) {
  const f = fenceOf(style), M = f.mat, out = [], add = (t, m, p) => out.push({ t, m, ...p }), wide = coarse ? 1.7 : 1;
  const box = (m, u, y, z, w, hh, d, r = 0.01) => add('box', m, { u, y, z, w, h: hh, d, r }), bar = (m, a, b, w, d, z = 0) => add('bar', m, { a, b, w, d, z });
  const along = (gap, fn, from = 0, to = len) => { const n = Math.max(1, Math.round((to - from) / gap)); for (let i = 0; i <= n; i++) fn(lerp(from, to, i / n), i, n); return n; };
  const posts = (gap, w, high = h, cap = 0, m = M) => { if (!gate) along(gap, (u) => { box(m, u, high / 2, 0, w, high, w, 0.012); if (cap) box(m, u, high + 0.015, 0, w + cap, 0.03, w + cap, 0.008); }); };
  const between = (gap, fn) => { const n = Math.max(1, Math.round(len / gap)); for (let i = 0; i < n; i++) fn((i / n) * len, ((i + 1) / n) * len, i); };
  if (len < 0.03) return out;
  if (!f.key) {
    const forts = FORTS.has(at.home) && h > 1.5, top = forts ? h - 0.42 : h - 0.1, d = f.thick; add('run', M, { u0: 0, u1: len, y0: 0, y1: top, d, d1: d });
    if (forts) { const n = Math.max(1, Math.round(len / 0.95)); for (let i = 0; i < n; i++) box(M, ((i + 0.5) / n) * len, top + 0.21, 0, (len / n) * 0.56, 0.42, d, 0); } else add('run', stoneWall(style, at) ? M : 'cap', { u0: 0, u1: len, y0: top, y1: h, d: d + 0.1, d1: d + 0.04 });
  } else if (f.key === 'picket') {
    posts(1.9, 0.09, h * 0.94); for (const k of [0.24, 0.72]) bar(M, [0, h * k], [len, h * k], 0.08, 0.03, -0.012);
    const n = Math.max(1, Math.round(len / (0.13 * wide))); for (let i = 0; i < n; i++) add('pale', M, { u: ((i + 0.5) / n) * len, w: 0.078 * wide, h, d: 0.022, z: 0.018, tip: 0.07 });
  } else if (f.key === 'cross') {
    posts(1.9, 0.11, h, 0.03); for (const k of [0.13, 0.87]) bar(M, [0, h * k], [len, h * k], 0.09, 0.04); between(1.9, (a, b) => { bar(M, [a, h * 0.15], [b, h * 0.85], 0.075, 0.03, 0.012); bar(M, [a, h * 0.85], [b, h * 0.15], 0.075, 0.03, -0.014); });
  } else if (f.key === 'stable') {
    posts(2.1, 0.16, h + 0.06, 0.03); const n = Math.max(3, Math.round(h / 0.36)); for (let i = 0; i < n; i++) bar(M, [0, h * ((i + 0.72) / n)], [len, h * ((i + 0.72) / n)], 0.17, 0.045, 0.012); bar(M, [0, h - 0.01], [len, h - 0.01], 0.05, 0.15);
  } else if (f.key === 'stall') {
    const mid = h * 0.6; posts(2.4, 0.15, h + 0.04, 0.03); const rows = Math.max(2, Math.round(mid / 0.2)); for (let i = 0; i < rows; i++) bar(M, [0, 0.03 + (mid - 0.03) * ((i + 0.5) / rows)], [len, 0.03 + (mid - 0.03) * ((i + 0.5) / rows)], (mid - 0.03) / rows - 0.012, 0.05 + (i % 2) * 0.006);
    for (const y of [mid + 0.03, h - 0.05]) bar(M, [0, y], [len, y], 0.09, 0.09); const n = Math.max(1, Math.round(len / (0.1 * wide))); for (let i = 0; i < n; i++) add('post', 'iron', { u: ((i + 0.5) / n) * len, z: 0, y0: mid + 0.05, y1: h - 0.07, r: 0.01 * wide, r1: 0.01 * wide });
  } else if (f.key === 'corral') {
    if (!gate) along(2.2, (u) => add('post', M, { u, z: -0.05, y0: 0, y1: h + 0.1, r: 0.085, r1: 0.075 })); const n = Math.max(2, Math.round(h / 0.42)); for (let i = 0; i < n; i++) { const y = h * ((i + 0.75) / n), bend = (odd(i) - 0.5) * 0.05; add('line', M, { pts: [[0, y, 0.05], [len * 0.35, y + bend, 0.055], [len * 0.7, y - bend, 0.045], [len, y, 0.05]], r: 0.052, odd: i % 3 }); }
  } else if (f.key === 'board') {
    posts(2.2, 0.1, h + 0.04); for (const k of [0.16, 0.84]) bar(M, [0, h * k], [len, h * k], 0.09, 0.04, -0.03);
    const n = Math.max(1, Math.round(len / (0.165 * wide))), w = len / n; for (let i = 0; i < n; i++) { const hh = h - 0.03 - odd(i) * 0.035; box(M, (i + 0.5) * w, hh / 2 + 0.03, 0.005 + (i % 2) * 0.012, w + 0.012, hh - 0.03, 0.022, 0.005); }
  } else if (f.key === 'lattice') {
    posts(1.8, 0.09, h + 0.06, 0.03); const lo = 0.1, hi = h - 0.04; for (const y of [lo, hi]) bar(M, [0, y], [len, y], 0.07, 0.045);
    const step = 0.2 * wide, rise = hi - lo; for (const s of [1, -1]) for (let c = -Math.ceil(rise / step); c * step < len; c++) { // slats at 45°, as far as the frame
      const x0 = c * step, a = Math.max(0, x0), b = Math.min(len, x0 + rise); if (b - a < 0.03) continue; const y = (x) => (s > 0 ? lo + (x - x0) : hi - (x - x0)); bar(M, [a, y(a)], [b, y(b)], 0.028, 0.01, s * 0.007); }
  } else if (f.key === 'wattle') {
    const n = Math.max(1, Math.round(len / 0.38)); for (let i = 0; i <= n; i++) add('post', 'bark', { u: (i / n) * len, z: 0, y0: 0, y1: h + 0.06 + odd(i) * 0.08, r: 0.028, r1: 0.02 });
    const rows = Math.max(3, Math.round(h / (coarse ? 0.17 : 0.062))), r = (h / rows) * 0.52; for (let k = 0; k < rows; k++) { const pts = [], y = (k + 0.5) * (h / rows); for (let i = 0; i <= n; i++) { const side = (i + k) % 2 ? 1 : -1; pts.push([(i / n) * len, y + (odd(i, k + 2) - 0.5) * 0.02, side * (0.024 + r)]); } if (n === 1) pts.splice(1, 0, [len / 2, y, 0]); add('line', 'bark', { pts, r, odd: k % 3 }); }
  } else if (f.key === 'palisade') {
    const n = Math.max(1, Math.round(len / 0.215)), r = (len / n) * 0.53; for (let i = 0; i < n; i++) { const top = h - 0.24 - odd(i) * 0.16; add('post', 'bark', { u: ((i + 0.5) / n) * len, z: (odd(i, 3) - 0.5) * 0.03, y0: 0, y1: top, r: r * 1.04, r1: r * 0.96, tip: 0.26 }); }
    for (const k of [0.28, 0.68]) bar('bark', [0, h * k], [len, h * k], 0.1, 0.07, -r - 0.02);
  } else if (f.key === 'bamboo') {
    const n = Math.max(1, Math.round(len / (0.052 * wide))); for (let i = 0; i < n; i++) add('post', 'cane', { u: ((i + 0.5) / n) * len, z: 0, y0: 0, y1: h - odd(i) * 0.12, r: (len / n) * 0.48, r1: (len / n) * 0.44 });
    for (const k of [0.22, 0.78]) for (const s of [-1, 1]) add('line', 'cane', { pts: [[0, h * k, s * 0.04], [len / 2, h * k, s * 0.04], [len, h * k, s * 0.04]], r: 0.02 });
    if (!coarse) along(0.42, (u) => { for (const k of [0.22, 0.78]) box('rope', u, h * k, 0, 0.022, 0.055, 0.13, 0.004); });
  } else if (f.key === 'rope') {
    const gap = 1.7; along(gap, (u) => { if (gate) return; add('post', M, { u, z: 0, y0: 0, y1: h, r: 0.055, r1: 0.05 }); add('ball', M, { u, y: h + 0.02, z: 0, r: 0.062 }); });
    const n = Math.max(1, Math.round(len / gap)); for (const k of [0.45, 0.86]) for (let i = 0; i < n; i++) { const a = (i / n) * len, b = ((i + 1) / n) * len, dip = Math.min(0.16, (b - a) * 0.09); add('line', 'rope', { pts: Array.from({ length: 7 }, (_, j) => { const t = j / 6; return [lerp(a, b, t), h * k - dip * 4 * t * (1 - t), 0]; }), r: 0.02 }); }
  } else if (f.key === 'iron') {
    posts(2.4, 0.055, h * 0.98); if (!gate) along(2.4, (u) => add('ball', 'iron', { u, y: h + 0.02, z: 0, r: 0.048 })); for (const y of [0.12, h * 0.8, h * 0.88]) bar('iron', [0, y], [len, y], 0.03, 0.014);
    const n = Math.max(1, Math.round(len / (0.125 * wide))); for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n) * len; add('post', 'iron', { u, z: 0, y0: 0.06, y1: h - 0.1, r: 0.0095 * wide, r1: 0.0095 * wide, tip: 0.1, flare: 2.3 }); }
  } else if (f.key === 'drystone') {
    add('run', 'rubble', { u0: 0, u1: len, y0: 0, y1: h - 0.14, d: 0.5, d1: 0.36 }); const n = Math.max(1, Math.round(len / (0.15 * wide))); for (let i = 0; i < n; i++) box('rubble', ((i + 0.5) / n) * len, h - 0.075 + (odd(i) - 0.5) * 0.04, (odd(i, 5) - 0.5) * 0.04, (len / n) * (0.86 + odd(i, 2) * 0.16), 0.17 + odd(i, 4) * 0.05, 0.36, 0.03); // stones stood on edge along the top
  } else if (f.key === 'brick') {
    add('run', 'brick', { u0: 0, u1: len, y0: 0, y1: h - 0.18, d: 0.22, d1: 0.22 }); add('run', 'cap', { u0: 0, u1: len, y0: h - 0.18, y1: h - 0.1, d: 0.3, d1: 0.27 });
    along(3, (u) => { box('brick', u, (h - 0.06) / 2, 0, 0.36, h - 0.06, 0.36, 0.006); box('cap', u, h - 0.03, 0, 0.44, 0.07, 0.44, 0.015); });
  } else if (f.key === 'balustrade') {
    add('run', 'stone', { u0: 0, u1: len, y0: 0, y1: 0.13, d: 0.3, d1: 0.28 }); add('run', 'stone', { u0: 0, u1: len, y0: h - 0.13, y1: h, d: 0.27, d1: 0.3 });
    const n = along(2.6, (u) => { box('stone', u, h / 2, 0, 0.34, h, 0.32, 0.012); box('stone', u, h + 0.03, 0, 0.42, 0.07, 0.4, 0.015); }), room = len / n - 0.34, m = Math.max(1, Math.round(room / (0.23 * wide))); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if (room > 0.12) add('turned', 'stone', { u: (i / n) * len + 0.17 + ((j + 0.5) / m) * room, y0: 0.13, y1: h - 0.13, r: Math.min(0.085, (room / m) * 0.42) });
  } else if (f.key === 'fitted' || f.key === 'chevron' || f.key === 'adobe') {
    const d = f.thick, mud = f.key === 'adobe'; add('run', M, { u0: 0, u1: len, y0: 0, y1: h - (mud ? 0.12 : 0.16), d, d1: d * (mud ? 0.86 : 0.74) }); if (mud) add('run', M, { u0: 0, u1: len, y0: h - 0.12, y1: h, d: d * 0.86, d1: d * 0.5 }); else if (f.key === 'fitted') add('run', M, { u0: 0, u1: len, y0: h - 0.16, y1: h, d: d * 0.8, d1: d * 0.72 }); else { add('run', M, { u0: 0, u1: len, y0: h - 0.16, y1: h, d: d * 0.74, d1: d * 0.72 }); if (!gate) along(2.8, (u) => add('post', M, { u, z: 0, y0: h - 0.02, y1: h + 0.55, r: 0.11, r1: 0.05 })); } // slender stones stand on top of it
  } else if (f.key === 'tiled') {
    add('run', 'plinthstone', { u0: 0, u1: len, y0: 0, y1: 0.28, d: 0.4, d1: 0.38 }); add('run', M, { u0: 0, u1: len, y0: 0.28, y1: h - 0.34, d: 0.3, d1: 0.3 }); add('run', 'glazed', { u0: 0, u1: len, y0: h - 0.34, y1: h - 0.26, d: 0.36, d1: 0.62 }); add('run', 'glazed', { u0: 0, u1: len, y0: h - 0.26, y1: h - 0.04, d: 0.68, d1: 0.12 }); add('line', 'glazed', { pts: [[0, h - 0.03, 0], [len / 2, h - 0.03, 0], [len, h - 0.03, 0]], r: 0.06 });
    if (!coarse) along(0.17, (u) => { for (const s of [-1, 1]) add('line', 'glazed', { pts: [[u, h - 0.05, s * 0.06], [u, h - 0.13, s * 0.2], [u, h - 0.25, s * 0.35]], r: 0.026 }); });
  } else if (f.key === 'jali') {
    posts(1.6, 0.2, h + 0.02, 0.05); bar(M, [0, 0.09], [len, 0.09], 0.18, 0.18); bar(M, [0, h - 0.06], [len, h - 0.06], 0.12, 0.16); const lo = 0.18, hi = h - 0.12, nx = Math.max(2, Math.round(len / (0.24 * wide))), ny = Math.max(2, Math.round((hi - lo) / (0.24 * wide))), W = len / nx, H = (hi - lo) / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const c = [(i + 0.5) * W, lo + (j + 0.5) * H], P = [[0, 0.5], [0.5, 0], [0, -0.5], [-0.5, 0]].map(([a, b]) => [c[0] + a * W, c[1] + b * H]); P.forEach((p, k) => bar(M, p, P[(k + 1) % 4], 0.034 * wide, 0.05)); if (!coarse) for (const [a, b] of [[1, 0], [0, 1]]) bar(M, [c[0] - a * W * 0.28, c[1] - b * H * 0.28], [c[0] + a * W * 0.28, c[1] + b * H * 0.28], 0.028, 0.045); }
  } else if (f.key === 'yotsume') {
    if (!gate) along(1.7, (u) => add('post', 'wood', { u, z: 0, y0: 0, y1: h + 0.04, r: 0.05, r1: 0.046 })); for (const k of [0.2, 0.46, 0.72, 0.92]) add('line', M, { pts: [[0, h * k, 0], [len / 2, h * k, 0], [len, h * k, 0]], r: 0.017 * wide }); const n = Math.max(1, Math.round(len / (0.26 * wide))); for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n) * len, s = i % 2 ? 1 : -1; add('post', M, { u, z: s * 0.034, y0: 0, y1: h - (i % 2) * 0.07, r: 0.018 * wide, r1: 0.016 * wide }); if (!coarse) for (const k of [0.2, 0.46, 0.72]) box('rope', u, h * k, s * 0.012, 0.03, 0.05, 0.085, 0.004); }
  } else if (f.key === 'quay') {
    bar(M, [0, 0.085], [len, 0.085], 0.17, 0.2); if (!gate) along(4.8, (u) => { add('post', M, { u, z: 0, y0: 0, y1: h, r: 0.13, r1: 0.122 }); add('post', M, { u, z: 0, y0: h, y1: h + 0.03, r: 0.122, r1: 0.085 }); });
  } else if (f.key === 'quaystone') {
    add('run', M, { u0: 0, u1: len, y0: 0, y1: 0.1, d: 0.5, d1: 0.46 }); if (!gate) along(6, (u, i, n) => { if (!i || i === n) return; add('post', 'iron', { u, z: 0, y0: 0.1, y1: h - 0.02, r: 0.14, r1: 0.1 }); add('post', 'iron', { u, z: 0, y0: h - 0.02, y1: h + 0.08, r: 0.12, r1: 0.17 }); });
  } else if (f.key === 'hedge') add('hedge', 'leaf', { u0: 0, u1: len, h, d: f.thick });
  else if (f.key === 'lightrail') { // steel posts, a hand rail with light under it, and two lines of light
    posts(1.3, 0.05, h - 0.03, 0, 'steel'); bar('steel', [0, h - 0.02], [len, h - 0.02], 0.04, 0.075); bar(M, [0, h - 0.047], [len, h - 0.047], 0.014, 0.04); for (const k of [0.36, 0.64]) bar(M, [0, h * k], [len, h * k], 0.016 * wide, 0.016 * wide); bar('steel', [0, 0.09], [len, 0.09], 0.05, 0.03);
  } else if (f.key === 'glassrail') {
    bar('steel', [0, 0.05], [len, 0.05], 0.1, 0.06); bar(M, [0, 0.105], [len, 0.105], 0.012, 0.03); bar('steel', [0, h - 0.015], [len, h - 0.015], 0.03, 0.06); bar(M, [0, h - 0.036], [len, h - 0.036], 0.012, 0.036);
    between(1.15, (a, b) => { const g = Math.min(0.02, (b - a) * 0.1); add('run', 'pane', { u0: a + g, u1: b - g, y0: 0.1, y1: h - 0.04, d: 0.014, d1: 0.014 }); }); if (!gate) for (const u of [0.025, len - 0.025]) box('steel', u, h / 2, 0, 0.04, h, 0.05, 0.006);
  } else if (f.key === 'forcefield') {
    const n = gate ? 0 : along(1.9, (u) => { box('steel', u, h / 2, 0, 0.1, h, 0.12, 0.015); for (const s of [-1, 1]) box('lumen', u, h * 0.52, s * 0.0605, 0.022, h * 0.7, 0.004, 0); box('lumen', u, h + 0.008, 0, 0.06, 0.016, 0.07, 0); }), m = n || 1;
    for (let i = 0; i < m; i++) { const a = (i / m) * len + (gate ? 0 : 0.05), b = ((i + 1) / m) * len - (gate ? 0 : 0.05); if (b - a < 0.03) continue; add('run', 'field', { u0: a, u1: b, y0: 0.08, y1: h - 0.06, d: 0.01, d1: 0.01 }); for (const y of [0.08, h - 0.06]) bar('lumen', [a, y], [b, y], 0.014, 0.014); if (!coarse) for (const k of [0.3, 0.5, 0.7]) bar('lumen', [a, h * k], [b, h * k], 0.004, 0.006); }
  } else if (f.key === 'deckrail') {
    if (!gate) along(1.4, (u) => { add('post', M, { u, z: 0, y0: 0, y1: h - 0.02, r: 0.024, r1: 0.024 }); add('post', M, { u, z: 0, y0: 0, y1: 0.03, r: 0.055, r1: 0.045 }); }); for (const [k, r] of [[0.36, 0.014], [0.66, 0.014], [1, 0.026]]) add('line', M, { pts: [0, 0.25, 0.5, 0.75, 1].map((t) => [t * len, h * k - r, 0]), r: r * (coarse ? 1.3 : 1) }); bar(M, [0, 0.09], [len, 0.09], 0.11, 0.01, 0.026);
  } else if (f.key === 'meshrail') {
    posts(1.6, 0.05, h); const lo = 0.08, hi = h - 0.03; for (const y of [lo, hi]) bar(M, [0, y], [len, y], 0.045, 0.045); const step = 0.11 * wide * (coarse ? 1.6 : 1), rise = hi - lo;
    for (const s of [1, -1]) for (let c = -Math.ceil(rise / step); c * step < len; c++) { const x0 = c * step, a = Math.max(0, x0), b = Math.min(len, x0 + rise); if (b - a < 0.02) continue; const y = (x) => (s > 0 ? lo + (x - x0) : hi - (x - x0)); bar(M, [a, y(a)], [b, y(b)], 0.009 * wide, 0.007, s * 0.003); }
  } else if (f.key === 'barrier') {
    if (!gate) along(1.8, (u) => { box('dark', u, h / 2, -0.04, 0.09, h, 0.07, 0.01); box('dark', u, 0.03, 0, 0.16, 0.06, 0.34, 0.015); box('alarm', u, h + 0.03, -0.04, 0.07, 0.06, 0.07, 0.01); }); for (const k of [0.4, 0.82]) { bar(M, [0, h * k], [len, h * k], 0.2, 0.03, 0.012); const n = Math.max(1, Math.round(len / 0.32)), w = len / n; for (let i = 0; i < n; i++) { const c = (i + 0.5) * w, q = Math.min(0.1, w * 0.3); for (const s of [-1, 1]) bar('dark', [c - q, h * k - 0.07], [c + q, h * k + 0.07], 0.075, 0.003, 0.012 + s * 0.0165); } }
  } else { posts(1.7, 0.1); for (const k of [0.375, 0.79]) bar(M, [0, h * k], [len, h * k], 0.1, 0.035); }
  return out;
}

// The gate that stands in an opening of a fence `wide` metres across, and the posts beside it: { parts, posts: { m, w, h } }
export function fenceGate(style, wide, h) {
  const f = fenceOf(style), own = ['picket', 'iron', 'bamboo', 'lattice', 'board', 'wattle', 'palisade', 'stall', 'yotsume'].includes(f.key) || SCI.has(f.key), wood = ['rubble', 'brick', 'stone', 'leaf', 'outside', 'fitted', 'chevron', 'adobe'].includes(f.mat), m = own || !wood ? f.mat : 'gate', top = Math.min(h, 2.4);
  const parts = own ? fenceParts(f.key === 'palisade' ? { fence: 'board' } : style, wide, top - 0.06, { gate: true }) : [];
  if (!f.key && h > 1.3) parts.push(...fenceParts({ fence: 'board' }, wide, top - 0.3, { gate: true }).map((p) => ({ ...p, m: 'gate' })));
  else if (!own) { const ys = top > 1.6 ? [0.12, 0.36, 0.62, 0.88] : [0.25, 0.52, 0.8]; for (const k of ys) parts.push({ t: 'bar', m, a: [0, top * k], b: [wide, top * k], w: 0.09, d: 0.03, z: 0 }); parts.push({ t: 'bar', m, a: [0, top * ys[0]], b: [wide, top * ys[ys.length - 1]], w: 0.08, d: 0.03, z: 0.02 }); for (const u of [0.05, wide - 0.05]) parts.push({ t: 'box', m, u, y: top * 0.5, z: 0.02, w: 0.09, h: top * 0.78, d: 0.035, r: 0.005 }); }
  if (SCI.has(f.key)) return { parts, posts: { m: f.key === 'barrier' ? 'dark' : 'steel', w: 0.09, h: h + 0.06 } };
  return { parts, posts: { m: wood ? (f.key === 'brick' ? 'brick' : f.key === 'hedge' ? 'gate' : f.mat) : f.mat, w: f.key === 'iron' ? 0.08 : !f.key ? 0.56 : wood && f.key !== 'hedge' ? 0.36 : 0.14, h: h + (f.key === 'iron' ? 0.08 : 0.2) } };
}

// The colour of each of its materials
const FIXED = { rope: '#c2a878', cap: '#b9b2a4', gate: '#6f4e31', glazed: '#4c5b56', plinthstone: '#a39c90', wood: '#6b4e33', steel: '#8b97a3', pane: '#a9d4e6', dark: '#2b323b', alarm: '#ff3040' }; // (lumen, where it isn't the main thing, is lit in the fence's own colour)
export const fenceHue = (style, m, at) => (m === 'iron' && fenceOf(style).mat !== m ? '#3a3a3e' : m === fenceOf(style).mat ? '' : FIXED[m]) || fenceColour(style, at);

// Drawn small from the front, for the pickers. x(u), y(height) → pixels, k: pixels in a metre
export function drawFence(ctx, style, len, h, x, y, k, at) {
  const shade = (hex, t) => { const n = parseInt(hex.slice(1), 16), to = t > 0 ? 255 : 0, a = Math.abs(t); return `rgb(${[16, 8, 0].map((s) => { const v = (n >> s) & 255; return Math.round(v + (to - v) * a); }).join()})`; };
  const rect = (u, y0, w, y1, c, edge = true) => { ctx.fillStyle = c; ctx.fillRect(x(u - w / 2), y(y1), Math.max(0.8, w * k), (y1 - y0) * k); if (edge && w * k > 3) { ctx.strokeStyle = 'rgba(30,22,14,.45)'; ctx.lineWidth = 0.5; ctx.strokeRect(x(u - w / 2), y(y1), w * k, (y1 - y0) * k); } };
  for (const p of fenceParts(style, len, h, { coarse: k < 26, at })) {
    ctx.globalAlpha = FENCE_CLEAR.has(p.m) ? 0.4 : 1;
    const c = fenceHue(style, p.m, at), d = shade(c, -0.18);
    if (p.t === 'box') rect(p.u, p.y - p.h / 2, p.w, p.y + p.h / 2, p.z < 0 ? d : c);
    else if (p.t === 'bar' || p.t === 'line') { const pts = p.pts || [p.a, p.b]; ctx.strokeStyle = p.z < 0 || p.odd === 1 ? d : p.odd === 2 ? shade(c, 0.14) : c; ctx.lineWidth = Math.max(0.7, (p.w || p.r * 2) * k); ctx.beginPath(); pts.forEach(([u, v], i) => (i ? ctx.lineTo(x(u), y(v)) : ctx.moveTo(x(u), y(v)))); ctx.stroke(); }
    else if (p.t === 'pale') { ctx.fillStyle = c; ctx.strokeStyle = 'rgba(30,22,14,.55)'; ctx.lineWidth = 0.6; ctx.beginPath(); [[-1, 0.04], [-1, p.h - p.tip], [0, p.h], [1, p.h - p.tip], [1, 0.04]].forEach(([s, v], i) => (i ? ctx.lineTo(x(p.u + (s * p.w) / 2), y(v)) : ctx.moveTo(x(p.u + (s * p.w) / 2), y(v)))); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (p.t === 'post') { rect(p.u, p.y0, p.r * 2, p.y1, c); if (p.tip) { const r = p.r * (p.flare || 1); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x(p.u - r), y(p.y1)); ctx.lineTo(x(p.u), y(p.y1 + p.tip)); ctx.lineTo(x(p.u + r), y(p.y1)); ctx.fill(); } }
    else if (p.t === 'ball') { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x(p.u), y(p.y), p.r * k, 0, 7); ctx.fill(); }
    else if (p.t === 'turned') { ctx.fillStyle = c; ctx.strokeStyle = 'rgba(30,22,14,.45)'; ctx.lineWidth = 0.5; ctx.beginPath(); ctx.ellipse(x(p.u), y(lerp(p.y0, p.y1, 0.38)), p.r * k, (p.y1 - p.y0) * 0.36 * k, 0, 0, 7); ctx.fill(); ctx.stroke(); rect(p.u, p.y0, p.r, p.y1, c, false); }
    else if (p.t === 'run') { rect((p.u0 + p.u1) / 2, p.y0, p.u1 - p.u0, p.y1, c); if (p.y1 - p.y0 > 0.4 && (p.m !== 'outside' || stoneWall(style, at) || style.outer === 'brick')) { ctx.strokeStyle = shade(c, -0.35); ctx.lineWidth = 0.6; ctx.beginPath(); const row = p.m === 'brick' ? 0.13 : 0.2; for (let v = p.y0, i = 0; v < p.y1; v += row, i++) { ctx.moveTo(x(p.u0), y(v)); ctx.lineTo(x(p.u1), y(v)); for (let u = p.u0 + (i % 2 ? row : row * 2); u < p.u1; u += row * 2) { const w = p.m === 'brick' ? 0 : (odd(i, u) - 0.5) * row; ctx.moveTo(x(u + w), y(v)); ctx.lineTo(x(u + w), y(Math.min(p.y1, v + row))); } } ctx.stroke(); } }
    else if (p.t === 'hedge') { rect((p.u0 + p.u1) / 2, 0, p.u1 - p.u0, p.h, c, false); for (let i = 0; i < 130; i++) { ctx.fillStyle = shade(c, i % 3 ? -0.2 : 0.22); ctx.beginPath(); ctx.arc(x(lerp(p.u0, p.u1, odd(i))), y(odd(i, 9) * p.h), 1, 0, 7); ctx.fill(); } }
  }
  ctx.globalAlpha = 1;
}
