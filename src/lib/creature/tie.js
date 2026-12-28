import * as THREE from 'three';
import { steady } from '@/lib/character/steady';
import { STEP, heap } from './solid';
import { toModel } from './limbs';

// Bones for a creature that came without any, and which of them each spot of its skin goes with. The bones all hang from one
// frame, in the creature's own measure (see limbs.js), and stand at rest without any turn: whoever moves it says of each where it is and how it is turned.
const { max, min, round, hypot, floor } = Math, LEGS = /^leg/;

// → [{ chain, i, a, b, up: the bone it hangs from (-1: none), side }]: one from each joint to the next
export function bonesOf(J) {
  const out = [], first = {}, add = (k, up) => { const l = J.chains[k]; first[k] = out.length; for (let i = 0; i < l.length - 1; i++) out.push({ chain: k, i, a: l[i], b: l[i + 1], up: i ? out.length - 1 : up, side: /R\d*$/.test(k) ? -1 : /L\d*$/.test(k) ? 1 : 0 }); };
  if (J.chains.back) { add('back', -1); return out; } add('spine', -1); const n = J.chains.spine.length - 1, near = (p) => { let best = 0, far = Infinity; for (let i = 0; i < n; i++) { const q = J.chains.spine[i], d = hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (d < far) { far = d; best = i; } } return best; };
  if (J.chains.neck) add('neck', n - 1); if (J.chains.tail) add('tail', 0); for (const k of Object.keys(J.chains)) if (!first.hasOwnProperty(k)) add(k, near(J.chains[k][0])); // eslint-disable-line no-prototype-builtins
  return out;
}

// For every cube of it, the bones it goes with: first the nearest through the body itself (never across the air between two
// legs), then spread softly over the joints, further where it is thick.
export function weighed(J, bones) {
  const { S } = J, { n, dt, next } = S, B = bones.length, cost = new Float32Array(n).fill(Infinity), of = new Int16Array(n), thick = new Float32Array(n), done = new Uint8Array(n), H = heap(n * 27 + B * 200), legR = {};
  bones.forEach((b, j) => {
    const long = hypot(b.a[0] - b.b[0], b.a[1] - b.b[1], b.a[2] - b.b[2]) / J.u, m = max(1, Math.ceil(long / 0.8)); if (LEGS.test(b.chain) && b.i === 1) legR[b.chain] = dt[S.nearest(...toModel(J, b.a))];
    for (let k = 0; k <= m; k++) { const p = b.a.map((v, i) => v + ((b.b[i] - v) * k) / m), v = S.nearest(...toModel(J, p)); b.seeds = b.seeds || []; b.seeds.push([v, LEGS.test(b.chain) && b.i === 0 ? k / m : 1]); }
  });
  // (a leg only takes as much of the body around its root as it is thick itself)
  bones.forEach((b, j) => { const most = legR[b.chain] ? legR[b.chain] * 1.35 : /^(wing|arm)/.test(b.chain) && !b.i ? 3 : Infinity; for (const [v] of b.seeds) { const r = min(dt[v], most), c = -r * 0.92; if (c < cost[v]) { cost[v] = c; of[v] = j; thick[v] = r; H.push(c, v); } } delete b.seeds; });
  while (H.size) { const v = H.pop(); if (done[v]) continue; done[v] = 1; for (let k = 0; k < 26; k++) { const q = next[v * 26 + k]; if (q < 0 || done[q]) continue; const c = cost[v] + STEP[k]; if (c < cost[q]) { cost[q] = c; of[q] = of[v]; thick[q] = thick[v]; H.push(c, q); } } }
  let w = new Float32Array(n * B), w2 = new Float32Array(n * B); for (let v = 0; v < n; v++) w[v * B + of[v]] = 1; const six = []; for (let k = 0; k < 26; k++) if (STEP[k] === 1) six.push(k); const rounds = new Uint8Array(n); let most = 0; for (let v = 0; v < n; v++) { rounds[v] = min(46, max(3, round((thick[v] * 0.62) ** 2 * 1.5))); if (rounds[v] > most) most = rounds[v]; }
  for (let r = 0; r < most; r++) { for (let v = 0; v < n; v++) { const o = v * B; if (rounds[v] <= r) { for (let j = 0; j < B; j++) w2[o + j] = w[o + j]; continue; } let c = 1; for (let j = 0; j < B; j++) w2[o + j] = w[o + j]; for (const k of six) { const q = next[v * 26 + k]; if (q < 0) continue; c++; const p = q * B; for (let j = 0; j < B; j++) w2[o + j] += w[p + j]; } for (let j = 0; j < B; j++) w2[o + j] /= c; } [w, w2] = [w2, w]; }
  // the five that count most, for each cube
  const K = 5, ix = new Uint8Array(n * K), wt = new Float32Array(n * K); for (let v = 0; v < n; v++) { const o = v * B; for (let k = 0; k < K; k++) { let b = 0; for (let j = 1; j < B; j++) if (w[o + j] > w[o + b]) b = j; ix[v * K + k] = b; wt[v * K + k] = max(0, w[o + b]); w[o + b] = -1; } } return { ix, wt, K };
}

