import { fillSmallLakes, smoothGrid } from '@/lib/noise';

// The land as the flat map draws it: one-cell dips filled, and the cell-sized steps along coasts and plateaus rounded off.
export const cleanLand = (hm, cols, rows, sea) => smoothGrid(fillSmallLakes(hm, cols, rows, sea, Math.max(4, Math.round(cols * rows * 0.0003))), cols, rows, 3);

// Measuring a whole landmass: the land joined to the spot (x, y), in map units.
//   → { area, coast, outline: [[x, y]…], length: [a, b], width: [a, b], cut } or null in open water
//     area in square units, as the land area under the map counts it · coast: how long its shore is, without the
//     shores of lakes · length: its longest line across · width: the widest line square to that ·
//     cut: it runs off the edge of the map
export function measureLand({ heightmap: hm, cols, rows, seaLevel: sea }, W, H, x, y) {
  const kx = W / (cols - 1), ky = H / (rows - 1), dry = (i, j) => i >= 0 && j >= 0 && i < cols && j < rows && hm[j][i] > sea;
  let from = null, near = 9; const ci = Math.round(x / kx), cj = Math.round(y / ky);
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const d = Math.hypot(i, j); if (d < near && dry(ci + i, cj + j)) { near = d; from = [ci + i, cj + j]; } }
  if (!from) return null;
  // all cells joined to it (with a rim of sea around the map, so every shore closes)
  const C = cols + 2, mine = new Uint8Array(C * (rows + 2)), todo = [(from[1] + 1) * C + from[0] + 1]; mine[todo[0]] = 1; let cells = 0;
  while (todo.length) { const q = todo.pop(), i = (q % C) - 1, j = Math.floor(q / C) - 1; cells++; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = q + b * C + a; if (!mine[n] && dry(i + a, j + b)) { mine[n] = 1; todo.push(n); } } }
  // its shores: where the land meets the sea between two cells, joined up square by square
  const depth = (q) => { const i = (q % C) - 1, j = Math.floor(q / C) - 1; return i < 0 || j < 0 || i >= cols || j >= rows ? -1 : Math.min(hm[j][i] - sea, -1e-4); };
  const point = (e) => { const q = e >> 1, n = q + (e & 1 ? C : 1), i = (q % C) - 1, j = Math.floor(q / C) - 1, land = mine[q] ? q : n, wet = mine[q] ? n : q, h = hm[Math.floor(land / C) - 1][(land % C) - 1] - sea, t = h / (h - depth(wet)), k = mine[q] ? t : 1 - t; return [Math.max(0, Math.min(W, (i + (e & 1 ? 0 : k)) * kx)), Math.max(0, Math.min(H, (j + (e & 1 ? k : 0)) * ky))]; };
  const next = new Map(), join = (a, b) => { for (const [p, q] of [[a, b], [b, a]]) { const l = next.get(p); if (l) l.push(q); else next.set(p, [q]); } };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const q = j * C + i, a = mine[q], b = mine[q + 1], c = mine[q + C + 1], d = mine[q + C], n = a + b + c + d; if (!n || n === 4) continue;
    const top = q * 2, right = (q + 1) * 2 + 1, foot = (q + C) * 2, left = q * 2 + 1;
    if (n === 2 && a === c) { if (a) { join(top, left); join(right, foot); } else { join(top, right); join(left, foot); } continue; }
    const cut = []; if (a !== b) cut.push(top); if (b !== c) cut.push(right); if (c !== d) cut.push(foot); if (d !== a) cut.push(left); join(cut[0], cut[1]);
  }
  let shore = null, most = -1; const seen = new Set();
  for (const start of next.keys()) {
    if (seen.has(start)) continue; const loop = []; let e = start; while (e !== undefined) { seen.add(e); loop.push(point(e)); e = next.get(e).find((v) => !seen.has(v)); }
    let a = 0; loop.forEach(([x1, y1], i) => { const [x2, y2] = loop[(i + 1) % loop.length]; a += x1 * y2 - x2 * y1; }); if (Math.abs(a) > most) { most = Math.abs(a); shore = loop; } // (the others are lakes)
  }
  let coast = 0, cut = false; const edge = ([x1, y1], [x2, y2]) => (x1 === x2 && (x1 === 0 || x1 === W)) || (y1 === y2 && (y1 === 0 || y1 === H));
  shore.forEach((p, i) => { const q = shore[(i + 1) % shore.length]; if (edge(p, q)) cut = true; else coast += Math.hypot(q[0] - p[0], q[1] - p[1]); });
  // its longest line: between two corners of the band stretched around it
  const sorted = [...shore].sort((p, q) => p[0] - q[0] || p[1] - q[1]), half = (l) => { const o = []; for (const p of l) { while (o.length > 1) { const [a, b] = o.slice(-2); if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; o.pop(); } o.push(p); } return o; };
  const hull = [...half(sorted), ...half(sorted.reverse())]; let length = [shore[0], shore[0]], far = 0; hull.forEach((p, i) => { for (let k = i + 1; k < hull.length; k++) { const d = Math.hypot(hull[k][0] - p[0], hull[k][1] - p[1]); if (d > far) { far = d; length = [p, hull[k]]; } } });
  // the widest place across it
  const [[ax, ay], [bx, by]] = length, L = far || 1, ux = (bx - ax) / L, uy = (by - ay) / L, N = Math.max(8, Math.min(160, Math.round(L / Math.max(kx, ky) / 2))), lo = new Array(N).fill(Infinity), hi = new Array(N).fill(-Infinity);
  for (const [px, py] of shore) { const t = Math.max(0, Math.min(N - 1, Math.floor((((px - ax) * ux + (py - ay) * uy) / L) * N))), s = -(px - ax) * uy + (py - ay) * ux; if (s < lo[t]) lo[t] = s; if (s > hi[t]) hi[t] = s; }
  let w = 0; for (let i = 1; i < N; i++) if (hi[i] - lo[i] > hi[w] - lo[w] || !Number.isFinite(hi[w])) w = i;
  const at = ((w + 0.5) / N) * L, spot = (s) => [ax + ux * at - uy * s, ay + uy * at + ux * s], every = Math.ceil(shore.length / 1400);
  return { area: (cells / (cols * rows)) * W * H, coast, outline: shore.filter((_, i) => i % every === 0), length, width: [spot(lo[w]), spot(hi[w])], cut };
}
