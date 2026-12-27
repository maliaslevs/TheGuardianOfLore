import { parseRect } from '@/lib/mapScale';
import { TABLE, dirAt, seatOn, tableOf } from './place';
import { createSeaColour, shallow } from './seaColour';

// The sea round one map, in the colours painted on the globe (what its 3D map shows: see landscape/tableMap).

// The map itself, or the landmass that a map of a region is a part of, as it lies on the globe in the era shown.
//   onGlobe: the landmasses there · → { root, whole: it is that landmass, at(u, v): a spot of the map on it, 0–1 each }, or null for a map that is nowhere on the globe
export function rootOf(map, maps = [], onGlobe = []) {
  const steps = []; let m = map;
  for (let n = 0; m && n < 8; n++) {
    const root = onGlobe.find((q) => q.id === m.id); if (root) return { root, whole: !steps.length, at: (u, v) => { for (const r of steps) { u = r.x + u * r.w; v = r.y + v * r.h; } return [u, v]; } };
    const rect = parseRect(m.parent_rect), over = m.parent_map_id && maps.find((q) => q.id === m.parent_map_id); if (!over || !rect?.w || !rect?.h) return null;
    steps.push({ x: rect.x / (over.width || 800), y: rect.y / (over.height || 600), w: rect.w / (over.width || 800), h: rect.h / (over.height || 600) }); m = over;
  }
  return null;
}

let last = null; // the ocean read last, for the next time the map is built
const read = (src, theme) => { if (last?.src === src && last.theme === theme) return last.colour; const colour = createSeaColour(theme), mine = last = { src, theme, colour: colour.load(src).then((ok) => { if (!ok && last === mine) last = null; return ok ? colour : null; }) }; return mine.colour; };

// src: the painted ocean · theme: the sea's colour in the planet's map style · place: from rootOf
// → (land) => (x, z, k) => the colour of the sea at a table position, k: how shallow; null if it could not be read
export async function paintedSea({ src, theme, place }) {
  const colour = src && place ? await read(src, theme) : null; if (!colour) return null;
  return ({ cols, rows }) => { // (kept on a grid: asked for every dot of a picture)
    const { root, at, whole } = place, seat = whole ? seatOn(root, cols, rows) : seatOn(root), N = 192, M = Math.max(2, Math.round((N * rows) / cols)), kept = new Float32Array((N + 1) * (M + 1) * 3), depth = (TABLE * rows) / cols, hue = [0, 0, 0], deep = [0, 0, 0], tone = [0, 0, 0];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const [u, v] = at(i / N, j / M), q = tableOf(seat, u * seat.W, v * seat.H); colour.at(dirAt(seat, q.x, q.z), hue); kept.set(hue, (j * (N + 1) + i) * 3); }
    return (x, z, k) => {
      const u = Math.max(0, Math.min(N, (x / TABLE + 0.5) * N)), v = Math.max(0, Math.min(M, (z / depth + 0.5) * M)), i = Math.min(N - 1, Math.floor(u)), j = Math.min(M - 1, Math.floor(v)), a = u - i, b = v - j, o = (j * (N + 1) + i) * 3, p = o + (N + 1) * 3;
      for (let c = 0; c < 3; c++) deep[c] = (kept[o + c] * (1 - a) + kept[o + 3 + c] * a) * (1 - b) + (kept[p + c] * (1 - a) + kept[p + 3 + c] * a) * b; return shallow(deep, k, tone);
    };
  };
}
