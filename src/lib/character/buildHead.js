import * as THREE from 'three';
import { byDetail } from '@/lib/detailSetting';
import { place, cone } from './mesh';
import { wearHair } from './face';

const SIDES = [-1, 1];

// Ears, hair, facial hair and horns, all relative to a head of radius R (dims: its size).
// face: false is for a head from a part file, which has a face of its own.
export function buildHeadDetails(g, a, R, dims, { face = true } = {}) {
  wearHair(g, a, dims, { face, covered: ['helmet', 'horned_helm'].includes(a.headgear), hooded: a.headgear === 'hood' });
  if (a.ears === 'beast') SIDES.forEach((s) => g.add(place(cone(R * 0.25, R * 0.5, a.hairColor, { flat: true }, 4), s * R * 0.5, R * 0.95, -R * 0.05, 0, 0, -s * 0.35)));
  buildHorns(g, a, R);
}

// A horn along a line of points: thick at its root, ringed, and pointed
export function horn(points, r0, color, { rings = 9, size = 1, twist = 0 } = {}) {
  const P = points.map((p) => new THREE.Vector3(...p)), root = P[0].clone(); P.forEach((p) => p.sub(root).multiplyScalar(size).add(root)); const line = new THREE.CatmullRomCurve3(P), N = byDetail(18, 44, 60), M = byDetail(8, 14, 18), fr = line.computeFrenetFrames(N), pos = [], col = [], idx = [], c = new THREE.Color(color), at = new THREE.Vector3();
  for (let i = 0; i <= N; i++) { const t = i / N, u = t * rings, ridge = 1 + 0.085 * (1 - t) * Math.sin(u * Math.PI * 2) ** 3; line.getPointAt(t, at); for (let k = 0; k <= M; k++) { const a = (k / M) * Math.PI * 2, r = r0 * size ** 0.5 * (1 - t ** 1.6) ** 0.9 * (twist ? 1 + 0.12 * Math.sin(a * 2 + t * twist) : ridge) + 0.0002, x = Math.cos(a) * r, y = Math.sin(a) * r, n = fr.normals[i], b = fr.binormals[i]; pos.push(at.x + n.x * x + b.x * y, at.y + n.y * x + b.y * y, at.z + n.z * x + b.z * y); const shade = (0.62 + 0.42 * t) * (0.93 + 0.07 * ridge); col.push(c.r * shade, c.g * shade, c.b * shade); } }
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * (M + 1) + k, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.userData.ownMat = true; return m;
}

const HORN = { // [points beside the middle, how thick, rings], as parts of the head's size
  nubs: [[[0.34, 0.66, 0.4], [0.38, 0.9, 0.46], [0.4, 1.06, 0.44]], 0.13, 3],
  spikes: [[[0.36, 0.7, 0.2], [0.46, 1.08, -0.02], [0.52, 1.34, -0.42], [0.54, 1.46, -0.8]], 0.13, 10],
  ram: [[[0.4, 0.62, 0.22], [0.74, 0.86, -0.02], [1.02, 0.6, -0.36], [1.06, 0.08, -0.38], [1.04, -0.2, 0.02], [1.12, 0.02, 0.36], [1.26, 0.24, 0.3]], 0.2, 16],
  demon: [[[0.38, 0.62, 0.36], [0.56, 0.98, 0.34], [0.86, 1.26, 0.04], [1.0, 1.6, -0.3], [0.9, 1.98, -0.42]], 0.16, 12],
};
function buildHorns(g, a, R) {
  const size = a.traits?.horns ?? 1, H = HORN[a.horns], scaled = (l, s) => l.map(([x, y, z]) => [x * R * s, y * R, z * R]);
  if (H) SIDES.forEach((s) => g.add(horn(scaled(H[0], s), H[1] * R, a.hornColor, { rings: H[2], size })));
  if (a.horns === 'unicorn') g.add(horn(scaled([[0, 0.55, 0.72], [0, 0.95, 1.0], [0, 1.6, 1.42]], 1), R * 0.1, a.hornColor, { size, twist: 26 }));
}
