import * as THREE from 'three';
import { bell, clamp, cut, melt, mix, soft } from '@/lib/character/body/shape';
import { gridOf } from '@/lib/character/body/net';
import { drape } from '@/lib/character/drape';
import { BONES } from '@/lib/character/rig/skeleton';
import { hold } from '@/lib/character/steady';
import { clothMaterial } from './fabrics';

// Clothes, cut to the body they are for. What lies close is the body's own shape let out (see character/body/shape.js), with a
// clean edge wherever it ends; what hangs is a sheet that falls from the waist. Both know where every spot is on the cloth,
// so that weave, patterns and embroidery run as they would on a sewn piece.
const { abs, sin, cos, min, max, hypot, atan2, PI, round, floor, sqrt } = Math, INDEX = Object.fromEntries(BONES.map((b, i) => [b.id, i])), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wob = (a, k) => sin(a * 3 + k) * 0.5 + sin(a * 5 + k * 2.3) * 0.32 + sin(a * 9 + k * 4.1) * 0.18; // (nothing in cloth is quite even)
const crease = (v) => 1 - 2 * sqrt(abs(sin(v))); // round on the outside, sharp in the fold

// how far the trunk reaches to a side (0: the front) at a height
export const reach = (S, y, t, zc = 0) => { let r = 0.4; for (let k = 0; k < 34; k++) { S.away(sin(t) * r, y, zc + cos(t) * r); const v = S.info.trunk; if (abs(v) < 0.0005) break; r = max(0.02, r - v * 0.85); } return r; };

