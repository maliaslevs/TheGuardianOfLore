import { bell } from '@/lib/terrainBrush';

// Strong smoothing brush: blends each cell under the brush toward a wide box
// average (half as wide as the brush, over land and sea bed alike, so that a cliff
// ends up as a slope that runs on into the sea), computed with a summed-area table so
// large brushes stay fast. Reads from a snapshot so smoothing has no direction bias.
export function smoothBrush(heightmap, cols, rows, { gx, gy, radius, strength, hardness = 0.35, share = 1, seaLevel = 0.4 }) {
  const k = Math.max(2, Math.min(60, Math.round(radius * 0.5)));
  const blend = Math.min(1, 0.55 + strength * 3) * share;
  const x0 = Math.max(0, Math.floor(gx - radius)), x1 = Math.min(cols - 1, Math.ceil(gx + radius));
  const y0 = Math.max(0, Math.floor(gy - radius)), y1 = Math.min(rows - 1, Math.ceil(gy + radius));
  if (x1 < x0 || y1 < y0) return;
  // Snapshot region padded by k, clamped to the grid
  const sx0 = Math.max(0, x0 - k), sx1 = Math.min(cols - 1, x1 + k);
  const sy0 = Math.max(0, y0 - k), sy1 = Math.min(rows - 1, y1 + k);
  const w = sx1 - sx0 + 1, h = sy1 - sy0 + 1;
  // (two tables: for land and its shallows deep water counts as shallow, or an abyss would swallow the coast)
  const shallow = seaLevel - 0.05, sat = new Float64Array((w + 1) * (h + 1)), deep = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let rowSum = 0, deepSum = 0;
    const src = heightmap[sy0 + y];
    for (let x = 0; x < w; x++) {
      const v = src[sx0 + x]; rowSum += Math.max(shallow, v); deepSum += v;
      deep[(y + 1) * (w + 1) + x + 1] = deep[y * (w + 1) + x + 1] + deepSum;
      sat[(y + 1) * (w + 1) + x + 1] = sat[y * (w + 1) + x + 1] + rowSum;
    }
  }
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const f = Math.min(1, bell(Math.hypot(x - gx, y - gy) / radius, hardness) * blend);
      if (!f) continue;
      const ax = Math.max(sx0, x - k) - sx0, bx = Math.min(sx1, x + k) - sx0 + 1;
      const ay = Math.max(sy0, y - k) - sy0, by = Math.min(sy1, y + k) - sy0 + 1;
      const t = heightmap[y][x] < shallow ? deep : sat, sum = t[by * (w + 1) + bx] - t[ay * (w + 1) + bx] - t[by * (w + 1) + ax] + t[ay * (w + 1) + ax];
      const avg = sum / ((bx - ax) * (by - ay));
      heightmap[y][x] += (avg - heightmap[y][x]) * f;
    }
  }
}