import * as THREE from 'three';
import { BONES } from '../rig/skeleton';

// One smooth body, as in a story game: a slim neck into sloping shoulders, a waist, hips, and long limbs that
// swell and taper. It is made with the arms held away and the legs a little apart, so that they stay apart from
// the trunk; its bones then bring it to any pose. Everything is worked out from the size of each part.
//   curve: 0 (straight and broad) to 1 (a narrow waist, wider hips)
const { hypot, min, max, abs, sin, cos, PI } = Math;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const melt = (a, b, k) => { const h = k - abs(a - b); return h <= 0 ? min(a, b) : min(a, b) - (h * h) / k * 0.25; }, cut = (a, b, k) => -melt(-a, -b, k), bell = (v) => Math.exp(-v * v);
const ARM = 0.82, LEG = 0.16;
// a smooth curve through [at, ...values] rows
const through = (rows, y, out) => { let i = 0; while (i < rows.length - 2 && y > rows[i + 1][0]) i++; const a = rows[i], b = rows[i + 1], h = b[0] - a[0], t = clamp((y - a[0]) / h), p = rows[i - 1] || a, q = rows[i + 2] || b; for (let k = 1; k < a.length; k++) { const m0 = i ? ((b[k] - p[k]) / (b[0] - p[0])) * h : 0, m1 = rows[i + 2] ? ((q[k] - a[k]) / (q[0] - a[0])) * h : 0, t2 = t * t, t3 = t2 * t; out[k - 1] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1; } return out; };

