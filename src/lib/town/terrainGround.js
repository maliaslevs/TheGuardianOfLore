import { getPattern } from '@/lib/town/textures';
import { smoothGrid } from '@/lib/noise';

// Which ground texture a terrain cell reads as, close up.
function classify(h, m, sl) {
  if (h < sl) return 'water';
  const a = h - sl;
  if (a < 0.015) return 'sand';
  if (a > 0.42) return 'snow';
  if (a > 0.28) return 'rock';
  if (m > 0.62) return 'forest';
  if (m < 0.35) return 'meadow';
  return 'grass';
}

// Paint a town's ground from the landmass terrain it was cut from: each texture
// fills the cells it covers, upscaled with smoothing so edges blend softly.
export function paintTerrainBase(layers, terrain) {
  const { cols, rows, seaLevel: sl, moisture } = terrain;
  const hm = smoothGrid(terrain.heightmap, cols, rows, 2);
  const classes = {};
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const c = classify(hm[y][x], moisture?.[y]?.[x] ?? 0.5, sl);
    (classes[c] ||= []).push(y * cols + x);
  }
  const mask = document.createElement('canvas');
  mask.width = cols; mask.height = rows;
  const mctx = mask.getContext('2d');
  const { w, h } = layers;
  for (const [tex, cells] of Object.entries(classes)) {
    const img = mctx.createImageData(cols, rows);
    for (const i of cells) img.data[i * 4 + 3] = 255;
    mctx.putImageData(img, 0, 0);
    const d = layers.dab.getContext('2d');
    d.clearRect(0, 0, w, h);
    d.imageSmoothingEnabled = true;
    d.drawImage(mask, 0, 0, w, h);
    if (tex === 'water') {
      layers.water.getContext('2d').drawImage(layers.dab, 0, 0, w, h);
    } else {
      d.globalCompositeOperation = 'source-in';
      d.fillStyle = getPattern(d, tex);
      d.fillRect(0, 0, w, h);
      d.globalCompositeOperation = 'source-over';
      layers.land.getContext('2d').drawImage(layers.dab, 0, 0, w, h);
    }
    d.clearRect(0, 0, w, h);
  }
}

// Stored river polylines (sub-map grid coords) → water strokes in map units.
export function riversToStrokes(rivers, terrain, W, H) {
  if (!terrain) return [];
  const kx = W / (terrain.cols - 1), ky = H / (terrain.rows - 1);
  const out = [];
  for (const line of rivers) {
    const avgW = line.reduce((a, p) => a + (p.w ?? 0.5), 0) / line.length;
    out.push({
      t: 'water', h: 0.55,
      s: Math.max(8, Math.min(70, avgW * 1.8 * kx)),
      p: line.flatMap((p) => [p.x * kx, p.y * ky]),
    });
  }
  return out;
}