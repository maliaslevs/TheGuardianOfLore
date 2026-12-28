import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { realSize } from '@/lib/floorplanItems';
import { realHue, realShape } from '@/lib/landscape/realShapes';

// The ships that went down in the seas of the 3D map. They are put together from the same pieces that rooms are furnished with
// (room/decor/wreckPieces.js), many times as large where that is right, and lie where chance took them (landscape/seaFloor.js).
//   parts: [piece, metres along and across from the middle, how it is turned, how many times as large] · r: how much room it takes, metres
const Q = Math.PI / 2;
export const SHIPS = [
  { r: 19, deep: 13, fresh: false, often: 3, parts: [['wreck_bow', 9.5, 0, 0.06, 2.3], ['wreck_stern', -9.5, 1.5, -Q + 0.22, 2.1], ['wreck_mast', 0.5, 9, 0.5, 1.7], ['wreck_cannon', -1.5, -5.6, 0.8, 1.15], ['wreck_cannon', 3.2, 6, -0.5, 1.15], ['wreck_cargo', -3.4, 4.6, 1.2, 1.2], ['wreck_anchor', 17.5, 4.5, 0.4, 1.7], ['wreck_wheel', -5.5, 6.8, -0.7, 1], ['wreck_figurehead', 18, -3.5, 1.5, 1.05]] }, // a galleon, broken in two
  { r: 11, deep: 6, fresh: false, often: 3, parts: [['wreck_ribs', 0, 0, 0, 2.1], ['wreck_anchor', 8.8, 3.2, 0.7, 1.4], ['wreck_cargo', -3.5, 4.4, 0.3, 1.1], ['wreck_cannon', 3.4, -4.4, 2.6, 1.1]] }, // only her ribs are left
  { r: 7, deep: 5, fresh: false, often: 3, parts: [['amphora_heap', 0, 0, 0.2, 1.1], ['amphora_heap', 2.4, 1.2, 1.7, 1], ['amphora_heap', -2.3, 0.9, 2.9, 1.05], ['amphora_heap', 0.6, 2.7, 4.2, 0.95], ['wreck_ribs', 0.2, -2.4, 0.12, 1.05], ['wreck_anchor', -4.8, -1.4, 2.2, 1]] }, // a trader of long ago, with her jars
  { r: 4, deep: 3.5, fresh: true, often: 4, parts: [['wreck_boat', 0, 0, 0, 1.25], ['wreck_lantern', 2.6, 1.3, 0.4, 0.8]] },
  { r: 5, deep: 10, fresh: false, often: 1.4, parts: [['diving_bell', 0, 0, 0.3, 1.1], ['wreck_cargo', 2.7, 1, 0.8, 1], ['wreck_boat', -3, 1.8, 0.9, 1.2]] },
];
export const wreckHalf = (kind) => { const [w, d] = realSize(kind); return (w + d) / 4; }; // half as wide as one of them is, metres
export const WRECK_KINDS = [...new Set(SHIPS.flatMap((s) => s.parts.map((p) => p[0])))];
// one of them that fits where it is so deep, or null · r: chance
export const shipFor = (deep, fresh, r) => { const l = SHIPS.filter((s) => deep >= s.deep && (!fresh || s.fresh)); let k = r() * l.reduce((n, s) => n + s.often, 0); return l.find((s) => (k -= s.often) <= 0) || null; };
// one piece as it lies on the bed, in its colours, all in one · fine: as it is made for a room · null until the shapes have been fetched (loadShapes)
export function wreckShape(kind, fine) {
  const [w, d] = realSize(kind), real = realShape(kind, w, d, { wet: true, once: true, fine, most: fine ? 90000 : 12000 }) || realShape(kind, w, d, { wet: true, once: true }); if (!real) return null; const C = new THREE.Color();
  return mergeGeometries(real.list.map(({ part, geo }) => { const g = new THREE.BufferGeometry(), n = geo.attributes.position.count, p = geo.attributes.position, col = new Float32Array(n * 3); g.setAttribute('position', p); if (geo.attributes.normal) g.setAttribute('normal', geo.attributes.normal); else g.computeVertexNormals(); C.set(realHue(part, { kind }, 'castle')); for (let i = 0; i < n; i++) { const k = 0.6 + 0.4 * Math.min(1, Math.max(0, p.getY(i) * 1.4 + 0.25)); col.set([C.r * k, C.g * k, C.b * k], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; }));
}
