// Biome paint drawn sharp in the close-up view. Paint is stored at the map's
// own resolution (one pixel per map unit), so stretching it when zoomed in
// shows blocks and stair-stepped edges. Here each screen pixel is worked out
// on its own instead: the paint between the stored pixels is traced as a
// smooth edge (crisp, about a screen pixel soft), patterns are drawn at
// screen resolution, and shading and snow come from the terrain as in
// finishPaint. The stored paint is untouched.
import { bilinearSample, clamp } from '@/lib/noise';
import { patternAt } from '@/lib/biomePatterns';
import { smoothPaint, softAt } from '@/lib/paintSoft';
import { snowAmount } from '@/lib/paintFinish';
import { themePaintPixel } from '@/lib/mapThemes';

const SNOW = [240, 243, 247], BARE = { rgb: [0, 0, 0], bio: { allow_snow: true, roughness: 0.12 } };
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const grain = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967295) - 0.5;
};

// The stored paint read once per change: its pixels, and which "area" each
// belongs to (its biome, or its own colour when it isn't one), with the
// colour to draw each area in.
let rawCache = { canvas: null, key: '' };
function rawPaint(canvas, key, lookup) {
  const sig = `${key}|${lookup.signature}`;
  if (rawCache.canvas === canvas && rawCache.key === sig) return rawCache;
  const data = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data;
  const area = new Int32Array(canvas.width * canvas.height).fill(-1);
  const areas = []; // { bio, rgb }
  const index = new Map();
  for (let p = 0, i = 0; p < area.length; p++, i += 4) {
    if (data[i + 3] < 8) continue;
    const bio = lookup(data[i], data[i + 1], data[i + 2]);
    const k = bio.id || `${data[i]},${data[i + 1]},${data[i + 2]}`;
    let a = index.get(k);
    if (a === undefined) { a = areas.length; areas.push({ bio, rgb: bio.id ? bio.rgb : [data[i], data[i + 1], data[i + 2]] }); index.set(k, a); }
    area[p] = a;
  }
  rawCache = { canvas, key: sig, data, area, areas, soft: smoothPaint({ data, w: canvas.width, h: canvas.height }) };
  return rawCache;
}

