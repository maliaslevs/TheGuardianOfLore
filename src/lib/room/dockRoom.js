import * as THREE from 'three';
import { DECK, isBerth, onPiles } from '@/lib/docks';
import { soft } from '@/lib/landscape/land';

// A dock you can stand on: what carries its decks, and the shore it is reached from. Metres; y = 0 is the top of the boards.
const FOOT = -DECK - 4, lerp = (a, b, t) => a + (b - a) * t, ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// The posts, beams or quay wall under one deck.   Q: a room, measured · k: what its materials begin with · beam: beamAt of planRoom
export function dressDeck(b, sh, Q, k, beam) {
  const { type, room } = Q, solid = !onPiles(room), pile = (x, z, r, top = -0.05) => b.add(`${k}|beam`, new THREE.CylinderGeometry(r, r * 1.12, top - FOOT, 10), { p: [x, (top + FOOT) / 2, z] });
  for (const loop of Q.loops) for (const wall of loop.walls) {
    const other = Q.roomOf(wall.he.twin?.face); if (other && !isBerth(type, other)) continue; const { len } = wall; if (len < 0.05) continue;
    for (const e of wall.segs) {
      const n = [e.n[0], 0, e.n[1]], out = [-e.n[0], 0, -e.n[1]], at = (P, off, y) => [P[0] - e.n[0] * off, y, P[1] - e.n[1] * off];
      if (solid) { sh.quad(`${k}|stone`, at(e.p, 0.3, FOOT), at(e.q, 0.3, FOOT), at(e.q, 0.3, -0.16), at(e.p, 0.3, -0.16), out); beam(b, `${k}|stone`, at(e.p, 0.12, -0.09), at(e.q, 0.12, -0.09), n, 0.17, 0.44, 0.015); continue; }
      beam(b, `${k}|trim`, at(e.p, 0.02, -0.2), at(e.q, 0.02, -0.2), n, 0.34, 0.12, 0.012); beam(b, `${k}|beam`, at(e.p, 0, -DECK + 0.36), at(e.q, 0, -DECK + 0.36), n, 0.14, 0.09, 0.01);
    }
    if (!solid) { const m = Math.max(1, Math.round(len / 2.4)); for (let i = 0; i <= m; i++) { const [x, z] = wall.at((len * i) / m, -0.02); pile(x, z, 0.12); } }
  }
  if (solid) return; const ring = Q.area.rings[0], xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), nx = Math.max(1, Math.round((x1 - x0) / 3.2)), nz = Math.max(1, Math.round((z1 - z0) / 3.2)), wide = x1 - x0 < z1 - z0;
  for (let i = 1; i < nx; i++) for (let j = 1; j < nz; j++) { const x = lerp(x0, x1, i / nx), z = lerp(z0, z1, j / nz); if (Q.area.inside(x, z)) pile(x, z, 0.11, -0.28); }
  const n = wide ? nz : nx; for (let i = 1; i < n; i++) { const v = lerp(wide ? z0 : x0, wide ? z1 : x1, i / n), at = (t) => (wide ? [lerp(x0, x1, t), v] : [v, lerp(z0, z1, t)]); let from = null; for (let s = 0; s <= 40; s++) { const on = Q.area.inside(...at(s / 40)); if (on && from === null) from = s / 40; if (from !== null && (!on || s === 40)) { const a = at(from), c = at(s / 40); if (Math.hypot(c[0] - a[0], c[1] - a[1]) > 0.4) beam(b, `${k}|beam`, [a[0], -0.16, a[1]], [c[0], -0.16, c[1]], wide ? [0, 0, 1] : [1, 0, 0], 0.2, 0.14, 0.01); from = null; } } }
}
// the underside of its boards
export const underside = (y = 0) => y - 0.045;

