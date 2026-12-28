import * as THREE from 'three';
import { MOVES, paceOf } from './creatures';
import { bulky } from './likes';
import { paintKey, shapeOf } from './life';
import { swimming } from './motion';

// The sea creatures alive: each shoal goes its own way about its home, and each of its members keeps up as well as it can.
// They stay over the ground and under the surface, turn as slowly as they are large, and small ones dart away from a swimmer.
//   parent: what they are put into, in metres · floor(x, z): how high the bottom (or what stands on it) is there · top: the surface
//   out(x, z): how far within somewhere closed to them a spot is, and which way out: [metres, x, z], or null · wear(material): what else its material is given
//   order: when they are drawn · fine: whether those close by are drawn rounder
//   → { add(what) → the shoal, leave(shoal), run(dt, eye), clear(), count, dispose() }
//   what: { c: a creature, n: how many, x, z: its home, roam: how far it goes from there, seed, size: 1 }
//   c may be painted (paint: see life.js), or have the shape of another (shape: its id) or a body of its own (made, see looks.js)
const { PI, sin, cos, min, max, abs, hypot, atan2, exp, sqrt } = Math, TAU = PI * 2, clamp = (v, a, b) => max(a, min(b, v)), near = (a, b) => { const d = (b - a) % TAU; return d > PI ? d - TAU : d < -PI ? d + TAU : d; };
export const chance = (seed) => { let h = (seed * 2654435761) >>> 0 || 1; return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; }; };
const STRIDE = { fish: 0.62, tuna: 0.8, shark: 0.75, eel: 0.42, puff: 0.3, angler: 0.3, ray: 0.95, squid: 0.8, crab: 0.42, hermit: 0.36, snail: 0.16, lobster: 0.2, octopus: 0.5, turtle: 0.7, whale: 0.62, jelly: 0.4, seahorse: 0.3, star: 0.1, serpent: 0.42 }; // how far one goes with one stroke, in its own lengths
const IDLE = { fish: 0.7, tuna: 0.5, shark: 0.3, eel: 0.3, puff: 1.1, angler: 0.5, ray: 0.22, squid: 0.5, crab: 0, hermit: 0, snail: 0, lobster: 0, octopus: 0.12, turtle: 0.2, whale: 0.22, jelly: 0.42, seahorse: 0.8, star: 0.1, serpent: 0.2 }; // strokes a second when it stays where it is

