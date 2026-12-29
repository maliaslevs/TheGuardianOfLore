import * as THREE from 'three';
import { steady } from '../steady';
import { solidOf } from '@/lib/creature/solid';
import { ankleOf, armShare, armsOf, chinOf, legsOf, piecesIn } from './bodyParts';

// Bones for a model that came without any, so that it walks, sits and turns like everybody else instead of sliding about.
// Where its joints are is guessed from its shape: where the legs part, where the neck is thin, how far the arms reach.
// Whatever was put right by hand (see JointFitter) counts before that. The file itself is never changed.
//
// Everything is counted in heights of the model: [to its left, up, to the front], from between its feet.
//   setting, kept on the model (CharacterAsset.joints, JSON): { off: it isn't to bend, turn: which way it looks, in quarter turns, arms: they swing too, at: { joint: [side, up, front] } }
const { PI, abs, max, min, hypot, round, sqrt } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => max(a, min(b, v)), soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const DOTS = ['head', 'neck', 'pelvis', ...['upperArm', 'lowerArm', 'hand', 'upperLeg', 'lowerLeg', 'foot'].flatMap((b) => [`${b}_L`, `${b}_R`])];
export const settingOf = (asset) => { try { const s = typeof asset?.joints === 'string' ? JSON.parse(asset.joints || '{}') : asset?.joints; return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
const QUARTER = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // cos, sin of the turn from the model's own front (+z) to where it really looks

// points all over its surface, as many on a large face as its size asks for: [x, y, z] in heights
function sample(holder, tall, most = 26000) {
  const meshes = []; let sum = 0; const a = V(), b = V(), c = V(), n = V(); holder.updateMatrixWorld(true);
  holder.traverse((m) => { if (m.isMesh && m.visible && m.geometry.attributes.position) meshes.push(m); }); const total = meshes.reduce((q, m) => q + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0), jump = max(1, Math.floor(total / 60000)), tris = [];
  for (const m of meshes) { const p = m.geometry.attributes.position, ix = m.geometry.index, count = (ix ? ix.count : p.count) / 3; for (let i = 0; i < count; i += jump) { const at = (o, k) => o.fromBufferAttribute(p, ix ? ix.getX(i * 3 + k) : i * 3 + k).applyMatrix4(m.matrixWorld); at(a, 0); at(b, 1); at(c, 2); const size = n.copy(b).sub(a).cross(c.clone().sub(a)).length(); if (!(size > 0)) continue; sum += size; tris.push([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, size]); } }
  const out = []; let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, each = sum / most; let owed = 0;
  for (const t of tris) { owed += t[9] / each; while (owed >= 1) { owed -= 1; let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } out.push([0, 1, 2].map((k) => (t[k] + (t[k + 3] - t[k]) * u + (t[k + 6] - t[k]) * v) / tall)); } } return out;
}
// all its triangles in heights, to fill it with cubes
function trianglesOf(holder, tall) {
  const meshes = []; let n = 0; holder.traverse((m) => { if (m.isMesh && m.visible && m.geometry.attributes.position) { meshes.push(m); n += Math.floor((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3) * 9; } }); const T = new Float32Array(n), v = V(); let o = 0;
  for (const m of meshes) { const p = m.geometry.attributes.position, ix = m.geometry.index, count = Math.floor((ix ? ix.count : p.count) / 3) * 3; for (let i = 0; i < count; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m.matrixWorld); T[o++] = v.x / tall; T[o++] = v.y / tall; T[o++] = v.z / tall; } } return T;
}
const FINE = 125; // cubes for the height of a person
const mean = (l, k) => (l.length ? l.reduce((n, p) => n + p[k], 0) / l.length : 0), part = (l, q) => { const s = [...l].sort((x, y) => x - y); return s.length ? s[clamp(round((s.length - 1) * q), 0, s.length - 1)] : 0; };

// → { turn, arms, split: its legs are apart, at } or null when it isn't shaped like a person
// T: its triangles in heights (optional: without them it is only a rough guess)
export function guessJoints(raw, known = {}, T = null) {
  if (raw.length < 400) return null; const xs = raw.map((p) => p[0]), zs = raw.map((p) => p[2]), wx = part(xs, 0.995) - part(xs, 0.005), wz = part(zs, 0.995) - part(zs, 0.005); if (max(wx, wz) > 1.25 || min(wx, wz) > 0.8) return null; // (longer than tall: no person)
  const mx = (part(xs, 0.03) + part(xs, 0.97)) / 2, mz = (part(zs, 0.03) + part(zs, 0.97)) / 2, spread = (l, k) => { const m = mean(l, k); return l.reduce((n, p) => n + (p[k] - m) ** 2, 0) / (l.length || 1); };
  let turn = known.turn;
  if (!(turn >= 0)) { // it is wider than deep at the shoulders, and its toes point forward
    const top = raw.filter((p) => p[1] > 0.58 && p[1] < 0.8), across = spread(top, 0) * 1.12 >= spread(top, 2) ? 0 : 2, k = across ? 0 : 2, sole = raw.filter((p) => p[1] < 0.045), shin = raw.filter((p) => p[1] > 0.07 && p[1] < 0.15), ahead = mean(sole, k) - mean(shin, k); turn = across ? (ahead > -0.004 ? 1 : 3) : ahead > -0.006 ? 0 : 2;
  }
  const [c, s] = QUARTER[turn], own = raw.map(([x, y, z]) => { const X = x - mx, Z = z - mz; return [X * c - Z * s, y, X * s + Z * c]; }); // (its left hand is on +)
  { const f = own.map((p) => p[2]); if (part(f, 0.99) - part(f, 0.01) > 0.72) return null; } // (as deep as it is tall: an animal, or a thing)
  let S = null; if (T) { let a = Infinity, b = -Infinity, e = Infinity, f = -Infinity; const t = new Float32Array(T.length); for (let i = 0; i < T.length; i += 3) { const X = T[i] - mx, Z = T[i + 2] - mz, x = X * c - Z * s, z = X * s + Z * c; t[i] = x; t[i + 1] = T[i + 1]; t[i + 2] = z; a = min(a, x); b = max(b, x); e = min(e, z); f = max(f, z); } S = solidOf(t, round(max(1, b - a, f - e) * FINE)); }
  const slab = (y, h = 0.012, l = own) => l.filter((p) => abs(p[1] - y) < h);
  // where the legs part: each is followed up from the floor until they are one, or until where a body begins
  const hips = own.filter((p) => p[1] > 0.5 && p[1] < 0.6), about = [part(hips.map((p) => p[0]), 0.5), part(hips.map((p) => p[2]), 0.5)], G = 0.017;
  const pieces = (y, h = 0.013) => { const l = slab(y, h), cells = new Map(); for (const p of l) { const k = `${round(p[0] / G)}|${round(p[2] / G)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); } const out = []; for (const k of [...cells.keys()]) { if (!cells.has(k)) continue; const got = [], to = [k]; const first = cells.get(k); cells.delete(k); got.push(...first); while (to.length) { const [a, b] = to.pop().split('|').map(Number); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const q = `${a + u}|${b + v}`; if (cells.has(q)) { got.push(...cells.get(q)); cells.delete(q); to.push(q); } } } const X = got.map((p) => p[0]), Z = got.map((p) => p[2]); out.push({ n: got.length / l.length, x: (min(...X) + max(...X)) / 2, z: (min(...Z) + max(...Z)) / 2, w: max(...X) - min(...X), d: max(...Z) - min(...Z), got }); } return out; };
  const legs = S && legsOf(S, about); let legsAt = null; for (let y = 0.08; !legs && y < 0.26 && !legsAt; y += 0.012) { const l = pieces(y).filter((q) => q.n > 0.05 && q.w < 0.16 && q.w > 0.018 && q.d > 0.018 && q.d < 0.2 && hypot(q.x - about[0], q.z - about[1]) < 0.2); let best = 0; for (const a of l) for (const b of l) { const apart = a.x - b.x, off = abs((a.x + b.x) / 2 - about[0]), like = min(a.n, b.n) / max(a.n, b.n); if (apart < 0.025 || apart > 0.3 || like < 0.35) continue; const good = (a.n + b.n) * like - off * 3 - abs(a.z - b.z); if (good > best) { best = good; legsAt = { y, a, b }; } } }
  const paths = { L: [], R: [] }; let crotch = 0, mid = 0; if (legsAt) {
    const follow = (dir) => { let { a, b } = legsAt; for (let y = legsAt.y; y > 0.03 && y < 0.53; y += dir * 0.012) { const l = pieces(y).filter((q) => q.n > 0.02), near = (o) => l.filter((q) => abs(q.x - o.x) < o.w / 2 + 0.02 && abs(q.z - o.z) < o.d / 2 + 0.03).sort((q, w) => hypot(q.x - o.x, q.z - o.z) - hypot(w.x - o.x, w.z - o.z))[0], p = near(a), q = near(b); if (!p || !q || p === q || p.w > 0.2 || q.w > 0.2 || p.x - q.x < 0.015) { if (dir > 0) crotch = y; break; } a = p; b = q; paths.L.push([y, a.x, a.z]); paths.R.push([y, b.x, b.z]); if (dir > 0) crotch = y; } }; follow(1); follow(-1); for (const k of ['L', 'R']) paths[k].sort((p, q) => p[0] - q[0]);
  }
  if (legs) { paths.L = legs.L; paths.R = legs.R; crotch = legs.crotch; }
  const split = paths.L.length > 6, B = crotch > 0.4 ? clamp(crotch / 0.47, 0.8, 1) : 1, hip = crotch > 0.4 ? crotch + 0.03 : 0.5; mid = split ? (paths.L.at(-1)[1] + paths.R.at(-1)[1]) / 2 : about[0];
  // the trunk: what hangs together about the middle, at a height
  const trunk = (y) => { const l = slab(y).filter((p) => abs(p[0] - mid) < 0.3), out = {}; for (const w of [1, -1]) { const q = l.map((p) => (p[0] - mid) * w).filter((v) => v > 0).sort((a, b) => a - b); let far = 0; for (const v of q) { if (v - far > 0.022 && far > 0.02) break; far = v; } out[w] = far; } return out; }, wide = (y) => { const t = trunk(y); return t[1] + t[-1]; };
  let neck = 0.825 * B, thin = Infinity; for (let y = 0.7 * B; y < 0.88 * B; y += 0.01) { const w = wide(y); if (w > 0.02 && w < thin) { thin = w; neck = y; } } if (!(thin < 0.72 * wide(neck - 0.08) && thin < 0.8 * wide(min(0.97, neck + 0.07)))) neck = 0.82 * B;
  const chin = S && chinOf(S, mid); if (chin) neck = chin.y - 0.03; // (seen from the side it is surer than how wide the neck is among the hair)
  const front = (y, x = mid, r = 0.07) => { const l = slab(y, 0.02).filter((p) => abs(p[0] - x) < r); return l.length ? (part(l.map((p) => p[2]), 0.12) + part(l.map((p) => p[2]), 0.88)) / 2 : 0; };
  const sh = neck - 0.045 * B, chest = clamp(wide(neck - 0.13 * B) / 2, (chin ? 0.1 : 0.07) * B, 0.125 * B), at = {}, set = (id, x, y, z) => { at[id] = [x, y, z].map((v) => round(v * 1e4) / 1e4); };
  set('neck', mid, neck - 0.01, front(neck)); set('head', mid, neck + 0.035 * B, front(neck + 0.03)); if (chin) { set('neck', mid, neck - 0.012, chin.z - 0.032); set('head', mid, chin.y + 0.012, chin.z - 0.03); } set('pelvis', mid, hip + 0.02, front(hip + 0.03));
  // the legs, along the way they were followed; above that they go on to the hips
  const shoes = legs && [ankleOf(legs.L), ankleOf(legs.R)], ankle = shoes ? (shoes[0].y + shoes[1].y) / 2 : 0.055 * B, toe = {}, knee = ankle + (hip - ankle) * 0.5;
  for (const [q, w] of [['L', 1], ['R', -1]]) {
    const l = paths[q], along = (y) => { if (!split) return [mid + w * 0.052 * B, front(y, mid, 0.2)]; if (y <= l[0][0]) return l[0].slice(1); const top = l.at(-1); if (y >= top[0]) { const k = clamp((y - top[0]) / max(0.02, hip - top[0]), 0, 1), h = [mid + w * clamp(abs(top[1] - mid), 0.035, 0.07), at.pelvis[2]]; return [1, 2].map((i) => top[i] + (h[i - 1] - top[i]) * k); } const i = l.findIndex((p) => p[0] >= y), a = l[i - 1], b = l[i], k = (y - a[0]) / (b[0] - a[0]); return [1, 2].map((n) => a[n] + (b[n] - a[n]) * k); }, h = along(hip), k = along(knee), f = along(ankle + (legs ? 0.05 : 0.02));
    set(`upperLeg_${q}`, h[0], hip, h[1]); set(`lowerLeg_${q}`, k[0], knee, k[1] + 0.004); set(`foot_${q}`, f[0], ankle, f[1]); const ahead = shoes?.[w > 0 ? 0 : 1].toe; if (Number.isFinite(ahead)) toe[q] = clamp(ahead - 0.035 - f[1], 0.05, 0.14);
  }
  // the arms: held out to both sides alike (and really arms: thin all the way, not a brim or hair), or else hanging down
  const armsAt = (sh, neck) => [['L', 1], ['R', -1]].map(([q, w]) => {
    const s0 = [mid + w * chest * 0.92, sh, front(sh, mid + w * chest * 0.8, 0.04)], l = own.filter((p) => (p[0] - mid) * w > chest * 0.95 && p[1] > hip - 0.13 && p[1] < neck + 0.16), side = part(l.map((p) => (p[0] - mid) * w), 0.997), ends = l.filter((p) => (p[0] - mid) * w > side - 0.025); set(`upperArm_${q}`, ...s0); if (ends.length < 4 || side - chest < 0.13 * B) return { q, w, s0, l };
    const tip = [mean(ends, 0), mean(ends, 1), mean(ends, 2)], long = hypot(tip[0] - s0[0], tip[1] - s0[1], tip[2] - s0[2]); let thin = long > 0.24 * B && long < 0.56; for (let k = 0.3; thin && k < 0.95; k += 0.1) { const p = [0, 1, 2].map((i) => s0[i] + (tip[i] - s0[i]) * k), at = (r) => l.filter((o) => abs(o[0] - p[0]) < 0.02 && hypot(o[1] - p[1], o[2] - p[2]) < r).length; if (at(0.06) < 5 || at(0.06) < at(0.14) * 0.7) thin = false; }
    return { q, w, s0, l, tip: thin ? tip : null };
  }), alike = ([l, r]) => !!l.tip && !!r.tip && abs(l.tip[1] - r.tip[1]) < 0.09 && abs(l.tip[0] + r.tip[0] - 2 * mid) < 0.09;
  let sides = armsAt(sh, neck), out = alike(sides); const deep = (p) => (chin ? [p[0], p[1], chin.z - 0.032] : p), seen = S && armsOf(S, { L: deep(sides[0].s0), R: deep(sides[1].s0) }, mid); // (how far back the shoulders are is told by the throat: behind them there may be hair)
  if (seen) out = seen.free > 0.45;
  if (!out && !seen) { // the neck may have been taken for something else: arms that stand out show themselves how high the shoulders are
    const up = [1, -1].map((w) => { const l = own.filter((p) => (p[0] - mid) * w > chest * 1.2 && p[1] > 0.55), side = part(l.map((p) => (p[0] - mid) * w), 0.997); if (!(side - chest > 0.2 * B)) return null; const y = (k) => { const x = chest + (side - chest) * k, q = l.filter((p) => abs((p[0] - mid) * w - x) < 0.02).map((p) => p[1]); return q.length > 4 && part(q, 0.9) - part(q, 0.1) < 0.14 ? part(q, 0.5) : null; }, a = y(0.35), b = y(0.75); return a === null || b === null ? null : a + (a - b) * 0.875; });
    if (up[0] && up[1] && abs(up[0] - up[1]) < 0.05) { const y = (up[0] + up[1]) / 2, high = y + 0.045 * B, again = y > hip + 0.12 && high < 0.92 ? armsAt(y, high) : null; if (again && alike(again)) { sides = again; out = true; set('neck', mid, high - 0.01, front(high)); set('head', mid, high + 0.035 * B, front(high + 0.03)); } else armsAt(sh, neck); }
  }
  for (const { q, w, s0, l, tip } of sides) {
    if (seen) { set(`upperArm_${q}`, ...seen[q][3]); set(`lowerArm_${q}`, ...seen[q][0]); set(`hand_${q}`, ...seen[q][1]); continue; }
    if (out) for (const [id, k] of [['lowerArm', 0.43], ['hand', 0.78]]) { const p = [0, 1, 2].map((i) => s0[i] + (tip[i] - s0[i]) * k), near = l.filter((o) => hypot(o[0] - p[0], o[1] - p[1], o[2] - p[2]) < 0.045); set(`${id}_${q}`, ...(near.length > 6 ? [0, 1, 2].map((i) => (mean(near, i) + p[i]) / 2) : p)); }
    else for (const [id, y] of [['lowerArm', sh - 0.175 * B], ['hand', sh - 0.335 * B]]) { const r = slab(y, 0.02).filter((p) => (p[0] - mid) * w > 0).map((p) => (p[0] - mid) * w), x = clamp(part(r, 0.97) - 0.025, chest * 0.8, chest + 0.1); set(`${id}_${q}`, mid + w * x, y, front(y, mid + w * x, 0.04)); }
  }
  return { turn, split, S, toe, chin: chin ? round(chin.y * 1e4) / 1e4 : null, tip: seen ? { L: seen.L[2], R: seen.R[2] } : null, arms: known.arms ?? out, at: { ...at, ...Object.fromEntries(Object.entries(known.at || {}).filter(([k, v]) => at[k] && Array.isArray(v) && v.length === 3 && v.every(Number.isFinite))) }, middle: [mx, mz], own };
}

// ---- tying the surface to them ----
const LIST = [['Hips', null, 'pelvis'], ['Spine', 0], ['Spine2', 1], ['Neck', 2, 'neck'], ['Head', 3, 'head'], ...[['Left', 'L'], ['Right', 'R']].flatMap(([n, q], i) => { const o = 5 + i * 7; return [[`${n}Arm`, 2, `upperArm_${q}`], [`${n}ForeArm`, o, `lowerArm_${q}`], [`${n}Hand`, o + 1, `hand_${q}`], [`${n}UpLeg`, 0, `upperLeg_${q}`], [`${n}Leg`, o + 3, `lowerLeg_${q}`], [`${n}Foot`, o + 4, `foot_${q}`], [`${n}ToeBase`, o + 5]]; })];
const lineTo = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], t = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y + (p[2] - a[2]) * z) / (x * x + y * y + z * z || 1), 0, 1); return hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t, p[2] - a[2] - z * t); };
function placesOf(J) { const { at } = J, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), out = LIST.map(([, , id]) => at[id]); out[1] = mix(at.pelvis, at.neck, 0.25); out[2] = mix(at.pelvis, at.neck, 0.6); for (const [i, q] of [[11, 'L'], [18, 'R']]) { const f = at[`foot_${q}`]; out[i] = [f[0], 0.012, f[2] + (J.toe?.[q] || 0.085)]; } return out; }
function weigher(J) {
  const { at } = J, P = placesOf(J), hip = (at.upperLeg_L[1] + at.upperLeg_R[1]) / 2, mid = (at.upperLeg_L[0] + at.upperLeg_R[0]) / 2, chest = abs(at.upperArm_L[0] - at.upperArm_R[0]) / 2, w = new Float64Array(LIST.length), tips = ['L', 'R'].map((q) => { const a = at[`lowerArm_${q}`], b = at[`hand_${q}`]; return b.map((v, i) => v + (v - a[i]) * 0.5); });
  const leg = (p, q) => min(lineTo(p, at[`upperLeg_${q}`], at[`lowerLeg_${q}`]), lineTo(p, at[`lowerLeg_${q}`], at[`foot_${q}`]), lineTo(p, at[`foot_${q}`], P[q === 'L' ? 11 : 18]));
  // arms that are free: what goes with them is found through the body, so what only hangs or stands beside them stays where it is
  const way = Object.fromEntries(['L', 'R'].map((q, i) => { const h = at[`hand_${q}`], t = J.tip?.[q], far = t && hypot(...t.map((v, k) => v - h[k])); return [q, [at[`upperArm_${q}`], at[`lowerArm_${q}`], h, far > 0.04 && far < 0.17 ? t : tips[i]]]; }));
  const share = J.arms && J.S ? armShare(J.S, way, [[at.pelvis, P[2], 0.06], [P[2], at.neck, 0.06], [at.neck, at.head, 0.045], [at.head, [at.head[0], at.head[1] + 0.1, at.head[2]], 0.09], ...['L', 'R'].flatMap((q, i) => { const x = mid + (i ? -1 : 1) * chest * 0.5, s = at[`upperArm_${q}`]; return [[[x, s[1] - 0.02, s[2]], [x, hip, at.pelvis[2]], 0.045], [at[`upperLeg_${q}`], at[`lowerLeg_${q}`], 0.06], [at[`lowerLeg_${q}`], at[`foot_${q}`], 0.045]]; })]) : null;
  const along = (p, l) => { let near = Infinity, far = 0, u = 0; for (let i = 0; i < 3; i++) { const a = l[i], b = l[i + 1], d = b.map((v, k) => v - a[k]), n = hypot(...d) || 1e-6, t = d.reduce((m, v, k) => m + v * (p[k] - a[k]), 0) / n, e = clamp(t, 0, n), off = hypot(...p.map((v, k) => v - a[k] - (d[k] * e) / n)); if (off < near) { near = off; u = far + (i === 2 ? t : e); } far += n; } return u; }, longs = Object.fromEntries(['L', 'R'].map((q) => { const [a, b, h] = way[q], up = hypot(...a.map((v, i) => b[i] - v)); return [q, [up, up + hypot(...b.map((v, i) => h[i] - v))]]; }));
  const skull = J.chin && abs(at.head[1] - J.chin - 0.012) < 0.004 ? J.chin + 0.006 : null; // (where the head was put by hand, that counts)
  // only: how much of a spot may go with the left and the right arm at all · side: which leg it goes with, if that is known
  const weigh = (p, only = null, onLeg = null) => {
    w.fill(0); let arm = 0;
    if (share) { const [l, r] = share(p); for (const [i, q, k0] of [[0, 'L', l], [1, 'R', r]]) { const k = only ? k0 * only[i] : k0; if (k < 0.004) continue; const o = 5 + i * 7, u = along(p, way[q]), [e, h] = longs[q], low = soft(e - 0.03, e + 0.03, u), hand = soft(h - 0.018, h + 0.014, u); w[o] += k * (1 - low); w[o + 1] += k * low * (1 - hand); w[o + 2] += k * low * hand; arm += k; } }
    const trunk = max(0, hypot((p[0] - mid) / chest, (p[2] - (at.pelvis[2] + at.neck[2]) / 2) / (chest * 0.8)) - 0.9) * chest, body = p[1] > hip ? trunk : min(trunk, max(0, min(lineTo(p, at.upperLeg_L, at.lowerLeg_L), lineTo(p, at.upperLeg_R, at.lowerLeg_R)) - 0.045));
    if (!share && (p[1] < at.neck[1] + 0.1 || J.arms)) for (const [i, q] of [[0, 'L'], [1, 'R']]) { // an arm: nearer to it than to the rest of the body
      const o = 5 + i * 7, a = at[`upperArm_${q}`], b = at[`lowerArm_${q}`], h = at[`hand_${q}`], d = [lineTo(p, a, b), lineTo(p, b, h), lineTo(p, h, tips[i])], near = min(...d); if (near > 0.16) continue; const side = i ? mid - p[0] : p[0] - mid, wide = J.arms ? 0.02 : 0.05, k = soft(-wide, wide, body - max(0, near - 0.03)) * soft(chest * 0.55, chest * (J.arms ? 0.95 : 1.15), side) * (1 - soft(0.045, 0.16, near)); // (hair or a cloak close by goes along less and less)
      if (k <= arm) continue;
      if (arm) w.fill(0); arm = k; let sum = 0; const v = d.map((x) => { const n = 1 / (x + 0.008) ** 5; sum += n; return n; }); v.forEach((n, j) => { w[o + j] = (n / sum) * k; });
    }
    const rest = 1 - arm; if (rest < 0.004) return w; const low = 1 - soft(hip - 0.06, hip + 0.02, p[1]), up = (1 - low) * rest;
    if (up) { const cuts = [P[1][1], P[2][1], P[3][1], P[4][1]], r = [0.03, 0.035, 0.018, 0.015]; let left = up; for (let i = 3; i >= 0; i--) { const s = left * (i === 3 && skull ? soft(skull - 0.014, skull + 0.014, p[1] + clamp(p[2] - at.neck[2], -0.06, 0.08) * 0.5) : soft(cuts[i] - r[i], cuts[i] + r[i], p[1])); // (the chin goes with the head, the throat under it doesn't)
      w[i + 1] += s; left -= s; } w[0] += left; }
    if (low) { // (whichever leg is nearer; what hangs far from both, a skirt or a cloak, goes with the hips as much as with the legs)
      const dL = leg(p, 'L'), dR = leg(p, 'R'), l = onLeg !== null ? onLeg : J.split ? soft(-0.012, 0.012, dR - dL) : soft(mid - 0.075, mid + 0.075, p[0]), hang = J.split ? soft(0.06, 0.12, min(dL, dR)) * 0.6 : 0; w[0] += low * rest * hang;
      for (const [o, q, s] of [[8, 'L', l], [15, 'R', 1 - l]]) { const n = low * rest * s * (1 - hang); if (n < 0.002) continue; const k = at[`lowerLeg_${q}`][1], f = at[`foot_${q}`], below = 1 - soft(k - 0.04, k + 0.04, p[1]), foot = (1 - soft(f[1] - 0.016, f[1] + 0.02, p[1])) * (1 - (J.split ? soft(0.075, 0.12, lineTo(p, f, P[o + 3])) : soft(0.036, 0.062, lineTo(p, f, P[o + 3])))); w[o] += n * (1 - below); w[o + 1] += n * below * (1 - foot); w[o + 2] += n * below * foot; } }
    return w;
  };
  return Object.assign(weigh, { side: (p) => leg(p, 'R') - leg(p, 'L'), hip, reach: share && { L: (p) => [along(p, way.L), longs.L[1]], R: (p) => [along(p, way.R), longs.R[1]], palm: Object.fromEntries(['L', 'R'].map((q) => [q, way[q][2].map((v, i) => v + (way[q][3][i] - v) * 0.4)])) } });
}
// What a mesh is made of tells more: a boot is of one leg though it touches the other, a bow or a button never bends, and hair that lies on an arm
// is far from the hand if one goes along the surface, however near it is.
// pos: the corners in heights · → f(i, p): the weights of a corner
function weighMesh(J, weigh, pos, index) {
  const M = piecesIn(pos, index), at = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], n = pos.length / 3, only = weigh.reach ? new Float32Array(n * 2).fill(1) : null, legs = M.pieces.map((o) => { if (!J.split || o.hi[1] > weigh.hip - 0.02 || o.own.length < 3) return null; const l = o.own.filter((i) => weigh.side(at(i)) > 0).length / o.own.length; return l > 0.75 ? 1 : l < 0.25 ? 0 : null; });
  if (only) ['L', 'R'].forEach((q, k) => {
    const h = weigh.reach.palm[q]; let best = -1, near = 0.06; for (let i = 0; i < n; i++) { const d = hypot(pos[i * 3] - h[0], pos[i * 3 + 1] - h[1], pos[i * 3 + 2] - h[2]); if (d < near) { near = d; best = i; } } const D = best < 0 ? null : M.far(best);
    for (let i = 0; i < n; i++) { if (D && Number.isFinite(D[i])) { const [u, wrist] = weigh.reach[q](at(i)); only[i * 2 + k] = 1 - soft(0.13, 0.22, D[i] - max(0, wrist - u) * 1.12); } else if (M.pieces[M.of[i]].hi[1] > J.at.head[1] + 0.06) only[i * 2 + k] = 0; }
  });
  const whole = M.pieces.map((o) => (hypot(...o.hi.map((v, k) => v - o.lo[k])) < 0.085 ? { w: null, o } : null)), one = (i) => weigh(at(i), only && [only[i * 2], only[i * 2 + 1]], legs[M.of[i]]);
  return (i) => { const s = whole[M.of[i]]; if (!s) return one(M.same[i]); if (!s.w) { s.w = new Float64Array(LIST.length); for (const j of s.o.own) { const v = one(j); for (let k = 0; k < v.length; k++) s.w[k] += v[k] / s.o.own.length; } } return Float64Array.from(s.w); };
}
const kept = new Map(); // what was worked out, for the next time the same model is needed
// Gives the model its bones, in place. holder: it, sized and with its feet on y = 0 · → { arms, joints: as guessed or set } or null when it was left as it is
export function autoBones(holder, asset, sig = '') {
  const known = settingOf(asset); if (known.off) return null; holder.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(holder), tall = box.max.y - box.min.y; if (!(tall > 0)) return null;
  const key = `${asset.id}|${asset.pieces || ''}|${sig}|${JSON.stringify(known)}`; let got = kept.get(key);
  if (!got) { const J = guessJoints(sample(holder, tall), known, trianglesOf(holder, tall)); got = { J, skins: J ? [] : null }; if (J) delete J.own; kept.set(key, got); if (kept.size > 12) kept.delete(kept.keys().next().value); } const { J } = got; if (!J) return null;
  const [c, s] = QUARTER[J.turn], [mx, mz] = J.middle, out = ([x, y, z]) => V((x * c + z * s + mx) * tall, y * tall, (-x * s + z * c + mz) * tall), places = placesOf(J).map(out), root = new THREE.Group(); root.name = 'given bones'; holder.add(root); root.updateMatrixWorld(true);
  const bones = LIST.map(([name]) => { const b = new THREE.Bone(); b.name = name; return b; }); LIST.forEach(([, up], i) => { const at = root.worldToLocal(places[i].clone()); if (up === null) { root.add(bones[i]); bones[i].position.copy(at); } else { bones[up].add(bones[i]); bones[i].position.copy(at.sub(root.worldToLocal(places[up].clone()))); } }); root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones), meshes = []; holder.traverse((m) => { if (m.isMesh && !m.isSkinnedMesh && m.geometry.attributes.position) meshes.push(m); }); let weigh = null; const p = V();
  meshes.forEach((m, n) => {
    if (!got.skins[n]) {
      weigh ||= weigher(J); const pos = m.geometry.attributes.position, idx = new Uint8Array(pos.count * 4), wt = new Float32Array(pos.count * 4), g = new THREE.BufferGeometry(), at = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); const X = p.x / tall - mx, Z = p.z / tall - mz; at[i * 3] = X * c - Z * s; at[i * 3 + 1] = p.y / tall; at[i * 3 + 2] = X * s + Z * c; } const of = weighMesh(J, weigh, at, m.geometry.index?.array || null);
      for (let i = 0; i < pos.count; i++) { const w = of(i); let sum = 0; for (let k = 0; k < 4; k++) { let best = 0; for (let j = 1; j < w.length; j++) if (w[j] > w[best]) best = j; idx[i * 4 + k] = w[best] > 0 ? best : 0; wt[i * 4 + k] = max(0, w[best]); sum += max(0, w[best]); w[best] = -1; } for (let k = 0; k < 4; k++) wt[i * 4 + k] /= sum || 1; }
      for (const [k, a] of Object.entries(m.geometry.attributes)) g.setAttribute(k, a); g.setIndex(m.geometry.index); m.geometry.groups.forEach((o) => g.addGroup(o.start, o.count, o.materialIndex)); g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wt, 4)); got.skins[n] = g;
    }
    const k = new THREE.SkinnedMesh(got.skins[n], m.material); k.name = m.name; k.userData = m.userData; k.castShadow = m.castShadow; k.receiveShadow = m.receiveShadow; k.position.copy(m.position); k.quaternion.copy(m.quaternion); k.scale.copy(m.scale); k.frustumCulled = false; [...m.children].forEach((o) => k.add(o)); m.parent.add(k); m.removeFromParent(); k.updateMatrixWorld(true); k.bind(skeleton, k.matrixWorld);
  });
  delete J.S; steady(holder); return { arms: J.arms, joints: J };
}
// The same guess without the bones, to look at and put right. holder: as for autoBones · → { ...joints, tall } or null
export function findJoints(holder, known = {}) { holder.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(holder), tall = box.max.y - box.min.y, J = tall > 0 ? guessJoints(sample(holder, tall), known, trianglesOf(holder, tall)) : null; if (!J) return null; delete J.own; delete J.S; return { ...J, tall }; }
