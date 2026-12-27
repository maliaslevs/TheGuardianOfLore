// Paintable biomes: the built-in land biomes plus a universe's custom ones.
// Each biome is painted in its own colour, so the colour under the brush tells
// the map which biome is there (for snow, surface texture and the globe).
import { BIOMES } from '@/lib/noise';

const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
export const hexToRgb = (h) => {
  const s = String(h || '').trim();
  const m = s.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  const n = parseInt(s.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// roughness 0–1: how much surface grain the painted area gets
const BUILTIN_ROUGHNESS = {
  beach: 0.12, lowland: 0.1, grassland: 0.12, plains: 0.1, savanna: 0.16, desert: 0.18,
  forest: 0.35, denseForest: 0.45, taiga: 0.35, tundra: 0.15, wetland: 0.2,
  mountain: 0.3, highMountain: 0.35, snow: 0.06, peak: 0.06,
};
// The group each biome is listed under in the paint menu.
const GROUP_OF = {
  beach: 'Coast', lowland: 'Grass & farmland', grassland: 'Grass & farmland', plains: 'Grass & farmland', savanna: 'Grass & farmland',
  desert: 'Dry lands', forest: 'Forests', denseForest: 'Forests', taiga: 'Forests', tundra: 'Cold & ice', wetland: 'Wetlands',
  mountain: 'Mountains', highMountain: 'Mountains', snow: 'Cold & ice', peak: 'Mountains',
};
// Renamed in the paint menu now that wetlands are split.
const RENAMED = { wetland: 'Marsh' };

// More paintable biomes (painted only, never generated). Every colour is kept
// at least 40 steps from every other biome so the map can tell them apart.
const EXTRA_BIOMES = [
  { id: 'jungle', name: 'Jungle', color: '#187c42', roughness: 0.5, group: 'Forests' },
  { id: 'bamboo', name: 'Bamboo forest', color: '#88c434', roughness: 0.4, group: 'Forests' },
  { id: 'autumn', name: 'Autumn forest', color: '#cc7c20', roughness: 0.38, group: 'Forests' },
  { id: 'swamp', name: 'Swamp', color: '#58481e', roughness: 0.32, group: 'Wetlands' },
  { id: 'mangrove', name: 'Mangrove', color: '#2c6e70', roughness: 0.34, group: 'Wetlands' },
  { id: 'prairie', name: 'Prairie', color: '#d6d660', roughness: 0.14, group: 'Grass & farmland' },
  { id: 'farmland', name: 'Farmland', color: '#eec440', roughness: 0.1, group: 'Grass & farmland' },
  { id: 'steppe', name: 'Steppe', color: '#d09884', roughness: 0.14, group: 'Grass & farmland' },
  { id: 'scrubland', name: 'Scrubland', color: '#9c8c34', roughness: 0.22, group: 'Dry lands' },
  { id: 'badlands', name: 'Badlands', color: '#b8603a', roughness: 0.4, group: 'Dry lands' },
  { id: 'saltFlat', name: 'Salt flat', color: '#fff0be', roughness: 0.04, group: 'Dry lands' },
  { id: 'heath', name: 'Heath / moorland', color: '#9c6084', roughness: 0.2, group: 'Cold & ice' },
  { id: 'glacier', name: 'Glacier / ice sheet', color: '#aad6f0', roughness: 0.08, group: 'Cold & ice' },
  { id: 'alpine', name: 'Alpine meadow', color: '#7cc696', roughness: 0.16, group: 'Mountains' },
  { id: 'volcanic', name: 'Volcanic rock', color: '#241e26', roughness: 0.42, group: 'Volcanic' },
  { id: 'lava', name: 'Lava field', color: '#ec5c24', roughness: 0.3, group: 'Volcanic', allow_snow: false },
  { id: 'ashWaste', name: 'Ash waste', color: '#70809c', roughness: 0.18, group: 'Volcanic' },
  { id: 'fungal', name: 'Fungal forest', color: '#c460c4', roughness: 0.42, group: 'Fantastical' },
  { id: 'blossom', name: 'Blossom grove', color: '#f4acd0', roughness: 0.3, group: 'Fantastical' },
  { id: 'blight', name: 'Blighted land', color: '#60346c', roughness: 0.3, group: 'Fantastical' },
  // Painted by the Dunes brush: sand with darker wind-blown ridges (drawn as a pattern).
  { id: 'dunes', name: 'Sand dunes', color: '#fcb870', roughness: 0.08, group: 'Dry lands', allow_snow: false,
    pattern: 'waves', secondary_color: '#c98a48', pattern_size: 6 },
];

export const BIOME_GROUPS = ['Grass & farmland', 'Forests', 'Wetlands', 'Dry lands', 'Coast', 'Cold & ice', 'Mountains', 'Volcanic', 'Fantastical'];

export const BUILTIN_BIOMES = [
  ...Object.keys(BUILTIN_ROUGHNESS).map((id) => ({
    id, name: RENAMED[id] || BIOMES[id].name, color: hex(BIOMES[id].color), allow_snow: true, roughness: BUILTIN_ROUGHNESS[id], group: GROUP_OF[id], builtin: true,
  })),
  ...EXTRA_BIOMES.map((b) => ({ allow_snow: true, ...b, builtin: true })),
];

// Colours closer than this are treated as the same biome (saved paint is
// compressed, so stored colours drift by a few steps).
export const BIOME_COLOR_TOLERANCE = 34;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// What grows on a biome by itself: { mix: [[kind, trunk colour, leaf colour]…], thick 0–1, size, vary }, an empty mix
// for bare ground, or null for what the app puts there (nothing, on a biome of the user's own).
export function readPlants(saved) {
  if (!saved) return null; let p = saved; if (typeof saved === 'string') { try { p = JSON.parse(saved); } catch { return null; } } if (!Array.isArray(p?.mix)) return null;
  const num = (v, a, b, or) => (Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : or), hexed = (c) => /^#[0-9a-f]{6}$/i.test(c);
  return { mix: p.mix.filter((l) => Array.isArray(l) && typeof l[0] === 'string' && hexed(l[1]) && hexed(l[2])).map((l) => l.slice(0, 3)).slice(0, 60), thick: num(p.thick, 0, 1, 0.6), size: num(p.size, 0.2, 5, 1), vary: num(p.vary, 0, 1, 0.5) };
}

// (records with a builtin_id aren't biomes of their own: they say what grows on one of the built-in ones)
export const allBiomes = (custom = []) => [
  ...BUILTIN_BIOMES.map((b) => { const own = custom.filter((c) => c.builtin_id === b.id).pop(), plants = own && readPlants(own.plants); return plants ? { ...b, plants } : b; }),
  ...custom.filter((b) => !b.builtin_id).map((b) => ({ id: b.id, name: b.name, color: b.color, allow_snow: b.allow_snow !== false, roughness: b.roughness ?? 0.15, group: 'Your biomes', custom: true,
    pattern: b.pattern || 'none', secondary_color: b.secondary_color || '', pattern_size: b.pattern_size || 8, plants: readPlants(b.plants) })),
];

// A biome whose colour is too close to `color` (to keep every biome distinguishable).
export function clashingBiome(color, biomes, ignoreId) {
  const c = hexToRgb(color);
  return biomes.find((b) => b.id !== ignoreId && dist(hexToRgb(b.color), c) < BIOME_COLOR_TOLERANCE) || null;
}

// (r, g, b) -> biome, or a plain "painted colour" for colours that aren't a biome.
export function makeBiomeLookup(biomes) {
  const list = biomes.map((b) => ({ ...b, rgb: hexToRgb(b.color), ...(b.secondary_color && b.pattern && b.pattern !== 'none' ? { secondary_rgb: hexToRgb(b.secondary_color) } : {}) }));
  const plain = { id: null, name: 'Custom colour', allow_snow: true, roughness: 0.12 };
  const cache = new Map();
  const lookup = (r, g, b) => {
    const key = (r << 16) | (g << 8) | b;
    let hit = cache.get(key);
    if (hit) return hit;
    let best = null, bestD = BIOME_COLOR_TOLERANCE;
    for (const bio of list) {
      const d = dist(bio.rgb, [r, g, b]);
      if (d < bestD) { bestD = d; best = bio; }
    }
    hit = best || plain;
    cache.set(key, hit);
    return hit;
  };
  lookup.plants = new Map(list.filter((b) => b.plants).map((b) => [b.id, b.plants])); // biome → what grows there by itself
  lookup.plantsKey = JSON.stringify([...lookup.plants]);
  lookup.signature = list.map((b) => `${b.id}:${b.color}:${b.allow_snow}:${b.roughness}:${b.pattern || ''}:${b.secondary_color || ''}:${b.pattern_size || ''}`).join('|');
  return lookup;
}
