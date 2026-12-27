// Azgaar-inspired procedural map generation: smooth terrain, flat biomes, flow-based rivers

// --- Fast integer hash (no generator allocation per call) ---
function seedNum(seed) {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = ((s << 5) - s + seed.charCodeAt(i)) | 0;
  return Math.abs(s) || 1;
}

export function seededRandom(seed) {
  let s = seedNum(seed);
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function fastHash(x, y, seed) {
  let h = seed;
  h = Math.imul(h ^ (x | 0), 374761393);
  h = Math.imul(h ^ (y | 0), 668265263);
  h = h ^ (h >>> 13);
  h = Math.imul(h, 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

function lerp(a, b, t) { return a + (b - a) * t; }
// Quintic interpolation (C2 continuous) — eliminates grid-boundary artifacts
function smooth(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
// Hermite smoothstep — soft thresholds instead of hard edges
function smoothstepF(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function valueNoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const v00 = fastHash(xi, yi, seed);
  const v10 = fastHash(xi + 1, yi, seed);
  const v01 = fastHash(xi, yi + 1, seed);
  const v11 = fastHash(xi + 1, yi + 1, seed);
  const u = smooth(xf), v = smooth(yf);
  return lerp(lerp(v00, v10, u), lerp(v01, v11, u), v);
}

export function fbm(x, y, seed, octaves = 5) {
  let val = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise(x * freq, y * freq, seed + i * 101);
    freq *= 2;
    amp *= 0.5;
  }
  return val;
}

export function ridgeNoise(x, y, seed, octaves = 4) {
  let val = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(valueNoise(x * freq, y * freq, seed + 9001 + i * 101) * 2 - 1);
    val += amp * n * n;
    freq *= 2;
    amp *= 0.5;
  }
  return clamp(val, 0, 1);
}

// --- Azgaar-inspired flat biome palette ---
export const BIOMES = {
  abyss:     { color: [18, 38, 62], name: 'Abyssal Ocean' },
  deepOcean: { color: [26, 56, 88], name: 'Deep Ocean' },
  ocean:     { color: [38, 76, 118], name: 'Ocean' },
  shallow:   { color: [54, 100, 142], name: 'Shallow' },
  coast:     { color: [72, 128, 168], name: 'Coastal' },
  beach:     { color: [206, 192, 148], name: 'Beach' },
  lowland:   { color: [168, 184, 110], name: 'Lowland' },
  grassland: { color: [142, 172, 88], name: 'Grassland' },
  plains:    { color: [176, 188, 102], name: 'Plains' },
  savanna:   { color: [188, 172, 96], name: 'Savanna' },
  desert:    { color: [214, 200, 142], name: 'Desert' },
  forest:    { color: [86, 132, 66], name: 'Forest' },
  denseForest:{ color: [56, 98, 48], name: 'Dense Forest' },
  taiga:     { color: [80, 112, 88], name: 'Taiga' },
  tundra:    { color: [156, 166, 150], name: 'Tundra' },
  wetland:   { color: [108, 138, 108], name: 'Wetland' },
  mountain:  { color: [128, 116, 100], name: 'Mountain' },
  highMountain:{ color: [98, 88, 78], name: 'High Mountain' },
  snow:      { color: [225, 228, 235], name: 'Snow' },
  peak:      { color: [235, 236, 240], name: 'Peak' },
};

function rgbLerp(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

// Hypsometric ramp — the low-saturation elevation palette real relief maps use.
// Elevation blends continuously instead of snapping between biome bands, and
// climate only pushes the hue, so sand, jungle, tundra and snowcaps land where
// they belong.
const HYPSO = [
  [0.0, [204, 192, 152]],
  [0.03, [180, 192, 128]],
  [0.16, [146, 172, 104]],
  [0.32, [126, 150, 92]],
  [0.46, [148, 134, 102]],
  [0.56, [116, 104, 90]],
  [0.62, [152, 149, 145]],
  [0.70, [214, 218, 222]],
  [0.78, [248, 250, 253]],
  [1.0, [255, 255, 255]],
];

function rampColor(t) {
  for (let i = 1; i < HYPSO.length; i++) {
    if (t <= HYPSO[i][0]) {
      const [t0, c0] = HYPSO[i - 1];
      const [t1, c1] = HYPSO[i];
      return rgbLerp(c0, c1, clamp((t - t0) / Math.max(1e-6, t1 - t0), 0, 1));
    }
  }
  return HYPSO[HYPSO.length - 1][1];
}

// Where trees stop and where snow begins (0 at the coast, 1 at the highest possible peak):
// high up in warm lands, far down in cold ones.
export const heightZones = (temperature) => { const tree = clamp(0.2 + 0.46 * temperature, 0.16, 0.6); return { tree, snow: tree + 0.2 }; };
// Hillsides catch the rain: damper than the lowland below them, up to about the tree line.
export const hillMoisture = (norm, moisture, tree) => clamp(moisture + 0.15 * smoothstepF(0.1, tree * 0.8, norm) * (1 - moisture * 0.6), 0, 1);

// Terrain colour from elevation, moisture and temperature: a smooth relief ramp
// tinted by climate. Used by both the studio map and the globe.
export function terrainColor(height, moisture, temperature, seaLevel = 0.4) {
  if (height < seaLevel) {
    // Ocean: continental shelf, then the drop into the abyss
    const depth = clamp((seaLevel - height) / Math.max(0.05, seaLevel), 0, 1);
    const shelf = rgbLerp([78, 134, 174], [26, 56, 90], smoothstepF(0, 0.3, depth));
    return depth > 0.6 ? rgbLerp(shelf, [18, 38, 62], smoothstepF(0.6, 1, depth)) : shelf;
  }
  const norm = clamp((height - seaLevel) / Math.max(0.05, 1 - seaLevel), 0, 1);
  // (the ramp has its tree line at 0.46 and its snow at 0.70: moved to where this climate has them)
  const { tree, snow } = heightZones(temperature);
  let c = rampColor(norm < tree ? (norm / tree) * 0.46 : norm < snow ? 0.46 + ((norm - tree) / (snow - tree)) * 0.24 : 0.7 + norm - snow);
  moisture = hillMoisture(norm, moisture, tree);
  // Altitude lapse: high ground is colder
  const t = temperature - norm * 0.15;
  const cold = clamp((0.3 - t) / 0.3, 0, 1);
  if (cold > 0) c = rgbLerp(c, [228, 231, 234], cold * 0.85 * (1 - norm * 0.3));
  // Arid ground bleaches to sand and ochre
  const dry = clamp((0.34 - moisture) / 0.34, 0, 1) * (1 - cold) * (1 - smoothstepF(tree, snow, norm));
  if (dry > 0) c = rgbLerp(c, [216, 196, 146], dry * 0.78);
  // Damp ground runs deep green
  const wet = clamp((moisture - 0.55) / 0.45, 0, 1) * (1 - cold) * (1 - norm);
  if (wet > 0) c = rgbLerp(c, [58, 96, 56], wet * 0.5);
  return c;
}

// Sea level is the water threshold; height below seaLevel = ocean
export function getBiome(height, moisture, temperature, seaLevel = 0.4) {
  const land = seaLevel;
  const range = 1 - land;
  const norm = (height - land) / range; // 0 at coast, 1 at peak

  if (height < land - 0.12) return BIOMES.abyss;
  if (height < land - 0.06) return BIOMES.deepOcean;
  if (height < land - 0.02) return BIOMES.ocean;
  if (height < land - 0.005) return BIOMES.shallow;
  if (height < land) return BIOMES.coast;
  if (norm < 0.02) return BIOMES.beach;

  // Upwards: the climate's own lowland, damper woods and meadows on the hillsides,
  // conifers, open alpine ground above the trees, bare rock, and snow.
  const { tree, snow } = heightZones(temperature), wet = hillMoisture(norm, moisture, tree);
  if (norm > snow + 0.12) return BIOMES.peak;
  if (norm > snow) return BIOMES.snow;
  if (norm > tree + 0.12) return BIOMES.highMountain;
  if (norm > tree + 0.05) return BIOMES.mountain;
  if (norm > tree || temperature < 0.16) return BIOMES.tundra;
  if (norm > tree * 0.8 || temperature < 0.32) return wet > 0.36 ? BIOMES.taiga : BIOMES.tundra;
  if (wet < 0.2) return BIOMES.desert;
  if (wet < 0.37) return BIOMES.savanna;
  if (wet > 0.72) return BIOMES.denseForest;
  if (wet > 0.55) return BIOMES.forest;
  if (wet > 0.42) return BIOMES.grassland;
  return norm < 0.12 ? BIOMES.lowland : BIOMES.plains;
}

export const KINGDOM_COLORS = [
  '#c9756a', '#6a9ec9', '#c9a66a', '#8a6ac9', '#6ac98a',
  '#c96ab0', '#6ac9c9', '#c9c46a', '#9a6ac9', '#6ac98a',
];

// Tectonic heightmap: continents grow out of a few plate masses, relief is
// ridged, and sea level is picked by quantile so the land/ocean split stays
// believable. A light erosion pass leaves broad plains and ranges instead of
// the pixel-level grit raw noise produces.
// Continental plates — random size, position and uplift. Land grows from these
// rather than a circle centred on the map, so coastlines end up with bays,
// peninsulas and island chains. Shared with the tectonic range builder so the
// ranges follow the same plates the land was grown from.
export function continentPlates(seed) {
  const rng = seededRandom(seed + '_land');
  const plates = [];
  const plateCount = 3 + Math.floor(rng() * 3);
  for (let i = 0; i < plateCount; i++) {
    plates.push({
      x: 0.16 + rng() * 0.68,
      y: 0.16 + rng() * 0.68,
      r: 0.17 + rng() * 0.19,
      e: 0.6 + rng() * 0.45,
    });
  }
  return plates;
}

export function generateHeightmap(width, height, seed) {
  const sn = seedNum(seed);
  const ar = width / height;
  const plates = continentPlates(seed);

  const total = width * height;
  const raw = new Float32Array(total);
  const grid = [];

  for (let y = 0; y < height; y++) {
    const ny = y / height;
    const row = [];
    for (let x = 0; x < width; x++) {
      const nx = x / width;

      // Domain warp so plate outlines stay organic and never grid-aligned
      const wx = (fbm(nx * 2.4 + 11, ny * 2.4 + 11, sn + 17, 3) - 0.5) * 0.3;
      const wy = (fbm(nx * 2.4 + 57, ny * 2.4 + 57, sn + 43, 3) - 0.5) * 0.3;
      const px = nx + wx, py = ny + wy;

      // Continental mass — plates blended union-style, so overlaps fuse into one
      // landmass while a lone plate stays an island
      let mass = 0;
      for (const p of plates) {
        const d = Math.hypot((px - p.x) * ar, py - p.y) / p.r;
        const f = 1 - smoothstepF(0.55, 1.15, d);
        if (f > 0) mass = 1 - (1 - mass) * (1 - f * p.e);
      }

      // Broad relief shapes the highlands, a finer octave carves the coast
      const broad = fbm(px * 3.4, py * 3.4, sn + 201, 5);
      const coast = fbm(px * 8.5, py * 8.5, sn + 311, 4);
      const h = mass * 0.9 + (broad - 0.5) * 0.26 + (coast - 0.5) * 0.13;

      raw[y * width + x] = h;
      row.push(h);
    }
    grid.push(row);
  }

  // Sea level by quantile, so the ocean keeps a believable share of the map
  // whatever the plates rolled. Land is then stretched so plains are broad and
  // peaks are rare — how real hypsometry is distributed.
  const sorted = Array.from(raw).sort((a, b) => a - b);
  const q = Math.max(0.05, sorted[Math.floor(total * 0.62)]);
  const landTop = Math.max(0.08, sorted[total - 1] - q);
  // Land stays lowland-to-upland here; the high peaks come from the tectonic
  // ranges raised along plate collisions, so interiors don't flatten into one
  // snow plateau.
  const remap = (h) => (h <= q ? 0.4 * (h / q) : 0.4 + 0.6 * (0.03 + 0.42 * Math.pow((h - q) / landTop, 1.3)));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) grid[y][x] = clamp(remap(grid[y][x]), 0, 1);
  }

  // Light erosion — removes single-cell grit and rounds the coastline while the
  // broad shapes (ranges, basins) stay intact
  return smoothGrid(grid, width, height, 2);
}

// Distance from open ocean for every cell (two-pass chamfer transform). Drives
// coastal wetness and continentality in the climate model.
function coastDistance(heightmap, cols, rows, seaLevel) {
  const INF = 1e9;
  const d = [];
  for (let y = 0; y < rows; y++) {
    const row = new Float32Array(cols);
    for (let x = 0; x < cols; x++) row[x] = heightmap[y][x] < seaLevel ? 0 : INF;
    d.push(row);
  }
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (d[y][x] === 0) continue;
      let v = d[y][x];
      if (y > 0) {
        v = Math.min(v, d[y - 1][x] + 1);
        if (x > 0) v = Math.min(v, d[y - 1][x - 1] + 1.414);
        if (x < cols - 1) v = Math.min(v, d[y - 1][x + 1] + 1.414);
      }
      if (x > 0) v = Math.min(v, d[y][x - 1] + 1);
      d[y][x] = v;
    }
  }
  for (let y = rows - 1; y >= 0; y--) {
    for (let x = cols - 1; x >= 0; x--) {
      if (d[y][x] === 0) continue;
      let v = d[y][x];
      if (y < rows - 1) {
        v = Math.min(v, d[y + 1][x] + 1);
        if (x > 0) v = Math.min(v, d[y + 1][x - 1] + 1.414);
        if (x < cols - 1) v = Math.min(v, d[y + 1][x + 1] + 1.414);
      }
      if (x < cols - 1) v = Math.min(v, d[y][x + 1] + 1);
      d[y][x] = v;
    }
  }
  return d;
}

