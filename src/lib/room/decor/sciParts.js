import * as THREE from 'three';
import { seeded } from '../builder';
import { leafShapes } from './lushPieces';
import { M4, PI, Q, TAU, V, at, ball, corners, cyl, lathe, ring, rod, shape, slab, smooth, spin, tilt, tube, within } from './shopParts';

// Parts that the furniture of the future (sciPieces.js) and its small things (gadgetPieces.js) are both built from:
// lit screens, strips of light, cables, neon, holograms, robots… (Nothing here may use pieces.js while it loads.)
//   b: a Builder · mat: the name of what a part is made of · m: where, a Matrix4 · seed: which of many
// Parts whose name begins with 'turn:' go slowly round the middle of the piece (see TURNS in index.js).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), whole = (v, a, b) => Math.round(clamp(v, a, b));

// ── flat shapes ── (facing +z)
export const quad = (b, mat, x, y, w, h, z = 0, turn = 0) => b.add(mat, new THREE.PlaneGeometry(Math.max(0.0004, w), Math.max(0.0004, h)), { p: [x, y, z], r: [0, 0, turn] });
export const disc = (b, mat, r, m = {}, n = 36) => b.add(mat, new THREE.CircleGeometry(r, n), m);
export const band = (b, mat, r0, r1, m = {}, n = 40, from = 0, arc = TAU) => b.add(mat, new THREE.RingGeometry(r0, r1, n, 1, from, arc), m);
export const UP = [-Q, 0, 0]; // turns those to face up
// a box of light lying along x (a strip, a lamp in a wall)
export const strip = (b, mat, w, t, p, r = [0, 0, 0], d = t) => b.box(mat, w, t, d, { p, r }, 0);
// a rounded rectangle, or one with a hole of the same form in it
export const plate = (w, h, r, hole) => { const s = new THREE.Shape(), go = (o, W, H, R, X = 0, Y = 0) => { const a = W / 2, c = H / 2, q = Math.min(R, a, c); o.moveTo(X - a + q, Y - c); o.lineTo(X + a - q, Y - c); o.absarc(X + a - q, Y - c + q, q, -Q, 0); o.lineTo(X + a, Y + c - q); o.absarc(X + a - q, Y + c - q, q, 0, Q); o.lineTo(X - a + q, Y + c); o.absarc(X - a + q, Y + c - q, q, Q, PI); o.lineTo(X - a, Y - c + q); o.absarc(X - a + q, Y - c + q, q, PI, PI * 1.5); o.closePath(); }; go(s, w, h, r); for (const k of [].concat(hole || [])) { const p = new THREE.Path(); go(p, k.w, k.h, k.r, k.x || 0, k.y || 0); s.holes.push(p); } return s; };
// a side view (z across, y up), w wide: its middle at x
export const profile = (b, mat, pts, w, x = 0, bevel = 0.012) => b.add(mat, slab(shape(pts), Math.max(0.002, w - bevel * 2), bevel), { p: [x + w / 2 - bevel, 0, 0], r: [0, -Q, 0] });

