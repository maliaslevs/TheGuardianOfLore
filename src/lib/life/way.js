// Finding a way through a town: round houses and fields, along the streets where there are any.
// shape: from sitesOf · blocks: more that stands in the way ([{ x, y, w, d }], fields and pens) · wet(x, y): is there water?
const STEP = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.415], [1, -1, 1.415], [-1, 1, 1.415], [-1, -1, 1.415]];
export function createWays({ solid, streets, box }, { blocks = [], wet = null, most = 90000, least = 1 } = {}) {
  let [x0, y0, x1, y1] = box; for (const b of blocks) { x0 = Math.min(x0, b.x - b.w); x1 = Math.max(x1, b.x + b.w); y0 = Math.min(y0, b.y - b.d); y1 = Math.max(y1, b.y + b.d); } x0 -= 8; y0 -= 8; x1 += 8; y1 += 8;
  const c = Math.max(least, Math.sqrt(((x1 - x0) * (y1 - y0)) / most)), W = Math.ceil((x1 - x0) / c) + 1, H = Math.ceil((y1 - y0) / c) + 1, cost = new Float32Array(W * H).fill(1);
  const cells = (ax, ay, bx, by, f) => { for (let j = Math.max(0, Math.floor((ay - y0) / c)); j <= Math.min(H - 1, Math.ceil((by - y0) / c)); j++) for (let i = Math.max(0, Math.floor((ax - x0) / c)); i <= Math.min(W - 1, Math.ceil((bx - x0) / c)); i++) f(j * W + i, x0 + i * c, y0 + j * c); };
  for (const s of streets) for (let i = 1; i < s.p.length; i++) { const [ax, ay] = s.p[i - 1], [bx, by] = s.p[i], r = Math.max(c * 0.75, s.w / 2), dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1; cells(Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r, (k, x, y) => { const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)); if (Math.hypot(x - ax - dx * t, y - ay - dy * t) <= r) cost[k] = 0.5; }); }
  const wall = (q, more) => { if (q.r) { const r = q.r + more; cells(q.x - r, q.y - r, q.x + r, q.y + r, (k, x, y) => { if (Math.hypot(x - q.x, y - q.y) < r) cost[k] = Infinity; }); return; } const a = q.turn || 0, u = Math.cos(a), v = Math.sin(a), hw = q.w / 2 + more, hd = q.d / 2 + more, r = Math.hypot(hw, hd); cells(q.x - r, q.y - r, q.x + r, q.y + r, (k, x, y) => { const dx = x - q.x, dy = y - q.y; if (Math.abs(dx * u + dy * v) < hw && Math.abs(-dx * v + dy * u) < hd) cost[k] = Infinity; }); };
  if (wet) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (wet(x0 + i * c, y0 + j * c)) cost[j * W + i] = Infinity;
  solid.forEach((q) => wall(q, 0.3)); blocks.forEach((q) => wall(q, 0.1));
  const cellOf = (x, y) => Math.max(0, Math.min(H - 1, Math.round((y - y0) / c))) * W + Math.max(0, Math.min(W - 1, Math.round((x - x0) / c)));
  const free = (k) => { if (cost[k] < Infinity) return k; const i = k % W, j = (k / W) | 0; let best = k, far = Infinity; for (let r = 1; r < 14 && best === k; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const x = i + a, y = j + b, q = y * W + x; if (x < 0 || y < 0 || x >= W || y >= H || cost[q] === Infinity) continue; const d = a * a + b * b; if (d < far) { far = d; best = q; } } return best; };
  const g = new Float32Array(W * H), from = new Int32Array(W * H), seen = new Uint32Array(W * H); let round = 0;
  // → [[x, y]…] from just after a to b; straight there when no way is found
  const find = (ax, ay, bx, by) => {
    if (![ax, ay, bx, by].every(Number.isFinite)) return []; // (the search below would never end)
    const s = free(cellOf(ax, ay)), t = free(cellOf(bx, by)); if (s === t) return [[bx, by]]; round++; const heap = [], tx = t % W, ty = (t / W) | 0, h = (k) => { const dx = Math.abs((k % W) - tx), dy = Math.abs(((k / W) | 0) - ty); return (Math.max(dx, dy) + 0.415 * Math.min(dx, dy)) * 0.5; };
    const push = (k, f) => { let i = heap.push([f, k]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let i = 0; ;) { let m = i; for (const q of [2 * i + 1, 2 * i + 2]) if (q < heap.length && heap[q][0] < heap[m][0]) m = q; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    g[s] = 0; seen[s] = round; from[s] = -1; push(s, h(s)); let ok = false;
    while (heap.length) { const [f, k] = pop(); if (k === t) { ok = true; break; } if (f > g[k] + h(k) + 1e-3) continue; const i = k % W, j = (k / W) | 0; for (const [a, b, l] of STEP) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= W || y >= H) continue; const q = y * W + x; if (cost[q] === Infinity || (a && b && (cost[j * W + x] === Infinity || cost[y * W + i] === Infinity))) continue; const n = g[k] + l * (cost[q] + cost[k]) * 0.5; if (seen[q] !== round || n < g[q] - 1e-6) { seen[q] = round; g[q] = n; from[q] = k; push(q, n + h(q)); } } }
    if (!ok) return [[bx, by]]; const line = []; for (let k = t; k !== -1; k = from[k]) line.push([x0 + (k % W) * c, y0 + ((k / W) | 0) * c]); line.reverse(); line[0] = [ax, ay]; line.push([bx, by]);
    const out = []; for (let i = 1; i < line.length; i++) { const p = line[i - 1], q = line[i], n = line[i + 1]; if (n && Math.abs((q[0] - p[0]) * (n[1] - q[1]) - (q[1] - p[1]) * (n[0] - q[0])) < 1e-6) continue; out.push(q); } return out;
  };
  // the nearest spot to stand on
  const stand = (x, y) => { const k = cellOf(x, y); if (cost[k] < Infinity) return [x, y]; const q = free(k); return [x0 + (q % W) * c, y0 + ((q / W) | 0) * c]; };
  return { find, stand, open: (x, y) => cost[cellOf(x, y)] < Infinity, cell: c, box: [x0, y0, x1, y1] };
}
// Where there is room for something w by d metres, as near the town as can be and clear of everything. taken: [{ x, y, w, d }] → [x, y] or null
export function roomFor({ box, solid, streets }, taken, w, d, good = () => true) {
  const mx = (box[0] + box[2]) / 2, my = (box[1] + box[3]) / 2, R = Math.hypot(w, d) / 2, clear = (x, y) => solid.every((s) => Math.hypot(s.x - x, s.y - y) > R * 0.8 + (s.r || Math.hypot(s.w, s.d) / 2) + 1) && taken.every((t) => Math.abs(t.x - x) > (t.w + w) / 2 + 2 || Math.abs(t.y - y) > (t.d + d) / 2 + 2) && streets.every((l) => l.p.every(([ax, ay], i) => { const [bx, by] = l.p[i + 1] || [ax, ay], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(ax + dx * t - x, ay + dy * t - y) > R * 0.8 + l.w / 2; }));
  for (let r = Math.max(6, Math.hypot(box[2] - box[0], box[3] - box[1]) * 0.2); r < Math.hypot(box[2] - box[0], box[3] - box[1]) / 2 + 90; r += 3) for (let i = 0, n = Math.ceil(r * 0.9) + 6; i < n; i++) { const a = (i / n) * Math.PI * 2 + r, x = mx + Math.cos(a) * r, y = my + Math.sin(a) * r; if (clear(x, y) && good(x, y)) return [Math.round(x * 10) / 10, Math.round(y * 10) / 10]; }
  return null;
}
