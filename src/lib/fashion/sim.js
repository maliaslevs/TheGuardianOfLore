// Cloth that falls. A garment is a net of points that is sewn together, hung on a body and left to gravity until it lies
// still. Cloth hardly stretches, it only bends: so where there is more of it than room, it folds by itself.
//   After "XPBD" (Macklin, Müller, Chentanez 2016), "Small steps in physics simulation" (Macklin and others 2019) and Müller's five
//   tricks for cloth that touches itself: many short steps with one round each, points kept apart by no more than they are on the
//   pattern, a highest speed, and friction that cannot overshoot.
const { hypot, min, max, floor, sqrt, abs } = Math;

// how far places are from a body, worked out once per place and only where it is asked for
export function field(of, [lo, hi], s = 0.01) {
  const nx = Math.ceil((hi[0] - lo[0]) / s) + 2, ny = Math.ceil((hi[1] - lo[1]) / s) + 2, nz = Math.ceil((hi[2] - lo[2]) / s) + 2, D = new Float32Array(nx * ny * nz).fill(NaN), out = [0, 0, 0, 0];
  const v = (i, j, k) => { const q = i + nx * (j + ny * k); let d = D[q]; if (d !== d) d = D[q] = of(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s); return d; };
  // → [how far, the way out x, y, z]
  return (x, y, z) => {
    let a = (x - lo[0]) / s, b = (y - lo[1]) / s, c = (z - lo[2]) / s; if (a < 0 || b < 0 || c < 0 || a >= nx - 1 || b >= ny - 1 || c >= nz - 1) { out[0] = 9; return out; } const i = floor(a), j = floor(b), k = floor(c); a -= i; b -= j; c -= k;
    const v0 = v(i, j, k), v1 = v(i + 1, j, k), v2 = v(i, j + 1, k), v3 = v(i + 1, j + 1, k), v4 = v(i, j, k + 1), v5 = v(i + 1, j, k + 1), v6 = v(i, j + 1, k + 1), v7 = v(i + 1, j + 1, k + 1), A = 1 - a, B = 1 - b, C = 1 - c;
    const x00 = v0 * A + v1 * a, x10 = v2 * A + v3 * a, x01 = v4 * A + v5 * a, x11 = v6 * A + v7 * a; out[0] = (x00 * B + x10 * b) * C + (x01 * B + x11 * b) * c;
    const gx = ((v1 - v0) * B + (v3 - v2) * b) * C + ((v5 - v4) * B + (v7 - v6) * b) * c, gy = (x10 - x00) * C + (x11 - x01) * c, gz = (x01 - x00) * B + (x11 - x10) * b, l = hypot(gx, gy, gz) || 1; out[1] = gx / l; out[2] = gy / l; out[3] = gz / l; return out;
  };
}