// ── screens ──
const path = (q, mat, pts, t) => { for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; q(mat, (x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) + t * 0.5, t, Math.atan2(y1 - y0, x1 - x0)); } };
const SHOWS = {
  text(q, w, h, r, A, B) { const n = whole(h / 0.03, 2, 12), g = h / n; for (let i = 0; i < n; i++) { if (i && r() < 0.16) continue; const l = w * (i ? 0.35 + r() * 0.62 : 0.5); q(i ? A : B, -w / 2 + l / 2, h / 2 - g * (i + 0.5), l, g * (i ? 0.3 : 0.5)); } },
  bars(q, w, h, r, A, B) { const n = whole(w / 0.024, 4, 18), hot = Math.floor(r() * n); for (let i = 0; i < n; i++) { const k = 0.16 + r() * 0.84; q(i === hot ? B : A, ((i + 0.5) / n - 0.5) * w, (-h / 2) + (h * k) / 2, (w / n) * 0.62, h * k); } },
  graph(q, w, h, r, A, B) { const t = Math.min(w, h) * 0.022; for (const y of [-0.5, -0.17, 0.17, 0.5]) q(A, 0, y * h, w, t * 0.35); for (const [mat, lift] of [[A, -0.12], [B, 0.12]]) { let y = lift; path(q, mat, Array.from({ length: 10 }, (_, i) => { y = clamp(y + (r() - 0.46) * 0.36, -0.46, 0.46); return [(i / 9 - 0.5) * w, y * h]; }), t); } },
  wave(q, w, h, r, A, B) { const t = Math.min(w, h) * 0.02, f = 1.5 + r() * 2; q(A, 0, 0, w, t * 0.4); for (const [mat, k, o] of [[A, 0.4, 0], [B, 0.26, 1.7]]) path(q, mat, Array.from({ length: 25 }, (_, i) => [(i / 24 - 0.5) * w, Math.sin((i / 24) * TAU * f + o) * h * k * Math.sin((i / 24) * PI)]), t); },
  dial(q, w, h, r, A, B, hoop) { const R = Math.min(w, h) * 0.47, k = 0.35 + r() * 0.5; hoop(A, R * 0.94, R, 0, TAU); hoop(B, R * 0.7, R * 0.88, Q - TAU * k, TAU * k); hoop(A, R * 0.6, R * 0.63, 0, TAU); q(A, 0, R * 0.08, R * 0.5, R * 0.2); q(A, 0, -R * 0.22, R * 0.7, R * 0.07); },
  map(q, w, h, r, A, B, hoop) { const R = Math.min(w, h) * 0.48; for (const k of [1, 0.66, 0.33]) hoop(A, R * k - R * 0.018, R * k, 0, TAU); q(A, 0, 0, R * 2, R * 0.012); q(A, 0, 0, R * 0.012, R * 2); hoop(A, 0, R * 0.96, 0.4, 0.5); for (let i = 0; i < 5; i++) { const a = r() * TAU, d = R * (0.2 + r() * 0.7); q(B, Math.cos(a) * d, Math.sin(a) * d, R * 0.07, R * 0.07, 0.785); } },
  grid(q, w, h, r, A, B) { const n = whole(w / 0.036, 3, 11), m = whole(h / 0.036, 3, 9); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = r(); if (k < 0.35) continue; q(k > 0.9 ? B : A, ((i + 0.5) / n - 0.5) * w, ((j + 0.5) / m - 0.5) * h, (w / n) * 0.72, (h / m) * 0.72); } },
  globe(q, w, h, r, A, B, hoop) { const R = Math.min(w, h) * 0.46, t = R * 0.03; hoop(A, R - t, R, 0, TAU); for (const k of [0.35, 0.75]) path(q, A, Array.from({ length: 21 }, (_, i) => [Math.cos((i / 20) * TAU) * R * k, Math.sin((i / 20) * TAU) * R]), t * 0.7); for (const k of [-0.55, 0, 0.55]) q(A, 0, k * R, 2 * R * Math.sqrt(1 - k * k), t * 0.7); hoop(B, R * 1.02, R * 1.07, 0.3, 1.3); q(B, R * 0.3, R * 0.25, R * 0.12, R * 0.12, 0.785); },
};
const WIDE = ['graph', 'bars', 'wave', 'text', 'grid'], SQUARE = ['dial', 'map', 'globe', 'grid', 'bars'];
// A lit screen, w × h, its middle at m, facing +z.
//   lit, also: what is shown on it is made of · back: '' for one that hangs in the air · kinds: what it shows, side by side · rim: how wide its frame is
export function display(b, m, w, h, { seed = 1, lit = 'lumen', also = 'pulse', back = 'carbon', kinds = null, rim = 0, frame = 'panel', deep = 0.02 } = {}) {
  const r = seeded(seed * 7 + 3); within(b, m, () => {
    if (rim) b.box(frame, w + rim * 2, h + rim * 2, deep, { p: [0, 0, -deep / 2 - 0.001] }, Math.min(0.012, rim)); if (back) quad(b, back, 0, 0, w, h);
    const e = Math.min(w, h) * 0.07, W = w - e * 2, H = h - e * 2, some = kinds || (W / H > 2.2 ? [0, 1, 2] : W / H > 1.15 ? [0, 1] : [0]).map((i) => (i ? SQUARE : WIDE)[Math.floor(r() * 5)]), head = H > 0.16 ? H * 0.09 : 0, n = some.length;
    if (head) { quad(b, also, -W / 2 + W * 0.13, H / 2 - head * 0.3, W * 0.26, head * 0.5, 0.0016); quad(b, lit, 0, H / 2 - head * 0.85, W, head * 0.09, 0.0016); quad(b, lit, W / 2 - W * 0.05, H / 2 - head * 0.3, W * 0.1, head * 0.42, 0.0016); }
    some.forEach((k, i) => { const g = e * 0.8, cw = (W - g * (n - 1)) / n, ch = H - head * 1.5, X = -W / 2 + cw / 2 + i * (cw + g), Y = -H / 2 + ch / 2; SHOWS[k]?.((mat, x, y, a, c, turn = 0) => quad(b, mat, X + x, Y + y, a, c, 0.0016 + (mat === also ? 0.0006 : 0), turn), cw, ch, r, lit, also, (mat, r0, r1, from, arc) => band(b, mat, r0, r1, { p: [X, Y, 0.0016 + (mat === also ? 0.0006 : 0)] }, 32, from, arc)); });
  });
}
// a picture made of little squares, as rows of letters: each letter is one of `mats`, anything else is left out
export const pixels = (b, m, rows, size, mats, z = 0.0016) => within(b, m, () => rows.forEach((row, j) => [...row].forEach((c, i) => { if (mats[c]) quad(b, mats[c], (i - (row.length - 1) / 2) * size, ((rows.length - 1) / 2 - j) * size, size * 0.9, size * 0.9, z); })));

