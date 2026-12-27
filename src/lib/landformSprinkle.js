// Sprinkling landforms (Phase 1H): reads a map's terrain and suggests where
// landforms would naturally be — volcanoes on the highest peaks with geysers
// and hot springs around them, caves in steep slopes, mesas on dry uplands,
// oases in hot deserts, ponds in wet lowland, waterfalls where rivers drop,
// sea stacks off the coast, icebergs in cold seas, and the odd crater,
// sinkhole, arch or standing stone.
import { seededRandom } from '@/lib/noise';

// About how many of each, per density (scaled by how much land there is).
const DENSITY = { few: 0.5, some: 1, many: 2 };

// terrain: { heightmap, moisture, temperature, cols, rows } (grid units)
// rivers: polylines in grid units; existing: pins [{ x, y }] in map units
// Returns [{ landform, x, y }] in map units (W × H).
export function sprinkleLandforms({ terrain, seaLevel, rivers = [], W, H, existing = [], density = 'some', seed = 'map' }) {
  const { heightmap: hm, moisture, temperature, cols, rows } = terrain;
  const rng = seededRandom(`${seed}-sprinkle-${Date.now()}`);
  const range = Math.max(0.05, 1 - seaLevel);
  const norm = (x, y) => (hm[y][x] - seaLevel) / range; // 0 at the shore, 1 at the top
  const moist = (x, y) => moisture?.[y]?.[x] ?? 0.5;
  const temp = (x, y) => temperature?.[y]?.[x] ?? 0.5;
  const slope = (x, y) => {
    const xl = Math.max(0, x - 1), xr = Math.min(cols - 1, x + 1), yu = Math.max(0, y - 1), yd = Math.min(rows - 1, y + 1);
    return Math.hypot(hm[y][xr] - hm[y][xl], hm[yd][x] - hm[yu][x]);
  };
  const toMap = (gx, gy) => ({ x: (gx / (cols - 1)) * W, y: (gy / (rows - 1)) * H });

  // Sample the grid (every few cells) once.
  const step = Math.max(1, Math.round(Math.min(cols, rows) / 120));
  const land = [], sea = [];
  for (let y = 2; y < rows - 2; y += step) {
    for (let x = 2; x < cols - 2; x += step) {
      if (hm[y][x] > seaLevel) land.push({ x, y, n: norm(x, y), s: slope(x, y), m: moist(x, y), t: temp(x, y) });
      else {
        let coast = false;
        for (let k = 1; k <= 2 && !coast; k++) for (const [dx, dy] of [[k, 0], [-k, 0], [0, k], [0, -k]]) if (hm[y + dy]?.[x + dx] > seaLevel) coast = true;
        sea.push({ x, y, coast, t: temp(x, y) });
      }
    }
  }
  if (!land.length) return [];
  const amount = DENSITY[density] ?? 1;
  const landScale = Math.max(0.5, Math.min(3, land.length / 2500)); // bigger land, more features
  const quota = (base) => Math.max(0, Math.round(base * amount * landScale * (0.75 + rng() * 0.5)));

  const placed = existing.map((p) => ({ x: p.x, y: p.y }));
  const gap = Math.max(W, H) * 0.05;
  const free = (p, g = gap) => placed.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= g);
  const out = [];
  const put = (landform, gx, gy, g) => {
    const p = toMap(gx, gy);
    if (!free(p, g)) return false;
    placed.push(p); out.push({ landform, ...p });
    return true;
  };
  // Pick up to n from candidates, best scores first with some randomness.
  const pick = (landform, cands, score, n, g) => {
    if (n <= 0) return [];
    const ranked = cands.map((c) => ({ c, v: score(c) + rng() * 0.15 })).filter((r) => r.v > 0).sort((a, b) => b.v - a.v);
    const got = [];
    for (const { c } of ranked) { if (got.length >= n) break; if (put(landform, c.x, c.y, g)) got.push(c); }
    return got;
  };

  // Volcanoes on the highest ground, then geysers and hot springs near them.
  const volcanoes = pick('volcano', land.filter((c) => c.n > 0.55), (c) => c.n, quota(1.2), gap * 2.5);
  for (const v of volcanoes) {
    const near = land.filter((c) => Math.hypot(c.x - v.x, c.y - v.y) < cols * 0.12 && c.n > 0.15 && c.n < 0.6);
    if (rng() < 0.7) pick('geyser', near, () => 1, 1, gap * 0.6);
    if (rng() < 0.7) pick('hotSpring', near, () => 1, 1, gap * 0.6);
  }
  pick('cave', land.filter((c) => c.n > 0.3 && c.n < 0.8), (c) => c.s * 40, quota(1.5));
  pick('mesa', land.filter((c) => c.m < 0.35 && c.n > 0.15 && c.n < 0.5), (c) => (0.35 - c.m) - c.s * 20, quota(1.2));
  pick('hill', land.filter((c) => c.n > 0.08 && c.n < 0.35), (c) => c.s * 25, quota(2.5));
  pick('oasis', land.filter((c) => c.m < 0.22 && c.t > 0.55 && c.n < 0.3), (c) => (0.22 - c.m) + c.t * 0.2, quota(1));
  pick('pond', land.filter((c) => c.m > 0.6 && c.n < 0.2), (c) => c.m, quota(1.2));

  // Waterfalls: where a river drops most steeply between two points.
  const drops = [];
  for (const line of rivers) {
    const pts = line.points || [];
    for (let i = 4; i < pts.length; i++) {
      const a = pts[i - 4], b = pts[i];
      const ax = Math.round(a.x), ay = Math.round(a.y), bx = Math.round(b.x), by = Math.round(b.y);
      if (!hm[ay]?.[ax] || !hm[by]?.[bx] || hm[by][bx] <= seaLevel) continue;
      drops.push({ x: bx, y: by, d: hm[ay][ax] - hm[by][bx] });
    }
  }
  pick('waterfall', drops, (c) => c.d * 20, quota(1.2), gap * 0.8);

  pick('seaStack', sea.filter((c) => c.coast), () => rng(), quota(1.5));
  pick('iceberg', sea.filter((c) => c.t < 0.25 && !c.coast), (c) => 0.25 - c.t, quota(1.5));

  // The rare ones.
  const lowland = land.filter((c) => c.n > 0.05 && c.n < 0.4 && c.s < 0.02);
  if (rng() < 0.5 * amount) pick('crater', lowland, () => rng(), 1);
  if (rng() < 0.4 * amount) pick('sinkhole', lowland, () => rng(), 1);
  if (rng() < 0.4 * amount) pick('arch', land.filter((c) => c.m < 0.4 && c.n > 0.1 && c.n < 0.5), () => rng(), 1);
  if (rng() < 0.5 * amount) pick('monolith', land.filter((c) => c.n > 0.1 && c.n < 0.5), () => rng(), 1);
  return out;
}
