import { STEP, heap } from '@/lib/creature/solid';

// Where the limbs of a person are, looked up in the model filled with small cubes (see creature/solid.js): a leg is told from the one beside it also
// where boots or knees touch, an arm is found however far it is held out, and hair beside it is no part of it.
// Everything is counted in heights of the model: [to its left, up, to the front].
const { abs, max, min, hypot, floor, round, PI, sin, cos } = Math, clamp = (v, a, b) => max(a, min(b, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- slices ----
// what lies apart from each other at a height → [{ n: its cubes, x, z: the middle, x0, x1, z0, z1, cells: [[x, z]] }]
export function sliceOf(S, y) {
  const { dims: [nx, ny, nz], from, cell, id } = S, iy = floor((y - from[1]) / cell), out = []; if (iy < 0 || iy >= ny) return out; const seen = new Uint8Array(nx * nz), full = (x, z) => x >= 0 && z >= 0 && x < nx && z < nz && !seen[x + nx * z] && id[x + nx * (iy + ny * z)] >= 0;
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { if (!full(x, z)) continue; const cells = [], to = [[x, z]]; seen[x + nx * z] = 1; while (to.length) { const [a, b] = to.pop(); cells.push([from[0] + (a + 0.5) * cell, from[2] + (b + 0.5) * cell]); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) if (full(a + u, b + v)) { seen[a + u + nx * (b + v)] = 1; to.push([a + u, b + v]); } } if (cells.length > 2) out.push(blob(cells)); }
  return out;
}
const blob = (cells) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of cells) { x0 = min(x0, x); x1 = max(x1, x); z0 = min(z0, z); z1 = max(z1, z); } return { n: cells.length, x: (x0 + x1) / 2, z: (z0 + z1) / 2, x0, x1, z0, z1, w: x1 - x0, d: z1 - z0, cells }; };

// ---- the legs ----
// about: [x, z] of the hips → { L, R: [[y, x, z, front, back]], from below up, crotch } or null when they are one (a robe)
export function legsOf(S, about) {
  const step = max(S.cell, 0.008), rows = []; for (let y = 0.012; y < 0.54; y += step) rows.push({ y, l: sliceOf(S, y) });
  const pair = (l, was) => {
    let best = null, top = 0; const ok = l.filter((q) => q.w > 0.014 && q.w < 0.19 && q.d > 0.014 && q.d < 0.3 && hypot(q.x - about[0], (q.z - about[1]) * 0.6) < 0.22);
    for (const a of ok) for (const b of ok) {
      const apart = a.x - b.x, like = min(a.n, b.n) / max(a.n, b.n); if (apart < 0.025 || apart > 0.32 || like < 0.3) continue; const mx = (a.x + b.x) / 2, off = abs(mx - about[0]); if (off > 0.07 || abs(a.z - b.z) > 0.16) continue;
      if (l.some((q) => q !== a && q !== b && q.n > max(a.n, b.n) && q.x > b.x && q.x < a.x && !(q.x0 < b.x0 && q.x1 > a.x1))) continue; // (something larger stands between them: these are hands beside a robe)
      const good = (a.n + b.n) * like * (1 - off * 6) * (was ? max(0.05, 1 - (hypot(a.x - was[0].x, a.z - was[0].z) + hypot(b.x - was[1].x, b.z - was[1].z)) * 9) : 1); if (good > top) { top = good; best = [a, b]; }
    } return best;
  };
  let start = -1, most = 0; rows.forEach(({ y, l }, i) => { if (y < 0.06 || y > 0.44) return; const p = pair(l); if (!p) return; const v = min(p[0].n, p[1].n) * (1 - abs(y - 0.24)); if (v > most) { most = v; start = i; } }); if (start < 0) return null;
  const got = new Map([[start, pair(rows[start].l)]]); let high = start;
  // up, over places where they only touch
  for (let i = start + 1, was = got.get(start); i < rows.length && rows[i].y - rows[high].y < 0.1; i++) { const p = pair(rows[i].l, was), near = p && [0, 1].every((k) => abs(p[k].x - was[k].x) < 0.05 && abs(p[k].z - was[k].z) < 0.07); if (near) { got.set(i, p); was = p; high = i; } }
  for (let i = start - 1, was = got.get(start); i >= 0; i--) { const p = pair(rows[i].l, was); if (p && [0, 1].every((k) => abs(p[k].x - was[k].x) < 0.05)) { got.set(i, p); was = p; } }
  const L = [], R = []; let was = got.get(start);
  const halves = (l, [a, b]) => { const mid = (a.x + b.x) / 2, one = l.filter((q) => q.x1 > b.x && q.x0 < a.x).sort((p, q) => q.n - p.n)[0]; if (!one) return null; const near = (o, w) => { const c = one.cells.filter(([x]) => (x - mid) * w > 0 && abs(x - o.x) < o.w / 2 + 0.03); return c.length > 2 ? blob(c) : null; }, p = near(a, 1), q = near(b, -1); return p && q ? [p, q] : null; };
  const fill = (i) => { const p = got.get(i) || halves(rows[i].l, was); if (!p) return; was = p; [L, R].forEach((l, k) => l.push([rows[i].y, p[k].x, p[k].z, p[k].z1, p[k].z0])); };
  for (let i = start; i <= high; i++) fill(i); was = got.get(start); for (let i = start - 1; i >= 0; i--) fill(i); for (const l of [L, R]) l.sort((a, b) => a[0] - b[0]);
  return L.length > 6 && rows[high].y - rows[start].y + rows[start].y > 0.1 ? { L, R, crotch: rows[high].y } : null;
}
// how high the ankle is: where the shoe has drawn back to the shin
export function ankleOf(l) {
  const at = (from, to, k) => { const q = l.filter((p) => p[0] >= from && p[0] <= to).map((p) => p[k]).sort((a, b) => a - b); return q.length ? q[floor(q.length / 2)] : null; }, shin = at(0.15, 0.22, 3), toe = max(...l.filter((p) => p[0] < 0.07).map((p) => p[3])); if (shin === null || !(toe - shin > 0.02)) return { y: 0.06, toe: Number.isFinite(toe) ? toe : null };
  const low = l.filter((p) => p[0] < 0.17 && p[3] > shin + (toe - shin) * 0.42).map((p) => p[0]); return { y: clamp(max(...low, 0.03) + 0.012, 0.045, 0.115), toe };
}

