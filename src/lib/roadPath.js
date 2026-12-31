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
  return simplify(smooth, 1.2).map(([x, y]) => [fine(x), fine(y)]);
}

// The line of a road: it goes exactly through every point it was drawn with. How much it curves is kept with each point,
// as a third number: 0 a sharp corner, 1 a full, sweeping curve; without one, only its corners are rounded (a canal's not even
// that). The flat map, the 3D map and the line shown while drawing all use this one.
//   → { pts, into, out }: the points (without doubles), and which way, and how strongly, the road comes to each and leaves it
export const ROUNDED = 0.4; // what a point without a number of its own has
const curveAt = (p, straight) => (Number.isFinite(p?.[2]) ? Math.max(0, Math.min(1, p[2])) : straight ? 0 : ROUNDED);
// A road whose last point is its first goes round without an end, and curves there like anywhere else.
export const isRing = (pts) => pts?.length > 3 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-6;
export function roadBends(points, straight = false) {
  const all = (points || []).filter((p, i, l) => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1]) && (!i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 1e-6)), pts = all.map(([x, y]) => [x, y]), n = pts.length, ring = isRing(pts), curve = all.map((p, i) => ((i && i < n - 1) || ring ? curveAt(ring && i === n - 1 ? all[0] : p, straight) : 0)); if (n < 3 || !curve.some((c) => c > 0)) return { pts, into: null, out: null, ring };
  const leg = pts.slice(1).map((p, i) => { const x = p[0] - pts[i][0], y = p[1] - pts[i][1], l = Math.hypot(x, y); return [x / l, y / l, l]; }), into = [], out = [], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const round = (d, u) => (u[2] * Math.min(1.7, 2 / Math.max(0.1, 1 + d[0] * u[0] + d[1] * u[1]))); // how strongly it must run along d for the way over u to be part of a circle
  const turn = (a, b, c) => { // from leg a on to leg b → [into, out]
    const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); if (l < 1e-6 || !c) return [[0, 0], [0, 0]];
    const k = (Math.min(a[2], b[2]) * 0.75 * (0.3 + 0.35 * l)) / l, corner = [x * k, y * k]; if (c <= ROUNDED) { const v = corner.map((q) => (q * c) / ROUNDED); return [v, v]; } // (the sharper the turn, the tighter)
    const p = Math.sqrt(b[2]), q = Math.sqrt(a[2]), dx = a[0] * p + b[0] * q, dy = a[1] * p + b[1] * q, dl = Math.hypot(dx, dy), d = [dx / dl, dy / dl], t = (c - ROUNDED) / (1 - ROUNDED), full = (u) => { const m = round(d, u); return [d[0] * m, d[1] * m]; };
    return [mix(corner, full(a), t), mix(corner, full(b), t)];
  };
  for (let i = 1; i < n - 1; i++) [into[i], out[i]] = turn(leg[i - 1], leg[i], curve[i]);
  if (ring) { [into[n - 1], out[0]] = turn(leg[n - 2], leg[0], curve[0]); return { pts, into, out, ring }; }
  const end = (u, tan, c) => { const along = [0, 1].map((k) => (3 * u[k] * u[2] - tan[k]) / 2); if (c <= ROUNDED) return along; const on = 2 * (u[0] * tan[0] + u[1] * tan[1]); return mix(along, [u[0] * on - tan[0], u[1] * on - tan[1]], (c - ROUNDED) / (1 - ROUNDED)); }; // (a full curve goes on as evenly as it came)
  out[0] = end(leg[0], into[1], curve[1]); into[n - 1] = end(leg[n - 2], out[n - 2], curve[n - 2]);
  return { pts, into, out, ring };
}
// a place on it: t from 0 to 1 between point i and the next
export function onRoad({ pts, into, out }, i, t) {
  const a = pts[i], b = pts[i + 1], p = out?.[i], q = into?.[i + 1]; if (!p || !(p[0] || p[1] || q[0] || q[1])) return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; const t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, 3 * t2 - 2 * t3, t3 - t2];
  return [0, 1].map((k) => h[0] * a[k] + h[1] * p[k] + h[2] * b[k] + h[3] * q[k]);
}
// the same as many short pieces, and as the path of an <svg>
export function roadLine(points, straight = false, each = 14) { const r = roadBends(points, straight), out = r.pts.slice(0, 1); for (let i = 0; i < r.pts.length - 1; i++) { if (r.out) for (let k = 1; k < each; k++) out.push(onRoad(r, i, k / each)); out.push(r.pts[i + 1]); } return out; }
export function roadD(points, straight = false) {
  const { pts, into, out } = roadBends(points, straight), f = (v) => Math.round(v * 1e5) / 1e5; if (pts.length < 2) return '';
  return pts.slice(1).reduce((d, b, i) => { const a = pts[i]; return `${d}${out ? `C${f(a[0] + out[i][0] / 3)},${f(a[1] + out[i][1] / 3)} ${f(b[0] - into[i + 1][0] / 3)},${f(b[1] - into[i + 1][1] / 3)} ` : 'L'}${f(b[0])},${f(b[1])}`; }, `M${f(pts[0][0])},${f(pts[0][1])}`);
}
// how much a road curves, all of it (the ends have no say) or at one point · → the points with another curve there
export const roadCurve = (points, straight = false, i = null) => { if (i !== null) return curveAt(points[i], straight); const own = isRing(points) ? points.slice(1) : points.length > 2 ? points.slice(1, -1) : points; return own.length ? own.reduce((n, p) => n + curveAt(p, straight), 0) / own.length : curveAt(null, straight); };
export const curveRoad = (points, c, i = null) => points.map((p, k) => (i !== null && k !== i ? p : c === null ? [p[0], p[1]] : [p[0], p[1], c]));
// a point moved, keeping its curve · one pulled out of the road between two others: a real bend, unless the road there has sharp corners
export const movedPoint = (p, at) => (Number.isFinite(p?.[2]) ? [at[0], at[1], p[2]] : [at[0], at[1]]);
export const pulledPoint = (points, i, at, straight = false) => { const near = [points[i - 1], points[i]].filter((_, k) => isRing(points) || (k ? i < points.length - 1 : i > 1)); return (near.length && near.every((p) => curveAt(p, straight) === 0)) || (straight && !near.length) ? movedPoint(near[0], at) : [at[0], at[1], 1]; };
// (finely enough for a road between two houses: a map unit can be miles wide, so a hundredth of one would pull its bends straight)
export const FINE = 1e6; export const fine = (v) => Math.round(v * FINE) / FINE;
export const neatRoad = (points, by = FINE) => points.map((p) => movedPoint(p, [Math.round(p[0] * by) / by, Math.round(p[1] * by) / by]).map((v, k) => (k === 2 ? Math.round(v * 100) / 100 : v)));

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

// A paved place enclosed by roads (a market square, the middle of a roundabout) is kept as a road of this style:
// its points are the outline of what is filled. It is no way to travel, so whatever follows roads leaves it out.
export const isArea = (r) => r?.style === 'area';
// A great wall or a fence is kept as one too (see lib/wallKinds.js).
export const isWall = (r) => r?.style === 'wall';
export const onlyWays = (roads) => (roads || []).filter((r) => !isArea(r) && !isWall(r));
