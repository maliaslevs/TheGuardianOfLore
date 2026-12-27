import { formatArea, formatDistance, polygonAreaKm2 } from '@/lib/mapScale';

// Distances measured on a map. They stay on it, in every mode, until they are deleted.
//   a ruler: { id, pts: [[x, y]…], closed: true if it goes round an area, climb: true if it counts the ups and downs of the land } in the map's own units; a map keeps them in WorldMap.rulers, a floorplan on each of its floors
const newId = () => Math.random().toString(36).slice(2, 9);
export const makeRuler = (pts, { closed, climb } = {}) => ({ id: newId(), ...(closed ? { closed } : {}), ...(climb ? { climb } : {}), pts: pts.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]) });
export function parseRulers(s) {
  try { const l = JSON.parse(s || '[]'); return Array.isArray(l) ? l.filter((r) => r?.id && Array.isArray(r.pts) && r.pts.length > 1 && r.pts.every((p) => Number.isFinite(p?.[0]) && Number.isFinite(p?.[1]))) : []; } catch { return []; }
}
export const rulerLength = (pts) => pts.slice(1).reduce((n, [x, y], i) => n + Math.hypot(x - pts[i][0], y - pts[i][1]), 0);
// (a climb has its text worked out from the land: see useMeasure)
export const rulerText = (r, kmPerUnit, units) => r.text || (r.closed && r.pts.length > 2 && kmPerUnit > 0 ? formatArea(polygonAreaKm2(r.pts, kmPerUnit), units) : rulerLabel(r.pts, kmPerUnit, units));
export const ringOf = (r) => (r.closed && r.pts.length > 2 ? [...r.pts, r.pts[0]] : r.pts); // the line as it is drawn
export const labelSpot = (r) => (r.closed && r.pts.length > 2 ? [0, 1].map((k) => r.pts.reduce((n, p) => n + p[k], 0) / r.pts.length) : r.pts[r.pts.length - 1]);
export const rulerLabel = (pts, kmPerUnit, units) => (kmPerUnit > 0 && pts.length > 1 ? formatDistance(rulerLength(pts) * kmPerUnit, units) : '');
// points along it, close enough together to follow the land
export const alongRuler = (pts, step) => pts.flatMap(([x, y], i) => { if (!i) return [[x, y]]; const [px, py] = pts[i - 1], n = Math.max(1, Math.min(60, Math.ceil(Math.hypot(x - px, y - py) / step))); return Array.from({ length: n }, (_, k) => [px + ((x - px) * (k + 1)) / n, py + ((y - py) * (k + 1)) / n]); });
