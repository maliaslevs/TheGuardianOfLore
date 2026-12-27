import * as THREE from 'three';
import { rocky } from '@/lib/room/finer';
import { PLANTS } from './plants';
import { yearly } from './yearLook';

// What a town is drawn with while the eye is near it (see `near` in settlement.js): towers and domes that are
// round, roofs with edges and courses, framed windows, trees with leaves. From afar the plain shapes do.
const TAU = Math.PI * 2, clamp = (n, a, b) => Math.min(b, Math.max(a, n)), WOOD = '#6d4d31', STONE = '#a39c90', FRAME = '#e6dcc8', PANE = '#4c5560', DOOR = '#5a3c26';

// p: the pen of one thing (see settlement.js) · leaves: how finely its trees are drawn
export function finePen(p, { S, leaves }) {
  const { tri, quad, face, box } = p, many = (r, n) => (n < 8 && r * S > 1.2 ? n : Math.round(clamp(Math.PI / Math.acos(1 - Math.min(0.5, 0.012 / Math.max(0.03, r * S))), Math.max(n, 8), 40))); // (a crag has few sides, however near one is)
  const it = {
    // turned about its middle: line [[how wide, how high]…] from the ground up · soft: bent that way too, and not only round
    turned(to, u, v, line, col, { n = 10, soft = false, hue = null } = {}) {
      const N = many(Math.max(...line.map((q) => q[0])), n), lie = line.slice(1).map((b, i) => { const a = line[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }), at = (i, k) => { if (!soft) return lie[i]; const a = lie[Math.max(0, i + k - 1)], b = lie[Math.min(lie.length - 1, i + k)], l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1; return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
      const flat = N === n && n < 8; for (let i = 0; i + 1 < line.length; i++) { const [r0, y0] = line[i], [r1, y1] = line[i + 1], n0 = at(i, 0), n1 = at(i, 1); for (let j = 0; j < N; j++) {
        const a = (j / N) * TAU, b = ((j + 1) / N) * TAU, P = (t, r, y) => [u + Math.cos(t) * r, y, v + Math.sin(t) * r], L = (t, m) => { const q = flat ? (a + b) / 2 : t; return [Math.cos(q) * m[0], m[1], Math.sin(q) * m[0]]; }, c = hue ? hue(j / N) : col;
        if (r1 > 1e-4) { face(to, [P(a, r0, y0), P(b, r0, y0), P(b, r1, y1)], [L(a, n0), L(b, n0), L(b, n1)], c); if (r0 > 1e-4) face(to, [P(a, r0, y0), P(b, r1, y1), P(a, r1, y1)], [L(a, n0), L(b, n1), L(a, n1)], c); } else face(to, [P(a, r0, y0), P(b, r0, y0), [u, y1, v]], [L(a, n0), L(b, n0), L((a + b) / 2, n1)], c);
      } } return N;
    },
    round(to, u, v, r, a, b, col, { r2 = r, n = 10, lid = true } = {}) { if (r < 0.004) return; const N = it.turned(to, u, v, [[r, a], [r2, b]], col, { n }); if (lid && r2 > 0) for (let i = 0; i < N; i++) { const q = (i / N) * TAU, w = ((i + 1) / N) * TAU; tri(to, [u + Math.cos(q) * r2, b, v + Math.sin(q) * r2], [u + Math.cos(w) * r2, b, v + Math.sin(w) * r2], [u, b, v], col); } },
    dome(to, u, v, r, y, high, col, n = 10) { const m = Math.round(clamp(Math.sqrt(r * S) * 5, 5, 12)); it.turned(to, u, v, Array.from({ length: m + 1 }, (_, i) => { const q = (i / m) * Math.PI * 0.5; return [i === m ? 0 : r * Math.cos(q), y + high * Math.sin(q)]; }), col, { n, soft: true }); },
    lump(u, v, r, y, col, flatness = 0.8) { const g = rocky(new THREE.IcosahedronGeometry(1, r * S > 0.8 ? 3 : 2), 0.13, 1, 0.42); g.scale(r, r * flatness * 1.4, r); p.put('trim', g, col, { u, y: y - r * 0.1, v, ry: u * 31 + v * 17 }); },
    crag(u, v, r, y0, y1, col) { const g = rocky(new THREE.ConeGeometry(r, y1 - y0, 30, 9).translate(0, (y1 - y0) / 2, 0), 0.15, r, 0.35); p.put('trim', g, col, { u, y: y0, v }); },
    plant(shape, u, v, high) { p.plant(shape, u, v, high, leaves && yearly(PLANTS[shape](leaves === 2 ? true : 'mid'), shape, true)); },
    // four walls under a ridged roof, as `house` of the plain pen, with what one sees from close by
    house(u, v, w, d, high, rise, wall, roof, { turn = 0, eave = 0.03, door = true, panes = 2, chimney = false, hip = 0, base = 0 } = {}) {
      const o = (a, y, b) => (turn ? [u - b, y, v + a] : [u + a, y, v + b]), hw = w / 2, hd = d / 2, lo = base || -0.3, y = base + high, r = y + rise, m = 1 / S, thick = Math.min(0.03, 0.22 * m); // m: a metre
      const slab = (to, a0, a1, y0, y1, b0, b1, col, k = 1) => { const q = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]; q.forEach((e, i) => { const f = q[(i + 1) % 4]; quad(to, o(e[0], y0, e[1]), o(f[0], y0, f[1]), o(f[0], y1, f[1]), o(e[0], y1, e[1]), col, k * (i % 2 ? 0.94 : 1)); }); quad(to, o(a0, y1, b0), o(a1, y1, b0), o(a1, y1, b1), o(a0, y1, b1), col, k); };
      const ring = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]; ring.forEach((e, i) => { const f = ring[(i + 1) % 4]; quad('walls', o(e[0], lo, e[1]), o(f[0], lo, f[1]), o(f[0], y, f[1]), o(e[0], y, e[1]), wall, i % 2 ? 0.95 : 1); }); if (!hip) for (const s of [-1, 1]) tri('walls', o(s * hw, y, -hd), o(s * hw, y, hd), o(s * hw, r, 0), wall, 0.95);
      if (!base && high > 0.1) { const e = 0.1 * m; slab('trim', -hw - e, hw + e, lo, 0.3 * m, -hd - e, hd + e, STONE); } // it stands on stone
      // the roof, laid in courses that lap over one another, with a board along every edge
      const drop = y - (rise * eave) / hd, e = hw + (hip ? eave : eave * 0.8), g = hw - hip, n = Math.max(3, Math.min(12, Math.round(Math.hypot(hd + eave, rise) / (0.68 * m)))), lap = Math.min(0.09 * m, thick * 0.5), on = (f) => [e + ((hip ? g : e) - e) * f, drop + (r - drop) * f, (hd + eave) * (1 - f)];
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const [a0, y0, b0] = on(i / n), [a1, y1, b1] = on((i + 1) / n), k = (s < 0 ? 1.06 : 0.9) * (0.95 + ((i * 37 + (s > 0 ? 11 : 0)) % 7) * 0.016); quad('roof', o(-a0, y0 + lap, s * b0), o(a0, y0 + lap, s * b0), o(a1, y1, s * b1), o(-a1, y1, s * b1), roof, k); quad('roof', o(-a0, y0, s * b0), o(a0, y0, s * b0), o(a0, y0 + lap, s * b0), o(-a0, y0 + lap, s * b0), roof, k * 0.76); }
      if (hip) for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const [a0, y0, b0] = on(i / n), [a1, y1, b1] = on((i + 1) / n), k = 0.95 + ((i * 53) % 7) * 0.016; quad('roof', o(s * a0, y0 + lap, -b0), o(s * a0, y0 + lap, b0), o(s * a1, y1, b1), o(s * a1, y1, -b1), roof, k); quad('roof', o(s * a0, y0, -b0), o(s * a0, y0, b0), o(s * a0, y0 + lap, b0), o(s * a0, y0 + lap, -b0), roof, k * 0.76); }
      for (const s of [-1, 1]) { const b = s * (hd + eave); quad('roof', o(-e, drop - thick, b), o(e, drop - thick, b), o(e, drop + lap, b), o(-e, drop + lap, b), roof, 0.6); quad('roof', o(-e, drop - thick, b), o(e, drop - thick, b), o(e, y - thick, s * hd), o(-e, y - thick, s * hd), roof, 0.5); }
      if (!hip) for (const s of [-1, 1]) for (const t of [-1, 1]) { const a = s * e, b = t * (hd + eave), k = thick * 1.25; quad('trim', o(a, drop - k, b), o(a, drop + lap, b), o(a, r + lap, 0), o(a, r - k, 0), WOOD); quad('trim', o(a, drop - k, b), o(a, r - k, 0), o(s * hw, r - k, 0), o(s * hw, drop - k, b), WOOD, 0.8); }
      { const a = hip ? g : e, k = 0.13 * m; if (a > 0.02) slab('roof', -a, a, r - k * 0.6, r + k * 0.7, -k, k, roof, 0.8); } // its ridge
      // windows and doors, a little out of the wall
      const f = hd + 0.006, flat = (a, b, y0, y1, side, col, more = 0) => { const z = side * (f + more); quad('trim', o(a, base + y0, z), o(b, base + y0, z), o(b, base + y1, z), o(a, base + y1, z), col); }, edge = 0.09 * m, out = 0.004;
      if (door) { flat(-0.045 - edge, 0.045 + edge, 0, high * 0.72 + edge, 1, WOOD, -0.002); flat(-0.045, 0.045, 0, high * 0.72, 1, DOOR, out * 0.5); for (let i = 1; i < 4; i++) flat(-0.045 + i * 0.0225 - 0.0008, -0.045 + i * 0.0225 + 0.0008, 0, high * 0.72, 1, '#3c2718', out * 0.8); flat(0.026, 0.026 + edge * 0.7, high * 0.34, high * 0.34 + edge * 0.7, 1, '#c9a13b', out); if (!base) slab('trim', -0.045 - edge * 2, 0.045 + edge * 2, lo, 0.16 * m, hd, hd + 0.5 * m, STONE, 1.05); }
      for (let i = 0; i < panes; i++) { const a = ((i + 0.5) / panes - 0.5) * w * 0.86; for (const side of [-1, 1]) if (side < 0 || !door || Math.abs(a) > 0.1) {
        const [y0, y1] = [high * 0.38, high * 0.74], bar = 0.03 * m; flat(a - 0.035 - edge, a + 0.035 + edge, y0 - edge * 0.5, y1 + edge, side, FRAME, -0.002); flat(a - 0.035, a + 0.035, y0, y1, side, PANE, out * 0.4); flat(a - bar, a + bar, y0, y1, side, FRAME, out * 0.8); flat(a - 0.035, a + 0.035, y0 + (y1 - y0) * 0.55 - bar, y0 + (y1 - y0) * 0.55 + bar, side, FRAME, out * 0.8);
        const b = [side * hd, side * (hd + 0.2 * m)].sort((p2, q2) => p2 - q2); slab('trim', a - 0.035 - edge * 1.6, a + 0.035 + edge * 1.6, base + y0 - edge * 1.6, base + y0 - edge * 0.4, b[0], b[1], WOOD);
      } }
      if (chimney) { const q = o(hw * 0.5, 0, -hd * 0.35), at = [q[0], q[2]]; box('trim', ...at, 0.07, 0.07, y, r + 0.055, '#8a8178'); box('trim', ...at, 0.088, 0.088, r + 0.055, r + 0.07, '#9a9186'); it.round('trim', ...at, 0.02, r + 0.07, r + 0.105, '#a5654a', { r2: 0.016, n: 8 }); }
    },
  };
  return it;
}

