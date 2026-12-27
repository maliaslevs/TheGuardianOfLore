// Real-world scale for maps. A landmass's size comes from the planet's radius
// and how large it is drawn on the globe (its patch spans 1.2 × globe_scale
// radians from top to bottom); a sub-map covers a rectangle of its parent.

export const KM_PER_MILE = 1.609344;
export const EARTH_RADIUS_KM = 6371;

/** What part of its parent a sub-map covers: { x, y, w, h } in the parent's units. */
export const parseRect = (s) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };

/** Kilometres per map unit (the map's own pixel grid, width × height). */
export function kmPerMapUnit(map, maps = [], radiusKm = EARTH_RADIUS_KM, depth = 0) {
  if (!map) return null;
  const rect = parseRect(map.parent_rect);
  const parent = map.parent_map_id && maps.find((m) => m.id === map.parent_map_id);
  if (parent && rect?.w && depth < 8) {
    const parentKm = kmPerMapUnit(parent, maps, radiusKm, depth + 1);
    return parentKm ? (parentKm * rect.w) / (map.width || 800) : null;
  }
  const radius = radiusKm > 0 ? radiusKm : EARTH_RADIUS_KM;
  return (1.2 * (map.globe_scale ?? 0.5) * radius) / (map.height || 600);
}

export const toUnit = (km, units) => (units === 'km' ? km : km / KM_PER_MILE);
const unitLabel = (units) => (units === 'km' ? 'km' : 'mi');

const nice = (v) => {
  if (v >= 100) return Math.round(v).toLocaleString();
  if (v >= 10) return v.toFixed(0);
  if (v >= 1) return v.toFixed(1).replace(/\.0$/, '');
  return v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
};

export function formatDistance(km, units = 'mi') {
  const v = toUnit(km, units);
  if (units !== 'km' && v < 0.5) return `${Math.round(v * 5280).toLocaleString()} ft`;
  if (units === 'km' && v < 0.5) return `${Math.round(v * 1000).toLocaleString()} m`;
  return `${nice(v)} ${unitLabel(units)}`;
}

export function formatArea(km2, units = 'mi') {
  const v = units === 'km' ? km2 : km2 / (KM_PER_MILE * KM_PER_MILE);
  const label = units === 'km' ? 'km²' : 'sq mi';
  if (v >= 1e6) return `${(v / 1e6).toFixed(2).replace(/\.?0+$/, '')} million ${label}`;
  return `${nice(v)} ${label}`;
}

/** A round-numbered scale bar about `targetPx` long for a given km per screen pixel. */
export function scaleBar(kmPerPx, units = 'mi', targetPx = 120) {
  if (!(kmPerPx > 0)) return null;
  const perPx = toUnit(kmPerPx, units);
  const raw = perPx * targetPx;
  // Below half a mile (or km), count in round feet (or metres).
  const small = units === 'km' ? 1000 : 5280;
  if (raw < 0.5) {
    const rawSmall = raw * small;
    const p10 = 10 ** Math.floor(Math.log10(rawSmall));
    const s = [1, 2, 5, 10].map((m) => m * p10).reverse().find((x) => x <= rawSmall) || p10;
    const v = s / small;
    return { px: v / perPx, label: formatDistance(units === 'km' ? v : v * KM_PER_MILE, units) };
  }
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).reverse().find((s) => s <= raw) || pow;
  const km = units === 'km' ? step : step * KM_PER_MILE;
  return { px: step / perPx, label: formatDistance(km, units) };
}

/** Area of a polygon given in map units ([x, y] pairs), in km². */
export function polygonAreaKm2(points, kmPerUnit) {
  if (!points?.length || !kmPerUnit) return 0;
  let a = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    a += x1 * y2 - x2 * y1;
  }
  return (Math.abs(a) / 2) * kmPerUnit * kmPerUnit;
}

/** Land area of a terrain grid covering a W × H map, in km². */
export function landAreaKm2(terrain, seaLevel, W, H, kmPerUnit) {
  if (!terrain?.heightmap || !kmPerUnit) return 0;
  const { heightmap, cols, rows } = terrain;
  let land = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (heightmap[y][x] > seaLevel) land++;
  return (land / (cols * rows)) * W * H * kmPerUnit * kmPerUnit;
}
