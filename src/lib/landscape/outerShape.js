import * as THREE from 'three';
import { isFacade, parseFacade } from './facade';
import { TAU, add, cageFrom, clamp, cross, dot, ease, facing, far2, fitCage, len, lerp, meets, middle, mix, readCage, sub, unit } from './outerCage';

// The outside of a building, given a shape of its own: a skin of pods, facets or
// ripples wrapped round the whole plan. The rooms inside, and its doors, stay as drawn.
// Kept with how it stands on the map: look.outer = { k: which one, and what is different from its usual settings }
//   z: size of the pods (× what suits the building) · b: how far each bulges · y: belly · h: height (× the building's) · r: top, from pointed to flat
//   i: irregular · t: twist (degrees) · w: ripples · f: frame colour · fw: frame thickness (m) · m: fine bars · g: colours · l: light inside · p: what it is made of · s: seed
//   q: shaped by hand: its own planes and corners (see outerCage.js), instead of being laid out by z, y, r, i, e, j, t and w
//   e: pods taller than wide · j: an uneven outline and skyline · x: colours running into each other · a: how far you see in through the glass
export const OUTERS = [
  { key: 'cluster', label: 'Jewel-glass tower', d: { n: 4.4, b: 0.75, y: 0.16, h: 2.5, r: 0.9, i: 0.8, t: 0, w: 0, e: 1.6, j: 0.7, x: 0.6, a: 0.45, f: '#2b3038', fw: 0.34, m: 0.5, l: 0.5, p: 'glass', g: ['#f5971f', '#f7c33c', '#c8207f', '#17a3b5', '#1f62b8', '#6a9a35', '#f3c3a4', '#cf7fd0'] } },
  { key: 'pods', label: 'Stained-glass pods', d: { n: 3.9, b: 0.9, y: 0.22, h: 1.25, r: 0.75, i: 0.7, t: 0, w: 0, f: '#17131a', fw: 0.2, m: 0.6, l: 0.45, p: 'glass', g: ['#f0a030', '#c0307a', '#1f8f93', '#2a4fc0', '#4f9a4a', '#f2b48c'] } },
  { key: 'pebbles', label: 'Smooth pebbles', d: { n: 3.2, b: 1, y: 0.12, h: 1.2, r: 0.7, i: 0.8, t: 0, w: 0, f: '#3b3532', fw: 0.1, m: 0, l: 0.12, p: 'stone', g: ['#d8cbb8', '#b9a894', '#8f9a94', '#c9b7a6'] } },
  { key: 'gem', label: 'Cut gem', d: { n: 5, b: 0.15, y: 0.05, h: 1.5, r: 0.2, i: 0.5, t: 0, w: 0, f: '#d9c08a', fw: 0.1, m: 0, l: 0.45, p: 'glass', g: ['#5b3fc0', '#7a54e0', '#4530a0', '#8f6cf0'] } },
  { key: 'twist', label: 'Twisted tower', d: { n: 2.2, b: 0.12, y: 0, h: 2.6, r: 0.92, i: 0.12, t: 120, w: 0, f: '#e8ecee', fw: 0.12, m: 0, l: 0.3, p: 'glass', g: ['#7fb8d0', '#9accd8', '#5f9ec0', '#b8dce0'] } },
  { key: 'ripple', label: 'Rippled shell', d: { n: 1.8, b: 0.25, y: 0.1, h: 1.35, r: 0.7, i: 0.25, t: 40, w: 0.7, f: '#f3ead8', fw: 0.08, m: 0, l: 0.1, p: 'metal', g: ['#e8b878', '#f0cfa0', '#d99a68', '#f6e2c4'] } },
  { key: 'dome', label: 'Geodesic dome', d: { n: 2.4, b: 0.06, y: 0, h: 1.3, r: 0.45, i: 0, t: 0, w: 0, f: '#f4f4f0', fw: 0.12, m: 0, l: 0.2, p: 'glass', g: ['#bfe0e8', '#cfeae4', '#a8d0e0'] } },
  { key: 'planes', label: 'Angled planes', d: { n: 5.6, b: 0, y: 0.05, h: 1.45, r: 0.7, i: 0.9, t: 0, w: 0, j: 0.6, f: '#3a3f45', fw: 0.12, m: 0, l: 0.15, p: 'stone', g: ['#ece6da', '#d9cfbd', '#c98f62', '#8f9ca3'] } },
].map((o) => ({ ...o, d: { e: 1, j: 0, x: 0, a: 0, ...o.d } }));
export const outerOfKey = (k) => OUTERS.find((o) => o.key === k) || null;
export const OUTER_MADE = [['glass', 'Glass, lit from inside'], ['metal', 'Polished metal'], ['stone', 'Smooth stone or plaster']];
export const GLASS_SETS = [
  ['Jewels', ['#f0a030', '#c0307a', '#1f8f93', '#2a4fc0', '#4f9a4a', '#f2b48c']], ['Sunset', ['#f6b04a', '#ee6f4e', '#c93f6a', '#7a3a8a', '#ffd9a0']], ['Lagoon', ['#1f6f8f', '#2fa8a0', '#7fd8c8', '#23479a', '#bfeee0']],
  ['Forest', ['#2f6b3f', '#6f9a3a', '#c9b84a', '#1f5a52', '#a8c87a']], ['Rose', ['#e8a0a8', '#c85a78', '#f4d0c8', '#9a3f6a', '#f0b890']], ['Moon', ['#8f9fd0', '#c8d0f0', '#5a5f9a', '#e4e8fa', '#7a6fb8']], ['Embers', ['#e0501f', '#f59a2a', '#8a1f1f', '#ffcf5a', '#4a1a1a']],
];
// Its sliders: [setting, what it is called, from, to, step, for a value in words]
const pc = (v) => `${Math.round(v * 100)}%`;
export const OUTER_SLIDERS = [
  ['z', 'Size of each pod', 0.4, 3, 0.05, (v) => `${v.toFixed(2)}×`], ['b', 'How far they bulge', 0, 1.5, 0.05, pc], ['y', 'Belly', 0, 0.8, 0.02, pc], ['h', 'Height', 0.7, 6, 0.05, (v) => `${v.toFixed(2)}×`], ['r', 'Top: pointed to flat', 0, 1, 0.05, pc], ['i', 'Irregular', 0, 1, 0.05, pc], ['e', 'Tall pods', 0.6, 2.5, 0.05, (v) => `${v.toFixed(2)}×`], ['j', 'Uneven outline and skyline', 0, 1, 0.05, pc],
  ['t', 'Twist', -360, 360, 5, (v) => `${v}°`], ['w', 'Ripples', 0, 1, 0.05, pc], ['fw', 'Thickness of the frames', 0, 0.6, 0.02, (v) => (v ? `${Math.round(v * 100)} cm` : 'none')], ['m', 'Fine bars', 0, 1, 0.05, (v) => (v ? pc(v) : 'none')], ['x', 'Colours run together', 0, 1, 0.05, pc], ['a', 'See in through the glass', 0, 1, 0.05, pc], ['l', 'Light inside', 0, 1, 0.05, pc],
];
export const SCULPTED = ['h', 'b', 'fw', 'm', 'x', 'a', 'l']; // the ones that still say something once it is shaped by hand
const hex = (c) => /^#[0-9a-f]{6}$/i.test(c || '');
// what is kept → what is kept, checked (undefined: as drawn)
export const PLAIN = { k: 'plain' }; // as drawn, even where its floorplan has a shape outside
export function parseOuter(v) {
  if (v?.k === 'plain') return PLAIN; if (isFacade(v)) return parseFacade(v); // (a model of the person's own: see facade.js)
  const o = v && typeof v === 'object' ? outerOfKey(v.k) : null; if (!o) return undefined; const out = { k: o.key };
  for (const [k, , lo, hi] of OUTER_SLIDERS) { const n = Number(v[k]); if (v[k] !== undefined && Number.isFinite(n) && n !== (k === 'z' ? 1 : o.d[k])) out[k] = Math.max(lo, Math.min(hi, n)); }
  if (hex(v.f) && v.f !== o.d.f) out.f = v.f; if (OUTER_MADE.some(([p]) => p === v.p) && v.p !== o.d.p) out.p = v.p; if (Number.isFinite(Number(v.s)) && Number(v.s)) out.s = Number(v.s) | 0; if (v.q && readCage(v.q)) out.q = v.q;
  const g = Array.isArray(v.g) ? v.g.filter(hex).slice(0, 8) : []; if (g.length && g.join() !== o.d.g.join()) out.g = g; return out;
}
export const outerFull = (v) => { const o = v && outerOfKey(v.k); return o ? { s: 1, z: 1, ...o.d, ...v } : null; };