// One or more weighted 3×3 blur passes
// The same smoothing as smoothGrid, many times quicker: across, then down. `a`: w × h heights one after another; `b`: room to work in.
export function smoothFlat(a, w, h, passes = 1, b = new Float64Array(w * h)) {
  for (let p = 0; p < passes; p++) {
    if (w > 1) for (let y = 0; y < h; y++) { const o = y * w, e = o + w - 1; b[o] = (a[o] * 2 + a[o + 1]) / 3; for (let i = o + 1; i < e; i++) b[i] = (a[i - 1] + a[i] * 2 + a[i + 1]) / 4; b[e] = (a[e] * 2 + a[e - 1]) / 3; } else for (let i = 0; i < w * h; i++) b[i] = a[i];
    if (h > 1) for (let y = 0; y < h; y++) { const o = y * w, up = y ? o - w : o + w, down = y < h - 1 ? o + w : o - w, inside = y && y < h - 1; if (inside) for (let x = 0; x < w; x++) a[o + x] = (b[up + x] + b[o + x] * 2 + b[down + x]) / 4; else for (let x = 0; x < w; x++) a[o + x] = (b[o + x] * 2 + b[(y ? up : down) + x]) / 3; } else for (let i = 0; i < w * h; i++) a[i] = b[i];
  }
  return a;
}

