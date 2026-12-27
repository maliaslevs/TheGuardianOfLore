import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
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
  const a = { body: { height: 1, build: 1, torso: 1, head: 1, arms: 1, legs: 1, muscle: 0.35, fat: 0.25 }, shape: DEFAULT_SHAPE, pose: 'rest', joints: {} };
  const { group } = buildRig(a, () => '#d9c2a8');
  triggerDownload(await glb(group), 'guardian-reference-body.glb');
}

// The character as shown, as a .glb for Blender or 3D printing.
export async function downloadFigure(group, name) {
  if (!group) return;
  triggerDownload(await glb(group), `${safeName(name || 'character')}.glb`);
}
