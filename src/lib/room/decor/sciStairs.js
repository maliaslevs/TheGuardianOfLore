import { RAIL_SIDES, across, patch } from '@/lib/stairs'; // (their railings are in lib/stairTheme.js)
import { Q, cyl, ring } from './shopParts';

// Stairs of the future. They climb along the same runs as the others (lib/stairs.js) and stairPieces.js puts them
// together, with their railing and the opening they go through; here is only how each step, landing and core is built.
//   step({ b, R, i, m, t0, t1, h: its top, rise, nose, down, kit }) · a part's name begins with 'pit' when it is below the floor
const lerp = (a, b, t) => a + (b - a) * t, name = (down) => (mat) => (down ? `pit${mat}` : mat);
const mid = (R, t, f = 0.5) => { const [p, q] = across(R, t); return [lerp(p[0], q[0], f), lerp(p[1], q[1], f)]; };

// a slab that hangs in the air, dark beneath, with a line of light under its front edge and down its sides
const floating = (tread, under) => ({ b, R, i, m, t0, t1, h, rise, nose, down, kit: { slab, board } }) => {
  const N = name(down), a = Math.max(0, t0 - nose), thin = 0.02 / R.len; slab(b, N(tread), patch(R, a, t1 - thin), h, 0.04); slab(b, N(under), patch(R, a + thin * 1.6, t1 - thin * 2.6, [0.03, 0.97]), h - 0.04, 0.035); slab(b, N('lumen'), patch(R, a + thin * 0.3, a + thin * 1.3, [0.015, 0.985]), h - 0.0395, 0.012);
  if (!down && i % 1 === 0 && i < m - 1) { const [x, z] = mid(R, (t0 + t1) / 2), [u, v] = mid(R, Math.min(1, (t0 + t1) / 2 + 1 / m)); board(b, 'panel', [x, h - 0.12, z], [u, h + rise - 0.12, v], 0.12, 0.09); } // the spine that carries them
};
const landing = (tread, under) => ({ b, R, y, down, kit: { slab } }) => { const N = name(down); slab(b, N(tread), patch(R, 0, 1), y, 0.05); slab(b, N('lumen'), patch(R, 0.01, 0.99, [0.01, 0.99]), y - 0.05, 0.012); slab(b, N(under), patch(R, 0.03, 0.97, [0.03, 0.97]), y - 0.06, 0.07); };

