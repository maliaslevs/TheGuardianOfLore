// The tools the app's own sea creatures are modelled with (see build-sea-life.mjs): skins through rings, tubes along a path,
// flippers with a front and a back edge, and small things such as eyes and spines.
// Every corner knows its colour, which limb it belongs to, how far out on it, and whether it is skin (0), eye (1) or light (2).
export const TAU = Math.PI * 2, PI = Math.PI;
const { sin, cos, abs, min, max, hypot, sign, sqrt, floor } = Math;
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = (t) => { const k = clamp(t); return k * k * (3 - 2 * k); };
export const PART = { body: 0, tail: 1, wingL: 2, wingR: 3, clawL: 4, clawR: 5, legsA: 6, legsB: 7, tentacles: 8, armsA: 9, armsB: 10, shell: 11, mid: 12, finL: 13, finR: 14, fin: 15 };

export const seeded = (s) => { let h = (s * 2654435761) >>> 0 || 1; return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; }; };
const hash = (i, j, k) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// soft spots of light and dark, 0–1 · k: how many to a length
export const cloudy = ([x, y, z], k = 10, s = 0) => { const X = x * k + 31.4, Y = y * k + 17.2, Z = z * k + 5.7, i = floor(X), j = floor(Y), l = floor(Z), a = ease(X - i), b = ease(Y - j), c = ease(Z - l), at = (p, q, r) => hash(i + p, j + q, l + r + s * 57); return lerp(lerp(lerp(at(0, 0, 0), at(1, 0, 0), a), lerp(at(0, 1, 0), at(1, 1, 0), a), b), lerp(lerp(at(0, 0, 1), at(1, 0, 1), a), lerp(at(0, 1, 1), at(1, 1, 1), a), b), c); };
// round spots: how far it is from here to the middle of the nearest, in parts of what lies between them
export const spotty = ([x, y, z], k = 12, s = 0) => { const X = x * k + 40, Y = y * k + 40, Z = z * k + 40, i = floor(X), j = floor(Y), l = floor(Z); let d = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const p = i + a, q = j + b, r = l + c; d = min(d, hypot(X - p - 0.2 - hash(p, q, r + s) * 0.6, Y - q - 0.2 - hash(q, r, p + s) * 0.6, Z - r - 0.2 - hash(r, p, q + s) * 0.6)); } return d; };