// ── what lies close ──
// Cut off clean where it ends (c below 0), whatever the net is like, and turned in a little there, so that it has a thickness
function trimmed(S, at, pos, nor, idx, wall) {
  const edge = (x, y, z) => { S.away(x, y, z); return at(x, y, z)[2]; }, n = pos.length / 3, C = new Float32Array(n), out = [], cuts = new Map(), rims = []; for (let i = 0; i < n; i++) C[i] = edge(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  const add = (p, q) => { const i = pos.length / 3; for (let k = 0; k < 3; k++) { pos.push(p[k]); nor.push(q[k]); } return i; }, P = (i) => pos.slice(i * 3, i * 3 + 3), N = (i) => nor.slice(i * 3, i * 3 + 3), mid = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  const between = (a, b) => { const key = a < b ? a * 4e6 + b : b * 4e6 + a; let j = cuts.get(key); if (j !== undefined) return j; const p = P(a), q = P(b); let lo = 0, hi = 1, cl = C[a], ch = C[b], t = 0.5; for (let k = 0; k < 4; k++) { t = lo + (hi - lo) * clamp(cl / (cl - ch), 0.08, 0.92); const m = mid(p, q, t), c = edge(m[0], m[1], m[2]); if (abs(c) < 0.00012) break; if (c > 0 === cl > 0) { lo = t; cl = c; } else { hi = t; ch = c; } } const nn = mid(N(a), N(b), t), l = hypot(...nn) || 1; j = add(mid(p, q, t), nn.map((v) => v / l)); cuts.set(key, j); return j; };
  for (let t = 0; t < idx.length; t += 3) { const v = [idx[t], idx[t + 1], idx[t + 2]], inn = v.map((i) => C[i] >= 0), k = inn.filter(Boolean).length; if (k === 3) { out.push(...v); continue; } if (!k) continue; const one = k === 1 ? inn.indexOf(true) : inn.indexOf(false), a = v[one], b = v[(one + 1) % 3], c = v[(one + 2) % 3], ab = between(a, b), ca = between(c, a); if (k === 1) { out.push(a, ab, ca); rims.push([ab, ca]); } else { out.push(ab, b, c, ab, c, ca); rims.push([ca, ab]); } }
  // the turned edge
  for (const [a, b] of rims) { const p = P(a), q = P(b), na = N(a), nb = N(b), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], o = [d[1] * na[2] - d[2] * na[1], d[2] * na[0] - d[0] * na[2], d[0] * na[1] - d[1] * na[0]], l = hypot(...o) || 1; for (let k = 0; k < 3; k++) o[k] /= l; const bend = (m) => { const v = m.map((e, k) => e * 0.55 + o[k] * 0.85), h = hypot(...v) || 1; return v.map((e) => e / h); }, a0 = add(p, bend(na)), b0 = add(q, bend(nb)), a1 = add(p.map((e, k) => e - na[k] * wall), o), b1 = add(q.map((e, k) => e - nb[k] * wall), o); out.push(b0, a0, a1, b0, a1, b1); }
  return out;
}
// at(x, y, z) → [the body there, how far off it, how far inside the edges, how far from the trimmed edge, how far along it, light 0–1]; S.info holds the measurements there
function shell(S, { at, lo, hi, s = 0.0052, hide = null, wall = 0.0034, steep }) {
  const net = gridOf({ measure: S.measure, each: S.each, lo, hi, s, half: false, steep }), { pos, nor, idx: whole } = net((x, y, z, data, q) => { S.read(x, data, q); const [core, t, c] = at(x, y, z); return c < -0.022 ? 1 : core - t; });
  const idx = trimmed(S, at, pos, nor, whole, wall), n = pos.length / 3;
  const gone = new Uint8Array(n), region = new Uint8Array(n), U = new Float32Array(n), W = new Float32Array(n), hem = new Float32Array(n * 2), tone = new Float32Array(n), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4), J = (id) => V().setFromMatrixPosition(S.J[id].matrixWorld), armLong = J('upperArm_L').distanceTo(J('lowerArm_L')), legLong = J('upperLeg_L').distanceTo(J('lowerLeg_L'));
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; S.away(x, y, z); const { arm, trunk, leg, armAt, armTurn, legAt, legTurn, s: side } = S.info, [, , , h, along, light] = at(x, y, z); S.away(x, y, z);
    if (hide?.(x, y, z)) gone[i] = 1;
    const k = side === 'L' ? 1 : 3; region[i] = arm < trunk - 0.004 && armAt > 0.02 ? k : leg < trunk && legAt > 0.05 && y < S.y.crotch ? k + 1 : 0; const q = region[i];
    U[i] = q === 0 ? atan2(x, z) : q % 2 ? armTurn : legTurn; W[i] = q === 0 ? y : q % 2 ? -armAt * armLong : -legAt * legLong; hem[i * 2] = h; hem[i * 2 + 1] = along; tone[i] = light ?? 1;
    const w = S.weigh(x, y, z), sum = w.reduce((p, e) => p + e[1], 0) || 1; w.forEach(([id, v], j) => { si[i * 4 + j] = INDEX[id]; sw[i * 4 + j] = v / sum; });
  }
  // cut apart where a seam runs, so that the weave does
  const from = [], uv = [], out = [], seen = new Map(), ROUND = [0.15, 0.052, 0.08, 0.052, 0.08];
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (gone[a] || gone[b] || gone[c]) continue; const q = region[a] === region[b] || region[a] === region[c] ? region[a] : region[b], base = region[a] === q ? U[a] : U[b]; if ((region[a] !== q || region[b] !== q || region[c] !== q)) { /* across the armhole */ }
    for (const v of [a, b, c]) { let u = U[v], w = W[v]; if (region[v] !== q) { const near = region[a] === q ? a : region[b] === q ? b : c; u = U[near] + (pos[v * 3] - pos[near * 3]) / ROUND[q]; w = W[near] + pos[v * 3 + 1] - pos[near * 3 + 1]; } let turn = 0; while (u - base > PI) { u -= 2 * PI; turn--; } while (u - base < -PI) { u += 2 * PI; turn++; } const key = v * 64 + q * 8 + turn + 3; let j = seen.get(key); if (j === undefined) { seen.set(key, (j = from.length)); from.push(v); uv.push(u * ROUND[q], w); } out.push(j); } }
  const m = from.length, g = new THREE.BufferGeometry(), P = new Float32Array(m * 3), N = new Float32Array(m * 3), C = new Float32Array(m * 3), H = new Float32Array(m * 2), I = new Uint16Array(m * 4), X = new Float32Array(m * 4);
  from.forEach((v, i) => { for (let k = 0; k < 3; k++) { P[i * 3 + k] = pos[v * 3 + k]; N[i * 3 + k] = nor[v * 3 + k]; C[i * 3 + k] = tone[v]; } for (let k = 0; k < 2; k++) H[i * 2 + k] = hem[v * 2 + k]; for (let k = 0; k < 4; k++) { I[i * 4 + k] = si[v * 4 + k]; X[i * 4 + k] = sw[v * 4 + k]; } });
  for (const [k, a, w] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', new Float32Array(uv), 2], ['hem', H, 2], ['skinIndex', I, 4], ['skinWeight', X, 4]]) g.setAttribute(k, new THREE.BufferAttribute(a, w)); g.setIndex(out); return g;
}

