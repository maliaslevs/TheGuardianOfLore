// What an uploaded model is like inside: how thick it is everywhere, and what sticks out of it. A model is only a skin; here it
// is filled with small cubes, so that a leg can be told from the leg beside it, and a wing from the body under it.
// (Plain sums without 3D, so it can be tested without a page.)
//   T: its triangles, nine numbers each · N: how many cubes long it is
const { max, min, ceil, floor, hypot, sqrt } = Math, NEAR = [];
for (let z = -1; z < 2; z++) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) if (x || y || z) NEAR.push([x, y, z, hypot(x, y, z)]);

export function solidOf(T, N = 84) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < T.length; i++) { const k = i % 3, v = T[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const long = max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); if (!(long > 0) || !Number.isFinite(long)) return null;
  const cell = long / N, PAD = 3, [nx, ny, nz] = [0, 1, 2].map((k) => ceil((hi[k] - lo[k]) / cell) + PAD * 2), from = lo.map((v) => v - PAD * cell), all = nx * ny * nz, skin = new Uint8Array(all), cubeAt = (x, y, z) => floor((x - from[0]) / cell) + nx * (floor((y - from[1]) / cell) + ny * floor((z - from[2]) / cell));
  // the skin, in cubes
  for (let i = 0; i < T.length; i += 9) {
    const [ax, ay, az] = [T[i], T[i + 1], T[i + 2]], ux = T[i + 3] - ax, uy = T[i + 4] - ay, uz = T[i + 5] - az, vx = T[i + 6] - ax, vy = T[i + 7] - ay, vz = T[i + 8] - az, n = max(1, ceil(max(hypot(ux, uy, uz), hypot(vx, vy, vz), hypot(ux - vx, uy - vy, uz - vz)) / (cell * 0.75)));
    for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const p = a / n, q = b / n; skin[cubeAt(ax + ux * p + vx * q, ay + uy * p + vy * q, az + uz * p + vz * q)] = 1; }
  }
  // what is inside: all that the air around it does not reach …
  const air = new Uint8Array(all), to = [0]; air[0] = 1; const steps = [[1, 0, 0, 1], [-1, 0, 0, -1], [0, 1, 0, nx], [0, -1, 0, -nx], [0, 0, 1, nx * ny], [0, 0, -1, -nx * ny]];
  while (to.length) { const c = to.pop(), x = c % nx, y = floor(c / nx) % ny, z = floor(c / (nx * ny)); for (const [a, b, d, o] of steps) { if (x + a < 0 || x + a >= nx || y + b < 0 || y + b >= ny || z + d < 0 || z + d >= nz) continue; const q = c + o; if (!air[q] && !skin[q]) { air[q] = 1; to.push(q); } } }
  // … or, where its skin has holes, all that has skin on every side of it
  const shut = new Uint8Array(all).fill(3), line = (n, first, step) => { let a = -1, b = -1; for (let i = 0; i < n; i++) if (skin[first + i * step]) { if (a < 0) a = i; b = i; } for (let i = 0; i < n; i++) if (a < 0 || i < a || i > b) shut[first + i * step] = 0; };
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) line(nx, nx * (y + ny * z), 1); for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) line(ny, x + nx * ny * z, nx); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) line(nz, x + nx * y, nx * ny);
  let filled = 0, closed = 0; for (let i = 0; i < all; i++) if (!skin[i]) { if (!air[i]) filled++; if (shut[i]) closed++; } const open = filled < closed * 0.4; let full = new Uint8Array(all); for (let i = 0; i < all; i++) full[i] = skin[i] || !air[i] || (open && shut[i]) ? 1 : 0;

  // the largest part that hangs together; parts that only just miss each other are taken together
  let part = null; for (let grown = 0; grown < 3; grown++) {
    part = new Int32Array(all); let n = 0, best = 0, most = 0, sum = 0; for (let i = 0; i < all; i++) { if (!full[i] || part[i]) continue; n++; let size = 0; const go = [i]; part[i] = n; while (go.length) { const c = go.pop(); size++; for (const [x, y, z] of NEAR) { const q = c + x + nx * (y + ny * z); if (full[q] && !part[q]) { part[q] = n; go.push(q); } } } sum += size; if (size > most) { most = size; best = n; } }
    for (let i = 0; i < all; i++) part[i] = part[i] === best && best ? 1 : 0; if (most > sum * 0.93 || grown === 2) break;
    const wide = full.slice(); for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const c = x + nx * (y + ny * z); if (full[c]) for (const [, , , o] of steps) wide[c + o] = 1; } full = wide;
  }
  const cubes = []; for (let i = 0; i < all; i++) if (part[i]) cubes.push(i); const n = cubes.length, id = new Int32Array(all).fill(-1); cubes.forEach((c, i) => { id[c] = i; });
  // how deep under the skin each is, in cubes
  const deep = new Float32Array(all); for (const c of cubes) deep[c] = 1e6; const pass = (list, dirs) => { for (const c of list) { let v = deep[c]; for (const [o, l] of dirs) { const q = deep[c + o] + l; if (q < v) v = q; } deep[c] = v; } }, before = NEAR.filter(([x, y, z]) => z < 0 || (!z && (y < 0 || (!y && x < 0)))).map(([x, y, z, l]) => [x + nx * (y + ny * z), l]), after = before.map(([o, l]) => [-o, l]); pass(cubes, before); pass([...cubes].reverse(), after);
  const dt = new Float32Array(n), P = new Float32Array(n * 3); cubes.forEach((c, i) => { dt[i] = deep[c]; P[i * 3] = from[0] + ((c % nx) + 0.5) * cell; P[i * 3 + 1] = from[1] + ((floor(c / nx) % ny) + 0.5) * cell; P[i * 3 + 2] = from[2] + (floor(c / (nx * ny)) + 0.5) * cell; });
  // who is beside whom
  const next = new Int32Array(n * 26); for (let i = 0; i < n; i++) for (let k = 0; k < 26; k++) { const [x, y, z] = NEAR[k]; next[i * 26 + k] = id[cubes[i] + x + nx * (y + ny * z)]; }
  const find = (x, y, z) => { const [a, b, c] = [x, y, z].map((v, k) => floor((v - from[k]) / cell)); return a < 0 || b < 0 || c < 0 || a >= nx || b >= ny || c >= nz ? -1 : id[a + nx * (b + ny * c)]; };
  // the cube of it that is nearest to a place
  const nearest = (x, y, z) => { const hit = find(x, y, z); if (hit >= 0) return hit; let best = 0, far = Infinity; for (let i = 0; i < n; i++) { const d = (P[i * 3] - x) ** 2 + (P[i * 3 + 1] - y) ** 2 + (P[i * 3 + 2] - z) ** 2; if (d < far) { far = d; best = i; } } return best; };
  return { n, P, dt, next, cell, long, lo, hi, dims: [nx, ny, nz], from, id, find, nearest, open };
}
export const STEP = NEAR.map((q) => q[3]);