export function smoothGrid(grid, cols, rows, passes = 1) {
  let src = grid;
  for (let p = 0; p < passes; p++) {
    const out = [];
    for (let y = 0; y < rows; y++) {
      const row = new Float32Array(cols);
      for (let x = 0; x < cols; x++) {
        let sum = 0, wsum = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
            const wgt = (dx === 0 && dy === 0) ? 4 : (dx === 0 || dy === 0) ? 2 : 1;
            sum += src[ny][nx] * wgt;
            wsum += wgt;
          }
        }
        row[x] = sum / wsum;
      }
      out.push(row);
    }
    src = out;
  }
  return src;
}

// Climate: ocean air is wet, interiors dry out (what height does to it is
// worked out where it is used, see hillMoisture), and latitude bands put a dry belt near 30° with a wet temperate
// belt beyond it. Pass the heightmap to switch the geographic terms on.
export function generateMoisture(width, height, seed, heightmap = null, seaLevel = 0.4) {
  const sn = seedNum(seed + '_m');
  const scale = 4.5;
  const dist = heightmap ? coastDistance(heightmap, width, height, seaLevel) : null;
  const maxDist = Math.max(width, height) * 0.16;
  const grid = [];
  for (let y = 0; y < height; y++) {
    const lat = Math.abs(y / height - 0.5) * 2;
    const dryBelt = Math.exp(-Math.pow((lat - 0.3) / 0.15, 2));
    const wetBelt = Math.exp(-Math.pow((lat - 0.62) / 0.17, 2));
    const belt = 1 - dryBelt * 0.5 + wetBelt * 0.22;
    const row = [];
    for (let x = 0; x < width; x++) {
      const base = fbm((x / width) * scale + 100, (y / height) * scale + 100, sn, 5);
      let m = (0.34 + base * 0.66) * belt;
      if (dist) {
        const inland = clamp(dist[y][x] / maxDist, 0, 1);
        // Gentle continentality — the latitude belt below is what should carry
        // the desert story, not every continental interior drying out
        m *= 1 - inland * 0.25;
      }
      row.push(clamp(m, 0, 1));
    }
    grid.push(row);
  }
  return grid;
}

