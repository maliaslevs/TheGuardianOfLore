import * as THREE from 'three';
import { makePerson } from './makePerson';
import { blendPoses, poseOf, withPose } from './rig/pose';
import { POSE } from './rig/poseLibrary';
import { folkPose } from '@/lib/landscape/folkPoses';

// Someone you walk about as, seen from behind: your character stands where you are, walks as you do,
// and the camera follows. The same in the 3D rooms and on the 3D map; both only say where you are.
//   parent: what they are put into · a: their appearance · assets: the uploaded models · blob: a soft shadow of their own, where the light draws none for them
//   onReady() · onFail(words)
//   → { frame(dt, camera, at) → something still moves, there, drop() }
//   at: { x, z: where you are, floor: how high the ground is there, yaw, pitch: where you look, scale: a metre, on: seen from behind now (or else through your own eyes),
//         wet: in water, swim, still: less movement, clear(from, dir, far) → how far the camera can go that way }. The camera is already where your eyes are
const FAR = 2.7, SIDE = 0.34, HIDE = 0.62, { PI, sin, cos, abs, min, max, hypot, atan2, exp } = Math, clamp = (v, a, b) => max(a, min(b, v)), TAU = PI * 2;
const near = (a, b) => { const d = (b - a) % TAU; return d > PI ? d - TAU : d < -PI ? d + TAU : d; };
export const upright = (a) => { const g = POSE[a.pose]?.group; return !a.own && (g === 'sit' || g === 'move' || g === 'fight' || g === 'magic' || g === 'sign' || a.pose === 'write' || a.pose === 'tpose' || a.pose === 'apose') ? { ...a, ...withPose('idle') } : a; }; // how they stand when they don't walk
// one moment of a walk or a run, over how they stand · v: metres a second · phase: how far through a pair of steps · holds: { R, L } hands that hold something
export const gaitOf = (idle, v, phase, time, holds = {}) => {
  const run = clamp((v - 2.8) / 2.4, 0, 1), haste = clamp(0.62 + v * 0.2, 0.7, 1.45), j = folkPose('walk', time, 0, phase, haste), s = -sin(phase), out = { ...idle.joints };
  for (const id of Object.keys(j)) if (Array.isArray(j[id])) out[id] = j[id];
  out.chest = [out.chest[0] + 0.05 + run * 0.12, out.chest[1], 0]; for (const [q, k] of [['L', 1], ['R', -1]]) { out[`lowerArm_${q}`] = [out[`lowerArm_${q}`][0] - run * 0.85, 0, 0]; if (holds[q]) { const u = idle.joints[`upperArm_${q}`] || [0, 0, 0]; out[`upperArm_${q}`] = [u[0] + k * s * 0.1, u[1], u[2]]; out[`lowerArm_${q}`] = idle.joints[`lowerArm_${q}`] || [0, 0, 0]; } }
  return { ...idle, joints: out, stand: { ground: true, lift: run * abs(cos(phase)) * 0.07, x: 0, z: 0 } };
};
export const paceOf = (v) => TAU * v / (1.6 * clamp(0.62 + v * 0.2, 0.7, 1.45) * (1 + clamp((v - 2) / 4, 0, 1) * 0.6)); // (so that the feet don't slide)
const softDisc = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.5)'); r.addColorStop(0.5, 'rgba(0,0,0,.28)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.position.y = 0.02; m.renderOrder = 2; return m; };

