// Snap a hand-drawn river (grid coordinates) so its ends meet open water —
// a lake or the sea — instead of stopping short or running out over the water.

const cellOf = (p, cols, rows) => [
  Math.max(0, Math.min(cols - 1, Math.round(p.x))),
  Math.max(0, Math.min(rows - 1, Math.round(p.y))),
];

// Nearest water cell to p within radius (grid cells), or null.
function nearestWater(p, isWater, cols, rows, radius) {
  const [cx, cy] = cellOf(p, cols, rows);
  let best = null, bestD = Infinity;
  for (let y = Math.max(0, cy - radius); y <= Math.min(rows - 1, cy + radius); y++) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(cols - 1, cx + radius); x++) {
      if (!isWater(x, y)) continue;
      const d = (x - p.x) ** 2 + (y - p.y) ** 2;
      if (d < bestD && d <= radius * radius) { bestD = d; best = { x, y }; }
    }
  }
  return best;
}

// Straight run of points from `from` to `to`, one per grid cell.
const bridge = (from, to) => {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y)));
  const out = [];
  for (let i = 1; i <= steps; i++) {
    const f = i / steps;
    out.push({ x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f, w: from.w ?? 0.5 });
  }
  return out;
};

export function snapRiverToWater(points, heightmap, cols, rows, seaLevel, radius = 14) {
  if (!points || points.length < 2 || !heightmap) return points;
  const isWater = (x, y) => heightmap[y][x] < seaLevel;
  const wet = (p) => { const [x, y] = cellOf(p, cols, rows); return isWater(x, y); };

  let pts = points;
  // A stroke that starts out on the water keeps only its last water point.
  let s = 0;
  while (s < pts.length - 1 && wet(pts[s]) && wet(pts[s + 1])) s++;
  pts = pts.slice(s);
  // Stop at the first point that reaches water again — the river's mouth.
  const mouth = pts.findIndex((p, i) => i > 0 && wet(p));
  if (mouth > 0) pts = pts.slice(0, mouth + 1);
  if (pts.length < 2) return points;

  // Extend each dry end to the nearest lake or coastline in reach.
  const end = pts[pts.length - 1];
  if (!wet(end)) {
    const w = nearestWater(end, isWater, cols, rows, radius);
    if (w) pts = [...pts, ...bridge(end, w)];
  }
  const start = pts[0];
  if (!wet(start)) {
    const w = nearestWater(start, isWater, cols, rows, radius);
    if (w) pts = [{ x: w.x, y: w.y, w: start.w ?? 0.5 }, ...bridge({ ...w, w: start.w }, start).slice(0, -1), ...pts];
  }
  return pts;
}