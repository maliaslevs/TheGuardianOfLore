// Per-continent rendering: turns a continent heightmap grid into a canvas tile
// (biomes + hillshade + rivers) that the world editor composites with transform.
import { generateMoisture, generateTemperature, generateRivers, getBiome, computeShade, clamp } from '@/lib/noise';

const LIGHT_DIR = (() => {
  const dir = [-0.4, -0.4, 0.8];
  const len = Math.sqrt(dir[0] ** 2 + dir[1] ** 2 + dir[2] ** 2);
  return dir.map(d => d / len);
})();

// Build the full terrain bundle (heightmap + regenerated moisture/temperature).
export function buildTerrain(heightmap, cols, rows, seed) {
  const moisture = generateMoisture(cols, rows, seed);
  const temperature = generateTemperature(cols, rows, seed);
  return { heightmap, moisture, temperature, cols, rows, seed };
}

// Render a continent terrain bundle to an offscreen canvas at grid resolution.
export function renderContinentCanvas(terrain, seaLevel, opts = {}) {
  const { showHillshade = true, showRivers = true } = opts;
  const { heightmap, moisture, temperature, cols, rows, seed } = terrain;
  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(cols, rows);
  const data = img.data;

  let shadeGrid = null;
  if (showHillshade) {
    shadeGrid = [];
    for (let y = 0; y < rows; y++) {
      const srow = new Float32Array(cols);
      for (let x = 0; x < cols; x++) srow[x] = computeShade(heightmap, x, y, LIGHT_DIR);
      shadeGrid.push(srow);
    }
  }

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const h = heightmap[y][x];
      const m = moisture[y][x];
      const tp = temperature[y][x];
      const biome = getBiome(h, m, tp, seaLevel);
      let [r, g, b] = biome.color;

      if (h > seaLevel && showHillshade) {
        const s = shadeGrid[y][x];
        r = clamp(r * s, 0, 255);
        g = clamp(g * s, 0, 255);
        b = clamp(b * s, 0, 255);
      }
      if (h < seaLevel) {
        const depth = clamp((seaLevel - h) / 0.15, 0, 1);
        r = clamp(r * (1 - depth * 0.4), 0, 255);
        g = clamp(g * (1 - depth * 0.4), 0, 255);
        b = clamp(b * (1 - depth * 0.3), 0, 255);
      }

      const idx = (y * cols + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  if (showRivers) {
    const { paths } = generateRivers(heightmap, cols, rows, seaLevel, seed);
    if (paths && paths.length) {
      ctx.save();
      ctx.strokeStyle = '#3a7ca5';
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const p of paths) {
        const pts = p.points;
        if (!pts || pts.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
          const mx = (pts[i].x + pts[i + 1].x) / 2;
          const my = (pts[i].y + pts[i + 1].y) / 2;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
        }
        ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  return canvas;
}