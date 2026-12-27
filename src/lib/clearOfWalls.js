// Keeping furniture out of walls. Where a piece would go into one, this finds the nearest place where it doesn't:
// flat against the wall, or in the corner. It is worked out exactly, from the shape of the piece and of every wall near it.
//   parts: the piece as one or more shapes without hollows, [[x, z] …] about its middle, already turned
//   walls: [{ p, q, half }], pieces of straight wall from p to q, `half` as thick as they are to each side
const EPS = 1e-6, GAP = 0.002; // left between a piece and a wall
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], cross = (a, b) => a[0] * b[1] - a[1] * b[0];

// round a set of points, the way the numbers go up
function hull(pts) {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => { const out = []; for (const p of list) { while (out.length > 1 && cross(sub(out[out.length - 1], out[out.length - 2]), sub(p, out[out.length - 1])) <= 1e-9) out.pop(); out.push(p); } out.pop(); return out; };
  return s.length < 3 ? s : [...half(s), ...half([...s].reverse())];
}
// a piece of wall as a shape, thick to both sides. Its ends go on for half as much, so corners are filled
const slab = ({ p, q, half }) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, d = [((q[0] - p[0]) / l) * half, ((q[1] - p[1]) / l) * half], n = [-d[1], d[0]]; return [[p[0] - d[0] + n[0], p[1] - d[1] + n[1]], [p[0] - d[0] - n[0], p[1] - d[1] - n[1]], [q[0] + d[0] + n[0], q[1] + d[1] + n[1]], [q[0] + d[0] - n[0], q[1] + d[1] - n[1]]]; };
const reachOf = (parts) => Math.max(...parts.flat().map((p) => Math.hypot(p[0], p[1])));
const farFrom = (x, y, { p, q }) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / l)) : 0; return Math.hypot(x - p[0] - dx * t, y - p[1] - dy * t); };
// how deep a point is in a shape (0 outside it)
const depth = (x, y, H) => { let d = Infinity; for (const e of H) { const k = e.nx * x + e.ny * y - e.c; if (k <= EPS) return 0; if (k < d) d = k; } return d; };
// Everywhere the middle of the piece can't be: for each of its parts and each wall, the shape they make together
function shut(parts, walls, more) {
  const out = []; for (const w of walls) { const S = slab({ ...w, half: w.half + more }); for (const part of parts) {
    const pts = hull(S.flatMap((s) => part.map((p) => [s[0] - p[0], s[1] - p[1]]))); if (pts.length < 3) continue;
    out.push(pts.map((a, i) => { const b = pts[(i + 1) % pts.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; return { a, b, nx, ny, c: nx * a[0] + ny * a[1] }; })); // n points in
  } } return out;
}
const meets = (a, b, c, d) => { const r = sub(b, a), s = sub(d, c), k = cross(r, s); if (Math.abs(k) < 1e-12) return null; const t = cross(sub(c, a), s) / k, u = cross(sub(c, a), r) / k; return t > -EPS && t < 1 + EPS && u > -EPS && u < 1 + EPS ? [a[0] + r[0] * t, a[1] + r[1] * t] : null; };

// How far a piece at (x, y) goes into the walls: 0 where it is clear of them. bare: the walls as thin lines, so more than 0 is through one
export function inWalls(x, y, parts, walls, { bare = false } = {}) {
  const R = reachOf(parts); let deep = 0; const near = walls.filter((w) => farFrom(x, y, w) < R + w.half + 0.01).map((w) => (bare ? { ...w, half: 0.0005 } : w)); for (const H of shut(parts, near, 0)) deep = Math.max(deep, depth(x, y, H)); return deep;
}
// The nearest place to (x, y) where it is clear of the walls, or null when there is none within `far`.
//   from: a point on the side of the walls it should be on, or its own middle · ok(x, y): a place it may be
export function clearSpot(x, y, parts, walls, { far = null, from = null, gap: more0 = GAP, slack = GAP * 0.25, ok = () => true } = {}) {
  const body = bodiesOf(parts), R = reachOf(parts), most = far ?? R * 1.6 + 0.4, near = walls.filter((w) => farFrom(x, y, w) < R + w.half + most), shapes = shut(parts, near, more0), hit = (px, py) => shapes.some((H) => depth(px, py, H) > slack) || body.some(([a, b], i) => i && near.some((w) => meets([px + a, py + b], [px + body[i - 1][0], py + body[i - 1][1]], w.p, w.q))); // (nor may a wall run just between two of its parts)
  const at = sideOf(x, y, from, near), sees = (p) => body.some(([a, b]) => { const to = [p[0] + a, p[1] + b]; return !near.some((w) => meets(at, to, w.p, w.q)); }); if (!hit(x, y) && ok(x, y) && ((!from && parts.length === 1) || sees([x, y]))) return [x, y];
  const list = [], edges = [];
  for (const H of shapes) for (const e of H) { const t = Math.max(0, Math.min(1, ((x - e.a[0]) * (e.b[0] - e.a[0]) + (y - e.a[1]) * (e.b[1] - e.a[1])) / ((e.b[0] - e.a[0]) ** 2 + (e.b[1] - e.a[1]) ** 2 || 1))), p = [e.a[0] + (e.b[0] - e.a[0]) * t, e.a[1] + (e.b[1] - e.a[1]) * t], d = gap(p, [x, y]); if (d > most) continue; edges.push({ e, H, d }); list.push({ p, d }); }
  const good = (c) => !hit(c.p[0], c.p[1]) && sees(c.p) && ok(c.p[0], c.p[1]), nearest = (all) => { all.sort((a, b) => a.d - b.d); return all.find(good) || null; };
  let best = nearest(list); edges.sort((a, b) => a.d - b.d); const top = best ? best.d : most, use = edges.filter((q) => q.d < top).slice(0, 700), more = []; // and where the edges of two of them cross: in corners
  for (let i = 0; i < use.length; i++) for (let j = 0; j < i; j++) { if (use[i].H === use[j].H) continue; const p = meets(use[i].e.a, use[i].e.b, use[j].e.a, use[j].e.b); if (!p) continue; const d = gap(p, [x, y]); if (d < top) more.push({ p, d }); }
  best = nearest(more) || best; return best && best.p;
}
// Places in the piece itself, from its middle: the middle of stairs with a corner may be beside them, even past a wall
export const bodiesOf = (parts) => (parts.length === 1 ? [[0, 0]] : parts.map((q) => [q.reduce((a, p) => a + p[0], 0) / q.length, q.reduce((a, p) => a + p[1], 0) / q.length]));
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// A point that is on neither side of a wall doesn't say which side is meant: a little towards where it came from, then
function sideOf(x, y, from, walls) {
  const on = (p) => walls.some((w) => farFrom(p[0], p[1], w) < 0.004); if (from && !on(from) && gap(from, [x, y]) > 1e-9) return from; if (!on([x, y])) return [x, y];
  const a = from && gap(from, [x, y]) > 1e-6 ? Math.atan2(from[1] - y, from[0] - x) : 0.7; for (const d of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 3.1]) { const p = [x + Math.cos(a + d) * 0.03, y + Math.sin(a + d) * 0.03]; if (!on(p)) return p; } return [x, y];
}
const sized = (parts, k) => parts.map((q) => q.map(([x, y]) => [x * k, y * k]));
// …and where there is no such place, because the piece is too big, where it goes into them least.
//   → { x, y, fits }
export function putClear(x, y, parts, walls, opts = {}) {
  let best = null; for (const [k, more] of [[1, 0], [0.5, 0.15], [0, 0.3]]) { const p = clearSpot(x, y, parts, k === 1 ? walls : walls.map((w) => ({ ...w, half: w.half * k })), k ? opts : { ...opts, gap: 0.0005, slack: 0.004 }), d = p && gap(p, [x, y]) + more; if (p && (!best || d < best.d)) best = { d, p }; if (best && best.d <= more + 0.1) break; } // as wide as the room itself is all right, and better than far away
  if (best) return { x: best.p[0], y: best.p[1], fits: true };
  for (const k of [0.94, 0.86, 0.76, 0.64, 0.5, 0.35, 0.2, 0.08]) { const p = clearSpot(x, y, sized(parts, k), walls, opts); if (p) return { x: p[0], y: p[1], fits: false }; }
  return { x, y, fits: false };
}

export const turned = (pts, a) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [x * c - y * s, x * s + y * c]); };
export const box = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
export const round = (w, h, n = 16) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [(Math.cos(a) * w) / 2, (Math.sin(a) * h) / 2]; });
