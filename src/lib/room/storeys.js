import { inPoly } from '@/lib/floorplanGeom';
import { isShip } from '@/lib/floorplan';
import { highOf } from './planLook';
import { roofOver } from './sharedRoof';

// How high everything in a building is, for its rooms and for the building on
// the 3D map alike. A room that has been made higher or lower takes its roof
// with it; with a storey above it, that whole storey stands higher instead.
//   → { levels, base(level): metres above the lowest storey, high(level), covered: ids of rooms with something over them, eave(room) }
export function storeysOf(plan, type) {
  const usual = highOf(type, null), drawn = plan.floors.filter((f) => (f.walls || []).length && (isShip(type) || f.level >= 0)), levels = [...new Set(drawn.map((f) => f.level))].sort((a, b) => a - b);
  const covered = new Set(), highs = new Map(), over = new Map(plan.floors.flatMap((f) => f.rooms.map((r) => [r.id, (!r.open && roofOver(f, r.id)?.host) || r]))), high1 = (r) => (over.get(r.id) || r).look?.high, own = (r) => (type !== 'cave' && !r.open && high1(r) > 0 ? high1(r) : usual); // (over: whose ceiling it is under)
  const faces = (f) => (f._faces?.rooms || []).filter((q) => q.roomId), boxOf = (q) => { const xs = q.poly.map((p) => p[0]), ys = q.poly.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  const all = plan.floors.map((f) => ({ f, faces: faces(f).map((q) => ({ q, box: boxOf(q) })) }));
  for (const { f, faces: list } of all) {
    const higher = all.filter((x) => x.f.level > f.level).flatMap((x) => x.faces);
    for (const { q, box: [x0, y0, x1, y1] } of list) {
      const near = higher.filter((h) => h.box[0] < x1 && h.box[2] > x0 && h.box[1] < y1 && h.box[3] > y0); let on = false;
      for (let i = 1; i < 12 && !on && near.length; i++) for (let j = 1; j < 12 && !on; j++) { const p = [x0 + ((x1 - x0) * i) / 12, y0 + ((y1 - y0) * j) / 12]; on = inPoly(p, q.poly) && near.some((h) => inPoly(p, h.q.poly)); }
      if (on) covered.add(q.roomId);
    }
  }
  for (const f of plan.floors) for (const r of f.rooms) if (covered.has(r.id)) highs.set(f.level, Math.max(highs.get(f.level) || usual, own(r)));
  const high = (level) => highs.get(level) || usual, base = (level) => { const i = levels.indexOf(level); if (i < 0) return level * usual; let y = 0; for (let k = 0; k < i; k++) y += high(levels[k]); return y; };
  const level = new Map(plan.floors.flatMap((f) => f.rooms.map((r) => [r.id, f.level])));
  return { levels, usual, covered, high, base, own, set: (r) => high1(r) > 0, eave: (r) => (covered.has(r.id) ? high(level.get(r.id)) : own(r)) };
}
