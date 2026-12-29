import * as THREE from 'three';
import { mesh } from './mesh';
import { wornMaterial } from './body';

// Skirts, robes and capes. The cloth is worked out anew for every pose from
// where the body is: it goes with the legs, hangs as far as it can, and never
// passes through them or the ground.
//
//   rows, cols, round  the net; round: it goes all the way round
//   at(r, c)           where a point is on the standing body, [x, y, z] in the figure's space
//   from               the joint it hangs from
//   legs               goes with the legs (a skirt), or else only hangs (a cape)
//   trim               { color, hem, front }: a band of another colour, so many metres up from its end, and as wide to both sides of the middle of the front. With it, its end is turned in, and its folds are painted (without: a plain net)
//   pad                how far it stays off the body: what is worn over something else, further
const { hypot, max, min, sqrt } = Math, smooth = (t) => { const k = min(1, max(0, t)); return k * k * (3 - 2 * k); };
const V = () => new THREE.Vector3();

export function drape(rig, { rows, cols, round = true, at, from, legs = false, pad = 0.012, color, look = {}, trim = null }) {
  const N = rows * cols, all = N + (trim ? cols * 2 : 0), rest = new Float32Array(all * 3), pos = new Float32Array(all * 3), idx = [], geo = new THREE.BufferGeometry(), id = (r, c) => (r * cols + (c + cols) % cols) * 3, last = round ? cols : cols - 1;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) rest.set(at(r / (rows - 1), c / (round ? cols : cols - 1)), id(r, c));
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < last; c++) { const a = id(r, c) / 3, b = id(r, c + 1) / 3, d = id(r + 1, c) / 3, e = id(r + 1, c + 1) / 3; idx.push(a, d, b, b, d, e); }
  if (trim) for (let c = 0; c < last; c++) for (let r = rows - 1; r < rows + 1; r++) { const a = id(r, c) / 3, b = id(r, c + 1) / 3, d = id(r + 1, c) / 3, e = id(r + 1, c + 1) / 3; idx.push(a, d, b, b, d, e); } // (its end is turned in, so that it has some thickness)
  if (trim) for (let c = 0; c < cols; c++) { const e = id(rows - 1, c); for (let q = 0; q < 3; q++) { rest[id(rows, c) + q] = rest[e + q]; rest[id(rows + 1, c) + q] = rest[e + q] + (q === 1 ? 0.016 : 0); } }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
  const m = mesh(geo, color, { double: true, asIs: !!trim, ...look }); m.geometry = geo; m.frustumCulled = false; rig.group.add(m);
  if (trim) { // painted as what is worn close to the body is: a band at its end, and darker in its folds
    const main = new THREE.Color(color), other = new THREE.Color(trim.color || color), col = new Float32Array(all * 3), two = new Float32Array(all * 3), edge = new Float32Array(all * 2), low = rows - 1;
    for (let r = 0; r < rows + 2; r++) for (let c = 0; c < cols; c++) {
      const i = id(r, c), R = min(r, low), far = (n) => hypot(rest[id(R, c + n)], rest[id(R, c + n) + 2]), dent = round || (c > 2 && c < cols - 3) ? hypot(rest[i], rest[i + 2]) - (far(-3) + far(3)) / 2 : 0, tone = r < rows ? min(1.1, max(0.7, 1 + dent * 22)) : 0.7; let up = 0; for (let k = low; k > R; k--) up += hypot(rest[id(k, c)] - rest[id(k - 1, c)], rest[id(k, c) + 1] - rest[id(k - 1, c) + 1], rest[id(k, c) + 2] - rest[id(k - 1, c) + 2]);
      main.toArray(col, i); other.toArray(two, i); for (let q = 0; q < 3; q++) { col[i + q] *= tone; two[i + q] *= tone; }
      edge[(i / 3) * 2] = max((trim.hem || -1) - up, trim.front ? (rest[i + 2] > 0 ? trim.front - Math.abs(rest[i]) : -1) : -1); edge[(i / 3) * 2 + 1] = -1;
    }
    for (const [k, l, w] of [['color', col, 3], ['two', two, 3], ['three', two, 3], ['edge', edge, 2], ['rest', rest, 3]]) geo.setAttribute(k, new THREE.BufferAttribute(l, w));
    const { roughness: rough, metalness: metal } = m.material; m.material.dispose(); m.material = wornMaterial({ rough: metal ? rough : 0.86, metal, sewn: metal ? 0 : 0.72, hung: true, mail: !!look.mail }, { side: THREE.DoubleSide });
  }

  const gap = (a, b) => hypot(rest[a] - rest[b], rest[a + 1] - rest[b + 1], rest[a + 2] - rest[b + 2]), fall = [], side = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { fall.push(r ? gap(id(r, c), id(r - 1, c)) : 0); side.push(gap(id(r, c), id(r, c + 1))); }
  // how much of each point goes with the hips, the thighs and the shins
  const J = rig.rest, hip = J.upperLeg_L, knee = J.lowerLeg_L, wide = max(0.05, hip[0]), went = ['pelvis', 'upperLeg_R', 'lowerLeg_R', 'upperLeg_L', 'lowerLeg_L'], share = [];
  for (let i = 0; i < N * 3; i += 3) {
    const l = smooth((rest[i] / wide + 1) / 2), down = smooth((hip[1] - rest[i + 1] + 0.03) / 0.16), low = smooth((knee[1] - rest[i + 1] + 0.05) / 0.1);
    share.push([1 - down, (1 - l) * down * (1 - low), (1 - l) * down * low, l * down * (1 - low), l * down * low]);
  }
  const thick = legs ? 1.14 : 1; // (thighs and calves swell out past their bones' rods, and trousers go over them)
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
    // legs that swing out behind: points along them, [across, up, back]
    const kicks = []; if (!legs && U.y > 0.5) {
      const depth = (o, t) => -((o.x + o.dx * t) * face.x + (o.z + o.dz * t) * face.z), hips = rods[rig.bars.findIndex((b) => b.id === 'pelvis')], most = hips ? depth(hips, 0.5) + hips.r0 + 0.05 : Infinity;
      rods.forEach((o, n) => { const id = rig.bars[n].id; if (!/^(upperLeg|lowerLeg|foot)_/.test(id)) return; const off = pad + 0.034 + (id[0] === 'u' && rig.cloth?.length ? 0.05 : 0); for (let q = 0; q <= 4; q++) { const t = q / 4, r = o.r0 + (o.r1 - o.r0) * t + off, d = depth(o, t) + r; if (d > most) kicks.push({ d, r, y: o.y + o.dy * t, u: (o.x + o.dx * t) * face.z - (o.z + o.dz * t) * face.x }); } });
    }
    const plates = rods.map((_, n) => (!legs && trim && /^(chest|stomach|pelvis)$/.test(rig.bars[n].id) ? 0.02 : 0)); // (what is worn on the back stands out: armour, a belt)
    const boxes = new Float64Array(rods.length * 6); rods.forEach((o, n) => { const R = max(o.r0, o.r1) * thick + plates[n]; [[o.x, o.dx], [o.y, o.dy], [o.z, o.dz]].forEach(([p, d], q) => { boxes[n * 6 + q * 2] = p + min(0, d) - R; boxes[n * 6 + q * 2 + 1] = p + max(0, d) + R; }); });
    const pull = 0.16 * (0.25 + 0.75 * upright);
    for (let it = 0; it < 16; it++) {
      for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = id(r, c), u = id(r - 1, c), L = fall[r * cols + c]; // the way it would hang by itself
        T.set(rest[i] - rest[u], rest[i + 1] - rest[u + 1], rest[i + 2] - rest[u + 2]).applyQuaternion(turn); let x = pos[i] - pos[u], y = pos[i + 1] - pos[u + 1], z = pos[i + 2] - pos[u + 2];
        x += (T.x - x) * pull; y += (T.y - y) * pull; z += (T.z - z) * pull; const k = L / (sqrt(x * x + y * y + z * z) || 1); pos[i] = pos[u] + x * k; pos[i + 1] = pos[u + 1] + y * k; pos[i + 2] = pos[u + 2] + z * k;
      }
      for (let r = 1; r < rows; r++) for (let c = 0; c < last; c++) { // cloth folds, but does not stretch
        const a = id(r, c), b = id(r, c + 1), dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], most = side[r * cols + c] * 1.04, dd = dx * dx + dy * dy + dz * dz; if (dd <= most * most) continue; const d = sqrt(dd), k = ((d - most) / d) * 0.5;
        pos[a] += dx * k; pos[a + 1] += dy * k; pos[a + 2] += dz * k; pos[b] -= dx * k; pos[b + 1] -= dy * k; pos[b + 2] -= dz * k;
      }
      for (let i = cols * 3; i < N * 3; i += 3) { const off = pad + (trim && legs ? 0.016 * min(1, i / 3 / cols / (rows * 0.16)) : 0);
        for (let n = 0; n < boxes.length; n += 6) { // (most rods are nowhere near: a glance at the box round each is enough)
          const x = pos[i], y = pos[i + 1], z = pos[i + 2]; if (y < boxes[n + 2] - off || y > boxes[n + 3] + off || x < boxes[n] - off || x > boxes[n + 1] + off || z < boxes[n + 4] - off || z > boxes[n + 5] + off) continue;
          const o = rods[n / 6], t = min(1, max(0, ((x - o.x) * o.dx + (y - o.y) * o.dy + (z - o.z) * o.dz) / o.ll)), nx = x - o.x - o.dx * t, ny = y - o.y - o.dy * t, nz = z - o.z - o.dz * t, R = (o.r0 + (o.r1 - o.r0) * t) * thick + off + plates[n / 6], dd = nx * nx + ny * ny + nz * nz;
          if (dd < R * R && dd > 1e-10) { const k = R / sqrt(dd) - 1; pos[i] += nx * k; pos[i + 1] += ny * k; pos[i + 2] += nz * k; }
        }
        if (pos[i + 1] < floor) { if (!legs && trim) { const u = i - cols * 3, L = fall[i / 3], up = max(0, pos[u + 1] - floor), out = sqrt(max(0, L * L - up * up)), far = out + (pos[i] - pos[u]) * face.x + (pos[i + 2] - pos[u + 2]) * face.z; if (far > 0) { pos[i] -= face.x * far; pos[i + 2] -= face.z * far; } } pos[i + 1] = floor; } // (a cape spreads over the ground behind them)
      }
      if (kicks.length && it % 4 === 3) for (let i = cols * 3; i < N * 3; i += 3) { // a cape lies over a leg that swings back, like a tent over its pole
        const u = pos[i] * face.z - pos[i + 2] * face.x, d = -(pos[i] * face.x + pos[i + 2] * face.z); let need = d;
        for (const k of kicks) need = max(need, k.d - 1.3 * max(0, hypot(u - k.u, pos[i + 1] - k.y) - k.r));
        if (need > d) { pos[i] -= face.x * (need - d); pos[i + 2] -= face.z * (need - d); }
      }
    }
    const turnIn = () => { const n = geo.attributes.normal.array; for (let c = 0; c < cols; c++) { const e = id(rows - 1, c), u = id(rows - 2, c), a = id(rows, c), b = id(rows + 1, c), l = hypot(pos[u] - pos[e], pos[u + 1] - pos[e + 1], pos[u + 2] - pos[e + 2]) || 1; for (let q = 0; q < 3; q++) { pos[a + q] = pos[e + q] - n[u + q] * 0.0075; pos[b + q] = pos[a + q] + ((pos[u + q] - pos[e + q]) / l) * 0.02; } if (!legs) for (const k of [a, b]) pos[k + 1] = max(pos[k + 1], floor - 0.006); } };
    if (trim) { for (let i = N * 3; i < all * 3; i++) pos[i] = pos[id(rows - 1, (i / 3 | 0) % cols) + (i % 3)]; geo.computeVertexNormals(); turnIn(); }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
  });
  return m;
}
