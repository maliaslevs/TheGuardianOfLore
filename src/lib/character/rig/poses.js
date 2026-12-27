import { BONE } from './skeleton';

// Poses are joint rotations away from the rest pose: { boneId: [x, y, z] } in
// radians (see skeleton.js). A character's pose is its named preset with its
// own joint rotations on top (a.joints, which the poser will write), each
// kept within the joint's limits.
//
// Arm rotations: negative x swings an arm forward; z swings it out to the side
// (negative for the right arm, positive for the left).

const arms = ([rx, rz], [lx, lz]) => ({ upperArm_R: [rx, 0, rz], upperArm_L: [lx, 0, lz] });
const legs = (spread) => ({ upperLeg_R: [0, 0, -spread], upperLeg_L: [0, 0, spread] });

export const POSE_PRESETS = {
  rest: {},
  idle: { ...arms([0, -0.12], [0, 0.12]), ...legs(0.03), lowerArm_R: [-0.08, 0, 0], lowerArm_L: [-0.08, 0, 0] },
  ready: { ...arms([-0.9, -0.15], [-0.5, 0.2]), ...legs(0.1), lowerArm_R: [-0.5, 0, 0], lowerArm_L: [-0.7, 0, 0] },
  heroic: { ...arms([-1.9, -0.3], [-0.35, 0.35]), ...legs(0.14), lowerArm_L: [-0.3, 0, 0], head: [-0.08, 0, 0] },
  cast: { ...arms([-1.35, 0.25], [-1.35, -0.25]), ...legs(0.07), lowerArm_R: [-0.2, 0, 0], lowerArm_L: [-0.2, 0, 0] },
};

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

export function clampToLimits(boneId, [x, y, z]) {
  const lim = BONE[boneId]?.limits;
  if (!lim) return [x, y, z];
  return [clamp(x, lim.x), clamp(y, lim.y), clamp(z, lim.z)];
}

// The rotation of every posed joint for an appearance.
export function jointRotations(a) {
  const out = { ...(POSE_PRESETS[a.pose] || POSE_PRESETS.idle) };
  for (const [id, r] of Object.entries(a.joints || {})) if (BONE[id] && Array.isArray(r)) out[id] = r;
  for (const id of Object.keys(out)) out[id] = clampToLimits(id, out[id]);
  return out;
}
