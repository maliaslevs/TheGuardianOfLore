import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadCharacterMesh } from './loadCharacterMesh';

// Default size (in figure units) a model is scaled to for each attachment slot.
const SLOT_SIZE = { body: 1.8, head: 0.4, rightHand: 0.7, leftHand: 0.7, back: 0.8, chest: 0.4, waist: 0.5 };
const rad = THREE.MathUtils.degToRad;

export async function attachCustom(item, asset) {
  const { object, maxDim } = await loadCharacterMesh(asset);
  const o = clone(object);
  o.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = true;
    if (item.color) m.material = new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.6 });
  });
  const holder = new THREE.Group();
  holder.add(o);
  holder.rotation.set(rad(item.rotX || 0), rad(item.rotY || 0), 0);
  holder.scale.setScalar(((SLOT_SIZE[item.slot] || 0.5) * (item.scale || 1)) / maxDim);
  if (item.slot === 'body') {
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(holder);
    holder.position.y = -box.min.y;
  }
  holder.position.y += item.offsetY || 0;
  return holder;
}