// a list that always gives its smallest first
export function heap(most) {
  let n = 0; const K = new Float64Array(most), W = new Int32Array(most);
  return {
    get size() { return n; },
    push(k, w) { let i = n++; while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; W[i] = W[p]; i = p; } K[i] = k; W[i] = w; },
    pop() { const w = W[0], k = K[--n], x = W[n]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; W[i] = W[c]; i = c; } K[i] = k; W[i] = x; return w; },
  };
}

// The ways from one cube to all the others, keeping to the middle of whatever they go through:
//   → { up: who comes before each on its way, order: all of them, those nearer to the start first }
export function waysFrom(S, root) {
  const { n, dt, next } = S, cost = new Float64Array(n).fill(Infinity), up = new Int32Array(n).fill(-1), step = new Float32Array(n), done = new Uint8Array(n), order = new Int32Array(n), H = heap(n * 14); let m = 0; cost[root] = 0; H.push(0, root);
  while (H.size) { const v = H.pop(); if (done[v]) continue; done[v] = 1; order[m++] = v; for (let k = 0; k < 26; k++) { const q = next[v * 26 + k]; if (q < 0 || done[q]) continue; const c = cost[v] + STEP[k] / (dt[q] * dt[q]); if (c < cost[q]) { cost[q] = c; up[q] = v; step[q] = STEP[k]; H.push(c, q); } } }
  return { root, up, step, order: order.subarray(0, m) };
}

// What sticks out: the ends of it, the furthest first → [{ tip, path: the cubes from where it leaves the ways before it, long (cubes) }]
//   least: how far something has to stick out to count, in cubes
export function endsOf(S, W, least, most = 44) {
  const { n, dt } = S, { up, step, order, root } = W, on = new Uint8Array(n), far = new Float32Array(n), join = new Int32Array(n), out = []; on[root] = 1;
  while (out.length < most) {
    let best = -1, long = least; for (let i = 0; i < order.length; i++) { const v = order[i]; if (on[v]) { far[v] = 0; join[v] = v; continue; } const p = up[v]; far[v] = far[p] + step[v]; join[v] = join[p]; const l = far[v] - dt[join[v]] * 1.45; if (l > long) { long = l; best = v; } }
    if (best < 0) break; const path = []; for (let v = best; !on[v]; v = up[v]) path.push(v); path.push(join[best]); path.reverse(); path.forEach((v) => { on[v] = 1; }); out.push({ tip: best, path, long: far[best] });
  }
  return out;
}
export const wayTo = (W, v) => { const l = []; for (let q = v; q >= 0; q = W.up[q]) l.push(q); return l.reverse(); };
export const meanOf = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
export const middleOf = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[floor((s.length - 1) / 2)] : 0; };
export const rootMean = (l) => sqrt(meanOf(l.map((v) => v * v)));
export const within = (v, a, b) => max(a, min(b, v));