// the same for the corners of a mesh, softly between the cubes around each
function dress(J, Q, m, B) {
  const { S } = J, { from, cell, dims: [nx, ny, nz], id } = S, pos = m.geometry.attributes.position, idx = new Uint8Array(pos.count * 4), wt = new Float32Array(pos.count * 4), p = new THREE.Vector3(), sum = new Float32Array(B), seen = new Map(), close = new Map();
  const nearTo = (x, y, z) => { const key = `${floor((x - from[0]) / cell)},${floor((y - from[1]) / cell)},${floor((z - from[2]) / cell)}`; if (!close.has(key)) close.set(key, S.nearest(x, y, z)); return close.get(key); }, on = [];
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); const key = `${p.x.toFixed(4)},${p.y.toFixed(4)},${p.z.toFixed(4)}`, had = seen.get(key); if (had !== undefined) { for (let k = 0; k < 4; k++) { idx[i * 4 + k] = idx[had * 4 + k]; wt[i * 4 + k] = wt[had * 4 + k]; } continue; } seen.set(key, i); // (corners in one place stay in one place)
    const gx = (p.x - from[0]) / cell - 0.5, gy = (p.y - from[1]) / cell - 0.5, gz = (p.z - from[2]) / cell - 0.5, x0 = floor(gx), y0 = floor(gy), z0 = floor(gz); on.length = 0; const take = (v, k) => { for (let e = 0; e < Q.K; e++) { const j = Q.ix[v * Q.K + e], w = Q.wt[v * Q.K + e] * k; if (w > 0) { if (!sum[j]) on.push(j); sum[j] += w; } } };
    for (let c = 0; c < 8; c++) { const x = x0 + (c & 1), y = y0 + ((c >> 1) & 1), z = z0 + (c >> 2); if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) continue; const v = id[x + nx * (y + ny * z)]; if (v >= 0) take(v, (c & 1 ? gx - x0 : 1 - gx + x0) * (c & 2 ? gy - y0 : 1 - gy + y0) * (c & 4 ? gz - z0 : 1 - gz + z0) + 1e-4); } if (!on.length) take(nearTo(p.x, p.y, p.z), 1);
    on.sort((a, b) => sum[b] - sum[a]); let all = 0; for (let k = 0; k < min(4, on.length); k++) all += sum[on[k]]; for (let k = 0; k < 4; k++) { idx[i * 4 + k] = on[k] ?? 0; wt[i * 4 + k] = on[k] === undefined ? 0 : sum[on[k]] / all; } for (const j of on) sum[j] = 0;
  }
  const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(m.geometry.attributes)) g.setAttribute(k, a); g.setIndex(m.geometry.index); m.geometry.groups.forEach((o) => g.addGroup(o.start, o.count, o.materialIndex)); g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wt, 4)); return g;
}

// Gives a model its bones, in place. holder: it, where limbsOf looked at it · kept: what an earlier call gave, for another copy of the same model
//   → { frame, bones: THREE.Bone[], list, skins }
export function tie(holder, J, kept = null) {
  const list = kept?.list || bonesOf(J), frame = new THREE.Group(); frame.name = 'given bones'; holder.updateMatrixWorld(true); const o = toModel(J, [0, 0, 0]), [x, y, z] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((d) => new THREE.Vector3(...toModel(J, d).map((v, i) => v - o[i])));
  frame.matrixAutoUpdate = true; new THREE.Matrix4().makeBasis(x, y, z).setPosition(...o).premultiply(holder.matrixWorld.clone().invert()).decompose(frame.position, frame.quaternion, frame.scale); holder.add(frame); // (toModel speaks of the world as it stood when it was looked at: holder must stand where it stood then)
  const bones = list.map((b) => { const q = new THREE.Bone(); q.name = `${b.chain} ${b.i}`; q.position.set(...b.a); frame.add(q); return q; }); frame.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones), meshes = [], skins = kept?.skins || []; holder.traverse((m) => { if (m.isMesh && m.geometry.attributes.position) meshes.push(m); }); let Q = null;
  meshes.forEach((m, n) => {
    if (!skins[n]) { Q ||= weighed(J, list); skins[n] = dress(J, Q, m, list.length); }
    const k = new THREE.SkinnedMesh(skins[n], m.material); k.name = m.name; k.userData = m.userData; k.castShadow = m.castShadow; k.receiveShadow = m.receiveShadow; k.position.copy(m.position); k.quaternion.copy(m.quaternion); k.scale.copy(m.scale); k.frustumCulled = false; [...m.children].forEach((c) => k.add(c)); m.parent.add(k); m.removeFromParent(); k.updateMatrixWorld(true); k.bind(skeleton, k.matrixWorld);
  });
  steady(holder); return { frame, bones, list, skins, skeleton };
}
