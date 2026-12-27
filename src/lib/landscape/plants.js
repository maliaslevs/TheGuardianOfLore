import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LEAF, WOOD, clump, cone as tier, detail, frond, leaflit, limb, making, trunk as stem } from './plantKit';

// Small low-detail trees, drawn by the thousand. Each stands on
// y = 0 and is about 1 high; the colours are in the shape itself. PLANTS[kind](fine): true, 'mid' or false (see plantKit)
const paint = (g, hex, dark = 0.72) => {
  const geo = g.index ? g.toNonIndexed() : g, c = new THREE.Color(hex), p = geo.attributes.position, col = new Float32Array(p.count * 3);
  geo.computeBoundingBox(); const { min, max } = geo.boundingBox, h = max.y - min.y || 1;
  for (let i = 0; i < p.count; i++) { const k = dark + (1 - dark) * ((p.getY(i) - min.y) / h); col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.deleteAttribute('uv'); return geo;
};
const at = (g, x, y, z, rx = 0, rz = 0) => { g.rotateX(rx); g.rotateZ(rz); return g.translate(x, y, z); };
const own = (g, hex) => { const c = new THREE.Color(hex), col = g.attributes.color; for (let i = 0; i < col.count; i++) col.setXYZ(i, col.getX(i) * c.r, col.getY(i) * c.g, col.getZ(i) * c.b); g.userData.leaf = g.attributes.part?.getX(0) > 0.5; g.deleteAttribute('part'); return g; };
const trunk = (h = 0.35, r = 0.035, c = '#5b4632') => own(stem(h, r), c), ball = (r, x, y, z, c, sy = 1) => own(clump(r, x, y, z, sy), c), cone = (r, h, y, c) => own(tier(r, h, y), c), stick = (a, b, r0, r1, c, more = {}) => own(limb(a, b, r0, r1, { part: WOOD, ...more }), c);
const round = (c1, c2) => () => [trunk(), ball(0.27, 0, 0.6, 0, c1), ball(0.19, 0.17, 0.5, 0.06, c2), ball(0.18, -0.15, 0.53, -0.08, c2)];
const fir = (c, tip) => () => [trunk(0.2), cone(0.26, 0.42, 0.14, c), cone(0.2, 0.38, 0.36, c), cone(0.13, 0.34, 0.6, tip)];

const MADE = {
  oak: round('#4f7a37', '#5d8a40'), autumn: round('#c0702a', '#d39a3b'), blossom: round('#eeb0c8', '#f6cddb'), willow: round('#6c8650', '#5c7547'),
  pine: fir('#2f5a3c', '#3c6c48'), snowpine: fir('#5d7d70', '#eef4f8'),
  palm: () => [stick([0, 0, 0], [0.02, 0.4, 0], 0.032, 0.026, '#7a6247'), stick([0.02, 0.4, 0], [0.07, 0.8, 0.01], 0.026, 0.02, '#8a7050'), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => own(frond((i / 8) * Math.PI * 2, 0.4 + (i % 2) * 0.05, 0.06, 0, 0.13 + (i % 2) * 0.07, 0.3, LEAF, 5, null, true), i % 2 ? '#3f8a45' : '#4a984c').translate(0.07, 0.8, 0.01))],
  acacia: () => [trunk(0.55, 0.03, '#6d5638'), stick([0, 0.34, 0], [0.2, 0.62, 0.05], 0.016, 0.008, '#6d5638'), stick([0, 0.34, 0], [-0.19, 0.62, -0.04], 0.016, 0.008, '#6d5638'), ball(0.36, 0, 0.66, 0, '#7f8a3f', 0.32)],
  bamboo: () => [[0, 0], [0.1, 0.07], [-0.09, 0.05], [0.03, -0.1]].flatMap(([x, z], i) => [stick([x, 0, z], [x, 0.9, z], 0.02, 0.016, '#8fae4b'), ball(0.13, x, 0.86 - i * 0.05, z, '#7fae42')]),
  bush: () => [ball(0.2, 0, 0.13, 0, '#76804a', 0.8), ball(0.14, 0.17, 0.1, 0.05, '#858c52', 0.8)],
  cactus: () => [stick([0, 0, 0], [0, 0.6, 0], 0.055, 0.05, '#5f8a55', { sides: 8, end: true, ribs: 12 }), stick([0, 0.28, 0], [0.11, 0.3, 0], 0.028, 0.028, '#5f8a55'), stick([0.11, 0.28, 0], [0.11, 0.5, 0], 0.03, 0.027, '#5f8a55', { end: true, ribs: 9 })],
  dead: () => [trunk(0.62, 0.035, '#5a5149'), stick([0, 0.46, 0], [0.24, 0.72, 0], 0.018, 0.006, '#5a5149'), stick([0, 0.4, 0], [-0.22, 0.62, 0.05], 0.018, 0.006, '#5a5149'), stick([0, 0.58, 0], [0.05, 0.84, -0.06], 0.018, 0.005, '#5a5149')],
  mushroom: () => [trunk(0.5, 0.06, '#e3d8c5'), paint(at(new THREE.SphereGeometry(0.3, detail.fine ? 26 : 10, detail.fine ? 10 : 5, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0.46, 0), '#b8519a', 0.7)],
};
// (which corners are leaves is kept beside the shape, for `yearLook`)
const leaves = (list) => { const g = mergeGeometries(list), leaf = new Uint8Array(g.attributes.position.count); let at = 0; for (const q of list) { const n = q.attributes.position.count; if (q.userData.leaf) leaf.fill(1, at, at + n); at += n; } g.userData = { leaf }; return g; };
export const PLANTS = Object.fromEntries(Object.entries(MADE).map(([k, make]) => [k, (fine = false) => leaves(making(fine, make))]));

// places: [{ x, y, z, s, turn, tint? }] → one mesh for them all
export function scatter(geo, places, material) {
  const mesh = new THREE.InstancedMesh(geo, material, places.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  places.forEach((p, i) => { q.setFromAxisAngle(Y, p.turn || 0); m.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.s, p.s * (p.tall || 1), p.s)); mesh.setMatrixAt(i, m); mesh.setColorAt(i, col.setScalar(p.tint ?? 1)); });
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}
// `outdoors`: lit by the sun and sky alone, not by a room's own reflections
export const plantMaterial = (outdoors = false) => leaflit(outdoors ? new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));