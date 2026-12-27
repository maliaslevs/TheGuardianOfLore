import { bodyColor } from '@/lib/planetTextures';

// Multi-colour planet surfaces ("Surface designer").
//
// A World may carry `planet_style`:
//   { enabled, pattern, colors: [hex…], scale, warp, contrast, land, bands,
//     ice, shimmer, clouds, cloud_color, glow, glow_color, shading, seed }
// When enabled it replaces the single-colour texture of habitable planets,
// moons, gas giants, dead planets and asteroids. Noise is sampled on the
// sphere itself (3D), so textures never show a seam or pinched poles.

export const STYLE_TYPES = ['habitable_planet', 'moon', 'gas_giant', 'dead_planet', 'asteroid'];

export const PATTERNS = [
  { value: 'marbled', label: 'Marbled', desc: 'Soft swirls of every colour' },
  { value: 'opal', label: 'Opal', desc: 'Iridescent ribbons that cycle through the palette' },
  { value: 'continents', label: 'Seas & lands', desc: 'First half of the palette is water, second half land' },
  { value: 'bands', label: 'Bands', desc: 'Gas-giant stripes with turbulence' },
  { value: 'swirl', label: 'Storms', desc: 'Deep, folded storm swirls' },
  { value: 'cratered', label: 'Cratered', desc: 'Rocky ground pocked with craters' },
  { value: 'cells', label: 'Patchwork', desc: 'Cracked plates, each a palette colour' },
];

export const STYLE_DEFAULTS = {
  enabled: true, pattern: 'marbled', colors: ['#1b3b6f', '#2fc4c0', '#f2e6c9'],
  scale: 1, warp: 0.5, contrast: 1, land: 0.45, bands: 9,
  ice: 0, shimmer: 0, clouds: 0, cloud_color: '#ffffff',
  glow: 0.35, glow_color: '#9fdcff', shading: 0.55, seed: 1,
};

export const STYLE_PRESETS = [
  { key: 'opal', name: 'Opal Dream', style: { pattern: 'opal', colors: ['#ffd6e8', '#9ef0ff', '#ffe29e', '#c9a7ff', '#fff6d0', '#ff9ecb', '#7fffd4'], scale: 0.7, warp: 0.55, contrast: 1, shimmer: 0.6, glow: 0.6, glow_color: '#ffd9f2', shading: 0.25 } },
  { key: 'teal', name: 'Teal Tides', style: { pattern: 'continents', colors: ['#06303d', '#0f6a78', '#2fbfbf', '#86e3cf', '#5b9a55', '#3f6b3a', '#6b3b55'], scale: 1.4, warp: 0.7, land: 0.42, clouds: 0.35, glow: 0.5, glow_color: '#7fe8ff', shading: 0.65 } },
  { key: 'earth', name: 'Blue Marble', style: { pattern: 'continents', colors: ['#0a2a5e', '#1d5fa8', '#3fa3d6', '#d9c58b', '#4d8a3a', '#2f5e2a', '#8a7a5a'], scale: 1.1, warp: 0.5, land: 0.4, ice: 0.35, clouds: 0.45, glow: 0.45, glow_color: '#8fc8ff', shading: 0.6 } },
  { key: 'molten', name: 'Molten', style: { pattern: 'swirl', colors: ['#140300', '#4a0d00', '#b52a00', '#ff7a00', '#ffd24a'], scale: 1.3, warp: 0.9, contrast: 1.4, glow: 0.7, glow_color: '#ff6a00', shading: 0.5 } },
  { key: 'frost', name: 'Frost', style: { pattern: 'marbled', colors: ['#5f8fc0', '#a8d4f0', '#e8f4ff', '#ffffff'], scale: 1.6, warp: 0.6, shimmer: 0.35, glow: 0.4, glow_color: '#dff3ff', shading: 0.5 } },
  { key: 'amethyst', name: 'Amethyst Bands', style: { pattern: 'bands', colors: ['#2a1050', '#6b3fa0', '#c79bf2', '#f0d8ff', '#8a4fc8'], bands: 11, warp: 0.5, glow: 0.4, glow_color: '#d7b6ff', shading: 0.55 } },
  { key: 'sunset', name: 'Sunset Giant', style: { pattern: 'bands', colors: ['#ffe8c0', '#ffcf8a', '#ff8a5c', '#d0507a', '#6a3a8a'], bands: 8, warp: 0.65, glow: 0.45, glow_color: '#ffb38a', shading: 0.5 } },
  { key: 'moss', name: 'Moss Moon', style: { pattern: 'cratered', colors: ['#2e3a26', '#6b7a50', '#a0a878', '#d8d8b0'], scale: 1.2, warp: 0.3, glow: 0, shading: 0.7 } },
  { key: 'rose', name: 'Rose Quartz', style: { pattern: 'cells', colors: ['#ffd1dc', '#f4a6c0', '#e07aa0', '#fbe4ec', '#c45c8a'], scale: 1.4, warp: 0.4, shimmer: 0.4, glow: 0.45, glow_color: '#ffc0d8', shading: 0.4 } },
  { key: 'nebula', name: 'Nebula Pearl', style: { pattern: 'swirl', colors: ['#120a2e', '#3b1f7a', '#b04ac9', '#ff8fd1', '#7ad7ff', '#ffffff'], scale: 1, warp: 0.85, contrast: 1.2, shimmer: 0.5, glow: 0.55, glow_color: '#c79bff', shading: 0.45 } },
];

