import { ridgeNoise, valueNoise, clamp } from '@/lib/noise';

// Small stable hash so the same map always gets the same range patterns.
const numSeed = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h) || 1;
};

/**
 * Adjust existing ranges under one brush dab (coordinates in terrain cells).
 *
 * height (-1..1): positive lifts peaks higher, negative wears them down — the
 * change is proportional to relief, so lowlands barely move while ranges do.
 * density (0..1): above 0.5 carves more, tighter peaks into the range; below
 * 0.5 merges peaks into broader, sparser massifs.
 */
export function adjustRanges(heightmap, cols, rows, opts) {
  const { gx, gy, radius, strength, hardness = 0.5, height = 0, density = 0.5, seed = 'range', seaLevel = 0.4, top = 1, from: [ax, ay] = [0, 0], base = null } = opts; // (base: what the ranges stand on, row by row, if not the sea)
  const r = Math.max(1.5, radius);
  const p = 0.5 + hardness * 3.5;
  const sn = numSeed(seed + '-adjust');
  const freq = 0.06 + density * 0.3;
  const dd = (density - 0.5) * 2;

  const minX = Math.max(0, Math.floor(gx - r)), maxX = Math.min(cols - 1, Math.ceil(gx + r));
  const minY = Math.max(0, Math.floor(gy - r)), maxY = Math.min(rows - 1, Math.ceil(gy + r));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const d = Math.hypot(x - gx, y - gy);
      if (d > r) continue;
      const h0 = heightmap[y][x];
      if (h0 < seaLevel) continue; // ranges live on land
      const k = strength * Math.pow(1 - d / r, p);
      const foot = base ? base[y][x] : seaLevel, relief = Math.max(0, h0 - foot);
      let h = h0 - relief + relief * Math.max(0.2, 1 + height * k * 1.5);
      if (dd > 0) {
        const n = ridgeNoise((x + ax) * freq, (y + ay) * freq, sn, 3);
        h += k * dd * relief * (n - 0.45) * 0.9;
      } else if (dd < 0) {
        let sum = 0, cnt = 0;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const qx = x + ox, qy = y + oy;
            if (qx < 0 || qy < 0 || qx >= cols || qy >= rows) continue;
            sum += heightmap[qy][qx]; cnt++;
          }
        }
        h += (sum / cnt - h) * Math.min(1, k * -dd * 4);
      }
      heightmap[y][x] = clamp(h, seaLevel + 0.002, top);
    }
  }
}

/**
 * Sculpt a mountain range along a brush stroke (all coordinates in terrain cells).
 *
 * A ridged crest follows the stroke line, its peaks and cols break the crest
 * into summits and passes, and the flanks fall away into foothills. Terrain
 * only ever gains height, and the gain is weighted by the remaining headroom,
 * so heavy strokes sharpen into jagged ranges instead of flattening out at the
 * ceiling.
 *
 * opts: { x0, y0, x1, y1, radius, strength, hardness, seed, seaLevel }
 */
export function sculptMountainRange(heightmap, cols, rows, opts) {
  const {
    x0, y0, x1, y1,
    radius, strength,
    hardness = 0.5,
    seed = 'range',
    seaLevel = 0.4, top = 1, from: [ax, ay] = [0, 0],
  } = opts;

  const r = Math.max(2, radius);
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  const along = len > 0.5; // a real stroke has a direction to follow
  const ux = along ? dx / len : 1;
  const uy = along ? dy / len : 0;

  const sn = numSeed(seed);
  const falloffPow = 0.6 + hardness * 3.2;
  const fu = 0.85 / r; // ridge features stretch along the stroke…
  const fv = 2.1 / r;  // …and stay tight across it, which is what reads as jagged

  const minX = Math.max(0, Math.floor(Math.min(x0, x1) - r - 1));
  const maxX = Math.min(cols - 1, Math.ceil(Math.max(x0, x1) + r + 1));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1) - r - 1));
  const maxY = Math.min(rows - 1, Math.ceil(Math.max(y0, y1) + r + 1));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      // Distance to the stroke line (round caps at both ends when it is a point)
      let across;
      if (along) {
        const t = clamp(((x - x0) * dx + (y - y0) * dy) / (len * len), 0, 1);
        across = Math.hypot(x - (x0 + dx * t), y - (y0 + dy * t));
      } else {
        across = Math.hypot(x - x0, y - y0);
      }
      if (across > r) continue;

      const u = (x + ax) * ux + (y + ay) * uy;  // along the ridge
      const v = -(x + ax) * uy + (y + ay) * ux; // across it

      // Let the crest wander sideways so the range snakes instead of ruling straight
      const wander = (valueNoise(u * fu * 0.6, v * fu * 0.6, sn + 331) - 0.5) * r * 0.5;
      const d = Math.max(0, across + wander);
      if (d > r) continue;

      const ridge = ridgeNoise(u * fu, v * fv + wander * 0.35, sn, 4);
      const jag = valueNoise(u * fu * 3.1, v * fv * 3.1, sn + 811);
      const prof = Math.pow(1 - d / r, falloffPow);
      const shape = clamp(0.3 + ridge * 0.95 + (jag - 0.5) * 0.35, 0.15, 1.35);

      const h0 = heightmap[y][x];
      let h = clamp(h0 + strength * prof * shape * 1.2 * (top === 1 ? 1 - h0 : 0.6), top === 1 ? 0 : -top, top);
      // A strong crest always breaks the surface, so a range drawn over water
      // rises as an island chain instead of staying submerged.
      h = Math.max(h, seaLevel + 0.06 * prof);
      heightmap[y][x] = h;
    }
  }
}