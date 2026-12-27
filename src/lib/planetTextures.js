// Procedural planet/star/moon texture generation using canvas noise

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashNoise(x, y, seed) {
  const n = Math.sin(x * 12.9898 + y * 78.233 + seed * 43.21) * 43758.5453;
  return n - Math.floor(n);
}

function valueNoise(x, y, seed) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hashNoise(xi, yi, seed);
  const b = hashNoise(xi + 1, yi, seed);
  const c = hashNoise(xi, yi + 1, seed);
  const d = hashNoise(xi + 1, yi + 1, seed);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

function fbm(x, y, seed, octaves = 5) {
  let value = 0;
  let amplitude = 0.5;
  let frequency = 1;
  for (let i = 0; i < octaves; i++) {
    value += amplitude * valueNoise(x * frequency, y * frequency, seed + i * 17);
    amplitude *= 0.5;
    frequency *= 2;
  }
  return value;
}

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return { r, g, b };
}

function shadeHex(hex, factor) {
  const { r, g, b } = hexToRgb(hex);
  return `rgb(${Math.min(255, Math.max(0, Math.round(r * factor)))},${Math.min(255, Math.max(0, Math.round(g * factor)))},${Math.min(255, Math.max(0, Math.round(b * factor)))})`;
}

function shadePixel(d, i, factor) {
  d[i] = Math.min(255, Math.max(0, d[i] * factor));
  d[i + 1] = Math.min(255, Math.max(0, d[i + 1] * factor));
  d[i + 2] = Math.min(255, Math.max(0, d[i + 2] * factor));
}

export const SUN_PRESETS = {
  yellow_star: {
    name: 'Yellow Star',
    colors: ['#FFE066', '#FFAA33', '#FF6600'],
    glow: '#FFD56B',
    swatch: 'radial-gradient(circle, #FFE066, #FF6600)',
  },
  red_giant: {
    name: 'Red Giant',
    colors: ['#FF6644', '#CC2200', '#880000'],
    glow: '#FF3322',
    swatch: 'radial-gradient(circle, #FF6644, #880000)',
  },
  blue_star: {
    name: 'Blue Star',
    colors: ['#AACCFF', '#5588FF', '#2244CC'],
    glow: '#5599FF',
    swatch: 'radial-gradient(circle, #AACCFF, #2244CC)',
  },
  white_dwarf: {
    name: 'White Dwarf',
    colors: ['#FFFFFF', '#DDEEFF', '#AABBCC'],
    glow: '#FFFFFF',
    swatch: 'radial-gradient(circle, #FFFFFF, #AABBCC)',
  },
};

export const MOON_PRESETS = {
  rocky_gray: {
    name: 'Rocky Gray',
    base: '#999999',
    dark: '#555555',
    swatch: 'radial-gradient(circle, #AAAAAA, #555555)',
  },
  icy_white: {
    name: 'Icy White',
    base: '#DDEEFF',
    dark: '#8899AA',
    swatch: 'radial-gradient(circle, #DDEEFF, #8899AA)',
  },
  red_rock: {
    name: 'Red Rock',
    base: '#AA5544',
    dark: '#663322',
    swatch: 'radial-gradient(circle, #AA5544, #663322)',
  },
  dark_stone: {
    name: 'Dark Stone',
    base: '#666677',
    dark: '#333344',
    swatch: 'radial-gradient(circle, #666677, #333344)',
  },
};

export const ASTEROID_PRESETS = {
  rocky_brown: {
    name: 'Rocky Brown',
    base: '#8B7355',
    dark: '#5A4A3A',
    swatch: 'radial-gradient(circle, #8B7355, #5A4A3A)',
  },
  metallic_gray: {
    name: 'Metallic Gray',
    base: '#888888',
    dark: '#444444',
    swatch: 'radial-gradient(circle, #AAAAAA, #444444)',
  },
  carbonaceous: {
    name: 'Carbonaceous Dark',
    base: '#4A4A4A',
    dark: '#2A2A2A',
    swatch: 'radial-gradient(circle, #555555, #2A2A2A)',
  },
};

