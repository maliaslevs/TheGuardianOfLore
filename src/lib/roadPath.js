// Roads that follow the land: the cheapest path across the heightmap between
// two points. Land roads prefer gentle ground and avoid water (crossing only
// short straits); sea lanes keep to open water and hug coasts only to land.

const STEP = 2; // search on every 2nd grid cell — plenty for a road, much faster

class Heap {
  constructor() { this.ids = []; this.keys = []; }
  get size() { return this.ids.length; }
  push(id, key) {
    const { ids, keys } = this;
    let i = ids.length;
    ids.push(id); keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      ids[i] = ids[p]; keys[i] = keys[p]; i = p;
    }
    ids[i] = id; keys[i] = key;
  }
  pop() {
    const { ids, keys } = this;
    const top = ids[0];
    const id = ids.pop(), key = keys.pop();
    if (ids.length) {
      let i = 0;
      const n = ids.length;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= key) break;
        ids[i] = ids[c]; keys[i] = keys[c]; i = c;
      }
      ids[i] = id; keys[i] = key;
    }
    return top;
  }
}

// Ramer–Douglas–Peucker: keep the corners, drop the points on straight runs.
export function simplify(pts, tol = 1.2) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
    let best = -1, bd = tol;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / len;
      if (d > bd) { bd = d; best = i; }
    }
    if (best >= 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/**
 * Path from a to b (map units) over `display` ({ heightmap, cols, rows }).
 * style 'sea' keeps to water; anything else is a land road.
 * Returns [[x, y], ...] in map units, simplified, or null if there is no terrain.
 */
export function findRoadPath(display, seaLevel, W, H, a, b, style = 'dirt') {
  if (!display?.heightmap) return null;
  const { heightmap: hm, cols, rows } = display;
  const gc = Math.ceil(cols / STEP), gr = Math.ceil(rows / STEP);
  const toG = (p) => [
    Math.max(0, Math.min(gc - 1, Math.round(((p[0] / W) * (cols - 1)) / STEP))),
    Math.max(0, Math.min(gr - 1, Math.round(((p[1] / H) * (rows - 1)) / STEP))),
  ];
  const h = (gx, gy) => hm[Math.min(rows - 1, gy * STEP)][Math.min(cols - 1, gx * STEP)];
  const sea = style === 'sea';
  const range = Math.max(0.05, 1 - seaLevel);
  const [sx, sy] = toG(a), [ex, ey] = toG(b);
  const N = gc * gr;
  const cost = new Float64Array(N).fill(Infinity);
  const from = new Int32Array(N).fill(-1);
  const done = new Uint8Array(N);
  const start = sy * gc + sx, goal = ey * gc + ex;
  const heap = new Heap();
  cost[start] = 0;
  heap.push(start, 0);
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  const hx = (i) => Math.hypot((i % gc) - ex, Math.floor(i / gc) - ey);
  let visited = 0;
  while (heap.size) {
    const cur = heap.pop();
    if (done[cur]) continue;
    done[cur] = 1;
    if (cur === goal || ++visited > N) break;
    const cx = cur % gc, cy = (cur / gc) | 0;
    const ch = h(cx, cy);
    for (const [dx, dy, d] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= gc || ny >= gr) continue;
      const ni = ny * gc + nx;
      if (done[ni]) continue;
      const nh = h(nx, ny);
      const water = nh <= seaLevel;
      let step;
      if (sea) {
        // open water is cheap; land only where the lane starts or ends
        step = d * (water ? 1 : 40);
      } else {
        const slope = Math.abs(nh - ch) / range;
        const high = Math.max(0, (nh - seaLevel) / range - 0.55); // mountain passes cost more
        step = d * (1 + slope * 60 + high * 3) * (water ? 25 : 1);
      }
      const nc = cost[cur] + step;
      if (nc < cost[ni]) {
        cost[ni] = nc;
        from[ni] = cur;
        heap.push(ni, nc + hx(ni));
      }
    }
  }
  if (from[goal] < 0 && goal !== start) return [a, b];
  const cells = [];
  for (let i = goal; i >= 0; i = from[i]) { cells.push(i); if (i === start) break; }
  cells.reverse();
  const toMap = (i) => [((i % gc) * STEP / (cols - 1)) * W, ((((i / gc) | 0) * STEP) / (rows - 1)) * H];
  const pts = cells.map(toMap);
  pts[0] = [a[0], a[1]];
  pts[pts.length - 1] = [b[0], b[1]];
  // smooth the stair-steps of the grid a little, then thin out
  const smooth = pts.map((p, i) => {
    if (i === 0 || i === pts.length - 1) return p;
    const q = pts[i - 1], r = pts[i + 1];
    return [(q[0] + 2 * p[0] + r[0]) / 4, (q[1] + 2 * p[1] + r[1]) / 4];
  });
  return simplify(smooth, 1.2).map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
}