export function createWalker({ parent, a, assets, blob = false, onReady, onFail }) {
  const root = new THREE.Group(); root.name = 'walker'; root.visible = false; parent.add(root);
  let man = null, gone = false, idle = null, swim = null, disc = null, was = null, speed = 0, phase = 0, w = 0, wet = 0, turn = null, back = 0, time = 0, cost = 2, odd = false, rested = false;
  const base = upright(a), holds = { R: !!a.rightHand && a.rightHand !== 'none', L: !!a.leftHand && a.leftHand !== 'none' }, dir = new THREE.Vector3(), from = new THREE.Vector3();
  makePerson(base, assets, () => !gone).then((made) => {
    if (!made) return; man = made; man.group.traverse((o) => { o.userData.person = true; if (o.isMesh) { o.castShadow = !blob; o.receiveShadow = !blob; } }); root.add(man.group); if (blob) root.add(disc = softDisc());
    if (!man.stiff) { idle = poseOf(base); swim = poseOf({ ...base, ...withPose('swim') }); man.rig.set(idle); } onReady?.(); if (man.lost) onFail?.('Their 3D model could not be found, so the app’s own figure walks instead.');
  }).catch((err) => { console.error('A character to walk as could not be made', err); if (!gone) onFail?.('This character could not be made.'); });

  const gait = (v) => gaitOf(idle, v, phase, time, holds);
  const strokes = () => { const s = sin(time * 5.5), r = sin(time * 1.9), j = { ...swim.joints }, add = (id, x) => { const q = j[id] || [0, 0, 0]; j[id] = [q[0] + x, q[1], q[2]]; }; add('upperLeg_L', s * 0.22); add('upperLeg_R', -s * 0.22); add('upperArm_L', r * 0.3); add('upperArm_R', -r * 0.3); return { ...swim, joints: j }; };

  return {
    get there() { return !!man; }, get back() { return back; },
    frame(dt, camera, at) {
      const m = at.scale || 1, show = at.on && !!man; let busy = false;
      const step = was && dt > 0 ? hypot(at.x - was.x, at.z - was.z) / m : 0, v = step / max(dt, 1e-3) < 16 ? step / max(dt, 1e-3) : 0; // (further than that is a jump, not a step)
      if (was && step > 1e-4 && v) { const to = atan2(at.x - was.x, at.z - was.z); turn = turn === null ? to : turn + near(turn, to) * (at.still ? 1 : 1 - exp(-dt * 11)); } if (turn === null) turn = at.yaw + PI; was = { x: at.x, z: at.z };
      speed += (v - speed) * (1 - exp(-dt * 12)); if (speed < 0.03 && !v) speed = 0;
      // the camera
      const want = show ? FAR : 0; if (at.still) back = want; else if (abs(want - back) > 0.004) { back += (want - back) * (1 - exp(-dt * 6)); busy = true; } else back = want;
      if (back > 0.01) {
        from.copy(camera.position); const k = back / FAR; dir.set(0, 0, 1).applyEuler(camera.rotation); const side = SIDE * k * m, sx = cos(at.yaw), sz = -sin(at.yaw), room = at.clear ? min(1, at.clear(from, new THREE.Vector3(sx, 0, sz), side + 0.2 * m) / (side + 0.2 * m)) : 1; from.x += sx * side * room * (room < 1 ? 0.5 : 1); from.z += sz * side * room * (room < 1 ? 0.5 : 1); from.y += 0.12 * k * m;
        let far = back * m; if (dir.y < 0) far = min(far, max(0, (from.y - at.floor - 0.22 * m) / -dir.y)); if (at.clear) far = min(far, max(0, at.clear(from, dir, far + 0.2 * m) - 0.2 * m)); if (far / m < back) back = max(far / m, want ? 0.02 : 0); camera.position.copy(from).addScaledVector(dir, far);
      }
      root.visible = !!man && back > HIDE; if (!root.visible) { if (man && speed) phase += dt * paceOf(speed); return busy; }
      // the figure
      root.position.set(at.x, at.floor, at.z); root.rotation.y = turn; root.scale.setScalar(m); time += dt; if (disc) disc.visible = !at.wet;
      if (man.stiff) return busy || speed > 0; const { rig } = man, moving = speed > 0.12, ease = at.still ? 1 : 1 - exp(-dt * 9), w0 = w, wet0 = wet; w += ((moving ? 1 : 0) - w) * ease; if (abs(w - (moving ? 1 : 0)) < 0.01) w = moving ? 1 : 0; wet += ((at.swim ? 1 : 0) - wet) * ease * 0.6; if (wet < 0.01 && !at.swim) wet = 0; else if (wet > 0.99) wet = 1; phase += dt * paceOf(max(speed, 0.3)) * (moving || w ? 1 : 0);
      if (w === 0 && wet === 0) { if (w0 || wet0 || !rested) { rig.set(idle); rested = true; return true; } return busy; }
      rested = false; if (wet === 1 && !moving && at.still) { if (wet0 < 1) rig.set(swim); return busy; }
      let pose = w ? blendPoses(idle, gait(speed), w) : idle; if (wet) pose = blendPoses(pose, strokes(), wet);
      odd = !odd; if (cost > 4 && odd) rig.set(pose, { quick: true, hold: rig.height }); else { const t = performance.now(); rig.set(pose); cost += (performance.now() - t - cost) * 0.1; } // (clothes that take long to fall are done every other time)
      return true;
    },
    drop() { gone = true; root.removeFromParent(); if (disc) { disc.geometry.dispose(); disc.material.map.dispose(); disc.material.dispose(); } man?.free(); man = null; },
  };
}
