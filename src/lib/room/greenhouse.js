import { ShapeUtils, Vector2 } from 'three';

// Ceilings that rise above the walls (curved, A-frame, domed), and greenhouses: roofs and walls of glass in iron frames. Lengths are metres, heights are above the walls.
// Everything is drawn through `to`: { quad(part, a, b, c, d, normal), tri(part, a, b, c, normal) }
//   parts: 'glass', 'frame', 'plinth' and, for stained glass, 'st0' … 'st4'
const PI = Math.PI, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// A square bar from p to q. up: which way its `deep` side faces
//   cut: { p: [f, b], q: [f, b] } how much further each side goes at its ends, for meeting another at a corner
export function bar(to, part, p, q, wide, deep = wide, up = [0, 1, 0], cut = null) {
  const d = minus(q, p); if (Math.hypot(...d) < 0.004) return; const x = unit(d); let s = cross(x, up); if (Math.hypot(...s) < 0.05) s = cross(x, [1, 0, 0.3]); s = unit(s); const n = unit(cross(s, x));
  const more = (e, i) => (cut ? (cut[e === p ? 'p' : 'q'][i > 0 ? 0 : 1]) * i * wide * 0.5 : 0), at = (e, i, j) => [0, 1, 2].map((c) => e[c] + x[c] * more(e, i) + s[c] * i * wide * 0.5 + n[c] * j * deep * 0.5), neg = (v) => v.map((c) => -c);
  to.quad(part, at(p, -1, 1), at(p, 1, 1), at(q, 1, 1), at(q, -1, 1), n); to.quad(part, at(p, -1, -1), at(p, 1, -1), at(q, 1, -1), at(q, -1, -1), neg(n));
  to.quad(part, at(p, 1, -1), at(p, 1, 1), at(q, 1, 1), at(q, 1, -1), s); to.quad(part, at(p, -1, -1), at(p, -1, 1), at(q, -1, 1), at(q, -1, -1), neg(s));
}
const along = (to, pts, wide, deep, up) => { for (let i = 1; i < pts.length; i++) bar(to, 'frame', pts[i - 1], pts[i], wide, deep, up); };

const inRing = (x, z, r) => { let k = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) k = !k; return k; };
const toEdge = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz, t = l ? clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l, 0, 1) : 0; return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const each = (ring, f) => ring.forEach((p, i) => f(p, ring[(i + 1) % ring.length]));
// The outline in stretches from corner to corner, each divided evenly: [[x, z]…] per stretch, ends included
function stretches(ring, gap, even = false) {
  const N = ring.length, turn = (i) => { const a = ring[(i + N - 1) % N], b = ring[i], c = ring[(i + 1) % N], u = unit([b[0] - a[0], b[1] - a[1]]), v = unit([c[0] - b[0], c[1] - b[1]]); return u[0] * v[0] + u[1] * v[1] < 0.9; };
  const corners = ring.map((_, i) => i).filter(turn); if (!corners.length) corners.push(0);
  return corners.map((s, k) => {
    const end = corners[(k + 1) % corners.length], line = [ring[s]]; let i = s; do { i = (i + 1) % N; line.push(ring[i]); } while (i !== end);
    const at = [0]; for (let j = 1; j < line.length; j++) at.push(at[j - 1] + Math.hypot(line[j][0] - line[j - 1][0], line[j][1] - line[j - 1][1])); const L = at[at.length - 1], n = even ? 2 * Math.max(1, Math.round(L / gap / 2)) : Math.max(1, Math.round(L / gap));
    return Array.from({ length: n + 1 }, (_, q) => { const d = (L * q) / n; let j = 1; while (j < line.length - 1 && at[j] < d) j++; const t = at[j] - at[j - 1] ? (d - at[j - 1]) / (at[j] - at[j - 1]) : 0; return [lerp(line[j - 1][0], line[j][0], t), lerp(line[j - 1][1], line[j][1], t)]; });
  });
}