// paint: the raw paint canvas (W × H map units). terrain: smoothed grid
// { heightmap, temperature, cols, rows } covering the whole map. rect: the
// visible part of the map { x0, y0, x1, y1 } in map units; drawn into
// ctx at pxW × pxH. shadeGrid: the map's relief shading (or null).
export function drawPaintDetail(ctx, paint, terrain, { rect, pxW, pxH, seaLevel, lookup, shadeGrid = null, flatShade = 1, relief = 1.8, theme = null, version = '' }) {
  if (!paint || !terrain?.heightmap) return;
  const PW = paint.width, PH = paint.height;
  const { data: d, area, areas, soft } = rawPaint(paint, version, lookup);
  const { heightmap, temperature, cols, rows } = terrain;
  const out = new ImageData(pxW, pxH);
  const o = out.data;
  const ux = (rect.x1 - rect.x0) / pxW, uy = (rect.y1 - rect.y0) / pxH; // map units per screen pixel
  const edge = Math.min(0.5, Math.max(ux, uy) * 0.75); // half-width of the soft edge, in paint pixels
  // Surface grain about two screen pixels across (fixed to the map, in steps of
  // two so it doesn't shimmer while zooming); never coarser than the stored paint.
  const grainCell = Math.min(1, 2 ** Math.ceil(Math.log2(Math.max(1e-6, ux * 2))));
  const kx = (cols - 1) / Math.max(1, PW - 1), ky = (rows - 1) / Math.max(1, PH - 1);
  const snowAt = (fx, fy) => snowAmount(bilinearSample(heightmap, cols, rows, fx, fy), temperature ? bilinearSample(temperature, cols, rows, fx, fy) : 0.5, seaLevel);
  const near = [0, 0, 0, 0], five = [0, 0, 0, 0, 0];
  const gKey = new Int32Array(4), gSum = new Float64Array(4);
  for (let j = 0; j < pxH; j++) {
    const my = rect.y0 + (j + 0.5) * uy; // map units
    const py = my - 0.5;                  // in paint-pixel centres
    const y0 = Math.floor(py), fy = py - y0;
    if (y0 < -1 || y0 >= PH) continue;
    for (let i = 0; i < pxW; i++) {
      const mx = rect.x0 + (i + 0.5) * ux;
      const px = mx - 0.5;
      const x0 = Math.floor(px), fx = px - x0;
      // The four stored pixels around this point and how much each counts.
      near[0] = (y0 >= 0 && x0 >= 0) ? (y0 * PW + x0) * 4 : -1;
      near[1] = (y0 >= 0 && x0 + 1 < PW) ? (y0 * PW + x0 + 1) * 4 : -1;
      near[2] = (y0 + 1 < PH && x0 >= 0) ? ((y0 + 1) * PW + x0) * 4 : -1;
      near[3] = (y0 + 1 < PH && x0 + 1 < PW) ? ((y0 + 1) * PW + x0 + 1) * 4 : -1;
      const w = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
      let cover = 0;
      // Group the corners by biome (shades of one biome count together, so
      // paint that was saved slightly off-colour still traces as one area),
      // then take the strongest and the runner-up.
      let groups = 0;
      for (let k = 0; k < 4; k++) {
        const n = near[k];
        if (n < 0) continue;
        const a = area[n >> 2];
        if (a < 0) continue;
        const wk = w[k] * (d[n + 3] / 255);
        cover += wk;
        let q = 0;
        while (q < groups && gKey[q] !== a) q++;
        if (q === groups) { gKey[q] = a; gSum[q] = 0; groups++; }
        gSum[q] += wk;
      }
      const sf = softAt(soft, PW, PH, px, py, five) ? five[4] : 0; // where biomes were blended into each other
      if (!groups && !sf) continue;
      if (!groups) { gKey[0] = -1; gSum[0] = 0; }
      let i1 = 0, i2 = -1;
      for (let q = 1; q < groups; q++) {
        if (gSum[q] > gSum[i1]) { i2 = i1; i1 = q; } else if (i2 < 0 || gSum[q] > gSum[i2]) i2 = q;
      }
      const s1 = gSum[i1], s2 = i2 >= 0 ? gSum[i2] : 0;
      const one = areas[gKey[i1]] || BARE, rgb1 = one.rgb, rgb2 = i2 >= 0 ? areas[gKey[i2]].rgb : null, b1 = one.bio;
      // Crisp, smooth edge where paint meets bare land.
      let alpha = smooth(0.5 - edge, 0.5 + edge, cover);
      const crisp = alpha;
      if (sf) alpha += (five[3] - alpha) * sf;
      if (alpha <= 0) continue;
      // Between two biomes: the stronger one, blended only across the edge.
      let r = rgb1[0], g = rgb1[1], b = rgb1[2];
      if (rgb2) {
        const t = smooth(-edge, edge, s1 - s2) * 0.5 + 0.5;
        r = rgb2[0] + (r - rgb2[0]) * t; g = rgb2[1] + (g - rgb2[1]) * t; b = rgb2[2] + (b - rgb2[2]) * t;
      }
      const bio = b1;
      if (sf && five[3] > 0) { const k = crisp > 0.01 ? sf : 1; r += (five[0] / five[3] - r) * k; g += (five[1] / five[3] - g) * k; b += (five[2] / five[3] - b) * k; }
      if (bio.secondary_rgb) {
        const p = patternAt(bio.pattern, mx, my, bio.pattern_size) * (1 - sf);
        if (p > 0) { r += (bio.secondary_rgb[0] - r) * p; g += (bio.secondary_rgb[1] - g) * p; b += (bio.secondary_rgb[2] - b) * p; }
      }
      const tx = clamp(px * kx, 0, cols - 1), ty = clamp(py * ky, 0, rows - 1);
      const sh = shadeGrid ? 1 + (bilinearSample(shadeGrid, cols, rows, tx, ty) / flatShade - 1) * relief : 1;
      const gr = 1 + grain(Math.floor(mx / grainCell), Math.floor(my / grainCell)) * (bio.roughness || 0) * 0.5;
      r *= sh * gr; g *= sh * gr; b *= sh * gr;
      if (bio.allow_snow) {
        const sn = Math.min(1, snowAt(tx, ty));
        if (sn > 0.01) { r += (SNOW[0] * sh - r) * sn; g += (SNOW[1] * sh - g) * sn; b += (SNOW[2] * sh - b) * sn; }
      }
      let a = alpha * 255;
      if (theme && theme.paint !== 'normal') [r, g, b, a] = themePaintPixel(theme, r, g, b, a);
      // Paint only on land (the coast traced smoothly from the terrain).
      const land = bilinearSample(heightmap, cols, rows, tx, ty) > seaLevel ? 1 : 0;
      const at = (j * pxW + i) * 4;
      o[at] = r; o[at + 1] = g; o[at + 2] = b; o[at + 3] = a * land;
    }
  }
  const tmp = document.createElement('canvas');
  tmp.width = pxW; tmp.height = pxH;
  tmp.getContext('2d').putImageData(out, 0, 0);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(tmp, 0, 0);
  ctx.restore();
}
