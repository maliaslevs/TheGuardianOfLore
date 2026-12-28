import * as THREE from 'three';
import { grip, handShape, POSES } from '@/lib/room/use/hands';

// How something is held: where its handle is, how it lies in the palm, and how the fingers close round it.
//
// A hold is plain data, kept on a character's item (item.hold), for one of the app's own things in a.grips[id], or on the
// model itself for everybody who holds it (CharacterAsset.hold):
//   at    the point of the model that is in the palm (the model centred, its largest side 1) · b: how the model is turned to lie
//         in a hand at all (radians) · t: half its thickness there, in the same measure
//   p, r  how far it was moved (metres) and turned (radians) from there, as in a right hand; a left one is its mirror
//   hand  a hand shape's name or its fingers (see pose.js); 'auto', or nothing: they close round it by themselves
//   hang  it hangs from the hand, upright · face: it has a front, that looks away from the body · size: how large (item.scale)
//
// All of it is in the frame of the hand sockets (see buildRig.js): +y forward out of the fist, +z along the fingers, and the
// palm of a right hand towards +x.
const { max, min, abs, PI, floor } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => max(a, min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
export const REACH = 0.1935, SKIN = 0.0145; // how long the hand was made, and how far its palm is from its middle, in metres
export const IN_HAND = 0.7; // how large a model is made for a hand, in metres
const named = (name) => ` ${String(name || '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[^A-Za-z]+/g, ' ').toLowerCase()} `, says = (name, words) => new RegExp(` (${words})s? `).test(named(name));
const HANGS = 'lantern|lamp|basket|bucket|pail|bag|handbag|purse|birdcage|cage|kettle|satchel|briefcase|suitcase|censer', TALLS = 'staff|spear|pole|scepter|sceptre|trident|halberd|scythe|broom|glaive|lance|quarterstaff|crook|banner|pike|oar|rake|pitchfork';
export const isTall = (name) => says(name, TALLS);
// how large such a thing usually is, along its longest side, in metres
const USUAL = [[0.12, 'cup|mug|goblet|chalice|teacup|potion|vial|flask|apple|ball|gem|crystal|coin|egg|skull|phone'], [0.25, 'orb|book|tome|grimoire|bottle|jug|pen|quill|scroll|spoon|fork|flute|brush|compass|pistol'], [0.35, 'dagger|knife|wand|lantern|lamp|torch|bag|basket|purse|fan'], [0.55, 'rose|flower|bouquet|mace|hammer|hatchet|bucket|pail|buckler|sickle'], [0.95, 'sword|katana|axe|rapier|sabre|saber|cutlass|rifle|umbrella|cane|violin|guitar|lute'], [1.25, 'greatsword|claymore|warhammer|battleaxe|bow|longbow']];
export const usualSize = (name) => (isTall(name) ? 1.7 : [...USUAL].reverse().find(([, words]) => says(name, words))?.[0] ?? IN_HAND);

// ---- the shape of a thing ----------------------------------------------------

// points spread evenly over the surface of a model, in its own space: Float32Array
export function pointsOn(object, many = 5000) {
  object.updateMatrixWorld(true); const back = object.matrixWorld.clone().invert(), tris = []; let area = 0; const M = new THREE.Matrix4();
  object.traverse((m) => {
    if (!m.isMesh || !m.geometry?.attributes.position) return; for (let o = m; o; o = o.parent) if (!o.visible) return; const p = m.geometry.attributes.position, idx = m.geometry.index, n = (idx ? idx.count : p.count) / 3, step = max(1, Math.ceil(n / 40000)); M.multiplyMatrices(back, m.matrixWorld);
    for (let i = 0; i < n; i += step) { const [a, b, c] = [0, 1, 2].map((k) => { const v = V(), j = idx ? idx.getX(i * 3 + k) : i * 3 + k; m.isSkinnedMesh ? m.getVertexPosition(j, v) : v.fromBufferAttribute(p, j); return v.applyMatrix4(M); }), s = b.clone().sub(a).cross(c.clone().sub(a)).length() / 2; if (s > 0) { area += s; tris.push([a, b, c, area]); } }
  });
  const out = new Float32Array(tris.length ? many * 3 : 0); let t = 0, seed = 7; const dice = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < out.length / 3; i++) { const want = ((i + 0.5) / many) * area; while (t < tris.length - 1 && tris[t][3] < want) t++; const [a, b, c] = tris[t]; let u = dice(), v = dice(); if (u + v > 1) { u = 1 - u; v = 1 - v; } for (let k = 0; k < 3; k++) { const x = 'xyz'[k]; out[i * 3 + k] = a[x] + (b[x] - a[x]) * u + (c[x] - a[x]) * v; } }
  return out;
}
const eachOf = (P, f) => { for (let i = 0; i < P.length; i += 3) f(P[i], P[i + 1], P[i + 2], i / 3); };
const along = (P, d) => { let lo = Infinity, hi = -Infinity; eachOf(P, (x, y, z) => { const v = x * d.x + y * d.y + z * d.z; lo = min(lo, v); hi = max(hi, v); }); return [lo, hi]; };
// the way most of it lies: its long direction, or (without that) the next
function lies(P, without = null) {
  const mid = [0, 0, 0], n = P.length / 3, C = [0, 0, 0, 0, 0, 0]; eachOf(P, (x, y, z) => { mid[0] += x / n; mid[1] += y / n; mid[2] += z / n; });
  eachOf(P, (x, y, z) => { let a = x - mid[0], b = y - mid[1], c = z - mid[2]; if (without) { const k = a * without.x + b * without.y + c * without.z; a -= k * without.x; b -= k * without.y; c -= k * without.z; } C[0] += a * a; C[1] += a * b; C[2] += a * c; C[3] += b * b; C[4] += b * c; C[5] += c * c; });
  const v = V(0.31, 0.83, 0.47); if (without) v.addScaledVector(without, -v.dot(without)); for (let i = 0; i < 60; i++) { v.set(C[0] * v.x + C[1] * v.y + C[2] * v.z, C[1] * v.x + C[3] * v.y + C[4] * v.z, C[2] * v.x + C[4] * v.y + C[5] * v.z); if (without) v.addScaledVector(without, -v.dot(without)); if (v.lengthSq() < 1e-20) return without ? new THREE.Vector3().crossVectors(without, abs(without.x) < 0.8 ? V(1) : V(0, 0, 1)).normalize() : V(0, 1, 0); v.normalize(); }
  for (const a of [V(1), V(0, 1), V(0, 0, 1)]) if (abs(v.dot(a)) > 0.985 && !(without && abs(without.dot(a)) > 0.02)) return a.multiplyScalar(Math.sign(v.dot(a))); return v; // (nearly straight: straight)
}
// how a thing is turned so that `up` points forward out of the fist, and `side` along the fingers
const turnedSo = (up, side) => { const y = up.clone().normalize(), z = side.clone().addScaledVector(y, -side.dot(y)).normalize(), x = y.clone().cross(z), e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z).transpose()); return [e.x, e.y, e.z]; };
const middle = (l) => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1] ?? 0; };
// the middle of it at one place along `d`, and half its thickness there
function slice(P, d, v, wide) {
  const c = V(), got = []; eachOf(P, (x, y, z) => { if (abs(x * d.x + y * d.y + z * d.z - v) < wide) got.push(V(x, y, z)); }); if (got.length < 4) return null;
  const box = new THREE.Box3().setFromPoints(got); box.getCenter(c); c.addScaledVector(d, v - c.dot(d)); const far = got.map((p) => p.sub(c).addScaledVector(d, -p.dot(d)).length()); far.sort((a, b) => a - b); return { c, r: far[floor(far.length * 0.9)], n: far.length };
}

