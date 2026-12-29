import * as THREE from 'three';
import { ball, cyl, lathe, rod, slab, tube } from '@/lib/room/roomKit';

// The winding stairs between the floors of the hall, and how one goes about on foot: over the floor, up and down the
// stairs, and round the galleries. Angles round the hall: 0 is −z, the first door, and more is to the right of it.
//   Each staircase stands before a bookcase, its axis at `r` from the middle. Seen from its axis, φ = 0 is outwards,
//   to the bookcase, and φ grows the way the stairs go up (`hand` 1: to the right). They always end at φ = −90°,
//   where one steps outwards onto the gallery; θ is how far one has turned since the first step.
const TAU = Math.PI * 2, { sin, cos, max, min, abs, hypot, atan2 } = Math, RAD = Math.PI / 180;
const BALL = 0.72; // how near the crystal ball in the middle of the ground floor anything may come
export const WIDE = 1.15; // from the axis to the outside of the steps
const LINE = 0.76, POST = 0.3, IN = 0.24, OPEN = 100 * RAD; // where one walks · how near to the post, and to the outside · how far round before the first step it is free
const wrap = (a) => a - TAU * Math.round(a / TAU), ease = (k) => k * k * (3 - 2 * k);

/** Which stairs there are. One pair from the ground, one at each side; above that a single one for each floor in use, each before another bookcase. */
export function stairsFor({ around: S, top, base, edge }) {
  const unit = TAU / S, side = S > 10 ? 2 : 1, out = [], add = (a, s, hand) => { const rise = base(s + 1) - base(s), n = Math.round(rise / 0.18), turn = (s ? 318 : 380) * RAD; out.push({ id: `stairs:${out.length}`, a: wrap(a), s, hand, y: base(s), rise, n, turn, from: -Math.PI / 2 - turn, r: edge(s + 1) - 0.35 }); };
  for (const h of [1, -1]) add(h * (side + 0.5) * unit, 0, -h);
  for (let s = 1; s < top; s++) add((side + 1.5 + (s % 2 ? 0 : 1)) * unit, s, -1);
  return out;
}
export const bayOf = (st, S) => ((Math.round(st.a / (TAU / S) - 0.5) % S) + S) % S; // the bookcase it stands before

// between the hall and a staircase: u outwards, v the way it goes up
const local = (st, x, z) => { const o = [sin(st.a), -cos(st.a)], e = [cos(st.a) * st.hand, sin(st.a) * st.hand], dx = x - o[0] * st.r, dz = z - o[1] * st.r; return { u: dx * o[0] + dz * o[1], v: dx * e[0] + dz * e[1] }; };
const world = (st, u, v) => ({ x: sin(st.a) * (st.r + u) + cos(st.a) * st.hand * v, z: -cos(st.a) * (st.r + u) + sin(st.a) * st.hand * v });
const onStep = (st, th, r = LINE) => world(st, cos(st.from + th) * r, sin(st.from + th) * r);

/** The shortest way from one place to another round the crystal ball in the middle: k (0…1) → { x, z }, and how long it is */
export function roundBall(from, to, clear = 0.95) {
  const p = hypot(from.x, from.z), q = hypot(to.x, to.z), R = min(clear, p, q), a = atan2(from.x, from.z), d = wrap(atan2(to.x, to.z) - a), way = d < 0 ? -1 : 1, off = (r) => Math.acos(min(1, R / r)), arc = R > 0.05 ? abs(d) - off(p) - off(q) : 0;
  if (arc <= 0) return { path: (k) => ({ x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k }), long: hypot(to.x - from.x, to.z - from.z) };
  const t0 = a + way * off(p), at = (t) => ({ x: sin(t) * R, z: cos(t) * R }), A = at(t0), B = at(t0 + way * arc), l1 = Math.sqrt(p * p - R * R), l2 = arc * R, l3 = Math.sqrt(q * q - R * R), L = l1 + l2 + l3, mix = (u, v, k) => ({ x: u.x + (v.x - u.x) * k, z: u.z + (v.z - u.z) * k });
  return { long: L, path: (k) => { const s = k * L; return s < l1 ? mix(from, A, s / l1) : s < l1 + l2 ? at(t0 + (way * (s - l1)) / R) : mix(B, to, l3 ? (s - l1 - l2) / l3 : 1); } };
}