// the measurements most pieces need
export function tape(S) {
  const { info, y: Y } = S, back = reach(S, Y.waist, PI), front = reach(S, Y.waist, 0), zc = (front - back) / 2, bustY = Y.ribs + 0.42 * (Y.neck - Y.ribs); let bx = 0, bz = 0; for (const x of [0.3, 0.45, 0.6]) { const X = S.W * x; let z = 0.3; for (let k = 0; k < 30; k++) { S.away(X, bustY, z); z -= S.info.trunk * 0.9; if (abs(S.info.trunk) < 0.0005) break; } if (z > bz) { bz = z; bx = X; } } let mz = 0.3; for (let k = 0; k < 30; k++) { S.away(0, bustY, mz); mz -= S.info.trunk * 0.9; if (abs(S.info.trunk) < 0.0005) break; }
  // cloth goes straight across the chest, not into the hollow
  const deep = bz - mz, span = deep > 0.006 ? (x, y, z) => { const X = x / (S.W * 0.86), Yy = (y - bustY) / ((Y.neck - Y.ribs) * 0.34), Z = z / (bz * 0.985), k = hypot(X, Yy, Z); return (k - 1) * min(bz, S.W * 0.8) * 0.8; } : null;
  const trunk = (x, y, z) => (span && z > 0 ? melt(info.trunk, span(x, y, z), 0.03) : info.trunk);
  return { S, Y, info, zc, bustY, bz, bx, trunk, body: (x, y, z) => melt(trunk(x, y, z), info.leg, 0.05), all: (x, y, z) => melt(melt(trunk(x, y, z), info.leg, 0.05), info.arm, mix(0.05, 0.012, clamp(info.armAt * 2.2))) };
}
const inArm = (i) => i.arm < i.trunk + 0.02 && i.armAt > 0.22, EL = 0.26;

// Necklines: how far inside the edge a place is
export function neckline(T, { style = 'scoop', deep = 0.1, wide = 0.085, back = 0.03, up = 0.014 }) {
  const top = T.Y.neck, lip = (x, y) => top + up + max(0, abs(x) - T.S.neck * 1.3) * 1.4 - y;
  const round1 = (X, y, d) => (hypot(X / wide, (top - y) / d) - 1) * min(wide, d);
  const front = (X, y) => (style === 'square' ? cut(X - wide * (1 - 0.12 * clamp((top - y) / deep)), top - deep - y, 0.014) : style === 'v' ? (X - wide * clamp(1 - (top - y) / deep, 0, 1.4)) * 0.86 + (y < top - deep ? (top - deep - y) * 0.6 : 0) : round1(X, y, deep));
  return (x, y, z) => { const X = abs(x), f = soft(-0.03, 0.002, z), c = f >= 1 ? front(X, y) : f <= 0 ? round1(X, y, back) : mix(round1(X, y, back), front(X, y), f); return min(c, wide > T.S.neck * 1.6 ? top + 0.012 - y : lip(x, y)); }; // (the front goes over into the back on the shoulder)
}
// how far along a neckline: from its lowest spot, up over the shoulder and round the back
export const alongNeck = (T, deep, wide) => (x, y, z) => { const side = x < 0 ? -1 : 1; return side * (z > -0.012 ? hypot(x, (y - (T.Y.neck - deep)) * 0.9) : hypot(wide, deep * 0.9) + max(0, wide - abs(x))); };