// Where one comes ashore: beyond the edges that have a way through to the outside.   rooms: measured, all on this floor
// → { p: [x, z] the middle of it, n: [x, z] the way inland } or null
export function landing(rooms) {
  const all = []; for (const Q of rooms) { if (isBerth(Q.type, Q.room)) continue; for (const loop of Q.loops) for (const wall of loop.walls) { if (Q.roomOf(wall.he.twin?.face)) continue; for (const g of wall.gaps) if (['door', 'double', 'arch', 'gate'].includes(g.kind)) { const u = (g.u0 + g.u1) / 2, n = wall.normal(u); all.push({ p: wall.at(u, 0), n: [-n[0], -n[1]], wide: g.u1 - g.u0 }); } } }
  if (!all.length) return null; const lead = all.sort((a, b) => b.wide - a.wide)[0], same = all.filter((g) => g.n[0] * lead.n[0] + g.n[1] * lead.n[1] > 0.7), sum = same.reduce((s, g) => [s[0] + g.n[0], s[1] + g.n[1]], [0, 0]), l = Math.hypot(...sum) || 1;
  return { p: [0, 1].map((i) => same.reduce((s, g) => s + g.p[i], 0) / same.length), n: [sum[0] / l, sum[1] / l], ends: same.map((g) => g.p) };
}
// The shore there: sand that rises out of the water, then grass.   seed: which shore
export function shoreOf({ p, n, ends }, seed = 3) {
  const side = [-n[1], n[0]], W = 130, D = 74, N = 104, M = 60, pos = [], col = [], idx = [], C = new THREE.Color(), sand = new THREE.Color('#d9c79c'), wet = new THREE.Color('#a8946c'), grass = new THREE.Color('#86a35c'), dark = new THREE.Color('#5f8246'), near = Math.min(0, ...ends.map((e) => (e[0] - p[0]) * n[0] + (e[1] - p[1]) * n[1]));
  const up = (a, o) => { // a: along the shore, o: inland
    const far = Math.max(0, Math.abs(a) - 16), bay = (soft(a * 0.03 + seed, 1.7) - 0.5) * far * 0.5 + far * far * 0.0035, x = o - near - bay, edge = ease(W, W - 34, Math.abs(a)) * ease(D, D - 26, o); // it bends away to both sides
    const beach = lerp(-DECK - 1.5, -0.05, ease(-3.2, 1.1, x)), hill = ease(4, 40, x) * (0.5 + soft(a * 0.035 + seed * 3, o * 0.05) * 3.4) + (soft(a * 0.21, o * 0.21 + seed) - 0.5) * 0.24 * ease(2, 8, x);
    return lerp(-DECK - 2.4, beach + hill, edge);
  };
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const s = (i / N) * 2 - 1, a = Math.sign(s) * Math.abs(s) ** 1.6 * W, o = -5 + (j / M) ** 1.5 * (D + 5), y = up(a, o); pos.push(p[0] + side[0] * a + n[0] * o, y, p[1] + side[1] * a + n[1] * o); const g = ease(0.12, 0.6, y + 0.1 + (soft(a * 0.4, o * 0.4) - 0.5) * 0.35), t = ease(3, 11, o - near); C.copy(wet).lerp(sand, ease(-DECK - 0.1, -DECK + 0.45, y)).lerp(grass.clone().lerp(dark, soft(a * 0.17 + 5, o * 0.17)), Math.max(g, t * 0.9)); col.push(C.r, C.g, C.b); if (i && j) { const q = j * (N + 1) + i; idx.push(q, q - 1, q - N - 2, q, q - N - 2, q - N - 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals(); const nor = geo.attributes.normal; let sum = 0; for (let i = 0; i < nor.count; i++) sum += nor.getY(i); if (sum < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; geo.setIndex(idx); geo.computeVertexNormals(); }
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); mesh.receiveShadow = true; mesh.name = 'shore'; mesh.userData.world = true; mesh.raycast = () => {};
  // bushes and tufts, thicker further in
  const spots = []; for (let i = 0; i < 900 && spots.length < 150; i++) { const a = (soft(i * 1.37 + seed, 3.1) - 0.5) * 2.6 * W * 0.7 + (((i * 0.618) % 1) - 0.5) * 60, o = 5 + ((i * 0.7548) % 1) ** 0.8 * 48, y = up(a, o); if (y < 0.05 || ends.some((e) => Math.abs((e[0] - p[0]) * side[0] + (e[1] - p[1]) * side[1] - a) < 3 && o < 40)) continue; spots.push([p[0] + side[0] * a + n[0] * o, y, p[1] + side[1] * a + n[1] * o, i]); }
  const leaf = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), spots.length * 3), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(); leaf.name = 'shore'; leaf.userData.world = true; leaf.castShadow = leaf.receiveShadow = true; leaf.raycast = () => {};
  spots.forEach(([x, y, z, i], s) => { const r = 0.35 + ((i * 0.37) % 1) * 0.9; for (let k = 0; k < 3; k++) { const t = i * 2.4 + k * 2.1; m4.compose(new THREE.Vector3(x + Math.cos(t) * r * 0.7, y + r * (0.35 + k * 0.12), z + Math.sin(t) * r * 0.7), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t), new THREE.Vector3(r, r * 0.8, r).multiplyScalar(1 - k * 0.16)); leaf.setMatrixAt(s * 3 + k, m4); leaf.setColorAt(s * 3 + k, C.set('#5f8a45').lerp(dark, (i * 0.73) % 1)); } });
  return { meshes: [mesh, leaf], at: up, dispose() { geo.dispose(); mesh.material.dispose(); leaf.geometry.dispose(); leaf.material.dispose(); leaf.dispose(); } };
}