export const COMET_PRESETS = {
  icy_blue: {
    name: 'Icy Blue',
    base: '#B0D0E8',
    dark: '#6080A0',
    tail: '#A0C8E8',
    swatch: 'radial-gradient(circle, #D0E8F8, #6080A0)',
  },
  dirty_snowball: {
    name: 'Dirty Snowball',
    base: '#C0B8A8',
    dark: '#6A6055',
    tail: '#C8C0B0',
    swatch: 'radial-gradient(circle, #D0C8B8, #6A6055)',
  },
  emerald_comet: {
    name: 'Emerald Comet',
    base: '#88D0A8',
    dark: '#3A7050',
    tail: '#90D8B0',
    swatch: 'radial-gradient(circle, #A0E0C0, #3A7050)',
  },
};

export const BLACK_HOLE_PRESETS = {
  stellar_mass: { name: 'Stellar Mass', disk: '#FF8800', dark: '#000000', swatch: 'radial-gradient(circle, #FF8800, #000000)' },
  supermassive: { name: 'Supermassive', disk: '#FFAA44', dark: '#000000', swatch: 'radial-gradient(circle, #FFAA44, #000000)' },
  intermediate: { name: 'Intermediate', disk: '#DD44FF', dark: '#000000', swatch: 'radial-gradient(circle, #DD44FF, #000000)' },
};

export const QUASAR_PRESETS = {
  classic_quasar: { name: 'Classic Quasar', core: '#FFFFFF', jet: '#4488FF', disk: '#FFAA44', swatch: 'radial-gradient(circle, #FFFFFF, #FFAA44, #4488FF)' },
  blazar: { name: 'Blazar', core: '#AAEEFF', jet: '#00CCFF', disk: '#FF6600', swatch: 'radial-gradient(circle, #AAEEFF, #FF6600, #00CCFF)' },
  radio_quasar: { name: 'Radio Quasar', core: '#FFAAFF', jet: '#FF44AA', disk: '#CC44FF', swatch: 'radial-gradient(circle, #FFAAFF, #CC44FF, #FF44AA)' },
};

// Nebula presets — based on the real astronomical classification system.
// Nebulae are vast (tens to hundreds of light-years) interstellar gas/dust
// clouds, far larger than star systems. Main types:
//   - Emission: ionized hydrogen (HII) glowing pink/red from hot star UV
//   - Reflection: blue starlight scattered off dust, no own emission
//   - Dark: dense dust silhouetted against brighter backgrounds (Bok globules)
//   - Planetary: expanding shells from dying stars (ring/bipolar)
//   - Supernova Remnant: filamentary debris from stellar explosions
//   - Protoplanetary: dust disks around young stars
export const NEBULA_PRESETS = {
  emission_red: {
    name: 'Emission Nebula (Red HII)',
    colors: ['#FF3322', '#CC1100', '#FF6644'],
    accent: '#FFAA66',
    swatch: 'radial-gradient(circle, #FFAA66, #FF3322, #440000)',
    description: 'Ionized hydrogen cloud glowing red-pink from nearby hot stars',
    scale: 'massive',
  },
  emission_pink: {
    name: 'Emission Nebula (Pink HII)',
    colors: ['#FF4488', '#CC1166', '#FF77AA'],
    accent: '#FFCCEE',
    swatch: 'radial-gradient(circle, #FFCCEE, #FF4488, #660033)',
    description: 'Pink HII region like the Orion Nebula — a stellar nursery',
    scale: 'massive',
  },
  reflection_blue: {
    name: 'Reflection Nebula (Blue)',
    colors: ['#4488FF', '#2244CC', '#77AAFF'],
    accent: '#BBDDFF',
    swatch: 'radial-gradient(circle, #BBDDFF, #4488FF, #001133)',
    description: 'Blue dust reflecting light from nearby stars',
    scale: 'massive',
  },
  dark_nebula: {
    name: 'Dark Nebula (Bok Globule)',
    colors: ['#331A11', '#1A0D08', '#442211'],
    accent: '#665533',
    swatch: 'radial-gradient(circle, #665533, #331A11, #000000)',
    description: 'Dense dust cloud silhouetted against a starry background',
    scale: 'massive',
  },
  planetary_ring: {
    name: 'Planetary Nebula (Ring)',
    colors: ['#22FFAA', '#00AA66', '#66FFCC'],
    accent: '#FFFFFF',
    swatch: 'radial-gradient(circle, #FFFFFF, #22FFAA, #003322)',
    description: 'Expanding shell of ionized gas from a dying star',
    scale: 'large',
  },
  planetary_bipolar: {
    name: 'Planetary Nebula (Bipolar)',
    colors: ['#AA66FF', '#6622AA', '#CC88FF'],
    accent: '#FFFFFF',
    swatch: 'radial-gradient(circle, #FFFFFF, #AA66FF, #220044)',
    description: 'Hourglass-shaped outflow from a dying star system',
    scale: 'large',
  },
  supernova_remnant: {
    name: 'Supernova Remnant',
    colors: ['#00DDFF', '#0066AA', '#44FFDD'],
    accent: '#FFEE88',
    swatch: 'radial-gradient(circle, #FFEE88, #00DDFF, #001133)',
    description: 'Filamentary debris expanding from a stellar explosion',
    scale: 'massive',
  },
  protoplanetary: {
    name: 'Protoplanetary Disk',
    colors: ['#FFAA44', '#AA6622', '#FFDDBB'],
    accent: '#FFFFFF',
    swatch: 'radial-gradient(circle, #FFFFFF, #FFAA44, #221100)',
    description: 'Dust disk around a young star forming planets',
    scale: 'medium',
  },
};