// The shape of a roof or ceiling over an outline.
//   ring: [[x, z]…] · kind: 'vault' (a half barrel) | 'gable' (an A-frame) | 'dome' | 'crystal' (a barrel with a dome in the middle) · rise: metres, 0 for the usual
//   → { kind, rise, up(x, z): how far above the walls, … }
//   way: which way its ridge runs, for one that must match another · turned: across the room instead of along it
export function roofCurve(points, kind, rise = 0, { way = null, turned = false } = {}) {
  const ring = points.filter((p, i) => { const q = points[(i + 1) % points.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3; }); if (ring.length < 3) return null;
  let far = 0, dir = [1, 0]; each(ring, (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > far + 0.01) { far = l; dir = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; } });
  let side = [-dir[1], dir[0]]; const reach = (d) => { let a = Infinity, b = -Infinity; for (const [x, z] of ring) { const v = x * d[0] + z * d[1]; a = Math.min(a, v); b = Math.max(b, v); } return [a, b]; };
  let [u0, u1] = reach(dir), [v0, v1] = reach(side); if (way) { dir = way; side = [-dir[1], dir[0]]; [u0, u1] = reach(dir); [v0, v1] = reach(side); } else if (v1 - v0 > u1 - u0 + 0.05 !== turned) { [dir, side] = [side, dir]; [u0, u1, v0, v1] = [v0, v1, u0, u1]; }
  const half = (v1 - v0) / 2, vm = (v0 + v1) / 2, um = (u0 + u1) / 2, at = (u, v) => [dir[0] * u + side[0] * v, dir[1] * u + side[1] * v], uv = (x, z) => [x * dir[0] + z * dir[1], x * side[0] + z * side[1]], peaked = kind === 'gable', up0 = rise > 0 ? rise : peaked ? clamp(half * 0.75, 0.6, 5) : clamp(half * 0.68, 0.7, 5);
  const base = { ring, dir, side, half, vm, um, u0, u1, v0, v1, at, uv, rise: up0, peak: up0 }, barrel = peaked ? (v) => up0 * Math.max(0, 1 - Math.abs(v - vm) / half) : (v) => up0 * Math.sqrt(Math.max(0, 1 - ((v - vm) / half) ** 2)), vault = { ...base, kind: peaked ? 'gable' : 'vault', barrel, up: (x, z) => barrel(uv(x, z)[1]) };
  if (kind === 'dome') {
    let sx = 0, sz = 0, area = 0; each(ring, (p, q) => { const k = p[0] * q[1] - q[0] * p[1]; area += k; sx += (p[0] + q[0]) * k; sz += (p[1] + q[1]) * k; });
    const c = [sx / (3 * area), sz / (3 * area)], sees = Number.isFinite(c[0]) && (() => { let sign = 0, ok = true; each(ring, (p, q) => { const k = (p[0] - c[0]) * (q[1] - c[1]) - (q[0] - c[0]) * (p[1] - c[1]); if (Math.abs(k) < 1e-6) return; if (sign && Math.sign(k) !== sign) ok = false; sign ||= Math.sign(k); }); return ok; })();
    if (sees) return { ...base, kind: 'dome', c, up: (x, z) => { const dx = x - c[0], dz = z - c[1], d = Math.hypot(dx, dz); if (d < 1e-4) return up0; let e = Infinity; each(ring, (p, q) => { const ex = q[0] - p[0], ez = q[1] - p[1], k = dx * ez - dz * ex; if (Math.abs(k) < 1e-9) return; const t = ((p[0] - c[0]) * ez - (p[1] - c[1]) * ex) / k, s = ((p[0] - c[0]) * dz - (p[1] - c[1]) * dx) / k; if (t > 0 && s >= -1e-4 && s <= 1.0001) e = Math.min(e, t); }); return up0 * Math.sqrt(Math.max(0, 1 - (1 / e) ** 2)); } };
    return vault; // an outline that bends round a corner has no one middle for a dome
  }
  if (kind === 'crystal') {
    const c = at(um, vm); let d = Infinity; each(ring, (p, q) => { d = Math.min(d, toEdge(c[0], c[1], p, q)); }); const R = Math.min(half * 0.7, d * 0.92); if (!inRing(c[0], c[1], ring) || R < 0.8) return vault;
    const foot = barrel(vm + R), k = clamp(up0 / half, 0.75, 1.15), dome = (r) => foot + k * Math.sqrt(Math.max(0, R * R - r * r)), over = (x, z) => { const r = Math.hypot(x - c[0], z - c[1]); return r < R && dome(r) > barrel(uv(x, z)[1]); };
    return { ...base, kind: 'crystal', peak: dome(0), barrel, c, R, dome, over, up: (x, z) => { const r = Math.hypot(x - c[0], z - c[1]), b = barrel(uv(x, z)[1]); return r < R ? Math.max(b, dome(r)) : b; } };
  }
  return vault;
}

// Where a line runs inside the outline: side·p = v → [[from, to]…] along dir
function cuts(rings, dir, side, v) {
  const out = [], list = []; for (const r of rings) each(r, (p, q) => { const a = p[0] * side[0] + p[1] * side[1] - v, b = q[0] * side[0] + q[1] * side[1] - v; if (a > 0 === b > 0) return; const t = a / (a - b); list.push(lerp(p[0], q[0], t) * dir[0] + lerp(p[1], q[1], t) * dir[1]); });
  list.sort((a, b) => a - b); for (let i = 1; i < list.length; i += 2) if (list[i] - list[i - 1] > 0.03) out.push([list[i - 1], list[i]]); return out;
}
// The part of an outline inside a box of (u, v)
function clip(poly, u0, u1, v0, v1) {
  for (const [i, k, s] of [[0, u0, 1], [0, u1, -1], [1, v0, 1], [1, v1, -1]]) { const out = []; poly.forEach((p, j) => { const q = poly[(j + 1) % poly.length], a = (p[i] - k) * s, b = (q[i] - k) * s; if (a >= 0) out.push(p); if (a >= 0 !== b >= 0) { const t = a / (a - b); out.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]); } }); poly = out; if (poly.length < 3) return []; }
  return poly;
}

