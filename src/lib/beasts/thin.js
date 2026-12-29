import { cutBeast } from './cut';

// A body with fewer triangles, for creatures out on the land: again and again the edge that would be missed least is drawn
// together to one of its two ends, so every corner that stays keeps its own colour, coat and bones.
//   cut: as from cutBeast; keen: 1 for corners whose colours matter most, like those of an eye · counts: how many triangles, most first → for each { at, idx, groups }
const KEYS = ['position', 'normal', 'color', 'coat', 'strand', 'skinWeight', 'skinIndex'], EACH = { position: 3, normal: 3, color: 3, coat: 1, strand: 2, skinWeight: 4, skinIndex: 4 };
export function thin(cut, counts) {
  const { at, idx, groups, keen = null } = cut, P = at.position, n = P.length / 3, T = idx.length / 3, tri = Uint32Array.from(idx), group = new Uint8Array(T), dead = new Uint8Array(T); groups.forEach(([from, many], g) => group.fill(g, from / 3, (from + many) / 3));
  // corners in the same spot move as one: the skin has seams where its colours change
  const same = new Map(), rep = new Uint32Array(n), twins = []; for (let i = 0; i < n; i++) { const k = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)}`; let r = same.get(k); if (r === undefined) { r = twins.length; same.set(k, r); twins.push([]); } rep[i] = r; twins[r].push(i); }
  const N = twins.length, X = new Float64Array(N * 3); for (let r = 0; r < N; r++) { const i = twins[r][0]; X[r * 3] = P[i * 3]; X[r * 3 + 1] = P[i * 3 + 1]; X[r * 3 + 2] = P[i * 3 + 2]; }
  const by = Array.from({ length: N }, () => []); let alive = 0; for (let t = 0; t < T; t++) { const a = rep[tri[t * 3]], b = rep[tri[t * 3 + 1]], c = rep[tri[t * 3 + 2]]; if (a === b || b === c || a === c) { dead[t] = 1; continue; } alive++; by[a].push(t); by[b].push(t); by[c].push(t); }
  const face = (a, b, c) => { const ux = X[b * 3] - X[a * 3], uy = X[b * 3 + 1] - X[a * 3 + 1], uz = X[b * 3 + 2] - X[a * 3 + 2], vx = X[c * 3] - X[a * 3], vy = X[c * 3 + 1] - X[a * 3 + 1], vz = X[c * 3 + 2] - X[a * 3 + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  // how far a spot is from the faces that met here, as sums of squares
  const Q = new Float64Array(N * 10), plane = (r, a, b, c, d, w) => { const o = r * 10; Q[o] += w * a * a; Q[o + 1] += w * a * b; Q[o + 2] += w * a * c; Q[o + 3] += w * a * d; Q[o + 4] += w * b * b; Q[o + 5] += w * b * c; Q[o + 6] += w * b * d; Q[o + 7] += w * c * c; Q[o + 8] += w * c * d; Q[o + 9] += w * d * d; };
  const edges = new Map(); for (let t = 0; t < T; t++) { if (dead[t]) continue; const v = [rep[tri[t * 3]], rep[tri[t * 3 + 1]], rep[tri[t * 3 + 2]]], f = face(...v), l = Math.hypot(...f); for (let i = 0; i < 3; i++) { const a = v[i], b = v[(i + 1) % 3], k = a < b ? a * N + b : b * N + a, e = edges.get(k); if (e) e.n++; else edges.set(k, { a, b, n: 1, f, l }); } if (l < 1e-14) continue; const [x, y, z] = f.map((q) => q / l), d = -(x * X[v[0] * 3] + y * X[v[0] * 3 + 1] + z * X[v[0] * 3 + 2]); for (const r of v) plane(r, x, y, z, d, l / 2 + 1.5e-4); } // (a little for every face, however small, or the thin end of a tail would go first)
  for (const { a, b, n: k, f, l } of edges.values()) { if (k !== 1 || l < 1e-14) continue; const ex = X[b * 3] - X[a * 3], ey = X[b * 3 + 1] - X[a * 3 + 1], ez = X[b * 3 + 2] - X[a * 3 + 2], q = [ey * f[2] - ez * f[1], ez * f[0] - ex * f[2], ex * f[1] - ey * f[0]], m = Math.hypot(...q); if (m < 1e-14) continue; const [x, y, z] = q.map((o) => o / m), d = -(x * X[a * 3] + y * X[a * 3 + 1] + z * X[a * 3 + 2]), w = (ex * ex + ey * ey + ez * ez) * 1.5; plane(a, x, y, z, d, w); plane(b, x, y, z, d, w); } // (the rim of a feather or a lock keeps its line)
  const off = (r, s) => { const o = r * 10, x = X[s * 3], y = X[s * 3 + 1], z = X[s * 3 + 2]; return Q[o] * x * x + 2 * Q[o + 1] * x * y + 2 * Q[o + 2] * x * z + 2 * Q[o + 3] * x + Q[o + 4] * y * y + 2 * Q[o + 5] * y * z + 2 * Q[o + 6] * y + Q[o + 7] * z * z + 2 * Q[o + 8] * z + Q[o + 9]; };
  const C = at.color, hue = (a, b) => { const i = twins[a][0] * 3, j = twins[b][0] * 3; return Math.abs(C[i] - C[j]) + Math.abs(C[i + 1] - C[j + 1]) + Math.abs(C[i + 2] - C[j + 2]); };
  const cost = (from, to) => { const l = (X[from * 3] - X[to * 3]) ** 2 + (X[from * 3 + 1] - X[to * 3 + 1]) ** 2 + (X[from * 3 + 2] - X[to * 3 + 2]) ** 2; return Math.max(0, off(from, to) + off(to, to)) + l * l * 0.004 + l * hue(from, to) * (keen?.[twins[from][0]] ? 0.01 : 0.00008); };
  // the cheapest first
  const H = [], up = (i) => { const h = H[i]; while (i) { const p = (i - 1) >> 1; if (H[p].c <= h.c) break; H[i] = H[p]; i = p; } H[i] = h; }, push = (h) => { H.push(h); up(H.length - 1); }, pop = () => { const top = H[0], h = H.pop(); if (H.length) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= H.length) break; if (k + 1 < H.length && H[k + 1].c < H[k].c) k++; if (H[k].c >= h.c) break; H[i] = H[k]; i = k; } H[i] = h; } return top; };
  const age = new Uint32Array(N), gone = new Uint8Array(N), offer = (a, b) => { const ab = cost(a, b), ba = cost(b, a); push(ab <= ba ? { c: ab, a, b, x: age[a], y: age[b] } : { c: ba, a: b, b: a, x: age[b], y: age[a] }); };
  for (const { a, b } of edges.values()) offer(a, b); edges.clear();
  const near = (r) => { const s = new Set(); for (const t of by[r]) if (!dead[t]) for (let i = 0; i < 3; i++) { const q = rep[tri[t * 3 + i]]; if (q !== r) s.add(q); } return s; };
  const flips = (a, b) => { for (const t of by[a]) { if (dead[t]) continue; const v = [rep[tri[t * 3]], rep[tri[t * 3 + 1]], rep[tri[t * 3 + 2]]]; if (v.includes(b)) continue; const f = face(...v), g = face(...v.map((q) => (q === a ? b : q))), d = f[0] * g[0] + f[1] * g[1] + f[2] * g[2]; if (d < 0.2 * Math.hypot(...f) * Math.hypot(...g)) return true; } return false; };
  // the corner of b that takes the place of one of a's: the one most like it
  const heir = (i, b, g) => { let best = twins[b][0], c = 1e9; for (const j of twins[b]) { const e = Math.abs(C[i * 3] - C[j * 3]) + Math.abs(C[i * 3 + 1] - C[j * 3 + 1]) + Math.abs(C[i * 3 + 2] - C[j * 3 + 2]) + (1 - at.normal[i * 3] * at.normal[j * 3] - at.normal[i * 3 + 1] * at.normal[j * 3 + 1] - at.normal[i * 3 + 2] * at.normal[j * 3 + 2]) + (kindOf[j] === g ? 0 : 9); if (e < c) { c = e; best = j; } } return best; }, kindOf = new Uint8Array(n); for (let t = 0; t < T; t++) for (let i = 0; i < 3; i++) kindOf[tri[t * 3 + i]] = group[t];
  const take = () => { // what is left, packed
    const now = new Int32Array(n).fill(-1), list = [], out = [], gs = []; groups.forEach(([from, many, m], g) => { const start = out.length; for (let t = from / 3; t < (from + many) / 3; t++) if (!dead[t]) for (let i = 0; i < 3; i++) { const c = tri[t * 3 + i]; if (now[c] < 0) { now[c] = list.length; list.push(c); } out.push(now[c]); } if (out.length > start) gs.push([start, out.length - start, m]); void g; });
    return { at: Object.fromEntries(KEYS.map((k) => { const s = at[k], e = EACH[k], o = new s.constructor(list.length * e); list.forEach((c, i) => { for (let j = 0; j < e; j++) o[i * e + j] = s[c * e + j]; }); return [k, o]; })), idx: new Uint32Array(out), groups: gs };
  };
  const done = []; for (const want of counts) {
    while (alive > want && H.length) {
      const { a, b, x, y } = pop(); if (gone[a] || gone[b] || age[a] !== x || age[b] !== y || flips(a, b)) continue;
      for (const t of by[a]) { if (dead[t]) continue; let has = false; for (let i = 0; i < 3; i++) if (rep[tri[t * 3 + i]] === b) has = true; if (has) { dead[t] = 1; alive--; continue; } for (let i = 0; i < 3; i++) { const c = tri[t * 3 + i]; if (rep[c] === a) tri[t * 3 + i] = heir(c, b, group[t]); } by[b].push(t); }
      gone[a] = 1; by[a].length = 0; for (let i = 0; i < 10; i++) Q[b * 10 + i] += Q[a * 10 + i]; age[b]++; by[b] = by[b].filter((t) => !dead[t]); for (const q of near(b)) offer(b, q);
    } done.push(take());
  } return done;
}
// one job, there or here · body: numbers there already are, to be made thinner · counts: how many triangles each thinner body has
export const workOn = ({ spec, fine, body, counts }) => { const cut = body || cutBeast(spec, fine); return counts ? { low: cut.low, levels: thin(cut, counts) } : cut; };