// x: where the points are [x, y, z, …] · tris · rest(a, b): how far apart two points are on the pattern, or how far they are now
//   heavy(i): 0 holds it fast · pins: [i, a, b, t]: sewn to the place between two others · M: how each point is carried from where the body was made to where it stands (12 numbers), or none
//   hit(x, y, z) → a `field` · gap: how far off it the cloth stays · thick: how far apart cloth lies on cloth · stiff: 0 (falls softly) to 1 (keeps its shape) · puff: air in it
export function sim({ x, tris, rest, heavy = () => 1, pins = [], M = null, hit = null, gap = 0.006, thick = 0.006, stiff = 0.2, shear = 0, puff = null, floorY = -9, grip = 0.35, seed = 0 }) {
  const n = x.length / 3, X = Float64Array.from(x), P = Float64Array.from(x), v = new Float64Array(n * 3), w = new Float64Array(n), start = Float64Array.from(x); for (let i = 0; i < n; i++) w[i] = heavy(i);
  // its threads, and across every one of them what keeps it from creasing sharply
  const seen = new Map(), E = [], R = [], B = [], BR = [], near = Array.from({ length: n }, () => new Set());
  for (let t = 0; t < tris.length; t += 3) for (let k = 0; k < 3; k++) { const a = tris[t + k], b = tris[t + (k + 1) % 3], c = tris[t + (k + 2) % 3], key = a < b ? a * 1e6 + b : b * 1e6 + a, o = seen.get(key); if (o === undefined) { seen.set(key, c); E.push(a, b); R.push(rest(a, b)); near[a].add(b); near[b].add(a); } else if (o !== c) { B.push(o, c, a, b); } }
  const e = Uint32Array.from(E), r = Float64Array.from(R), m = r.length, len = new Map(); for (let i = 0; i < m; i++) { const a = e[i * 2], b = e[i * 2 + 1]; len.set(a < b ? a * 1e6 + b : b * 1e6 + a, r[i]); }
  const L = (a, b) => len.get(a < b ? a * 1e6 + b : b * 1e6 + a); // (how far the two corners are apart when it lies flat)
  for (let q = 0; q < B.length; q += 4) { const [o, c, a, b] = B.slice(q, q + 4), l = L(a, b), p1 = L(a, o), p2 = L(b, o), q1 = L(a, c), q2 = L(b, c), u1 = (l * l + p1 * p1 - p2 * p2) / (2 * l), u2 = (l * l + q1 * q1 - q2 * q2) / (2 * l), h1 = sqrt(max(0, p1 * p1 - u1 * u1)), h2 = sqrt(max(0, q1 * q1 - u2 * u2)); BR.push(hypot(u1 - u2, h1 + h2)); }
  const be = Uint32Array.from(B), br = Float64Array.from(BR), soft = 10 ** (2.3 - 3.2 * stiff);
  const I = M && new Float64Array(n * 12), turned = () => { for (let i = 0; i < n; i++) { // back to where the body was made
    const q = i * 12, a = M[q], b = M[q + 1], c = M[q + 2], d = M[q + 4], f = M[q + 5], g = M[q + 6], h = M[q + 8], j = M[q + 9], k = M[q + 10], D = a * (f * k - g * j) - b * (d * k - g * h) + c * (d * j - f * h), T = [M[q + 3], M[q + 7], M[q + 11]], N = [(f * k - g * j) / D, (c * j - b * k) / D, (b * g - c * f) / D, (g * h - d * k) / D, (a * k - c * h) / D, (c * d - a * g) / D, (d * j - f * h) / D, (b * h - a * j) / D, (a * f - b * d) / D];
    for (let y = 0; y < 3; y++) { for (let z = 0; z < 3; z++) I[q + y * 4 + z] = N[y * 3 + z]; I[q + y * 4 + 3] = -(N[y * 3] * T[0] + N[y * 3 + 1] * T[1] + N[y * 3 + 2] * T[2]); } } }; if (M) turned();
  const away = (i) => { let a = X[i * 3], b = X[i * 3 + 1], c = X[i * 3 + 2]; if (I) { const q = i * 12, x0 = a, y0 = b, z0 = c; a = I[q] * x0 + I[q + 1] * y0 + I[q + 2] * z0 + I[q + 3]; b = I[q + 4] * x0 + I[q + 5] * y0 + I[q + 6] * z0 + I[q + 7]; c = I[q + 8] * x0 + I[q + 9] * y0 + I[q + 10] * z0 + I[q + 11]; } const o = hit(a, b, c); if (M && o[0] < 1) { const q = i * 12, u = o[1], s = o[2], t = o[3]; o[1] = M[q] * u + M[q + 1] * s + M[q + 2] * t; o[2] = M[q + 4] * u + M[q + 5] * s + M[q + 6] * t; o[3] = M[q + 8] * u + M[q + 9] * s + M[q + 10] * t; } return o; };
  // which points could touch before the next look: sorted into boxes, and only half of the boxes round each are asked
  const SZ = 1 << Math.ceil(Math.log2(n * 2)), head = new Int32Array(SZ + 1), cell = new Int32Array(n), order = new Int32Array(n), cx = new Int32Array(n * 3); let pairs = new Int32Array(1 << 16), far = new Float32Array(1 << 15), np = 0;
  const box = (a, b, c) => (Math.imul(a, 92837111) ^ Math.imul(b, 689287499) ^ Math.imul(c, 283923481)) & (SZ - 1), HALF = []; for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) for (let u = -1; u <= 1; u++) if (p > 0 || (p === 0 && (q > 0 || (q === 0 && u >= 0)))) HALF.push([p, q, u]);
  const look = () => {
    const s = thick * 1.8, s2 = s * s; head.fill(0); np = 0; for (let i = 0; i < n; i++) { const a = floor(X[i * 3] / s), b = floor(X[i * 3 + 1] / s), c = floor(X[i * 3 + 2] / s); cx[i * 3] = a; cx[i * 3 + 1] = b; cx[i * 3 + 2] = c; head[(cell[i] = box(a, b, c))]++; }
    let sum = 0; for (let i = 0; i <= SZ; i++) { sum += head[i]; head[i] = sum; } for (let i = 0; i < n; i++) order[--head[cell[i]]] = i;
    for (let i = 0; i < n; i++) for (const [p, q, u] of HALF) { const a = cx[i * 3] + p, b = cx[i * 3 + 1] + q, c = cx[i * 3 + 2] + u, k = box(a, b, c), own = !p && !q && !u; for (let o = head[k]; o < head[k + 1]; o++) { const j = order[o]; if (own && j <= i) continue; if (cx[j * 3] !== a || cx[j * 3 + 1] !== b || cx[j * 3 + 2] !== c || !(w[i] || w[j])) continue; const dx = X[i * 3] - X[j * 3], dy = X[i * 3 + 1] - X[j * 3 + 1], dz = X[i * 3 + 2] - X[j * 3 + 2]; if (dx * dx + dy * dy + dz * dz > s2 || near[i].has(j)) continue;
      if (np * 2 + 2 > pairs.length) { const m1 = new Int32Array(pairs.length * 2); m1.set(pairs); pairs = m1; const m2 = new Float32Array(far.length * 2); m2.set(far); far = m2; } pairs[np * 2] = i; pairs[np * 2 + 1] = j; far[np++] = min(thick, 0.9 * hypot(start[i * 3] - start[j * 3], start[i * 3 + 1] - start[j * 3 + 1], start[i * 3 + 2] - start[j * 3 + 2])); } }
  };
  const pi = Int32Array.from(pins.flatMap((p) => p.slice(0, 3))), pt = Float64Array.from(pins.map((p) => p[3]));
  const link = (a, b, l, c) => { const p = a * 3, q = b * 3, wa = w[a], wb = w[b], s = wa + wb; if (!s) return; const dx = X[p] - X[q], dy = X[p + 1] - X[q + 1], dz = X[p + 2] - X[q + 2], d = sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, k = (l - d) / (s + c) / d; X[p] += dx * k * wa; X[p + 1] += dy * k * wa; X[p + 2] += dz * k * wa; X[q] -= dx * k * wb; X[q + 1] -= dy * k * wb; X[q + 2] -= dz * k * wb; };
  if (seed) for (let i = 0; i < n; i++) if (w[i]) for (let k = 0; k < 3; k++) X[i * 3 + k] += seed * Math.sin(i * 12.9898 + k * 78.233 + (i % 7) * 3.1);
  return {
    X, n, edges: e, pairs: () => np,
    // how much longer than its pattern the cloth is, on average and at worst
    strain() { let s = 0, w1 = 0; for (let i = 0; i < m; i++) { const a = e[i * 2] * 3, b = e[i * 2 + 1] * 3, q = max(0, hypot(X[a] - X[b], X[a + 1] - X[b + 1], X[a + 2] - X[b + 2]) / r[i] - 1); s += q; w1 = max(w1, q); } return [s / m, w1]; },
    speed() { let s = 0; for (let i = 0; i < n * 3; i++) s += v[i] * v[i]; return sqrt(s / n); },
    run(seconds, { h = 1 / 900, calm = 2, g = 9.8, top = 0.4, move = null } = {}) {
      const steps = Math.round(seconds / h), most = min(top, (0.45 * thick) / h), keep = Math.exp(-calm * h), bc = soft, sc = shear / (h * h);
      for (let q = 0; q < steps; q++) {
        if (move && q % 16 === 0) { move(Math.min(1, (q + 16) / steps), X, P); turned(); } // (the wearer moves: M is filled anew, and what is held fast goes along)
        if (q % 8 === 0) look(); // (points never move further than half a thickness between two looks)
        for (let i = 0; i < n; i++) { const p = i * 3; if (!w[i]) { P[p] = X[p]; P[p + 1] = X[p + 1]; P[p + 2] = X[p + 2]; continue; } v[p + 1] -= g * h; const s = hypot(v[p], v[p + 1], v[p + 2]), k = s > most ? most / s : 1; for (let j = 0; j < 3; j++) { v[p + j] *= k; P[p + j] = X[p + j]; X[p + j] += v[p + j] * h; } }
        if (puff) for (let t = 0; t < tris.length; t += 3) { const a = tris[t] * 3, b = tris[t + 1] * 3, c = tris[t + 2] * 3, f = puff(tris[t]); if (!f) continue; const ax = X[b] - X[a], ay = X[b + 1] - X[a + 1], az = X[b + 2] - X[a + 2], bx = X[c] - X[a], by = X[c + 1] - X[a + 1], bz = X[c + 2] - X[a + 2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = hypot(nx, ny, nz) || 1, k = (f * h * h) / 3 / l; for (const i of [a, b, c]) if (w[i / 3]) { X[i] += nx * k; X[i + 1] += ny * k; X[i + 2] += nz * k; } }
        for (let i = 0; i < m; i++) link(e[i * 2], e[i * 2 + 1], r[i], sc);
        for (let i = 0; i < br.length; i++) link(be[i * 4], be[i * 4 + 1], br[i], bc);
        for (let q2 = 0; q2 < pt.length; q2++) { const i = pi[q2 * 3], a = pi[q2 * 3 + 1], b = pi[q2 * 3 + 2], t = pt[q2], p = i * 3, A = a * 3, C = b * 3, s = 1 - t, W = w[i] + w[a] * s * s + w[b] * t * t; if (!W) continue; for (let j = 0; j < 3; j++) { const d = (X[A + j] * s + X[C + j] * t - X[p + j]) / W; X[p + j] += d * w[i]; X[A + j] -= d * w[a] * s; X[C + j] -= d * w[b] * t; } }
        for (let i = 0; i < np; i++) { const a = pairs[i * 2], b = pairs[i * 2 + 1], p = a * 3, u = b * 3, dx = X[p] - X[u], dy = X[p + 1] - X[u + 1], dz = X[p + 2] - X[u + 2], d2 = dx * dx + dy * dy + dz * dz, f = far[i]; if (d2 >= f * f) continue; const d = sqrt(d2) || 1e-9, s = w[a] + w[b], k = (f - d) / d / s * 0.5, ka = k * w[a], kb = k * w[b]; X[p] += dx * ka; X[p + 1] += dy * ka; X[p + 2] += dz * ka; X[u] -= dx * kb; X[u + 1] -= dy * kb; X[u + 2] -= dz * kb; P[p] += dx * ka; P[p + 1] += dy * ka; P[p + 2] += dz * ka; P[u] -= dx * kb; P[u + 1] -= dy * kb; P[u + 2] -= dz * kb; // (moved apart, but not set moving: or it would never lie still)
          for (let j = 0; j < 3; j++) { const va = X[p + j] - P[p + j], vb = X[u + j] - P[u + j], mid = (va + vb) / 2; if (w[a]) X[p + j] += (mid - va) * 0.2; if (w[b]) X[u + j] += (mid - vb) * 0.2; } }
        if (hit) for (let i = 0; i < n; i++) { if (!w[i]) continue; const o = away(i), pen = gap - o[0]; if (pen <= 0) continue; const p = i * 3; X[p] += o[1] * pen; X[p + 1] += o[2] * pen; X[p + 2] += o[3] * pen; P[p] += o[1] * pen * 0.9; P[p + 1] += o[2] * pen * 0.9; P[p + 2] += o[3] * pen * 0.9; const dx = X[p] - P[p], dy = X[p + 1] - P[p + 1], dz = X[p + 2] - P[p + 2], dn = dx * o[1] + dy * o[2] + dz * o[3], tx = dx - dn * o[1], ty = dy - dn * o[2], tz = dz - dn * o[3], l = hypot(tx, ty, tz), k = l ? min(1, (grip * pen) / l) : 0; X[p] -= tx * k; X[p + 1] -= ty * k; X[p + 2] -= tz * k; }
        for (let i = 0; i < n; i++) { const p = i * 3; if (!w[i]) continue; if (X[p + 1] < floorY) { X[p + 1] = floorY; X[p] = P[p]; X[p + 2] = P[p + 2]; } for (let j = 0; j < 3; j++) v[p + j] = ((X[p + j] - P[p + j]) / h) * keep; }
      }
      for (const [i, a, b, t] of pins) for (let j = 0; j < 3; j++) X[i * 3 + j] = X[a * 3 + j] * (1 - t) + X[b * 3 + j] * t; return this;
    },
  };
}
