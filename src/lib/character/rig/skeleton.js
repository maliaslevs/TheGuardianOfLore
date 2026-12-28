// The character rig: a skeleton of joints, each carrying one body part.
//
// Conventions (shared by the built-in parts, part files, poses and uploaded models):
//  - Metres, Y up, the figure faces +Z and stands with its feet on y = 0.
//  - The character's right side is −X, its left side +X. Side suffixes: _R, _L.
//  - Rest pose: arms hanging straight down beside the body, legs straight,
//    palms facing the thighs, feet pointing forward. Poses rotate joints away from it.
//  - A part runs from its joint along the bone's `axis`: 'y+' up (the trunk,
//    neck and head), 'y-' down (arms and legs) or 'z+' forward (feet).
//    The part's width is its X size and its depth the remaining axis.
//  - Joint rotations are angles [x, y, z] in radians, applied in the joint's
//    own frame (which at rest is lined up with the world): first the twist
//    about the bone itself (y), then out to the side (z), then forward or back
//    (x). The pelvis carries the whole body, so its turn (y) comes last.
//
// Every bone here is a body part you can resize. Fingers are not in this list:
// a pose holds them as a hand shape (see pose.js).

// Reference sizes at 100%: length along the axis, width (X) and depth.
// `limits` are the joint's range in radians per axis.
const B = (id, label, parent, axis, len, width, depth, limits, extra = {}) => ({ id, label, parent, axis, len, width, depth, limits, ...extra });
const deg = (d) => (d * Math.PI) / 180;
const L = (x0, x1, y0, y1, z0, z1) => ({ x: [deg(x0), deg(x1)], y: [deg(y0), deg(y1)], z: [deg(z0), deg(z1)] });

const CENTRE = [
  B('pelvis', 'Pelvis', null, 'y+', 0.16, 0.34, 0.22, L(-180, 180, -180, 180, -180, 180)),
  B('stomach', 'Stomach', 'pelvis', 'y+', 0.2, 0.3, 0.2, L(-40, 70, -40, 40, -35, 35)),
  B('chest', 'Chest', 'stomach', 'y+', 0.28, 0.36, 0.22, L(-25, 40, -35, 35, -25, 25)),
  B('neck', 'Neck', 'chest', 'y+', 0.09, 0.1, 0.1, L(-40, 50, -70, 70, -35, 35)),
  B('head', 'Head', 'neck', 'y+', 0.25, 0.22, 0.24, L(-35, 35, -60, 60, -30, 30)),
];

// One side of a limb; `s` is −1 for right, +1 for left (mirrors the limits).
function limb(sideKey, s) {
  const m = (lim) => (s > 0 ? lim : { x: lim.x, y: [-lim.y[1], -lim.y[0]], z: [-lim.z[1], -lim.z[0]] });
  return [
    B(`upperArm_${sideKey}`, 'Upper arm', 'chest', 'y-', 0.3, 0.095, 0.095, m(L(-180, 60, -90, 90, -50, 180)), { side: sideKey, limb: 'arm' }),
    B(`lowerArm_${sideKey}`, 'Lower arm', `upperArm_${sideKey}`, 'y-', 0.26, 0.08, 0.08, m(L(-150, 0, -90, 90, 0, 0)), { side: sideKey, limb: 'arm' }),
    B(`hand_${sideKey}`, 'Hand', `lowerArm_${sideKey}`, 'y-', 0.18, 0.085, 0.035, m(L(-35, 35, 0, 0, -80, 80)), { side: sideKey, limb: 'arm' }),
    B(`upperLeg_${sideKey}`, 'Upper leg', 'pelvis', 'y-', 0.43, 0.14, 0.14, m(L(-140, 45, -45, 85, -35, 90)), { side: sideKey, limb: 'leg' }),
    B(`lowerLeg_${sideKey}`, 'Lower leg', `upperLeg_${sideKey}`, 'y-', 0.41, 0.105, 0.105, m(L(0, 150, -10, 10, 0, 0)), { side: sideKey, limb: 'leg' }),
    B(`foot_${sideKey}`, 'Foot', `lowerLeg_${sideKey}`, 'z+', 0.24, 0.095, 0.07, m(L(-35, 65, -25, 25, -25, 25)), { side: sideKey, limb: 'leg' }),
  ];
}