export const PULSAR_PRESETS = {
  radio_pulsar: { name: 'Radio Pulsar', core: '#AACCFF', beam: '#4488FF', swatch: 'radial-gradient(circle, #FFFFFF, #AACCFF, #4488FF)' },
  millisecond: { name: 'Millisecond Pulsar', core: '#FFFFFF', beam: '#FFFFFF', swatch: 'radial-gradient(circle, #FFFFFF, #FFFFFF, #AABBCC)' },
  magnetar: { name: 'Magnetar', core: '#FF44AA', beam: '#FF88CC', swatch: 'radial-gradient(circle, #FF88CC, #FF44AA, #660033)' },
};

export const WORMHOLE_PRESETS = {
  blue_portal: { name: 'Blue Portal', ring: '#4488FF', vortex: '#001144', swatch: 'radial-gradient(circle, #4488FF, #001144)' },
  purple_vortex: { name: 'Purple Vortex', ring: '#AA44FF', vortex: '#220044', swatch: 'radial-gradient(circle, #AA44FF, #220044)' },
  golden_gate: { name: 'Golden Gate', ring: '#FFAA00', vortex: '#442200', swatch: 'radial-gradient(circle, #FFAA00, #442200)' },
};

export const SPACE_STATION_PRESETS = {
  ring_station: { name: 'Ring Station', base: '#888899', accent: '#4488FF', swatch: 'radial-gradient(circle, #AAAABB, #4488FF)' },
  orbital_platform: { name: 'Orbital Platform', base: '#AAAAAA', accent: '#44FF88', swatch: 'radial-gradient(circle, #CCCCCC, #44FF88)' },
  dyson_sphere: { name: 'Dyson Sphere', base: '#FFAA44', accent: '#FF4400', swatch: 'radial-gradient(circle, #FFAA44, #FF4400)' },
};

export const PLANET_TYPES = [
  { value: 'habitable_planet', label: 'Habitable Planet', desc: 'Shows continents from the map maker' },
  { value: 'sun', label: 'Sun / Star', desc: 'Central light source with star textures' },
  { value: 'moon', label: 'Moon', desc: 'Rocky satellite with crater textures' },
  { value: 'gas_giant', label: 'Gas Giant', desc: 'Banded atmosphere like Jupiter' },
  { value: 'dead_planet', label: 'Dead Planet', desc: 'Barren rocky surface' },
  { value: 'asteroid', label: 'Asteroid', desc: 'Irregular rocky body with craters' },
  { value: 'comet', label: 'Comet', desc: 'Icy body with a glowing tail' },
  { value: 'black_hole', label: 'Black Hole', desc: 'Gravitational singularity with accretion disk' },
  { value: 'quasar', label: 'Quasar', desc: 'Luminous AGN with relativistic jets' },
  { value: 'nebula', label: 'Nebula', desc: 'Cloud of gas and dust' },
  { value: 'pulsar', label: 'Pulsar', desc: 'Rotating neutron star with beams' },
  { value: 'wormhole', label: 'Wormhole', desc: 'Spacetime bridge portal' },
  { value: 'space_station', label: 'Space Station', desc: 'Artificial orbital structure' },
];

