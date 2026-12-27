// Snapping for border points: the coastline, rivers and the corners of other
// borders, so neighbouring kingdoms share an edge and borders follow the shore.

const coastCache = new WeakMap();

// Points along the shoreline (map units), where the height crosses sea level
// between neighbouring grid cells.
export function coastPoints(display, seaLevel, W, H) {
  if (!display?.heightmap) return [];
  const hit = coastCache.get(display);
  if (hit && hit.seaLevel === seaLevel && hit.W === W && hit.H === H) return hit.pts;
  const { heightmap: h, cols, rows } = display;
  const sx = W / (cols - 1), sy = H / (rows - 1);
  const pts = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const a = h[y][x];
      if (x + 1 < cols) {
        const b = h[y][x + 1];
        if ((a > seaLevel) !== (b > seaLevel)) {
          const t = (seaLevel - a) / (b - a || 1e-6);
          pts.push([(x + t) * sx, y * sy]);
        }
      }
      if (y + 1 < rows) {
        const b = h[y + 1][x];
        if ((a > seaLevel) !== (b > seaLevel)) {
          const t = (seaLevel - a) / (b - a || 1e-6);
          pts.push([x * sx, (y + t) * sy]);
        }
      }
    }
  }
  coastCache.set(display, { seaLevel, W, H, pts });
  return pts;
}

// Points every couple of map units along each river (river points are in grid cells).
export function riverPoints(lines, cols, rows, W, H) {
  if (!lines?.length || !cols) return [];
  const sx = W / (cols - 1), sy = H / (rows - 1);
  const out = [];
  for (const r of lines) {
    const p = (r.points || []).map((q) => [q.x * sx, q.y * sy]);
    for (let i = 1; i < p.length; i++) {
      const [ax, ay] = p[i - 1], [bx, by] = p[i];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 2));
      for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
    }
    if (p.length) out.push(p[p.length - 1]);
  }
  return out;
}

// Bucketed nearest-point lookup.
function index(pts, cell) {
  const grid = new Map();
  for (const p of pts) {
    const k = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`;
    let b = grid.get(k);
    if (!b) grid.set(k, (b = []));
    b.push(p);
  }
  return (q, r) => {
    const cx = Math.floor(q[0] / cell), cy = Math.floor(q[1] / cell);
    const reach = Math.ceil(r / cell);
    let best = null, bd = r;
    for (let y = cy - reach; y <= cy + reach; y++) {
      for (let x = cx - reach; x <= cx + reach; x++) {
        const b = grid.get(`${x},${y}`);
        if (!b) continue;
        for (const p of b) {
          const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
          if (d < bd) { bd = d; best = p; }
        }
      }
    }
    return best ? { point: [best[0], best[1]], dist: bd } : null;
  };
}

// snap(point, radius) -> { point, kind: 'corner' | 'coast' | 'river' } or null.
// Corners of other borders win when close, so shared edges line up exactly.
export function makeSnapper({ coast = [], river = [], corners = [] }) {
  const near = { corner: index(corners, 12), coast: index(coast, 12), river: index(river, 12) };
  return (p, radius) => {
    const c = near.corner(p, radius);
    if (c) return { point: c.point, kind: 'corner' };
    const a = near.coast(p, radius), b = near.river(p, radius);
    const best = a && (!b || a.dist <= b.dist) ? { ...a, kind: 'coast' } : b ? { ...b, kind: 'river' } : null;
    return best && { point: best.point, kind: best.kind };
  };
}

export const round1 = (n) => Math.round(n * 10) / 10;

// Is the point inside the polygon (even-odd rule)?
export function pointInPolygon([x, y], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// The area a sub-map is cut from for a border: its bounding box with a margin,
// widened to the map's proportions and kept on the map where possible.
export function territoryArea(poly, W, H, margin = 0.08) {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const pad = Math.max(x1 - x0, y1 - y0) * margin;
  x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
  const aspect = H / W;
  let w = x1 - x0, h = y1 - y0;
  if (h / w > aspect) w = h / aspect; else h = w * aspect;
  w = Math.min(w, W); h = Math.min(h, H);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const x = Math.min(Math.max(cx - w / 2, 0), W - w);
  const y = Math.min(Math.max(cy - h / 2, 0), H - h);
  return { x, y, w, h };
}
