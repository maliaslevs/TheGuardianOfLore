import * as THREE from 'three';
import { BONES, BONE, jointOffset, restJoints, baseOf } from './skeleton';
import { allPartDims } from './bodyShape';
import { procPart } from './procParts';
import { lookOf } from '../face';
import { neckOf } from '../face/sculpt';
import { dressBody } from '../body';
import { adjusted, pieceFor, fitPiece } from './partKits';
import { posable } from './posable';
import { quatOf } from './pose';

// Builds the jointed body: one bone per joint (named "joint:<boneId>") holding
// its body part (named "<boneId>") and its child joints. Returns the root, the
// joints, the parts (for picking), the outfit sockets, the body's measurements,
// and how to take a pose (see posable.js); until then it stands at rest.
//
// kits: { kitId: loaded kit } for the part files in use; a part whose file
// isn't loaded (or has no piece for it) uses the built-in part.
// plain: hands as simple shapes, without fingers that bend.
export function buildRig(a, colorOf, kits = {}, { plain = false, rough = false } = {}) {
  const dims = allPartDims(a); dims.stomach.bare = a.torso === 'none';
  // the parts that come from files, and the shoulders and hips of a trunk that has its own
  const pieces = {}, held = {}, fish = a.tail === 'fish'; for (const bone of BONES) { const p = a.shape.parts[bone.id] || {}, kitId = p.model || a.shape.kit, one = kitId && kitId !== 'builtin' ? pieceFor(kits[kitId], bone.id) : null; if (one) pieces[bone.id] = adjusted(one, p.fit, bone.id); }
  for (const [up, base] of [['chest', 'upperArm'], ['pelvis', 'upperLeg']]) { const holds = pieces[up]?.userData.holds; if (!holds) continue; const b = BONE[up], d = dims[up]; for (const s of ['L', 'R']) { const id = `${base}_${s}`, v = holds[id], usual = jointOffset(BONE[id], d, dims[id]); if (v) held[id] = [(v[0] * d.width) / b.width, base === 'upperLeg' ? usual[1] : (v[1] * d.len) / b.len, base === 'upperLeg' ? usual[2] : (v[2] * d.depth) / b.depth]; } }
  const rest = restJoints((b) => dims[b.id], held);
  const root = new THREE.Group();
  const joints = {}, parts = {}, fromFile = {}, whole = !plain; // whole: one smooth body in its clothes (see body/)

  for (const bone of BONES) {
    const j = new THREE.Bone();
    j.name = `joint:${bone.id}`;
    if (bone.parent) j.position.fromArray(held[bone.id] || jointOffset(bone, dims[bone.parent], dims[bone.id]));
    else j.position.fromArray(rest[bone.id]);
    (bone.parent ? joints[bone.parent] : root).add(j);
    joints[bone.id] = j;

    const p = a.shape.parts[bone.id] || {};
    const piece = pieces[bone.id];
    const color = p.color || colorOf(bone.id);
    let part;
    if (piece) {
      part = fitPiece(piece, bone, dims[bone.id]);
      if (p.color) part.traverse((m) => { if (m.isMesh) { m.material = new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.6 }); m.userData.ownMat = true; } });
      fromFile[bone.id] = true;
    } else if (whole && !['head', 'hand'].includes(baseOf(bone.id)) && !(baseOf(bone.id) === 'foot' && a.feet === 'bare' && !fish)) {
      part = new THREE.Group(); // (filled below)
    } else {
      part = procPart(bone.id, dims[bone.id], color, { plain, person: a, skin: !plain && colorOf.bare?.(bone.id) ? lookOf(a) : null, joined: whole && baseOf(bone.id) === 'hand' && !pieces[bone.parent] });
    }
    part.name = bone.id;
    part.traverse((o) => { o.userData.part = bone.id; o.userData.bodyPart = true; });
    j.add(part);
    parts[bone.id] = part;
  }

  let shape = null;
  if (whole) {
    const strong = a.features ?? 0.5, made = dressBody(a, dims, rest, joints, { neckTop: neckOf(strong) * 1.1 * (dims.head.width / 0.22) * (dims.neck.width / (BONE.neck.width * (a.body.build ?? 1) * Math.sqrt(a.body.height ?? 1))) ** 0.8, look: lookOf(a), skip: fromFile, rough, hands: Object.fromEntries(['L', 'R'].map((s) => [s, parts[`hand_${s}`].userData.joined])) }); shape = made.shape;
    for (const [id, g] of Object.entries(made.parts)) { g.traverse((o) => { o.userData.part = id; o.userData.bodyPart = true; }); (parts[id] || joints[id]).add(g); }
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
  // the middle of a closed hand: +y points forward out of the fist, on the thumb's side, and +z along the fingers
  const hand = (id) => { const g = at(id, 0, -dims[id].len * 0.41, 0); g.rotation.x = Math.PI / 2; return g; };
  const sockets = {
    root,
    head: headSock,
    rightHand: hand('hand_R'),
    leftHand: hand('hand_L'),
    back: at('chest', 0, chest.len - 0.14, -chest.depth / 2),
    chest: at('chest', 0, chest.len - 0.18, chest.depth / 2),
    shoulderL: at('upperArm_L', 0, 0, 0), shoulderR: at('upperArm_R', 0, 0, 0),
    waist: at('pelvis', 0, 0, 0),
    tail: at('pelvis', 0, -0.02, -dims.pelvis.depth * 0.45),
  };

  // the body as a few round rods, for cloth to fall over, and the points it can stand, sit or lie on
  const d = dims, bars = [], points = [], V = (x, y, z) => new THREE.Vector3(x, y, z), pt = (id, x, y, z, r = 0) => points.push({ o: joints[id], p: V(x, y, z), r });
  const bar = (id, a0, a1, r0, r1 = r0) => bars.push({ id, a: V(...a0), b: V(...a1), r0, r1 });
  for (const s of ['L', 'R']) {
    const ul = d[`upperLeg_${s}`], ll = d[`lowerLeg_${s}`], ft = d[`foot_${s}`], ha = d[`hand_${s}`], k = s === 'L' ? 1 : -1;
    bar(`upperLeg_${s}`, [0, 0, 0], [0, -ul.len, 0], ul.width * 0.5, ul.width * 0.36); bar(`lowerLeg_${s}`, [0, 0, 0], [0, -ll.len, 0], ll.width * 0.45, ll.width * 0.3); bar(`foot_${s}`, [0, -ft.depth * 0.5, 0], [0, -ft.depth * 0.6, ft.len * 0.8], ft.depth * 0.5);
    for (const id of ['stomach', 'chest']) bar(id, [k * Math.max(0, d[id].width - d[id].depth) * 0.45, d[id].len * 0.1, 0], [k * Math.max(0, d[id].width - d[id].depth) * 0.45, d[id].len * 0.86, 0], d[id].depth * 0.48);
    if (fish) pt(`foot_${s}`, 0, 0, 0, ft.depth * 0.45); else { for (const x of [-0.4, 0.4]) { pt(`foot_${s}`, ft.width * x, -ft.depth, 0); pt(`foot_${s}`, ft.width * x, -ft.depth * 0.98, ft.len * 0.78); } pt(`foot_${s}`, 0, -ft.depth * 0.6, ft.len * 0.86, ft.depth * 0.36); }
    pt(`lowerLeg_${s}`, 0, 0, 0, ll.width * 0.42); pt(`upperLeg_${s}`, 0, 0, 0, ul.width * 0.45); pt(`upperArm_${s}`, 0, 0, 0, d[`upperArm_${s}`].width * 0.5); pt(`lowerArm_${s}`, 0, 0, 0, d[`lowerArm_${s}`].width * 0.45);
    pt(`hand_${s}`, 0, 0, 0, ha.depth * 0.6); pt(`hand_${s}`, 0, -ha.len * 0.5, 0, ha.depth * 0.42); pt(`hand_${s}`, 0, -ha.len * 0.93, 0, ha.depth * 0.22);
    pt('chest', k * chest.width * 0.22, chest.len * 0.72, 0, chest.depth * 0.5); pt('pelvis', k * d.pelvis.width * 0.2, d.pelvis.len * 0.35, 0, d.pelvis.depth * 0.5);
  }
  const w = Math.max(0, d.pelvis.width - d.pelvis.depth) * 0.5; bar('pelvis', [-w, d.pelvis.len * 0.35, 0], [w, d.pelvis.len * 0.35, 0], d.pelvis.depth * 0.5);
  pt('stomach', 0, d.stomach.len * 0.5, 0, d.stomach.depth * 0.42); pt('head', 0, head.len * 0.5, 0, head.len * 0.5);
  return posable({
    kind: 'figure', fish, group: root, joints, parts, sockets, dims: measure, partDims: dims, fromFile, shape, rest, points, bars, handLen: { R: dims.hand_R.len, L: dims.hand_L.len },
    hips(x, y, z) { joints.pelvis.position.set(rest.pelvis[0] + x, y, rest.pelvis[2] + z); },
    turn(pose) { for (const b of BONES) quatOf(b.id, pose.joints[b.id], joints[b.id].quaternion); },
    fingers(pose) { for (const s of ['R', 'L']) parts[`hand_${s}`].userData.hold?.(pose.hands[s], joints[`hand_${s}`].quaternion); },
  });
}

// Every body part's bone id, for menus.
export const RIG_PARTS = BONES.map((b) => ({ id: b.id, base: baseOf(b.id), label: b.label, side: b.side || null }));
export { BONE };
