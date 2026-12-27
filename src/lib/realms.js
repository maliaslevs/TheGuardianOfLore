import { mapKind } from '@/lib/mapKinds';
import { pointInPolygon } from '@/lib/borderSnap';
import { rectOf } from '@/lib/landscape/places3d';

// A kingdom's own map is a piece cut from the land it lies on, so a town inside its border
// has a pin on both. These tell where a spot of one lies on the other.
export const outlineOf = (m) => { try { const l = JSON.parse(m?.focus_outline || 'null'); return Array.isArray(l) && l.length > 2 ? l : null; } catch { return null; } };
export const realmsOn = (landId, maps) => maps.filter((m) => m.parent_map_id === landId && mapKind(m) === 'kingdom' && rectOf(m) && outlineOf(m));
const n3 = (v) => Math.round(v * 1000) / 1000;
export const intoRealm = (m, { x, y }) => { const r = rectOf(m); return { x: n3(((x - r.x) / r.w) * (m.width || 800)), y: n3(((y - r.y) / r.h) * (m.height || 600)) }; };
export const outOfRealm = (m, { x, y }) => { const r = rectOf(m); return { x: n3(r.x + (x / (m.width || 800)) * r.w), y: n3(r.y + (y / (m.height || 600)) * r.h) }; };
export const realmHolds = (m, p) => { const q = intoRealm(m, p); return pointInPolygon([q.x, q.y], outlineOf(m)); };

// where a kingdom's seat can stand: near the middle of its border, on dry land, clear of what stands there already
export function seatSpot(ring, taken, dry, clear) {
  const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]), cx = xs.reduce((a, b) => a + b, 0) / xs.length, cy = ys.reduce((a, b) => a + b, 0) / ys.length, reach = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  let wet = null; for (let i = 0; i < 700; i++) { const a = i * 2.39996, d = Math.sqrt(i / 700) * reach, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d; if (!pointInPolygon([x, y], ring) || taken.some((p) => Math.hypot(p.x - x, p.y - y) < clear)) continue; if (dry(x, y)) return { x: n3(x), y: n3(y) }; wet = wet || { x: n3(x), y: n3(y) }; }
  return wet || { x: n3(cx), y: n3(cy) };
}
