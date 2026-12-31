import { inPoly } from './floorplanGeom';
import { ROAD_STYLES, isArea, isRing, movedPoint, neatRoad, onRoad, onlyWays, pulledPoint, roadBends, simplify } from './roadPath';

// How roads hang together. Two roads are joined where both have a point at the very same spot: nothing else is kept, so a
// joint survives backups, copies and older versions. Here is what finds, makes and moves such joints, turns a crossing
// into a roundabout, and finds what is enclosed by roads.
const SAME = 2e-4, { hypot, min, max, abs, PI } = Math; // (map units)
const listOf = (r) => { if (Array.isArray(r?.points)) return r.points; try { const p = JSON.parse(r?.points || '[]'); return Array.isArray(p) ? p : []; } catch { return []; } };
const straightOf = (r) => !!ROAD_STYLES[r?.style]?.straight, there = (a, b, by = SAME) => hypot(a[0] - b[0], a[1] - b[1]) < by;
export const pointsOf = listOf;
const lines = (roads) => (roads || []).filter((r) => !isArea(r)); // (roads are joined to roads, and walls to walls: whoever asks gives only one of the two)

// The nearest place on a road: { d, i, t, at }, on the way from point i to the next
export function nearestOn(r, p) {
  const way = roadBends(listOf(r), straightOf(r)), n = way.out ? 14 : 1; let best = null;
  for (let i = 0; i < way.pts.length - 1; i++) { let a = way.pts[i]; for (let k = 1; k <= n; k++) {
    const b = k === n ? way.pts[i + 1] : onRoad(way, i, k / n), x = b[0] - a[0], y = b[1] - a[1], s = max(0, min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))), d = hypot(p[0] - a[0] - x * s, p[1] - a[1] - y * s);
    if (!best || d < best.d) best = { d, i, t: (k - 1 + s) / n }; a = b;
  } }
  if (!best) return null; let w = 0.5 / n, far = (t) => { const q = onRoad(way, best.i, t); return hypot(q[0] - p[0], q[1] - p[1]); }; best.d = far(best.t);
  for (let k = 0; k < 40; k++) { let any = false; for (const t of [best.t - w, best.t + w]) if (t >= 0 && t <= 1 && far(t) < best.d) { best.t = t; best.d = far(t); any = true; } if (!any) w /= 2; }
  return { ...best, at: onRoad(way, best.i, best.t) };
}

// Where a point being drawn or moved should go: onto a place, a point of a road, or else anywhere on a road; null when none is within `radius`.
//   skip: ids of roads that move along with it · more: other spots that count, like pins and the start of the road being drawn
export function snapRoad(roads, p, radius, { skip = [], more = [] } = {}) {
  let best = null, bd = radius; const take = (q, by = 1) => { const d = hypot(q[0] - p[0], q[1] - p[1]) * by; if (d < bd) { bd = d; best = [q[0], q[1]]; } };
  for (const q of more) take(q, 0.8); const ways = lines(roads).filter((r) => !skip.includes(r.id)); for (const r of ways) for (const q of listOf(r)) take(q);
  if (best) return best; for (const r of ways) { const q = nearestOn(r, p); if (q && q.d < bd) { bd = q.d; best = q.at; } } return best;
}

// Every road that has a point there: [{ id, at: [which of its points] }]
export const jointAt = (roads, p) => lines(roads).map((r) => ({ id: r.id, at: listOf(r).flatMap((q, i) => (there(q, p) ? [i] : [])) })).filter((j) => j.at.length);
// The joint moved to another spot, on all of its roads → [{ id, points }]
export const moveJoint = (roads, joint, to) => joint.map((j) => { const r = roads.find((q) => q.id === j.id); return { id: j.id, points: listOf(r).map((q, i) => (j.at.includes(i) ? movedPoint(q, to) : q)) }; });
// The first and the last point of a ring are one.
export const ringMoved = (pts, i, to) => { const both = isRing(pts) && (i === 0 || i === pts.length - 1); return pts.map((q, k) => (k === i || (both && (k === 0 || k === pts.length - 1)) ? movedPoint(q, to) : q)); };
export const ringWithout = (pts, i) => { if (!isRing(pts)) return pts.filter((_, k) => k !== i); const left = pts.slice(0, -1).filter((_, k) => k !== i % (pts.length - 1)); return left.length > 2 ? [...left, [...left[0]]] : left; };