export const BONES = [...CENTRE, ...limb('R', -1), ...limb('L', 1)];
export const BONE = Object.fromEntries(BONES.map((b) => [b.id, b]));
export const sideOf = (id) => (id.endsWith('_R') ? 'R' : id.endsWith('_L') ? 'L' : null);
export const baseOf = (id) => id.replace(/_[RL]$/, '');
export const mirrorId = (id) => (id.endsWith('_R') ? id.replace(/_R$/, '_L') : id.endsWith('_L') ? id.replace(/_L$/, '_R') : id);
export const orderOf = (id) => (id === 'pelvis' ? 'YXZ' : 'XZY'); // (three.js names the last one applied first)
export const sideSign = (id) => (sideOf(id) === 'R' ? -1 : sideOf(id) === 'L' ? 1 : 0);

// The body parts as the creator lists them (one entry per pair of sides).
export const PART_GROUPS = [
  { id: 'trunk', label: 'Head & body', parts: ['head', 'neck', 'chest', 'stomach', 'pelvis'] },
  { id: 'arm', label: 'Arms', parts: ['upperArm', 'lowerArm', 'hand'] },
  { id: 'leg', label: 'Legs', parts: ['upperLeg', 'lowerLeg', 'foot'] },
];
export const PART_LABEL = Object.fromEntries(BONES.map((b) => [baseOf(b.id), b.label]));
export const isPaired = (base) => !!BONE[`${base}_L`];

// Where a joint sits in its parent's frame, from the parent's and its own
// current sizes (so lengthening a part moves everything below it, and
// widening the chest moves the shoulders out, without stretching them).
export function jointOffset(bone, parentDims, dims) {
  const s = sideSign(bone.id);
  const p = parentDims;
  switch (baseOf(bone.id)) {
    case 'pelvis': return [0, 0, 0]; // placed by the rig so the feet touch the ground
    case 'stomach': case 'chest': case 'neck': return [0, p.len, 0];
    case 'head': return [0, p.len * 0.85, 0];
    case 'upperArm': return [s * (p.width / 2 + dims.width * 0.3), p.len - dims.width * 0.55, 0];
    case 'upperLeg': return [s * (p.width / 2 - dims.width / 2 - 0.005), p.len * 0.05, 0];
    case 'lowerArm': case 'hand': case 'lowerLeg': return [0, -p.len, 0];
    case 'foot': return [0, -p.len, -dims.len * 0.2];
    default: return [0, 0, 0];
  }
}

// The point a part file's piece is measured from: the joint in the rest pose
// of the reference body (all parts at 100%).
// held: joints a part from a model says itself where they are, { boneId: [x, y, z] from the joint above it }
export function restJoints(dimsOf = (b) => ({ len: b.len, width: b.width, depth: b.depth }), held = {}) {
  const out = {};
  const footHeight = dimsOf(BONE.foot_L).depth;
  const legRun = (side) => {
    const ul = dimsOf(BONE[`upperLeg_${side}`]), ll = dimsOf(BONE[`lowerLeg_${side}`]);
    return ul.len + ll.len + footHeight - (held[`upperLeg_${side}`] || jointOffset(BONE[`upperLeg_${side}`], dimsOf(BONE.pelvis), ul))[1];
  };
  const pelvisY = Math.max(legRun('L'), legRun('R'));
  for (const b of BONES) {
    if (!b.parent) { out[b.id] = [0, pelvisY, 0]; continue; }
    const o = held[b.id] || jointOffset(b, dimsOf(BONE[b.parent]), dimsOf(b));
    const p = out[b.parent];
    out[b.id] = [p[0] + o[0], p[1] + o[1], p[2] + o[2]];
  }
  return out;
}
