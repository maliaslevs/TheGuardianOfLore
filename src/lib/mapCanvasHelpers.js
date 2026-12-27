import { parsePolylines } from '@/lib/rivers';

export const seededRng = (seed) => {
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = ((s << 5) - s + seed.charCodeAt(i)) | 0;
  return () => { s = (Math.imul(s, 1103515245) + 12345) | 0; return ((s >>> 16) & 0x7fff) / 0x7fff; };
};

export const hslToRgb = (h, s, l) => {
  h /= 360;
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1/6) return p + (q - p) * 6 * t;
    if (t < 1/2) return q;
    if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [Math.round(hue2rgb(p, q, h + 1/3) * 255), Math.round(hue2rgb(p, q, h) * 255), Math.round(hue2rgb(p, q, h - 1/3) * 255)];
};

// Stored rivers are compact polylines per landmass; flatten them for drawing.
export const parseRiverLines = (records, fallbackColor) => {
  const lines = [];
  for (const r of records) {
    if (r.hidden) continue;
    for (const points of parsePolylines(r.points)) {
      lines.push({ id: r.id, color: r.color || fallbackColor, points });
    }
  }
  return lines;
};