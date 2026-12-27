import { continentPlates, generateHeightmap, seededRandom, fbm, ridgeNoise, clamp } from '@/lib/noise';

const hashSeed = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h) || 1;
};

// Full plate layout: the continental plates the land grew from plus a handful of
// oceanic plates, each with its own drift direction and speed.
export function buildPlates(seed) {
  const rng = seededRandom(seed + '_tectonics');
  const plates = continentPlates(seed).map((p) => ({ x: p.x, y: p.y, continental: true }));
  const oceanic = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < oceanic; i++) plates.push({ x: rng(), y: rng(), continental: false });
  for (const p of plates) {
    const a = rng() * Math.PI * 2;
    const s = 0.35 + rng() * 0.65;
    p.vx = Math.cos(a) * s;
    p.vy = Math.sin(a) * s;
  }
  return plates;
}

/**
 * Raise mountain ranges where plates collide. Each cell is assigned to its
 * nearest plate; near a boundary, the plates' drift toward each other sets how
 * much the crust buckles. Ranges get gaps and passes along their length, and
 * ocean-side collisions throw up weaker island arcs.
 *
 * Mutates and returns the heightmap. opts.height scales the uplift,
 * opts.density sets how tightly packed the peaks are (0..1).
 */
export function applyTectonicRanges(heightmap, cols, rows, seed, seaLevel = 0.4, opts = {}) {
  const { height = 1, density = 0.5 } = opts;
  const plates = buildPlates(seed);
  const sn = hashSeed(seed + '_ranges');
  const ar = cols / rows;
  const width = 0.05; // boundary half-width in map-height units
  const freq = 6 + density * 20;

  for (let y = 0; y < rows; y++) {
    const ny = y / rows;
    for (let x = 0; x < cols; x++) {
      const nx = x / cols;
      // Warp so boundaries bend like real plate margins
      const px = nx + (fbm(nx * 2.6 + 3, ny * 2.6 + 3, sn + 7, 3) - 0.5) * 0.22;
      const py = ny + (fbm(nx * 2.6 + 41, ny * 2.6 + 41, sn + 13, 3) - 0.5) * 0.22;

      let d1 = Infinity, d2 = Infinity, i1 = 0, i2 = 0;
      for (let i = 0; i < plates.length; i++) {
        const d = Math.hypot((px - plates[i].x) * ar, py - plates[i].y);
        if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = i; } else if (d < d2) { d2 = d; i2 = i; }
      }
      const gap = d2 - d1;
      if (gap > width * 2.5) continue;

      const a = plates[i1], b = plates[i2];
      let bx = (b.x - a.x) * ar, by = b.y - a.y;
      const bl = Math.hypot(bx, by) || 1;
      bx /= bl; by /= bl;
      // Positive when the plates close on each other — that's where ranges rise
      const converge = clamp((a.vx - b.vx) * bx + (a.vy - b.vy) * by, -1, 1);
      if (converge <= 0.05) continue;

      const profile = Math.exp(-((gap / width) ** 2));
      const passes = 0.45 + fbm(px * 5, py * 5, sn + 29, 3) * 0.9;
      const crest = 0.45 + ridgeNoise(px * freq * ar, py * freq, sn + 51, 4) * 0.75;
      const h0 = heightmap[y][x];
      const onLand = h0 >= seaLevel ? 1 : 0.6;
      heightmap[y][x] = clamp(h0 + converge * profile * passes * crest * 0.9 * height * onLand * (1 - h0), 0, 1);
    }
  }
  return heightmap;
}

// Procedural terrain with its tectonic ranges already raised.
export function generateTerrain(cols, rows, seed) {
  return applyTectonicRanges(generateHeightmap(cols, rows, seed), cols, rows, seed, 0.4);
}