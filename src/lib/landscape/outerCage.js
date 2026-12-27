// The outside of a building shaped by hand: planes that share their corners.
//   cage: { w, d, h, n, v: [[x, y, z]], f: [{ v: [corner, …] (anticlockwise from outside), c: colour (its place in the palette, or '#rrggbb'), m: '' (as the rest), 's' (solid) or 'g' (glass), b: how far it bulges (10: as the rest), s: its own seed }] }
//   w, d: half the width and depth of the building it was made for · h: how high it was to be · n: the usual size of a plane. It grows with the building.
// Corners at height 0 stand on the ground and stay on it. Kept as one short piece of text: see packCage.

export const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a), lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const far2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
export const facing = (q) => { let m = [0, 0, 0]; for (let i = 2; i < q.length; i++) m = add(m, cross(sub(q[i - 1], q[0]), sub(q[i], q[0]))); return unit(m); };
export const middle = (q) => q.reduce((t, p) => add(t, p, 1 / q.length), [0, 0, 0]);

export const MOST_PLANES = 320, MOST_CORNERS = 1200;

// ── keeping it ──
const two = (n) => n.toString(36).padStart(2, '0'), three = (n) => clamp(Math.round(n * 100) + 23328, 0, 46655).toString(36).padStart(3, '0'), num = (s) => parseInt(s, 36);
export const packCage = (g) => `${[g.w, g.d, g.h, g.n].map((v) => +v.toFixed(2)).join('_')}|${g.v.map((p) => p.map(three).join('')).join('')}|${g.f.map((f) => `${typeof f.c === 'string' ? `x${f.c.slice(1)}` : clamp(f.c, 0, 7)}${f.m || 'a'}${clamp(Math.round(f.b), 0, 35).toString(36)}${two(f.s % 1296)}${f.v.map(two).join('')}`).join('.')}`;
const known = new Map();
export function readCage(text) {
  if (typeof text !== 'string' || text.length > 19000) return null; if (known.has(text)) return known.get(text); let out = null;
  const m = /^([\d.]+)_([\d.]+)_([\d.]+)_([\d.]+)\|((?:[0-9a-z]{9})+)\|((?:(?:x[0-9a-f]{6}|[0-7])[asg][0-9a-z]{3}(?:[0-9a-z]{2}){3,}\.?)+)$/i.exec(text);
  if (m) {
    const v = m[5].match(/.{9}/g).map((q) => [0, 3, 6].map((i) => (num(q.slice(i, i + 3)) - 23328) / 100)), f = m[6].split('.').filter(Boolean).map((q) => { const own = q[0] === 'x', r = q.slice(own ? 7 : 1); return { c: own ? `#${q.slice(1, 7)}` : Number(q[0]), m: r[0] === 'a' ? '' : r[0].toLowerCase(), b: num(r[1]), s: num(r.slice(2, 4)), v: r.slice(4).match(/../g).map(num) }; }), size = m.slice(1, 5).map(Number);
    if (size.every((n) => n > 0) && f.length >= 3 && f.length <= MOST_PLANES * 2 && f.every((q) => q.v.every((i) => i < v.length))) out = { w: size[0], d: size[1], h: size[2], n: size[3], v, f };
  }
  known.set(text, out); while (known.size > 40) known.delete(known.keys().next().value); return out;
}
export const copyCage = (g) => ({ ...g, v: g.v.map((p) => [...p]), f: g.f.map((f) => ({ ...f, v: [...f.v] })) });
// stretched to a building of another size, about its middle
export const fitCage = (g, { w, d, h, cx = 0, cz = 0 }) => { const X = w / g.w, Y = h / g.h, Z = d / g.d; return { ...copyCage(g), w, d, h, n: g.n * Math.cbrt(X * Y * Z), v: g.v.map((p) => [cx + p[0] * X, p[1] * Y, cz + p[2] * Z]) }; };