// The shape kept with a floorplan itself, for wherever it stands (near the start of what is saved: see serializePlan)
export const outerIn = (data) => { const d = String(data || ''), i = d.slice(0, 1500).indexOf('"outer":{'), j = i < 0 ? -1 : d.indexOf('}', i); if (j < 0) return undefined; try { return parseOuter(JSON.parse(d.slice(i + 8, j + 1))); } catch { return undefined; } };
// …and the one a building has where it stands: its own there, or its floorplan's
export const outerOn = (look, data) => { const o = look?.outer || outerIn(data); return o && o.k !== 'plain' ? o : undefined; };

// ── making it ──
const random = (seed) => { let q = (seed * 7919 + 101) % 2147483647 || 1; const r = () => { q = (q * 48271) % 2147483647; return q / 2147483647; }; r(); r(); return r; };

// the outline round all its walls, as the distance from its middle each way
function outlineOf(model) {
  const pts = (model.walk?.walls || []).flatMap(([a, b, c, d]) => [[a, b], [c, d]]); if (pts.length < 3) { const w = model.width / 2, d = model.depth / 2; pts.push([-w, -d], [w, -d], [w, d], [-w, d]); }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (l) => { const h = []; for (const p of l) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...half(pts), ...half([...pts].reverse())], xs = hull.map((p) => p[0]), zs = hull.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, N = 180;
  const raw = Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU, dx = Math.cos(a), dz = Math.sin(a); let best = 0.5; hull.forEach(([x, z], k) => { const [p, q] = hull[(k + 1) % hull.length], ex = p - x, ez = q - z, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) return; const t = ((x - cx) * ez - (z - cz) * ex) / den, u = ((x - cx) * dz - (z - cz) * dx) / den; if (t > 0 && u > -0.001 && u < 1.001) best = Math.max(best, t); }); return best + 0.3; });
  const at = (a) => { const f = ((((a / TAU) % 1) + 1) % 1) * N, i = Math.floor(f) % N; return mix(raw[i], raw[(i + 1) % N], f - Math.floor(f)); };
  return { cx, cz, at, w: (Math.max(...xs) - Math.min(...xs)) / 2 + 0.3, d: (Math.max(...zs) - Math.min(...zs)) / 2 + 0.3, mean: raw.reduce((s, v) => s + v, 0) / N };
}