// ── details ──
// slats to let the air through
export const vent = (b, m, w, h, n = 5, mat = 'carbon', slat = 'panel') => within(b, m, () => { quad(b, mat, 0, 0, w, h, 0.0006); for (let i = 0; i < n; i++) b.box(slat, w * 0.94, (h / n) * 0.42, 0.008, { p: [0, ((i + 0.5) / n - 0.5) * h, 0.005], r: [0.5, 0, 0] }, 0); });
// buttons and little lamps in rows
export const buttons = (b, m, nx, ny, step, seed = 1, mats = ['lumen', 'panel', 'panel', 'spark', 'pulse', 'chrome']) => { const r = seeded(seed); within(b, m, () => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) b.box(mats[Math.floor(r() * mats.length)], step * 0.62, step * 0.62, 0.006, { p: [(i - (nx - 1) / 2) * step, ((ny - 1) / 2 - j) * step, 0.003] }, 0); }); };
// small things bolted on, so that a big flat side looks like part of a machine
export const greeble = (b, m, w, h, seed = 1, n = 10, mats = ['panel', 'gunmetal', 'carbon']) => { const r = seeded(seed + 11); within(b, m, () => { for (let i = 0; i < n; i++) { const a = w * (0.08 + r() * 0.24), c = h * (0.05 + r() * 0.16), t = 0.006 + r() * 0.02; b.box(mats[i % mats.length], a, c, t, { p: [(r() - 0.5) * (w - a), (r() - 0.5) * (h - c), t / 2] }, 0); } }); };
// stripes that say take care
export const stripes = (b, m, w, h, n = Math.max(2, Math.round(w / h / 1.6)), base = 'hazard') => within(b, m, () => { quad(b, base, 0, 0, w, h, 0.0008); const t = w / n, k = Math.min(h, t * 0.5), s = new THREE.Shape(); s.moveTo(0, -h / 2); s.lineTo(t * 0.5, -h / 2); s.lineTo(t * 0.5 + k, h / 2); s.lineTo(k, h / 2); s.closePath(); for (let i = 0; i < n; i++) b.add('carbon', new THREE.ShapeGeometry(s), { p: [-w / 2 + i * t + (t * 0.5 - k) / 2 + 0.0001, 0, 0.0016] }); });
export const cable = (b, pts, r = 0.009, mat = 'carbon', n = 18) => b.add(mat, tube(pts, r, n, 6), {});
// a bent tube of neon, held a little way off what is behind it
export const neon = (b, mat, pts, r = 0.008, { closed = false, n = pts.length * 6 } = {}) => b.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(p[0], p[1], p[2] ?? 0.03)), closed, 'catmullrom', 0.5), n, r, 6, closed), {});
// one with sharp corners
export const neonLine = (b, mat, pts, r = 0.008, z = 0.03) => { pts.forEach((p, i) => { if (i) rod(b, mat, [...pts[i - 1], z], [...p, z], r, r, 7); b.add(mat, ball(r, 7, 5), { p: [...p, z] }); }); };
// a round pane of glass, standing
export const tubeGlass = (b, r, y0, y1, n = 40, mat = 'glass') => b.add(mat, cyl(r, r, y1 - y0, n, true), { p: [0, (y0 + y1) / 2, 0] });
// a tin or a flask of something that glows
export const cell = (b, m, r, h, lit = 'lumen', metal = 'chrome', n = 16) => within(b, m, () => { b.add(metal, lathe([[0.0005, 0], [r, 0], [r, h * 0.16], [r * 0.86, h * 0.19], [0.0005, h * 0.19]], n), {}); b.add(lit, cyl(r * 0.78, r * 0.78, h * 0.64, n, true), { p: [0, h * 0.5, 0] }); b.add(metal, lathe([[0.0005, h * 0.81], [r * 0.86, h * 0.81], [r, h * 0.84], [r, h * 0.97], [r * 0.8, h], [0.0005, h]], n), {}); spin(3, (a) => b.box(metal, r * 0.24, h * 0.66, r * 0.12, { p: [Math.sin(a) * r * 0.9, h * 0.5, Math.cos(a) * r * 0.9], r: [0, a, 0] }, 0)); });
// a drinking glass with something bright in it
export const drink = (b, x, y, z, lit = 'pulse', form = 0, k = 1) => { const t = form % 3; if (t === 0) { b.add('glass', lathe([[0.0005, 0], [0.03, 0.001], [0.03, 0.004], [0.004, 0.008], [0.004, 0.075], [0.052, 0.13]].map(([r, h]) => [r * k, h * k]), 18), { p: [x, y, z] }); b.add(lit, lathe([[0.0005, 0.08], [0.012, 0.08], [0.042, 0.118], [0.0005, 0.118]].map(([r, h]) => [r * k, h * k]), 18), { p: [x, y, z] }); } else { const r = (t === 1 ? 0.03 : 0.036) * k, h = (t === 1 ? 0.15 : 0.09) * k; b.add('glass', lathe([[0.0005, 0], [r * 0.86, 0], [r, h]], 16), { p: [x, y, z] }); b.add(lit, lathe([[0.0005, 0.006], [r * 0.8, 0.006], [r * 0.9, h * 0.72], [0.0005, h * 0.72]], 16), { p: [x, y, z] }); if (t === 1) rod(b, 'chrome', [x + 0.004, y + 0.01, z], [x + 0.03 * k, y + h * 1.3, z - 0.006], 0.0024, 0.0024, 5); } };
// a bottle that glows, all of it one colour · form 0 to 3
const FLASKS = [[[0.034, 0], [0.036, 0.13], [0.014, 0.17], [0.013, 0.24]], [[0.045, 0], [0.048, 0.07], [0.016, 0.12], [0.015, 0.19]], [[0.026, 0], [0.028, 0.2], [0.011, 0.235], [0.011, 0.29]], [[0.04, 0], [0.026, 0.06], [0.04, 0.12], [0.014, 0.16], [0.013, 0.22]]];
export const flask = (b, mat, x, y, z, form = 0, k = 1) => { const P = FLASKS[form % 4], [r, h] = P[P.length - 1]; b.add(mat, lathe([[0.0005, 0], ...P, [0.0005, h]].map(([a, c]) => [Math.max(0.0005, a * k), c * k]), 12), { p: [x, y, z] }); b.add('chrome', cyl(r * 1.15 * k, r * 1.15 * k, 0.022 * k, 10), { p: [x, y + (h + 0.011) * k, z] }); };
// leaves growing up from one place
export const tuft = (b, x, y, z, k = 1, { seed = 1, mat = 'leaf', n = 9, long = 0.16, wide = 0.045, lean = 0.5, bend = 0.9 } = {}) => { const r = seeded(seed + 5); for (let i = 0; i < n; i++) b.add(mat, leafShapes.blade(wide * k * (0.8 + r() * 0.4), long * k * (0.7 + r() * 0.5), bend * (0.6 + r() * 0.8), 4), M4().makeRotationY(i * 2.4 + r() * 0.4).multiply(M4().makeRotationX(lean * (0.35 + (i / n) * 0.9))).setPosition(x, y, z)); };

