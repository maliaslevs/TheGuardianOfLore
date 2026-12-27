import * as THREE from 'three';

// "What does this line touch first?", answered quickly: the triangles of a set of
// shapes sorted into boxes within boxes, so only the few near the line are looked at.
//   createTree(meshes, inside?) → { cast(origin, direction, far) → { d, p, n } | null }
// With `inside` (an object the shapes belong to) everything is in that object's own space.
const LEAF = 6, v = new THREE.Vector3(), M = new THREE.Matrix4(), I = new THREE.Matrix4(), stack = new Int32Array(256);
const cube = new THREE.BoxGeometry(1, 1, 1), bare = new THREE.BufferGeometry(), shapeOf = (m) => ({ box: cube, none: bare })[m.userData.outline] || m.geometry; // (books by the hundred count as plain blocks: see bookArt.js)
const trisOf = (m) => { const g = shapeOf(m), all = g.index ? g.index.count : g.attributes.position?.count || 0, r = g.drawRange; return Math.max(0, Math.floor((Math.min(all, r.start + r.count) - r.start) / 3)); };

export function createTree(meshes, inside) {
  const back = inside ? inside.matrixWorld.clone().invert() : null, copies = (m) => (m.isInstancedMesh ? m.count : 1);
  const n = meshes.reduce((a, m) => a + trisOf(m) * copies(m), 0), T = new Float32Array(n * 9), side = new Int8Array(n), idx = new Uint32Array(n), mid = new Float32Array(n * 3);
  let t = 0;
  for (const m of meshes) {
    const g = shapeOf(m), count = trisOf(m), s = [].concat(m.material)[0]?.side, face = s === THREE.DoubleSide ? 0 : s === THREE.BackSide ? -1 : 1, from = g.drawRange.start, posed = m.isSkinnedMesh || g.morphAttributes.position?.length;
    for (let c = 0; c < copies(m); c++) {
      M.copy(m.matrixWorld); if (m.isInstancedMesh) { m.getMatrixAt(c, I); M.multiply(I); } if (back) M.premultiply(back); const flip = M.determinant() < 0 ? -1 : 1;
      for (let i = 0; i < count; i++, t++) {
        for (let k = 0; k < 3; k++) { const j = g.index ? g.index.getX(from + i * 3 + k) : from + i * 3 + k; if (posed) m.getVertexPosition(j, v); else v.fromBufferAttribute(g.attributes.position, j); v.applyMatrix4(M); T[t * 9 + k * 3] = v.x; T[t * 9 + k * 3 + 1] = v.y; T[t * 9 + k * 3 + 2] = v.z; }
        side[t] = face * flip; idx[t] = t; for (let a = 0; a < 3; a++) mid[t * 3 + a] = (T[t * 9 + a] + T[t * 9 + 3 + a] + T[t * 9 + 6 + a]) / 3;
      }
    }
  }
  const size = Math.max(1, n * 2), box = new Float32Array(size * 6), info = new Int32Array(size * 2), todo = [0, 0, n], lo = [0, 0, 0], hi = [0, 0, 0]; let used = 1; // info: first child or first triangle, how many triangles
  while (todo.length) {
    const e = todo.pop(), s = todo.pop(), at = todo.pop(), B = at * 6; for (let a = 0; a < 3; a++) { box[B + a] = lo[a] = Infinity; box[B + 3 + a] = hi[a] = -Infinity; }
    for (let i = s; i < e; i++) { const q = idx[i]; for (let a = 0; a < 3; a++) { for (let k = 0; k < 9; k += 3) { const x = T[q * 9 + k + a]; if (x < box[B + a]) box[B + a] = x; if (x > box[B + 3 + a]) box[B + 3 + a] = x; } const x = mid[q * 3 + a]; if (x < lo[a]) lo[a] = x; if (x > hi[a]) hi[a] = x; } }
    if (e - s <= LEAF) { info[at * 2] = s; info[at * 2 + 1] = e - s; continue; }
    let a = 0; if (hi[1] - lo[1] > hi[a] - lo[a]) a = 1; if (hi[2] - lo[2] > hi[a] - lo[a]) a = 2; const cut = (lo[a] + hi[a]) / 2; let i = s, j = e - 1;
    while (i <= j) { if (mid[idx[i] * 3 + a] < cut) i++; else { const q = idx[i]; idx[i] = idx[j]; idx[j--] = q; } } if (i === s || i === e) i = (s + e) >> 1;
    info[at * 2] = used; todo.push(used, s, i, used + 1, i, e); used += 2;
  }

  const enter = (at, o, r, far) => { let near = 0, end = far; const B = at * 6; for (let a = 0; a < 3; a++) { let p = (box[B + a] - o[a]) * r[a], q = (box[B + 3 + a] - o[a]) * r[a]; if (p > q) { const x = p; p = q; q = x; } if (p > near) near = p; if (q < end) end = q; if (near > end) return Infinity; } return near; };
  const o = [0, 0, 0], d = [0, 0, 0], r = [0, 0, 0];
  return {
    cast(from, dir, far = Infinity) {
      if (!n) return null; from.toArray(o); dir.toArray(d); for (let a = 0; a < 3; a++) r[a] = 1 / (d[a] || 1e-12);
      let best = far, hit = -1, top = 0; if (enter(0, o, r, best) === Infinity) return null; stack[top++] = 0;
      while (top) {
        const at = stack[--top], many = info[at * 2 + 1], first = info[at * 2]; if (enter(at, o, r, best) === Infinity) continue;
        if (!many) { const p = enter(first, o, r, best), q = enter(first + 1, o, r, best), near = p <= q ? first : first + 1; if (Math.max(p, q) < Infinity) stack[top++] = near === first ? first + 1 : first; if (Math.min(p, q) < Infinity) stack[top++] = near; continue; }
        for (let i = first; i < first + many; i++) {
          const k = idx[i], b = k * 9, ax = T[b], ay = T[b + 1], az = T[b + 2], e1x = T[b + 3] - ax, e1y = T[b + 4] - ay, e1z = T[b + 5] - az, e2x = T[b + 6] - ax, e2y = T[b + 7] - ay, e2z = T[b + 8] - az;
          const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz; if (!det || det * side[k] < 0) continue; // seen from its back
          const f = 1 / det, sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * px + sy * py + sz * pz) * f; if (u < -1e-6 || u > 1.000001) continue;
          const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = (d[0] * qx + d[1] * qy + d[2] * qz) * f; if (w < -1e-6 || u + w > 1.000001) continue;
          const l = (e2x * qx + e2y * qy + e2z * qz) * f; if (l >= 0 && l < best) { best = l; hit = k; }
        }
      }
      if (hit < 0) return null; const b = hit * 9, A = new THREE.Vector3().fromArray(T, b), N = new THREE.Vector3().fromArray(T, b + 3).sub(A).cross(new THREE.Vector3().fromArray(T, b + 6).sub(A)).normalize(); if (N.dot(dir) > 0) N.negate();
      return { d: best, p: from.clone().addScaledVector(dir, best), n: N };
    },
  };
}