// A bodice, shirt or tunic body with its sleeves
//   neck: see above · sleeve: { to (1 the elbow, 2 the wrist), ease(t), folds, cuff, trim } or null · hem(turn): the height it ends at · off: how far from the skin · trims: 'neck', 'cuff', 'hem' · puckers at the waist
export function top(S, o) {
  const T = tape(S), { Y, info } = T, neck = { style: 'scoop', deep: 0.1, wide: 0.085, back: 0.03, ...o.neck }, cn = neckline(T, neck), an = alongNeck(T, neck.deep, neck.wide), off = o.off ?? 0.009, sl = o.sleeve, trims = o.trims || ['neck', 'cuff', 'hem'], hemAt = o.hem || (() => Y.hips), band = o.band ?? 0.03, slack = o.slack || 0, gather = o.gather || 0;
  // where the cloth is drawn: from the armpit across the chest, and round the waist
  const drag = (x, y, z) => { const X = abs(x), d = (X - S.W * 0.9) * 0.6 + (y - T.bustY) * 0.8, a = soft(S.W * 0.2, S.W * 0.85, X) * bell((y - T.bustY + 0.01) / 0.07); return 0.0021 * a * sin(d * 150 + sin(X * 40) * 0.8 + (x > 0 ? 0 : 1)) + 0.0017 * bell((y - Y.waist - 0.05) / 0.05) * sin(y * 170 + 5 * wob(atan2(x, z), 1.3)); };
  const at = (x, y, z) => {
    const arm = sl && inArm(info), t = info.armAt, w = info.armTurn, turn = atan2(x, z - T.zc), hemY = hemAt(turn), cN = cn(x, y, z), cH = y - hemY, S0 = S.sides[info.s].S0;
    let core, c, thick = off, h = 9, along = 0, light = 1;
    // how much of the sleeve and how much of the body it is here: one goes over into the other
    const k = sl ? soft(sl.cap ? 0.03 : 0.016, sl.cap ? -0.026 : -0.012, info.arm - info.trunk) * soft(sl.cap ? -0.02 : 0.03, sl.cap || 0.42, t) : 0; let fa = 0, more = 0;
    if (sl && k > 0) { fa = sl.folds ? sl.folds(t, w) : 0; more = (sl.ease ? sl.ease(t) : 0.006) + fa; }
    const low = soft(Y.ribs, Y.waist, y), pinch = o.cinch ? 1 - bell((y - o.cinch) / 0.045) : 1, ft = (o.pucker ?? 0.0016) * low * sin(turn * 13 + wob(turn, 1) * 2) + slack * 0.14 * low * crease(turn * 7 + wob(turn, 2)) + gather * soft(0.075, 0.004, cN) * 0.0048 * crease(x * 105 + z * 40 + 0.7 * sin(y * 40 + x * 30)) + (o.lines ?? 1) * drag(x, y, z) + (sl ? 0.0022 * bell((y - Y.ribs - 0.09) / 0.08) * soft(S.W * 0.5, S.W, abs(x)) * sin(abs(x) * 70 - y * 85) : 0);
    thick += (ft + slack * pinch * soft(Y.neck - 0.1, Y.waist, y)) * (1 - k) + more * k; light = 1 + clamp((ft * (1 - k) + fa * k) * 58, -0.42, 0.1);
    if (arm) {
      const c1 = (sl.to - t) * EL; core = T.all(x, y, z); c = min(c1, cN);
      if (trims.includes('cuff')) { h = c1; along = w * 0.06; } if (cN < h && trims.includes('neck')) { h = cN; along = an(x, y, z); }
    } else {
      core = sl ? T.all(x, y, z) : T.body(x, y, z); const hole = sl ? 9 : (S0.x * 0.9 - abs(x)) * 0.9 + 0.035 * soft(Y.neck - 0.07, Y.ribs, y); c = min(cN, cH, hole);
      if (trims.includes('hem')) { h = cH; along = turn * 0.15; } if (cN < h && trims.includes('neck')) { h = cN; along = an(x, y, z); } if (hole < h && trims.includes('hole')) { h = hole; along = y; }
    }
    // the seam of the sleeve
    if (sl && t < 0.5) { const g = bell((info.trunk - info.arm - 0.012) / 0.0035) * soft(0.3, 0.05, abs(t - 0.1)); thick -= 0.0014 * g; light -= 0.22 * g; }
    if (h < band) thick += 0.0012 * soft(band, band - 0.002, h); return [core, thick, c, h, along, light * (0.86 + 0.14 * soft(0, 0.05, info.arm - 0.01 > thick || arm ? 1 : info.arm))];
  };
  const long = S.box[1][0], low = min(...[0, 0.5, 1, 1.5, 2, 2.5, PI].map(hemAt)); return { at, tape: T, geo: (more = {}) => shell(S, { at, steep: sl?.cap ? 4 : undefined, lo: [sl ? -long : -0.32, low - 0.02, -0.34], hi: [sl ? long : 0.32, Y.neck + 0.06, 0.36], ...more, ...(sl && sl.to > 1.2 ? { lo: [-long, min(low - 0.02, Y.hips - 0.32), -0.34] } : {}) }) };
}