export function generateTemperature(width, height, seed) {
  const grid = [];
  const scale = 3;
  const sn = seedNum(seed + '_t');
  for (let y = 0; y < height; y++) {
    const row = [];
    // Solar angle dominates — hot equator, frozen poles
    const latTemp = 1 - Math.abs(y / height - 0.5) * 2.08;
    for (let x = 0; x < width; x++) {
      const noise = fbm((x / width) * scale + 200, (y / height) * scale + 200, sn, 3);
      row.push(clamp(latTemp * 0.78 + noise * 0.22, 0, 1));
    }
    grid.push(row);
  }
  return grid;
}

// Bilinear interpolation: sample grid (cols x rows) at fractional (fx, fy)
export function bilinearSample(grid, cols, rows, fx, fy) {
  const x = clamp(fx, 0, cols - 1.001);
  const y = clamp(fy, 0, rows - 1.001);
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const tx = x - x0, ty = y - y0;
  const v00 = grid[y0]?.[x0] ?? 0;
  const v10 = grid[y0]?.[x0 + 1] ?? 0;
  const v01 = grid[y0 + 1]?.[x0] ?? 0;
  const v11 = grid[y0 + 1]?.[x0 + 1] ?? 0;
  return lerp(lerp(v00, v10, tx), lerp(v01, v11, tx), ty);
}