// The corners round each pod, in order, from which one owns each point of a grid wrapped round the building (its last row is all one point)
function roundEach(owner, grid, count, GA, GF) {
  // every pod in one piece: bits cut off from the rest of it go to whatever is beside them
  const at = (j, i) => j * GA + i, lab = owner.flat(), beside = (v) => { const j = Math.floor(v / GA), i = v % GA; return j === GF ? Array.from({ length: GA }, (_, q) => at(GF - 1, q)) : [at(j, (i + 1) % GA), at(j, (i + GA - 1) % GA), ...(j ? [at(j - 1, i), at(j - 1, (i + GA - 1) % GA)] : []), ...(j < GF ? [at(j + 1, i), at(j + 1, (i + 1) % GA)] : [])]; };
  const seen = new Uint8Array(lab.length), most = Array(count).fill(null), loose = []; for (let v = 0; v <= at(GF, 0); v++) { if (seen[v]) continue; const k = lab[v], bit = [v]; seen[v] = 1; for (let q = 0; q < bit.length; q++) for (let b of beside(bit[q])) { if (b > at(GF, 0)) b = at(GF, 0); if (!seen[b] && lab[b] === k) { seen[b] = 1; bit.push(b); } } const was = most[k]; if (!was || bit.length > was.length) { if (was) loose.push(was); most[k] = bit; } else loose.push(bit); }
  let lost = loose.flat(); const out = new Set(lost); for (let go = 0; lost.length && go < 400; go++) { const now = []; for (const v of lost) { const b = beside(v).map((q) => Math.min(q, at(GF, 0))).find((q) => !out.has(q)); if (b !== undefined) now.push([v, lab[b]]); } if (!now.length) break; now.forEach(([v, k]) => { lab[v] = k; out.delete(v); }); lost = lost.filter((v) => out.has(v)); }
  for (let i = 1; i < GA; i++) lab[at(GF, i)] = lab[at(GF, 0)];
  // then along its border, with it always on the same side
  const next = Array.from({ length: count }, () => new Map()), corner = new Map(), P = (v) => grid[Math.floor(v / GA)][v % GA], edge = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`), half = (a, b) => { const k = edge(a, b); if (!corner.has(k)) { const p = lerp(P(a), P(b), 0.5); p[1] = 0; corner.set(k, p); } return corner.get(k); };
  for (let j = 0; j < GF; j++) for (let i = 0; i < GA; i++) { const i2 = (i + 1) % GA, q = [at(j, i), at(j + 1, i), at(j + 1, i2), at(j, i2)]; for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { const l = t.map((v) => lab[v]); if (l[0] === l[1] && l[1] === l[2]) continue; const mid = l[0] !== l[1] && l[1] !== l[2] && l[0] !== l[2] ? lerp(lerp(P(t[0]), P(t[1]), 0.5), P(t[2]), 1 / 3) : null; for (const k of new Set(l)) { let from, to; for (let e = 0; e < 3; e++) { const a = e, b = (e + 1) % 3; if (l[a] === k && l[b] !== k) from = edge(t[a], t[b]); if (l[a] !== k && l[b] === k) to = edge(t[a], t[b]); } next[k].set(from, [to, mid]); } } }
  for (let i = 0; i < GA; i++) { const a = at(0, (i + 1) % GA), b = at(0, i); if (lab[a] === lab[b]) continue; let e = i; while (lab[at(0, (e + GA - 1) % GA)] === lab[b]) e = (e + GA - 1) % GA; const c = at(0, e), d = at(0, (e + GA - 1) % GA); next[lab[b]].set(edge(a, b), [edge(c, d), half(a, b), half(c, d)]); } // (and along the ground)
  return next.map((m) => { let best = []; const done = new Set(); for (const start of m.keys()) { if (done.has(start)) continue; const loop = []; for (let k = start; k !== undefined && !done.has(k); ) { done.add(k); const [to, ...pts] = m.get(k) || []; loop.push(...pts.filter(Boolean)); k = to; } if (loop.length > best.length) best = loop; } return best; });
}
// The building's model with this outside: { …, geo: { …, panes, frames }, outer: { …, crowns: the top of each plane shaped by hand } }
//   held: its planes, instead of the ones kept with it (while they are being shaped) · quick: without the fine bars · laid: a list to put every pod in, as it is laid out
export function outerModel(model, value, { held = null, quick = false, laid = null } = {}) {
  const o = outerFull(value); if (!o) return model; let rnd = random(o.s); if (quick) o.m = 0; const O = outlineOf(model); o.n *= o.z * clamp(Math.sqrt(O.mean / 6), 0.75, 2.6); const H = Math.max(3.2, model.height * o.h), twist = (o.t * Math.PI) / 180, cage = laid ? null : held || (o.q && fitCage(readCage(o.q), { ...O, h: H })), side = mix(1, 0.2, o.r), up = mix(1, 0.8, o.r);
  // its skin: a (way round), f (0 at the ground, 1 at the crown) → a point
  const waves = Math.max(5, Math.round(O.mean * 1.1)), turnsOf = random(o.s + 41), ph = Array.from({ length: 6 }, () => turnsOf() * TAU), sky = (a) => (Math.cos(2 * a + ph[0]) * 0.6 + Math.cos(3 * a + ph[1]) * 0.5 + Math.cos(5 * a + ph[2]) * 0.3) / 1.1, lumps = (a, v) => (Math.cos(2 * a + ph[3] + v * 2.3) * 0.5 + Math.cos(3 * a + ph[4] - v * 3.1) * 0.5 + Math.cos(4 * a + ph[5] + v * 4) * 0.3) / 1.1;
  const real = (a, f) => {
    const q = clamp(f, 0, 1) * (Math.PI / 2), y = H * Math.sin(q) ** up * (o.j ? 1 + o.j * 0.3 * sky(a) * ease(f / 0.6) * (1 - ease((f - 0.7) / 0.3)) : 1), rise = ease((y - 2.2) / Math.max(1, H - 2.2)); let r = O.at(a - twist * rise) * Math.max(0, Math.cos(q)) ** side;
    r *= 1 + o.y * Math.sin(Math.PI * clamp(y / H, 0, 1) ** 0.85); if (o.w) r *= 1 + o.w * 0.09 * Math.sin(waves * a + (y / H) * 5) * ease(y / 3); if (o.j) r *= 1 + o.j * 0.24 * lumps(a, y / H) * ease(y / (H * 0.3)); return [O.cx + Math.cos(a) * r, y, O.cz + Math.sin(a) * r];
  };
  // the pods are laid out on it squeezed down, and stretched up again when they are made
  const E = cage ? 1 : o.e, skin = E === 1 ? real : (a, f) => { const p = real(a, f); p[1] /= E; return p; }, tall = (p) => [p[0], p[1] * E, p[2]];
  const out = (a, f, at = skin) => { const f0 = clamp(f, 0, 0.985), n = unit(cross(sub(at(a, f0 + 0.012), at(a, f0 - 0.012 < 0 ? 0 : f0 - 0.012)), sub(at(a + 0.02, f0), at(a - 0.02, f0)))), p = at(a, f0); return n[0] * (p[0] - O.cx) + n[2] * (p[2] - O.cz) + n[1] * 0.5 < 0 ? n.map((v) => -v) : n; };
  const onto = (p) => { const a = Math.atan2(p[2] - O.cz, p[0] - O.cx); let lo = 0, hi = 1; for (let i = 0; i < 13; i++) { const u = lo + (hi - lo) / 3, v = hi - (hi - lo) / 3; if (far2(skin(a, u), p) < far2(skin(a, v), p)) hi = v; else lo = u; } return [a, (lo + hi) / 2]; };

  // ── where the pods are: spread evenly over it ──
  const A = 72, F = 26, cells = []; let area = cage ? cage.n ** 2 * 0.8 * cage.f.length : 0; if (!cage) for (let i = 0; i < A; i++) for (let j = 0; j < F; j++) { const a = (i / A) * TAU, f = j / F, p = skin(a, f), s = len(cross(sub(skin(a + TAU / A, f), p), sub(skin(a, f + 1 / F), p))); area += s; cells.push([area, i, j]); }
  const pick = () => { const t = rnd() * area; let lo = 0, hi = cells.length - 1; while (lo < hi) { const k = (lo + hi) >> 1; if (cells[k][0] < t) lo = k + 1; else hi = k; } const [, i, j] = cells[lo], a = ((i + rnd()) / A) * TAU, f = (j + rnd()) / F; return skin(a, f); };
  const count = cage ? 0 : clamp(Math.round(area / (o.n * o.n * 0.8)), 5, 420), n = cage ? cage.n : Math.max(o.n, Math.sqrt(area / (count * 0.8))), sites = []; const tries = count > 200 ? 8 : 16;
  while (sites.length < count) { let best = null, d = -1; for (let i = 0; i < tries; i++) { const p = pick(); let near = Infinity; for (const q of sites) { near = Math.min(near, far2(p, q)); if (near < d) break; } if (near > d) { d = near; best = p; } } sites.push(best); }
  const samples = Array.from({ length: count * 14 }, pick); for (let step = Math.round((1 - o.i) * 5) + 1; step > 0; step--) { const sum = sites.map(() => [0, 0, 0, 0]); for (const p of samples) { let k = 0, d = Infinity; for (let i = 0; i < count; i++) { const e = far2(p, sites[i]); if (e < d) { d = e; k = i; } } const s = sum[k]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; } sum.forEach((s, i) => { if (s[3]) sites[i] = skin(...onto([s[0] / s[3], s[1] / s[3], s[2] / s[3]])); }); }

  // ── shapes ──
  const sets = { panes: { p: [], n: [], c: [] }, frames: { p: [], n: [], c: [] }, core: { p: [], n: [], c: [] }, shine: { p: [], n: [], c: [] } }, C = new THREE.Color(), hsl = {}, rgb = (c) => { C.set(c); return [C.r, C.g, C.b]; }, dark = rgb(o.f), under = dark.map((v) => v * 0.55);
  const tri = (set, a, b, c, col, na, nb = na, nc = na) => { const s = sets[set]; s.p.push(...a, ...b, ...c); if (!na) na = nb = nc = unit(cross(sub(b, a), sub(c, a))); s.n.push(...na, ...nb, ...nc); s.c.push(...col, ...col, ...col); };
  const quad = (set, a, b, c, d, col, nm) => { tri(set, a, b, c, col, nm); tri(set, a, c, d, col, nm); };
  const beam = (a, b, w, deep, normal, col = dark) => { // a bar from a to b, standing out of the skin
    const d = unit(sub(b, a)), s = unit(cross(d, normal)), t = unit(cross(s, d)), h = w / 2, P = (e, i, j) => add(add(e, s, i * h), t, j); if (len(sub(b, a)) < 0.01) return;
    quad('frames', P(a, -1, deep), P(b, -1, deep), P(b, 1, deep), P(a, 1, deep), col, t); for (const g of [-1, 1]) quad('frames', P(a, g, -deep * 0.6), P(b, g, -deep * 0.6), P(b, g, deep), P(a, g, deep), col, s.map((v) => v * g));
  };
  // the frame round a pod, its edges rounded off
  const rounded = o.k === 'cluster' || o.k === 'pods', frame = (a, b, w, deep, normal) => {
    if (!rounded) { beam(a, b, w, deep, normal); return; } const d = unit(sub(b, a)); if (len(sub(b, a)) < 0.01) return; const s = unit(cross(d, normal)), t = unit(cross(s, d)), h = w / 2, A1 = add(a, d, -h * 0.5), B1 = add(b, d, h * 0.5), ring = [[-1, -0.7], [-1, 0.35], [-0.6, 0.9], [0, 1], [0.6, 0.9], [1, 0.35], [1, -0.7]], P = (e, [i, j]) => add(add(e, s, i * h), t, j * deep), nm = ([i, j]) => unit(add(s.map((v) => v * i), t, Math.max(0, j) * 1.1));
    for (let i = 1; i < ring.length; i++) { const p = ring[i - 1], q = ring[i]; tri('frames', P(A1, p), P(B1, p), P(B1, q), dark, nm(p), nm(p), nm(q)); tri('frames', P(A1, p), P(B1, q), P(A1, q), dark, nm(p), nm(q), nm(q)); }
  };
  let into = 'panes'; const LIT = '#f2cf86', crowns = [], hues = o.g.length ? o.g : ['#cccccc'], chosen = [], deep = o.b * n * 0.42, targetOf = (m) => Math.max(n * n * 0.3 * 0.03 ** m, area / 5200); let fine = o.m, target = targetOf(fine);
  const one = {}, two = {}, hueOf = (c) => { C.set(c).getHSL(one); return one.h; }, apart = (a, b) => { const d = Math.abs(hueOf(a) - hueOf(b)); return Math.min(d, 1 - d); }, mingle = (a, b, t) => { C.set(a).getHSL(one); C.set(b).getHSL(two); const d = ((two.h - one.h + 1.5) % 1) - 0.5; C.setHSL((one.h + d * t + 1) % 1, mix(one.s, two.s, t), mix(one.l, two.l, t)); }; // (round the colour wheel, so it never goes grey)
  const shade = (c, more, q) => { if (c.to) { let m = [0, 0, 0]; for (const p of q) m = add(m, p, 1 / q.length); mingle(c.from, c.to, clamp(ease(dot(sub(m, c.mid), c.way) / c.wide * 0.6 + 0.5) + (rnd() - 0.5) * 0.35, 0, 1) * o.x); } else C.set(c); C.getHSL(hsl); const e = o.p === 'glass' ? 1 : 0.35; C.setHSL((hsl.h + (rnd() - 0.5) * 0.045 * e + 1) % 1, clamp(hsl.s * (1 + (rnd() - 0.5) * 0.3 * e), 0, 1), clamp(hsl.l * (more + (rnd() - 0.5) * 0.36 * e), 0.02, 0.96)); return [C.r, C.g, C.b]; };
  // one facet, cut into little irregular panes with thin bars between
  const facet = (poly, normal, hue, bright) => {
    const todo = [poly]; let guard = 0;
    while (todo.length && guard++ < 500) {
      const q = todo.pop(); let size = 0; for (let i = 2; i < q.length; i++) size += len(cross(sub(q[i - 1], q[0]), sub(q[i], q[0]))) / 2; if (size < 1e-4) continue;
      if (!fine || size < target * (0.55 + rnd() * 0.9)) { const col = shade(hue, bright, q); for (let i = 2; i < q.length; i++) tri(into, q[0], q[i - 1], q[i], col, normal); continue; }
      const L = q.map((p, i) => len(sub(q[(i + 1) % q.length], p))), i = L.indexOf(Math.max(...L)), order = q.map((_, k) => k).filter((k) => k !== i && (q.length < 4 || (k !== (i + 1) % q.length && k !== (i + q.length - 1) % q.length))), j = o.k === 'cluster' ? order[Math.floor(rnd() * order.length)] : order.sort((x, y) => L[y] - L[x])[0], odd = o.k === 'cluster' ? 0.5 * o.i : 0.3, s = 0.5 + (rnd() - 0.5) * odd, e = 0.5 + (rnd() - 0.5) * odd;
      const P = lerp(q[i], q[(i + 1) % q.length], s), Q = lerp(q[j], q[(j + 1) % q.length], e), one = [P], two = [Q]; for (let k = (i + 1) % q.length; ; k = (k + 1) % q.length) { one.push(q[k]); if (k === j) break; } one.push(Q); for (let k = (j + 1) % q.length; ; k = (k + 1) % q.length) { two.push(q[k]); if (k === i) break; } two.push(P);
      todo.push(one, two); if (into === 'shine') beam(P, Q, 0.09, 0.05, normal); else if (o.fw) beam(P, Q, Math.min(0.05, o.fw * 0.25), 0.018, normal);
    }
  };
  // Which pod each bit of the skin is nearest to, and the way round each: the corners where three
  // meet are the very same ones for all three, so there is never a gap however the skin bends.
  const GA = cage ? 0 : clamp(Math.round((O.mean * TAU) / (n * 0.13)), 72, 300), GF = cage ? -1 : clamp(Math.round((H * 1.3) / E / (n * 0.13)), 36, 130), grid = [], owner = [];
  for (let j = 0; j <= GF; j++) { const pts = [], own = []; for (let i = 0; i < GA; i++) { if (j === GF && i) { pts.push(pts[0]); own.push(own[0]); continue; } const p = skin((i / GA) * TAU, j / GF); let k = 0, d = Infinity; for (let q = 0; q < count; q++) { const e = far2(p, sites[q]); if (e < d) { d = e; k = q; } } pts.push(p); own.push(k); } grid.push(pts); owner.push(own); }
  const ring = cage ? [] : roundEach(owner, grid, count, GA, GF);
  const sees = o.p === 'glass' ? o.a : 0;
  const pod = (s, k, own) => { // own: shaped by hand
    const pts = own ? own.pts : ring[k]; let N = facing(pts); if (len(N) < 0.5) N = unit([s[0] - O.cx, 1, s[2] - O.cz]); if (own) { rnd = random(o.s + own.s * 13 + 7); fine = own.m === 'g' && o.p !== 'glass' && !quick ? Math.max(o.m, 0.4) : o.m; target = targetOf(fine); } else s = middle(pts);
    let e1 = unit(Math.abs(N[1]) > 0.9 ? cross(N, [1, 0, 0]) : cross([0, 1, 0], N)), poly = pts.map((p) => { const d = sub(p, s); return [dot(d, e1), dot(d, cross(N, e1)), 0, p]; }); const e2 = cross(N, e1);
    const centre = poly.reduce((t, p) => add(t, p[3], 1 / poly.length), [0, 0, 0]), onSkin = (u, v) => { if (own) return centre; const p = skin(...onto(add(add(s, e1, u), e2, v))), d = sub(p, centre); return Math.abs(dot(d, N)) > n * 0.45 || len(d) > n * 0.8 ? centre : p; };
    const mid = [0, 1].map((i) => poly.reduce((t, p) => t + p[i], 0) / poly.length), wide = poly.reduce((t, p) => t + Math.hypot(p[0] - mid[0], p[1] - mid[1]), 0) / poly.length, smaller = clamp(1 - (o.fw * 0.55 + 0.02) / wide, 0.4, 0.98);
    const kept = laid && poly.map((p) => ({ of: p[3], at: [p[3][0], p[3][1] * E, p[3][2]] }));
    if (o.k === 'pebbles') for (let r = 0; r < 2; r++) poly = poly.flatMap((p, i) => { const q = poly[(i + 1) % poly.length]; return [0.22, 0.78].map((t) => [mix(p[0], q[0], t), mix(p[1], q[1], t), 0, lerp(p[3], q[3], t)]); });
    const ground = (p) => [p[0], Math.max(0.01, p[1]), p[2]]; if (E !== 1) { poly = poly.map((p) => [p[0], p[1], 0, tall(p[3])]); N = unit([N[0], N[1] / E, N[2]]); e1 = unit([e1[0], e1[1] * E, e1[2]]); } const heart = tall(onSkin(...mid)), rim = poly.map((p) => ground(lerp(heart, p[3], smaller))), way = (p, c) => [mix(heart[0], p[0], c), mix(heart[1], p[1], c), mix(heart[2], p[2], c)], bulge = deep * Math.min(1.15, wide / (n * 0.5)) * (own ? own.b / 10 : 1); into = own?.m === 's' ? 'frames' : own?.m === 'g' && o.p !== 'glass' ? 'shine' : 'panes';
    const near = own ? [] : chosen.filter((c) => far2(c.at, s) < (n * 1.75) ** 2).map((c) => c.hue); let hue = own ? (typeof own.c === 'string' ? own.c : into === 'shine' ? LIT : hues[own.c % hues.length]) : hues[Math.floor(rnd() * hues.length)]; for (let i = 0; i < 6 && near.includes(hue); i++) hue = hues[Math.floor(rnd() * hues.length)]; chosen.push({ at: s, hue }); laid?.push({ pts: kept, c: hues.indexOf(hue) }); crowns.push(add(heart, N, bulge * 1.16)); let glow = hue; if (o.x && into !== 'frames' && typeof own?.c !== 'string') { const like = hues.filter((c) => c !== hue).sort((p, q) => apart(p, hue) - apart(q, hue)).slice(0, 3), to = like.length ? like[Math.floor(rnd() * like.length)] : hue, w = rnd() * TAU; glow = { from: hue, to, mid: heart, wide, way: unit(add(e1.map((v) => v * Math.cos(w)), cross(N, e1), Math.sin(w))) }; }
    if (o.k === 'pebbles') { // round and smooth
      const steps = 5, col = shade(hue, 1), ring = (i) => { const q = (i / steps) * (Math.PI / 2); return rim.map((p) => { const w = way(p, Math.cos(q)); return { p: ground(add(w, N, Math.sin(q) * bulge)), n: unit(add(unit(sub(p, heart)).map((v) => v * Math.cos(q) * Math.max(0.15, bulge / wide)), N, Math.max(0.05, Math.sin(q)))) }; }); };
      let was = ring(0); for (let i = 1; i <= steps; i++) { const now = i === steps ? null : ring(i), top = { p: add(heart, N, bulge), n: N }; was.forEach((p, j) => { const q = was[(j + 1) % was.length]; if (!now) tri(into, p.p, q.p, top.p, col, p.n, q.n, top.n); else { const r = now[(j + 1) % was.length], t = now[j]; tri(into, p.p, q.p, r.p, col, p.n, q.n, r.n); tri(into, p.p, r.p, t.p, col, p.n, r.n, t.n); } }); was = now || was; }
    } else {
      const lean = add([0, 0, 0], e1, (rnd() - 0.5) * wide * 0.35 * o.i), flat = bulge < 0.12, inner = rim.map((p) => ground(add(add(way(p, (o.k === 'cluster' ? 0.68 : 0.56) + rnd() * 0.12 * o.i), N, bulge * (0.82 + rnd() * 0.36 * o.i)), lean))), crown = add(add(heart, N, bulge * 1.16), lean);
      if (flat) { const q = add(heart, N, bulge); rim.forEach((p, i) => { const l = [p, rim[(i + 1) % rim.length], q], nm = facing(l); facet(l, dot(nm, N) < 0 ? nm.map((v) => -v) : nm, glow, 1); if (into === 'shine') beam(p, q, 0.09, 0.05, N); }); } else rim.forEach((p, i) => { const j = (i + 1) % rim.length, l = [p, rim[j], inner[j], inner[i]], t = [inner[i], inner[j], crown], turned = (q) => { const nm = facing(q); return dot(nm, N) < 0 ? nm.map((v) => -v) : nm; }; facet(l, turned(l), glow, 0.92); facet(t, turned(t), glow, 1.06); if (o.fw) { beam(p, inner[i], o.fw * 0.42, 0.035, N); beam(inner[i], inner[j], o.fw * 0.42, 0.035, N); if (o.m) beam(inner[i], crown, Math.min(0.06, o.fw * 0.3), 0.02, N); } });
    }
    if (sees || own) rim.forEach((p, i) => { const j = (i + 1) % rim.length; quad('frames', p, rim[j], ground(poly[j][3]), ground(poly[i][3]), dark, N); }); // no light between the pods
    if (o.fw) rim.forEach((p, i) => { const q = rim[(i + 1) % rim.length], mm = lerp(p, q, 0.5), o1 = unit(add(N, unit(sub(mm, heart)), 0.35)); frame(p, q, o.fw, o.fw * 0.55, o1); });
  };
  if (cage) cage.f.forEach((f, k) => { const pts = f.v.map((i) => cage.v[i]); pod(middle(pts), k, { ...f, pts }); }); else sites.forEach((s, k) => { if (ring[k].length > 2) pod(s, k); });
  if (laid) return { ...O, h: H, n };
  const hats = cage ? cage.f.flatMap((f, k) => { const pts = f.v.map((i) => cage.v[i]), c = middle(pts), up = sub(crowns[k], c), top = pts.map((p) => add(lerp(c, p, 0.78), up)); return pts.flatMap((p, q) => { const j = (q + 1) % pts.length; return [[p, pts[j], top[j], k], [p, top[j], top[q], k], [top[q], top[j], crowns[k], k]]; }); }) : [], flats = cage ? cage.f.flatMap((f, k) => { const pts = f.v.map((i) => cage.v[i]), c = middle(pts); return pts.map((p, q) => [p, pts[(q + 1) % pts.length], c, k]); }) : [];
  // what shows between them
  const seen = sees, warm = new THREE.Color('#ff9a2e'), cool = new THREE.Color(hues[hues.length > 3 ? 3 : 0]).lerp(warm, 0.35), storey = 3.1;
  const rooms = () => { // the same lit rooms, behind planes shaped by hand: each drawn in towards the middle, but never out through another
    const inn = cage.v.map((p, i) => { const to = [mix(O.cx, p[0], 0.68), p[1] * 0.74, mix(O.cz, p[2], 0.68)], gone = sub(to, p), far = len(gone); if (far < 0.01) return p; const d = unit(gone), hit = meets(flats.filter((t) => !cage.f[t[3]].v.includes(i)), p, d, far * 1.5); return hit ? add(p, d, Math.min(far, hit.t * 0.55)) : to; });
    const part = (q, w, lo, hi) => { for (const [at, s] of [[lo, 1], [hi, -1]]) { const l = []; q.forEach((p, i) => { const r = q[(i + 1) % q.length], a = (dot(p, w) - at) * s, b = (dot(r, w) - at) * s; if (a >= 0) l.push(p); if (a >= 0 !== b >= 0) l.push(lerp(p, r, a / (a - b))); }); q = l; if (q.length < 3) return []; } return q; }, step = clamp(H / 40, 0.28, 0.8), wide = clamp(O.mean / 11, 0.5, 2);
    cage.f.forEach((f) => { rnd = random(f.s * 31 + 3); const loop = f.v.map((i) => inn[i]), c = middle(loop), N = facing(loop), along = Math.abs(N[1]) > 0.95 ? [1, 0, 0] : unit([N[2], 0, -N[0]]), up = [0, 1, 0], range = (w) => { const v = loop.map((p) => dot(p, w)); return [Math.min(...v), Math.max(...v)]; }, [y0, y1] = range(up), [u0, u1] = range(along);
      loop.forEach((p, i) => { const t = [p, loop[(i + 1) % loop.length], c]; for (let y = Math.floor(y0 / step) * step; y < y1 + 0.001; y += step) { const row = part(t, up, y, y + step); if (row.length < 3) continue; for (let u = u0; u < u1 + 0.001; u += wide) { const cell = part(row, along, u, u + wide); if (cell.length < 3) continue; const m = y + step / 2, slab = Math.abs(m / storey - Math.round(m / storey)) * storey < 0.28 && m > 1.5, v = slab ? 0.06 : 0.2 + rnd() ** 2 * 0.8; C.copy(warm).lerp(cool, ease(m / H) * 0.75); const col = [C.r * v, C.g * v, C.b * v]; for (let q = 2; q < cell.length; q++) tri('core', cell[0], cell[q - 1], cell[q], col, N); } } }); });
  };
  const back = (a, f) => { const q = real(a, f), nm = out(a, f, real), k = seen ? 0.68 : 0.88, p = [mix(O.cx, q[0], k), q[1] * (seen ? 0.74 : 0.97), mix(O.cz, q[2], k)]; return add(p, nm, -Math.min(O.mean * 0.3, 0.12 + o.fw * 0.3 + (n * n * 0.16) / O.mean)); }, BA = seen ? 72 : 60, BF = seen ? 40 : 16; if (cage) { if (seen) rooms(); } else for (let i = 0; i < BA; i++) for (let j = 0; j < BF; j++) { const [a0, a1] = [i, i + 1].map((q) => (q / BA) * TAU), [f0, f1] = [j, j + 1].map((q) => q / BF), P = back(a0, f0), Q = back(a1, f0), S = back(a1, f1), T = back(a0, f1), nm = out((a0 + a1) / 2, (f0 + f1) / 2, real); if (seen) { /* lit rooms: warm below, taking the colour of the glass higher up, with the floors as dark lines */ const m = (P[1] + T[1]) / 2, slab = Math.abs(m / storey - Math.round(m / storey)) * storey < 0.28 && m > 1.5, v = slab ? 0.06 : 0.2 + rnd() ** 2 * 0.8; C.copy(warm).lerp(cool, ease(m / H) * 0.75); const col = [C.r * v, C.g * v, C.b * v]; if (j < BF - 1) quad('core', P, Q, S, T, col, nm); else tri('core', P, Q, S, col, nm); } else if (j < BF - 1) quad('frames', P, Q, S, T, under, nm); else tri('frames', P, Q, S, under, nm); }

  // ── its doors: a porch through the skin, with a glazed door at the end ──
  const lit = rgb('#ffe2a8'), doors = [], taken = [], glazed = sets.panes.p.length, SPOTS = [[0, 0], [1, 0], [0, 1], [0.5, 0], [0, 0.5], [0.5, 0.5], [0.33, 0.33], [0.2, 0.2], [0.6, 0.2], [0.2, 0.6]];
  for (const d of model.walk?.doors || []) {
    const wide = Math.min(3.2, Math.max(1.1, d.wide || 1.1)) + 0.36, high = Math.min(2.7, H * 0.8), sx = -d.nz, sz = d.nx, a0 = Math.atan2(d.z - O.cz, d.x - O.cx); let reach = 0.35, z0 = -0.2;
    if (cage) { let met = 0; for (const u of [-0.5, -0.33, -0.16, 0, 0.16, 0.33, 0.5]) for (const y of [0.15, high * 0.33, high * 0.67, high, high + 0.2]) { const p = [d.x + sx * u * (wide + 0.3), y, d.z + sz * u * (wide + 0.3)], hit = meets(hats, p, [d.nx, 0, d.nz], 45); if (hit) { met++; reach = Math.max(reach, hit.t + o.fw * 0.5 + 0.2); } else { const back = meets(hats, add(p, [d.nx, 0, d.nz], 0.35), [-d.nx, 0, -d.nz], 30); if (back) z0 = Math.min(z0, 0.05 - back.t); } } if (met === 35) z0 = -0.2;
      for (let go = 0; go < 8 && reach < 45; go++) { const was = reach; for (const u of [-0.5, -0.33, -0.16, 0, 0.16, 0.33, 0.5]) for (const y of [0.15, high * 0.33, high * 0.67, high, high + 0.2]) { const hit = meets(hats, [d.x + sx * u * (wide + 0.3) + d.nx * was, y, d.z + sz * u * (wide + 0.3) + d.nz * was], [d.nx, 0, d.nz], 1.3); if (hit) reach = Math.max(reach, was + hit.t + o.fw * 0.5 + 0.2); } if (reach === was) break; } } // (past anything pulled over it)
    else for (let i = -14; i <= 14; i++) for (let j = 0; j <= 10; j++) { const p = real(a0 + i * 0.045, j / 10); if (p[1] > high + 0.4) break; const dx = p[0] - d.x, dz = p[2] - d.z; if (Math.abs(dx * sx + dz * sz) < wide / 2 + 0.3) reach = Math.max(reach, dx * d.nx + dz * d.nz + deep * 0.95 + o.fw * 0.5 + 0.12); }
    // and past whatever pod really hangs over the way in
    const P0 = sets.panes.p, side2 = wide / 2 + 0.25; if (!cage) for (let i = 0; i < glazed; i += 9) { const mx = (P0[i] + P0[i + 3] + P0[i + 6]) / 3 - d.x, mz = (P0[i + 2] + P0[i + 5] + P0[i + 8]) / 3 - d.z; if (Math.min(P0[i + 1], P0[i + 4], P0[i + 7]) > high + 0.3 || Math.abs(mx * sx + mz * sz) > side2 + n || mx * d.nx + mz * d.nz < 0) continue; for (const [u, v] of SPOTS) { const w = 1 - u - v, X = P0[i] * w + P0[i + 3] * u + P0[i + 6] * v - d.x, Y = P0[i + 1] * w + P0[i + 4] * u + P0[i + 7] * v, Z = P0[i + 2] * w + P0[i + 5] * u + P0[i + 8] * v - d.z, far = X * d.nx + Z * d.nz; if (Y < high + 0.3 && Math.abs(X * sx + Z * sz) < side2 && far < reach + 3) reach = Math.max(reach, far + 0.18); } }
    reach = Math.min(reach, cage ? 45 : 14); const at = (u, y, v) => [d.x + sx * u + d.nx * v, y, d.z + sz * u + d.nz * v], front = [d.x + d.nx * reach, 0, d.z + d.nz * reach]; if (taken.some((q) => far2(q, front) < 1.2)) { doors.push({ ...d, x: front[0], z: front[2], sill: undefined }); continue; } taken.push(front);
    const slab = (u0, u1, y0, y1, v0, v1, col, set = 'frames') => { const P = (i, j, k) => at(i ? u1 : u0, j ? y1 : y0, k ? v1 : v0), nf = [d.nx, 0, d.nz], ns = [sx, 0, sz]; quad(set, P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1), col, nf); quad(set, P(0, 1, 0), P(1, 1, 0), P(1, 1, 1), P(0, 1, 1), col, [0, 1, 0]); quad(set, P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1), col, [0, -1, 0]); quad(set, P(0, 0, 0), P(0, 1, 0), P(0, 1, 1), P(0, 0, 1), col, ns.map((v) => -v)); quad(set, P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1), col, ns); };
    const w = wide / 2, z1 = reach; slab(-w, w, 0, high, z0, z1 - 0.1, under); slab(-w - 0.08, w + 0.08, high, high + 0.16, z0, z1 + 0.3, dark); for (const g of [-1, 1]) slab(g > 0 ? w - 0.14 : -w, g > 0 ? w : -w + 0.14, 0, high, z0, z1, dark); slab(-w, w, high - 0.14, high, z0, z1, dark); slab(-w - 0.15, w + 0.15, 0, 0.08, z1 - 0.1, z1 + 0.55, under);
    const leaf = wide - 0.28, parts = leaf > 1.5 ? 2 : 1; for (let i = 0; i < parts; i++) { const u0 = -leaf / 2 + (leaf / parts) * i, u1 = u0 + leaf / parts; slab(u0 + 0.03, u1 - 0.03, 0.1, high - 0.16, z1 - 0.1, z1 - 0.07, lit, 'panes'); for (const [p, q, r, t] of [[u0, u0 + 0.07, 0.05, high - 0.14], [u1 - 0.07, u1, 0.05, high - 0.14], [u0, u1, 0.05, 0.2], [u0, u1, 1, 1.07], [u0, u1, high - 0.2, high - 0.14], [(u0 + u1) / 2 - 0.02, (u0 + u1) / 2 + 0.02, 0.1, high - 0.16]]) slab(p, q, r, t, z1 - 0.1, z1 - 0.03, dark); }
    doors.push({ ...d, x: front[0], z: front[2], ...(d.sill ? { sill: 0.07 } : {}) }); // (the step before it, see doorSteps)
  }

  const geo = { ...model.geo }; for (const [k, s] of Object.entries(sets)) { if (!s.p.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(s.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(s.c, 3)); geo[k] = g; }
  let x = 0, z = 0, top = H; if (cage) { top = Math.max(...cage.v.map((p) => p[1])); cage.v.forEach((p) => { x = Math.max(x, Math.abs(p[0])); z = Math.max(z, Math.abs(p[2])); }); } else for (let i = 0; i < 72; i++) for (let j = 0; j < 12; j++) { const p = real((i / 72) * TAU, j / 12); x = Math.max(x, Math.abs(p[0])); z = Math.max(z, Math.abs(p[2])); } x += deep; z += deep;
  // round its foot, for walking up to it
  const foot = cage ? [] : Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * TAU, p = real(a, 0.1), q = out(a, 0.1, real); return [p[0] + q[0] * deep * 0.8, p[2] + q[2] * deep * 0.8]; }), walls = foot.map((p, i) => { const q = foot[(i + 1) % 48]; return [p[0], p[1], q[0], q[1], 0.12]; });
  if (cage) cage.f.forEach((f) => { const N = facing(f.v.map((i) => cage.v[i])), out = deep * 0.08 * f.b; f.v.forEach((i, q) => { const a = cage.v[i], b = cage.v[f.v[(q + 1) % f.v.length]]; if (a[1] === 0 && b[1] === 0) walls.push([a[0] + N[0] * out, a[2] + N[2] * out, b[0] + N[0] * out, b[2] + N[2] * out, 0.12]); }); });
  return { ...model, near: null, geo, outer: { light: o.p === 'glass' ? o.l : 0, shine: sets.shine.p.length ? 0.25 + o.l * 0.6 : 0, made: o.p, see: seen, ...(cage ? { crowns } : {}) }, width: x * 2, depth: z * 2, extent: Math.max(x, z) * 2, height: top + deep, walk: { ...model.walk, walls, doors } };
}
// The planes of a ready-made shape round this building, to go on from by hand (not too many to take hold of), or the ones already shaped, at its size
export function takeCage(model, value) {
  const o = outerFull(value), O = outlineOf(model), H = Math.max(3.2, model.height * o.h); if (o.q) { const g = fitCage(readCage(o.q), { ...O, h: H }); return { cage: g, at: { ...O, h: H } }; }
  let laid = [], at, z = o.z; for (let go = 0; go < 8; go++) { laid = []; at = outerModel(model, { ...value, z }, { laid }); if (laid.length <= 200) break; z *= 1.25; }
  const g = cageFrom(laid, at); return { cage: { ...g, v: g.v.map((p) => [p[0] + at.cx, p[1], p[2] + at.cz]) }, at };
}
// the skin's own two materials
export function outerMats(outer, more = {}) {
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...more, ...o }), light = { value: outer.light * 0.9 };
  const lit = (m, by) => { m.onBeforeCompile = (s) => { s.uniforms.lit = by; s.fragmentShader = `uniform float lit;\n${s.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * lit;'); }; m.customProgramCacheKey = () => 'outer-panes'; return m; };
  const panes = lit(std(outer.made === 'metal' ? { roughness: 0.3, metalness: 0.4 } : outer.made === 'stone' ? { roughness: 0.8 } : { roughness: outer.see ? 0.08 : 0.16, metalness: 0.1, ...(outer.see ? { transparent: true, opacity: (more.opacity ?? 1) * (1 - outer.see * 0.7) } : {}) }), light);
  return { panes, frames: std({ roughness: 0.55, metalness: 0.25 }), ...(outer.see ? { core: lit(std({ roughness: 0.9 }), { value: 0.15 + outer.light }) } : {}), ...(outer.shine ? { shine: lit(std({ roughness: 0.1, metalness: 0.15, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 12 }), { value: outer.shine }) } : {}) };
}