export function createSunTexture(preset, customColor) {
  const config = { ...(SUN_PRESETS[preset] || SUN_PRESETS.yellow_star) };
  if (customColor) {
    config.colors = [shadeHex(customColor, 1.4), shadeHex(customColor, 1.0), shadeHex(customColor, 0.5)];
    config.glow = shadeHex(customColor, 1.2);
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const seed = (preset.charCodeAt(0) || 7) * 7 + 13;
  const rand = mulberry32(seed);

  const [hot, mid, dark] = config.colors;

  // Smooth incandescent base — bright core fading to warm edge
  const baseGrad = ctx.createRadialGradient(256, 256, 0, 256, 256, 290);
  baseGrad.addColorStop(0, '#ffffff');
  baseGrad.addColorStop(0.18, hot);
  baseGrad.addColorStop(0.55, mid);
  baseGrad.addColorStop(1, dark);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Granular plasma surface — medium-sized cells for visible solar surface texture
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 60; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 10 + rand() * 240;
    const cx = 256 + Math.cos(angle) * dist;
    const cy = 256 + Math.sin(angle) * dist;
    const flareR = 25 + rand() * 45;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, flareR);
    g.addColorStop(0, mid);
    g.addColorStop(0.5, hot);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.arc(cx, cy, flareR, 0, Math.PI * 2);
    ctx.fill();
  }
  // Darker sunspot-like depressions for contrast
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 16; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 30 + rand() * 210;
    const cx = 256 + Math.cos(angle) * dist;
    const cy = 256 + Math.sin(angle) * dist;
    const spotR = 12 + rand() * 22;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, spotR);
    g.addColorStop(0, dark);
    g.addColorStop(1, 'rgba(255,255,255,1)');
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(cx, cy, spotR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Bright radiant core — smooth white-hot center
  const coreGrad = ctx.createRadialGradient(256, 256, 0, 256, 256, 150);
  coreGrad.addColorStop(0, 'rgba(255,255,255,0.75)');
  coreGrad.addColorStop(0.4, hot);
  coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = coreGrad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.globalCompositeOperation = 'source-over';

  return canvas;
}

export function createMoonTexture(preset, customColor) {
  const config = { ...(MOON_PRESETS[preset] || MOON_PRESETS.rocky_gray) };
  if (customColor) { config.base = customColor; config.dark = shadeHex(customColor, 0.5); }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const seed = (preset.charCodeAt(0) || 17) * 13 + 29;
  const rand = mulberry32(seed);

  ctx.fillStyle = config.base;
  ctx.fillRect(0, 0, 512, 256);

  const imgData = ctx.getImageData(0, 0, 512, 256);
  const d = imgData.data;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 512; x++) {
      const i = (y * 512 + x) * 4;
      const n = fbm(x * 0.04, y * 0.04, seed, 5);
      shadePixel(d, i, 0.6 + n * 0.8);
    }
  }
  ctx.putImageData(imgData, 0, 0);

  for (let i = 0; i < 45; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    const r = rand() * 16 + 3;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, config.dark);
    g.addColorStop(0.6, config.base);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = config.dark;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  return canvas;
}