/** Somebody on foot. where: the floor `s` they are on, or the staircase `st` and how far up it, `th`.
 *  edge(s): where the gallery of a floor ends · outside(me, s): keeps them off the walls, and lets them through the doors */
export function createFeet({ stairs, base, edge, reach, outside, firm = [] }) {
  let s = 0, st = null, th = 0;
  const feet = {
    get s() { return st ? (th > st.turn / 2 ? st.s + 1 : st.s) : s; }, get st() { return st; }, get th() { return th; },
    get y() { return st ? st.y + st.rise * max(0, min(1, th / st.turn)) : base(s); },
    put(floor, on = null, at = 0) { s = floor; st = on; th = at; },
    /** Puts `me` where they can be. Called for every few centimetres they go. */
    keep(me) {
      if (st) {
        const { u, v } = local(st, me.x, me.z), r = hypot(u, v); th += wrap(atan2(v, u) - st.from - th);
        if (th < 0) { s = st.s; st = null; } else if (th > st.turn) { s = st.s + 1; st = null; }
        else { const q = max(POST, min(WIDE - IN, r)); Object.assign(me, onStep(st, th, q)); return; }
      }
      let free = false; // (on the part of a staircase that belongs to this floor, beyond the edge of the gallery)
      for (const c of stairs) {
        if (abs(c.s - s + 0.5) > 0.6) continue; let { u, v } = local(c, me.x, me.z); const r = hypot(u, v);
        if (c.s === s) { // its foot
          if (r > WIDE + IN) continue; const q = wrap(atan2(v, u) - c.from);
          if (q >= -OPEN && q < 0) { const k = max(POST, r) / (r || 1); if (k > 1) Object.assign(me, world(c, u * k, v * k)); free ||= r < WIDE - 0.1; continue; }
          if (q >= 0 && q < 0.7 && r < WIDE - 0.1) { st = c; th = q; Object.assign(me, onStep(c, th, max(POST, min(WIDE - IN, r)))); return; }
          const k = (WIDE + IN) / (r || 1); Object.assign(me, world(c, r ? u * k : -(WIDE + IN), v * k));
        } else if (abs(v) < WIDE + 0.1 && u < 0.7 && u > -WIDE) { // its head
          if (u < 0 && v < -POST * 0.8 && v > -WIDE) { st = c; th = c.turn + wrap(atan2(v, u) + Math.PI / 2); if (th > c.turn) th = c.turn; Object.assign(me, onStep(c, th, max(POST, min(WIDE - IN, r)))); return; }
          const w = max(-(WIDE - IN), min(WIDE - IN, v)); u = max(v < -POST ? 0 : 0.2, u); if (u < 0.6) { v = w; Object.assign(me, world(c, u, v)); } free = true;
        }
      }
      if (s && !free) { const r = hypot(me.x, me.z) || 1, m = edge(s) + 0.3; if (r < m) { me.x *= m / r; me.z *= m / r; } }
      outside(me, s);
    },
    /** May something so wide (r) be at a place on the floor at height y? · how high that floor is, or null where there is none near */
    levelOf(y) { for (let f = 0; f < 60 && base(f) < y + 1; f++) if (abs(base(f) - y) < 0.7) return base(f); return null; },
    free(x, z, y, r) {
      let f = 0; while (f < 60 && base(f) < y - 0.7) f += 1; if (abs(base(f) - y) > 0.7) return false; const d = hypot(x, z), e = f ? min(r, 0.16) : r; if (d > reach - 0.42 - e || (f ? d < edge(f) + 0.3 + e : d < BALL + e)) return false; if (!f && firm.some((q) => hypot(q.x - x, q.z - z) < q.r + r)) return false;
      return !stairs.some((c) => { if (c.s !== f && c.s + 1 !== f) return false; const { u, v } = local(c, x, z); return hypot(u, v) < WIDE + 0.12 + e; });
    },
    /** The way to a place on the same floor: k (0…1) → { x, z }, and how long it is */
    way(me, to) {
      if (!s) { const L = hypot(to.x - me.x, to.z - me.z), far = (c, p) => { const { u, v } = local(c, p.x, p.z); return hypot(u, v); }, by = (p, k) => { for (const c of stairs) { if (c.s) continue; const { u, v } = local(c, p.x, p.z), r = hypot(u, v), m = min(WIDE + 0.35, far(c, from) + k * L, far(c, to) + (1 - k) * L); /* round the stairs, unless one comes from them or goes to them */ if (r < m) Object.assign(p, world(c, r ? (u * m) / r : -m, r ? (v * m) / r : 0)); } return p; }, from = { x: me.x, z: me.z }; const r = roundBall(from, to); return { path: (k) => (k >= 1 ? { x: to.x, z: to.z } : by(r.path(k), k)), long: r.long }; }
      const a = atan2(me.x, -me.z), r = hypot(me.x, me.z), b = atan2(to.x, -to.z), q = hypot(to.x, to.z); let d = wrap(b - a); const shut = stairs.find((c) => c.s === s); // (one that goes on up takes the whole width of the gallery)
      if (shut) { const e = wrap(shut.a - a); if (e * d > 0 && abs(e) < abs(d)) d -= Math.sign(d) * TAU; } const mid = (edge(s) + reach) / 2, far = min(1, (abs(d) * mid) / 1.5);
      return { path: (k) => { const t = a + d * k, w = min(1, k / 0.2, (1 - k) / 0.2) * far, R = (r + (q - r) * k) * (1 - w) + mid * w; return { x: sin(t) * R, z: -cos(t) * R }; }, long: abs(d) * mid + abs(q - r) };
    },
    /** Up or down a staircase, from a place on its lower or upper floor. → { path, ms, yaw }; stopped halfway, one stands there */
    climb(c, me) {
      const up = s === c.s && !st ? true : st === c ? th < c.turn / 2 : false, foot = onStep(c, -0.45), head = world(c, 0.62, -LINE), yawAt = (a) => { const t = c.from + a, d = up ? 1 : -1, x = (-sin(t) * sin(c.a) + cos(t) * cos(c.a) * c.hand) * d, z = (sin(t) * cos(c.a) + cos(t) * sin(c.a) * c.hand) * d; return atan2(-x, -z); };
      const first = st ? null : feet.way(me, up ? foot : head), t0 = st === c ? th : up ? -0.45 : c.turn, t1 = up ? c.turn : -0.45, A = first ? first.long : 0, B = abs(t1 - t0) * LINE * 1.35, E = !up && first ? 0.62 : 0 /* from the gallery onto the first step down */, D = up ? 0.7 : 0, L = A + E + B + D; let yaw = me.yaw, was = null;
      const face = (to, k) => { yaw += wrap(to - yaw) * k; return yaw; };
      return {
        ms: max(900, min(9000, (L / 2.6) * 1000)), even: true,
        path(k) {
          const at = k * L; let p; const near = was === null ? 1 : 1 - Math.exp(-abs(at - was) * 2.2); was = at;
          if (at < A) { p = first.path(ease(at / A)); const look = at / A > 0.55 ? yawAt(t0) : atan2(-(world(c, 0, 0).x - p.x), -(world(c, 0, 0).z - p.z)); return { ...p, yaw: face(look, near), pitch: 0 }; }
          if (at < A + E) return { ...world(c, 0.62 - (at - A), -LINE), yaw: face(yawAt(t0), near), pitch: -0.05 };
          if (at < A + E + B) { const a = t0 + (t1 - t0) * ((at - A - E) / B); if (a < 0) feet.put(c.s); else feet.put(c.s, c, min(a, c.turn)); return { ...onStep(c, a), yaw: face(yawAt(a + (up ? 0.35 : -0.35)), near), pitch: up ? 0.08 : -0.16 }; }
          feet.put(up ? c.s + 1 : c.s); const e = D ? (at - A - E - B) / D : 1; p = up ? world(c, 0.62 * e, -LINE) : foot; return { ...p, yaw: face(up ? atan2(cos(c.a) * c.hand - 0.15 * sin(c.a), sin(c.a) * c.hand + 0.15 * cos(c.a)) : yawAt(t1), e * e), pitch: 0 }; // (upstairs one looks along the gallery)
        },
      };
    },
  };
  return feet;
}