// Where to divide a roof from one side to the other: closer where it bends most, and always at the ridge
const across = (C, m) => Array.from({ length: m + 1 }, (_, j) => (C.kind === 'gable' ? lerp(C.v0, C.v1, j / m) : C.vm - C.half * Math.cos((j / m) * PI)));
// The bar across an A-frame below its ridge, and the post on it
function collar(to, C, u, high, part, size, deep = size) {
  const t = 0.56, h = C.rise * (1 - t), at = (v, y) => { const [x, z] = C.at(u, v); return [x, high + y, z]; }; bar(to, part, at(C.vm - C.half * t, h), at(C.vm + C.half * t, h), size, deep); bar(to, part, at(C.vm, h), at(C.vm, C.rise), size * 0.85);
  if (C.half > 2.6) for (const s of [-1, 1]) bar(to, part, at(C.vm + s * 0.05, h), at(C.vm + s * C.half * t * 0.5, C.rise * (1 - t * 0.5)), size * 0.7);
}

// ── ceilings that aren't glass ──
// Where one is divided from side to side: it is flat from each fold to the next, so whatever meets it must be too
const folds = (C, coarse = false) => across(C, C.kind === 'gable' ? 2 : coarse === 'some' ? 24 : coarse ? 8 : 36); // (coarse: for seeing from far away; 'some': from not so far)
// How far along the line from A to B it folds, 0 to 1
export function foldsAlong(C, A, B, coarse = false) { if (!C?.barrel) return []; const a = C.uv(...A)[1], b = C.uv(...B)[1]; return Math.abs(b - a) < 1e-6 ? [] : folds(C, coarse).map((v) => (v - a) / (b - a)).filter((t) => t > 1e-6 && t < 1 - 1e-6).sort((p, q) => p - q); }
// The outline divided no wider than this, through every point it has: evenly from corner to corner would cut across a round wall, and the sky shows between them
const rimOf = (ring, gap) => ring.flatMap((p, i) => { const q = ring[(i + 1) % ring.length], k = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / gap - 0.01)); return Array.from({ length: k }, (_, j) => [lerp(p[0], q[0], j / k), lerp(p[1], q[1], j / k)]); });
// Their surface. to: (part, a, b, c, normal, na, nb, nc) · side: 1 seen from above, −1 from below · less(triangles): what is left of them round the rooms that stand inside this one
export function buildShell(to, part, C, high, { less = null, side = -1, coarse = false } = {}) {
  const n3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [(x / l) * side, (y / l) * side, (z / l) * side]; };
  if (C.kind === 'dome') {
    const rim = coarse ? stretches(C.ring, coarse === 'some' ? 0.7 : 1.6).flatMap((s) => s.slice(0, -1)) : rimOf(C.ring, 0.4), n = rim.length, m = coarse === 'some' ? 11 : coarse ? 5 : 16, P = Array.from({ length: m + 1 }, (_, j) => { const t = Math.sin((j / m) * PI * 0.5); return rim.map((p) => [lerp(C.c[0], p[0], t), high + C.rise * Math.sqrt(Math.max(0, 1 - t * t)), lerp(C.c[1], p[1], t)]); });
    const N = P.map((row, j) => row.map((p, i) => { if (!j) return n3(0, 1, 0); const down = minus(P[Math.min(m, j + 1)][i], P[j - 1][i]), round = minus(row[(i + 1) % n], row[(i + n - 1) % n]), q = cross(down, round); return q[1] < 0 ? n3(-q[0], -q[1], -q[2]) : n3(...q); }));
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, f = N[j + 1][i]; to(part, P[j][i], P[j + 1][i], P[j + 1][k], f, N[j][i], N[j + 1][i], N[j + 1][k]); if (j) to(part, P[j][i], P[j + 1][k], P[j][k], f, N[j][i], N[j + 1][k], N[j][k]); }
    return;
  }
  const V = folds(C, coarse), m = V.length - 1, poly = C.ring.map((p) => C.uv(...p));
  const slope = (v, by) => { const w = (v - C.vm) / C.half, k = C.kind === 'gable' ? (by < C.vm ? 1 : -1) * (C.rise / C.half) : (-C.rise * w) / (C.half * Math.sqrt(Math.max(0.002, 1 - w * w))); return n3(-k * C.side[0], 1, -k * C.side[1]); };
  const over = side < 0 ? 0.001 : 0; // seen from below each strip runs on a hair past the fold, straight on and so above the next one: no hairline of sky opens between them
  for (let j = 0; j < m; j++) {
    const mid = (V[j] + V[j + 1]) / 2, list = clip(poly, C.u0 - 0.01, C.u1 + 0.01, j ? V[j] - over : V[j] - 0.01, j === m - 1 ? V[j + 1] + 0.01 : V[j + 1] + over), tall = (v) => (v < V[0] || v > V[m] ? C.barrel(v) : lerp(C.barrel(V[j]), C.barrel(V[j + 1]), (v - V[j]) / (V[j + 1] - V[j]))); if (list.length < 3) continue; const flat = ShapeUtils.triangulateShape(list.map((q) => new Vector2(...q)), []);
    if (less) { const y0 = C.barrel(V[j]), y1 = C.barrel(V[j + 1]), f = slope(mid, mid); for (const t of less(flat.map((t) => t.map((i) => { const [x, z] = C.at(...list[i]); return [x, 0, z]; })))) { const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cz = (t[0][2] + t[1][2] + t[2][2]) / 3, q3 = t.map(([x, , z]) => { const l = Math.hypot(x - cx, z - cz) || 1; return [x + ((x - cx) / l) * 0.002, 0, z + ((z - cz) / l) * 0.002]; }); /* (each a hair over the next, or specks show between them) */ const v = q3.map(([x, , z]) => C.uv(x, z)[1]), [a, b, c] = q3.map(([x, , z], i) => [x, high + lerp(y0, y1, (v[i] - V[j]) / (V[j + 1] - V[j])), z]); to(part, a, b, c, f, ...v.map((q) => slope(q, mid))); } continue; }
    const P = list.map((q) => { const [x, z] = C.at(...q); return [x, high + tall(q[1]), z]; }), N = list.map((q) => slope(q[1], mid)), f = slope(mid, mid);
    for (const [x, y, z] of flat) to(part, P[x], P[y], P[z], f, N[x], N[y], N[z]);
  }
}
// Beams that follow it. to: as for bars · arches: how far apart those across are, metres · along: the same for those lengthwise (0 for none) · trusses: how far apart the braced frames of an A-frame are
export function buildRibs(to, part, C, high, { holes = [], arches = 1.2, along: rows = 0, wide = 0.14, deep = 0.2, trusses = 0, ridge = true } = {}) {
  const line = (pts, w = wide, d = deep) => { for (let i = 1; i < pts.length; i++) { const x = minus(pts[i].p, pts[i - 1].p), n = unit([0, 1, 2].map((c) => pts[i].n[c] + pts[i - 1].n[c])); bar(to, part, pts[i - 1].p.map((v, c) => v - x[c] * 0.02), pts[i].p.map((v, c) => v + x[c] * 0.02), w, d, n); } };
  if (C.kind === 'dome') {
    const at = (p, t, k = deep / 2) => { const y = C.rise * Math.sqrt(Math.max(0, 1 - t * t)), dx = p[0] - C.c[0], dz = p[1] - C.c[1], R = Math.hypot(dx, dz) || 1, n = unit([(dx / R) * t * C.rise, Math.sqrt(Math.max(0, 1 - t * t)) * R, (dz / R) * t * C.rise]); return { p: [C.c[0] + dx * t - n[0] * k, high + y - n[1] * k, C.c[1] + dz * t - n[2] * k], n }; }, rim = stretches(C.ring, arches * 1.5).flatMap((s) => s.slice(0, -1)), T = (j, m) => Math.sin(lerp(0.09, 1, j / m) * PI * 0.5);
    for (const p of rim) line(Array.from({ length: 15 }, (_, j) => at(p, T(j, 14)))); const fine = stretches(C.ring, 0.35).flatMap((s) => s.slice(0, -1)), m = rows ? Math.max(2, Math.round((C.half * 1.4) / rows)) : 1; for (let j = 0; j < m; j++) { const t = T(j, m); line([...fine, fine[0]].map((p) => at(p, t)), wide, deep); } return;
  }
  const rings = [C.ring, ...holes], pt = (u, v, by = v) => { const w = (v - C.vm) / C.half, k = C.kind === 'gable' ? (by < C.vm ? 1 : -1) * (C.rise / C.half) : (-C.rise * w) / (C.half * Math.sqrt(Math.max(0.01, 1 - w * w))), n = unit([-k * C.side[0], 1, -k * C.side[1]]), [x, z] = C.at(u, v); return { p: [x - (n[0] * deep) / 2, high + C.barrel(v) - (n[1] * deep) / 2, z - (n[2] * deep) / 2], n }; };
  const L = C.u1 - C.u0, count = Math.max(1, Math.round(L / arches)), every = trusses ? Math.max(1, Math.round(trusses / arches)) : 0;
  for (let i = 0; i < count; i++) { const u = C.u0 + (L * (i + 0.5)) / count, braced = every && i % every === Math.floor(every / 2) && C.half > 1.2; for (const [a, b] of cuts(rings, C.side, C.dir, u)) {
    const w = braced ? wide * 1.35 : wide; if (C.kind === 'gable') { if (a < C.vm - 0.05) line([pt(u, a), pt(u, Math.min(b, C.vm), C.vm - 1)], w); if (b > C.vm + 0.05) line([pt(u, Math.max(a, C.vm), C.vm + 1), pt(u, b)], w); if (braced && a < C.v0 + C.half * 0.3 && b > C.v1 - C.half * 0.3) collar(to, C, u, high, part, w, deep); continue; }
    const f = (v) => Math.acos(clamp((C.vm - v) / C.half, -1, 1)), f0 = f(a), f1 = f(b), k = Math.max(4, Math.round((f1 - f0) * 8)); line(Array.from({ length: k + 1 }, (_, q) => pt(u, C.vm - C.half * Math.cos(lerp(f0, f1, q / k)))), w);
  } }
  const m = rows ? 2 * Math.max(1, Math.round((C.half * (C.kind === 'gable' ? Math.hypot(1, C.rise / C.half) : 1.35)) / rows)) : 2; for (let j = 1; j < m; j++) { if (!rows && !ridge) continue; const v = across(C, m)[j], top = j === m / 2; for (const [a, b] of cuts(rings, C.dir, C.side, v)) { const p = [C.at(a, v), C.at(b, v)].map(([x, z]) => [x, high + C.barrel(v) - deep / 2, z]); if (top && C.kind === 'gable') bar(to, part, p[0], p[1], wide * 1.3, deep * 1.3); else { const q = [pt(a, v), pt(b, v)]; line(q, wide, deep); } } }
}
// The walls carried on up to the ceiling. edges: [{ A, B, … }] · to: (edge, a, b, c, d) for each piece, with its corners · coarse: as the surface was made · foot(edge): for each where it comes right down to the wall
export function buildEnds(to, C, edges, high, { coarse = false, foot = null } = {}) {
  for (const e of edges) {
    const { A, B } = e, L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L < 0.0005) continue; const ts = [0, ...foldsAlong(C, A, B, coarse), 1];
    const pts = ts.map((t) => { const x = lerp(A[0], B[0], t), z = lerp(A[1], B[1], t); return [x, z, C.barrel ? C.barrel(C.uv(x, z)[1]) : 0]; }); if (!pts.some((p) => p[2] > 0.015)) { foot?.(e); continue; } for (const p of pts) p[2] += 0.03; // (a little into the ceiling, so no daylight shows between them)
    for (let i = 1; i < pts.length; i++) { const p = pts[i - 1], q = pts[i]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-4) to(e, [p[0], high, p[1]], [q[0], high, q[1]], [q[0], high + q[2], q[1]], [p[0], high + p[2], p[1]]); }
  }
}
// Even texture on it: along the ridge one way and over the curve the other
export function unwrapShell(geo, C, size) {
  if (C.kind === 'dome') return; const p = geo.attributes.position, uv = geo.attributes.uv, N = 200, arc = [0]; for (let i = 1; i <= N; i++) { const a = C.v0 + ((C.v1 - C.v0) * (i - 1)) / N, b = C.v0 + ((C.v1 - C.v0) * i) / N; arc.push(arc[i - 1] + Math.hypot(b - a, C.barrel(b) - C.barrel(a))); }
  for (let i = 0; i < p.count; i++) { const [u, v] = C.uv(p.getX(i), p.getZ(i)), k = clamp(((v - C.v0) / (C.v1 - C.v0)) * N, 0, N - 1e-6), j = Math.floor(k); uv.setXY(i, u / size, lerp(arc[j], arc[j + 1], k - j) / size); }
}