const gathered = (v) => 1 - 2 * (sin(v) ** 2 + 0.05) ** 0.36; // (as `crease`, but round enough on its ridges for the net to follow)
// A sleeve that puffs: far more cloth than arm, drawn in tight at both ends. It swells out quickly, is widest low down and
// sags over its band; the gathers are deep where it is sewn in and die away in the fullest part, where it only billows.
//   to: where its band ends (1 the elbow) · full: how far it stands out · band: how wide that is
export function puff({ to = 1.3, full = 0.075, band = 0.09, from = 0.02, gathers = 15 } = {}) {
  const end = to - band, at = (t) => clamp((t - from) / (end - from)), uneven = (w, k) => sin(w * 2 + k) * 0.5 + sin(w * 3 - k * 1.7) * 0.5;
  const swell = (t) => { const u = at(t), sag = u ** 1.25; return sin(PI * clamp(sag)) ** 0.62; };
  return { to, cap: 0.14, band,
    ease: (t) => 0.005 + full * swell(t),
    folds: (t, w) => { const u = at(t), up = Math.exp(-u / 0.34), low = Math.exp(-(1 - u) / 0.3), s = swell(t); if (t > end) return 0.0011 * sin(w * 26) * soft(end + 0.03, end, t);
      const g = w * gathers * 0.5 + 0.9 * uneven(w, 1) + 0.5 * sin(u * 5 + w * 2), g2 = w * gathers * 0.5 + 0.9 * uneven(w, 3.3) - 0.6 * sin(u * 4 + w * 3);
      return s * (0.019 * up * gathered(g) + 0.022 * low * gathered(g2) + full * 0.17 * uneven(w, 0.6 + u * 2.4) * soft(0, 0.3, u) + full * 0.09 * sin(w * 5 + u * 6.5 + 2 * uneven(w, 2)) * soft(0.1, 0.5, u) - full * 0.14 * soft(0.3, 0.8, u) * bell((w + 1.7) / 0.9) * 0.5); } };
}
// A stiff bodice worn over it, laced in front
export function corset(S, o = {}) {
  const T = tape(S), { Y, info } = T, high = o.high ?? T.bustY - 0.012, tip = o.tip ?? 0.075, off = o.off ?? 0.019, gap = o.gap ?? 0.012, edge = o.band ?? 0.011;
  const at = (x, y, z) => { const X = abs(x), turn = atan2(x, z - T.zc), front = soft(1.2, 0.1, abs(turn)), up = high + 0.03 * bell((abs(turn) - 0.62) / 0.34) - 0.012 * bell(turn / 0.2) + 0.05 * soft(1.9, 2.9, abs(turn)), low = Y.waist - 0.03 - tip * front ** 2.2 - 0.02 * soft(2, 3, abs(turn)); let c = min((up - y) * 0.95, (y - low) * 0.8); const open = z > 0 ? (X - gap * (0.7 + 0.5 * soft(low, up, y))) : 9; c = min(c, open);
    // the bones sewn into it, side by side
    const bone = z > 0 || true ? 0.0011 * soft(0.25, 0.75, 0.5 + 0.5 * cos(turn * 26)) * soft(edge, edge + 0.006, c) : 0, h = c; return [T.body(x, y, z), off + bone + (h < edge ? 0.0016 : 0), c, h, open < min(up - y, y - low) ? y : turn * 0.14, 0.86 + bone * 130]; };
  return { at, tape: T, high, low: Y.waist - 0.03 - tip, gap, off, geo: () => shell(S, { at, lo: [-0.26, Y.waist - 0.16, -0.3], hi: [0.26, Y.neck - 0.02, 0.33], s: 0.0045 }), over: (x, y, z) => { S.away(x, y, z); const [core, t, c] = at(x, y, z); return core < t - 0.001 && c > 0.012; } };
}
export function belt(S, { y, high = 0.042, off = 0.02 }) { const T = tape(S), at = (x, yy, z) => { const turn = atan2(x, z - T.zc), c = high / 2 - abs(yy - y + 0.006 * cos(turn)); const st = bell((c - 0.0045) / 0.0009) * (0.6 + 0.4 * Math.sign(sin(turn * 160))); return [T.body(x, yy, z), off + 0.0008 * soft(0, 0.004, c) - 0.0006 * st, c, 9, 0, 1 - 0.3 * st - 0.25 * bell(c / 0.002)]; }; return { at, tape: T, geo: () => shell(S, { at, lo: [-0.3, y - high, -0.32], hi: [0.3, y + high, 0.35], s: 0.0036 }) }; }

