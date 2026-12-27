import { shoreOf } from '@/lib/shoreLines';

// Lakes that lie higher than the sea: ponds, tarns and alpine lakes. A lake is a spot, and how high the water there
// should stand. How far it reaches is found by letting it fill: it rises until it is as high as it should be, or until it
// would run out over the lowest place in its rim. So a lake follows the ground when that is shaped again.
//
//   { x, y (map units), up: how high its water should stand, at: how high it does, r: how far round about to look, deep: how deep it is, grain: how closely to look (what a brush dug has a bank as narrow as that brush), line: [x, y, x, y, …] its outline }
// Heights are as the land is drawn (see `seen` in land). Kept with the trees as [x, y, up, r, at, deep, grain, line]. Islands are not in the outline: they stand out of the water.
export const MOST_LAKES = 300;
const SEA = 0.0006, KB = 4, most = (v, n) => Math.max(128, Math.min(n, Math.ceil(v)));

export const packLake = (l) => [l.x, l.y, l.up, l.r, l.at, l.deep, l.grain].map((v) => Number(v.toPrecision(8))).concat([l.line.map((v) => Math.round(v * 1e5) / 1e5)]);
export const unpackLake = (q) => (Array.isArray(q) && q.length === 8 && q.slice(0, 7).every(Number.isFinite) && q[3] > 0 && q[5] > 0 && q[6] > 0 && Array.isArray(q[7]) && q[7].length > 5 && q[7].length % 2 === 0 && q[7].every(Number.isFinite) ? { x: q[0], y: q[1], up: q[2], r: q[3], at: q[4], deep: q[5], grain: q[6], line: q[7] } : null);
export const moveLake = (l, s, sy, ox, oy) => ({ ...l, x: l.x * s + ox, y: l.y * sy + oy, r: l.r * s, grain: l.grain * s, line: l.line.map((v, i) => (i % 2 ? v * sy + oy : v * s + ox)), kept: undefined });
export const boxOf = ({ line }) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < line.length; i += 2) { x0 = Math.min(x0, line[i]); x1 = Math.max(x1, line[i]); y0 = Math.min(y0, line[i + 1]); y1 = Math.max(y1, line[i + 1]); } return { x0, y0, x1, y1 }; };