// Where and how a hand would take it. P: points on it (centred, its largest side 1) · size: how large that side is, in metres
export function findHold(P, size, name = '') {
  if (!P.length) return { at: [0, 0, 0], b: [0, 0, 0], t: 0.02 / size };
  const [x0, x1] = along(P, V(1)), [y0, y1] = along(P, V(0, 1)), [z0, z1] = along(P, V(0, 0, 1)), ext = [x1 - x0, y1 - y0, z1 - z0], put = (o) => ({ ...o, at: o.at.toArray ? o.at.toArray().map((v) => +v.toFixed(4)) : o.at, b: o.b.map((v) => +v.toFixed(4)), t: +o.t.toFixed(4) });
  if (says(name, HANGS)) { const t = 0.007 / size, top = []; eachOf(P, (x, y, z) => { if (y > y1 - max(0.02, 0.02 / size)) top.push([x, z]); }); return put({ at: V(middle(top.map((q) => q[0])), y1 - t, middle(top.map((q) => q[1]))), b: [0, 0, 0], t, hang: 1 }); }
  const d = lies(P), e = lies(P, d), f = d.clone().cross(e), [lo, hi] = along(P, d), [elo, ehi] = along(P, e), [flo, fhi] = along(P, f), long = hi - lo, broad = ehi - elo, thin = fhi - flo, centre = V().addScaledVector(d, (lo + hi) / 2).addScaledVector(e, (elo + ehi) / 2).addScaledVector(f, (flo + fhi) / 2);
  if (says(name, 'shield|buckler')) { const front = f.clone(); if (front.z < -0.1 || (abs(front.z) <= 0.1 && front.x + front.y < 0)) front.negate(); const up = abs(d.y) > 0.5 ? d : e, z = up.clone().multiplyScalar(up.y > 0 ? -1 : 1); return put({ at: centre, b: turnedSo(z.clone().cross(front), z), t: thin / 2, face: 1, p: [-(0.055 + thin * size), 0, -0.13], hand: 'fist' }); } // (strapped to the outside of the arm, its top by the elbow)
  if (long < broad * 1.9 && thin < broad * 0.36 && thin * size < 0.09) { const z = d.clone(); return put({ at: centre, b: turnedSo(z.clone().cross(f.clone().negate()), z), t: thin / 2 }); } // a book, a plate: flat in the palm
  if (long < broad * 1.9) { const t = max(0.004 / size, min(ext[0], ext[2]) / 2); return put({ at: V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), b: [0, 0, 0], t }); } // a ball, a cup
  // long: how thick it is all the way along, and from that where its handle is
  const N = 28, step = long / N, S = Array.from({ length: N }, (_, i) => slice(P, d, lo + (i + 0.5) * step, step * 0.6)), R = S.map((s) => s?.r ?? 0), usual = middle(R.filter((r) => r > 0)), most = max(...R), top = R.indexOf(most), mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
  let up = d.y > 0.15 || (abs(d.y) <= 0.15 && d.x + d.z > 0) ? 1 : -1, k = 0.42; // (where along it, from the lower end)
  if (most > usual * 1.55) {
    const near = top < N / 2 ? top : N - 1 - top, short = top < N / 2 ? R.slice(0, max(0, top - 1)) : R.slice(top + 2), rest = top < N / 2 ? R.slice(top + 2) : R.slice(0, max(0, top - 1)), room = near * step * size, guard = near >= 2 && near < N * 0.42 && room > 0.05 && mean(short) > 0 && mean(short) < mean(rest) * 1.12 && mean(short) < most * 0.7;
    if (guard) { up = top < N / 2 ? 1 : -1; k = ((near - 0.5) / N) * 0.52; } // a guard: the handle is what is short of it
    else { up = near > N * 0.36 ? up : top < N / 2 ? -1 : 1; k = long * size > 1.1 ? 0.42 : 0.3; } // a heavy head: the other way
  }
  // of the places round about, the thinnest that a hand still closes round
  const spot = (q) => (up > 0 ? q : 1 - q) * N - 0.5, best = [0, 0.05, -0.05, 0.1, -0.1].map((o) => clamp(k + o, 0.04, 0.8)).map((q) => ({ q, s: S[clamp(Math.round(spot(q)), 0, N - 1)] })).filter((o) => o.s).sort((a, b) => max(0.008, a.s.r * size) - max(0.008, b.s.r * size) + (abs(a.q - k) - abs(b.q - k)) * 0.04)[0], got = best?.s || { c: centre, r: broad / 2 };
  let side = broad > thin * 1.25 ? e.clone() : V(0, 0, 1).addScaledVector(d, -d.z); if (side.lengthSq() < 0.01) side = e.clone();
  { let far = 0; const q = got.c.dot(side); eachOf(P, (x, y, z) => { const v = x * side.x + y * side.y + z * side.z - q; if (abs(v) > abs(far)) far = v; }); if (far < 0) side.negate(); } // the edge of an axe is towards the fingers
  return put({ at: got.c, b: turnedSo(d.clone().multiplyScalar(up), side), t: got.r });
}
// much longer than it is broad
const longs = new WeakMap();
export function isLong(P) { if (!longs.has(P)) { const d = lies(P), e = lies(P, d), [a, b] = along(P, d), [f, g] = along(P, e); longs.set(P, b - a > (g - f) * 1.9); } return longs.get(P); }
// the same hold, somewhere else along it (0 the lower end – 1 the upper one)
const UP = V(0, 1, 0), quat = (r) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0])));
const wayOf = (h) => UP.clone().applyQuaternion(quat(h.b).invert());
export function placeOn(P, h) { const d = wayOf(h), [lo, hi] = along(P, d); return clamp((V(...h.at).dot(d) - lo) / (hi - lo || 1), 0, 1); }
export function slideTo(P, h, k) { const d = wayOf(h), [lo, hi] = along(P, d), v = lerp(lo, hi, clamp(k, 0.01, 0.99)), s = slice(P, d, v, (hi - lo) * 0.022); return { ...h, at: (s?.c || V(...h.at).addScaledVector(d, v - V(...h.at).dot(d))).toArray().map((x) => +x.toFixed(4)), t: +(s?.r ?? h.t).toFixed(4) }; }
// held by its other end
export function flipHold(P, h) { const q = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), PI).multiply(quat(h.b)), e = new THREE.Euler().setFromQuaternion(q); return slideTo(P, { ...h, b: [e.x, e.y, e.z].map((v) => +v.toFixed(4)) }, placeOn(P, h)); }
export function spinHold(h, by = PI / 2) { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromAxisAngle(UP, by).multiply(quat(h.b))); return { ...h, b: [e.x, e.y, e.z].map((v) => +v.toFixed(4)) }; }

