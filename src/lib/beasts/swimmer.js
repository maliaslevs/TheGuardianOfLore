import * as THREE from 'three';
import { makeBeast } from './workshop';
import { slimBeast } from './spec';

// A made creature as the living waters want a body: 1 long with its head to +z and its middle at the middle, in one piece (compare lib/sea/looks.js).
const kept = new Map(), KEEP = 12;
export function swimmerOf(spec) {
  const key = `beast|${JSON.stringify(slimBeast(spec))}`; if (kept.has(key)) return kept.get(key);
  const p = makeBeast(spec, { fine: 0.4, shells: 0 }).then((b) => {
    const s = b.mesh.geometry, geometry = new THREE.BufferGeometry(), n = s.attributes.position.count; for (const k of ['position', 'normal', 'color']) geometry.setAttribute(k, s.attributes[k].clone()); geometry.setIndex(s.index.clone());
    geometry.computeBoundingBox(); const c = geometry.boundingBox.getCenter(new THREE.Vector3()), z = geometry.boundingBox.getSize(new THREE.Vector3()), k = 1 / Math.max(1e-6, z.z); geometry.translate(-c.x, -c.y, -c.z); geometry.scale(k, k, k);
    geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); geometry.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); geometry.setAttribute('shine', new THREE.BufferAttribute(new Float32Array(n).fill(0.5), 1)); geometry.computeBoundingSphere(); geometry.computeBoundingBox();
    const out = { key, geometry, materials: [new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })], heavy: Math.round(b.heavy), tall: z.y * k, wide: z.x * k, hues: [], turn: [0, 0, 0] }; b.free(); return out;
  });
  p.catch(() => kept.delete(key)); if (kept.size >= KEEP) kept.delete(kept.keys().next().value); kept.set(key, p); return p;
}