const glass = ({ b, R, t0, t1, h, nose, down, rise, i, m, kit: { slab, board } }) => {
  const N = name(down), a = Math.max(0, t0 - nose), thin = 0.018 / R.len, P = [0.045, 0.955]; slab(b, down ? 'pitvisor' : 'main', patch(R, a, t1 - thin, P), h, 0.045); for (const [u, v] of [[a, a + thin], [t1 - thin * 2, t1 - thin]]) slab(b, N('lumen'), patch(R, u, v, P), h - 0.012, 0.02);
  if (!down && i < m) for (const s of [0, 1]) { const p = across(R, t0)[s], q = across(R, t1)[s]; board(b, 'chrome', [p[0], h - rise - 0.05, p[1]], [q[0], h - 0.05, q[1]], 0.045, 0.16); }
};
// bars with gaps between them, held in a frame, with a striped nosing
const grate = ({ b, R, t0, t1, h, nose, down, rise, kit: { slab, board } }) => {
  const N = name(down), a = Math.max(0, t0 - nose), l = t1 - a, P = [0.05, 0.95]; for (let k = 0; k < 5; k++) slab(b, N('main'), patch(R, a + l * (0.14 + k * 0.19), a + l * (0.2 + k * 0.19), P), h, 0.03);
  const wide = Math.hypot(...[0, 1].map((k) => across(R, t0)[1][k] - across(R, t0)[0][k])), n = Math.max(4, Math.round(wide / 0.13)); for (let k = 0; k <= n; k++) { const f = 0.05 + (k / n) * 0.9; slab(b, N('main'), patch(R, a, t1, [f - 0.006 / wide, f + 0.006 / wide]), h - 0.006, 0.026); }
  slab(b, N('hazard'), patch(R, a, a + l * 0.1, P), h + 0.002, 0.034); if (down) return;
  for (const s of [0, 1]) { const p = across(R, t0)[s], q = across(R, t1)[s]; board(b, 'panel', [p[0], h - rise - 0.04, p[1]], [q[0], h - 0.04, q[1]], 0.03, 0.26); for (const y of [-0.16, 0.08]) board(b, 'panel', [p[0], h - rise + y, p[1]], [q[0], h + y, q[1]], 0.075, 0.022); }
};
// ribbed steps between deep white sides, with a line of light along each
const moving = ({ b, R, t0, t1, h, nose, down, rise, kit: { slab, board } }) => {
  const N = name(down), a = Math.max(0, t0 - nose), l = t1 - a, P = [0.1, 0.9]; slab(b, N('main'), patch(R, a, t1, P), h - 0.012, rise + 0.02); for (let k = 0; k < 14; k++) { const f = 0.11 + (k / 13) * 0.77; slab(b, N('main'), patch(R, a, t1, [f, f + 0.022]), h, 0.014); } slab(b, N('hazard'), patch(R, a, a + l * 0.09, P), h + 0.001, 0.02);
  if (down) return; for (const s of [0, 1]) { const f = s ? 0.95 : 0.05, p = mid(R, t0, f), q = mid(R, t1, f), n = s ? 0.895 : 0.105, u = mid(R, t0, n), v = mid(R, t1, n); board(b, 'shell', [p[0], h - rise * 1.5, p[1]], [q[0], h - rise * 0.5, q[1]], 0.1, 0.62); board(b, 'lumen', [u[0], h + 0.05 - rise * 0.5, u[1]], [v[0], h + 0.05 + rise * 0.5, v[1]], 0.012, 0.018); }
};
// the column of light that a spiral winds round
const core = ({ b, down, H }) => { const y = down ? -H : 0, N = name(down); b.add(N('lumen'), cyl(0.045, 0.045, H, 20), { p: [0, y + H / 2, 0] }); for (let i = 0; i < 4; i++) { const a = i * Q; b.add(N('panel'), cyl(0.014, 0.014, H, 8), { p: [Math.cos(a) * 0.095, y + H / 2, Math.sin(a) * 0.095] }); } for (let k = 0.15; k < H; k += 0.42) b.add(N('chrome'), ring(0.1, 0.014, 26), { p: [0, y + k, 0], r: [Q, 0, 0] }); if (!down) b.add('panel', cyl(0.2, 0.26, 0.07, 30), { p: [0, 0.035, 0] }); };

const sides = (q) => ({ rails: RAIL_SIDES[q] });
export const SCI_LOOKS = {
  stairs_glow: { step: floating('main', 'panel'), ...sides('stairs_glow') },
  stairs_glowturn: { step: floating('main', 'panel'), landing: landing('main', 'panel'), ...sides('stairs_glowturn') },
  stairs_glowcurve: { step: floating('main', 'panel'), ...sides('stairs_glowcurve') },
  stairs_helix: { step: floating('main', 'panel'), core, ...sides('stairs_helix') },
  stairs_glass: { step: glass, ...sides('stairs_glass') },
  stairs_grate: { step: grate, ...sides('stairs_grate') },
  stairs_moving: { step: moving, ...sides('stairs_moving') },
};
// what each is mostly made of, and what else is to be known about it (see planPieces.js)
const lit = { tint: 'lumen' };
export const SCI_CLIMBS = {
  stairs_glow: ['shell', lit], stairs_glowturn: ['shell', lit], stairs_glowcurve: ['shell', { back: true, ...lit }], stairs_helix: ['shell', { back: true, ...lit, light: () => [0, 1.3, 0, 0.8] }],
  stairs_glass: ['glass', lit], stairs_grate: ['gunmetal', {}], stairs_moving: ['gunmetal', lit],
};