// ---- the fingers ---------------------------------------------------------------

const WIDE = [-0.12, 0, 0], THUMB_WIDE = [-0.35, -0.05, 0], X = V(1), AHEAD = V(0, 0, -1), STEPS = 26;
// Closes a hand until every finger meets something, each part of it by itself. P: points round the hand, in the frame of the
// socket of a right hand and in metres · k: how large the hand is · t: half the thickness of what is held, in metres → fingers (see pose.js), or null: nothing within reach
export function closeRound(P, k, t = 0.02) {
  const { parts } = handShape(), near = [];
  for (let i = 0; i < P.length; i += 3) { const x = -P[i + 1] / k, y = -P[i] / k, z = -P[i + 2] / k - 0.41 * REACH; if (x > -0.13 && x < 0.08 && y > -0.13 && y < 0.05 && z > -0.23 && z < 0.03) near.push(x, y, z); }
  if (near.length < 12) return null; let met = 0; const q = new THREE.Quaternion(), bend = new THREE.Quaternion(), a = V(), b = V();
  // does part j of a finger bent like this touch it?
  const touches = (rods, now, from) => {
    q.copy(rods[0].q); a.copy(rods[0].from); let hit = -1;
    for (let j = 0; j < 3; j++) {
      q.multiply(bend.setFromAxisAngle(X, -now[j])); b.copy(AHEAD).applyQuaternion(q).multiplyScalar(rods[j].len).add(a); const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, ll = dx * dx + dy * dy + dz * dz, r0 = rods[j].r0 * 0.9, r1 = rods[j].r1 * 0.9;
      if (j >= from) for (let i = 0; i < near.length; i += 3) { const px = near[i] - a.x, py = near[i + 1] - a.y, pz = near[i + 2] - a.z, t = clamp((px * dx + py * dy + pz * dz) / ll, 0, 1); if (j === 0 && t < 0.3) continue; const r = r0 + (r1 - r0) * t, ox = px - dx * t, oy = py - dy * t, oz = pz - dz * t; if (ox * ox + oy * oy + oz * oz < r * r) { hit = j; break; } }
      a.copy(b);
    }
    return hit;
  };
  const close = (f) => {
    const most = POSES.fist[f], least = f === 4 ? THUMB_WIDE : WIDE, now = [...least, 0], held = [false, false, false], rods = [0, 1, 2].map((j) => parts[f * 3 + j]);
    for (let s = 0; s <= STEPS && !held[2]; s++) {
      const was = [...now]; for (let j = 0; j < 3; j++) if (!held[j]) now[j] = lerp(least[j], most[j], s / STEPS);
      const hit = touches(rods, now, held.lastIndexOf(true) + 1); if (hit >= 0) { met++; for (let j = 0; j <= hit; j++) if (!held[j]) { held[j] = true; now[j] = was[j]; } }
    }
    return { now, held: held.some(Boolean) };
  }, hands = [0, 1, 2, 3].map(close);
  hands.push(t < 0.036 ? { now: [...grip(max(0.004, t))[4]], held: true } : close(4)); // (across a handle the thumb lies as it is known to)
  if (!met) return null; const touched = hands.slice(0, 4).filter((h) => h.held), lone = touched.length ? [0, 1, 2].map((j) => mean4(touched, j)) : null;
  // a finger that meets nothing goes along with the others
  return hands.map((h, f) => (h.held || !lone || f === 4 ? h.now : [...lone, 0]).map((v) => +v.toFixed(3)));
}
const mean4 = (l, j) => l.reduce((s, h) => s + h.now[j], 0) / l.length;
export { quat };