// The same through a curve (Catmull-Rom): slopes run on smoothly from cell to cell, without creases
export function curvedSample(grid, cols, rows, fx, fy) {
  const x = clamp(fx, 0, cols - 1.001), y = clamp(fy, 0, rows - 1.001), x1 = Math.floor(x), y1 = Math.floor(y), t = x - x1, u = y - y1;
  const x0 = x1 ? x1 - 1 : 0, x2 = Math.min(cols - 1, x1 + 1), x3 = Math.min(cols - 1, x1 + 2);
  const a = t * (-0.5 + t * (1 - 0.5 * t)), b = 1 + t * t * (1.5 * t - 2.5), c = t * (0.5 + t * (2 - 1.5 * t)), d = t * t * (0.5 * t - 0.5);
  const p = grid[y1 ? y1 - 1 : 0], q = grid[y1], r = grid[Math.min(rows - 1, y1 + 1)], s = grid[Math.min(rows - 1, y1 + 2)];
  return (p[x0] * a + p[x1] * b + p[x2] * c + p[x3] * d) * (u * (-0.5 + u * (1 - 0.5 * u))) + (q[x0] * a + q[x1] * b + q[x2] * c + q[x3] * d) * (1 + u * u * (1.5 * u - 2.5))
    + (r[x0] * a + r[x1] * b + r[x2] * c + r[x3] * d) * (u * (0.5 + u * (2 - 1.5 * u))) + (s[x0] * a + s[x1] * b + s[x2] * c + s[x3] * d) * (u * u * (0.5 * u - 0.5));
}

// Hillshade from heightmap: brightness multiplier
export function computeShade(heightmap, x, y, lightDir) {
  const h = heightmap[y]?.[x] ?? 0;
  const hL = heightmap[y]?.[x - 1] ?? h;
  const hR = heightmap[y]?.[x + 1] ?? h;
  const hU = heightmap[y - 1]?.[x] ?? h;
  const hD = heightmap[y + 1]?.[x] ?? h;
  const dzdx = (hR - hL) * 4;
  const dzdy = (hD - hU) * 4;
  const len = Math.sqrt(dzdx * dzdx + dzdy * dzdy + 1);
  const nx = -dzdx / len, ny = -dzdy / len, nz = 1 / len;
  const dot = nx * lightDir[0] + ny * lightDir[1] + nz * lightDir[2];
  // Softer key light than a hard shade — relief reads without inky shadows
  return clamp(0.74 + dot * 0.58, 0.52, 1.32);
}

