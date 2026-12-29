import * as THREE from 'three';
import { framesOf } from './pose';
import { finned } from '../merfolk';

// What the built-in figure and an uploaded model with bones have in common once
// they can take a pose. Everything is in the figure's own space, so a figure can
// stand anywhere in a world.
//
//   rig.set(pose, { hold, quick })  take a pose · hold: keep the hips at this height, instead of
//                                   finding the ground · quick: only the bones (while working something out)
//   rig.at(id)                      where a joint is
//   rig.frame(id)                   which way it is turned (see framesOf)
//   rig.placed(id)                  both together, from where it is on the standing body
//   rig.follow                      what is done after each pose: clothes, held things
//
// The maker gives: group, joints { id: Object3D }, turn(pose, frames) which turns the
// bones, hips(x, y, z) which places the hips and rest.pelvis where they are on the
// standing body, points [{ o, p, r }] round the outside of the body, to stand on, and
// bars [{ id, a, b, r0, r1 }], the body as a few round rods, for cloth to fall over.
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), W = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), A = new THREE.Vector3(), B = new THREE.Vector3(), BACK = new THREE.Matrix4(), DOWN = new THREE.Vector3(0, -1, 0);

// how far what is held is tilted in the hand
export const tiltOf = (pose, s, long) => (pose.aim?.[s] || 0) || (long && pose.clear?.[s]) || 0;

export function posable(rig) {
  Object.assign(rig, { follow: rig.follow || [], hang: [], held: {}, things: null, grasp: {}, floor: 0, inverse: new THREE.Matrix4(), pose: null, frames: {} });
  const settle = () => { rig.group.parent?.updateWorldMatrix(true, false); rig.group.updateMatrixWorld(true); /* (what it stands in first: bodies that bend bring that up to date halfway through, and the height would be measured from two places) */ rig.inverse.copy(rig.group.matrixWorld).invert(); };
  rig.moved = settle; // the figure as a whole was put somewhere else
  rig.at = (id, out = new THREE.Vector3()) => out.setFromMatrixPosition(rig.joints[id].matrixWorld).applyMatrix4(rig.inverse);
  rig.frame = (id) => rig.frames[id];
  rig.placed = (id, out = new THREE.Matrix4()) => { const [x, y, z] = rig.rest[id]; return out.compose(rig.at(id, P), rig.frames[id], ONE).multiply(BACK.makeTranslation(-x, -y, -z)); };
  rig.rods = () => rig.bars.map(({ id, a, b, r0, r1 }) => { const q = rig.frames[id], o = rig.at(id, P); A.copy(a).applyQuaternion(q).add(o); B.copy(b).applyQuaternion(q).add(o).sub(A); return { x: A.x, y: A.y, z: A.z, dx: B.x, dy: B.y, dz: B.z, ll: B.lengthSq() || 1e-9, r0, r1 }; });
  rig.lowest = () => { let y = Infinity; for (const { o, p, r } of rig.points) y = Math.min(y, P.copy(p).applyMatrix4(o.matrixWorld).applyMatrix4(rig.inverse).y - r); return y; };
  rig.set = (asked, { hold = null, quick = false } = {}) => {
    // a hand that holds something is closed round it, whatever else the arm does
    let pose = asked; for (const s of ['R', 'L']) { const g = rig.grasp[s]; if (g && pose.hands && rig.held[s]?.visible !== false && (g.own || !pose.set?.[s])) pose = { ...pose, hands: { ...pose.hands, [s]: g.f } }; }
    if (rig.fish) pose = finned(pose);
    const { stand } = pose; rig.pose = pose; rig.frames = framesOf(pose); let y = hold ?? rig.rest.pelvis[1] + (stand.ground ? 0 : stand.lift);
    rig.hips(stand.x, y, stand.z); rig.turn(pose, rig.frames); settle();
    if (hold === null && stand.ground) { y += stand.lift - rig.lowest(); rig.hips(stand.x, y, stand.z); settle(); }
    rig.height = y; if (quick) return rig;
    rig.floor = Math.min(0, rig.lowest()); rig.fingers?.(pose); for (const [s, g] of Object.entries(rig.held)) g.rotation.x = tiltOf(pose, s, g.userData.long);
    // what hangs from a hand by itself: a lantern stays upright, a long shield turns on its strap
    for (const o of rig.hang) {
      o.parent.getWorldQuaternion(W).premultiply(rig.group.getWorldQuaternion(Q).invert());
      if (o.userData.hang === 'up') o.quaternion.copy(W.invert());
      else { P.copy(DOWN).applyQuaternion(W.invert()); P[o.userData.about] = 0; if (P.lengthSq() > 0.02) o.quaternion.setFromUnitVectors(o.userData.long, P.normalize()); }
    }
    if (rig.hang.length) settle(); for (const f of rig.follow) f(pose); return rig;
  };
  return rig;
}
