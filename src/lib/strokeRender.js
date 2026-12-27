import { terrainColor, computeShade, clamp } from '@/lib/noise';

// Fast mid-stroke redraw: recolour only the cells a brush touched and copy that
// patch onto the map. The full render (coasts, rivers, clean-up) runs on release.
export function drawStrokeRegion(ctx, off, img, t, rect, { seaLevel, hillshade, lightDir, RW, RH, synced }) {
  const { heightmap, moisture, temperature, cols, rows } = t;
  if (off.width !== cols || off.height !== rows || !synced) {
    off.width = cols; off.height = rows;
    off.getContext('2d').putImageData(img, 0, 0);
  }
  const x0 = clamp(Math.floor(rect.x0), 0, cols - 1), x1 = clamp(Math.ceil(rect.x1), 0, cols - 1);
  const y0 = clamp(Math.floor(rect.y0), 0, rows - 1), y1 = clamp(Math.ceil(rect.y1), 0, rows - 1);
  const d = img.data;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const h = heightmap[y][x];
      let [r, g, b] = terrainColor(h, moisture[y][x], temperature[y][x], seaLevel);
      if (h > seaLevel && hillshade) {
        const s = computeShade(heightmap, x, y, lightDir);
        r *= s; g *= s; b *= s;
      } else if (h < seaLevel) {
        const depth = clamp((seaLevel - h) / 0.15, 0, 1);
        r *= 1 - depth * 0.4; g *= 1 - depth * 0.4; b *= 1 - depth * 0.3;
      }
      const i = (y * cols + x) * 4;
      d[i] = clamp(r, 0, 255); d[i + 1] = clamp(g, 0, 255); d[i + 2] = clamp(b, 0, 255); d[i + 3] = 255;
    }
  }
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  off.getContext('2d').putImageData(img, 0, 0, x0, y0, w, h);
  const sx = RW / cols, sy = RH / rows;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(off, x0, y0, w, h, x0 * sx, y0 * sy, w * sx, h * sy);
}