// Binary min-heap for priority-flood depression filling
class MinHeap {
  constructor() { this.data = []; }
  push(item) {
    const d = this.data;
    d.push(item);
    let i = d.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (d[p].h <= d[i].h) break;
      const t = d[p]; d[p] = d[i]; d[i] = t;
      i = p;
    }
  }
  pop() {
    const d = this.data;
    const top = d[0];
    const last = d.pop();
    if (d.length > 0) {
      d[0] = last;
      let i = 0;
      const n = d.length;
      while (true) {
        let s = i;
        const l = 2 * i + 1, r = 2 * i + 2;
        if (l < n && d[l].h < d[s].h) s = l;
        if (r < n && d[r].h < d[s].h) s = r;
        if (s === i) break;
        const t = d[s]; d[s] = d[i]; d[i] = t;
        i = s;
      }
    }
    return top;
  }
  get size() { return this.data.length; }
}

// Priority-flood depression filling: ensures every land cell has a downhill
// path to the sea. Prevents rivers from getting stuck in local minima.
function fillDepressions(heightmap, cols, rows, seaLevel) {
  const total = cols * rows;
  const filled = new Float32Array(total);
  const closed = new Uint8Array(total);
  const heap = new MinHeap();
  const DX = [-1, 0, 1, -1, 1, -1, 0, 1];
  const DY = [-1, -1, -1, 0, 0, 1, 1, 1];

  // Seed from all border cells (water exits the map at boundaries)
  for (let x = 0; x < cols; x++) {
    for (const y of [0, rows - 1]) {
      const idx = y * cols + x;
      closed[idx] = 1;
      filled[idx] = heightmap[y][x];
      heap.push({ idx, h: heightmap[y][x] });
    }
  }
  for (let y = 1; y < rows - 1; y++) {
    for (const x of [0, cols - 1]) {
      const idx = y * cols + x;
      closed[idx] = 1;
      filled[idx] = heightmap[y][x];
      heap.push({ idx, h: heightmap[y][x] });
    }
  }

  while (heap.size > 0) {
    const { idx, h } = heap.pop();
    const cx = idx % cols;
    const cy = (idx - cx) / cols;
    for (let d = 0; d < 8; d++) {
      const nx = cx + DX[d];
      const ny = cy + DY[d];
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      const nIdx = ny * cols + nx;
      if (closed[nIdx]) continue;
      closed[nIdx] = 1;
      const nh = heightmap[ny][nx];
      // A hair above the spill height, so filled flats still drain to an outlet
      filled[nIdx] = Math.max(nh, h + 1e-5);
      heap.push({ idx: nIdx, h: filled[nIdx] });
    }
  }

  // Convert to 2D array
  const result = [];
  for (let y = 0; y < rows; y++) {
    const r = new Float32Array(cols);
    for (let x = 0; x < cols; x++) {
      r[x] = filled[y * cols + x];
    }
    result.push(r);
  }
  return result;
}