const STAINED = [[1, 1], [0, 2], [3, 1], [2, 4], [0, 3], [4, 1]]; // two colours by turns in each ring of a dome
//   high: where the walls end · holes: rooms standing inside this one · stain: a pattern of coloured glass · plain: fewer and simpler bars, for seeing from far away
export function buildRoof(to, C, high, { holes = [], stain = false, plain = false, ends = () => true } = {}) {
  const rings = [C.ring, ...holes], lift = (x, z, more = 0) => [x, high + C.up(x, z) + more, z], down = [0, -1, 0], step = plain ? 1.7 : 0.85, thin = plain ? 0.07 : 0.04, thick = plain ? 0.16 : 0.11;
  // a dome: rays from its middle to `rim`, and rings. at(point of the rim, t) → [x, y, z]
  const dome = (rim, at, tall) => {
    const n = rim.length, m = clamp(Math.round(tall / (plain ? 1.5 : 0.8)), 3, 9), t = (j) => Math.sin((j / m) * PI * 0.5), eye = 0.12, T = (j) => lerp(eye, 1, t(j)), P = Array.from({ length: m + 1 }, (_, j) => rim.map((p) => at(p, T(j)))), top = at(rim[0], 0);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = P[j][i], b = P[j][(i + 1) % n], c = P[j + 1][(i + 1) % n], d = P[j + 1][i], part = stain ? `st${STAINED[j % STAINED.length][(plain ? i : i >> 0) % 2]}` : 'glass'; to.quad(part, a, b, c, d, down); }
    rim.forEach((_, i) => { to.tri(stain ? 'st1' : 'glass', P[0][i], P[0][(i + 1) % n], top, down); });
    const every = n > 30 ? 4 : 2; rim.forEach((_, i) => { if (plain && i % 2) return; const main = i % every === 0; along(to, (main ? [top] : []).concat(P.map((r) => r[i])), main ? thick * 0.75 : thin, main ? thick : thin); });
    for (let j = 0; j <= m; j++) { if (plain && j % 2) continue; along(to, [...P[j], P[j][0]], j ? thin : thick, j ? thin : thick); }
    if (!plain) { const r = 0.07; for (let i = 0; i < 4; i++) bar(to, 'frame', [top[0], top[1] + 0.02 + i * 0.16, top[2]], [top[0], top[1] + 0.18 + i * 0.16, top[2]], r * (2 - i * 0.45)); }
  };

  if (C.kind === 'dome') { const rim = stretches(C.ring, step).flatMap((s) => s.slice(0, -1)); dome(rim, (p, t) => [lerp(C.c[0], p[0], t), high + C.rise * Math.sqrt(Math.max(0, 1 - t * t)), lerp(C.c[1], p[1], t)], Math.max(C.rise, C.half)); } else {
    const m = 2 * clamp(Math.round((C.half * 0.6 + C.rise * 0.6) / (plain ? 1.6 : 0.75)), 2, 9), V = across(C, m), n = Math.max(2, Math.round((C.u1 - C.u0) / step)), U = (i) => lerp(C.u0, C.u1, i / n), poly = C.ring.map((p) => C.uv(...p)), bare = (x, z) => C.kind !== 'crystal' || !C.over(x, z);
    // glass, cut to the outline; finer by the foot of a dome
    const cell = (a, b, c, d, deep) => { const list = clip(poly, a, b, c, d); if (list.length < 3) return; const mid = C.at((a + b) / 2, (c + d) / 2); if (holes.some((h) => inRing(...mid, h))) return; if (C.kind === 'crystal') { const over = [[a, c], [b, c], [a, d], [b, d], [(a + b) / 2, (c + d) / 2]].filter((q) => C.over(...C.at(...q))).length; if (over === 5) return; if (over && deep < 3) { const e = (a + b) / 2, f = (c + d) / 2; cell(a, e, c, f, deep + 1); cell(e, b, c, f, deep + 1); cell(a, e, f, d, deep + 1); cell(e, b, f, d, deep + 1); return; } if (over > 2) return; }
      const P = list.map((q) => { const [x, z] = C.at(...q); return [x, high + C.barrel(q[1]), z]; }); for (const [i, j, k] of ShapeUtils.triangulateShape(list.map((q) => new Vector2(...q)), [])) to.tri(stain && C.kind !== 'crystal' && Math.abs((c + d) / 2 - C.vm) < C.half * 0.3 ? `st${(Math.round(a / step) + Math.round((c - C.vm) * 3)) & 1 ? 1 : 3}` : 'glass', P[i], P[j], P[k], down); };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) cell(U(i), U(i + 1), V[j], V[j + 1], 0);
    // arches across, every third a heavy one of two bows with rings between; and bars along
    const bays = Math.max(1, Math.round(n / 3)), heavy = new Set(Array.from({ length: bays + 1 }, (_, i) => Math.round((i * n) / bays)));
    for (let i = 0; i <= n; i++) { const u = clamp(U(i), C.u0 + 0.03, C.u1 - 0.03), main = heavy.has(i); for (const [a, b] of cuts(rings, C.side, C.dir, u)) {
      const angle = (v) => Math.acos(clamp((C.vm - v) / C.half, -1, 1)), p0 = angle(a), p1 = angle(b), k = Math.max(3, Math.round(((p1 - p0) / PI) * m * 2)), pts = C.kind === 'gable' ? [a, ...(a < C.vm - 0.01 && b > C.vm + 0.01 ? [C.vm] : []), b].map((v) => ({ v, f: 0, at: C.at(u, v) })) : Array.from({ length: k + 1 }, (_, q) => { const f = lerp(p0, p1, q / k), v = C.vm - C.half * Math.cos(f); return { v, f, at: C.at(u, v) }; }); let run = [];
      const flush = () => { if (run.length > 1) { along(to, run.map((q) => [q.at[0], high + C.barrel(q.v), q.at[1]]), main ? thick : thin, main ? thick * 1.2 : thin); if (main && !plain && C.kind === 'gable' && run.length === 3) collar(to, C, u, high, 'frame', 0.07); if (main && !plain && C.kind !== 'gable' && C.rise > 1.2 && i > 0 && i < n) { // the lower bow
        const g = clamp(C.half * 0.055, 0.16, 0.34), low = (f) => { const [x, z] = C.at(u, C.vm - (C.half - g) * Math.cos(f)); return [x, high + (C.rise - g) * Math.sin(f), z]; }; along(to, run.map((q) => low(q.f)), 0.06, 0.07); const s = (C.half + C.rise) / 2, count = Math.max(1, Math.round(((run[run.length - 1].f - run[0].f) * s) / (g * 1.15))), r = g * 0.4, D = [...C.side];
        for (let q = 0; q < count; q++) { const f = lerp(run[0].f, run[run.length - 1].f, (q + 0.5) / count), v = C.vm - (C.half - g / 2) * Math.cos(f), [x, z] = C.at(u, v), y = high + (C.rise - g / 2) * Math.sin(f), ringPts = Array.from({ length: 9 }, (_, e) => { const w = (e / 8) * PI * 2; return [x + D[0] * Math.cos(w) * r, y + Math.sin(w) * r, z + D[1] * Math.cos(w) * r]; }); along(to, ringPts, 0.022, 0.03, [C.dir[0], 0, C.dir[1]]); }
      } } run = []; };
      const meets = (p, q) => { let g = p.f, h = q.f; for (let e = 0; e < 14; e++) { const f = (g + h) / 2; if (bare(...C.at(u, C.vm - C.half * Math.cos(f)))) g = f; else h = f; } const v = C.vm - C.half * Math.cos(g); return { v, f: g, at: C.at(u, v) }; }; // right up to the foot of the dome
      pts.forEach((q, i2) => { const was = pts[i2 - 1]; if (bare(...q.at)) { if (was && !bare(...was.at)) run.push(meets(q, was)); run.push(q); } else { if (run.length) run.push(meets(was, q)); flush(); } }); flush();
    } }
    for (let j = 1; j < m; j++) { if (plain && j % 2) continue; const v = V[j], ridge = j === m / 2; for (const [a, b] of cuts(rings, C.dir, C.side, v)) { const k = C.kind === 'crystal' ? Math.max(1, Math.ceil((b - a) / 0.1)) : 1; for (let i = 0; i < k; i++) { const p = C.at(lerp(a, b, i / k), v), q = C.at(lerp(a, b, (i + 1) / k), v); if (bare(...p) || bare(...q)) bar(to, 'frame', [p[0], high + C.barrel(v), p[1]], [q[0], high + C.barrel(v), q[1]], ridge ? thick * 0.8 : thin, ridge ? thick : thin); } } }
    if (C.kind === 'crystal') { // where the dome stands on the barrel
      const count = 2 * Math.max(8, Math.round((C.R * PI) / (plain ? 1.8 : 0.75))), foot = Array.from({ length: count }, (_, i) => { const w = (i / count) * PI * 2, d = [Math.cos(w), Math.sin(w)]; let lo = 0, hi = C.R; for (let q = 0; q < 24; q++) { const r = (lo + hi) / 2; if (C.dome(r) > C.barrel(C.uv(C.c[0] + d[0] * r, C.c[1] + d[1] * r)[1])) lo = r; else hi = r; } return { d, r: lo }; });
      dome(foot, ({ d, r }, t) => [C.c[0] + d[0] * r * t, high + C.dome(r * t), C.c[1] + d[1] * r * t], C.R + C.dome(0) - C.dome(C.R)); const ring = foot.map(({ d, r }) => [C.c[0] + d[0] * r, high + C.dome(r) - 0.02, C.c[1] + d[1] * r]); along(to, [...ring, ring[0]], thick * 1.5, thick * 1.5);
    }
    // the ends, from the top of the walls up to the curve
    for (const line of stretches(C.ring, step, C.kind === 'gable')) {
      if (!ends((line[0][0] + line[line.length - 1][0]) / 2, (line[0][1] + line[line.length - 1][1]) / 2)) continue;
      const more = plain || C.kind === 'gable' ? 1 : 3, pts = line.flatMap((p, i) => (i ? Array.from({ length: more }, (_, q) => { const t = (q + 1) / more, a = line[i - 1]; return [lerp(a[0], p[0], t), lerp(a[1], p[1], t)]; }) : [p])).map(([x, z]) => ({ x, z, h: C.barrel(C.uv(x, z)[1]) })); if (!pts.some((p) => p.h > 0.12)) continue;
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; to.quad('glass', [a.x, high, a.z], [b.x, high, b.z], [b.x, high + b.h, b.z], [a.x, high + a.h, a.z], [-(b.z - a.z) / l, 0, (b.x - a.x) / l]); }
      along(to, pts.map((p) => [p.x, high + p.h, p.z]), thick, thick); if (!plain) for (const k of [0.62, 0.34]) along(to, pts.map((p) => [p.x, high + p.h * k, p.z]), thin, thin);
      pts.forEach((p, i) => { if (i % more === 0 && p.h > 0.1) bar(to, 'frame', [p.x, high, p.z], [p.x, high + p.h, p.z], thin * 1.1); });
    }
  }
  for (const r of rings) along(to, [...r, r[0]].map(([x, z]) => [x, high, z]), plain ? 0.2 : 0.16, plain ? 0.2 : 0.14); // what it all stands on
}

