import { bilinearSample, fbm, clamp } from '@/lib/noise';

// Upsample one window of a parent terrain grid into a full-resolution grid for
// a region sub-map, adding fine relief so the close-up isn't just a blurry
// enlargement. rect is normalized (0..1) in the parent map.
export function cropRegion(heightmap, cols, rows, rect, outCols = 400, outRows = 300, detailSeed = 1337) {
  const grid = [];
  const span = Math.max(rect.x1 - rect.x0, rect.y1 - rect.y0);
  // More zoom → finer detail octaves relative to the window
  const freq = 6 / Math.max(0.02, span);
  for (let y = 0; y < outRows; y++) {
    const row = new Float32Array(outCols);
    const v = rect.y0 + (y / (outRows - 1)) * (rect.y1 - rect.y0);
    for (let x = 0; x < outCols; x++) {
      const u = rect.x0 + (x / (outCols - 1)) * (rect.x1 - rect.x0);
      const base = bilinearSample(heightmap, cols, rows, u * (cols - 1), v * (rows - 1));
      const detail = (fbm(u * freq, v * freq, detailSeed, 4) - 0.5) * 0.05;
      row[x] = clamp(base + detail, 0, 1);
    }
    grid.push(row);
  }
  return grid;
}