export function createGasGiantTexture(baseColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const seed = 42;
  const { r, g, b } = hexToRgb(baseColor || '#7C3AED');

  ctx.fillStyle = baseColor || '#7C3AED';
  ctx.fillRect(0, 0, 512, 256);

  const bandCount = 12;
  for (let i = 0; i < bandCount; i++) {
    const yStart = (i / bandCount) * 256;
    const yEnd = ((i + 1) / bandCount) * 256;
    const variation = 0.7 + (i % 2) * 0.5;
    const bandColor = `rgb(${Math.min(255, r * variation)},${Math.min(255, g * variation)},${Math.min(255, b * variation)})`;
    ctx.fillStyle = bandColor;
    ctx.fillRect(0, yStart, 512, yEnd - yStart);
  }

  const imgData = ctx.getImageData(0, 0, 512, 256);
  const d = imgData.data;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 512; x++) {
      const i = (y * 512 + x) * 4;
      const n = fbm(x * 0.015, y * 0.06, seed, 4);
      shadePixel(d, i, 0.85 + n * 0.3);
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const rand = mulberry32(99);
  const stormX = rand() * 400 + 50;
  const stormY = rand() * 150 + 50;
  const stormR = rand() * 20 + 15;
  const stormGrad = ctx.createRadialGradient(stormX, stormY, 0, stormX, stormY, stormR);
  stormGrad.addColorStop(0, `rgb(${Math.min(255, r * 1.3)},${Math.min(255, g * 1.3)},${Math.min(255, b * 1.3)})`);
  stormGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = stormGrad;
  ctx.beginPath();
  ctx.ellipse(stormX, stormY, stormR * 1.5, stormR, 0, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

export function createDeadPlanetTexture(baseColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const seed = 73;
  const { r, g, b } = hexToRgb(baseColor || '#8a7a5a');
  const rand = mulberry32(seed);

  ctx.fillStyle = baseColor || '#8a7a5a';
  ctx.fillRect(0, 0, 512, 256);

  const imgData = ctx.getImageData(0, 0, 512, 256);
  const d = imgData.data;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 512; x++) {
      const i = (y * 512 + x) * 4;
      const n = fbm(x * 0.025, y * 0.025, seed, 6);
      shadePixel(d, i, 0.5 + n * 1.2);
    }
  }
  ctx.putImageData(imgData, 0, 0);

  for (let i = 0; i < 30; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    const r2 = rand() * 12 + 3;
    const dark = `rgb(${r * 0.5},${g * 0.5},${b * 0.5})`;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r2);
    grad.addColorStop(0, dark);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r2, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

export async function createHabitableTexture(oceanColor, continents, baseCanvas) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (baseCanvas) {
    // A multi-colour surface from the Surface designer sits under the map's continents
    ctx.drawImage(baseCanvas, 0, 0, 1024, 512);
  } else {
    ctx.fillStyle = oceanColor || '#1a3a5a';
    ctx.fillRect(0, 0, 1024, 512);

    const imgData = ctx.getImageData(0, 0, 1024, 512);
    const d = imgData.data;
    for (let y = 0; y < 512; y++) {
      for (let x = 0; x < 1024; x++) {
        const i = (y * 1024 + x) * 4;
        const n = fbm(x * 0.02, y * 0.02, 42, 3);
        shadePixel(d, i, 0.8 + n * 0.4);
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  if (continents && continents.length > 0) {
    const loadPromises = continents.map(
      (c) =>
        new Promise((resolve) => {
          let dataUrl = null;
          try {
            const parsed = c.canvas_data ? JSON.parse(c.canvas_data) : null;
            dataUrl = parsed?.imageData || null;
          } catch (e) {
            dataUrl = null;
          }
          if (!dataUrl) {
            resolve(null);
            return;
          }
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            const tmp = document.createElement('canvas');
            tmp.width = img.width;
            tmp.height = img.height;
            const tmpCtx = tmp.getContext('2d');
            tmpCtx.drawImage(img, 0, 0);
            try {
              const id = tmpCtx.getImageData(0, 0, tmp.width, tmp.height);
              const dd = id.data;
              for (let i = 0; i < dd.length; i += 4) {
                const r = dd[i];
                const g = dd[i + 1];
                const b = dd[i + 2];
                if (b > r && b > g && b > 50 && r < 100) {
                  dd[i + 3] = 0;
                }
              }
              tmpCtx.putImageData(id, 0, 0);
              resolve({ canvas: tmp, continent: c });
            } catch (e) {
              resolve(null);
            }
          };
          img.onerror = () => resolve(null);
          img.src = dataUrl;
        })
    );

    const results = await Promise.all(loadPromises);
    results.forEach((result) => {
      if (!result) return;
      const { canvas: contCanvas, continent } = result;
      const lat = continent.globe_lat || 0;
      const lng = continent.globe_lng || 0;
      const scale = continent.globe_scale || 0.5;
      const x = ((lng + 180) / 360) * 1024;
      const y = ((90 - lat) / 180) * 512;
      const w = scale * 350;
      const h = w * (contCanvas.height / contCanvas.width);
      ctx.drawImage(contCanvas, x - w / 2, y - h / 2, w, h);
    });
  }

  return canvas;
}

export function createAsteroidTexture(preset, customColor) {
  const config = { ...(ASTEROID_PRESETS[preset] || ASTEROID_PRESETS.rocky_brown) };
  if (customColor) { config.base = customColor; config.dark = shadeHex(customColor, 0.5); }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const seed = (preset.charCodeAt(0) || 23) * 19 + 37;
  const rand = mulberry32(seed);

  ctx.fillStyle = config.base;
  ctx.fillRect(0, 0, 256, 128);

  const imgData = ctx.getImageData(0, 0, 256, 128);
  const d = imgData.data;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      const n = fbm(x * 0.06, y * 0.06, seed, 4);
      shadePixel(d, i, 0.5 + n * 1.0);
    }
  }
  ctx.putImageData(imgData, 0, 0);

  for (let i = 0; i < 35; i++) {
    const x = rand() * 256;
    const y = rand() * 128;
    const r = rand() * 10 + 2;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, config.dark);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

export function createCometTexture(preset, customColor) {
  const config = { ...(COMET_PRESETS[preset] || COMET_PRESETS.icy_blue) };
  if (customColor) { config.base = customColor; config.dark = shadeHex(customColor, 0.5); config.tail = shadeHex(customColor, 1.2); }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const seed = (preset.charCodeAt(0) || 31) * 23 + 41;

  ctx.fillStyle = config.base;
  ctx.fillRect(0, 0, 256, 128);

  const imgData = ctx.getImageData(0, 0, 256, 128);
  const d = imgData.data;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      const n = fbm(x * 0.04, y * 0.04, seed, 4);
      shadePixel(d, i, 0.6 + n * 0.8);
    }
  }
  ctx.putImageData(imgData, 0, 0);

  const rand = mulberry32(seed);
  for (let i = 0; i < 15; i++) {
    const x = rand() * 256;
    const y = rand() * 128;
    const r = rand() * 12 + 4;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, config.dark);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

