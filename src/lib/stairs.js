// Stairs of every shape, worked out once: the floorplan draws them, rooms
// build them and walking goes round them, all from the same outline.
//   an item's size is w × d metres about its middle; z is towards its front
// A stair is one or more runs: { a, b: the two sides, point by point, from the
// bottom to the top; at: how far along each point is; len; y0, y1: how high it
// starts and ends, as a part of the way up; flat: a landing, not steps }.
const lerp = (a, b, t) => a + (b - a) * t, PI = Math.PI, mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)], gap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), r3 = (n) => Math.round(n * 1000) / 1000;
const run = (pairs, y0 = 0, y1 = 1, flat = false) => { const at = [0]; for (let i = 1; i < pairs.length; i++) at.push(at[i - 1] + Math.max(1e-4, gap(mix(...pairs[i - 1], 0.5), mix(...pairs[i], 0.5)))); return { a: pairs.map((p) => p[0]), b: pairs.map((p) => p[1]), at, len: at[at.length - 1], y0, y1, flat }; };
const arc = (cx, cz, ax, az, bx, bz, from, to, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const q = lerp(from, to, i / n), c = Math.cos(q), s = Math.sin(q); return [[cx + c * ax, cz + s * az], [cx + c * bx, cz + s * bz]]; });

export const PATHED = {
  stairs_stone: ({ w, d }) => [run([[[-w / 2, d / 2], [w / 2, d / 2]], [[-w / 2, -d / 2], [w / 2, -d / 2]]])],
  stairs_ship: ({ w, d }) => [run([[[-w / 2, d / 2], [w / 2, d / 2]], [[-w / 2, -d / 2], [w / 2, -d / 2]]])],
  stairs_grand: ({ w, d }) => [run(Array.from({ length: 15 }, (_, i) => { const t = i / 14, h = (w / 2) * (0.66 + 0.34 * (1 - Math.min(1, t * 1.7)) ** 2), z = lerp(d / 2, -d / 2, t); return [[-h, z], [h, z]]; }))],
  stairs_corner: ({ w, d }) => { const t = Math.min(1.4, Math.min(w, d) * 0.42), x = -w / 2, z = -d / 2, up = d - t, on = w - t, m = up / (up + on); return [run([[[x, d / 2], [x + t, d / 2]], [[x, z + t], [x + t, z + t]]], 0, m), run([[[x, z + t], [x + t, z + t]], [[x, z], [x + t, z]]], m, m, true), run([[[x + t, z], [x + t, z + t]], [[w / 2, z], [w / 2, z + t]]], m, 1)]; },
  stairs_turn: ({ w, d }) => { const t = w * 0.46, z = -d / 2, l = Math.min(1.2, d * 0.32); return [run([[[w / 2 - t, d / 2], [w / 2, d / 2]], [[w / 2 - t, z + l], [w / 2, z + l]]], 0, 0.5), run([[[-w / 2, z + l], [w / 2, z + l]], [[-w / 2, z], [w / 2, z]]], 0.5, 0.5, true), run([[[-w / 2 + t, z + l], [-w / 2, z + l]], [[-w / 2 + t, d / 2], [-w / 2, d / 2]]], 0.5, 1)]; },
  stairs_split: ({ w, d }) => { const l = Math.min(1.5, d * 0.36), t = Math.min(1.8, w * 0.36) / 2, z = -d / 2; return [run(Array.from({ length: 11 }, (_, i) => { const k = i / 10, h = t * (1 + 0.35 * (1 - Math.min(1, k * 1.6)) ** 2), y = lerp(d / 2, z + l, k); return [[-h, y], [h, y]]; }), 0, 0.5), run([[[-t, z + l], [t, z + l]], [[-t, z], [t, z]]], 0.5, 0.5, true), run([[[-t, z + l], [-t, z]], [[-w / 2, z + l], [-w / 2, z]]], 0.5, 1), run([[[t, z], [t, z + l]], [[w / 2, z], [w / 2, z + l]]], 0.5, 1)]; },
  stairs_curved: ({ w, d }) => { const t = Math.min(1.4, Math.min(w, d) * 0.42); return [run(arc(w / 2, d / 2, w, d, w - t, d - t, PI, PI * 1.5))]; },
  stairs_tower: ({ w, d }) => [run(arc(0, 0, w / 2, d / 2, 0.13, 0.13, PI / 2, PI * 2.55, 44))],
  // of the future: the same ways up, built differently (see room/decor/sciStairs.js)
  stairs_glow: (s) => PATHED.stairs_stone(s), stairs_glass: (s) => PATHED.stairs_stone(s), stairs_grate: (s) => PATHED.stairs_stone(s), stairs_moving: (s) => PATHED.stairs_stone(s),
  stairs_glowturn: (s) => PATHED.stairs_turn(s), stairs_glowcurve: (s) => PATHED.stairs_curved(s), stairs_helix: (s) => PATHED.stairs_tower(s),
  stairs_winding: ({ w, d, it }) => [run(pathOf(it?.wy, w, d) || arc(0, 0, w / 2, d / 2, w / 2 - (it?.tw || 0.9), d / 2 - (it?.tw || 0.9), PI * 0.6, PI * 2.3, 48))],
};
export const isPathed = (q) => Object.hasOwn(PATHED, q);
export const WINDING = 'stairs_winding';
// the sides with a railing, for each run (stone steps have one only when it is chosen) · NO_RAIL: a railing's kind when it was taken away
export const RAIL_SIDES = { stairs_stone: ['ab'], stairs_ship: ['ab'], stairs_grand: ['ab'], stairs_corner: ['b', '', 'b'], stairs_turn: ['ab', '', 'ab'], stairs_split: ['ab', '', 'a', 'b'], stairs_curved: ['ab'], stairs_tower: ['a'], stairs_winding: ['b'],
  stairs_glow: ['ab'], stairs_glass: ['ab'], stairs_grate: ['ab'], stairs_moving: ['ab'], stairs_glowturn: ['ab', '', 'ab'], stairs_glowcurve: ['ab'], stairs_helix: ['a'] };
