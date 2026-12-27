// Finishes a painted terrain layer so it reads like the rest of the map: the
// land's relief shading shows through the paint, each biome gets its surface
// grain, and cold high peaks keep their snow unless the biome never has snow.
import { bilinearSample, computeShade, clamp } from '@/lib/noise';
import { patternAt } from '@/lib/biomePatterns';
import { smoothPaint } from '@/lib/paintSoft';

const L = [-0.4, -0.4, 0.8];
const LL = Math.hypot(...L);
const LIGHT = L.map((v) => v / LL);
const SNOW = [240, 243, 247];
// Shade of level ground, so flat land keeps exactly the painted colour, and how
// strongly slopes are lit and shadowed relative to it.
const FLAT_SHADE = clamp(0.74 + LIGHT[2] * 0.58, 0.52, 1.32);
const RELIEF_STRENGTH = 1.8;

const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// How snow-covered a spot is (0–1), matching where the unpainted map turns white.
export function snowAmount(height, temperature, seaLevel) {
  if (height <= seaLevel) return 0;
  const norm = clamp((height - seaLevel) / Math.max(0.05, 1 - seaLevel), 0, 1);
  const alpine = smoothstep(0.64, 0.78, norm);
  const t = (temperature ?? 0.5) - norm * 0.35;
  const cold = clamp((0.3 - t) / 0.3, 0, 1) * 0.85 * (1 - norm * 0.3);
  return Math.max(alpine, cold * smoothstep(0.05, 0.35, norm));
}

// Cheap fingerprint of a terrain grid (sculpting edits it in place).
function terrainSig(t) {
  const { cols, rows, heightmap } = t;
  const step = Math.max(1, Math.floor((cols * rows) / 4000));
  let sum = 0;
  for (let i = 0; i < cols * rows; i += step) sum += heightmap[(i / cols) | 0][i % cols] * (1 + (i % 7));
  return `${cols}x${rows}:${sum.toFixed(4)}`;
}

let gridCache = [];
function terrainGrids(terrain, seaLevel, sig) {
  const key = `${sig}|${seaLevel}`;
  const hit = gridCache.find((g) => g.key === key);
  if (hit) return hit;
  const { cols, rows, heightmap } = terrain;
  const shade = [], snow = [];
  for (let y = 0; y < rows; y++) {
    const s = new Float32Array(cols), w = new Float32Array(cols);
    for (let x = 0; x < cols; x++) {
      s[x] = computeShade(heightmap, x, y, LIGHT);
      w[x] = snowAmount(heightmap[y][x], terrain.temperature?.[y]?.[x], seaLevel);
    }
    shade.push(s); snow.push(w);
  }
  const out = { key, shade, snow };
  gridCache = [out, ...gridCache].slice(0, 4);
  return out;
}

const grain = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (((h ^ (h >>> 16)) >>> 0) / 4294967295) - 0.5;
};

// The relief shading painted biomes get, for drawing paint elsewhere (the
// sharp close-up): the shade grid, the shade of level ground and the strength.
export function paintShading(terrain, seaLevel) {
  if (!terrain?.heightmap) return null;
  const { shade } = terrainGrids(terrain, seaLevel, terrainSig(terrain));
  return { shadeGrid: shade, flatShade: FLAT_SHADE, relief: RELIEF_STRENGTH };
}

const cache = new WeakMap(), BARE = { allow_snow: true, roughness: 0.12 };

// paint: a canvas or image covering the whole map. terrain: an already
// smoothed grid { heightmap, temperature, cols, rows }. region (optional):
// which part of the terrain grid the paint covers, as fractions
// { x0, y0, x1, y1 }. shade: apply relief shading (false when relief is off).
// Returns a canvas the same size as the paint (cached until anything changes).
export function finishPaint(paint, terrain, seaLevel, lookup, { version = 0, region = null, shade: useShade = true } = {}) {
  if (!paint || !terrain?.heightmap || !paint.width) return paint;
  const W = paint.width, H = paint.height;
  const sig = terrainSig(terrain);
  const key = `${version}|${sig}|${seaLevel}|${lookup.signature}|${region ? Object.values(region).join(',') : ''}|${useShade}`;
  const hit = cache.get(paint);
  if (hit && hit.key === key) return hit.canvas;

  const src = document.createElement('canvas');
  src.width = W; src.height = H;
  const sctx = src.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(paint, 0, 0);
  const img = sctx.getImageData(0, 0, W, H);
  const d = img.data;
  const soft = smoothPaint({ data: d, w: W, h: H }); // where biomes were blended into each other
  const { shade, snow } = terrainGrids(terrain, seaLevel, sig);
  const { cols, rows } = terrain;
  const r = region || { x0: 0, y0: 0, x1: 1, y1: 1 };
  const kx = ((r.x1 - r.x0) * (cols - 1)) / Math.max(1, W - 1), ox = r.x0 * (cols - 1);
  const ky = ((r.y1 - r.y0) * (rows - 1)) / Math.max(1, H - 1), oy = r.y0 * (rows - 1);

  for (let y = 0; y < H; y++) {
    const fy = oy + y * ky;
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const sf = soft.any ? soft.soft[i >> 2] / 255 : 0;
      if (d[i + 3] === 0 && !sf) continue;
      const fx = ox + x * kx;
      const on = d[i + 3] > 90, bio = sf && !on ? BARE : lookup(d[i], d[i + 1], d[i + 2]);
      const s = useShade ? 1 + (bilinearSample(shade, cols, rows, fx, fy) / FLAT_SHADE - 1) * RELIEF_STRENGTH : 1;
      const g = 1 + grain(x, y) * (bio.roughness || 0) * 0.5;
      let pr = d[i], pg = d[i + 1], pb = d[i + 2];
      if (sf) {
        const m = soft.rgba, a = m[i + 3] / 255, k = on ? sf : 1, c = a || 1;
        pr += (Math.min(255, m[i] / c) - pr) * k; pg += (Math.min(255, m[i + 1] / c) - pg) * k; pb += (Math.min(255, m[i + 2] / c) - pb) * k;
        d[i + 3] = ((on ? 1 - sf : 0) + a * sf) * 255;
      }
      // A patterned biome: its second colour in stripes, dots… (in map units).
      if (bio.secondary_rgb) {
        const p = patternAt(bio.pattern, x, y, bio.pattern_size) * (1 - sf);
        if (p > 0) {
          pr += (bio.secondary_rgb[0] - pr) * p; pg += (bio.secondary_rgb[1] - pg) * p; pb += (bio.secondary_rgb[2] - pb) * p;
        }
      }
      let cr = pr * s * g, cg = pg * s * g, cb = pb * s * g;
      if (bio.allow_snow) {
        const w = Math.min(1, bilinearSample(snow, cols, rows, fx, fy));
        if (w > 0.01) {
          cr += (SNOW[0] * s - cr) * w;
          cg += (SNOW[1] * s - cg) * w;
          cb += (SNOW[2] * s - cb) * w;
        }
      }
      d[i] = cr; d[i + 1] = cg; d[i + 2] = cb;
    }
  }
  sctx.putImageData(img, 0, 0);
  cache.set(paint, { key, canvas: src });
  return src;
}
