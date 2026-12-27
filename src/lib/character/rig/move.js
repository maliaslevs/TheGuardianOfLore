import * as THREE from 'three';
import { BONE } from './skeleton';
import { anglesOf, clampToLimits } from './pose';

// Ways to move a body by hand. Each works on a pose and the rig that shows it
// (see posable.js), in the figure's own space, so they serve the built-in
// figure and uploaded models alike, and a walk can put feet on the ground with them.
//   o  { free, hold } joints may go past what a body can do · the hips stay at this height meanwhile
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), I = Q();
const set = (rig, pose, o) => rig.set(pose, { quick: true, hold: o.hold ?? rig.height });
const parentFrame = (rig, id) => (BONE[id].parent ? rig.frame(BONE[id].parent) : I);

// Turn a joint so that it is turned like that in the figure's space.
export function turnTo(pose, rig, id, frame, o = {}) {
  const local = parentFrame(rig, id).clone().invert().multiply(frame);
  pose.joints[id] = anglesOf(id, local, pose.joints[id], o.free);
}

// Turn a chain of joints until a point that goes with `end` is towards `target`.
// chain: [[joint, how much of the way it goes]], the last one usually all the way
export function aim(pose, rig, chain, end, point, target, o = {}) {
  const from = V(), at = V(), q = Q();
  for (const [id, share] of chain) {
    rig.at(id, from); at.copy(point).applyQuaternion(rig.frame(end)).add(rig.at(end)).sub(from); const to = target.clone().sub(from); if (at.lengthSq() < 1e-8 || to.lengthSq() < 1e-8) continue;
    q.setFromUnitVectors(at.normalize(), to.normalize()); if (share < 1) q.slerpQuaternions(I, q.clone(), share);
    turnTo(pose, rig, id, q.clone().multiply(rig.frame(id)), o); set(rig, pose, o);
  }
}

// Put a hand or a foot somewhere: the elbow or the knee bends as far as it needs to.
//   limb 'arm' or 'leg' · side 'L' or 'R' · target: where the wrist or the ankle goes
export function reach(pose, rig, limb, side, target, o = {}) {
  const [up, low, end] = limb === 'arm' ? ['upperArm', 'lowerArm', 'hand'] : ['upperLeg', 'lowerLeg', 'foot'], U = `${up}_${side}`, L = `${low}_${side}`, E = `${end}_${side}`, sign = limb === 'arm' ? -1 : 1;
  const S = rig.at(U), K = rig.at(L), H = rig.at(E), a = S.distanceTo(K), b = K.distanceTo(H), d = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-3, S.distanceTo(target)));
  const bend = Math.PI - Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - d * d) / (2 * a * b)))), was = pose.joints[L] || [0, 0, 0];
  pose.joints[L] = o.free ? [sign * bend, was[1], 0] : clampToLimits(L, [sign * bend, was[1], 0]); set(rig, pose, o);
  for (let i = 0; i < 3; i++) { if (rig.at(E).distanceTo(target) < 5e-4) break; aim(pose, rig, [[U, 1]], E, V(), target, o); } // (again where a joint would not go all the way)
}

// Move the hips, the feet staying where they are. `feet` is from plantFeet, before the move.
// (where an ankle bends no further the heel comes up, and the ball of the foot stays)
export const plantFeet = (rig) => ['L', 'R'].map((s) => { const at = rig.at(`foot_${s}`), frame = rig.frame(`foot_${s}`).clone(), k = rig.rest.head[1] / 1.6, own = new THREE.Vector3(0, -rig.rest[`foot_${s}`][1], 0.1 * k); return { side: s, at, frame, own, ball: own.clone().applyQuaternion(frame).add(at) }; });
export function moveHips(pose, rig, { x, y, z }, feet, o = {}) {
  pose.stand = { ...pose.stand, x, z, ...(!pose.stand.ground && { lift: y - rig.rest.pelvis[1] }) }; const oo = { ...o, hold: y }; set(rig, pose, oo);
  for (const f of feet) for (let i = 0, id = `foot_${f.side}`, to = f.at; i < 5; i++) {
    reach(pose, rig, 'leg', f.side, to, oo); turnTo(pose, rig, id, f.frame, oo); set(rig, pose, oo);
    const next = f.own.clone().applyQuaternion(rig.frame(id)).negate().add(f.ball); if (next.distanceTo(to) < 2e-3) break; to = next;
  }
}