// A road that was drawn onto others: those get a point at the same spot, so that they are joined → [{ id, points }]
export function joinedBy(roads, points, own = null) {
  const out = new Map();
  for (const p of points) for (const r of lines(roads)) {
    if (r.id === own) continue; const now = { ...r, points: out.get(r.id) || listOf(r) }; if (now.points.some((q) => there(q, p))) continue;
    const q = nearestOn(now, p); if (!q || q.d > SAME) continue; const i = q.i + 1; out.set(r.id, [...now.points.slice(0, i), pulledPoint(now.points, i, [p[0], p[1]], straightOf(r)), ...now.points.slice(i)]);
  }
  return [...out].map(([id, pts]) => ({ id, points: neatRoad(pts) }));
}

// A roundabout of radius r about c. The roads that cross it end on it from now on.
//   → { ring: its points, changed: [{ id, points }], made: [{ from: the road it was cut from, points }] }
export function roundabout(roads, c, r) {
  const changed = [], made = [], ends = [], off = (p) => hypot(p[0] - c[0], p[1] - c[1]) - r, EACH = 24;
  for (const road of onlyWays(roads)) {
    if (road.style === 'sea') continue; const pts = listOf(road), way = roadBends(pts, straightOf(road)), n = way.pts.length; if (n < 2) continue; const own = way.pts.map((q) => pts.find((p) => there(p, q, 1e-9)) || q);
    const parts = []; let part = off(way.pts[0]) > 0 ? [own[0]] : null, cut = 0;
    for (let i = 0; i < n - 1; i++) {
      let before = off(way.pts[i]);
      for (let k = 1; k <= EACH; k++) {
        const now = off(onRoad(way, i, k / EACH)); if (before > 0 !== now > 0) {
          let lo = (k - 1) / EACH, hi = k / EACH; for (let q = 0; q < 44; q++) { const m = (lo + hi) / 2; if (off(onRoad(way, i, m)) > 0 === before > 0) lo = m; else hi = m; }
          const at = onRoad(way, i, (lo + hi) / 2); cut++; ends.push(at); if (part) { part.push(at); parts.push(part); part = null; } else part = [at];
        } before = now;
      }
      if (part) part.push(own[i + 1]);
    }
    if (part) parts.push(part); if (!cut) continue; // (it passes by, or lies wholly inside)
    if (way.ring && parts.length > 1 && off(way.pts[0]) > 0) { const last = parts.pop(); parts[0] = [...last, ...parts[0].slice(1)]; } // a ring that starts outside
    const long = parts.map((l) => l.filter((q, i) => !i || !there(q, l[i - 1]))).filter((l) => l.length > 1 && l.reduce((s, q, i) => s + (i ? hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0), 0) > r * 0.04);
    if (!long.length) continue; long.sort((a, b) => b.length - a.length); long.forEach((l, i) => (i ? made.push({ from: road.id, points: neatRoad(l) }) : changed.push({ id: road.id, points: neatRoad(l) })));
  }
  const turn = (p) => Math.atan2(p[1] - c[1], p[0] - c[0]), kept = []; for (const p of neatRoad(ends)) if (!kept.some((q) => there(p, q))) kept.push(p); const STEP = PI / 4, start = kept.length ? turn(kept[0]) : 0, near = (a, b) => abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  for (let k = 0; k < 8; k++) { const a = start + k * STEP; if (!kept.some((p) => near(turn(p), a) < STEP * 0.45)) kept.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); }
  const ring = neatRoad(kept.sort((a, b) => turn(a) - turn(b)).map((p) => [p[0], p[1], 1])); return { ring: [...ring, [...ring[0]]], changed, made };
}