export function createBlackHoleTexture(preset, customColor) {
  const config = { ...(BLACK_HOLE_PRESETS[preset] || BLACK_HOLE_PRESETS.stellar_mass) };
  if (customColor) { config.disk = customColor; }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 128);
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.4, 'rgba(0,0,0,0)');
  grad.addColorStop(0.48, config.disk);
  grad.addColorStop(0.52, config.disk);
  grad.addColorStop(0.6, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  return canvas;
}

export function createQuasarTexture(preset, customColor) {
  const config = { ...(QUASAR_PRESETS[preset] || QUASAR_PRESETS.classic_quasar) };
  if (customColor) { config.disk = customColor; config.core = shadeHex(customColor, 1.5); }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const seed = 55;
  const rand = mulberry32(seed);
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, config.disk);
  grad.addColorStop(0.5, config.core);
  grad.addColorStop(1, config.disk);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  const imgData = ctx.getImageData(0, 0, 256, 128);
  const d = imgData.data;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      const n = fbm(x * 0.05, y * 0.05, seed, 4);
      shadePixel(d, i, 0.7 + n * 0.6);
    }
  }
  ctx.putImageData(imgData, 0, 0);
  for (let i = 0; i < 10; i++) {
    const x = rand() * 256, y = rand() * 128, r = rand() * 8 + 3;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, config.core);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  return canvas;
}