// The line of a road: it goes exactly through every point it was drawn with, hardly strays from the straight way between
// them, and only its corners are rounded. The flat map, the 3D map and the line shown while drawing all use this one.
//   → { pts, tan }: the points (without doubles) and which way, and how strongly, the road runs through each
export function roadBends(points, straight = false) {
  const pts = (points || []).filter((p, i, l) => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1]) && (!i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 1e-6)), n = pts.length; if (straight || n < 3) return { pts, tan: null };
  const leg = pts.slice(1).map((p, i) => { const x = p[0] - pts[i][0], y = p[1] - pts[i][1], l = Math.hypot(x, y); return [x / l, y / l, l]; });
  const tan = pts.map((_, i) => { if (!i || i === n - 1) return null; const a = leg[i - 1], b = leg[i], x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); if (l < 1e-6) return [0, 0]; const k = (Math.min(a[2], b[2]) * 0.75 * (0.3 + 0.35 * l)) / l; return [x * k, y * k]; }); // (the sharper the turn, the tighter)
  tan[0] = [0, 1].map((k) => (3 * (pts[1][k] - pts[0][k]) - tan[1][k]) / 2); tan[n - 1] = [0, 1].map((k) => (3 * (pts[n - 1][k] - pts[n - 2][k]) - tan[n - 2][k]) / 2);
  return { pts, tan };
}
// a place on it: t from 0 to 1 between point i and the next
export function onRoad({ pts, tan }, i, t) {
  const a = pts[i], b = pts[i + 1]; if (!tan) return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; const t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2];
  return [0, 1].map((k) => h[0] * a[k] + h[1] * tan[i][k] + h[2] * b[k] + h[3] * tan[i + 1][k]);
}
// the same as many short pieces, and as the path of an <svg>
export function roadLine(points, straight = false, each = 14) { const r = roadBends(points, straight), out = r.pts.slice(0, 1); for (let i = 0; i < r.pts.length - 1; i++) { if (r.tan) for (let k = 1; k < each; k++) out.push(onRoad(r, i, k / each)); out.push(r.pts[i + 1]); } return out; }
export function roadD(points, straight = false) {
  const { pts, tan } = roadBends(points, straight), f = (v) => Math.round(v * 100) / 100; if (pts.length < 2) return '';
  return pts.slice(1).reduce((d, b, i) => { const a = pts[i]; return `${d}${tan ? `C${f(a[0] + tan[i][0] / 3)},${f(a[1] + tan[i][1] / 3)} ${f(b[0] - tan[i + 1][0] / 3)},${f(b[1] - tan[i + 1][1] / 3)} ` : 'L'}${f(b[0])},${f(b[1])}`; }, `M${f(pts[0][0])},${f(pts[0][1])}`);
}

export const ROAD_STYLES = {
  dirt: { label: 'Dirt track' },
  paved: { label: 'Paved road' },
  sea: { label: 'Sea lane' },
  canal: { label: 'Canal', straight: true },
};

// How each road style looks in each map theme.
export function roadLook(style, themeId) {
  const ancient = themeId === 'ancient';
  const political = themeId === 'political';
  if (style === 'sea') {
    return ancient
      ? { color: '#5a3c1c', width: 1.3, dash: '1 5', casing: null }
      : { color: political ? '#4f7fa8' : '#e0f2fe', width: 1.4, dash: '2 6', casing: null };
  }
  if (style === 'canal') {
    // Narrow water between stone banks.
    return ancient
      ? { color: 'rgba(214,198,156,1)', width: 2.2, dash: null, casing: '#3a2612' }
      : political
        ? { color: '#5b9bd5', width: 2.4, dash: null, casing: '#ffffff' }
        : { color: '#3d8fd4', width: 2.4, dash: null, casing: '#d9cfb8' };
  }
  if (style === 'paved') {
    return ancient
      ? { color: '#4a3018', width: 1.8, dash: null, casing: '#ecdcb4' }
      : political
        ? { color: '#b91c1c', width: 2.2, dash: null, casing: '#ffffff' }
        : { color: '#f5d48a', width: 2.2, dash: null, casing: '#5b3a1a' };
  }
  return ancient
    ? { color: '#5a3c1c', width: 1.3, dash: '5 3', casing: null }
    : political
      ? { color: '#6b7280', width: 1.4, dash: '6 3', casing: null }
      : { color: '#8b5a2b', width: 1.5, dash: '6 3', casing: null };
}
