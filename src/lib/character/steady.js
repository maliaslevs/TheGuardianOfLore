import * as THREE from 'three';

// Bodies that bend, drawn without rounding: the graphics card counts in few digits, and on the 3D map a person is some hundred-thousandths of a unit high,
// far from its middle. So bones are given to it as they stand to the body, not to the world.
const A = new THREE.Matrix4(), M = new THREE.Matrix4(), KEPT = new THREE.Matrix4(), ONE = new THREE.Matrix4(), plain = THREE.SkinnedMesh.prototype.applyBoneTransform, up = THREE.Object3D.prototype.updateMatrixWorld;
// meshes: all that the skeleton bends
export function hold(skeleton, meshes) {
  if (skeleton.steady || !skeleton.bones[0]) return; skeleton.steady = true;
  skeleton.update = function update() {
    const { bones, boneInverses, boneMatrices, boneTexture } = this, root = bones[0].parent || bones[0], back = A.copy(root.matrixWorld).invert(); for (let i = 0; i < bones.length; i++) M.multiplyMatrices(back, bones[i]?.matrixWorld || ONE).multiply(boneInverses[i]).toArray(boneMatrices, i * 16);
    for (const m of meshes) m.bindMatrixInverse.copy(m.matrixWorld).invert().multiply(root.matrixWorld); if (boneTexture) boneTexture.needsUpdate = true;
  };
  // three.js puts this back to the world's way before every picture, and leaves update() out in the one after the shadows were drawn anew: so it is kept right here as well,
  // or hands and uploaded bodies would be at the figure's feet in that picture
  for (const m of meshes) m.updateMatrixWorld = function updateMatrixWorld(force) { up.call(this, force); const { bones } = skeleton, root = bones[0].parent || bones[0]; if (root !== this) root.updateWorldMatrix(true, false); this.bindMatrixInverse.copy(this.matrixWorld).invert().multiply(root.matrixWorld); };
  // (where a point of it is, for clicks and copies: counted in full, against the world as usual)
  for (const m of meshes) m.applyBoneTransform = function applyBoneTransform(i, v) { KEPT.copy(this.bindMatrixInverse); this.bindMatrixInverse.copy(this.matrixWorld).invert(); plain.call(this, i, v); this.bindMatrixInverse.copy(KEPT); return v; };
}
// every such body in there
export function steady(object) { const by = new Map(); object.traverse((m) => { if (m.isSkinnedMesh && m.skeleton) by.set(m.skeleton, [...(by.get(m.skeleton) || []), m]); }); by.forEach((meshes, s) => hold(s, meshes)); return object; }
