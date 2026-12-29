import { clamp, soft } from './shapes';

// A smooth limb, neck, trunk or tail: a line through a few places, each with how deep and how wide the body is there, as an
// anatomist would measure it. One long shape instead of many balls, so that nothing bulges where nothing should.
//   places: [x, y, z, half its depth (in the side view), half its width] · egg(s, v): how much wider (1: the same) it is at v, -1 below to 1 above
//   carried: { bones: [index …], at: [a place on the line where one bone hands over to the next], soft: how gradually }
const { sqrt, min, max, hypot } = Math, spline = (at, i, t) => { const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)); };
export function loft(places, { sub = 5, egg = null, carried = null, melt = 0.05 } = {}) {
  const P = [], n = places.length, at = (i) => places[clamp(i, 0, n - 1)]; for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) { const t = k / sub, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; P.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } P.push([...at(n - 1)]);
  const N = P.length - 1, S = [0]; for (let i = 0; i < N; i++) S.push(S[i] + hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1], P[i + 1][2] - P[i][2])); const long = S[N] || 1, segs = P.slice(0, N).map((a, i) => { const b = P[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return { a, d, ll: d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9, h: b[3] - a[3] }; });
  const mid = [0, 1, 2].map((k) => (min(...P.map((p) => p[k])) + max(...P.map((p) => p[k]))) / 2), reach = max(...P.map((p) => hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) + max(p[3], p[4]))), hit = { s: 0, v: 0 }, C = new Float64Array(5), T = new Float64Array(5);
  // where the curve is at u, and which way it goes there
  const on = (u) => { const i = min(n - 2, Math.floor(u)), t = u - i, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); for (let q = 0; q < 5; q++) { const k1 = c[q] - a[q], k2 = 2 * a[q] - 5 * b[q] + 4 * c[q] - d[q], k3 = 3 * b[q] - a[q] - 3 * c[q] + d[q]; C[q] = 0.5 * (2 * b[q] + k1 * t + k2 * t * t + k3 * t * t * t); T[q] = 0.5 * (k1 + 2 * k2 * t + 3 * k3 * t * t); } };
  const away = (x, y, z) => {
    // the nearest of the short straight stretches, and from there the nearest place on the curve itself, so that nothing shows of the stretches
    let near = 1e9, u = 0; for (let i = 0; i < N; i++) { const g = segs[i], a = g.a, X = x - a[0], Y = y - a[1], Z = z - a[2], raw = (X * g.d[0] + Y * g.d[1] + Z * g.d[2]) / g.ll, t = raw < 0 ? 0 : raw > 1 ? 1 : raw, h = a[3] + g.h * t, d = ((X - g.d[0] * t) ** 2 + (Y - g.d[1] * t) ** 2 + (Z - g.d[2] * t) ** 2) / (h * h); if (d < near) { near = d; u = (i + t) / sub; } }
    for (let k = 0; k < 4; k++) { on(u); const l = T[0] * T[0] + T[1] * T[1] + T[2] * T[2] || 1e-9, st = ((x - C[0]) * T[0] + (y - C[1]) * T[1] + (z - C[2]) * T[2]) / l; u = clamp(u + clamp(st, -0.2, 0.2), 0, n - 1); } on(u);
    const dx = x - C[0], dy = y - C[1], dz = z - C[2], tl = hypot(T[1], T[2]) || 1e-6, ty = T[1] / tl, tz = T[2] / tl, q = u * sub, i = min(N - 1, Math.floor(q)), s = (S[i] + (S[i + 1] - S[i]) * (q - i)) / long, h = max(1e-4, C[3]); let w = max(1e-4, C[4]); const v = dy * tz - dz * ty, e = dy * ty + dz * tz; if (egg) w *= egg(s, clamp(v / h, -1.2, 1.2)); hit.s = s; hit.v = v / h;
    const c = min(w, h), U = dx / w, V = v / h, E = e / c, k = sqrt(U * U + V * V + E * E); return k < 1e-6 ? -c : (k * (k - 1)) / sqrt((U / w) ** 2 + (V / h) ** 2 + (E / c) ** 2);
  };
  const sAt = (q) => { let b = 0, m = 1e9; for (let i = 0; i <= N; i++) { const d = hypot(P[i][1] - q[1], P[i][2] - q[2]); if (d < m) { m = d; b = S[i] / long; } } return b; }, turns = (carried?.at || []).map((q, i) => { const s = typeof q === 'number' ? q : sAt(q), r = (Array.isArray(carried.soft) ? carried.soft[i] : carried.soft) || 0.06; return [s - r, s + r]; });
  const bones = (s) => { let p = 0; for (const [a, b] of turns) p += soft(a, b, s); const i = Math.floor(p), f = p - i, B = carried.bones; return f > 0.002 && i + 1 < B.length ? [[B[i], 1 - f], [B[i + 1], f]] : [[B[min(i, B.length - 1)], 1]]; };
  return { away, bones, hit, mid, reach, k: melt, P };
}
// A round limb that may go any way, sideways too: an arm, a feeler, the leg of an insect. places: [x, y, z, how thick]; joints: which of the places are joints
export function chain(places, { sub = 4, carried = null, melt = 0.03 } = {}) {
  const n = places.length, at = (i) => places[clamp(i, 0, n - 1)], P = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) P.push(spline(at, i, k / sub)); P.push([...at(n - 1)]);
  const N = P.length - 1, segs = P.slice(0, N).map((a, i) => { const b = P[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return { a, d, ll: d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-9, r: b[3] - a[3] }; }), mid = [0, 1, 2].map((k) => (min(...P.map((p) => p[k])) + max(...P.map((p) => p[k]))) / 2), reach = max(...P.map((p) => hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) + p[3])), hit = { s: 0 };
  const balls = Array.from({ length: Math.ceil(N / 4) }, (_, b) => { const l = P.slice(b * 4, min(N, b * 4 + 4) + 1), c = [0, 1, 2].map((k) => (l[0][k] + l.at(-1)[k]) / 2); return [...c, max(...l.map((p) => hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) + p[3]))]; });
  const away = (x, y, z) => { let m = 1e9; for (let i = 0; i < N; i++) { if (i % 4 === 0) { const b = balls[i / 4]; if (hypot(x - b[0], y - b[1], z - b[2]) - b[3] > m) { i += 3; continue; } } const g = segs[i], X = x - g.a[0], Y = y - g.a[1], Z = z - g.a[2], t = clamp((X * g.d[0] + Y * g.d[1] + Z * g.d[2]) / g.ll), v = hypot(X - g.d[0] * t, Y - g.d[1] * t, Z - g.d[2] * t) - g.a[3] - g.r * t; if (v < m) { m = v; hit.s = (i + t) / N; } } return m; };
  const { bones: B, joints, soft: w = 0.05 } = carried, bones = (s) => { let p = 0; for (const j of joints) p += soft(j / (n - 1) - w, j / (n - 1) + w, s); const i = Math.floor(p), f = p - i; return f > 0.002 && i + 1 < B.length ? [[B[i], 1 - f], [B[i + 1], f]] : [[B[min(i, B.length - 1)], 1]]; };
  return { away, bones, hit, mid, reach, k: melt, P };
}
