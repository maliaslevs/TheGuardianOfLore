// Small streams and tributaries that appear as the map is zoomed in. They are
// traced from the terrain with a lower catchment threshold, then cleaned into a
// branching network: streams that run alongside another channel merge into it,
// every stream ends on a river or the coast, and loose ends are dropped.
import { generateRivers } from '@/lib/noise';
import { riversFromPaths, pathLength } from '@/lib/rivers';

// Finer streams the closer you look.
const LEVELS = [
  { zoom: 8, scale: 0.04 },
  { zoom: 4, scale: 0.1 },
  { zoom: 2, scale: 0.3 },
];

const GAP = 1.6; // grid cells — closer than this to another channel means they merge
const SNAP = 6; // grid cells — how far a stream end may reach to join a river

// Points of accepted channels, bucketed for quick nearest lookups.
function makeIndex() {
  const buckets = new Map();
  const key = (x, y) => `${Math.floor(x / SNAP)},${Math.floor(y / SNAP)}`;
  return {
    add(points) {
      for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[i + 1] || a;
        const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.5));
        for (let k = 0; k < n; k++) {
          const p = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n };
          const kk = key(p.x, p.y);
          if (!buckets.has(kk)) buckets.set(kk, []);
          buckets.get(kk).push(p);
        }
      }
    },
    nearest(x, y, max) {
      const bx = Math.floor(x / SNAP), by = Math.floor(y / SNAP);
      let best = null, bd = max;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        for (const p of buckets.get(`${bx + dx},${by + dy}`) || []) {
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bd) { bd = d; best = p; }
        }
      }
      return best;
    },
  };
}

function buildNetwork(terrain, seaLevel, scale, mainLines) {
  const { cols, rows, heightmap } = terrain;
  const { paths } = generateRivers(heightmap, cols, rows, seaLevel, `${terrain.seed || 'map'}-trib`,
    { thresholdScale: scale, stopScale: 1, meander: false });
  const candidates = riversFromPaths(paths, cols, rows, 3).sort((a, b) => b.len - a.len);
  const index = makeIndex();
  for (const l of mainLines || []) index.add(l.points);
  const inWater = (p) => {
    const x = Math.round(p.x), y = Math.round(p.y);
    return x < 0 || y < 0 || x >= cols || y >= rows || heightmap[y][x] < seaLevel;
  };
  const out = [];
  for (const c of candidates) {
    const pts = [];
    let joined = false;
    for (let i = 0; i < c.points.length; i++) {
      const p = c.points[i];
      // Running into (or alongside) another channel: join it there.
      const hit = i > 1 ? index.nearest(p.x, p.y, GAP) : null;
      if (hit) { pts.push({ x: hit.x, y: hit.y, w: p.w }); joined = true; break; }
      pts.push(p);
    }
    const end = pts[pts.length - 1];
    if (!joined && !inWater(end)) {
      // Ended on a channel that isn't drawn — reach for the nearest river.
      const hit = index.nearest(end.x, end.y, SNAP);
      if (!hit) continue;
      pts.push({ x: hit.x, y: hit.y, w: end.w });
    }
    if (pts.length < 3 || pathLength(pts) < 3) continue;
    out.push({ points: pts });
    index.add(pts);
  }
  return out;
}

const cache = new Map();

export function tributariesFor(terrain, seaLevel, zoom, mainLines) {
  const level = LEVELS.find((l) => zoom >= l.zoom);
  if (!terrain || !level) return [];
  let entry = cache.get(terrain.heightmap);
  if (!entry || entry.lines !== mainLines) {
    cache.clear(); // only the current terrain is worth keeping
    entry = { lines: mainLines, levels: new Map() };
    cache.set(terrain.heightmap, entry);
  }
  if (!entry.levels.has(level.scale)) {
    entry.levels.set(level.scale, buildNetwork(terrain, seaLevel, level.scale, mainLines));
  }
  return entry.levels.get(level.scale);
}

// Draw in map-render units; `unit` is how many of those units make one screen
// pixel, so streams stay hairline-thin however far in you zoom.
export function drawTributaries(ctx, lines, terrain, RW, RH, unit, color) {
  if (!lines.length) return;
  const sx = RW / (terrain.cols - 1), sy = RH / (terrain.rows - 1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.85;
  for (const r of lines) {
    const p = r.points;
    // Two passes taper it: thin from the source, a little wider near the join
    const mid = Math.floor(p.length / 2);
    [[0, mid, 0.8], [mid, p.length - 1, 1.5]].forEach(([a, b, w]) => {
      if (b <= a) return;
      ctx.lineWidth = unit * w;
      ctx.beginPath();
      ctx.moveTo(p[a].x * sx, p[a].y * sy);
      for (let i = a + 1; i <= b; i++) ctx.lineTo(p[i].x * sx, p[i].y * sy);
      ctx.stroke();
    });
  }
  ctx.restore();
}