// ── people and robots ──
// Someone standing, 1.75 high before `m`, smooth all over: a hologram, a sleeper in a tube, whoever wears a suit.
//   head: what that is made of · out: how far the arms are held out · feet: how far apart
export const person = (b, m, mat, { head = mat, out = 0.1, step = 0.09, joint = mat } = {}) => within(b, m, () => {
  b.add(head, ball(0.1, 20, 16), { p: [0, 1.635, 0.006], s: [0.84, 1.14, 0.98] }); b.add(head, cyl(0.048, 0.055, 0.13, 14), { p: [0, 1.5, -0.006] });
  b.add(mat, smooth([[0.0005, 0.84], [0.12, 0.86], [0.163, 0.95], [0.135, 1.12], [0.162, 1.3], [0.168, 1.39], [0.11, 1.46], [0.05, 1.485], [0.0005, 1.49]], 24, 3), { s: [1.05, 1, 0.66] });
  for (const s of [-1, 1]) {
    const hip = [s * 0.082, 0.9, 0], knee = [s * (0.07 + step * 0.3), 0.49, 0.014], foot = [s * (0.06 + step * 0.5), 0.08, -0.012]; rod(b, mat, hip, knee, 0.082, 0.054, 14); b.add(joint, ball(0.055, 12, 9), { p: knee }); rod(b, mat, knee, foot, 0.052, 0.034, 14); b.add(mat, ball(0.05, 14, 10), { p: [foot[0], 0.034, 0.045], s: [0.86, 0.66, 2.1] });
    const top = [s * 0.185, 1.395, 0], el = [s * (0.2 + out * 0.6), 1.13, -0.012], wrist = [s * (0.19 + out), 0.89, 0.03]; b.add(joint, ball(0.06, 14, 10), { p: top }); rod(b, mat, top, el, 0.05, 0.038, 12); b.add(joint, ball(0.04, 10, 8), { p: el }); rod(b, mat, el, wrist, 0.037, 0.026, 12); b.add(mat, ball(0.034, 12, 9), { p: [wrist[0] + s * 0.004, wrist[1] - 0.05, wrist[2] + 0.008], s: [0.62, 1.6, 0.95] });
  }
});
// a space suit, 1.9 high, with or without anybody in it
export const spaceSuit = (b, m, { suit = 'shell', trim = 'hazard', glass = 'visor', lit = 'lumen' } = {}) => within(b, m, () => {
  b.add(suit, smooth([[0.0005, 0.86], [0.17, 0.88], [0.205, 1.0], [0.19, 1.16], [0.215, 1.36], [0.2, 1.48], [0.14, 1.54], [0.0005, 1.55]], 26, 3), { s: [1.06, 1, 0.8] }); b.add('chrome', ring(0.142, 0.014, 34), { p: [0, 1.545, 0.005], r: [Q, 0, 0] }); b.add('gunmetal', ring(0.2, 0.014, 34), { p: [0, 0.99, 0], r: [Q, 0, 0], s: [1.06, 0.8, 1] });
  b.add(suit, ball(0.175, 28, 20), { p: [0, 1.7, 0] }); b.add(glass, ball(0.178, 40, 16, 0, TAU, 0, 0.86), { p: [0, 1.7, 0], r: [Q, 0, 0] }); b.add(trim, ring(0.1355, 0.0095, 44), { p: [0, 1.7, 0.1165] }); for (const s of [-1, 1]) { b.add('gunmetal', cyl(0.045, 0.05, 0.04, 16), { p: [s * 0.17, 1.7, 0], r: [0, 0, Q] }); b.box(lit, 0.012, 0.035, 0.05, { p: [s * 0.195, 1.7, 0] }, 0); }
  b.box('panel', 0.2, 0.15, 0.07, { p: [0, 1.28, 0.165] }, 0.014); display(b, at(-0.035, 1.3, 0.2012), 0.09, 0.07, { seed: 4, lit, also: lit, kinds: ['wave'] }); for (let i = 0; i < 3; i++) b.add(i ? 'chrome' : 'alarm', cyl(0.011, 0.011, 0.012, 10), { p: [0.055, 1.33 - i * 0.034, 0.203], r: [Q, 0, 0] }); for (const s of [-1, 1]) cable(b, [[s * 0.07, 1.23, 0.18], [s * 0.15, 1.14, 0.19], [s * 0.2, 1.22, 0.08], [s * 0.17, 1.34, -0.1]], 0.011, 'gunmetal', 16);
  b.box(suit, 0.36, 0.5, 0.15, { p: [0, 1.28, -0.24] }, 0.04); b.box('gunmetal', 0.2, 0.36, 0.03, { p: [0, 1.28, -0.32] }, 0.01);
  for (const s of [-1, 1]) {
    const hip = [s * 0.1, 0.92, 0], knee = [s * 0.12, 0.5, 0.02], foot = [s * 0.13, 0.12, 0]; rod(b, suit, hip, knee, 0.108, 0.082, 16); rod(b, suit, knee, foot, 0.08, 0.074, 16); for (const y of [0.44, 0.5, 0.56]) b.add(suit, ring(0.084, 0.013, 24, TAU, 6), { p: [s * 0.12, y, 0.02], r: [Q, 0, 0] }); b.add(trim, ring(0.093, 0.01, 24, TAU, 5), { p: [s * 0.112, 0.7, 0.012], r: [Q, 0, 0] }); b.box('gunmetal', 0.13, 0.13, 0.27, { p: [s * 0.13, 0.07, 0.03] }, 0.04); b.box('carbon', 0.14, 0.03, 0.29, { p: [s * 0.13, 0.015, 0.03] }, 0.008);
    const top = [s * 0.235, 1.42, 0], el = [s * 0.315, 1.14, 0.0], wrist = [s * 0.32, 0.88, 0.07]; b.add(suit, ball(0.092, 18, 14), { p: top }); rod(b, suit, top, el, 0.076, 0.064, 14); rod(b, suit, el, wrist, 0.064, 0.055, 14); for (const k of [-0.03, 0.02]) b.add(suit, ring(0.066, 0.011, 20, TAU, 6), { p: [s * 0.313, 1.14 + k, 0.002], r: [Q, 0, 0] }); b.add('chrome', ring(0.057, 0.009, 22, TAU, 6), { p: [s * 0.32, 0.9, 0.065], r: [Q - 0.25, 0, 0] }); b.add('gunmetal', ball(0.055, 14, 10), { p: [s * 0.32, 0.81, 0.088], s: [0.75, 1.35, 1] }); b.add(trim, ring(0.079, 0.009, 24, TAU, 5), { p: [s * 0.268, 1.3, 0], r: [Q, s * 0.28, 0] });
  }
});
// a joint of a robot's arm: a drum lying along x
export const hinge = (b, p, r, w, mat = 'panel', lit = 'lumen') => { b.add(mat, cyl(r, r, w, 28), { p, r: [0, 0, Q] }); for (const s of [-1, 1]) { b.add('chrome', cyl(r * 0.72, r * 0.72, 0.012, 24), { p: [p[0] + (s * (w + 0.008)) / 2, p[1], p[2]], r: [0, 0, Q] }); b.add(lit, ring(r * 0.86, Math.max(0.0022, r * 0.035), 30, TAU, 5), { p: [p[0] + (s * w) / 2, p[1], p[2]], r: [0, Q, 0] }); } };
// a flying drone about 40 cm across, its middle at m
export const drone = (b, m, { body = 'shell', arm = 'carbon', eye = 'lumen', lit = 'alarm', k = 1 } = {}) => within(b, m.clone().multiply(M4().makeScale(k, k, k)), () => {
  b.add(body, smooth([[0.0005, -0.045], [0.06, -0.038], [0.095, -0.005], [0.085, 0.03], [0.045, 0.048], [0.0005, 0.052]], 26, 3), {}); b.add('panel', ring(0.093, 0.007, 34), { p: [0, -0.002, 0], r: [Q, 0, 0] }); b.add('visor', ball(0.036, 18, 12), { p: [0, -0.018, 0.074] }); b.add(eye, ball(0.017, 12, 9), { p: [0, -0.02, 0.1] }); b.add('chrome', ring(0.03, 0.0045, 22, TAU, 5), { p: [0, -0.019, 0.096] });
  corners(0.145, 0.13, (x, z, s, t) => { rod(b, arm, [s * 0.07, 0.008, t * 0.06], [x, 0.022, z], 0.0095, 0.0075, 7); b.add(arm, ring(0.078, 0.0065, 30, TAU, 6), { p: [x, 0.03, z], r: [Q, 0, 0] }); b.add(arm, cyl(0.013, 0.016, 0.034, 12), { p: [x, 0.03, z] }); b.add('chrome', new THREE.BoxGeometry(0.138, 0.0022, 0.013), { p: [x, 0.045, z], r: [0, s * t * 0.7 + 0.3, 0] }); b.add(t > 0 ? eye : lit, ball(0.0065, 8, 6), { p: [x + s * 0.052, 0.026, z + t * 0.05] }); });
  for (const s of [-1, 1]) b.add(arm, tube([[s * 0.05, -0.03, 0.04], [s * 0.075, -0.075, 0.05], [s * 0.075, -0.082, 0], [s * 0.075, -0.075, -0.05], [s * 0.05, -0.03, -0.04]], 0.0042, 18, 5), {});
});
export { M4, PI, Q, TAU, V, at, ball, corners, cyl, lathe, ring, rod, shape, slab, smooth, spin, tilt, tube, within };