// ---- the head ----
// Seen from the side the chin stands out over the throat: → { y, z: the front of the throat } or null
export function chinOf(S, mid, low = 0.7, high = 0.92) {
  const { dims: [, , nz], from, cell, find } = S, row = []; for (let y = low; y < high; y += cell) { let f = null; const l = []; for (let k = -1; k < 2; k++) for (let z = nz - 1; z >= 0; z--) { const Z = from[2] + (z + 0.5) * cell; if (find(mid + k * cell, y, Z) >= 0) { l.push(Z); break; } } if (l.length) f = l.sort((a, b) => a - b)[floor(l.length / 2)]; row.push([y, f]); }
  let best = null, most = 0.011; const n = max(1, round(0.012 / cell)); for (let i = n; i < row.length - n; i++) { const a = row[i - n][1], b = row[i + n][1]; if (a === null || b === null) continue; const back = b - a; if (back <= most) continue; const face = row.slice(i + n, i + n + round(0.05 / cell)).every(([, f]) => f !== null && f > a + 0.004); if (!face) continue; most = back; best = { y: row[i][0], z: a }; } return best;
}

// ---- the arms ----
// Looks from the shoulders for the way that stays inside something thin → { L, R: [elbow, wrist, tip], free: how much air is around them, 0 to 1 } or null
//   s: { L, R } the shoulders · long: how long an arm is at least and at most
export function armsOf(S, s, mid) {
  const { id, cell, from: [fx, fy, fz], dims: [nx, ny, nz] } = S, at3 = (px, py, pz) => { const x = floor((px - fx) / cell), y = floor((py - fy) / cell), z = floor((pz - fz) / cell); return x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz && id[x + nx * (y + ny * z)] >= 0 ? 1 : 0; }, inside = (p) => at3(p[0], p[1], p[2]), ring = [...Array(10)].map((_, i) => (i / 10) * PI * 2);
  const across = (d) => { const k = abs(d[2]) < 0.8 ? [0, 0, 1] : [0, 1, 0], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n = (v) => { const l = hypot(...v) || 1; return v.map((x) => x / l); }, u = n(c(d, k)); return [u, n(c(d, u))]; };
  const air = (p, d, r) => { const [u, v] = across(d); let n = 0; for (const a of ring) n += 1 - inside([0, 1, 2].map((i) => p[i] + (u[i] * cos(a) + v[i] * sin(a)) * r)); return n / ring.length; };
  const good = (o, d) => {
    const [u, v] = across(d), spots = ring.map((a) => [0, 1, 2].map((i) => (u[i] * cos(a) + v[i] * sin(a)) * 0.068)); let n = 0, sum = 0; for (let t = 0.09; t < 0.35; t += 0.013) {
      const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t; let core = at3(x, y, z); if (!core) for (let k = 0; k < 4 && !core; k++) { const w = k < 2 ? u : v, e = k % 2 ? 0.014 : -0.014; core = 0.75 * at3(x + w[0] * e, y + w[1] * e, z + w[2] * e); }
      let open = 0; if (core) for (const q of spots) open += 1 - at3(x + q[0], y + q[1], z + q[2]); sum += core * (0.25 + (0.75 * open) / spots.length) - (1 - core) * 0.6; n++;
    } return sum / n;
  };
  const ways = []; for (let a = 4; a <= 128; a += 4) for (let f = -36; f <= 52; f += 8) { const A = (a * PI) / 180, F = (f * PI) / 180; ways.push([sin(A), -cos(A) * cos(F), cos(A) * sin(F) + sin(A) * sin(F) * 0.6].map((v, _, l) => v / hypot(...l))); }
  const turned = (d, w) => [d[0] * w, d[1], d[2]], from = (o, w, [x, y]) => [o[0] + w * x, o[1] + y, o[2]];
  // (the shoulders are only known roughly: a little to every side of them is tried as well)
  const tries = []; for (const x of [-0.015, 0.012, 0.035]) for (const y of [-0.03, 0, 0.025]) tries.push([x, y]); const rated = tries.map((t) => [['L', 1], ['R', -1]].map(([q, w]) => ways.map((d) => good(from(s[q], w, t), turned(d, w))))), sums = rated.map(([a, b]) => max(...a.map((v, i) => v + b[i])) + max(...a) * 0.5 + max(...b) * 0.5), pickT = sums.indexOf(max(...sums)), sides = [['L', 1], ['R', -1]].map(([q, w], k) => ({ q, w, o: from(s[q], w, tries[pickT]), v: rated[pickT][k] }));
  // both alike if that is nearly as good; else each by itself, and one that is lost in hair or a cloak as the other has it
  const top = (v) => v.reduce((b, x, i) => (x > v[b] ? i : b), 0), both = top(ways.map((_, i) => sides[0].v[i] + sides[1].v[i])), own = sides.map((e) => top(e.v)), pick = sides.map((e, k) => (e.v[both] > e.v[own[k]] - 0.1 || e.v[own[k]] < 0.42 ? both : own[k]));
  const walk = ({ o, w }, i) => { // along its middle, to the finger tips
    let d = turned(ways[i], w), p = o.map((v, k) => v + d[k] * 0.07); const l = [o, p], step = 0.01; let far = 0.07, gap = 0, open = 0, n = 0; while (far < 0.56) {
      const q = p.map((v, k) => v + d[k] * step), [u, v] = across(d); let m = 0, a = 0, b = 0; for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) { const e = x * 0.011, f = y * 0.011; if (hypot(e, f) > 0.046) continue; if (inside(q.map((c, k) => c + u[k] * e + v[k] * f))) { m++; a += e; b += f; } }
      far += step; if (m < 2) { gap++; if (gap > 2) break; p = q; continue; } gap = 0; const k = 0.45, r = q.map((c, j) => c + (u[j] * a + v[j] * b) * (k / m)), t = r.map((c, j) => c - p[j]), len = hypot(...t), next = d.map((c, j) => c * 0.72 + (t[j] / len) * 0.28), nl = hypot(...next); d = next.map((c) => c / nl); p = r; l.push(p); if (far > 0.12 && far < 0.4) { open += air(p, d, 0.068); n++; }
    }
    // drawn to the middle of what is around it, a few times, and kept smooth
    for (let turn = 0; turn < 6; turn++) { const was = l.map((q) => [...q]); for (let i = 5; i < l.length - 2; i++) { const e = was[min(l.length - 1, i + 4)].map((c, k) => c - was[max(0, i - 4)][k]), m = hypot(...e) || 1, [u, v] = across(e.map((c) => c / m)); let c = 0, a = 0, b = 0; for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) { const f = x * 0.011, g = y * 0.011; if (hypot(f, g) > 0.056) continue; if (inside(was[i].map((q, k) => q + u[k] * f + v[k] * g))) { c++; a += f; b += g; } } if (c) l[i] = was[i].map((q, k) => (q + (u[k] * a + v[k] * b) / c) * 0.5 + ((was[i - 1][k] + was[min(l.length - 1, i + 1)][k]) / 2) * 0.5); } }
    // the shoulder is where the upper arm, drawn on, comes nearest to where shoulders are
    const A = l[min(9, l.length - 1)], C = l[min(20, l.length - 1)], e = C.map((c, k) => c - A[k]), m = hypot(...e) || 1, D = e.map((c) => c / m), g = w > 0 ? s.L : s.R, t = clamp(D.reduce((q, c, k) => q + c * (g[k] - A[k]), 0), -0.2, -0.03), S0 = A.map((c, k) => (c + D[k] * t + g[k]) / 2); l.splice(0, min(9, l.length - 1), S0); return { l, open: n ? open / n : 0 };
  };
  const got = sides.map((e, k) => ({ ...walk(e, pick[k]), v: e.v[pick[k]] })), length = ({ l }) => l.slice(1).reduce((n, p, i) => n + hypot(...p.map((c, k) => c - l[i][k])), 0), at = ({ l }, far) => { let n = 0; for (let i = 1; i < l.length; i++) { const d = hypot(...l[i].map((c, k) => c - l[i - 1][k])); if (n + d >= far) return l[i - 1].map((c, k) => c + (l[i][k] - c) * ((far - n) / d)); n += d; } return l.at(-1); };
  let long = got.map(length); const fine = got.map((g, i) => g.v > 0.38 && long[i] > 0.24 && long[i] < 0.52); if (!fine[0] && !fine[1]) return null;
  // one side found and the other not, or much longer (it ran on into something it holds): mirrored
  const mirror = (g, from, to) => ({ ...g, l: g.l.map((p) => [to[0] - (p[0] - from[0]), p[1] - from[1] + to[1], p[2] - from[2] + to[2]]) }), better = !fine[1] || (fine[0] && got[0].v >= got[1].v) ? 0 : 1, other = 1 - better;
  // (or one of them is something else: a plait or a sash beside it. An arm is likely where the other one has it, if there is anything)
  if (fine[0] && fine[1]) { const m = mirror(got[better], sides[better].o, sides[other].o), a = at(m, 0.2), b = at(got[other], 0.2), c = at(m, 0.32); if (hypot(...a.map((v, k) => v - b[k])) > 0.055 && inside(a) && inside(c) && inside(at(m, 0.26))) { got[other] = { ...walk({ o: sides[other].o, w: sides[other].w }, pick[better]), v: got[better].v }; if (hypot(...a.map((v, k) => v - at(got[other], 0.2)[k])) > 0.05) got[other] = { ...m, v: got[better].v }; long = got.map(length); } }
  if (!fine[other] || abs(long[0] - long[1]) > 0.07) { const m = mirror(got[better], sides[better].o, sides[other].o); if (!fine[other] || !m.l.slice(4, -4).some((p) => !inside(p))) got[other] = { ...m, v: got[better].v }; else if (long[other] > long[better]) got[other].cut = long[better]; long = got.map(length); }
  const out = { free: min(got[0].open, got[1].open) }; sides.forEach((e, k) => { const n = got[k].cut || long[k]; out[e.q] = [at(got[k], n * 0.43), at(got[k], n * 0.77), at(got[k], n), got[k].l[0]]; }); out.score = min(got[0].v, got[1].v); return out;
}