export function createShoals({ parent, floor, top = 0, out = null, wear = (m) => m, order = 0, fine = true }) {
  const all = new Set(), drawn = new Map(), group = new THREE.Group(); group.name = 'shoals'; parent.add(group); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), mats = new Map();
  const matOf = (move) => { let m = mats.get(move); if (!m) mats.set(move, m = swimming(wear(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.02, side: THREE.DoubleSide })), move)); return m; };
  const own = new Map(), ownMats = (c) => { const key = `${c.made.key}|${c.move}`; let l = own.get(key); if (!l) own.set(key, l = c.made.materials.map((m) => { const q = m.clone(); q.map = m.map; return swimming(wear(q), c.move); })); return l.length === 1 ? l[0] : l; }, nameOf = (c) => c.made ? `own:${c.made.key}` : `${c.shape || c.id}|${c.move}${paintKey(c.paint)}`;
  // what one kind is drawn with: its shape so many times over; far off, and close by
  const meshOf = (c, close, n) => {
    const key = `${nameOf(c)}${close ? '+' : ''}`; let m = drawn.get(key); if (m && m.userData.room >= n) return m; const shape = c.made ? c.made.geometry : shapeOf(c.shape || c.id, close, c.paint); if (!shape) return null; const room = max(8, m ? m.userData.room * 2 : 0, n); if (m) { group.remove(m); m.geometry.dispose(); m.dispose(); }
    const g = shape.clone(); g.setAttribute('beat', new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage)); m = new THREE.InstancedMesh(g, c.made ? ownMats(c) : matOf(c.move), room); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = order; m.userData = { room, c }; m.count = 0; drawn.set(key, m); group.add(m); return m;
  };
  const clearOf = (s) => (s.walks ? 0 : s.L * bulky(s.c) * 0.32 + 0.06);
  // somewhere it could go next
  const goal = (s, away = null) => {
    for (let i = 0; i < 9; i++) {
      const a = away !== null && i < 5 ? away + (s.r() - 0.5) * 1.6 : s.r() * TAU, d = s.roam * sqrt(s.r()) * (1 - i * 0.06), x = (away !== null ? s.x : s.home[0]) + sin(a) * d, z = (away !== null ? s.z : s.home[1]) + cos(a) * d, f = floor(x, z), deep = top - f; if (deep < s.least || out?.(x, z)) continue;
      const k = s.c.low + (s.c.high - s.c.low) * s.r(), y = clamp(f + deep * k, f + clearOf(s) + s.ball * 0.4, top - 0.12 - s.L * 0.25 - s.ball * 0.4); s.to = [x, s.walks ? f : max(y, f + clearOf(s)), z]; s.wait = 6 + s.r() * 16; return true;
    }
    s.to = [s.home[0], s.y, s.home[1]]; s.wait = 4; return false;
  };
  const step = (s, dt, eye) => {
    const { c, L } = s, rush = s.fright > 0 ? 2.6 : 1; s.fright = max(0, s.fright - dt); s.age += dt; if (s.going) s.fade = max(0, s.fade - dt / 0.8); else s.fade = min(1, s.fade + dt / 1.2);
    // the shoal as a whole
    s.wait -= dt; const dx = s.to[0] - s.x, dz = s.to[2] - s.z, far = hypot(dx, dz); if (s.wait < 0 || far < 0.4 + L) { if (s.walks && !s.rest && s.r() < 0.6) { s.rest = 2 + s.r() * 9; } goal(s); }
    if (s.rest) { s.rest -= dt; if (s.rest <= 0) s.rest = 0; } const pace = s.pace * (s.rest ? 0 : rush); s.v += (pace - s.v) * (1 - exp(-dt * 1.6));
    const want = atan2(dx, dz), rate = clamp((s.pace * rush) / (L * 2.2 + 0.35 + s.ball * 0.3), 0.2, 2.4), turn = clamp(near(s.yaw, want), -1, 1) * (L > 5 ? min(rate, max(0.05, s.pace * rush / (L * 1.1))) : rate); s.yaw += turn * dt; s.x += sin(s.yaw) * s.v * dt; s.z += cos(s.yaw) * s.v * dt;
    const shut = out?.(s.x, s.z); if (shut) { s.x += shut[1] * shut[0]; s.z += shut[2] * shut[0]; if (s.wait < 5.5) goal(s); }
    const f = floor(s.x, s.z), ahead = max(f, floor(s.x + sin(s.yaw) * (1 + L), s.z + cos(s.yaw) * (1 + L))); if (top - ahead < s.least && s.wait < 5) goal(s);
    const low = ahead + clearOf(s) + s.ball * 0.35, high = max(low, top - 0.12 - L * 0.25), yTo = s.walks ? f : clamp(s.to[1], low, high); s.y = s.walks ? f : s.y + clamp((yTo - s.y) * 0.8, -s.pace * 0.6, s.pace * 0.6) * dt;
    // each of them
    const sy = sin(s.yaw), cy = cos(s.yaw), ease = 1 - exp(-dt * (s.walks ? 3 : 2.6)), most = s.pace * (rush > 1 ? 4 : 2.2);
    for (const m of s.all) {
      const w = s.age * m.own + m.w * 20, ox = m.sx + sin(w * 0.7) * s.ball * 0.12, oy = m.sy + sin(w * 0.9 + 2) * s.ball * 0.08, oz = m.sz + cos(w * 0.6) * s.ball * 0.12, tx = s.x + ox * cy + oz * sy, ty = s.y + oy, tz = s.z - ox * sy + oz * cy;
      let vx = (tx - m.x) * 0.9 + sy * s.v, vz = (tz - m.z) * 0.9 + cy * s.v, vy = (ty - m.y) * 1.1; if (s.walks && s.rest) { vx *= 0; vz *= 0; }
      if (eye && L < 1.6) { const ex = m.x - eye.x, ey = m.y - eye.y, ez = m.z - eye.z, d = hypot(ex, ey, ez), shy = s.walks ? 0.9 : 1.1 + L * 0.8; if (d < shy) { const k = ((1 - d / shy) * s.pace * 9) / max(0.05, d); vx += ex * k; vy += s.walks ? 0 : ey * k; vz += ez * k; if (!s.fright) { s.fright = 1.4; s.rest = 0; goal(s, atan2(ex, ez)); } } }
      const v = hypot(vx, vy, vz), lim = v > most ? most / v : 1; m.vx += (vx * lim - m.vx) * ease; m.vy += (vy * lim - m.vy) * ease; m.vz += (vz * lim - m.vz) * ease;
      m.x += m.vx * dt; m.z += m.vz * dt; m.y += m.vy * dt; const g = floor(m.x, m.z), lowest = g + clearOf(s) * m.k; if (s.walks) m.y = g; else { if (m.y < lowest) { m.y += (lowest - m.y) * min(1, dt * 6); if (m.vy < 0) m.vy = 0; } const roof = top - 0.06 - L * bulky(c) * 0.3; if (m.y > roof && roof > lowest) m.y = roof; }
      const flat = hypot(m.vx, m.vz), go = hypot(flat, m.vy), was = m.yaw; if (flat > 0.02 + s.pace * 0.06) m.yaw += near(m.yaw, atan2(m.vx, m.vz)) * (1 - exp(-dt * clamp(5 / (0.6 + L), 0.7, 7)));
      const spin = dt > 0 ? near(was, m.yaw) / dt : 0; m.spin += (spin - m.spin) * (1 - exp(-dt * 5)); m.pitch += (clamp(m.vy / max(0.15, go), -0.75, 0.75) * 0.7 - m.pitch) * (1 - exp(-dt * 3));
      const beats = min(5.5, go / (STRIDE[c.move] * L * m.k) + IDLE[c.move]); m.phase = (m.phase + beats * dt * TAU) % (TAU * 1000); const hard = s.walks ? clamp(go / max(0.01, s.pace * 0.5), 0, 1) : clamp(0.5 + (0.6 * go) / s.pace, 0.45, 1.25); m.hard += (hard - m.hard) * (1 - exp(-dt * 6));
    }
  };
  const draw = (eye) => {
    for (const m of drawn.values()) m.count = 0; const need = new Map(), put = [];
    for (const s of all) for (const m of s.all) { const d = eye ? hypot(m.x - eye.x, m.y - eye.y, m.z - eye.z) : 1e3, L = s.L; if (eye && d > 14 + L * 190) continue; const close = fine && !s.c.made && eye && d < 1.2 + L * 9, key = `${nameOf(s.c)}${close ? '+' : ''}`; need.set(key, (need.get(key) || 0) + 1); put.push(s, m, close, key); }
    for (const [key, n] of need) { const close = key.endsWith('+'), id = close ? key.slice(0, -1) : key, had = [...all].find((s) => nameOf(s.c) === id); meshOf(had.c, close, n); }
    for (let i = 0; i < put.length; i += 4) {
      const s = put[i], m = put[i + 1], mesh = drawn.get(put[i + 3]); if (!mesh) continue; const { c } = s, k = m.k * s.L * s.fade, n = mesh.count++; // (a squid goes tail first, a crab sideways)
      const y = s.walks ? m.y + k * s.lift : m.y; E.set(s.walks ? m.lean : -m.pitch, m.yaw + (c.move === 'squid' ? PI : c.move === 'crab' ? PI / 2 : 0), s.walks ? 0 : clamp(-m.spin * 0.22, -0.5, 0.5)); if (c.move === 'squid') E.x = m.pitch; if (c.move === 'jelly' || c.move === 'seahorse') { E.x *= -0.35; E.z *= 0.5; } // (these stand upright in the water)
      mesh.setMatrixAt(n, M.compose(P.set(m.x, y, m.z), Q.setFromEuler(E), S.set(k * c.thick, k * c.thick, k))); mesh.geometry.attributes.beat.setXYZW(n, m.phase, m.hard, clamp(m.spin * 0.16, -0.4, 0.4), m.w);
    }
    for (const m of drawn.values()) { m.visible = m.count > 0; if (m.count) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.beat.needsUpdate = true; } }
  };
  return {
    group, get count() { let n = 0; for (const s of all) n += s.all.length; return n; }, all,
    add({ c, n = 1, x, z, roam = 14, seed = 1, size = 1, now = false }) {
      const r = chance(seed), L = c.long * size, walks = !!MOVES[c.move].walks, s = { c, r, L, walks, home: [x, z], roam, x, z, y: 0, yaw: r() * TAU, v: 0, pace: paceOf(c) * (0.85 + r() * 0.3), to: null, wait: 0, rest: walks ? r() * 6 : 0, fright: 0, age: r() * 100, fade: now ? 1 : 0, going: false, ball: n > 1 ? (walks ? L * 3 + 0.5 : L * 0.75 * n ** 0.42 + 0.08) : 0, all: [] };
      s.least = max(0.5, L * bulky(c) * 0.7 + 0.3 + s.ball * 0.4); s.lift = c.made ? c.made.tall / 2 : c.move === 'snail' ? 0.055 : c.move === 'octopus' ? 0.15 : c.move === 'lobster' ? 0.115 : c.move === 'star' ? 0.05 : 0.17; const f = floor(x, z); s.y = walks ? f : clamp(f + (top - f) * (c.low + (c.high - c.low) * r()), f + clearOf(s) + s.ball * 0.4, max(f + clearOf(s), top - 0.15 - L * 0.25)); goal(s);
      for (let i = 0; i < n; i++) { let a, b, q, d; do { a = r() * 2 - 1; b = r() * 2 - 1; q = r() * 2 - 1; d = hypot(a, b, q); } while (d > 1); const m = { sx: n > 1 ? a * s.ball : 0, sy: walks || n < 2 ? 0 : b * s.ball * 0.6, sz: n > 1 ? q * s.ball * 1.35 : 0, k: 0.82 + r() * 0.36, w: r(), own: 0.6 + r() * 0.8, vx: 0, vy: 0, vz: 0, yaw: s.yaw, spin: 0, pitch: 0, lean: 0, phase: r() * 60, hard: 0.5 }; const sy = sin(s.yaw), cy = cos(s.yaw); m.x = s.x + m.sx * cy + m.sz * sy; m.z = s.z - m.sx * sy + m.sz * cy; m.y = walks ? floor(m.x, m.z) : s.y + m.sy; s.all.push(m); }
      all.add(s); return s;
    },
    leave(s) { s.going = true; },
    // who is nearest to somebody's hands: at: their eyes, dir: where they look, far: how far they reach → { s, m, c, long, far } or null
    nearest(at, dir, far) {
      let best = null; for (const s of all) { if (s.fade < 0.6 || s.going) continue; for (const m of s.all) { const x = m.x - at.x, y = m.y - at.y, z = m.z - at.z, L = s.L * m.k, d = hypot(x, y, z), q = d - L * 0.35, ahead = (x * dir.x + y * dir.y + z * dir.z) / (d || 1); if (q > far || (ahead < 0.5 && d > 0.7)) continue; const v = q + (1 - ahead) * 0.8; if (!best || v < best.v) best = { v, s, m, c: s.c, long: L, far: q }; } } return best;
    },
    take(hit) { const { s, m } = hit, i = s.all.indexOf(m); if (i < 0) return false; s.all.splice(i, 1); s.fright = 1.4; if (!s.all.length) all.delete(s); return true; },
    startle(hit) { hit.s.fright = 1.6; hit.s.rest = 0; },
    // eye: where somebody is, { x, y, z }, or null · dt 0: they stay as they are, and are drawn
    run(dt, eye = null, shy = eye) { if (dt > 0) for (const s of all) { step(s, min(dt, 0.1), shy); if (s.going && s.fade <= 0) all.delete(s); } draw(eye); },
    clear() { all.clear(); draw(null); },
    // the creatures there are have changed: what they were drawn with goes too
    forget() { all.clear(); for (const m of drawn.values()) { group.remove(m); m.geometry.dispose(); m.dispose(); } drawn.clear(); for (const m of [...own.values()].flat()) m.dispose(); own.clear(); },
    dispose() { all.clear(); for (const m of drawn.values()) { group.remove(m); m.geometry.dispose(); m.dispose(); } drawn.clear(); for (const m of [...mats.values(), ...[...own.values()].flat()]) m.dispose(); mats.clear(); own.clear(); parent.remove(group); },
  };
}