//   tuck: they go into boots there
export function trousers(S, { to = 1.95, off = 0.0085, ease = 0.012, tuck = false } = {}) {
  const T = tape(S), { Y, info } = T, at = (x, y, z) => { const t = info.legAt, w = info.legTurn, slim = tuck ? soft(to - 0.015, to - 0.16, t) : 1, c = min(Y.waist - 0.02 - y, y < Y.crotch + 0.08 ? (to - t) * 0.41 : 1), f = 0.0048 * bell((t - 1.02) / 0.15) * crease(t * 17 + sin(w * 2) * 1.2) + 0.006 * bell((t - 1.42) / 0.15) * crease(t * 15 + sin(w * 2 + 2) * 1.1) + 0.0035 * bell((y - Y.crotch) / 0.06) * bell(w / 1.1) * sin(y * 95 + abs(x) * 70) + 0.0016 * sin(w * 3 + t * 5); return [melt(info.trunk, info.leg, 0.045), off + ease * soft(0.15, 0.7, t) * soft(2.02, 1.35, t) * slim + f * slim, c, 9, 0, 1 + clamp(f * 60, -0.4, 0.1)]; };
  return { at, tape: T, geo: (more = {}) => shell(S, { at, lo: [-0.42, 0, -0.32], hi: [0.42, Y.waist, 0.36], s: 0.006, ...more }) };
}