export const NO_RAIL = 'none';
const pathOf = (wy, w, d) => { if (!Array.isArray(wy) || wy.length < 8) return null; const out = []; for (let i = 0; i + 3 < wy.length; i += 4) out.push([[wy[i] * w, wy[i + 1] * d], [wy[i + 2] * w, wy[i + 3] * d]]); return out; };
const known = new Map();
//   it: { wy, tw, cw } for the ones that follow a wall · mi: built the other way round, as in a mirror
export function runsOf(q, w, d, it) {
  const back = q === WINDING ? !it?.wy && it?.cw === -1 : !!it?.mi, key = `${q}|${w}|${d}|${back}|${q === WINDING ? `${it?.tw}|${it?.wy}` : ''}`; let L = known.get(key); if (!L) { if (known.size > 200) known.clear(); L = PATHED[q]({ w, d, it }); if (back) L = L.map((R) => ({ ...R, a: R.a.map(([x, z]) => [-x, z]), b: R.b.map(([x, z]) => [-x, z]) })); known.set(key, L); } return L;
}
// ── flipped, as in a mirror ──
export const canFlip = (kind) => /^stairs/.test(kind || '');
const HANDED = new Set(['stairs_corner', 'stairs_turn', 'stairs_curved', 'stairs_tower', 'stairs_spiral', 'stairs_glowturn', 'stairs_glowcurve', 'stairs_helix']); // these look different in a mirror; for the others it is enough to turn them
// which way stairs along a wall go up, seen from above: 1 clockwise, −1 the other way
const wayOf = ({ wy, cw }) => { if (!wy) return cw === -1 ? -1 : 1; let s = 0; for (let i = 0; i + 7 < wy.length; i += 4) { const dx = wy[i + 4] + wy[i + 6] - wy[i] - wy[i + 2], dz = wy[i + 5] + wy[i + 7] - wy[i + 1] - wy[i + 3]; s += dx * (wy[i + 3] - wy[i + 1]) - dz * (wy[i + 2] - wy[i]); } return s < 0 ? -1 : 1; };
const otherWay = (e) => ({ cw: -wayOf(e), ...(e.wy ? { wy: e.wy.map((v, i) => (i % 2 ? v : -v)) } : {}) }); // (they are fitted to the room again after this, where there is one)
// On the plan. way: 'x' swaps its left and right as it is seen there, 'y' its top and bottom → what changes, or null when it would look the same
export function flipStairs(it, way = 'x') {
  const e = it.d3 || {}; if (it.kind === WINDING) return { d3: { ...e, ...otherWay(e) } };
  const was = (((it.rot || 0) % 360) + 360) % 360, rot = ((((way === 'y' ? 180 : 0) - was) % 360) + 360) % 360, { mi, ...rest } = e; if (!HANDED.has(it.kind)) return rot === was ? null : { rot };
  const d3 = mi ? rest : { ...rest, mi: 1 }; return { rot, d3: Object.keys(d3).length ? d3 : undefined };
}
// In a room, seen from the foot of them. way: 'x' left and right, 'z' front and back
export function flipPiece(it, way = 'x') {
  if (it.q === WINDING) return otherWay(it);
  const on = HANDED.has(it.q); if (way === 'x' && !on) return null; const r = (it.r || 0) + (way === 'z' ? PI : 0);
  return { ...(way === 'z' ? { r: r3(Math.atan2(Math.sin(r), Math.cos(r))) } : {}), ...(on ? { mi: it.mi ? undefined : 1 } : {}) };
}
// both sides of a run, a part (0–1) of the way along
//   f: only part of its width, 0–1 across
export function across(R, t, f = null) { if (f) { const [p, q] = across(R, t); return [mix(p, q, f[0]), mix(p, q, f[1])]; } const s = Math.max(0, Math.min(1, t)) * R.len; let i = 1; while (i < R.at.length - 1 && R.at[i] < s) i++; const k = Math.max(0, Math.min(1, (s - R.at[i - 1]) / (R.at[i] - R.at[i - 1]))); return [mix(R.a[i - 1], R.a[i], k), mix(R.b[i - 1], R.b[i], k)]; }
// the outline of part of a run: along one side and back along the other
export function patch(R, t0, t1, f = null) { const s0 = t0 * R.len + 1e-3, s1 = t1 * R.len - 1e-3, mid = R.at.map((s, i) => i).filter((i) => R.at[i] > s0 && R.at[i] < s1), [p, q] = [across(R, t0, f), across(R, t1, f)], side = (k) => mid.map((i) => (f ? mix(R.a[i], R.b[i], f[k]) : k ? R.b[i] : R.a[i])); return [p[0], ...side(0), q[0], q[1], ...side(1).reverse(), p[1]].filter((v, i, all) => gap(v, all[(i + 1) % all.length]) > 1e-3); }
// the holes stairs make in the ceiling (or, going down, in the floor): where your head would meet it · H: how high they climb
export const openingsOf = (runs, H) => runs.flatMap((R) => { const at = R.y0 * H; if (R.flat) return at > H - 2.05 ? [patch(R, 0, 1)] : []; const f = Math.max(0, (H - 2.05 - at) / ((R.y1 - R.y0) * H)); if (f >= 1) return []; const bits = Math.min(12, Math.max(1, Math.ceil((R.len * (1 - f)) / 1.2))); return Array.from({ length: bits }, (_, i) => patch(R, lerp(f, 1, i / bits), lerp(f, 1, (i + 1) / bits))); });
// what can't be walked through: circles along the part lower than your head
export const stairBlocks = (it, high = 2.7) => runsOf(it.q, it.w, it.d, it).flatMap((R) => { const n = Math.max(2, Math.ceil(R.len / 0.45)), out = []; for (let i = 0; i <= n; i++) { const t = i / n, y = lerp(R.y0, R.y1, t) * high; if (it.to !== 'down' && y > 1.95) continue; const [p, q] = across(R, t), l = gap(p, q), m = Math.max(1, Math.round(l / 0.7)); for (let j = 0; j < m; j++) { const [x, z] = mix(p, q, (j + 0.5) / m); out.push({ x, z, r: l / m / 2 + 0.16 }); } } return out; });
export const onStairs = (it, x, z) => runsOf(it.q, it.w, it.d, it).some((R) => { const n = Math.max(4, Math.ceil(R.len / 0.3)); for (let i = 0; i < n; i++) if (inside([x, z], patch(R, i / n, (i + 1) / n))) return true; return false; });
const inside = (p, pts) => { let on = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) on = !on; } return on; };

