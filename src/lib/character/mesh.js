import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { chosen, finer, isPlain } from '@/lib/room/finer';
import { skinMaterial } from './skin';

export const METAL = { metal: 0.65, rough: 0.32 };

// A figure fills the picture, so its curves are drawn finely, and what has edges has them taken off (not on a phone or a slow computer).
const PERSON = { sag: 0.0004, most: 9, room: true }, AS_IS = new THREE.Matrix4();

// Creates a shadow-casting mesh flagged as part of the built-in figure.
export function mesh(geo, color, o = {}) {
  const mat = o.skin ? skinMaterial(color, { look: o.skin, thin: 0.02 }) : new THREE.MeshStandardMaterial({
    color,
    roughness: o.rough ?? 0.65,
    metalness: o.metal ?? 0,
    emissive: o.glow ? color : '#000000',
    emissiveIntensity: o.glow ? 0.9 : 0,
    side: o.double ? THREE.DoubleSide : THREE.FrontSide,
    flatShading: !!o.flat,
  });
  if (!o.flat && !o.asIs && !isPlain()) { const g = finer(geo, AS_IS, chosen(PERSON)); if (g !== geo) { geo.dispose(); geo = g.clone(); } } // (its own copy: it is thrown away with the figure)
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  m.userData.proc = true;
  return m;
}

export function place(obj, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  obj.position.set(x, y, z);
  obj.rotation.set(rx, ry, rz);
  return obj;
}

export const cyl = (r, h, color, o) => mesh(new THREE.CylinderGeometry(r, r, h, 12), color, o);
export const sphere = (r, color, o) => mesh(new THREE.SphereGeometry(r, 16, 12), color, o);
export const block = (x, y, z, soft = 0.12) => (isPlain() ? new THREE.BoxGeometry(x, y, z) : new RoundedBoxGeometry(x, y, z, soft > 0.2 ? 5 : 2, Math.min(x, y, z) * soft));
export const box = (x, y, z, color, o) => mesh(block(x, y, z), color, o);
export const cone = (r, h, color, o, seg = 12) => mesh(new THREE.ConeGeometry(r, h, seg), color, o);
export const capsule = (r, len, color, o) => mesh(new THREE.CapsuleGeometry(r, Math.max(0.01, len), 8, 20), color, o);

export function disposeProc(group) {
  group?.traverse((o) => {
    if (!o.userData.proc) return;
    if (!o.geometry.userData.kept) o.geometry.dispose(); // (some shapes are the same for everyone)
    o.material.dispose();
  });
}