const PATTERN_FOR_TYPE = { habitable_planet: 'continents', moon: 'cratered', gas_giant: 'bands', dead_planet: 'cratered', asteroid: 'cratered' };

// ---------- colour helpers ----------
export function hexToRgb(hex) {
  const h = (hex || '#888888').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0');
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}
const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0; const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}
function hslToHex(h, s, l) {
  h = ((h % 1) + 1) % 1;
  const f = (n) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return toHex(f(0), f(8), f(4));
}

/** A starting style for a body that only has its old single colour. */
export function styleFromColor(planetType, color) {
  const [h, s, l] = rgbToHsl(hexToRgb(color || '#7C3AED'));
  const sat = Math.max(0.35, s);
  const colors = planetType === 'habitable_planet'
    ? [hslToHex(h, sat, Math.max(0.12, l * 0.6)), hslToHex(h, sat, Math.min(0.55, l + 0.1)), hslToHex(h + 0.05, sat * 0.8, 0.7), hslToHex(0.12, 0.45, 0.65), hslToHex(0.3, 0.45, 0.38), hslToHex(0.08, 0.3, 0.3)]
    : [hslToHex(h, sat, Math.max(0.1, l * 0.5)), hslToHex(h, sat, l), hslToHex(h + 0.08, sat, Math.min(0.85, l + 0.2)), hslToHex(h - 0.08, sat * 0.7, Math.min(0.92, l + 0.35))];
  return {
    ...STYLE_DEFAULTS,
    pattern: PATTERN_FOR_TYPE[planetType] || 'marbled',
    colors,
    glow: planetType === 'moon' || planetType === 'asteroid' || planetType === 'dead_planet' ? 0 : 0.35,
    glow_color: hslToHex(h, 0.8, 0.75),
    clouds: planetType === 'habitable_planet' ? 0.3 : 0,
    seed: Math.floor(Math.random() * 9999) + 1,
  };
}