// ── what hangs ──
// o: { top: height it hangs from, long, wide: how much further out it is at the bottom, folds, deep, kind: 'gather' or 'pleat', open: how far apart it stands in front at the hem (radians), band, off }
export function skirt(rig, S, o, mat) {
  const T = tape(S), y0 = o.top, off = o.off ?? 0.018, R = 18, C = o.open ? 57 : 56, FR = 76, FC = o.kind === 'pleat' ? 560 : 440, gapTop = o.open ? 0.1 : 0, K = 48, rows = [], n = 2 * round((o.folds || 24) / 2), /* (even, or the two sides of its seam would not meet) */ deep = o.deep ?? 0.022, point = o.point || 0;
  // it goes over the hips, and never in again below them
  const wide = (v, t) => { const ring = rows[min(R - 1, round(v * (R - 1)))], a = ((t / (2 * PI)) % 1 + 1) % 1 * K, i = floor(a) % K, f = a - floor(a); return ring[i] * (1 - f) + ring[(i + 1) % K] * f; };
  for (let r = 0; r < R; r++) { const v = r / (R - 1), y = y0 - v * o.long; rows.push(Array.from({ length: K }, (_, k) => { const t = (k / K) * 2 * PI, body = y > S.y.crotch - 0.02 ? reach(S, y, t, T.zc) + off : 0, last = r ? rows[r - 1][k] - 0 : 0; return max(body, last) + (r ? (o.wide / (R - 1)) * (0.75 + 0.95 * soft(0, 0.4, v)) : 0); })); }
  const side = (c, v) => { if (!o.open) return c * 2 * PI + PI; /* (its seam is at the back) */ const g = gapTop + (o.open - gapTop) * v ** 0.8; return g + c * (2 * PI - 2 * g); };
  const coarse = drape(rig, { rows: R, cols: C, round: !o.open, from: 'pelvis', legs: true, pad: o.pad ?? 0.022, color: '#fff', at: (v, c) => { const t = side(c, v), r = wide(v, t), near = abs(atan2(sin(t), cos(t))), drop = point * soft(1.2, 0.1, near) ** 2.2 * (1 - v); return [sin(t) * r, y0 - drop - v * o.long, T.zc + cos(t) * r]; } }); coarse.visible = false; coarse.material.dispose();
  const N = (FR + 1) * (FC + 1), g = new THREE.BufferGeometry(), P = new Float32Array(N * 3), uv = new Float32Array(N * 2), hem = new Float32Array(N * 2), col = new Float32Array(N * 3), fold = new Float32Array(N), idx = [], id = (r, c) => r * (FC + 1) + c, girth = Array.from({ length: FR + 1 }, (_, r) => { const l = rows[min(R - 1, round((r / FR) * (R - 1)))]; return (l.reduce((q, e) => q + e, 0) / l.length) * 2 * PI; });
  for (let r = 0; r <= FR; r++) for (let c = 0; c <= FC; c++) { const i = id(r, c), v = r / FR, u = c / FC, a = u * 2 * PI, w = wob(a, 0.7), hang = 1 + 0.5 * soft(0.3, 1, v), len = girth[r];
    let k; if (o.kind === 'pleat') { const q = (u * n) % 1, s = q < 0.8 ? q / 0.8 : 1 - (q - 0.8) / 0.2; k = (s - 0.5) * 1.1 * soft(0, 0.1, v) * (0.45 + 0.55 * soft(0.05, 0.55, v)); } // knife pleats: one way, and back under
    else { const p = u * n * PI + w * 1.5 + v * 0.5 * sin(a * 2 + 1); k = (0.62 * (1 - 2 * abs(sin(p)) ** 1.35) + 0.42 * sin(u * n * 0.5 * 2 * PI + 2 * wob(a, 2.1)) * soft(0.1, 0.9, v)) * -1 * soft(0, 0.12, v) * (0.3 + 0.7 * soft(0.05, 0.75, v)) * (0.8 + 0.35 * w); }
    fold[i] = k * deep * hang; const e = (1 - v) * o.long, sideEdge = o.open ? min(u, 1 - u) * len * 0.94 : 9; hem[i * 2] = min(e, sideEdge); hem[i * 2 + 1] = sideEdge < e ? (u < 0.5 ? -1 : 1) * v * o.long : u * len; const low = min(1, 0.6 + 0.4 * soft(0, 0.06, v)); const tone = low * (1 + clamp(k * 0.42, -0.42, 0.1)); col.fill(tone, i * 3, i * 3 + 3); uv[i * 2] = u * (rows[floor(R / 2)][0] * 2 * PI) * 1.25; uv[i * 2 + 1] = -v * o.long; }
  for (let r = 0; r < FR; r++) for (let c = 0; c < FC; c++) { const a = id(r, c), b = a + 1, d = id(r + 1, c), e = d + 1; idx.push(a, d, b, b, d, e); }
  for (const [k, a, w] of [['position', P, 3], ['uv', uv, 2], ['hem', hem, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.BufferAttribute(a, w)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.proc = true; rig.group.add(m);
  // the fine cloth lies on the coarse one that falls (its folds are its own)
  const cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), Q = coarse.geometry.attributes.position.array, line = new Float32Array(R * (FC + 1) * 3);
  rig.follow.push(() => {
    for (let r = 0; r < R; r++) for (let c = 0; c <= FC; c++) { const x = (c / FC) * (o.open ? C - 1 : C), i = min(floor(x), o.open ? C - 2 : C), t = x - i, w = (j) => (r * C + (o.open ? clamp(j, 0, C - 1) : (j + C) % C)) * 3, a = w(i - 1), b = w(i), e = w(i + 1), d = w(i + 2), q = (r * (FC + 1) + c) * 3; for (let k = 0; k < 3; k++) line[q + k] = cat(Q[a + k], Q[b + k], Q[e + k], Q[d + k], t); }
    for (let r = 0; r <= FR; r++) { const y = (r / FR) * (R - 1), i = min(floor(y), R - 2), t = y - i, L = (j) => clamp(j, 0, R - 1) * (FC + 1); for (let c = 0; c <= FC; c++) { const a = (L(i - 1) + c) * 3, b = (L(i) + c) * 3, e = (L(i + 1) + c) * 3, d = (L(i + 2) + c) * 3, q = id(r, c) * 3; for (let k = 0; k < 3; k++) P[q + k] = cat(line[a + k], line[b + k], line[e + k], line[d + k], t); } }
    const was = P.slice(), A = V(), B = V(); for (let r = 0; r <= FR; r++) for (let c = 0; c <= FC; c++) { const i = id(r, c) * 3, f = fold[id(r, c)], l = id(r, c ? c - 1 : o.open ? 0 : FC - 1) * 3, h = id(r, c < FC ? c + 1 : o.open ? FC : 1) * 3, p = id(max(0, r - 1), c) * 3, d = id(min(FR, r + 1), c) * 3; A.set(was[h] - was[l], was[h + 1] - was[l + 1], was[h + 2] - was[l + 2]); B.set(was[p] - was[d], was[p + 1] - was[d + 1], was[p + 2] - was[d + 2]); A.cross(B).normalize(); P[i] += A.x * f; P[i + 1] += A.y * f; P[i + 2] += A.z * f; }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals(); if (!o.open) { const nn = g.attributes.normal; for (let r = 0; r <= FR; r++) { const a = id(r, 0), b = id(r, FC); A.fromBufferAttribute(nn, a).add(B.fromBufferAttribute(nn, b)).normalize(); nn.setXYZ(a, A.x, A.y, A.z); nn.setXYZ(b, A.x, A.y, A.z); } } g.computeBoundingSphere();
  });
  return m;
}

// ── small things sewn on ──
// where the front of a piece is, at a place seen from the front
const frontOf = (S, at, x, y) => { let z = 0.42; for (let k = 0; k < 50; k++) { S.away(x, y, z); const [core, t] = at(x, y, z), d = core - t; if (abs(d) < 0.0004) break; z -= d * 0.7; if (z < -0.1) break; } return z; };
const weighed = (S, g) => { const p = g.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); S.away(x, y, z); S.info.arm = 9; const w = S.weigh(x, y, z), sum = w.reduce((q, e) => q + e[1], 0) || 1; w.forEach(([id, v], k) => { si[i * 4 + k] = INDEX[id]; sw[i * 4 + k] = v / sum; }); } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); return g; };
// a cord that goes crosswise up the front, and a bow. half(y): how far from the middle its eyelets are
export function lacing(S, at, { from, to, half, times = 7, thick = 0.0021, bow = true }) {
  const list = [], pt = (x, y, up = 0.003) => V(x, y, frontOf(S, at, x, y) + up), tube = (pts, r = thick) => list.push([weighed(S, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 7, r, 7)), 'cord']);
  for (let i = 0; i <= times; i++) { const y = from + ((to - from) * i) / times; for (const k of [-1, 1]) { const x = k * half(y), p = pt(x, y, 0.0012), g = new THREE.TorusGeometry(0.0042, 0.0014, 8, 18).translate(p.x, p.y, p.z); list.push([weighed(S, g), 'eyelet']); if (i < times) { const y2 = from + ((to - from) * (i + 1)) / times, x2 = -k * half(y2); tube([0, 0.25, 0.5, 0.75, 1].map((t) => pt(x + (x2 - x) * t, y + (y2 - y) * t, 0.0015 + 0.003 * sin(t * PI) + (k > 0 ? 0.0022 * bell((t - 0.5) / 0.2) : 0)))); } } }
  if (bow) { const y = to + (to > from ? 0.004 : -0.004), dir = to > from ? 1 : 1; for (const k of [-1, 1]) { tube([[0, 0], [0.018, 0.012], [0.036, 0.006], [0.034, -0.008], [0.016, -0.006], [0, 0]].map(([a, b], i) => pt(k * a, y + dir * b, 0.006 + (i === 2 || i === 3 ? 0.004 : 0))), thick * 1.1); tube([[0, 0], [0.01, -0.02], [0.013, -0.05], [0.02, -0.085]].map(([a, b]) => pt(k * a, y + b, 0.005)), thick); } const p = pt(0, y, 0.007); list.push([weighed(S, new THREE.SphereGeometry(0.0052, 12, 10).translate(p.x, p.y, p.z)), 'cord']); }
  return list;
}
export function buckle(S, at, y, { w = 0.05, h = 0.052, r = 0.0032 } = {}) { const z = frontOf(S, at, 0, y) + 0.002, s = new THREE.Shape(), q = 0.012; s.moveTo(-w / 2 + q, -h / 2); s.lineTo(w / 2 - q, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + q); s.lineTo(w / 2, h / 2 - q); s.quadraticCurveTo(w / 2, h / 2, w / 2 - q, h / 2); s.lineTo(-w / 2 + q, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - q); s.lineTo(-w / 2, -h / 2 + q); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + q, -h / 2); const pts = s.getPoints(10).slice(0, -1).map((p) => V(p.x, p.y + y, z)); return [[weighed(S, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 90, r, 8, true)), 'metal'], [weighed(S, new THREE.CapsuleGeometry(r * 0.8, w * 0.9, 4, 8).rotateZ(PI / 2).translate(w * 0.02, y, z + 0.003)), 'metal']]; }

// Puts pieces on a figure. pieces: [{ geo, mat }] · small: [[geo, 'cord' | 'eyelet' | 'metal']]
export function putOn(rig, S, pieces, small = [], { cord = '#d9b45a', metal = '#c9a24a' } = {}) {
  const skeleton = new THREE.Skeleton(BONES.map((b) => rig.joints[b.id]), BONES.map((b) => S.J[b.id].matrixWorld.clone().invert())), one = new THREE.Matrix4(), all = [], mats = { cord: new THREE.MeshStandardMaterial({ color: cord, roughness: 0.55 }), eyelet: new THREE.MeshStandardMaterial({ color: metal, roughness: 0.32, metalness: 0.85 }), metal: new THREE.MeshStandardMaterial({ color: metal, roughness: 0.3, metalness: 0.9 }) };
  for (const { geo, mat } of [...pieces, ...small.map(([geo, k]) => ({ geo, mat: mats[k] }))]) { const m = new THREE.SkinnedMesh(geo, mat); m.bind(skeleton, one); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.userData.proc = true; rig.group.add(m); all.push(m); }
  hold(skeleton, all); rig.group.updateMatrixWorld(true); return all;
}
export { clothMaterial, crease, wob };