/** One staircase, built round its own axis with the bookcase at −z. b: a Builder · smooth: how round (0…2) */
export function buildStairs(b, st, smooth = 1) {
  const { n, turn, rise, from, hand } = st, step = turn / n, up = rise / n, at = (a, r, y) => [hand * r * sin(a), y, -r * cos(a)], seg = [2, 4, 6][smooth], H = 0.92, N = n * [3, 5, 7][smooth];
  const helix = (mat, r, dy, thick, a0 = 0, a1 = turn) => b.add(mat, tube(Array.from({ length: n * 2 + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / (n * 2); return at(from + a, r, (a / turn) * rise + dy); }), thick, N, 8));
  // the post: fluted wood and gold, with a crystal on top
  const tall = rise + 1.12; b.add('carve', lathe([[0.001, 0], [0.24, 0], [0.24, 0.07], [0.2, 0.1], [0.17, 0.12], [0.17, 0.15], [0.12, 0.19], [0.001, 0.19]], 28)); b.add('wood', cyl(0.075, 0.075, tall - 0.15, 20), { p: [0, (tall + 0.15) / 2, 0] });
  b.add('metal', lathe([[0.001, tall], [0.11, tall], [0.12, tall + 0.03], [0.08, tall + 0.06], [0.05, tall + 0.1], [0.07, tall + 0.13], [0.001, tall + 0.15]], 24)); b.add('gem', ball(0.085, 20), { p: [0, tall + 0.21, 0] });
  const deep = 0.045, foot = (i) => i * up; // (the top of step i is at (i + 1)·up; the last one is the gallery itself)
  for (let i = 0; i < n; i++) {
    const a0 = from + i * step, y = foot(i) + up, last = i === n - 1;
    if (!last) { // a tread shaped like a slice, a little over the one below it
      const s = new THREE.Shape(), a = a0 - 0.03, e = a0 + step + 0.02, P = (t, r) => [hand * r * sin(t), r * cos(t)]; s.moveTo(...P(a, 0.06)); for (let j = 0; j <= seg; j++) s.lineTo(...P(a + ((e - a) * j) / seg, WIDE)); s.lineTo(...P(e, 0.06)); s.closePath(); b.add('wood', slab(s, deep, 0.006), { p: [0, y - deep / 2 - 0.004, 0], r: [-Math.PI / 2, 0, 0] });
      b.add('metal', cyl(0.082, 0.082, 0.05, 20), { p: [0, y - deep / 2, 0] });
    }
    // under its front edge gilded scrollwork instead of a board, and a bracket at the outside
    const p = (r, h) => at(a0 + 0.012, r, y - up + h); rod(b, 'iron', p(0.09, 0.012), p(WIDE - 0.02, 0.012), 0.009); rod(b, 'iron', p(0.09, up - deep - 0.004), p(WIDE - 0.02, up - deep - 0.004), 0.009);
    for (const c of [0.3, 0.58, 0.86]) { b.add('metal', tube([p(c - 0.13, 0.03), p(c - 0.05, 0.1), p(c + 0.05, 0.1), p(c + 0.13, 0.03)], 0.007, 10, 6)); b.add('iron', tube([p(c - 0.13, up - 0.07), p(c - 0.05, 0.05), p(c + 0.05, 0.05), p(c + 0.13, up - 0.07)], 0.006, 10, 6)); }
    // balusters: a plain one and a turned one by turns
    if (!last) { const m = a0 + step / 2, h = H; rod(b, 'iron', at(m, WIDE - 0.05, y), at(m, WIDE - 0.05, y + h), 0.011); if (i % 2) { b.add('metal', ball(0.032, 12), { p: at(m, WIDE - 0.05, y + h * 0.55), s: [1, 1.5, 1] }); for (const q of [0.45, 0.65]) b.add('metal', ball(0.019, 10), { p: at(m, WIDE - 0.05, y + h * q) }); } else { const w = step * 0.36; b.add('metal', tube([at(m - w, WIDE - 0.05, y + h * 0.3), at(m, WIDE - 0.05, y + h * 0.42), at(m + w, WIDE - 0.05, y + h * 0.62), at(m, WIDE - 0.05, y + h * 0.74), at(m - w, WIDE - 0.05, y + h * 0.66)], 0.008, 16, 6)); } }
  }
  helix('metal', WIDE - 0.05, H + up / 2, 0.027); helix('iron', WIDE - 0.02, up * 0.5 - 0.12, 0.034); helix('metal', WIDE + 0.012, up * 0.5 - 0.05, 0.012); helix('metal', WIDE + 0.012, up * 0.5 - 0.19, 0.012);
  // where it begins: a stout post with a ball
  const [x, , z] = at(from - 0.03, WIDE - 0.05, 0); b.add('carve', lathe([[0.001, 0], [0.1, 0], [0.1, 0.1], [0.075, 0.13], [0.06, 0.2], [0.075, 0.55], [0.05, 0.8], [0.085, 0.9], [0.085, 0.96], [0.001, 0.98]], 22), { p: [x, 0, z] }); b.add('metal', new THREE.TorusGeometry(0.072, 0.012, 8, 26), { p: [x, 0.56, z], r: [Math.PI / 2, 0, 0] }); b.add('metal', ball(0.085, 20), { p: [x, 1.06, z] });
  // the landing, from the axis to the gallery, and a railing on the side where it is open
  b.box('carve', WIDE * 2 + 0.1, 0.13, 0.56, { p: [0, rise - 0.069, -0.26] }, 0.012); b.box('metal', WIDE * 2 + 0.11, 0.02, 0.02, { p: [0, rise - 0.03, 0.022] }, 0.004);
  const q = (k, y) => [hand * k, rise + y, 0]; rod(b, 'metal', q(0.05, H), q(WIDE, H), 0.024); rod(b, 'iron', q(0.05, 0.08), q(WIDE, 0.08), 0.01); for (let i = 1; i <= 7; i++) { const k = (WIDE * i) / 7; rod(b, 'iron', q(k, 0), q(k, H), i === 7 ? 0.018 : 0.01); if (i % 2) b.add('metal', ball(0.026, 10), { p: q(k, H * 0.55), s: [1, 1.5, 1] }); }
  for (const e of [-1, 1]) { const w = e * WIDE; rod(b, 'metal', [w, rise + H, 0], [w, rise + H, -0.4], 0.024); rod(b, 'iron', [w, rise, -0.4], [w, rise + H, -0.4], 0.018); rod(b, 'iron', [w, rise, 0], [w, rise + H, 0], 0.018); rod(b, 'iron', [w, rise, -0.2], [w, rise + H, -0.2], 0.01); rod(b, 'iron', [w, rise + 0.08, 0], [w, rise + 0.08, -0.4], 0.01); b.add('metal', ball(0.04, 14), { p: [w, rise + H + 0.05, 0] }); }
}