// a smooth line through a list of numbers or points, t from 0 to 1
export const through = (list, t) => {
  const s = clamp(t) * (list.length - 1), i = min(list.length - 2, floor(s)), e = s - i, a = list[i], b = list[i + 1], p = list[i - 1] ?? a, q = list[i + 2] ?? b;
  const one = (A, B, P, Q) => { const v = 0.5 * (2 * A + (B - P) * e + (2 * P - 5 * A + 4 * B - Q) * e * e + (3 * A - P - 3 * B + Q) * e ** 3), pad = abs(B - A) * 0.12; return clamp(v, min(A, B) - pad, max(A, B) + pad); };
  return Array.isArray(a) ? a.map((v, k) => one(v, b[k], p[k], q[k])) : one(a, b, p, q);
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export class Creature {
  constructor() { this.p = []; this.c = []; this.d = []; this.m = []; this.ix = []; }
  // hex: its colour, or [that, a second one, how much of the second], where two of them meet
  v(p, hex, part = 0, far = 0, shine = 0) { const two = Array.isArray(hex) ? hex : [hex, hex, 0]; this.p.push(p); this.c.push(two[0]); this.d.push([two[1], two[2]]); this.m.push([part, clamp(far), shine]); return this.p.length - 1; }
  // a skin over f(u, v) → [x, y, z] · round: it closes on itself as u goes round · shut: it has an inside, so its outside is turned outwards
  grid(f, nu, nv, { colour = '#888888', part = 0, far = 0, shine = 0, round = false, shut = round } = {}) {
    const start = this.p.length, first = this.ix.length, w = round ? nu : nu + 1, of = (q, ...a) => (typeof q === 'function' ? q(...a) : q);
    // looked at in nine spots round about it, so that the border between two colours runs smoothly between the corners
    const mixed = (u, v) => { const n = new Map(); for (const a of [0, -0.34, 0.34]) for (const b of [0, -0.34, 0.34]) { let q = u + a / nu; const w = clamp(v + b / nv); q = round ? (q + 1) % 1 : clamp(q); const c = colour(q, w, f(q, w)); n.set(c, (n.get(c) || 0) + (a || b ? 1 : 1.5)); } const [A, B] = [...n].sort((x, y) => y[1] - x[1]); return B ? [A[0], B[0], B[1] / (A[1] + B[1])] : A[0]; };
    for (let j = 0; j <= nv; j++) for (let i = 0; i < w; i++) { const u = i / nu, v = j / nv, p = f(u, v); this.v(p, typeof colour === 'function' ? mixed(u, v) : colour, of(part, u, v, p), of(far, u, v, p), of(shine, u, v, p)); }
    const at = (i, j) => start + j * w + (i % w); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); this.tri(a, b, c); this.tri(a, c, d); }
    if (shut) { const q = [0, 0, 0], n = this.p.length - start; for (let i = start; i < this.p.length; i++) for (let k = 0; k < 3; k++) q[k] += this.p[i][k] / n; let vol = 0; for (let i = first; i < this.ix.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => sub(this.p[this.ix[i + k]], q)); vol += dot(a, cross(b, c)); } if (vol < 0) for (let i = first; i < this.ix.length; i += 3) [this.ix[i + 1], this.ix[i + 2]] = [this.ix[i + 2], this.ix[i + 1]]; }
    return this;
  }
  tri(a, b, c) { const [p, q, r] = [this.p[a], this.p[b], this.p[c]]; if (hypot(...cross(sub(q, p), sub(r, p))) > 1e-10) this.ix.push(a, b, c); }
  // a body along z through rings [z, y, half as wide, half as high], from its nose to its tail
  //   colour(t, a, p): t 0 the nose, 1 the tail · a: 0 the back, ±PI the belly · pow: 2 an oval, more for something boxier (or a function of t) · shape(t, a, z): how much further out it is there
  loft(given, { n = 32, m = 56, pow = 2, shape = null, colour, part = 0, far = 0 } = {}) {
    const shut = ([z, y, w, h]) => (max(w, h) > 0.004 ? [[z, y, w * 0.02, h * 0.02], [z, y, w * 0.55, h * 0.55]] : []), rings = [...shut(given[0]), ...given, ...shut(given.at(-1)).reverse()]; // (its ends are closed)
    const R = (t) => through(rings, t), ang = (u) => { const a = u * TAU; return a > PI ? a - TAU : a; };
    return this.grid((u, v) => { const [z, y, w, h] = R(v), a = ang(u), e = 2 / (typeof pow === 'function' ? pow(v) : pow), k = shape ? shape(v, a, z) : 1, s = sin(a), c = cos(a); return [sign(s) * abs(s) ** e * w * k, y + sign(c) * abs(c) ** e * h * k, z]; }, n, m, { round: true, part, far, colour: typeof colour === 'function' ? (u, v, p) => colour(v, ang(u), p) : colour });
  }
  // a tube along points · rs: how thick at each of them, or [wide, high] · up: which way "high" is
  tube(pts, rs, { n = 8, m = pts.length * 4, colour, part = 0, far = (t) => t, shine = 0, up = [0, 1, 0], ridge = null } = {}) {
    const P = (t) => through(pts, t), rad = (t) => { const r = through(rs, t); return Array.isArray(r) ? r : [r, r]; }, F = []; let N = null;
    for (let j = 0; j <= m; j++) { const t = j / m, d = unit(sub(P(min(1, t + 0.01)), P(max(0, t - 0.01)))); if (!N) { N = sub(up, d.map((v) => v * dot(up, d))); if (hypot(...N) < 0.05) N = cross(d, [1, 0, 0]); } N = unit(sub(N, d.map((v) => v * dot(N, d)))); F.push([P(t), N, cross(d, N)]); }
    const f = (u, v) => { const [p, a, b] = F[Math.round(v * m)], [w, h] = rad(v), q = u * TAU, k = ridge ? ridge(v, q) : 1, x = sin(q) * w * k, y = cos(q) * h * k; return [0, 1, 2].map((i) => p[i] + b[i] * x + a[i] * y); };
    this.grid(f, n, m, { round: true, part, shine, far: typeof far === 'function' ? (u, v) => far(v) : far, colour: typeof colour === 'function' ? (u, v, p) => colour(v, u * TAU, p) : colour });
    for (const [j, d] of [[0, 1], [m, -1]]) { const s = this.p.length - (m + 1) * n + j * n - (j === m ? 1 : 0), c = this.v(F[j][0], this.c[s], this.m[s][0], this.m[s][1], this.m[s][2]); void d; for (let i = 0; i < n; i++) { const a = s + i, b = s + ((i + 1) % n), q = cross(sub(this.p[b], this.p[a]), sub(this.p[c], this.p[a])), out = sub(F[j][0], F[j ? m - 1 : 1][0]); if (dot(q, out) > 0) this.tri(a, b, c); else this.tri(b, a, c); } }
    return this;
  }
  // a flipper or a fin: its front edge and its back edge, both from the body outwards · thick: in the middle, where it begins
  wing(front, back, thick, { nu = 8, nv = 10, colour, part = PART.fin, far = (v) => v, tip = 0.25 } = {}) {
    const A = (v) => through(front, v), B = (v) => through(back, v), nor = (v) => { const e = 0.03, q = (t) => A(t).map((x, i) => (x + B(t)[i]) / 2); return unit(cross(sub(B(v), A(v)), sub(q(min(1, v + e)), q(max(0, v - e))))); }, N = Array.from({ length: nv + 1 }, (_, j) => nor(min(0.94, j / nv)));
    return this.grid((u, v) => { const top = u <= 0.5, s = top ? u * 2 : 2 - u * 2, a = A(v), b = B(v), k = (top ? 1 : -1) * thick * lerp(1, tip, v) * sqrt(max(0, sin(PI * s ** 0.75))) * (v > 0.99 ? 0 : 1), n = N[Math.round(v * nv)]; return [0, 1, 2].map((i) => lerp(a[i], b[i], s) + n[i] * k); }, nu * 2, nv, { round: true, part, far: typeof far === 'function' ? (u, v) => far(v) : far, colour: typeof colour === 'function' ? (u, v, p) => colour(v, u <= 0.5 ? u * 2 : 2 - u * 2, p) : colour });
  }
  // something flat and thin, such as a leaf or a frill · f(u, v), u across and v along
  leaf(f, nu, nv, o) { return this.grid(f, nu, nv, { part: PART.fin, ...o }); }
  ball([x, y, z], r, { n = 12, m = 8, colour = '#101418', part = 0, far = 0, shine = 0 } = {}) { const [a, b, c] = Array.isArray(r) ? r : [r, r, r]; return this.grid((u, v) => { const e = v * PI, q = u * TAU; return [x + sin(e) * cos(q) * a, y + cos(e) * b, z + sin(e) * sin(q) * c]; }, n, m, { round: true, colour, part, far, shine }); }
  // an eye looking to one side: its white, its colour and its black
  eye([x, y, z], r, side, { iris = null, white = null } = {}) { const s = side; if (white) this.ball([x, y, z], r * 1.25, { colour: white, shine: 0 }); if (iris) this.ball([x + s * r * 0.35, y, z], r, { colour: iris, shine: 1 }); this.ball([x + s * r * (iris ? 0.72 : 0.2), y, z], r * (iris ? 0.75 : 1), { colour: '#0c0f12', shine: 1 }); return this; }
  spike(a, b, r, { n = 4, colour, part = 0, far = 1, shine = 0, root = 0 } = {}) { const d = unit(sub(b, a)), u = unit(cross(d, abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), w = cross(d, u), first = this.p.length; for (let i = 0; i < n; i++) { const q = (i / n) * TAU; this.v([0, 1, 2].map((k) => a[k] + (u[k] * cos(q) + w[k] * sin(q)) * r), typeof colour === 'function' ? colour(0) : colour, part, root, shine); } const t = this.v(b, typeof colour === 'function' ? colour(1) : colour, part, far, shine); for (let i = 0; i < n; i++) this.tri(first + i, first + ((i + 1) % n), t); return this; }

  // both sides alike: make(s) with s −1 and 1
  both(make) { for (const s of [-1, 1]) make(s); return this; }

  // → as the file wants it: 1 long along z (along: 'y', upright · 'max', whichever way it is longest), its middle at the middle · low: how far below that it stands
  done({ along = 'z', low = null } = {}) {
    const L = [9, 9, 9], H = [-9, -9, -9]; for (const p of this.p) for (let k = 0; k < 3; k++) { L[k] = min(L[k], p[k]); H[k] = max(H[k], p[k]); } const size = H.map((h, k) => h - L[k]), k = 1 / (along === 'y' ? size[1] : along === 'max' ? max(...size) : size[2]), mid = H.map((h, i) => (h + L[i]) / 2), y0 = low === null ? (along === 'z' ? 0 : mid[1]) : L[1] + low / k;
    const P = this.p.map(([x, y, z]) => [x * k, (y - y0) * k, (z - mid[2]) * k]), N = P.map(() => [0, 0, 0]), weld = new Map(), to = P.map((p, i) => { const q = p.map((v) => Math.round(v * 5000)).join(), had = weld.get(q); if (had === undefined) { weld.set(q, i); return i; } return had; });
    for (let i = 0; i < this.ix.length; i += 3) { const [a, b, c] = [this.ix[i], this.ix[i + 1], this.ix[i + 2]], n = cross(sub(P[b], P[a]), sub(P[c], P[a])); for (const q of [a, b, c]) for (let j = 0; j < 3; j++) N[to[q]][j] += n[j]; }
    // only the corners that are used
    const used = new Map(), ix = this.ix.map((q) => { if (!used.has(q)) used.set(q, used.size); return used.get(q); }), list = [...used.keys()];
    return { pos: list.map((q) => P[q]), nor: list.map((q) => unit(N[to[q]])), hex: list.map((q) => this.c[q]), other: list.map((q) => this.d[q]), limb: list.map((q) => this.m[q]), ix };
  }
}