// ── stairs that wind up along the walls of a room ──
// Fit them to a room. ring: its walls [[x, z] …] metres · near: where they should start, about
//   far: how much of the way round (0.1–2), or nothing for what suits the height · cw: 1 or −1 for the way they turn, or 0 for whichever keeps doors clear
//   gaps: [{ p: [x, z], wide, lo, hi, door }]
//   → { x, z, w, d, wy, cw } or null
export function windAlong(ring, { near = null, H = 2.8, tw = 0.9, far = 0, cw = 0, gaps = [] } = {}) {
  let P = ring.filter((p, i) => gap(p, ring[(i + 1) % ring.length]) > 0.02); if (P.length < 3) return null;
  let area = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; area += p[0] * q[1] - q[0] * p[1]; }); if (area < 0) P = [...P].reverse(); area = Math.abs(area) / 2;
  tw = Math.min(tw, Math.sqrt(area) * 0.36); const N = P.length, skin = 0.09, dir = P.map((p, i) => { const q = P[(i + 1) % N], l = gap(p, q); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }), inn = dir.map(([x, z]) => [-z, x]); // towards the room
  const corner = (i, off) => { const a = inn[(i + N - 1) % N], b = inn[i], k = off / Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); return [P[i][0] + (a[0] + b[0]) * k, P[i][1] + (a[1] + b[1]) * k]; };
  const O = P.map((_, i) => corner(i, skin)), I = P.map((_, i) => corner(i, skin + tw)), pairs = [];
  for (let i = 0; i < N; i++) { // each wall: straight across, with a fan of steps in its corners
    const j = (i + 1) % N, d = dir[i], n = inn[i], along = (p) => (p[0] - O[i][0]) * d[0] + (p[1] - O[i][1]) * d[1], L = along(O[j]), s0 = along(I[i]), s1 = along(I[j]); if (L < 1e-3) continue;
    const out = (s) => [O[i][0] + d[0] * s, O[i][1] + d[1] * s], into = (s) => [out(s)[0] + n[0] * tw, out(s)[1] + n[1] * tw];
    if (s0 < s1 - 1e-3) { const a = Math.max(0, s0), b = Math.min(L, s1), join = (s, k) => [out(s), k]; pairs.push(join(0, I[i])); if (s0 > 0.02) pairs.push(join(a, I[i])); else if (s0 < -0.02) pairs.push(join(0, into(0))); const m = Math.max(1, Math.ceil((b - a) / 0.6)); for (let k = 1; k < m; k++) pairs.push(join(lerp(a, b, k / m), into(lerp(a, b, k / m)))); if (s1 < L - 0.02) pairs.push(join(b, I[j])); else if (s1 > L + 0.02) pairs.push(join(L, into(L))); pairs.push(join(L, I[j])); } else { pairs.push([out(0), I[i]]); pairs.push([out(L), I[j]]); }
  }
  const clean = pairs.filter((p, i) => { const q = pairs[(i + 1) % pairs.length]; return gap(p[0], q[0]) + gap(p[1], q[1]) > 2e-3; }), full = run([...clean, clean[0]]), all = full.len; if (!(all > 1.5)) return null;
  const part = far > 0 ? Math.min(2, Math.max(0.1, far)) : Math.min(0.85, (H * 2.3) / all), len = Math.max(Math.min(H * 0.95, all * 0.9), part * all);
  const spots = gaps.map((g) => { let best = 0, bd = Infinity; for (let i = 0; i < 400; i++) { const d = gap(across(full, i / 400)[0], g.p); if (d < bd) { bd = d; best = (i / 400) * all; } } return bd < 1 ? { ...g, s: best } : null; }).filter(Boolean);
  let best = null; const steps = Math.max(12, Math.round(all / 0.25)); for (const way of cw ? [cw] : [1, -1]) for (let i = 0; i < steps; i++) {
    const s0 = (i / steps) * all; let cost = near ? gap(across(full, i / steps)[0], near) * 0.7 : 0;
    for (const g of spots) for (let u = -0.5; u <= 0.5; u += 0.25) { let s = (way * (g.s + u * (g.wide + 0.2) - s0)) % all; if (s < 0) s += all; for (; s < len; s += all) { const y = (s / len) * H; if (g.door ? y < g.hi + 0.35 : y > g.lo - 0.4 && y < g.hi + 0.2) cost += g.door ? 4 : 0.5; } if (g.door && s > all - 0.5) cost += 1; }
    if (!best || cost < best.cost - 1e-6) best = { cost, s0, way };
  }
  const { s0, way } = best, list = [], cutsAt = [0, len]; for (let k = -3; k < 4; k++) for (const s of full.at.slice(0, -1)) { const v = way * (s + k * all - s0); if (v > 0.01 && v < len - 0.01) cutsAt.push(v); } cutsAt.sort((a, b) => a - b); for (const v of cutsAt) { const t = ((((s0 + way * v) % all) + all) % all) / all; list.push(across(full, t)); }
  // fewer points where it is nearly straight
  const keep = [list[0]]; for (let i = 1; i < list.length - 1; i++) { const a = keep[keep.length - 1], c = list[i + 1], b = list[i], off = (k) => { const l = gap(a[k], c[k]); return l < 1e-3 ? gap(a[k], b[k]) : Math.abs((c[k][0] - a[k][0]) * (a[k][1] - b[k][1]) - (a[k][0] - b[k][0]) * (c[k][1] - a[k][1])) / l; }, even = Math.abs(gap(a[0], b[0]) * gap(b[1], c[1]) - gap(a[1], b[1]) * gap(b[0], c[0])) < 0.02 * Math.max(0.1, gap(a[0], c[0]) + gap(a[1], c[1])); if (off(0) > 0.012 || off(1) > 0.012 || !even) keep.push(b); } keep.push(list[list.length - 1]);
  const pts = keep.flat(), x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), z0 = Math.min(...pts.map((p) => p[1])), z1 = Math.max(...pts.map((p) => p[1])), w = Math.max(0.5, x1 - x0), d = Math.max(0.5, z1 - z0), x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  return { x: r3(x), z: r3(z), w: r3(w), d: r3(d), cw: way, blocked: best.cost >= 4, wy: keep.flatMap(([p, q]) => [(p[0] - x) / w, (p[1] - z) / d, (q[0] - x) / w, (q[1] - z) / d]).map(r3) };
}
// Where stairs that follow a wall start, in the squares of the plan; anything else is where it is
export function footOf(it, w = it.w, h = it.h) { const wy = it.d3?.wy; if (it.kind !== WINDING || !wy) return [it.x, it.y]; const u = ((wy[0] + wy[2]) / 2) * w, v = ((wy[1] + wy[3]) / 2) * h, a = ((it.rot || 0) * PI) / 180; return [it.x + u * Math.cos(a) - v * Math.sin(a), it.y + u * Math.sin(a) + v * Math.cos(a)]; }
