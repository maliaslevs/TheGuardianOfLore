import * as THREE from 'three';
import { BONES, BONE, jointOffset, restJoints, baseOf } from './skeleton';
import { allPartDims } from './bodyShape';
import { procPart } from './procParts';
import { pieceFor, fitPiece } from './partKits';
import { jointRotations } from './poses';

// Builds the jointed body: one group per joint (named "joint:<boneId>",
// rotated by the pose) holding its body part (named "<boneId>") and its child
// joints. Returns the root, the joints (for the poser), the parts (for
// picking), the outfit sockets and the body's measurements.
//
// kits: { kitId: loaded kit } for the part files in use; a part whose file
// isn't loaded (or has no piece for it) uses the built-in part.
export function buildRig(a, colorOf, kits = {}) {
  const dims = allPartDims(a);
  const rest = restJoints((b) => dims[b.id]);
  const rot = jointRotations(a);
  const root = new THREE.Group();
  const joints = {}, parts = {}, fromFile = {};

  for (const bone of BONES) {
    const j = new THREE.Group();
    j.name = `joint:${bone.id}`;
    if (bone.parent) j.position.fromArray(jointOffset(bone, dims[bone.parent], dims[bone.id]));
    else j.position.fromArray(rest[bone.id]);
    const r = rot[bone.id];
    if (r) j.rotation.set(r[0], r[1], r[2]);
    (bone.parent ? joints[bone.parent] : root).add(j);
    joints[bone.id] = j;

    const p = a.shape.parts[bone.id] || {};
    const kitId = p.model || a.shape.kit;
    const piece = kitId && kitId !== 'builtin' ? pieceFor(kits[kitId], bone.id) : null;
    const color = p.color || colorOf(bone.id);
    let part;
    if (piece) {
      part = fitPiece(piece, bone, dims[bone.id]);
      if (p.color) part.traverse((m) => { if (m.isMesh) { m.material = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.6 }); m.userData.ownMat = true; } });
      fromFile[bone.id] = true;
    } else {
      part = procPart(bone.id, dims[bone.id], color);
    }
    part.name = bone.id;
    part.traverse((o) => { o.userData.part = bone.id; o.userData.bodyPart = true; });
    j.add(part);
    parts[bone.id] = part;
  }

  // world-space measurements of the standing body (rest pose), used to fit
  // outfits and gear
  const world = (id) => rest[id];
  const chest = dims.chest, head = dims.head;
  const measure = {
    H: a.body.height ?? 1, W: a.body.build ?? 1,
    hipY: world('pelvis')[1], shoulderY: world('upperArm_L')[1], topY: world('neck')[1],
    rt: (chest.width / 2) * 0.9, headR: head.len / 2,
    armLen: dims.upperArm_L.len + dims.lowerArm_L.len + dims.hand_L.len * 0.5,
    ra: dims.upperArm_L.width / 2,
  };
  measure.legLen = measure.hipY - 0.04;
  measure.torsoLen = measure.topY - measure.hipY;
  measure.torsoY = (measure.topY + measure.hipY) / 2;

  // sockets: where outfits, gear and uploaded models attach
  const at = (id, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); joints[id].add(g); return g; };
  const headSock = at('head', 0, head.len / 2, 0);
  const hand = (id) => { const g = at(id, 0, -dims[id].len * 0.5, 0); g.rotation.x = Math.PI / 2; return g; };
  const sockets = {
    root,
    head: headSock,
    rightHand: hand('hand_R'),
    leftHand: hand('hand_L'),
    back: at('chest', 0, chest.len - 0.14, -chest.depth / 2),
    chest: at('chest', 0, chest.len - 0.18, chest.depth / 2),
    waist: at('pelvis', 0, 0, 0),
    tail: at('pelvis', 0, -0.02, -dims.pelvis.depth * 0.45),
  };
  return { group: root, joints, parts, sockets, dims: measure, partDims: dims, fromFile };
}

// Every body part's bone id, for menus.
export const RIG_PARTS = BONES.map((b) => ({ id: b.id, base: baseOf(b.id), label: b.label, side: b.side || null }));
export { BONE };