// fish: the legs are one tail instead, bent by both of them at once (see merfolk.js)
export function bodyShape(d, rest, curve, neckTop, fish = false) {
  // where every joint is while it is made
  const root = new THREE.Group(), J = {}; for (const b of BONES) { const o = (J[b.id] = new THREE.Object3D()), p = rest[b.id], q = b.parent ? rest[b.parent] : [0, 0, 0]; o.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); (b.parent ? J[b.parent] : root).add(o); }
  for (const [s, k] of [['L', 1], ['R', -1]]) { J[`upperArm_${s}`].rotation.z = k * ARM; J[`upperLeg_${s}`].rotation.z = fish ? 0 : k * LEG; J[`foot_${s}`].rotation.z = fish ? 0 : -k * LEG; } root.updateMatrixWorld(true);
  const at = (id) => new THREE.Vector3().setFromMatrixPosition(J[id].matrixWorld), c = curve, st = 1 - curve, mus = (id) => d[id].muscle - 0.35, fat = (id) => d[id].fat - 0.25;
  const y0 = rest.pelvis[1], y1 = rest.stomach[1], y2 = rest.chest[1], y3 = rest.neck[1], yh = rest.head[1], P = d.pelvis.width / 2, S = d.stomach.width / 2, W = (d.chest.width / 2) * (d.chest.ribs ?? 1), big = d.chest.bust ?? 1, seated = d.pelvis.seat ?? 1, bare = !!d.stomach.bare, pd = d.pelvis.depth / 2, sd = d.stomach.depth / 2, cd = d.chest.depth / 2, L1 = y1 - y0, L2 = y2 - y1, L3 = y3 - y2, fp = fat('pelvis'), fs = fat('stomach'), fc = fat('chest'), mc = mus('chest'), nr = neckTop;
  // height, half as wide, how far to the front and to the back
  const T = [
    [y0 - 0.55 * L1, P * 0.5, pd * 0.5, pd * 0.62], [y0 - 0.12 * L1, P * (0.9 + 0.08 * c + 0.2 * fp), pd * (0.72 + 0.3 * fp), pd * (0.98 + 0.12 * c + 0.3 * fp)], [y0 + 0.28 * L1, P * (0.91 + 0.08 * c + 0.4 * fp), pd * (0.76 + 0.85 * fs), pd * (0.92 + 0.12 * c + 0.4 * fp)], [y1 - 0.1 * L1, P * (0.83 - 0.02 * c + 0.5 * fp), pd * (0.74 + 1.2 * fs), pd * (0.7 + 0.35 * fp)],
    [y1 + 0.42 * L2, S * (0.93 - 0.2 * c + 0.72 * fs), sd * (0.79 - 0.04 * c + 1.45 * fs), sd * (0.7 - 0.06 * c + 0.4 * fs)], [y2 + 0.08 * L3, W * (0.8 - 0.09 * c + 0.34 * fc + 0.12 * mc), cd * (0.79 + 0.7 * fs + 0.1 * mc), cd * (0.76 + 0.15 * mc)],
    [y2 + 0.42 * L3, W * (0.92 - 0.06 * c + 0.2 * fc + 0.25 * mc), cd * (0.86 + 0.25 * mc + 0.2 * fc), cd * (0.86 + 0.22 * mc)], [y2 + 0.74 * L3, W * (0.92 - 0.05 * c + 0.12 * fc + 0.24 * mc), cd * (0.72 + 0.15 * mc), cd * (0.8 + 0.2 * mc)], [y2 + 0.93 * L3, W * (0.6 + 0.1 * mc), cd * 0.48, cd * 0.62], [y3 + 0.02, nr * 1.25, nr * 1.1, nr * 1.2],
  ], sec = [0, 0, 0], lowT = T[0][0], topT = T[T.length - 1][0];
  const trunk = (x, y, z) => { const Y = clamp(y, lowT, topT); through(T, Y, sec); const f = z > 0 ? sec[1] : sec[2], X = abs(x) / sec[0], Z = abs(z) / f, k = (X ** 2.35 + Z ** 2.35) ** (1 / 2.35); let r = (k - 1) * min(sec[0], f) * (0.86 + 0.14 * clamp(k)); const o = y - Y; if (o) r = r > 0 ? hypot(r, o) : max(r, abs(o)); return r; };
  const rod = (p, a, b, r0, r1) => { const ax = b.x - a.x, ay = b.y - a.y, az = b.z - a.z, X = p[0] - a.x, Y = p[1] - a.y, Z = p[2] - a.z, t = clamp((X * ax + Y * ay + Z * az) / (ax * ax + ay * ay + az * az)); return hypot(X - ax * t, Y - ay * t, Z - az * t) - r0 - (r1 - r0) * t; };
  const lump = (x, y, z, q) => { const X = (x - q[0]) / q[3], Y = (y - q[1]) / q[4], Z = (z - q[2]) / q[5], k = hypot(X, Y, Z); return (k - 1) * min(q[3], q[4], q[5]) * (k < 1 ? 1 : 1.05); };
  // a limb: two bones, with how thick they are along them [along, radius, out to the front, out to the outside]
  const limb = (a, b, e, rows, front) => { const u = b.clone().sub(a), v = e.clone().sub(b), lu = u.length(), lv = v.length(); u.divideScalar(lu); v.divideScalar(lv); const o = [0, 0, 0], way = new THREE.Vector3(0, 0, 1), side = new THREE.Vector3().crossVectors(u, way).normalize(); if (side.x * a.x < 0) side.negate();
    // → how far, and how far along: 0 the first joint, 1 the second, 2 the end
    return (x, y, z) => { let X = x - a.x, Y = y - a.y, Z = z - a.z; const s0 = X * u.x + Y * u.y + Z * u.z, X2 = x - b.x, Y2 = y - b.y, Z2 = z - b.z, s1 = X2 * v.x + Y2 * v.y + Z2 * v.z, d0 = hypot(X - u.x * clamp(s0, 0, lu), Y - u.y * clamp(s0, 0, lu), Z - u.z * clamp(s0, 0, lu)), d1 = hypot(X2 - v.x * clamp(s1, 0, lv), Y2 - v.y * clamp(s1, 0, lv), Z2 - v.z * clamp(s1, 0, lv)), low = d1 < d0; let t = low ? 1 + s1 / lv : s0 / lu; if (!low && s0 > lu) t = 1; if (low && s1 < 0) t = 1;
      const T2 = clamp(t, 0, 2); through(rows, T2, o); const B = low ? b : a, w = low ? v : u, s2 = low ? clamp(s1, 0, lv) : clamp(s0, 0, lu); X = x - B.x - w.x * s2 - side.x * o[2]; Y = y - B.y - w.y * s2 - side.y * o[2]; Z = z - B.z - w.z * s2 - o[1]; out[0] = hypot(X, Y, Z * front) - o[0]; out[1] = t; out[2] = Math.atan2(X * side.x + Y * side.y, Z); return out; }; };
  const out = [0, 0, 0], sides = {};
  for (const s of ['L', 'R']) {
    const ua = d[`upperArm_${s}`], la = d[`lowerArm_${s}`], ha = d[`hand_${s}`], ul = d[`upperLeg_${s}`], ll = d[`lowerLeg_${s}`], a = ua.width / 2, b = la.width / 2, h = ha.width / 2, t = ul.width / 2, q = ll.width / 2, ma = mus(`upperArm_${s}`), fa = fat(`upperArm_${s}`), mb = mus(`lowerArm_${s}`), fb = fat(`lowerArm_${s}`), mt = mus(`upperLeg_${s}`), ft = fat(`upperLeg_${s}`), mq = mus(`lowerLeg_${s}`), fq = fat(`lowerLeg_${s}`), bulk = 1 - 0.19 * c;
    const arm = [[0, a * bulk * (0.74 + 0.45 * ma + 0.2 * fa), 0, -0.02], [0.22, a * bulk * (0.88 + 0.62 * ma + 0.35 * fa), 0, -0.006 + 0.014 * max(0, ma)], [0.5, a * bulk * (0.84 + 0.55 * ma + 0.35 * fa), a * (0.05 + 0.15 * ma), 0], [0.96, a * bulk * (0.68 + 0.12 * ma + 0.15 * fa), 0, 0], [1.24, b * bulk * (0.86 + 0.4 * mb + 0.25 * fb), 0, 0], [1.6, b * bulk * (0.68 + 0.16 * mb + 0.15 * fb), 0, 0], [1.9, max(h * 0.52, b * 0.52) * (1 + 0.1 * fb), 0, 0], [2, h * 0.54, 0, 0]];
    const leg = [[0, t * (1.02 + 0.1 * c + 0.25 * mt + 0.62 * ft), -0.004, 0], [0.25, t * (1 + 0.08 * c + 0.3 * mt + 0.58 * ft), 0.004, 0.002], [0.6, t * (0.82 + 0.03 * c + 0.22 * mt + 0.3 * ft), 0.004, 0], [0.96, t * (0.63 + 0.08 * mt + 0.12 * ft), 0.002, 0], [1.08, q * (0.8 + 0.1 * mq + 0.1 * fq), 0, 0], [1.3, q * (0.9 + 0.4 * mq + 0.25 * fq), -q * (0.2 + 0.2 * mq), 0], [1.62, q * (0.68 + 0.12 * mq + 0.15 * fq), -q * 0.12, 0], [1.9, q * (0.53 + 0.06 * fq), -q * 0.02, 0], [2, q * 0.56, 0, 0]];
    const S0 = at(`upperArm_${s}`), F = J[`foot_${s}`].matrixWorld.clone().invert().elements;
    sides[s] = { k: s === 'L' ? 1 : -1, arm: limb(S0, at(`lowerArm_${s}`), at(`hand_${s}`), arm, 1), leg: limb(at(`upperLeg_${s}`), at(`lowerLeg_${s}`), at(`foot_${s}`), leg, 0.96), S0, long: at(`lowerArm_${s}`).distanceTo(at(`hand_${s}`)), collar: new THREE.Vector3(S0.x * 0.14, y3 - 0.012, -0.014), tip: S0.clone().add(new THREE.Vector3(-Math.sign(S0.x) * 0.012, -0.016, 0)), r: a, foot: (x, y, z) => [F[0] * x + F[4] * y + F[8] * z + F[12], F[1] * x + F[5] * y + F[9] * z + F[13], F[2] * x + F[6] * y + F[10] * z + F[14]], d: d[`foot_${s}`] };
  }
  const bust = clamp(soft(0.4, 0.95, c) * (0.8 + 0.8 * clamp(fc + 0.25)) + (big - 1) * 0.8, 0, 1.6), full = big ** 0.45, bustAt = [W * 0.42, y2 + 0.44 * L3 - 0.01 * (full - 1), cd * 0.52, W * 0.4 * full, L3 * 0.23 * full, cd * (0.42 + 0.24 * bust) * full], pec = [W * 0.43, y2 + 0.56 * L3, cd * 0.6, W * 0.46, L3 * 0.24, cd * (0.32 + 0.34 * max(0, mc))], cap = 0.02 * max(0, mc), ridge = bare ? clamp((mus('stomach') - 0.05) * 1.8) * clamp(1 - (fs + 0.05) * 3.2) : 0;
  const seat = [P * 0.47, y0 - 0.16 * L1, -pd * 0.5, P * 0.5 * seated ** 0.35, L1 * 0.62 * seated ** 0.4, pd * (0.6 + 0.1 * c + 0.3 * fp) * seated ** 0.9], neckA = new THREE.Vector3(0, y3 - 0.03, -0.024), neckB = new THREE.Vector3(0, yh + 0.03, 0), pt = [0, 0, 0];
  // a tail: [height, half as wide, half as deep], from inside the hips to where its fin begins
  const hp = at('upperLeg_L').y, kn = at('lowerLeg_L').y, an = at('foot_L').y, thick = 1 + 0.5 * fat('upperLeg_L') + 0.3 * mus('upperLeg_L'), TL = fish && [[an - 0.012, P * 0.17, P * 0.13], [mix(kn, an, 0.55), P * 0.3, P * 0.27], [kn, P * 0.55 * thick, P * 0.5 * thick], [mix(hp, kn, 0.45), P * 0.84 * thick, P * 0.69 * thick], [hp + 0.01, P * (0.98 + 0.06 * c) * thick, pd * 0.94 * thick], [hp + 0.075, P * 0.6, pd * 0.5]], ts = [0, 0];
  const tail = (x, y, z) => { const Y = clamp(y, TL[0][0], TL[5][0]); through(TL, Y, ts); const Z = z + pd * 0.06, k = hypot(x / ts[0], Z / ts[1]), r = (k - 1) * min(ts[0], ts[1]) * (0.8 + 0.2 * clamp(k)), o = y - Y; return o ? (r > 0 ? hypot(r, o) : max(r, abs(o))) : r; };
  // what is where: how far from the skin, and from each part of it
  const info = { d: 0, trunk: 0, arm: 0, armAt: 0, armTurn: 0, leg: 0, legAt: 0, legTurn: 0, s: 'L' };
  const handLow = min(at('hand_L').y, at('hand_R').y) - 0.1;
  const body = (x, y, z) => {
    const s = x >= 0 ? 'L' : 'R', q = sides[s], X = abs(x); let t = trunk(x, y, z); pt[0] = x; pt[1] = y; pt[2] = z;
    if (y > y2 - 0.05) { t = melt(t, rod(pt, q.collar, q.tip, 0.028 + 0.026 * max(0, mc), q.r * 0.54 + cap * 0.3), 0.06); t = melt(t, rod(pt, neckA, neckB, nr * 1.06, nr), 0.05); if (bust > 0) t = melt(t, lump(X, y, z, bustAt) + 0.012 * (1 - bust), 0.045); else if (st > 0.3) t = melt(t, lump(X, y, z, pec), 0.05); }
    if (y < y1) t = melt(t, lump(X, y, z, seat), 0.05);
    if (ridge && z > 0 && y > y0 && y < y2 + 0.06) { const in1 = soft(y0 + 0.02, y1, y) * soft(y2 + 0.06, y2, y) * ridge; t += in1 * 0.0028 * (bell(x / 0.009) * 0.9 + 0.8 * bell((X - W * 0.42) / 0.013) + soft(W * 0.44, W * 0.34, X) * Math.max(0, cos(((y - y1) / 0.058) * 2 * PI)) ** 6 * 0.6); } // muscles of the belly
    let leg = 9, legAt = 0, legTurn = 0, arm = 9, armAt = 0, armTurn = 0; if (fish) { leg = tail(x, y, z); legAt = y > kn ? clamp((hp - y) / (hp - kn)) : 1 + clamp((kn - y) / (kn - an)); legTurn = Math.atan2(x, z); } else if (y < y0 + 0.16) { const o = q.leg(x, y, z); leg = o[0]; legAt = o[1]; legTurn = o[2]; } if (X > (y > y2 ? 0 : W + 0.02) && y > handLow) { const o = q.arm(x, y, z); arm = o[0]; armAt = o[1]; armTurn = o[2]; }
    let dd = melt(t, leg, fish ? 0.06 : 0.045); if (arm < dd + 0.08) dd = melt(dd, arm, mix(0.05, 0.012, clamp(armAt * 2.2)));
    info.d = dd; info.trunk = t; info.arm = arm; info.armAt = armAt; info.armTurn = armTurn; info.leg = leg; info.legAt = legAt; info.legTurn = legTurn; info.s = s; return dd;
  };
  // the same, to and from a row of numbers
  const measure = (x, y, z, to) => { body(x, y, z); to[0] = info.d; to[1] = info.trunk; to[2] = info.arm; to[3] = info.armAt; to[4] = info.armTurn; to[5] = info.leg; to[6] = info.legAt; to[7] = info.legTurn; };
  const read = (x, from, at0) => { info.d = from[at0]; info.trunk = from[at0 + 1]; info.arm = from[at0 + 2]; info.armAt = from[at0 + 3]; info.armTurn = from[at0 + 4]; info.leg = from[at0 + 5]; info.legAt = from[at0 + 6]; info.legTurn = from[at0 + 7]; info.s = x >= 0 ? 'L' : 'R'; };
  // how much each bone moves a place
  const A = (id) => { const o = at(id); return o; }, ends = {}; for (const s of ['L', 'R']) { const h = A(`hand_${s}`), e = A(`lowerArm_${s}`), f = A(`foot_${s}`), k = A(`lowerLeg_${s}`), sh = A(`upperArm_${s}`), hp = A(`upperLeg_${s}`); ends[s] = { sh, hp, au: e.clone().sub(sh).normalize(), lu: k.clone().sub(hp).normalize(), al: sh.distanceTo(e), bl: e.distanceTo(h), tl: hp.distanceTo(k), ql: k.distanceTo(f) }; }
  const weigh = (x, y, z) => { // (after body() at the same place)
    const { s, trunk: t, arm, armAt, leg, legAt } = info, e = ends[s], w = [], put = (id, v) => { if (v > 0.004) w.push([id, v]); };
    const along = (x - e.sh.x) * e.au.x + (y - e.sh.y) * e.au.y + (z - e.sh.z) * e.au.z, down = (x - e.hp.x) * e.lu.x + (y - e.hp.y) * e.lu.y + (z - e.hp.z) * e.lu.z; const inArm = soft(-0.032, 0.05, along) * soft(-0.03, 0.03, t - arm + max(0, along) * 0.25) * (y > y1 + 0.05 || armAt > 0.6 ? 1 : 0), inLeg = (1 - inArm) * soft(-0.075, 0.085, down) * mix(0.5, 1, soft(0, 0.03, abs(x))) * (y < y1 ? 1 : 0), left = 1 - inArm - inLeg;
    if (inArm > 0.004) { const el = soft(-0.032, 0.032, (armAt - 1) * (armAt > 1 ? e.bl : e.al)), wr = soft(-0.025, 0.012, (armAt - 2) * e.bl); put(`upperArm_${s}`, inArm * (1 - el)); put(`lowerArm_${s}`, inArm * el * (1 - wr)); put(`hand_${s}`, inArm * el * wr); }
    if (fish) { // it bends smoothly all along, and both legs move it alike
      const down1 = hp - y, a1 = (1 - inArm) * soft(-0.09, 0.17, down1), l1 = hp - kn, l2 = kn - an, k1 = soft(-0.17, 0.17, down1 - l1), f1 = soft(-0.13, 0.02, down1 - l1 - l2), left1 = 1 - inArm - a1; for (const q of ['L', 'R']) { put(`upperLeg_${q}`, a1 * (1 - k1) * 0.5); put(`lowerLeg_${q}`, a1 * k1 * (1 - f1) * 0.5); put(`foot_${q}`, a1 * k1 * f1 * 0.5); }
      if (left1 > 0.004) { const a = soft(y1 - 0.06, y1 + 0.07, y), b = soft(y2 - 0.07, y2 + 0.07, y), n = soft(y3 - 0.035, y3 + 0.03, y), h = soft(yh - 0.02, yh + 0.03, y); put('pelvis', left1 * (1 - a)); put('stomach', left1 * a * (1 - b)); put('chest', left1 * b * (1 - n)); put('neck', left1 * n * (1 - h)); put('head', left1 * n * h); }
      w.sort((p, q) => q[1] - p[1]); return w.slice(0, 4);
    }
    if (inLeg > 0.004) { const kn = soft(-0.045, 0.045, (legAt - 1) * (legAt > 1 ? e.ql : e.tl)), an = soft(-0.03, 0.02, (legAt - 2) * e.ql); put(`upperLeg_${s}`, inLeg * (1 - kn)); put(`lowerLeg_${s}`, inLeg * kn * (1 - an)); put(`foot_${s}`, inLeg * kn * an); if (abs(x) < 0.03) put(`upperLeg_${s === 'L' ? 'R' : 'L'}`, inLeg * (1 - kn) * (1 - soft(0, 0.03, abs(x)))); }
    if (left > 0.004) { const a = soft(y1 - 0.06, y1 + 0.07, y), b = soft(y2 - 0.07, y2 + 0.07, y), n = soft(y3 - 0.035, y3 + 0.03, y), h = soft(yh - 0.02, yh + 0.03, y); put('pelvis', left * (1 - a)); put('stomach', left * a * (1 - b)); put('chest', left * b * (1 - n)); put('neck', left * n * (1 - h)); put('head', left * n * h); }
    w.sort((p, q) => q[1] - p[1]); return w.slice(0, 4);
  };
  const reach = max(...['L', 'R'].map((s) => abs(at(`hand_${s}`).x))) + 0.06, box = [[-reach, -0.03, -max(pd, cd) * 1.5 - 0.12], [reach, yh + 0.05, max(pd * (1 + 0.6 * max(0, fs)), cd, sd * (1 + 1.2 * max(0, fs))) * 1.5 + 0.1]]; for (const s of ['L', 'R']) box[1][2] = max(box[1][2], d[`foot_${s}`].len + 0.03);
  return { away: body, measure, read, each: 8, info, weigh, box, J, sides, y: { hips: y0, waist: y1, ribs: y2, neck: y3, head: yh, crotch: y0 - 0.06 }, W, P, curve: c, neck: nr, neckTop, PI, sin, cos };
}