const NONE = [0, 0];
// One wall of glass, standing on a low wall.
//   wall: { len, segs, at(u, off), normal(u) } from the plan · sill: how high the low wall is · holes: its doors and windows [{ u0, u1, lo, hi, top(u) }] · stops: where to divide the glass
export function buildWall(to, wall, high, { sill = 0.6, holes = [], stops = [0, wall.len], down = 0, glass = 'glass', sleek = false } = {}) {
  const { len } = wall, P = (u, y, off = 0) => { const [x, z] = wall.at(clamp(u, 0, len), off); return [x, y, z]; }, N = (u) => { const n = wall.normal(clamp(u, 0, len)); return [n[0], 0, n[1]]; }, s0 = clamp(sill, 0, high - 0.8), at0 = (u) => holes.filter((g) => u > g.u0 && u < g.u1).sort((p, q) => p.lo - q.lo), bot = (g, u) => (g.bot ? g.bot(u) : g.lo), curved = wall.segs.length > 1;
  const sheet = (u0, u1, a0, a1, b0, b1) => { if (Math.max(b0 - a0, b1 - a1) > 0.01) to.quad(glass, P(u0, a0), P(u1, a1), P(u1, b1), P(u0, b0), N((u0 + u1) / 2)); };
  for (let i = 1; i < stops.length; i++) { const u0 = stops[i - 1], u1 = stops[i], from = [s0, s0]; for (const g of at0((u0 + u1) / 2)) { sheet(u0, u1, ...from, Math.max(from[0], bot(g, u0)), Math.max(from[1], bot(g, u1))); from[0] = Math.max(from[0], g.top(u0)); from[1] = Math.max(from[1], g.top(u1)); } sheet(u0, u1, ...from, high, high); }
  // a bar along the wall at one height, left out where a door or window is
  const level = (y, wide, deep, part = 'frame', pad = 0) => { let from = 0; for (const g of [...holes.filter((q) => q.lo < y + wide / 2 - 0.01 && q.hi > y - wide / 2), { u0: len, u1: len }]) { const end = Math.min(len, g.u0 - pad); if (end - from > 0.02) { const m = curved ? Math.max(1, Math.ceil((end - from) / 0.45)) : 1; for (let i = 0; i < m; i++) bar(to, part, P(lerp(from, end, i / m), y), P(lerp(from, end, (i + 1) / m), y), deep, wide, [0, 1, 0], { p: i === 0 && from < 1e-6 ? wall.m0 || NONE : NONE, q: i === m - 1 && end > len - 1e-6 ? wall.m1 || NONE : NONE }); } from = Math.max(from, g.u1 + pad); } };
  if (s0 > 0.03) { level(s0 / 2, s0, 0.3, 'plinth'); level(s0 + 0.02, 0.06, 0.38, 'frame'); } else level(0.04, 0.08, 0.14); if (down > 0) level(-down / 2, down, 0.3, 'plinth');
  for (const g of holes) if (g.lo < s0 - 0.02) for (const u of [g.u0, g.u1]) to.quad('plinth', P(u, 0, -0.15), P(u, 0, 0.15), P(u, s0, 0.15), P(u, s0, -0.15), (() => { const n = N(u), k = u === g.u0 ? 1 : -1; return [n[2] * k, 0, -n[0] * k]; })());
  level(high - 0.07, 0.14, 0.16);
  const n = Math.max(1, Math.round(len / 1.5)), bay = len / n, R = bay / 2, top = high - 0.14, rise = Math.min(R, (top - s0) * 0.42), spring = top - rise, k = Math.max(2, Math.round(bay / 0.38));
  const stand = (u, y0, y1, wide) => { const list = holes.filter((q) => u > q.u0 - 0.03 && u < q.u1 + 0.03).sort((p, q) => p.lo - q.lo); const go = (a, b) => { if (b - a > 0.06) bar(to, 'frame', P(u, a), P(u, b), wide, wide, N(u)); }; let from = y0; for (const g of list) { const v = clamp(u, g.u0 + 0.01, g.u1 - 0.01); go(from, Math.min(y1, bot(g, v))); from = Math.max(from, g.top(v)); } go(from, y1); };
  for (let i = 0; i <= n; i++) stand(clamp(i * bay, 0.0, len), s0, high, i === 0 || i === n ? 0.13 : 0.1);
  for (const g of holes) for (const u of [g.u0, g.u1]) stand(u + (u === g.u0 ? -0.05 : 0.05), s0, high, 0.08);
  if (sleek) return; // a spaceship's: large panes, nothing over them
  for (let i = 0; i < n; i++) {
    const u0 = i * bay, clear = !holes.some((g) => g.u1 > u0 + 0.02 && g.u0 < u0 + bay - 0.02 && g.hi > spring - 0.05), y = (t) => (clear ? spring + rise * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) : top);
    for (let j = 1; j < k; j++) stand(u0 + (bay * j) / k, s0, y(j / k), 0.03);
    if (!clear) continue; along(to, Array.from({ length: 13 }, (_, j) => { const t = (1 - Math.cos((j / 12) * PI)) / 2; return P(u0 + bay * t, y(t)); }), 0.055, 0.05);
    const r = Math.min(R, rise) * 0.165; if (r > 0.05) for (const c of [u0 + r + 0.03, u0 + bay - r - 0.03]) along(to, Array.from({ length: 11 }, (_, j) => { const w = (j / 10) * PI * 2; return P(c + Math.cos(w) * r, top - r + Math.sin(w) * r); }), 0.026, 0.03, N(c)); // a ring in each corner over the arch
  }
  const rows = Math.max(1, Math.round((spring - s0) / 0.95)); for (let j = 1; j <= rows; j++) level(lerp(s0, spring, j / rows), j === rows ? 0.055 : 0.03, 0.045);
}