export function normalizeStyle(style) {
  if (!style || typeof style !== 'object') return null;
  const s = { ...STYLE_DEFAULTS, ...style };
  s.colors = (Array.isArray(s.colors) ? s.colors : []).filter((c) => /^#[0-9a-f]{3,6}$/i.test(c));
  if (s.colors.length === 0) s.colors = [...STYLE_DEFAULTS.colors];
  if (s.colors.length === 1) s.colors = [s.colors[0], s.colors[0]];
  return s;
}

/** The style to draw for a world, or null for the old single-colour look. */
export function activeStyle(world) {
  if (!world || !STYLE_TYPES.includes(world.planet_type || 'habitable_planet')) return null;
  let st = world.planet_style;
  if (typeof st === 'string') { try { st = JSON.parse(st); } catch { st = null; } }
  return st && st.enabled ? normalizeStyle(st) : null;
}

/** CSS background for small round swatches (lists, cards). */
export function planetSwatchCss(world, fallback = '#7C3AED') {
  const st = activeStyle(world);
  if (!st) return bodyColor(world, fallback);
  const c = st.colors;
  const stops = c.map((col, i) => `${col} ${Math.round((i / Math.max(1, c.length - 1)) * 100)}%`).join(', ');
  return `radial-gradient(circle at 32% 30%, rgba(255,255,255,0.35), transparent 45%), conic-gradient(from 200deg, ${stops}, ${c[0]})`;
}

// ---------- noise (3D, integer-hashed) ----------
function hash3(x, y, z, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function noise3(x, y, z, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const a = hash3(xi, yi, zi, seed), b = hash3(xi + 1, yi, zi, seed);
  const c = hash3(xi, yi + 1, zi, seed), d = hash3(xi + 1, yi + 1, zi, seed);
  const e = hash3(xi, yi, zi + 1, seed), f = hash3(xi + 1, yi, zi + 1, seed);
  const g = hash3(xi, yi + 1, zi + 1, seed), h = hash3(xi + 1, yi + 1, zi + 1, seed);
  const x1 = a + (b - a) * u, x2 = c + (d - c) * u, x3 = e + (f - e) * u, x4 = g + (h - g) * u;
  const y1 = x1 + (x2 - x1) * v, y2 = x3 + (x4 - x3) * v;
  return y1 + (y2 - y1) * w;
}
function fbm3(x, y, z, seed, oct) {
  let v = 0, amp = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    v += amp * noise3(x * f, y * f, z * f, seed + i * 31);
    norm += amp; amp *= 0.5; f *= 2.03;
  }
  return v / norm;
}
// Worley F1/F2 + id of nearest cell
function cells3(x, y, z, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let f1 = 9, f2 = 9, id = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const cx = xi + i, cy = yi + j, cz = zi + k;
    const px = cx + hash3(cx, cy, cz, seed), py = cy + hash3(cx, cy, cz, seed + 7), pz = cz + hash3(cx, cy, cz, seed + 13);
    const d = (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2;
    if (d < f1) { f2 = f1; f1 = d; id = hash3(cx, cy, cz, seed + 101); } else if (d < f2) f2 = d;
  }
  return [Math.sqrt(f1), Math.sqrt(f2), id];
}

function buildRamp(colors) {
  const rgb = colors.map(hexToRgb);
  const lut = new Uint8ClampedArray(256 * 3);
  const n = rgb.length - 1;
  for (let i = 0; i < 256; i++) {
    const t = (i / 255) * n;
    const k = Math.min(n - 1, Math.floor(t));
    let f = t - k;
    f = f * f * (3 - 2 * f);
    for (let ch = 0; ch < 3; ch++) lut[i * 3 + ch] = rgb[k][ch] + (rgb[k + 1][ch] - rgb[k][ch]) * f;
  }
  return lut;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Draws the surface into a new equirectangular canvas (width = 2 × height). */
export function renderPlanetSurface(style, width = 768) {
  const s = normalizeStyle(style);
  const W = width, H = width >> 1;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const lut = buildRamp(s.colors);
  const seed = (s.seed | 0) * 97 + 11;
  const freq = 1.6 * s.scale;
  const warp = s.warp;
  const contrast = s.contrast;
  const pattern = s.pattern;
  const iceRgb = [245, 250, 255];

  // Crater centres for 'cratered'
  let craters = null;
  if (pattern === 'cratered') {
    craters = [];
    let r = seed >>> 0;
    const rnd = () => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; };
    const count = Math.round(40 + 50 * s.scale);
    for (let i = 0; i < count; i++) {
      const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, rr = Math.sqrt(1 - u * u);
      const size = (0.03 + rnd() ** 3 * 0.22) / Math.sqrt(s.scale);
      craters.push([rr * Math.cos(th), u, rr * Math.sin(th), Math.cos(size), size]);
    }
  }

  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI;
    const cy = Math.sin(lat), cl = Math.cos(lat);
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W) * Math.PI * 2;
      const nx = cl * Math.cos(lon), ny = cy, nz = cl * Math.sin(lon);
      const px = nx * freq, py = ny * freq, pz = nz * freq;
      let t;
      let shade = 1;
      if (pattern === 'bands') {
        const tw = (fbm3(px * 1.5, py * 0.6, pz * 1.5, seed, 4) - 0.5) * warp * 1.6;
        const v = (ny * 0.5 + 0.5 + tw * 0.35) * s.bands;
        const tri = Math.abs(((v % 2) + 2) % 2 - 1);
        t = tri * 0.85 + fbm3(px * 3, py * 8, pz * 3, seed + 5, 3) * 0.3 - 0.075;
      } else if (pattern === 'cells') {
        const wx = (fbm3(px, py, pz, seed + 3, 3) - 0.5) * warp * 2;
        const [f1, f2, id] = cells3(px * 1.6 + wx, py * 1.6 + wx, pz * 1.6 - wx, seed);
        t = id;
        const edge = clamp01((f2 - f1) * 6);
        shade = 0.45 + 0.55 * edge;
        t += (fbm3(px * 4, py * 4, pz * 4, seed + 9, 3) - 0.5) * 0.18;
      } else {
        let qx = px, qy = py, qz = pz;
        if (warp > 0) {
          const w1 = fbm3(px + 1.7, py + 9.2, pz + 3.1, seed + 1, 4) - 0.5;
          const w2 = fbm3(px + 8.3, py + 2.8, pz + 5.5, seed + 2, 4) - 0.5;
          const w3 = fbm3(px + 4.1, py + 6.6, pz + 1.3, seed + 3, 4) - 0.5;
          const amt = warp * (pattern === 'swirl' || pattern === 'opal' ? 3.2 : 1.8);
          qx += w1 * amt; qy += w2 * amt; qz += w3 * amt;
          if (pattern === 'swirl') {
            const v1 = fbm3(qx, qy, qz, seed + 4, 4) - 0.5;
            const v2 = fbm3(qx + 5.2, qy + 1.3, qz + 2.8, seed + 5, 4) - 0.5;
            qx += v1 * amt; qy += v2 * amt; qz -= v1 * amt;
          }
        }
        const h = fbm3(qx, qy, qz, seed, pattern === 'opal' ? 3 : 5);
        if (pattern === 'opal') {
          // big soft colour clouds that drift through the palette, with a pearly sheen
          const v = h * 2.4 * contrast + fbm3(qx * 0.6, qy * 0.6, qz * 0.6, seed + 8, 2) * 0.8;
          t = Math.abs(((v % 2) + 2) % 2 - 1);
          shade = 1.02 + (fbm3(px * 0.8, py * 0.8, pz * 0.8, seed + 14, 2) - 0.5) * 0.25;
        } else if (pattern === 'continents') {
          const sea = 1 - s.land * 0.9 - 0.05;
          const hh = clamp01((h - 0.5) * 2.4 * contrast + 0.5);
          if (hh < sea) {
            t = (hh / sea) * 0.47;
          } else {
            t = 0.53 + ((hh - sea) / (1 - sea)) * 0.47;
            shade = 0.9 + 0.2 * fbm3(px * 6, py * 6, pz * 6, seed + 6, 3);
          }
        } else {
          t = clamp01((h - 0.5) * 2.6 * contrast + 0.5);
        }
      }
      if (craters) {
        for (let c = 0; c < craters.length; c++) {
          const cr = craters[c];
          const dot = nx * cr[0] + ny * cr[1] + nz * cr[2];
          if (dot > cr[3] - 0.02) {
            const ang = Math.acos(Math.min(1, dot)) / cr[4];
            if (ang < 1) shade *= 0.72 + 0.28 * ang * ang;
            else if (ang < 1.25) shade *= 1 + (1.25 - ang) * 1.2;
          }
        }
      }
      if (pattern === 'bands' && contrast !== 1) {
        t = clamp01((t - 0.5) * contrast + 0.5);
      }
      const li = Math.round(clamp01(t) * 255) * 3;
      let r = lut[li] * shade, g = lut[li + 1] * shade, b = lut[li + 2] * shade;
      if (s.ice > 0) {
        const edge = 1 - s.ice * 0.55;
        const k = clamp01((Math.abs(ny) - edge + (fbm3(px * 3, py * 3, pz * 3, seed + 12, 3) - 0.5) * 0.12) * 18);
        r += (iceRgb[0] - r) * k; g += (iceRgb[1] - g) * k; b += (iceRgb[2] - b) * k;
      }
      if (s.shimmer > 0) {
        const grain = hash3(x, y, 7, seed);
        if (grain > 1 - s.shimmer * 0.06) {
          const k = 0.55 + 0.45 * hash3(x, y, 9, seed);
          r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k;
        } else {
          const lift = 1 + (grain - 0.5) * s.shimmer * 0.35;
          r *= lift; g *= lift; b *= lift;
        }
      }
      const i = (y * W + x) * 4;
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Transparent cloud layer (white = cloud_color, alpha = cover). */
export function renderCloudLayer(style, width = 512) {
  const s = normalizeStyle(style);
  const W = width, H = width >> 1;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(W, H);
  const d = img.data;
  const [cr, cg, cb] = hexToRgb(s.cloud_color);
  const seed = (s.seed | 0) * 53 + 777;
  const cover = s.clouds;
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - (y + 0.5) / H) * Math.PI;
    const cy = Math.sin(lat), cl = Math.cos(lat);
    for (let x = 0; x < W; x++) {
      const lon = ((x + 0.5) / W) * Math.PI * 2;
      const nx = cl * Math.cos(lon) * 2.2, ny = cy * 2.2, nz = cl * Math.sin(lon) * 2.2;
      const w = fbm3(nx + 3, ny, nz, seed + 1, 3) - 0.5;
      const n = fbm3(nx + w * 2.5, ny * 1.8 + w, nz - w * 2.5, seed, 5);
      const a = clamp01((n - (0.62 - cover * 0.3)) * 4.5);
      const i = (y * W + x) * 4;
      d[i] = cr; d[i + 1] = cg; d[i + 2] = cb; d[i + 3] = a * 235;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// Textures are costly, so identical styles share one canvas.
const cache = new Map();
export function cachedSurface(style, width = 768, kind = 'surface') {
  const key = kind + width + JSON.stringify(normalizeStyle(style));
  if (cache.has(key)) return cache.get(key);
  const c = kind === 'clouds' ? renderCloudLayer(style, width) : renderPlanetSurface(style, width);
  cache.set(key, c);
  if (cache.size > 60) cache.delete(cache.keys().next().value);
  return c;
}
