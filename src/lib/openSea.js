import { base44 } from '@/api/base44Client';
import { uploadHeightmap } from '@/lib/heightmapFile';
import { roadLine } from '@/lib/roadPath';
import { readPoints } from '@/lib/landscape/tableMap';

// A stretch of open sea with a map of its own, for towns and kingdoms on the sea bed far from any land.
// It is kept like any landmass on the globe, only that there is nothing but deep water on it: so everything that
// can be done on land can be done there, and an island can be raised from it with the brushes.
const COLS = 640, ROWS = 480, SEA = 0.4, DEEP = 0.1;

//   clear: how far it is to the next map of a land, in radians, so that they do not lie over each other · radius: of the planet, km
//   kingdom: a large stretch, for a whole kingdom and its towns
export const seaScale = ({ clear = 1, radius, kingdom }) => { const want = (kingdom ? 600 : 200) / radius, room = Math.max(40 / radius, clear * 1.1); return Math.max(0.004, Math.min(0.5, want / 1.2, room / 1.2)); };
export async function makeSea({ worldId, name, lat, lng, clear, radius, kingdom = false, theme }) {
  const heightmap_url = await uploadHeightmap(Array.from({ length: ROWS }, () => new Float32Array(COLS).fill(DEEP)), COLS, ROWS, name);
  return base44.entities.WorldMap.create({ world_id: worldId, name, scale_type: 'world', map_kind: 'landmass', width: 800, height: 600, seed: Math.random().toString(36).substring(7), heightmap_url, cols: COLS, rows: ROWS, sea_level: SEA, globe_lat: lat, globe_lng: lng, globe_rotation: 0, globe_scale: seaScale({ clear, radius, kingdom }), ...(theme ? { map_theme: theme } : {}) });
}

// The parts of sea lanes that lie on their own map, for views in which the sea around it is not drawn (a lane may run on to another land).
export const lanesCut = (roads, map) => { const W = map.width || 800, H = map.height || 600, out = ([x, y]) => x < 0 || y < 0 || x > W || y > H; return roads.flatMap((r) => {
  const pts = r.style === 'sea' ? readPoints(r.points) : []; if (!pts.some(out)) return [r]; const parts = [[]];
  for (const p of roadLine(pts)) if (out(p)) parts.push([]); else parts[parts.length - 1].push([p[0], p[1]]);
  return parts.filter((l) => l.length > 1).map((points, i) => ({ ...r, id: i ? `${r.id}~${i}` : r.id, points }));
}); };