// ---- which skin goes with an arm ----
// For each cube how much it is of the left and of the right arm: what is reached from an arm sooner than from the rest of the body, going through the body itself.
//   arms: { L, R: the way along each arm } · body: [[from, to, how thick]] the rest
export function armShare(S, arms, body) {
  const { n, dt, next, cell, nearest, P } = S, cost = new Float32Array(n).fill(Infinity), of = new Uint8Array(n), done = new Uint8Array(n), H = heap(n * 27 + 4000);
  const seed = (a, b, who, thick, first = 0) => { const long = hypot(...a.map((v, i) => b[i] - v)), m = max(1, round(long / (cell * 0.8))); for (let k = 0; k <= m; k++) { const p = a.map((v, i) => v + ((b[i] - v) * k) / m), v = nearest(...p); if (hypot(P[v * 3] - p[0], P[v * 3 + 1] - p[1], P[v * 3 + 2] - p[2]) > 0.03) continue; const c = -min(dt[v], (thick * (first ? soft(-0.2, first, k / m) : 1)) / cell); if (c < cost[v]) { cost[v] = c; of[v] = who; H.push(c, v); } } };
  for (const [a, b, r] of body) seed(a, b, 0, r); for (const [who, q] of [[1, 'L'], [2, 'R']]) arms[q].slice(1).forEach((b, i) => seed(arms[q][i], b, who, 0.045, i ? 0 : 0.3));
  while (H.size) { const v = H.pop(); if (done[v]) continue; done[v] = 1; for (let k = 0; k < 26; k++) { const q = next[v * 26 + k]; if (q < 0 || done[q]) continue; const c = cost[v] + STEP[k]; if (c < cost[q]) { cost[q] = c; of[q] = of[v]; H.push(c, q); } } }
  // softly from one to the other
  let L = new Float32Array(n), R = new Float32Array(n); for (let v = 0; v < n; v++) { L[v] = of[v] === 1 ? 1 : 0; R[v] = of[v] === 2 ? 1 : 0; } const six = []; for (let k = 0; k < 26; k++) if (STEP[k] === 1) six.push(k); const rounds = round((0.019 / cell) ** 2 * 3);
  for (let r = 0; r < rounds; r++) { const l2 = new Float32Array(n), r2 = new Float32Array(n); for (let v = 0; v < n; v++) { let a = L[v], b = R[v], c = 1; for (const k of six) { const q = next[v * 26 + k]; if (q >= 0) { a += L[q]; b += R[q]; c++; } } l2[v] = a / c; r2[v] = b / c; } L = l2; R = r2; }
  const { from, dims: [nx, ny, nz], id } = S, close = new Map(), key = (x, y, z) => round(x / cell) + 4096 * (round(y / cell) + 4096 * round(z / cell));
  // → [left, right] at a place, softly between the cubes around it
  return (p) => {
    const g = [0, 1, 2].map((k) => (p[k] - from[k]) / cell - 0.5), o = g.map(floor); let a = 0, b = 0, sum = 0; for (let c = 0; c < 8; c++) { const x = o[0] + (c & 1), y = o[1] + ((c >> 1) & 1), z = o[2] + (c >> 2); if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) continue; const v = id[x + nx * (y + ny * z)]; if (v < 0) continue; const w = (c & 1 ? g[0] - o[0] : 1 - g[0] + o[0]) * (c & 2 ? g[1] - o[1] : 1 - g[1] + o[1]) * (c & 4 ? g[2] - o[2] : 1 - g[2] + o[2]) + 1e-4; a += L[v] * w; b += R[v] * w; sum += w; }
    if (sum) return [a / sum, b / sum]; const k = key(...p); if (!close.has(k)) close.set(k, nearest(...p)); const v = close.get(k); return [L[v], R[v]];
  };
}

