// Floating islands (Phase 1F): top-level maps that hover above the planet at
// one of five named levels. The level can change from era to era (an island
// rising or sinking): it is stored per era, and an era with none set takes the
// latest earlier one, like a landform's state.
import { mapKind } from '@/lib/mapKinds';

//   lift  height above the surface on the globe, as a fraction of its radius
//         (exaggerated so the levels read clearly)
//   relief3d  height above the clouds in the 3D view, in scene units
export const FLOAT_LEVELS = [
  { id: 'tower', name: 'Tower level', height: 'about as high as a tall tower, up to 300 m (1,000 ft)', lift: 0.006, relief3d: 3 },
  { id: 'low_clouds', name: 'Low clouds', height: 'among the low clouds, about 2 km (6,500 ft)', lift: 0.012, relief3d: 6 },
  { id: 'medium_clouds', name: 'Medium clouds', height: 'among the middle clouds, about 5 km (16,000 ft)', lift: 0.019, relief3d: 9 },
  { id: 'high_clouds', name: 'High clouds', height: 'up with the highest clouds, about 10 km (33,000 ft)', lift: 0.027, relief3d: 13 },
  { id: 'atmospheric', name: 'Atmospheric', height: 'above the weather, at the edge of the sky, 30 km (100,000 ft) and up', lift: 0.035, relief3d: 18 },
];
export const DEFAULT_FLOAT_LEVEL = 'low_clouds';
export const floatLevelById = (id) => FLOAT_LEVELS.find((l) => l.id === id) || FLOAT_LEVELS.find((l) => l.id === DEFAULT_FLOAT_LEVEL);
export const isFloating = (m) => mapKind(m) === 'floating_island';

const parse = (s) => { try { return s ? JSON.parse(s) || {} : {}; } catch { return {}; } };

// The island's level in an era: the latest set at or before it.
// `lookup`: era ids from this era back to '' (the base map).
export function floatLevel(map, lookup = ['']) {
  const levels = parse(map?.float_levels);
  for (const e of lookup) if (levels[e || ''] != null) return floatLevelById(levels[e || '']);
  return floatLevelById(DEFAULT_FLOAT_LEVEL);
}

// The float_levels value with an era's level set ('' = base map).
export function withFloatLevel(map, eraKey, levelId) {
  return JSON.stringify({ ...parse(map?.float_levels), [eraKey || '']: levelId });
}

// ── Where a map sits on the globe ──
// A top-level map is drawn on the globe as a patch: its map rectangle laid on
// the plane touching the sphere at (globe_lat, globe_lng), turned by
// globe_rotation and projected onto the sphere (see GlobeView). These convert
// between a map point and a direction from the planet's centre.
function frame(map) {
  const clat = ((map.globe_lat || 0) * Math.PI) / 180, clng = ((map.globe_lng || 0) * Math.PI) / 180;
  const rot = ((map.globe_rotation || 0) * Math.PI) / 180, cr = Math.cos(rot), sr = Math.sin(rot);
  const C = [Math.cos(clat) * Math.cos(clng), Math.sin(clat), Math.cos(clat) * Math.sin(clng)];
  const N = [-Math.sin(clat) * Math.cos(clng), Math.cos(clat), -Math.sin(clat) * Math.sin(clng)];
  const E = [-Math.sin(clng), 0, Math.cos(clng)];
  const U = [E[0] * cr - N[0] * sr, E[1] * cr - N[1] * sr, E[2] * cr - N[2] * sr];
  const V = [E[0] * sr + N[0] * cr, E[1] * sr + N[1] * cr, E[2] * sr + N[2] * cr];
  const W = map.width || 800, H = map.height || 600;
  const scale = map.globe_scale || 0.5;
  return { C, U, V, W, H, latExt: 1.2 * scale, lngExt: 1.2 * scale * (W / H) };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Map point (x, y) → unit direction on the globe.
export function mapToGlobe(map, x, y) {
  const f = frame(map);
  const du = (1 - x / f.W - 0.5) * f.lngExt, dv = (1 - y / f.H - 0.5) * f.latExt;
  const p = [0, 1, 2].map((k) => f.C[k] + du * f.U[k] + dv * f.V[k]);
  const len = Math.hypot(...p);
  return p.map((v) => v / len);
}

// Unit direction on the globe → map point (x, y), or null on the far side.
export function globeToMap(map, dir) {
  const f = frame(map);
  const c = dot(dir, f.C);
  if (c <= 0.05) return null;
  const t = dir.map((v) => v / c);
  const u = dot(t, f.U) / f.lngExt + 0.5, v = dot(t, f.V) / f.latExt + 0.5;
  return [(1 - u) * f.W, (1 - v) * f.H];
}

// A floating island's footprint on another map: an ellipse (centre, radii and
// angle in that map's units) round the middle of the island's map, or null when
// it isn't over that map.
export function footprintOn(island, map) {
  const W = island.width || 800, H = island.height || 600;
  const at = (x, y) => globeToMap(map, mapToGlobe(island, x, y));
  const c = at(W / 2, H / 2), l = at(W * 0.15, H / 2), r = at(W * 0.85, H / 2), t = at(W / 2, H * 0.15), b = at(W / 2, H * 0.85);
  if (!c || !l || !r || !t || !b) return null;
  const mw = map.width || 800, mh = map.height || 600;
  const rx = Math.hypot(r[0] - l[0], r[1] - l[1]) / 2, ry = Math.hypot(b[0] - t[0], b[1] - t[1]) / 2;
  if (c[0] + rx < 0 || c[1] + ry < 0 || c[0] - rx > mw || c[1] - ry > mh) return null;
  return { cx: c[0], cy: c[1], rx, ry, angle: (Math.atan2(r[1] - l[1], r[0] - l[0]) * 180) / Math.PI };
}
