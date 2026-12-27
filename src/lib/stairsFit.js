import { openingBase, openingGaps, openingHeights, wallSamples } from '@/lib/floorplan';
import { highOver } from '@/lib/room/sharedRoof';
import { WINDING, windAlong } from '@/lib/stairs';

// Stairs that wind up along the walls, fitted to a room of a floorplan and kept clear of its doors.
//   at(x, y): plan → metres · opts: { near, H, tw, far, cw }, see windAlong
export function fitStairs(floor, face, M, at, opts = {}) {
  const nodes = new Map(floor.nodes.map((n) => [n.id, n])), gaps = [];
  for (const w of new Set((face.hes || []).map((h) => h.wall))) { if (!w.openings?.length) continue; const sm = wallSamples(w, nodes); for (const { o, s0, s1 } of openingGaps(w, sm)) { const base = openingBase(o.kind); if (base === 'secret') continue; const s = (s0 + s1) / 2, i = Math.max(1, sm.findIndex((q) => q[3] >= s)), a = sm[i - 1], b = sm[i], t = (s - a[3]) / (b[3] - a[3] || 1), [lo, hi] = openingHeights(o, 1); gaps.push({ p: at(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), wide: (s1 - s0) * M, lo, hi, door: base !== 'window' && base !== 'slit' }); } }
  return windAlong(face.poly.map((q) => at(q[0], q[1])), { ...opts, gaps });
}
// …for an item of the plan: what changes in it, or null where there is no room. p: where it should start, in squares
export function followWalls(floor, type, M, item, p) {
  const face = floor._faces?.rooms.find((f) => f.roomId && inside(p, f.poly)); if (item.kind !== WINDING || !face) return null;
  const e = item.d3 || {}, room = floor.rooms.find((r) => r.id === face.roomId), F = fitStairs(floor, face, M, (x, y) => [x * M, y * M], { near: [p[0] * M, p[1] * M], H: highOver(floor, room, type), tw: e.tw, far: e.fr, cw: e.cw });
  return F && { x: r3(F.x / M), y: r3(F.z / M), w: r3(F.w / M), h: r3(F.d / M), rot: 0, d3: { ...e, wy: F.wy } };
}
const r3 = (n) => Math.round(n * 1000) / 1000;
const inside = (p, pts) => { let on = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) on = !on; } return on; };
