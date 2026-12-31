import { TOWN_M } from '@/lib/landscape/settlement';
import { standsOn, townSpots } from '@/lib/landscape/places3d';
import { parseLook } from '@/lib/landscape/planBuilding';
import { pointInPolygon } from '@/lib/borderSnap';
import { emptyTown, serializeTownDoc } from '@/lib/town/townDoc';

// A border drawn round some buildings makes a place of them: a hamlet, town or city
// with a map of its own. The buildings move onto that map, at the very spots where they
// stood, and the place stands on the land by one pin in the middle of its border.
//   ring: [[x, y] …] on the map it is drawn on · metres: how many metres one unit of that map is
export const MOST_M = 3200, LEAST_M = 20; // how far across a border can be
export const BORDER_KINDS = ['hamlet', 'town', 'city'];
const box = (ring) => { const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
export const acrossOf = (ring, metres) => { if (ring.length < 2) return 0; const [a, b, c, d] = box(ring); return Math.max(c - a, d - b) * metres; };
export const kindFor = (across, houses) => (houses > 24 || across > 420 ? 'city' : houses > 9 || across > 200 ? 'town' : 'hamlet');

// fewer corners, without losing the shape: those less than `far` off the line between their neighbours go
export function simpler(ring, far) {
  const cut = (pts) => { if (pts.length < 3) return pts; const [a, b] = [pts[0], pts[pts.length - 1]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); let k = 0, most = 0; pts.forEach((p, i) => { const d = l > 1e-9 ? Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l : Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > most) { most = d; k = i; } }); return most > far ? [...cut(pts.slice(0, k + 1)).slice(0, -1), ...cut(pts.slice(k))] : [a, b]; };
  if (ring.length < 5) return ring; const half = ring.length >> 1, out = [...cut(ring.slice(0, half + 1)).slice(0, -1), ...cut([...ring.slice(half), ring[0]]).slice(0, -1)]; return out.length > 2 ? out : ring;
}

// a border round these spots [{ x, y, r }], r: how much room each needs
export function ringAround(spots) {
  const pts = spots.flatMap(({ x, y, r }) => Array.from({ length: 12 }, (_, i) => [x + Math.cos((i * Math.PI) / 6) * r, y + Math.sin((i * Math.PI) / 6) * r])).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const side = (list) => { const out = []; for (const p of list) { while (out.length > 1) { const [a, b] = out.slice(-2); if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break; out.pop(); } out.push(p); } return out.slice(0, -1); };
  return [...side(pts), ...side([...pts].reverse())];
}

// The buildings of a map inside a border. (A teleportation crystal's building stays on the land, where the crystals are.)
export const within = (ring, pins, maps) => { const byId = new Map(maps.map((m) => [m.id, m])); return pins.filter((p) => { const m = standsOn(p, byId); return m && (m.shell || m.map_kind === 'floorplan') && p.symbol !== 'crystal' && pointInPolygon([p.x, p.y], ring); }); };

const r3 = (n) => Math.round(n * 1000) / 1000;
// → { map: fields of the place's own map, pin: where its pin goes, moves: [{ id, x, y }] on the place's map }
export function borderPlan(ring, inside, metres) {
  const [x0, y0, x1, y1] = box(ring), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = metres / TOWN_M, room = (a, least) => Math.max(least, Math.ceil(((a * k) + 120) / 40) * 40);
  const width = room(x1 - x0, 800), height = room(y1 - y0, 600), to = (x, y) => [r3((x - cx) * k + width / 2), r3((y - cy) * k + height / 2)];
  const edge = simpler(ring.map((p) => to(...p)), 2).map((p) => p.map(Math.round));
  return { map: { width, height, canvas_data: serializeTownDoc({ ...emptyTown(), edge, at: [width / 2, height / 2] }) }, pin: { x: cx, y: cy }, moves: inside.map((p) => { const [x, y] = to(p.x, p.y); return { id: p.id, x, y }; }) };
}

// Taking a border away: each building back to the land, still where it stands, as large as it is and turned the same way. → [{ id, x, y, building_look }]
export function unborderMoves(pin, at, metres, pins) {
  const t = townSpots(pin, at, metres);
  return pins.map((p) => { const [x, y] = t.out(p.x, p.y), l = parseLook(p.building_look), look = { ...l, turn: (l.turn + t.turn) % 360, size: r3(l.size * t.size) }; for (const k of Object.keys(look)) if (!look[k]) delete look[k]; return { id: p.id, x, y, building_look: JSON.stringify(look) }; });
}