// ── letting it fill ──
const sizeOf = (line) => { let a = 0; line.forEach(([x, y], i) => { const [p, q] = line[(i + 1) % line.length]; a += x * q - p * y; }); return Math.abs(a); };
const thin = (pts, near) => { // leaves out the points a line hardly needs
  const keep = new Uint8Array(pts.length), todo = [[0, pts.length - 1]]; keep[0] = keep[pts.length - 1] = 1;
  while (todo.length) { const [a, b] = todo.pop(), [ax, ay] = pts[a], dx = pts[b][0] - ax, dy = pts[b][1] - ay, len = Math.hypot(dx, dy); let far = near, at = 0; for (let i = a + 1; i < b; i++) { const [x, y] = pts[i], d = len ? Math.abs((x - ax) * dy - (y - ay) * dx) / len : Math.hypot(x - ax, y - ay); if (d > far) { far = d; at = i; } } if (at) { keep[at] = 1; todo.push([a, at], [at, b]); } }
  return pts.filter((_, i) => keep[i]);
};
// Water rises from (x, y) within `r` of it, to `up` at most. → { level, low (the bed), out (it would run over), … } or null
function rise(land, x, y, r, up, grain = r / 64) {
  const { map } = land, W = map.width || 800, H = map.height || 600, N = most((2 * r) / grain, 1024), d = (2 * r) / (N - 1), h = new Float32Array(N * N).fill(NaN), seen = new Uint8Array(N * N), near = Math.max(1, Math.min(9, Math.ceil(Math.log(0.9 / ((d / W) * 120)) / Math.log(2.7))));
  const at = (q) => { let v = h[q]; if (v !== v) { const px = x - r + (q % N) * d, py = y - r + Math.floor(q / N) * d; v = h[q] = px < 0 || py < 0 || px > W || py > H ? -1 : land.seen(...land.cell(px, py), near); } return v; };
  const round = (q, f) => { const i = q % N, j = Math.floor(q / N); for (let b = Math.max(0, j - 1); b <= Math.min(N - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(N - 1, i + 1); a++) if (a !== i || b !== j) f(b * N + a, a === i || b === j); };
  let low = (N >> 1) * N + (N >> 1); for (let k = 0; k < N; k++) { let best = low; round(low, (q) => { if (at(q) < at(best)) best = q; }); if (best === low) break; low = best; } // (down to the bed)
  if (at(low) <= SEA || at(low) >= up) return null;
  const heap = [low], put = (q) => { let i = heap.push(q) - 1; while (i) { const p = (i - 1) >> 1; if (h[heap[p]] <= h[q]) break; heap[i] = heap[p]; i = p; } heap[i] = q; };
  const take = () => { const first = heap[0], q = heap.pop(), n = heap.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && h[heap[c + 1]] < h[heap[c]]) c++; if (h[heap[c]] >= h[q]) break; heap[i] = heap[c]; i = c; } heap[i] = q; } return first; };
  seen[low] = 1; let level = up, brim = h[low], out = false;
  while (heap.length) { const q = take(), v = h[q], i = q % N, j = Math.floor(q / N); if (v >= up) break; brim = Math.max(brim, v); if (!i || !j || i === N - 1 || j === N - 1 || v <= SEA) { out = true; level = brim - (brim - h[low]) * 0.03; break; } round(q, (p) => { if (!seen[p]) { seen[p] = 1; at(p); put(p); } }); }
  return { N, level, low, out, h, d, at, round, bed: h[low] };
}
// → a lake, or null where none can be. lake: { x, y, up, r } · least: how deep it has to be to count
export function fill(land, { x, y, up, r, grain = r / 64 }, least = 0) {
  let f = rise(land, x, y, r, up, grain); if (!f) return null;
  if (f.out) { const g = rise(land, x, y, r * 2.2, up, grain); if (g && g.level > f.level + (f.level - f.bed) * 0.05) { f = g; r *= 2.2; } } // (it is larger than was thought)
  for (let turn = 0; turn < 5; turn++) {
    const { N, level, low, h, d, at, round, bed } = f; if (level - bed <= Math.max(least, 1e-7)) return null;
    const wet = new Uint8Array(N * N), todo = [low]; wet[low] = 1; let n = 0, i0 = N, i1 = 0, j0 = N, j1 = 0; while (todo.length) { const q = todo.pop(), i = q % N, j = Math.floor(q / N); n++; i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); round(q, (p, beside) => { if (beside && !wet[p] && at(p) < level) { wet[p] = 1; todo.push(p); } }); }
    const lx = x - r + (low % N) * d, ly = y - r + Math.floor(low / N) * d, wide = Math.max(i1 - i0, j1 - j0);
    if (wide < 51 && turn < 4) { const nx = x - r + ((i0 + i1) / 2) * d, ny = y - r + ((j0 + j1) / 2) * d, to = Math.max(2, wide) * d * 0.72, g = rise(land, nx, ny, to, level, Math.min(grain, to / 64)); if (g && g.level > bed) { f = g; x = nx; y = ny; r = to; continue; } } // looked at more closely
    if (n < 5) return null;
    const v = (i, j) => { const q = j * N + i; return wet[q] ? level - h[q] : Math.min(-1e-9, h[q] === h[q] ? level - h[q] : -1); }, rings = shoreOf(v, N, N, 1); if (!rings.length) return null; const ring = rings.reduce((a, b) => (sizeOf(b) > sizeOf(a) ? b : a));
    let near = 0.3, line = ring; do { line = thin(ring, near); near *= 1.4; } while (line.length > 400); if (line.length < 3) return null;
    return { x: lx, y: ly, up, at: level, r: Math.max(wide * d * 0.75, 6 * d), deep: level - bed, grain, line: line.flatMap(([a, b]) => [x - r + a * d, y - r + b * d]), out: f.out };
  }
  return null;
}
// The hollow at (x, y), filled `full` (0–1) of the way to its brim. size: how large a one is meant · → a lake or null
export function fillHollow(land, x, y, size, full = 1) {
  for (const r of [size * 0.6, size * 1.3, size * 2.8, size * 6]) {
    const f = rise(land, x, y, r, 9); if (!f?.out) continue; const deep = f.level - f.bed; if (deep < land.metre(Math.max(0.5, size * land.perUnit * 0.004))) continue; const up = f.bed + deep * full, lx = x - r + (f.low % f.N) * f.d, ly = y - r + Math.floor(f.low / f.N) * f.d;
    const l = fill(land, { x: lx, y: ly, up, r, grain: f.d }, 0); if (l) return l;
  }
  return null;
}
// Does its outline still lie along the shore? (Not when the land was shaped again on the flat map.)
export function fits(land, l) {
  const n = l.line.length / 2, every = Math.max(1, Math.floor(n / 24)), bed = land.seen(...land.cell(l.x, l.y), 5); if (bed >= l.at || Math.abs(l.at - bed - l.deep) > l.deep * 0.25) return false; let off = 0, k = 0;
  for (let i = 0; i < n; i += every, k++) off += Math.min(1, Math.abs(land.seen(...land.cell(l.line[i * 2], l.line[i * 2 + 1]), 5) - l.at) / l.deep); return off / k < 0.2;
}

