import { terrainColor, bilinearSample, computeShade, smoothGrid, clamp } from '@/lib/noise';

const L = [-0.4, -0.4, 0.8];
const LL = Math.hypot(...L);
const LIGHT = L.map((v) => v / LL);

// High-resolution continent texture for the globe: smooth colours, the same
// relief shading as the 2D map, and an anti-aliased transparent coastline so
// the ocean sphere shows through without a jagged edge.
export function buildContinentTexture({ heightmap: raw, moisture, temperature, cols, rows, seaLevel: sl }, scale = 2, theme = null) {
  const colorOf = theme?.color || terrainColor;
  const shadeAmt = theme?.shade ?? 1;
  const heightmap = smoothGrid(raw, cols, rows, 3);
  const shade = [];
  for (let y = 0; y < rows; y++) {
    const row = new Float32Array(cols);
    for (let x = 0; x < cols; x++) row[x] = computeShade(heightmap, x, y, LIGHT);
    shade.push(row);
  }
  const w = cols * scale, h = rows * scale;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const kx = (cols - 1) / (w - 1), ky = (rows - 1) / (h - 1);
  for (let py = 0; py < h; py++) {
    const fy = py * ky;
    for (let px = 0; px < w; px++) {
      const fx = px * kx;
      const hv = bilinearSample(heightmap, cols, rows, fx, fy);
      const gx = (bilinearSample(heightmap, cols, rows, fx + kx, fy) - bilinearSample(heightmap, cols, rows, fx - kx, fy)) / 2;
      const gy = (bilinearSample(heightmap, cols, rows, fx, fy + ky) - bilinearSample(heightmap, cols, rows, fx, fy - ky)) / 2;
      const cov = clamp(0.5 + (hv - sl) / Math.max(Math.hypot(gx, gy), 1e-6), 0, 1);
      const idx = (py * w + px) * 4;
      if (cov <= 0) { d[idx + 3] = 0; continue; }
      const c = colorOf(Math.max(hv, sl), bilinearSample(moisture, cols, rows, fx, fy), bilinearSample(temperature, cols, rows, fx, fy), sl);
      const s = 1 + (bilinearSample(shade, cols, rows, fx, fy) - 1) * shadeAmt;
      d[idx] = c[0] * s; d[idx + 1] = c[1] * s; d[idx + 2] = c[2] * s;
      d[idx + 3] = Math.round(cov * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}