// ---- which corners of a mesh hang together ----
// pos: [x, y, z] of each corner, one after the other · index: its triangles, or null
//   → { of: the piece of each corner, pieces: [{ lo, hi, own: its corners }], far(corner): how far each corner is from that one, along the surface }
export function piecesIn(pos, index) {
  const n = pos.length / 3, first = new Map(), same = new Int32Array(n); for (let i = 0; i < n; i++) { const k = `${round(pos[i * 3] * 2e4)},${round(pos[i * 3 + 1] * 2e4)},${round(pos[i * 3 + 2] * 2e4)}`; if (!first.has(k)) first.set(k, i); same[i] = first.get(k); }
  const count = index ? index.length : n, at = (i) => same[index ? index[i] : i], deg = new Int32Array(n + 1), each = (f) => { for (let i = 0; i + 2 < count; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2); f(a, b); f(b, a); f(b, c); f(c, b); f(c, a); f(a, c); } };
  each((a) => { deg[a + 1]++; }); for (let i = 0; i < n; i++) deg[i + 1] += deg[i]; const next = new Int32Array(deg[n]), fill = deg.slice(0, n); each((a, b) => { next[fill[a]++] = b; });
  const of = new Int32Array(n).fill(-1), pieces = []; for (let i = 0; i < n; i++) { if (same[i] !== i || of[i] >= 0) continue; const o = { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], own: [] }, to = [i]; of[i] = pieces.length; while (to.length) { const a = to.pop(); o.own.push(a); for (let k = 0; k < 3; k++) { o.lo[k] = min(o.lo[k], pos[a * 3 + k]); o.hi[k] = max(o.hi[k], pos[a * 3 + k]); } for (let e = deg[a]; e < deg[a + 1]; e++) if (of[next[e]] < 0) { of[next[e]] = pieces.length; to.push(next[e]); } } pieces.push(o); }
  for (let i = 0; i < n; i++) of[i] = of[same[i]];
  const far = (start) => { const D = new Float32Array(n).fill(Infinity), done = new Uint8Array(n), H = heap(next.length + 8); D[same[start]] = 0; H.push(0, same[start]); while (H.size) { const a = H.pop(); if (done[a]) continue; done[a] = 1; for (let e = deg[a]; e < deg[a + 1]; e++) { const b = next[e], d = D[a] + hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]); if (d < D[b]) { D[b] = d; H.push(d, b); } } } for (let i = 0; i < n; i++) D[i] = D[same[i]]; return D; };
  return { of, same, pieces, far };
}
