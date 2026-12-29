import * as THREE from 'three';
import { base44 } from '@/api/base44Client';
import { loadCharacterMesh } from '@/lib/character/loadCharacterMesh';

// An uploaded plant or fruit, ready to stand somewhere many times: its shapes, one high, standing on 0.
//   → { parts: [{ geo, mat }], tris, wide } once it is there · null while it is on its way · false when it can't be had
const made = new Map(), hearing = new Set();
export const hearModels = (f) => { hearing.add(f); return () => hearing.delete(f); };
export function ownModel(id, asset = null) {
  if (!id) return false; const m = made.get(id); if (m !== undefined) return m; made.set(id, null);
  (asset ? Promise.resolve(asset) : base44.entities.CharacterAsset.filter({ id }).then(([a]) => a)).then(async (a) => { if (!a?.file_uri) return false; return flatten((await loadCharacterMesh(a)).object); })
    .catch((err) => { console.warn('A plant of your own could not be loaded', err); return false; }).then((v) => { made.set(id, v); hearing.forEach((f) => f(id)); });
  return null;
}
function flatten(object) {
  object.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(object), size = box.getSize(new THREE.Vector3()), k = 1 / Math.max(1e-6, size.y), base = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2)), parts = []; let tris = 0;
  object.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry?.attributes.position) return; const geo = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(base, o.matrixWorld)); for (const n of ['skinIndex', 'skinWeight']) geo.deleteAttribute(n); geo.morphAttributes = {}; tris += (geo.index || geo.attributes.position).count / 3; parts.push({ geo, mat: o.material }); });
  return parts.length ? { parts, tris, wide: Math.max(size.x, size.z) * k } : false;
}
// a fruit nobody made a model for: round, or long when it comes out of the earth
export function plainFruit(what, hue) {
  const long = what === 'root', g = long ? new THREE.ConeGeometry(0.2, 1, 12) : new THREE.SphereGeometry(0.5, 16, 12); if (long) g.rotateX(Math.PI); g.translate(0, 0.5, 0);
  return { parts: [{ geo: g, mat: new THREE.MeshStandardMaterial({ color: hue, roughness: 0.55 }) }], tris: long ? 40 : 350, wide: long ? 0.4 : 1, plain: true };
}
export const freeFruit = (f) => { if (f?.plain) f.parts.forEach((p) => { p.geo.dispose(); p.mat.dispose(); }); };