// things that are more than their plain shapes made rounder
export const FINE_BUILD = {
  onion: (p) => { const c = '#efe8da'; p.box('walls', 0, 0, 0.62, 0.62, -0.2, 0.45, c); p.box('walls', 0, 0, 0.65, 0.65, 0.43, 0.46, c); for (const [x, z, r, y, k] of [[0, 0, 0.14, 0.72, '#c9a13b'], [-0.23, -0.23, 0.08, 0.58, '#3f6f9e'], [0.23, -0.23, 0.08, 0.58, '#3f6f9e'], [-0.23, 0.23, 0.08, 0.58, '#3f8a5c'], [0.23, 0.23, 0.08, 0.58, '#3f8a5c']]) { p.round('walls', x, z, r * 0.75, 0.45, y, c); p.round('walls', x, z, r * 0.84, y - r * 0.12, y, c); p.turned('roof', x, z, [[0.75, 0], [0.98, 0.2], [1.12, 0.45], [1.15, 0.65], [1.1, 0.88], [0.95, 1.12], [0.72, 1.36], [0.48, 1.6], [0.28, 1.86], [0.14, 2.15], [0.06, 2.4], [0, 2.6]].map(([a, b]) => [a * r, y + b * r]), k, { n: 12, soft: true }); } for (const s of [-0.18, 0.18]) p.box('trim', s, 0.313, 0.06, 0.01, 0.16, 0.32, '#4c5560'); p.box('trim', 0, 0.313, 0.13, 0.01, 0, 0.24, DOOR); },
  tent: (p, r, v) => { const c = [['#e8dcc0', '#b8442e'], ['#e8dcc0', '#2f5a8a'], ['#d9c9a0', '#a0803a']][v % 3]; p.turned('walls', 0, 0, [[0.44, -0.05], [0.445, 0.08], [0.45, 0.2]], c[0], { n: 30 }); p.turned('roof', 0, 0, [[0.485, 0.165], [0.48, 0.2], [0.33, 0.27], [0.19, 0.36], [0.08, 0.48], [0, 0.62]], c[0], { n: 30, soft: true, hue: (t) => c[Math.floor(t * 10 + 1e-6) % 2] }); p.box('trim', 0, 0, 0.02, 0.02, 0.6, 0.76, WOOD); p.dome('trim', 0, 0, 0.018, 0.76, 0.03, '#c9a13b', 8); },
  // eaves that sweep up at their corners
  pagoda: (p) => { for (let i = 0; i < 5; i++) { const w = 0.5 - i * 0.07, y = i * 0.3, e = w * 0.86, h = i === 4 ? 0 : w * 0.36, N = 8, M = 5; p.box('walls', 0, 0, w, w, i ? y : -0.2, y + 0.2, '#a5432f'); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.round('trim', a * w * 0.5, b * w * 0.5, 0.014, i ? y : -0.2, y + 0.19, '#7d2f20', { n: 8, lid: false });
    for (let k = 0; k < 4; k++) { const c = Math.round(Math.cos((k * Math.PI) / 2)), s = Math.round(Math.sin((k * Math.PI) / 2)), P = (t, f) => { const l = e + (h - e) * f, up = y + 0.18 + 0.14 * f ** 1.5 + 0.05 * Math.abs(t) ** 3 * (1 - f) ** 2; return [c * l * t + s * l, up, s * l * t - c * l]; }, q = k % 2 ? 0.9 : 1; for (let a = 0; a < N; a++) { const t0 = (a / N) * 2 - 1, t1 = ((a + 1) / N) * 2 - 1; for (let b = 0; b < M; b++) p.quad('roof', P(t0, b / M), P(t1, b / M), P(t1, (b + 1) / M), P(t0, (b + 1) / M), '#46595a', q * (b % 2 ? 1 : 0.95)); const d = (o) => [o[0], o[1] - 0.012, o[2]]; p.quad('roof', d(P(t0, 0)), d(P(t1, 0)), P(t1, 0), P(t0, 0), '#46595a', 0.6); } } }
    p.round('trim', 0, 0, 0.014, 1.5, 1.8, '#c9a13b', { n: 8 }); for (const y of [1.56, 1.63, 1.7]) p.dome('trim', 0, 0, 0.03, y, 0.025, '#c9a13b', 8); },
  windmill: (p, r) => {
    p.round('walls', 0, 0, 0.22, -0.2, 0.62, '#d8d0c0', { r2: 0.15 }); p.round('trim', 0, 0, 0.232, -0.2, 0.04, STONE); p.round('trim', 0, 0, 0.172, 0.605, 0.63, WOOD); p.dome('roof', 0, 0, 0.17, 0.62, 0.14, '#6b5138'); for (const y of [0.2, 0.4]) p.box('trim', 0, 0.205 - y * 0.11, 0.05, 0.02, y, y + 0.07, PANE); p.box('trim', 0, 0.21, 0.09, 0.02, 0, 0.18, DOOR); p.box('trim', 0, 0.18, 0.03, 0.09, 0.605, 0.635, WOOD);
    const a = r() * 1.5; for (let i = 0; i < 4; i++) { const q = a + (i * Math.PI) / 2, c = Math.cos(q), s = Math.sin(q), o = (l, w, z) => [c * l - s * w, 0.62 + s * l + c * w, z], strip = (l0, l1, w0, w1, z, col) => p.quad('trim', o(l0, w0, z), o(l1, w0, z), o(l1, w1, z), o(l0, w1, z), col); strip(0.09, 0.46, 0.006, 0.09, 0.212, '#eee5cf'); strip(0, 0.47, -0.008, 0.008, 0.218, WOOD); for (let k = 0; k < 8; k++) strip(0.1 + k * 0.05, 0.106 + k * 0.05, 0, 0.094, 0.216, WOOD); strip(0.09, 0.46, 0.088, 0.094, 0.216, WOOD); }
  },
  forest: (p, r) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, d = Math.sqrt(i / 9) * 0.44, h = 0.3 + r() * 0.1; r(); p.plant('oak', Math.cos(a) * d, Math.sin(a) * d, h * 1.15); } },
  mountain: (p) => { p.crag(0, 0, 0.52, -0.2, 0.72, '#8a8379'); p.crag(0.24, 0.16, 0.27, -0.1, 0.36, '#867f74'); p.crag(-0.27, 0.1, 0.22, -0.1, 0.24, '#7d766b'); },
  boat: (p) => { // a clinker hull, its boards bent round to the bow
    const N = 12, M = 5, c = '#7a5232', half = (t) => 0.17 * Math.min(1, 0.72 + t * 1.1) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.45) / 0.55) ** 2.2)), P = (t, f, s) => { const w = half(t); return [-0.42 + t * 0.94 + (f - 1) * -0.05 * (t < 0.5 ? 1 : -1.6), 0.14 * f + 0.05 * t ** 3 * f, s * w * Math.sin((0.28 + f * 0.72) * Math.PI * 0.5)]; };
    for (const s of [-1, 1]) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) p.quad('trim', P(i / N, j / M, s), P((i + 1) / N, j / M, s), P((i + 1) / N, (j + 1) / M, s), P(i / N, (j + 1) / M, s), c, 0.9 + (j % 2) * 0.12); for (let i = 0; i < N; i++) { p.quad('trim', P(i / N, 0, -1), P((i + 1) / N, 0, -1), P((i + 1) / N, 0, 1), P(i / N, 0, 1), c, 0.7); p.quad('trim', P(i / N, 0.35, -1), P((i + 1) / N, 0.35, -1), P((i + 1) / N, 0.35, 1), P(i / N, 0.35, 1), '#a67c4d'); }
    for (let j = 0; j < M; j++) p.quad('trim', P(0, j / M, -1), P(0, j / M, 1), P(0, (j + 1) / M, 1), P(0, (j + 1) / M, -1), c, 0.8); for (const x of [-0.24, 0.06]) p.box('trim', x, 0, 0.05, 0.3, 0.09, 0.105, WOOD);
  },
  campfire: (p) => { for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; p.lump(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.085, 0, i % 2 ? '#7f796f' : '#8d877c', 0.7); } for (let i = 0; i < 4; i++) p.put('trim', new THREE.CylinderGeometry(0.035, 0.045, 0.46, 9), i % 2 ? WOOD : '#5b4632', { y: 0.05 + i * 0.03, rx: Math.PI / 2, ry: i * 0.8 }); for (const [x, z, r, h, k] of [[0, 0, 0.1, 0.42, '#ee8a2e'], [0.06, 0.04, 0.07, 0.28, '#f2a93c'], [-0.05, 0.05, 0.07, 0.31, '#e0702a'], [0, -0.06, 0.06, 0.24, '#f6c453']]) p.turned('trim', x, z, [[r * 0.55, 0.05], [r, 0.05 + h * 0.2], [r * 0.82, 0.05 + h * 0.42], [r * 0.42, 0.05 + h * 0.7], [0, 0.05 + h]], k, { n: 10, soft: true }); },
};