// How light its water is where the ground lies `up` (below 0) under it: 1 at the shore; the middle of a lake is dark and blue however deep it is
export const lakeTone = (l, up) => 0.72 * Math.exp((Math.max(-l.deep, Math.min(0, up)) / l.deep) * 2.4);

// ── finding them again ──
// which spots of the box round it a lake may cover: a little more than its outline, for where the water ends is told by the ground
const spread = (l) => {
  const b = boxOf(l), M = most((Math.max(b.x1 - b.x0, b.y1 - b.y0) / l.grain) * 1.5 + 7, 512), px = Math.max(1e-9, (b.x1 - b.x0) / (M - 7)), py = Math.max(1e-9, (b.y1 - b.y0) / (M - 7)), x0 = b.x0 - px * 3, y0 = b.y0 - py * 3, inn = new Uint8Array(M * M), n = l.line.length;
  for (let j = 0; j < M; j++) { const y = y0 + j * py, cuts = []; for (let i = 0; i < n; i += 2) { const ax = l.line[i], ay = l.line[i + 1], bx = l.line[(i + 2) % n], by = l.line[(i + 3) % n]; if (ay > y !== by > y) cuts.push(ax + ((y - ay) / (by - ay)) * (bx - ax)); } cuts.sort((a, c) => a - c); for (let c = 0; c + 1 < cuts.length; c += 2) for (let i = Math.max(0, Math.ceil((cuts[c] - x0) / px)); i <= Math.min(M - 1, Math.floor((cuts[c + 1] - x0) / px)); i++) inn[j * M + i] = 1; }
  for (let i = 0; i < n; i += 2) inn[Math.round((l.line[i + 1] - y0) / py) * M + Math.round((l.line[i] - x0) / px)] = 1;
  const wide = new Uint8Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) if (inn[j * M + i]) for (let b1 = Math.max(0, j - 1); b1 <= Math.min(M - 1, j + 1); b1++) for (let a = Math.max(0, i - 1); a <= Math.min(M - 1, i + 1); a++) wide[b1 * M + a] = 1;
  return { M, x0, y0, px, py, wide };
};
const covers = (l, x, y) => { const k = (l.kept ||= spread(l)), i = Math.round((x - k.x0) / k.px), j = Math.round((y - k.y0) / k.py); return i >= 0 && j >= 0 && i < k.M && j < k.M && k.wide[j * k.M + i] === 1; };
const keyOf = (i, j) => (i + 4096) * 16384 + j + 4096;
// → (x, y) => the lake that may cover this spot (map units), or null
export function lakeFinder(lakes) {
  if (!lakes.length) return null; const by = new Map();
  for (const l of lakes) { const b = boxOf(l), m = (b.x1 - b.x0 + b.y1 - b.y0) * 0.02 + 1e-6; for (let j = Math.floor((b.y0 - m) / KB); j <= Math.floor((b.y1 + m) / KB); j++) for (let i = Math.floor((b.x0 - m) / KB); i <= Math.floor((b.x1 + m) / KB); i++) { const k = keyOf(i, j); if (!by.has(k)) by.set(k, []); by.get(k).push(l); } }
  return (x, y) => { const here = by.get(keyOf(Math.floor(x / KB), Math.floor(y / KB))); if (!here) return null; let hit = null; for (const l of here) if ((!hit || l.at > hit.at) && covers(l, x, y)) hit = l; return hit; };
}

// The lakes after the ground changed between these map units: → { lakes, area (map units, or null) }, the same list when none did
export function settleLakes(land, lakes, r) {
  let area = null; const add = (l) => { const b = boxOf(l); area = area ? { x0: Math.min(area.x0, b.x0), y0: Math.min(area.y0, b.y0), x1: Math.max(area.x1, b.x1), y1: Math.max(area.y1, b.y1) } : b; }, next = [];
  for (const l of lakes) { const b = boxOf(l), m = l.r * 0.2; if (b.x1 + m < r.x0 || b.x0 - m > r.x1 || b.y1 + m < r.y0 || b.y0 - m > r.y1) { next.push(l); continue; } add(l); const n = fill(land, l, l.deep * 0.02); if (n) { add(n); next.push(n); } }
  return area ? { lakes: next, area } : { lakes, area: null };
}