// Flow-accumulation river generation with sub-cell gradient tracing
// Produces naturally curving, meandering river paths (not grid-aligned)
// Returns { segments (legacy), paths: [{ points: [{x, y, flux}] }] }
// Sculpted terrain is full of one- and two-cell dips. Painted as water they read
// as specks dashed across the land, so small shallow pockets are raised to the
// surrounding land height while genuine lakes and the open sea are left alone.
export function fillSmallLakes(heightmap, cols, rows, seaLevel, minArea = 8) {
  if (!heightmap || cols < 3 || rows < 3) return heightmap;
  const n = cols * rows;
  const stack = new Int32Array(n);
  let sp = 0;

  const sea = new Uint8Array(n);
  const seed = (x, y) => {
    const i = y * cols + x;
    if (sea[i] || heightmap[y][x] >= seaLevel) return;
    sea[i] = 1;
    stack[sp++] = i;
  };
  for (let x = 0; x < cols; x++) { seed(x, 0); seed(x, rows - 1); }
  for (let y = 0; y < rows; y++) { seed(0, y); seed(cols - 1, y); }
  while (sp > 0) {
    const i = stack[--sp];
    const x = i % cols, y = (i - x) / cols;
    if (x > 0) seed(x - 1, y);
    if (x < cols - 1) seed(x + 1, y);
    if (y > 0) seed(x, y - 1);
    if (y < rows - 1) seed(x, y + 1);
  }

  const seen = new Uint8Array(n);
  let filled = null;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const start = y * cols + x;
      if (sea[start] || seen[start] || heightmap[y][x] >= seaLevel) continue;

      // Walk this inland pocket
      seen[start] = 1;
      stack[0] = start;
      sp = 1;
      const pocket = [start];
      let deepest = heightmap[y][x];
      while (sp > 0) {
        const cur = stack[--sp];
        const cx = cur % cols, cy = (cur - cx) / cols;
        if (heightmap[cy][cx] < deepest) deepest = heightmap[cy][cx];
        if (cx > 0) { const q = cur - 1; const qx = q % cols, qy = (q - qx) / cols; if (!seen[q] && !sea[q] && heightmap[qy][qx] < seaLevel) { seen[q] = 1; stack[sp++] = q; pocket.push(q); } }
        if (cx < cols - 1) { const q = cur + 1; const qx = q % cols, qy = (q - qx) / cols; if (!seen[q] && !sea[q] && heightmap[qy][qx] < seaLevel) { seen[q] = 1; stack[sp++] = q; pocket.push(q); } }
        if (cy > 0) { const q = cur - cols; if (!seen[q] && !sea[q] && heightmap[cy - 1][cx] < seaLevel) { seen[q] = 1; stack[sp++] = q; pocket.push(q); } }
        if (cy < rows - 1) { const q = cur + cols; if (!seen[q] && !sea[q] && heightmap[cy + 1][cx] < seaLevel) { seen[q] = 1; stack[sp++] = q; pocket.push(q); } }
      }

      const depth = seaLevel - deepest;
      if (pocket.length <= 2 || (pocket.length < minArea && depth < 0.05)) {
        if (!filled) filled = heightmap.map((r) => r.slice());
        for (const p of pocket) {
          const px = p % cols, py = (p - px) / cols;
          // Blend into the surrounding land rather than leaving a flat patch
          let h = seaLevel + 0.08;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = px + dx, ny = py + dy;
              if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
              const nh = heightmap[ny][nx];
              if (nh >= seaLevel && nh > h) h = nh;
            }
          }
          filled[py][px] = h;
        }
      }
    }
  }
  return filled || heightmap;
}

