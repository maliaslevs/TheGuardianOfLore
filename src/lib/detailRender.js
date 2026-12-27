import { bilinearSample, valueNoise, terrainColor, clamp, computeShade } from '@/lib/noise';

const OCT = Array.from({ length: 9 }, (_, o) => {
  const ang = o * 0.9;
  return { f: 1.7 * Math.pow(2.1, o), a: 0.016 * Math.pow(0.47, o), c: Math.cos(ang), s: Math.sin(ang) };
});

const L = [-0.4, -0.4, 0.8];
const LL = Math.hypot(...L);
const LIGHT = L.map((v) => v / LL);

// Catmull-Rom bicubic sample — smooth across cell borders, so the grid never
// shows as flat facets or squares.
const cr = (p0, p1, p2, p3, t) =>
  p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
function bicubicSample(grid, cols, rows, fx, fy) {
  const x = clamp(fx, 0, cols - 1.001), y = clamp(fy, 0, rows - 1.001);
  const x1 = Math.floor(x), y1 = Math.floor(y), tx = x - x1, ty = y - y1;
  const xs = [Math.max(0, x1 - 1), x1, Math.min(cols - 1, x1 + 1), Math.min(cols - 1, x1 + 2)];
  const v = [0, 0, 0, 0];
  for (let k = -1; k <= 2; k++) {
    const row = grid[clamp(y1 + k, 0, rows - 1)];
    v[k + 1] = cr(row[xs[0]], row[xs[1]], row[xs[2]], row[xs[3]], tx);
  }
  return cr(v[0], v[1], v[2], v[3], ty);
}

// Relief shading per cell — the same smooth shading the full map uses. Measuring
// slopes per screen pixel instead magnifies cell-sized bumps into a mosaic.
const shadeCache = new WeakMap();
function shadeGridFor(heightmap, cols, rows) {
  let g = shadeCache.get(heightmap);
  if (!g) {
    g = [];
    for (let y = 0; y < rows; y++) {
      const row = new Float32Array(cols);
      for (let x = 0; x < cols; x++) row[x] = computeShade(heightmap, x, y, LIGHT);
      g.push(row);
    }
    shadeCache.set(heightmap, g);
  }
  return g;
}

// Close-up terrain render: only the visible window of the map, drawn at screen
// resolution. Fine fractal relief joins as you zoom, so close-ups show
// landforms instead of enlarged grid cells.
// rect is in map units: { x0, y0, x1, y1 }; W/H are the map's unit size.
// low: land is never coloured as if it lay lower than this above the sea (the beach is drawn on its own).
// Gives back the heights it drew, one dot wider all round: { heights, w }
export function renderDetail(ctx, t, { rect, W, H, pxW, pxH, seaLevel, hillshade, color = terrainColor, shadeAmt = 1, depthDarken = true, low = 0 }) {
  const { heightmap, moisture, temperature, cols, rows } = t;
  const sl = seaLevel;
  const shade = hillshade ? shadeGridFor(heightmap, cols, rows) : null;
  const cx = (cols - 1) / W, cy = (rows - 1) / H; // cells per map unit
  const gx0 = rect.x0 * cx, gy0 = rect.y0 * cy;
  const gsx = ((rect.x1 - rect.x0) * cx) / pxW; // cells per pixel
  const gsy = ((rect.y1 - rect.y0) * cy) / pxH;

  // Smallest fractal layer stays ~7px wide, so detail never turns to grit.
  const cut = OCT.findIndex(o => o.f * gsx > 0.15);
  const octaves = cut === -1 ? OCT.length : cut;

  // 1. Height per pixel plus the fractal detail on its own (one-pixel apron)
  const bw = pxW + 2, bh = pxH + 2;
  const hb = new Float32Array(bw * bh);
  const db = new Float32Array(bw * bh);
  for (let j = 0; j < bh; j++) {
    const gy = gy0 + (j - 1) * gsy;
    for (let i = 0; i < bw; i++) {
      const gx = gx0 + (i - 1) * gsx;
      const base = bicubicSample(heightmap, cols, rows, gx, gy);
      let d = 0;
      if (octaves > 0) {
        const rough = 0.2 + clamp((base - sl) / 0.3, 0, 1) * 0.8;
        for (let o = 0; o < octaves; o++) {
          const { f, a, c, s } = OCT[o];
          d += (valueNoise((gx * c - gy * s) * f, (gx * s + gy * c) * f, 811 + o * 13) - 0.5) * a;
        }
        d *= rough;
      }
      db[j * bw + i] = d;
      hb[j * bw + i] = base + d;
    }
  }

  // 2. Colour, smooth relief shading and an anti-aliased shoreline
  const img = ctx.createImageData(pxW, pxH);
  const out = img.data;
  const slopeK = 4 / Math.max(gsx, 1e-4); // matches the full map's shading slope
  for (let j = 0; j < pxH; j++) {
    const gy = gy0 + j * gsy;
    for (let i = 0; i < pxW; i++) {
      const gx = gx0 + i * gsx;
      const k = (j + 1) * bw + (i + 1);
      const h = hb[k];
      const m = bilinearSample(moisture, cols, rows, gx, gy);
      const tp = bilinearSample(temperature, cols, rows, gx, gy);
      const ddx = (hb[k + 1] - hb[k - 1]) / 2, ddy = (hb[k + bw] - hb[k - bw]) / 2;
      const cov = clamp(0.5 + (h - sl) / Math.max(Math.hypot(ddx, ddy), 1e-6), 0, 1);
      let r = 0, g = 0, b = 0;
      if (cov > 0) {
        let [lr, lg, lb] = color(Math.max(h, sl + low), m, tp, sl);
        if (shade) {
          // Smooth cell shading, nudged by the slope of the fine detail only
          const nx = (db[k + 1] - db[k - 1]) * slopeK, ny = (db[k + bw] - db[k - bw]) * slopeK;
          const s0 = clamp(bicubicSample(shade, cols, rows, gx, gy) + (-nx * LIGHT[0] - ny * LIGHT[1]) * 0.58, 0.52, 1.32);
          const s = 1 + (s0 - 1) * shadeAmt;
          lr *= s; lg *= s; lb *= s;
        }
        r += lr * cov; g += lg * cov; b += lb * cov;
      }
      if (cov < 1) {
        const wh = Math.min(h, sl - 1e-4);
        let [wr, wg, wb] = color(wh, m, tp, sl);
        if (depthDarken) {
          const depth = clamp((sl - wh) / 0.15, 0, 1);
          wr *= 1 - depth * 0.4; wg *= 1 - depth * 0.4; wb *= 1 - depth * 0.3;
        }
        r += wr * (1 - cov); g += wg * (1 - cov); b += wb * (1 - cov);
      }
      const o = (j * pxW + i) * 4;
      out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { heights: hb, w: bw };
}