// ── what roads enclose ──
const sizeOf = (l) => abs(l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
export const areaSize = sizeOf;
const boxOf = (l) => l.reduce((b, p) => [min(b[0], p[0]), min(b[1], p[1]), max(b[2], p[0]), max(b[3], p[1])], [Infinity, Infinity, -Infinity, -Infinity]);
// The outline of the smallest patch about `at` that roads run round, along the middle of those roads; null when it is open.
//   gap: how far short of another road one may end and still count as reaching it
export function enclosed(roads, at, gap = 0) {
  const lines = []; for (const r of onlyWays(roads)) { if (r.style === 'sea') continue; const way = roadBends(listOf(r), straightOf(r)), l = way.pts.slice(0, 1); for (let i = 0; i < way.pts.length - 1; i++) { if (way.out) for (let k = 1; k < 12; k++) l.push(onRoad(way, i, k / 12)); l.push(way.pts[i + 1]); } if (l.length > 1) lines.push(l); }
  let segs = lines.flatMap((l) => l.slice(1).map((b, i) => ({ a: l[i], b, cuts: [] }))); if (segs.length < 3 || segs.length > 60000) return null;
  // pieces near each other are found by the squares they run through
  const all = boxOf(segs.flatMap((s) => [s.a, s.b])), side = max(1e-9, hypot(all[2] - all[0], all[3] - all[1]) / min(220, max(4, Math.sqrt(segs.length) * 2))), squares = new Map();
  const over = (a, b, pad, f) => { for (let x = Math.floor((min(a[0], b[0]) - pad) / side); x <= Math.floor((max(a[0], b[0]) + pad) / side); x++) for (let y = Math.floor((min(a[1], b[1]) - pad) / side); y <= Math.floor((max(a[1], b[1]) + pad) / side); y++) f(`${x},${y}`); };
  segs.forEach((s, i) => over(s.a, s.b, 0, (k) => { if (!squares.has(k)) squares.set(k, []); squares.get(k).push(i); }));
  if (gap > 0) for (const l of lines) for (const p of [l[0], l[l.length - 1]]) { // ends that stop just short
    let best = null, hit = new Set(); over(p, p, gap, (k) => (squares.get(k) || []).forEach((i) => hit.add(i))); for (const i of hit) { const { a, b } = segs[i]; if (there(a, p, 1e-9) || there(b, p, 1e-9)) continue; const x = b[0] - a[0], y = b[1] - a[1], t = max(0, min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))), q = [a[0] + x * t, a[1] + y * t], d = hypot(q[0] - p[0], q[1] - p[1]); if (l.includes(a) && l.includes(b) && abs(l.indexOf(a) - l.indexOf(p)) < 14 && l.length > 14) continue; if (d < gap && (!best || d < best.d)) best = { d, i, t, q }; }
    if (best && best.d > 1e-9) { segs[best.i].cuts.push([best.t, best.q]); segs.push({ a: p, b: best.q, cuts: [] }); }
  }
  for (const list of squares.values()) for (let m = 0; m < list.length; m++) for (let n = m + 1; n < list.length; n++) {
    const s = segs[list[m]], q = segs[list[n]], [x1, y1] = s.a, ax = s.b[0] - x1, ay = s.b[1] - y1, [x3, y3] = q.a, bx = q.b[0] - x3, by = q.b[1] - y3, den = ax * by - ay * bx; if (abs(den) < 1e-15) continue;
    const t = ((x3 - x1) * by - (y3 - y1) * bx) / den, u = ((x3 - x1) * ay - (y3 - y1) * ax) / den; if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) continue; const p = [x1 + ax * t, y1 + ay * t]; s.cuts.push([t, p]); q.cuts.push([u, p]);
  }
  const ids = new Map(), spots = [], ways = [], grain = SAME / 2, idOf = (p) => { const x = Math.round(p[0] / grain), y = Math.round(p[1] / grain); for (const i of [0, -1, 1]) for (const j of [0, -1, 1]) { const k = ids.get(`${x + i},${y + j}`); if (k !== undefined) return k; } spots.push(p); ways.push(new Set()); ids.set(`${x},${y}`, spots.length - 1); return spots.length - 1; };
  for (const s of segs) { let was = idOf(s.a); for (const [, p] of [...s.cuts.sort((a, b) => a[0] - b[0]), [1, s.b]]) { const now = idOf(p); if (now !== was) { ways[was].add(now); ways[now].add(was); was = now; } } }
  const loose = ways.flatMap((w, i) => (w.size === 1 ? [i] : [])); while (loose.length) { const i = loose.pop(); for (const j of ways[i]) { ways[j].delete(i); if (ways[j].size === 1) loose.push(j); } ways[i].clear(); } // (blind alleys enclose nothing)
  const round = ways.map((w, i) => [...w].sort((a, b) => Math.atan2(spots[a][1] - spots[i][1], spots[a][0] - spots[i][0]) - Math.atan2(spots[b][1] - spots[i][1], spots[b][0] - spots[i][0]))), gone = new Set(); let best = null;
  for (let i = 0; i < spots.length; i++) for (const j of round[i]) {
    if (gone.has(`${i},${j}`)) continue; const l = []; let a = i, b = j; for (let g = 0; g < 200000 && !gone.has(`${a},${b}`); g++) { gone.add(`${a},${b}`); l.push(spots[a]); const w = round[b]; const next = w[(w.indexOf(a) + w.length - 1) % w.length]; a = b; b = next; }
    if (l.length < 3 || !inPoly(at, l)) continue; const size = sizeOf(l); if (size > 1e-12 && (!best || size < best.size)) best = { size, l };
  }
  if (!best) return null; const l = best.l, half = Math.floor(l.length / 2), tol = Math.sqrt(best.size) * 0.0015; return neatRoad([...simplify(l.slice(0, half + 1), tol).slice(0, -1), ...simplify([...l.slice(half), l[0]], tol).slice(0, -1)]);
}
// A spot well inside an outline
export function insideOf(l) {
  const [x0, y0, x1, y1] = boxOf(l); let best = null; const near = (p) => l.reduce((m, a, i) => { const b = l[(i + 1) % l.length], x = b[0] - a[0], y = b[1] - a[1], t = max(0, min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return min(m, hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t)); }, Infinity);
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) { const p = [x0 + ((x1 - x0) * i) / 16, y0 + ((y1 - y0) * j) / 16]; if (!inPoly(p, l)) continue; const d = near(p); if (!best || d > best.d) best = { d, p }; } return best?.p || null;
}
// Squares keep to their roads: when those are moved, so are the edges → [{ id, points }], only those that change
export function followed(before, after) {
  const out = []; for (const s of before.filter(isArea)) {
    const l = listOf(s); if (l.length < 3 || !after.some((r) => r.id === s.id)) continue; const [x0, y0, x1, y1] = boxOf(l), px = (x1 - x0) * 1.5, py = (y1 - y0) * 1.5, about = (list) => onlyWays(list).filter((r) => { const b = boxOf(listOf(r)); return b[0] < x1 + px && b[2] > x0 - px && b[1] < y1 + py && b[3] > y0 - py; });
    const was = about(before), now = about(after); if (JSON.stringify(was.map((r) => [r.id, listOf(r)])) === JSON.stringify(now.map((r) => [r.id, listOf(r)]))) continue;
    const at = insideOf(l), size = sizeOf(l), gap = Math.sqrt(size) * 0.05, a = at && enclosed(was, at, gap); if (!a || abs(sizeOf(a) / size - 1) > 0.05) continue; const b = enclosed(now, at, gap); if (b && sizeOf(b) > size * 0.2 && sizeOf(b) < size * 5) out.push({ id: s.id, points: b });
  } return out;
}