// opts.thresholdScale lowers the catchment needed to count as a channel (finer
// streams); opts.stopScale ends a trace where it reaches a channel that big, so
// only the small tributaries are returned.
export function generateRivers(heightmap, cols, rows, seaLevel, seed, opts = {}) {
  const { thresholdScale = 1, stopScale = null } = opts;
  const rng = seededRandom(seed + '_rivers');
  const total = cols * rows;
  const maxDim = Math.max(cols, rows);

  // 0. Fill depressions so rivers always have a downhill path to the sea
  const filled = fillDepressions(heightmap, cols, rows, seaLevel);

  // 1. Sort land cells by height descending (using filled terrain for flow)
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const h = heightmap[y][x];
      if (h > seaLevel) cells.push({ x, y, h, fh: filled[y][x] });
    }
  }
  cells.sort((a, b) => b.fh - a.fh);

  // 2. Flow direction (steepest descent neighbor on filled terrain) & flux
  const flowDir = new Int32Array(total).fill(-1);
  const flux = new Float32Array(total);

  for (const c of cells) {
    const idx = c.y * cols + c.x;
    flux[idx] = 0.5 + c.h * 0.8 + rng() * 0.3;
  }

  const DX = [-1, 0, 1, -1, 1, -1, 0, 1];
  const DY = [-1, -1, -1, 0, 0, 1, 1, 1];

  // Steepest descent weighted by step length, so diagonals don't win by default
  for (const c of cells) {
    const idx = c.y * cols + c.x;
    let bestIdx = -1, bestSlope = 0;
    for (let d = 0; d < 8; d++) {
      const nx = c.x + DX[d], ny = c.y + DY[d];
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      const drop = c.fh - filled[ny][nx];
      if (drop <= 0) continue;
      const slope = drop / (DX[d] && DY[d] ? 1.414 : 1);
      if (slope > bestSlope) { bestSlope = slope; bestIdx = ny * cols + nx; }
    }
    if (bestIdx >= 0) {
      flowDir[idx] = bestIdx;
      flux[bestIdx] += flux[idx];
    }
  }

  // 3. The river network is the drainage tree itself: every land cell whose
  // catchment is big enough is channel. Because flow converges, neighbouring
  // traces can't run side by side as parallel streaks — they join.
  const BASE_THRESHOLD = 500 * (total / 120000);
  const RIVER_THRESHOLD = BASE_THRESHOLD * thresholdScale;
  const STOP_FLUX = stopScale ? BASE_THRESHOLD * stopScale : Infinity;
  const isLand = (i) => heightmap[(i / cols) | 0][i % cols] >= seaLevel;
  const isRiver = new Uint8Array(total);
  const hasUpstream = new Uint8Array(total);
  for (const c of cells) {
    const idx = c.y * cols + c.x;
    if (flux[idx] >= RIVER_THRESHOLD) isRiver[idx] = 1;
  }
  for (const c of cells) {
    const idx = c.y * cols + c.x;
    if (isRiver[idx] && flowDir[idx] >= 0) hasUpstream[flowDir[idx]] = 1;
  }

  // Moving-average smoothing turns the cell staircase into a flowing curve;
  // the ends stay put so mouths touch the coast and tributaries touch trunks.
  const smoothPath = (pts, radius = 3) => {
    if (pts.length <= radius * 2) return pts;
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      let sx = 0, sy = 0, sf = 0, n = 0;
      for (let j = -radius; j <= radius; j++) {
        const k = clamp(i + j, 0, pts.length - 1);
        sx += pts[k].x; sy += pts[k].y; sf += pts[k].flux; n++;
      }
      out.push({ x: sx / n, y: sy / n, flux: sf / n });
    }
    out[0] = pts[0];
    out[out.length - 1] = pts[pts.length - 1];
    return out;
  };

  // Smoothing and meanders scale with the grid, so large maps don't trace
  // long ruler-straight runs across gentle slopes.
  const smoothR = Math.max(3, Math.round(maxDim / 150));
  const meander = (pts, k) => {
    if (pts.length < 5) return pts;
    const amp = Math.max(0.8, maxDim / 400);
    const out = pts.map((p) => ({ ...p }));
    let s = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i + 1];
      s += Math.hypot(pts[i].x - a.x, pts[i].y - a.y);
      let dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const ends = Math.min(1, i / 6, (pts.length - 1 - i) / 6); // mouths and junctions stay put
      const off = (valueNoise(s * 0.12, k * 7.3, 4242) - 0.5) * 2 * amp * ends;
      out[i].x += -dy * off; out[i].y += dx * off;
    }
    return smoothPath(out, 2);
  };

  // 4. Walk from each headwater (highest first, so trunks get the longest run)
  // down to the sea or to the channel it joins.
  const emitted = new Uint8Array(total);
  const paths = [];
  const point = (i) => ({
    x: (i % cols) + 0.5 + (rng() - 0.5) * 0.5,
    y: ((i / cols) | 0) + 0.5 + (rng() - 0.5) * 0.5,
    flux: flux[i],
  });
  for (const c of cells) {
    const start = c.y * cols + c.x;
    if (!isRiver[start] || hasUpstream[start]) continue;
    const pts = [];
    let i = start;
    for (let guard = 0; i >= 0 && guard < total; guard++) {
      if (emitted[i] || !isLand(i) || flux[i] >= STOP_FLUX) { pts.push(point(i)); break; } // junction or mouth
      emitted[i] = 1;
      pts.push(point(i));
      i = flowDir[i];
    }
    if (pts.length >= 3) {
      const smooth = smoothPath(pts, smoothR);
      paths.push({ points: opts.meander === false ? smooth : meander(smooth, paths.length) });
    }
  }

  // Legacy flat segment list
  const segments = [];
  for (const p of paths) {
    for (let i = 0; i < p.points.length - 1; i++) {
      const a = p.points[i], b = p.points[i + 1];
      segments.push({
        x1: a.x, y1: a.y, x2: b.x, y2: b.y,
        width: clamp(Math.log(a.flux) * 0.6, 0.8, 4),
      });
    }
  }

  return { segments, paths };
}

export { rgbLerp, clamp };