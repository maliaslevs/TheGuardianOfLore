import { cropRegion } from '@/lib/regionCrop';
import { uploadHeightmap } from '@/lib/heightmapFile';
import { TARGET_COLS } from '@/lib/mapGrowth';
import { clamp } from '@/lib/noise';

// Terrain + rivers for a sub-map cut from `area` (map units) of a landmass.
export async function buildSubMapTerrain({ terrain: t, area, kind, W, H, seaLevel, lines, name }) {
  const rect = {
    x0: clamp(area.x / W, 0, 1), x1: clamp((area.x + area.w) / W, 0, 1),
    y0: clamp(area.y / H, 0, 1), y1: clamp((area.y + area.h) / H, 0, 1),
  };
  const rc = kind === 'region' ? TARGET_COLS : 400, rr = Math.round(rc * (H / W));
  const grid = cropRegion(t.heightmap, t.cols, t.rows, rect, rc, rr);
  return {
    heightmap_url: await uploadHeightmap(grid, rc, rr, `${name}-${kind}`),
    cols: rc, rows: rr, sea_level: seaLevel,
    seed: `${t.seed || 'map'}-${Math.round(area.x)}-${Math.round(area.y)}`,
    rivers: clipRivers(lines, t.cols, t.rows, rect, rc, rr),
  };
}

// Carry a parent landmass's rivers into a sub-map cut from it. rect is
// normalized (0..1) in the parent; the result is in the sub-map's grid coords,
// split wherever a river leaves the area and thinned to keep records small.
export function clipRivers(lines, cols, rows, rect, outCols, outRows) {
  const sx = (outCols - 1) / ((cols - 1) * (rect.x1 - rect.x0));
  const sy = (outRows - 1) / ((rows - 1) * (rect.y1 - rect.y0));
  const ox = rect.x0 * (cols - 1), oy = rect.y0 * (rows - 1);
  const minGap = Math.max(1.5, outCols / 160);
  const out = [];
  for (const line of lines) {
    let run = [];
    const flush = () => { if (run.length >= 2) out.push({ color: line.color, points: run }); run = []; };
    for (const p of line.points) {
      const x = (p.x - ox) * sx, y = (p.y - oy) * sy;
      const inside = x >= -2 && y >= -2 && x <= outCols + 1 && y <= outRows + 1;
      if (!inside) { flush(); continue; }
      const last = run[run.length - 1];
      if (last && Math.hypot(x - last.x, y - last.y) < minGap) continue;
      run.push({ x, y, w: (p.w ?? 0.5) * sx });
    }
    flush();
  }
  return out.slice(0, 60);
}