// ── finding things ──
export const planePoints = (g, f) => f.v.map((i) => g.v[i]);
export const planesAt = (g, i) => g.f.map((f, k) => (f.v.includes(i) ? k : -1)).filter((k) => k >= 0);
const pairs = (f) => f.v.map((a, i) => [a, f.v[(i + 1) % f.v.length]]);
export const edgesOf = (g) => { const m = new Map(); g.f.forEach((f, k) => pairs(f).forEach(([a, b]) => { const key = a < b ? `${a}_${b}` : `${b}_${a}`; if (!m.has(key)) m.set(key, []); m.get(key).push(k); })); return m; };
export const besideOf = (g) => { const m = g.v.map(() => new Set()); g.f.forEach((f) => pairs(f).forEach(([a, b]) => { m[a].add(b); m[b].add(a); })); return m; };
// whether it is closed all round but for the ground: the edges that are not
export const openEdges = (g) => [...edgesOf(g)].filter(([k, f]) => { const [a, b] = k.split('_').map(Number); return f.length > 2 || (f.length === 1 && !(g.v[a][1] === 0 && g.v[b][1] === 0)); }).map(([k]) => k);

// ── changing it (each changes g itself; they return the planes to have chosen, or null if it cannot be done) ──
let seeds = 1; const fresh = () => { seeds = (seeds * 48271 + 11) % 2147483647; return seeds % 1296; };
// corners no plane uses, and planes with nothing left, taken out. Returns where each plane went.
export function tidyCage(g) {
  const went = []; let n = 0; const keep = []; g.f.forEach((f, k) => { f.v = f.v.filter((a, i) => a !== f.v[(i + 1) % f.v.length]); for (let i = 0; f.v.length > 2 && i < f.v.length; i++) { const L = f.v.length; if (f.v[(i + L - 1) % L] === f.v[(i + 1) % L]) { const at = i, next = (i + 1) % L; f.v = f.v.filter((_, q) => q !== at && q !== next); i = -1; } } if (f.v.length > 2 && new Set(f.v).size > 2) { went[k] = n++; keep.push(f); } else went[k] = -1; });
  g.f = keep; const used = new Set(keep.flatMap((f) => f.v)), to = []; g.v = g.v.filter((_, i) => { if (!used.has(i)) return false; to[i] = Object.keys(to).length; return true; }); g.f.forEach((f) => { f.v = f.v.map((i) => to[i]); }); return { went, to };
}
const room = (g, planes, corners) => g.f.length + planes <= MOST_PLANES && g.v.length + corners <= MOST_CORNERS;
export function addPoint(g, a, b, t = 0.5) { // on an edge, for both its planes
  const i = g.v.length, p = lerp(g.v[a], g.v[b], t); g.v.push(p); g.f.forEach((f) => { const k = f.v.findIndex((q, j) => (q === a && f.v[(j + 1) % f.v.length] === b) || (q === b && f.v[(j + 1) % f.v.length] === a)); if (k >= 0) f.v.splice(k + 1, 0, i); }); return i;
}
export function splitPlane(g, k, a, b) { // from one of its corners to another
  const f = g.f[k], i = f.v.indexOf(a), j = f.v.indexOf(b), L = f.v.length; if (i < 0 || j < 0 || (i + 1) % L === j || (j + 1) % L === i || i === j) return null;
  const run = (p, q) => { const l = [f.v[p]]; while (p !== q) { p = (p + 1) % L; l.push(f.v[p]); } return l; }, one = run(i, j), other = run(j, i); f.v = one; g.f.push({ ...f, v: other, s: fresh() }); return [k, g.f.length - 1];
}
export function cutPlanes(g, list) { // each across its middle
  if (!room(g, list.length, list.length * 2)) return null; const out = []; for (const k of list) { const f = g.f[k], P = planePoints(g, f), L = P.map((p, i) => len(sub(P[(i + 1) % P.length], p))), i = L.indexOf(Math.max(...L)), c = lerp(P[i], P[(i + 1) % P.length], 0.5), e = f.v.map((a, q) => [a, f.v[(q + 1) % f.v.length]]); let j = -1, best = -Infinity; const n = facing(P), along = unit(cross(n, sub(P[(i + 1) % P.length], P[i]))); P.forEach((p, q) => { if (q === i) return; const m = lerp(p, P[(q + 1) % P.length], 0.5), d = unit(sub(m, c)), s = dot(d, along) * Math.min(1, L[q] / (L[i] * 0.3)); if (s > best) { best = s; j = q; } }); const a = addPoint(g, ...e[i]), b = addPoint(g, ...e[j]); out.push(...(splitPlane(g, k, a, b) || [k])); } return out;
}
export function pokePlanes(g, list) { // a point in the middle of each, to pull out or push in
  const more = list.reduce((n, k) => n + g.f[k].v.length - 1, 0); if (!room(g, more, list.length)) return null; const points = []; for (const k of list) { const f = g.f[k], P = planePoints(g, f), loop = f.v, i = g.v.length, c = middle(P); c[1] = Math.max(c[1], 0.05); g.v.push(c); points.push(i); loop.forEach((a, q) => { const t = { ...f, v: [a, loop[(q + 1) % loop.length], i], s: q ? fresh() : f.s }; if (q) g.f.push(t); else g.f[k] = t; }); } return points;
}
// the edges round a patch of planes, each the way its own plane goes
const roundOf = (g, list) => { const all = list.flatMap((k) => pairs(g.f[k])), has = new Set(all.map((e) => e.join())); return all.filter(([a, b]) => !has.has(`${b},${a}`)); };
export function raisePlanes(g, list, by) { // lifted out, with sides
  const edge = roundOf(g, list), faces = edgesOf(g), sides = edge.filter(([a, b]) => (faces.get(a < b ? `${a}_${b}` : `${b}_${a}`) || []).length > 1 || g.v[a][1] !== 0 || g.v[b][1] !== 0), ids = [...new Set(list.flatMap((k) => g.f[k].v))]; if (!room(g, sides.length, ids.length)) return null;
  const way = unit(list.reduce((t, k) => add(t, facing(planePoints(g, g.f[k]))), [0, 0, 0])), to = new Map(); for (const i of ids) { const p = add(g.v[i], way, by); p[1] = g.v[i][1] === 0 ? 0 : Math.max(0.05, p[1]); to.set(i, g.v.length); g.v.push(p); }
  const like = g.f[list[0]]; for (const [a, b] of sides) g.f.push({ ...like, v: [a, b, to.get(b), to.get(a)], s: fresh() }); for (const k of list) g.f[k].v = g.f[k].v.map((i) => to.get(i)); const { went } = tidyCage(g); return list.map((k) => went[k]);
}
export function joinPlanes(g, list) { // into one, if they lie together
  if (list.length < 2) return null; const edge = roundOf(g, list), next = new Map(); for (const [a, b] of edge) { if (next.has(a)) return null; next.set(a, b); } const loop = [edge[0]?.[0]]; for (let i = next.get(loop[0]); i !== loop[0]; i = next.get(i)) { if (i === undefined || loop.length > edge.length) return null; loop.push(i); } if (loop.length !== edge.length) return null;
  const f = g.f[list[0]]; f.v = loop; list.slice(1).forEach((k) => { g.f[k].v = []; }); loop.filter((i) => planesAt(g, i).length < 3 && g.v[i][1] !== 0).forEach((i) => { const at = planesAt(g, i); if (at.every((k) => g.f[k].v.length > 3)) at.forEach((k) => { g.f[k].v = g.f[k].v.filter((q) => q !== i); }); }); // (corners that only lay between two of them)
  const { went } = tidyCage(g); return [went[list[0]]];
}
export function closeUp(g, ids) { // these corners drawn together into one: the planes and edges between them go
  const set = new Set(ids); if (set.size < 2) return null; const P = ids.map((i) => g.v[i]), c = middle(P); if (P.some((p) => p[1] === 0)) c[1] = 0; const was = copyCage(g), i = g.v.length; g.v.push(c); g.f.forEach((f) => { f.v = f.v.map((q) => (set.has(q) ? i : q)); }); tidyCage(g); if (g.f.length < 4 || openEdges(g).length > openEdges(was).length) { g.v = was.v; g.f = was.f; return null; } return [];
}
export function takeCorner(g, i) { // one corner out: the planes round it become one
  const at = planesAt(g, i); if (at.length < 2 || at.length >= g.f.length - 2) return null; const was = copyCage(g); if (g.v[i][1] === 0) { const f = pairs(g.f[at[0]]).concat(pairs(g.f[at[1]])).filter(([a, b]) => a === i || b === i).map(([a, b]) => (a === i ? b : a)).find((q) => g.v[q][1] === 0); if (f === undefined) return null; g.f.forEach((q) => { q.v = q.v.map((k) => (k === i ? f : k)); }); tidyCage(g); if (openEdges(g).length <= openEdges(was).length) return []; g.v = was.v; g.f = was.f; return null; } const out = joinPlanes(g, at); if (!out) { g.v = was.v; g.f = was.f; } return out;
}
export function flattenPlanes(g, list) { // every corner of each onto its own plane
  for (let go = 0; go < 6; go++) for (const k of list) { const P = planePoints(g, g.f[k]), n = facing(P), c = middle(P); g.f[k].v.forEach((i) => { const p = g.v[i], q = add(p, n, -dot(sub(p, c), n)); g.v[i] = p[1] === 0 ? [q[0], 0, q[2]] : [q[0], Math.max(0.05, q[1]), q[2]]; }); } return list;
}
// a new outside, from what a ready-made shape is laid out as: [{ pts (shared between planes), c }]
export function cageFrom(laid, { w, d, h, n, cx, cz }) {
  const ids = new Map(), v = [], f = laid.map(({ pts, c }, k) => ({ v: pts.map((p) => { if (!ids.has(p.of)) { ids.set(p.of, v.length); v.push(p.at); } return ids.get(p.of); }), c, m: '', b: 10, s: (k * 37 + 5) % 1296 }));
  const to = v.map((_, i) => i), root = (i) => { while (to[i] !== i) i = to[i]; return i; }, near = (n * 0.2) ** 2; for (const q of f) pairs(q).forEach(([a, b]) => { const p = root(a), r = root(b); if (p !== r && far2(v[p], v[r]) < near) { const m = lerp(v[p], v[r], 0.5); if (v[p][1] === 0 || v[r][1] === 0) m[1] = 0; v[p] = m; to[r] = p; } }); // corners all but touching are one
  const g = { w, d, h, n, v, f }; f.forEach((q) => { q.v = q.v.map(root); }); tidyCage(g); g.v = g.v.map((p) => [p[0] - cx, p[1], p[2] - cz]); return g;
}
// any of these, undone again if it would leave a hole
export function change(g, what) { const was = copyCage(g), open = openEdges(g).length, out = what(g); if (out && openEdges(g).length <= open && g.f.length > 3 && g.f.every((f) => new Set(f.v).size === f.v.length)) return out; g.v = was.v; g.f = was.f; return null; }
// where a ray first meets it: tris [[a, b, c, plane]] → { t, k } or null
export function meets(tris, o, d, most = Infinity) {
  let t = most, k = -1; for (const [a, b, c, q] of tris) { const e = sub(b, a), g = sub(c, a), p = cross(d, g), det = dot(e, p); if (Math.abs(det) < 1e-9) continue; const s = sub(o, a), u = dot(s, p) / det; if (u < -1e-6 || u > 1.000001) continue; const r = cross(s, e), w = dot(d, r) / det; if (w < -1e-6 || u + w > 1.000001) continue; const at = dot(g, r) / det; if (at > 1e-4 && at < t) { t = at; k = q; } } return k < 0 ? null : { t, k };
}
