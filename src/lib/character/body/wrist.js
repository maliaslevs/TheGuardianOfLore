import * as THREE from 'three';
import { handShape } from '@/lib/room/use/hands';
import { clamp, soft } from './shape';

// Where a hand becomes an arm. The hand is a shape of its own with a bit of wrist to it; left as it is, that bit stands out
// of the forearm like a cuff. So it is taken off the hand (`palm`) and made anew for each body: it begins as the hand ends,
// and further up lies on the skin of this very arm, which stops underneath it (see `ends`). It is made where the body is made,
// bends with the body's own bones and has its skin, so that nothing shows where one becomes the other.
const FROM = -0.004, HANDS = 0.034, OVER = 0.05, UNDER = 0.028; // along the wrist, in metres: where it begins (as the hand was made) · from where on it is all arm · where it ends · where the arm below it ends
let parts = null; // of the shape every hand has: { palm: its geometry without the wrist, from, idx: the wrist's own corners and faces }
function split() {
  if (parts) return parts; const { geo } = handShape(), z = geo.attributes.position, hand = [], idx = [], to = new Map(), from = []; const I = geo.index.array;
  for (let t = 0; t < I.length; t += 3) { const f = [I[t], I[t + 1], I[t + 2]]; if (f.every((v) => z.getZ(v) <= FROM)) hand.push(...f); else for (const v of f) { let k = to.get(v); if (k === undefined) { to.set(v, (k = from.length)); from.push(v); } idx.push(k); } }
  const palm = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) palm.setAttribute(k, a.clone()); const si = palm.attributes.skinIndex, sw = palm.attributes.skinWeight; for (let v = 0; v < z.count; v++) { if (to.has(v)) { si.setXYZW(v, 0, 0, 0, 0); sw.setXYZW(v, 1, 0, 0, 0); } else for (let k = 0; k < 4; k++) if (si.getComponent(v, k) === 1) si.setComponent(v, k, 0); } // (where they meet, both move with the hand alone)
  palm.setIndex(hand); parts = { palm, from, idx }; return parts;
}
export const palmOf = () => split().palm;
// how far the arm goes, for body/index.js: above 0 beyond its end
export const ends = (S, s) => { const l = S.sides[s].long; return (S.info.armAt - 2) * l + UNDER; };

// S: the body (see shape.js) · place: from the hand's own measures to where the body is made · lift: how far it lies on the arm
// → { pos, nor, tint, thin, on: how much of it moves with the forearm, idx }
// edge: over how much of its end it dips under the skin
export function wristOf(S, s, place, lift, edge = 0.02) {
  const { geo } = handShape(), { from, idx } = split(), P = geo.attributes.position, M = geo.attributes.normal, C = geo.attributes.color, N = from.length, arm = S.sides[s].arm, E = 0.0005, turn = new THREE.Matrix3().getNormalMatrix(place);
  const pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), tint = new Float32Array(N * 3), thin = new Float32Array(N), on = new Float32Array(N), up = new Float32Array(N), p = new THREE.Vector3(), n = new THREE.Vector3(), g = new THREE.Vector3(), q = new THREE.Vector3(), own = new Float32Array(N * 3), skin = new Float32Array(N * 3), size = new THREE.Vector3().setFromMatrixScale(place).z;
  const away = (x, y, z) => arm(x, y, z)[0], lean = (v) => g.set(away(v.x + E, v.y, v.z) - away(v.x - E, v.y, v.z), away(v.x, v.y + E, v.z) - away(v.x, v.y - E, v.z), away(v.x, v.y, v.z + E) - away(v.x, v.y, v.z - E)).normalize();
  from.forEach((v, i) => {
    const z = P.getZ(v), h = Math.min(z * size, OVER); up[i] = z * size; p.fromBufferAttribute(P, v); p.z = h / size; p.applyMatrix4(place); // (what reaches further is drawn back, for an even end)
    n.fromBufferAttribute(M, v).applyMatrix3(turn).normalize().toArray(own, i * 3);
    q.copy(p); for (let k = 0; k < 2; k++) q.addScaledVector(lean(q), -away(q.x, q.y, q.z)); lean(q).toArray(skin, i * 3); q.addScaledVector(g, lift - (lift + 0.0012) * soft(OVER - edge, OVER, h)); // (its end dips under the skin)
    p.lerp(q, soft(FROM * size + 0.001, HANDS, h)).toArray(pos, i * 3); on[i] = clamp((z - FROM) / 0.02); const k = 1 - soft(0, HANDS, h); thin[i] = 0.02 + 0.1 * k; for (let c = 0; c < 3; c++) tint[i * 3 + c] = 1 + (C.array[v * 3 + c] - 1) * k;
  });
  const faces = []; for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]]; if (Math.min(up[a], up[b], up[c]) >= OVER) continue; faces.push(a, b, c); } // (a left hand is a right one in a mirror, and so is all that hangs in it: three.js turns its faces round)
  // how it leans: as its faces do in between, as the hand and the arm do where it meets them
  const out = Math.sign(place.determinant()), A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(); for (let t = 0; t < faces.length; t += 3) { A.fromArray(pos, faces[t] * 3); B.fromArray(pos, faces[t + 1] * 3).sub(A); D.fromArray(pos, faces[t + 2] * 3).sub(A); B.cross(D); for (let k = 0; k < 3; k++) { const v = faces[t + k] * 3; nor[v] += B.x * out; nor[v + 1] += B.y * out; nor[v + 2] += B.z * out; } }
  for (let i = 0; i < N; i++) { n.fromArray(nor, i * 3).normalize(); if (!n.lengthSq()) n.fromArray(skin, i * 3); A.fromArray(own, i * 3).lerp(n, soft(FROM * size + 0.002, 0.012, up[i])).lerp(B.fromArray(skin, i * 3), soft(HANDS - 0.012, HANDS, up[i])).normalize().toArray(nor, i * 3); }
  return { pos, nor, tint, thin, on, idx: faces };
}
