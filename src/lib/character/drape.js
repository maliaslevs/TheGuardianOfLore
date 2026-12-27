import * as THREE from 'three';
import { mesh } from './mesh';

// Skirts, robes and capes. The cloth is worked out anew for every pose from
// where the body is: it goes with the legs, hangs as far as it can, and never
// passes through them or the ground.
//
//   rows, cols, round  the net; round: it goes all the way round
//   at(r, c)           where a point is on the standing body, [x, y, z] in the figure's space
//   from               the joint it hangs from
//   legs               goes with the legs (a skirt), or else only hangs (a cape)
//   pad                how far it stays off the body: what is worn over something else, further
const { hypot, max, min } = Math, smooth = (t) => { const k = min(1, max(0, t)); return k * k * (3 - 2 * k); };
const V = () => new THREE.Vector3();

export function drape(rig, { rows, cols, round = true, at, from, legs = false, pad = 0.012, color, look = {} }) {
  const N = rows * cols, rest = new Float32Array(N * 3), pos = new Float32Array(N * 3), idx = [], geo = new THREE.BufferGeometry(), id = (r, c) => (r * cols + (c + cols) % cols) * 3, last = round ? cols : cols - 1;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) rest.set(at(r / (rows - 1), c / (round ? cols : cols - 1)), id(r, c));
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < last; c++) { const a = id(r, c) / 3, b = id(r, c + 1) / 3, d = id(r + 1, c) / 3, e = id(r + 1, c + 1) / 3; idx.push(a, d, b, b, d, e); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
  const m = mesh(geo, color, { double: true, ...look }); m.geometry = geo; m.frustumCulled = false; rig.group.add(m);

  const gap = (a, b) => hypot(rest[a] - rest[b], rest[a + 1] - rest[b + 1], rest[a + 2] - rest[b + 2]), fall = [], side = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { fall.push(r ? gap(id(r, c), id(r - 1, c)) : 0); side.push(gap(id(r, c), id(r, c + 1))); }
  // how much of each point goes with the hips, the thighs and the shins
  const J = rig.rest, hip = J.upperLeg_L, knee = J.lowerLeg_L, wide = max(0.05, hip[0]), went = ['pelvis', 'upperLeg_R', 'lowerLeg_R', 'upperLeg_L', 'lowerLeg_L'], share = [];
  for (let i = 0; i < N * 3; i += 3) {
    const l = smooth((rest[i] / wide + 1) / 2), down = smooth((hip[1] - rest[i + 1] + 0.03) / 0.16), low = smooth((knee[1] - rest[i + 1] + 0.05) / 0.1);
    share.push([1 - down, (1 - l) * down * (1 - low), (1 - l) * down * low, l * down * (1 - low), l * down * low]);
  }
  const M = went.map(() => new THREE.Matrix4()), P = V(), T = V(), U = V(), turn = new THREE.Quaternion(), back = new THREE.Matrix4(), face = V();

  rig.follow.push(() => {
    const rods = rig.rods(), floor = rig.floor + 0.012; went.forEach((b, k) => rig.placed(b, M[k])); rig.placed(from, back);
    // which way the wearer faces, and how upright they are
    face.set(0, 0, 1).transformDirection(back); U.set(0, 1, 0).transformDirection(back); const upright = legs || face.y > 0 ? max(0, U.y) : 1; // (a cape falls off the back of someone who bends down, and lies under someone on their back)
    if (Math.abs(U.y) < 0.75 && face.y * face.y > 0.4) face.copy(U).multiplyScalar(face.y > 0 ? -1 : 1); face.y = 0; if (face.lengthSq() < 1e-4) face.set(0, 0, 1); turn.setFromUnitVectors(T.set(0, 0, 1), face.normalize());
    for (let i = 0, n = 0; i < N * 3; i += 3, n++) {
      P.set(rest[i], rest[i + 1], rest[i + 2]); if (!legs || n < cols) P.applyMatrix4(back); else { T.copy(P); P.set(0, 0, 0); share[n].forEach((w, k) => { if (w > 0.001) P.addScaledVector(U.copy(T).applyMatrix4(M[k]), w); }); }
      pos[i] = P.x; pos[i + 1] = P.y; pos[i + 2] = P.z;
    }
    const pull = 0.16 * (0.25 + 0.75 * upright);
    for (let it = 0; it < 16; it++) {
      for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = id(r, c), u = id(r - 1, c), L = fall[r * cols + c]; // the way it would hang by itself
        T.set(rest[i] - rest[u], rest[i + 1] - rest[u + 1], rest[i + 2] - rest[u + 2]).applyQuaternion(turn); let x = pos[i] - pos[u], y = pos[i + 1] - pos[u + 1], z = pos[i + 2] - pos[u + 2];
        x += (T.x - x) * pull; y += (T.y - y) * pull; z += (T.z - z) * pull; const k = L / (hypot(x, y, z) || 1); pos[i] = pos[u] + x * k; pos[i + 1] = pos[u + 1] + y * k; pos[i + 2] = pos[u + 2] + z * k;
      }
      for (let r = 1; r < rows; r++) for (let c = 0; c < last; c++) { // cloth folds, but does not stretch
        const a = id(r, c), b = id(r, c + 1), dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], d = hypot(dx, dy, dz), most = side[r * cols + c] * 1.04; if (d <= most) continue; const k = ((d - most) / d) * 0.5;
        pos[a] += dx * k; pos[a + 1] += dy * k; pos[a + 2] += dz * k; pos[b] -= dx * k; pos[b + 1] -= dy * k; pos[b + 2] -= dz * k;
      }
      for (let i = cols * 3; i < N * 3; i += 3) {
        for (const o of rods) {
          const t = min(1, max(0, ((pos[i] - o.x) * o.dx + (pos[i + 1] - o.y) * o.dy + (pos[i + 2] - o.z) * o.dz) / o.ll)), nx = pos[i] - o.x - o.dx * t, ny = pos[i + 1] - o.y - o.dy * t, nz = pos[i + 2] - o.z - o.dz * t, R = o.r0 + (o.r1 - o.r0) * t + pad, d = hypot(nx, ny, nz);
          if (d < R && d > 1e-5) { const k = R / d - 1; pos[i] += nx * k; pos[i + 1] += ny * k; pos[i + 2] += nz * k; }
        }
        if (pos[i + 1] < floor) pos[i + 1] = floor;
      }
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
  });
  return m;
}
