// Where one can stand at the water's edge near a town that has no dock to fish from, the nearest to its middle first.
//   box, solid: what the town is (see sites.js) · wet(x, y): is there water? (asked for the same 3 m squares that ways are found by) · fresh(x, y): is it a lake's?
//   → { water: 'sea' | 'river', spots: [[x, y, face]…] } or null
const OUT = 45, CELL = 3, { hypot, round, atan2, max, sqrt } = Math, r1 = (v) => round(v * 10) / 10;
export function shoreOf({ box, solid }, wet, fresh = () => false) {
  const [x0, y0, x1, y1] = [box[0] - OUT, box[1] - OUT, box[2] + OUT, box[3] + OUT], mx = (box[0] + box[2]) / 2, my = (box[1] + box[3]) / 2, step = CELL * max(1, round(sqrt(((x1 - x0) * (y1 - y0)) / 12000) / CELL)), found = [];
  for (let x = round(x0 / CELL) * CELL; x <= x1; x += step) for (let y = round(y0 / CELL) * CELL; y <= y1; y += step) {
    if (wet(x, y)) continue; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (wet(x + u * CELL, y + v * CELL) && wet(x + u * CELL * 2, y + v * CELL * 2)) { found.push({ x, y, u, v, d: hypot(x - mx, y - my) }); break; }
  }
  const clear = found.filter((q) => solid.every((s) => hypot(s.x - q.x, s.y - q.y) > (s.r || hypot(s.w, s.d) / 2) + 1)).sort((a, b) => a.d - b.d); if (!clear.length) return null; const first = clear[0], at = [first.x + first.u * CELL * 1.5, first.y + first.v * CELL * 1.5], spots = [];
  for (const q of clear) { if (spots.length > 5) break; if (hypot(q.x - first.x, q.y - first.y) > 60 || spots.some((s) => hypot(s[0] - q.x, s[1] - q.y) < 5)) continue; spots.push([r1(q.x + q.u * 1.2), r1(q.y + q.v * 1.2), round(atan2(q.u, q.v) * 100) / 100]); }
  return { water: fresh(...at) ? 'river' : 'sea', spots };
}
