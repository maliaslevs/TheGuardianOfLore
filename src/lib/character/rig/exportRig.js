import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { triggerDownload, safeName } from '@/lib/worldExport';
import { buildRig } from './buildRig';
import { DEFAULT_SHAPE } from './bodyShape';

async function glb(object) {
  const data = await new GLTFExporter().parseAsync(object, { binary: true });
  return new Blob([data], { type: 'model/gltf-binary' });
}

// The reference body to model part files against: every part at 100% in the
// rest pose, each a separate object named after its part (upperArm_L, foot_R…).
// Model a replacement in place over a part, give it the same name, and save
// the parts together (or one per file) as .glb.
export async function downloadReferenceBody() {
  const a = { body: { height: 1, build: 1, torso: 1, head: 1, arms: 1, legs: 1, muscle: 0.35, fat: 0.25 }, shape: DEFAULT_SHAPE };
  const { group } = buildRig(a, () => '#d9c2a8', {}, { plain: true });
  triggerDownload(await glb(group), 'guardian-reference-body.glb');
}

// A copy with everything as solid shapes in the pose it is in: skin that is
// moved by bones is shown at rest by many programs, and by 3D printers.
export function asPosed(group) {
  group.updateMatrixWorld(true); const copy = clone(group), from = [], to = []; group.traverse((o) => from.push(o)); copy.traverse((o) => to.push(o)); const v = new THREE.Vector3();
  from.forEach((m, i) => {
    if (!m.isSkinnedMesh) return; const g = new THREE.BufferGeometry(), p = m.geometry.attributes.position, out = new Float32Array(p.count * 3); m.skeleton.update();
    for (let j = 0; j < p.count; j++) { v.fromBufferAttribute(p, j); m.applyBoneTransform(j, v); v.toArray(out, j * 3); }
    g.setAttribute('position', new THREE.BufferAttribute(out, 3)); for (const k of ['uv', 'uv1', 'color']) if (m.geometry.attributes[k]) g.setAttribute(k, m.geometry.attributes[k]); const G = m.geometry.attributes; if (G.edge) { const c = new Float32Array(p.count * 3); for (let j = 0; j < p.count; j++) for (let k = 0; k < 3; k++) c[j * 3 + k] = (G.edge.getX(j) > 0 ? G.two : G.edge.getY(j) > 0 ? G.three : G.color).array[j * 3 + k]; g.setAttribute('color', new THREE.BufferAttribute(c, 3)); } // (bands and soles)
    if (m.geometry.index) g.setIndex(m.geometry.index); g.computeVertexNormals();
    const s = new THREE.Mesh(g, m.material), c = to[i]; s.name = m.name; s.visible = m.visible; s.position.copy(c.position); s.quaternion.copy(c.quaternion); s.scale.copy(c.scale); c.parent.add(s); c.parent.remove(c);
  });
  return copy;
}

// The character as shown, as a .glb for Blender or 3D printing.
export async function downloadFigure(group, name) {
  if (!group) return; const solid = asPosed(group), fine = []; solid.traverse((o) => { if (o.userData.screenOnly) fine.push(o); }); fine.forEach((o) => o.removeFromParent()); // (down on the skin is too fine for a file)
  triggerDownload(await glb(solid), `${safeName(name || 'character')}.glb`);
}