export function createNebulaTexture(preset, customColor) {
  // NOTE: The full 3D nebula rendering lives in src/lib/galaxyCloud.js
  // (createNebulaCloud). This texture is only used as a fallback surface
  // texture for the invisible base mesh and as the editor swatch preview.
  const config = { ...(NEBULA_PRESETS[preset] || NEBULA_PRESETS.emission_red) };
  if (customColor) { config.colors = [shadeHex(customColor, 1.3), customColor, shadeHex(customColor, 0.6)]; }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const seed = 88;
  const colors = config.colors;
  ctx.fillStyle = colors[1] || colors[0];
  ctx.fillRect(0, 0, 512, 256);
  const imgData = ctx.getImageData(0, 0, 512, 256);
  const d = imgData.data;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 512; x++) {
      const i = (y * 512 + x) * 4;
      const n = fbm(x * 0.015, y * 0.015, seed, 6);
      shadePixel(d, i, 0.3 + n * 1.8);
    }
  }
  ctx.putImageData(imgData, 0, 0);
  const rand = mulberry32(seed);
  for (let i = 0; i < 20; i++) {
    const x = rand() * 512, y = rand() * 256, r = rand() * 20 + 5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, colors[2] || colors[0]);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  return canvas;
}

export function createPulsarTexture(preset, customColor) {
  const config = { ...(PULSAR_PRESETS[preset] || PULSAR_PRESETS.radio_pulsar) };
  if (customColor) { config.core = customColor; config.beam = shadeHex(customColor, 1.3); }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const seed = 44;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, config.core);
  grad.addColorStop(0.5, '#FFFFFF');
  grad.addColorStop(1, config.core);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  const imgData = ctx.getImageData(0, 0, 256, 128);
  const d = imgData.data;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      const n = fbm(x * 0.08, y * 0.08, seed, 3);
      shadePixel(d, i, 0.8 + n * 0.4);
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

export function createWormholeTexture(preset, customColor) {
  const config = { ...(WORMHOLE_PRESETS[preset] || WORMHOLE_PRESETS.blue_portal) };
  if (customColor) { config.ring = customColor; config.vortex = shadeHex(customColor, 0.3); }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const seed = 77;
  const rand = mulberry32(seed);
  ctx.fillStyle = config.ring;
  ctx.fillRect(0, 0, 256, 128);
  const imgData = ctx.getImageData(0, 0, 256, 128);
  const d = imgData.data;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      const n = fbm(x * 0.03, y * 0.03, seed, 5);
      shadePixel(d, i, 0.5 + n * 1.2);
    }
  }
  ctx.putImageData(imgData, 0, 0);
  for (let i = 0; i < 15; i++) {
    const x = rand() * 256, y = rand() * 128, r = rand() * 8 + 2;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, config.ring);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  return canvas;
}

export function createSpaceStationTexture(preset, customColor) {
  const config = { ...(SPACE_STATION_PRESETS[preset] || SPACE_STATION_PRESETS.ring_station) };
  if (customColor) { config.base = customColor; }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const seed = 33;
  ctx.fillStyle = config.base;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = config.accent;
  ctx.lineWidth = 1;
  for (let x = 0; x < 256; x += 16) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke();
  }
  for (let y = 0; y < 128; y += 16) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
  }
  const imgData = ctx.getImageData(0, 0, 256, 128);
  const d = imgData.data;
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      const n = fbm(x * 0.1, y * 0.1, seed, 2);
      shadePixel(d, i, 0.7 + n * 0.6);
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

const PRESETS_OF = {
  sun: SUN_PRESETS, moon: MOON_PRESETS, asteroid: ASTEROID_PRESETS, comet: COMET_PRESETS, black_hole: BLACK_HOLE_PRESETS, quasar: QUASAR_PRESETS,
  nebula: NEBULA_PRESETS, pulsar: PULSAR_PRESETS, wormhole: WORMHOLE_PRESETS, space_station: SPACE_STATION_PRESETS,
};
/** One flat colour for a body in a list: its own, or that of its texture. */
export function bodyColor(world, fallback = '#7C3AED') {
  if (world?.planet_color) return world.planet_color;
  const p = PRESETS_OF[world?.planet_type]?.[world?.texture_preset];
  return p?.colors?.[1] || p?.base || p?.core || p?.ring || p?.disk || fallback;
}
