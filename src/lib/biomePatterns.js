// Patterns for custom biomes: a second colour laid over the paint colour in a
// pattern (candy-cane stripes, checks, polka dots…). The paint itself keeps
// the biome's main colour, which is how the map knows which biome it is; the
// pattern is added when the map is drawn, measured in the map's own units so
// it lines up on the 2D map, the close-up view and the globe.
import { valueNoise } from '@/lib/noise';

export const PATTERNS = [
  { id: 'none', name: 'Plain' },
  { id: 'stripes', name: 'Stripes' },
  { id: 'diagonal', name: 'Diagonal stripes' },
  { id: 'checks', name: 'Checks' },
  { id: 'dots', name: 'Dots' },
  { id: 'waves', name: 'Waves' },
  { id: 'patches', name: 'Patches' },
  { id: 'speckle', name: 'Speckles' },
];
export const DEFAULT_PATTERN_SIZE = 8; // map units per repeat

const frac = (v) => v - Math.floor(v);
const hash = (x, y) => {
  let h = (Math.floor(x) * 374761393 + Math.floor(y) * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

// How much of the second colour shows at map point (x, y): 0 or 1 for crisp
// patterns, in between for soft ones. `s`: the pattern's size (one repeat).
export function patternAt(id, x, y, s = DEFAULT_PATTERN_SIZE) {
  const k = Math.max(1, s);
  switch (id) {
    case 'stripes': return frac(y / k) < 0.5 ? 1 : 0;
    case 'diagonal': return frac((x + y) / (k * 1.4142)) < 0.5 ? 1 : 0;
    case 'checks': return (Math.floor(x / k) + Math.floor(y / k)) % 2 === 0 ? 1 : 0;
    case 'dots': {
      const dx = frac(x / k) - 0.5, dy = frac(y / k) - 0.5;
      return dx * dx + dy * dy < 0.09 ? 1 : 0;
    }
    case 'waves': return frac((y + Math.sin((x / k) * Math.PI) * k * 0.35) / k) < 0.5 ? 1 : 0;
    case 'patches': {
      const n = 0.65 * valueNoise(x / (k * 2.2), y / (k * 2.2), 'biome-patches') + 0.35 * valueNoise(x / k, y / k, 'biome-patches-2');
      return n > 0.55 ? 1 : n > 0.5 ? (n - 0.5) / 0.05 : 0;
    }
    case 'speckle': return hash(x / (k * 0.25), y / (k * 0.25)) > 0.72 ? 1 : 0;
    default: return 0;
  }
}

// A CSS background showing a biome's pattern, for colour swatches in menus.
export function patternCss(b, px = 6) {
  const a = b.color, c = b.secondary_color;
  if (!c || !b.pattern || b.pattern === 'none') return a;
  const h = px / 2;
  switch (b.pattern) {
    case 'stripes': return `repeating-linear-gradient(0deg, ${c} 0 ${h}px, ${a} ${h}px ${px}px)`;
    case 'diagonal': return `repeating-linear-gradient(45deg, ${c} 0 ${h}px, ${a} ${h}px ${px}px)`;
    case 'checks': return `conic-gradient(${c} 25%, ${a} 0 50%, ${c} 0 75%, ${a} 0) 0 0 / ${px}px ${px}px`;
    case 'dots': return `radial-gradient(${c} 30%, transparent 33%) 0 0 / ${px}px ${px}px, ${a}`;
    case 'waves': return `radial-gradient(circle at 50% 0, transparent 40%, ${c} 42% 60%, transparent 62%) 0 0 / ${px}px ${h}px, ${a}`;
    case 'patches': return `radial-gradient(${c} 35%, transparent 38%) 0 0 / ${px * 2}px ${px * 2}px, radial-gradient(${c} 25%, transparent 28%) ${px}px ${px}px / ${px * 2}px ${px * 2}px, ${a}`;
    case 'speckle': return `radial-gradient(${c} 20%, transparent 24%) 0 0 / ${h}px ${h}px, ${a}`;
    default: return a;
  }
}
