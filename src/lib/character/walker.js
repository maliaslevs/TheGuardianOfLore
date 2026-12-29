import { holdsAny } from './heldThings';
import * as THREE from 'three';
import { makePerson } from './makePerson';
import { blendPoses, poseOf, withPose } from './rig/pose';
import { POSE } from './rig/poseLibrary';
import { LEG, gait, onward } from './rig/gait';
import { STROKE, strokeFor, swimming } from './rig/swim';
import { WAVE, afloat, canLand, hasTail, landForm, seaBound } from './merfolk';
import { folkPose } from '@/lib/landscape/folkPoses';

// Someone you walk about as, seen from behind: your character stands where you are, walks as you do,
// and the camera follows. The same in the 3D rooms and on the 3D map; both only say where you are.
//   parent: what they are put into · a: their appearance · assets: the uploaded models · blob: a soft shadow of their own, where the light draws none for them
//   onReady() · onFail(words)
//   → { frame(dt, camera, at) → something still moves, there, hand(v) → where their right hand is, or null while they are out of sight, drop() }
//   at: { x, z: where you are, floor: how high the ground is there, yaw, pitch: where you look, scale: a metre, on: seen from behind now (or else through your own eyes),
//         wet: in water, shoal: how deep it is, in metres, swim: swimming, not standing · dived: below the surface · lift: how much higher the camera goes, in metres · roof, sill: how high it may be at most and at least (it stays on your side of the water) · still: less movement, clear(from, dir, far) → how far the camera can go that way,
//         act: what they do while they stand (see folkPoses.js), face: which way they turn for it }. The camera is already where your eyes are
const FAR = 2.7, SIDE = 0.34, HIDE = 0.62, { PI, sin, cos, abs, min, max, hypot, atan2, exp } = Math, clamp = (v, a, b) => max(a, min(b, v)), TAU = PI * 2;
const near = (a, b) => { const d = (b - a) % TAU; return d > PI ? d - TAU : d < -PI ? d + TAU : d; };
export const upright = (a) => { const g = POSE[a.pose]?.group; return !a.own && (g === 'sit' || g === 'move' || g === 'fight' || g === 'magic' || g === 'sign' || a.pose === 'write' || a.pose === 'tpose' || a.pose === 'apose') ? { ...a, ...withPose('idle') } : a; }; // how they stand when they don't walk
// one moment of a walk or a run, over how they stand · v: metres a second · u: how far through a pair of steps, 0–1 (see rig/gait.js) · holds: { R, L } hands that hold something · who: 0–1, whose way of walking
export const gaitOf = (idle, v, u, holds = {}, who = 0.5, leg = LEG) => {
  const g = gait(u, v, { who, leg }), out = { ...idle.joints, ...g.joints };
  for (const [q, s] of [['L', 1], ['R', -1]]) if (holds[q]) { const h = idle.joints[`upperArm_${q}`] || [0, 0, 0]; out[`upperArm_${q}`] = [h[0] + g.joints[`upperArm_${q}`][0] * 0.25, h[1], h[2]]; out[`lowerArm_${q}`] = idle.joints[`lowerArm_${q}`] || [0, 0, 0]; out[`hand_${q}`] = idle.joints[`hand_${q}`] || [0, 0, s * 0]; }
  return { ...idle, joints: out, stand: { ground: true, lift: g.lift, x: g.side, z: 0 } };
};
export const legOf = (rig) => { const y = rig?.rest?.upperLeg_L?.[1]; return y > 0.2 ? y : LEG; }; // from hip to sole
const softDisc = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.5)'); r.addColorStop(0.5, 'rgba(0,0,0,.28)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.position.y = 0.02; m.renderOrder = 2; return m; };

// a swirl of light where a tail turns into legs, or back → what moves it on: (seconds) → is there more to come?
function sparkle(parent, colour, before) {
  before?.(9); const N = 90, pos = new Float32Array(N * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const m = new THREE.PointsMaterial({ color: colour || '#7fd6e8', size: 0.045, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), p = new THREE.Points(g, m); p.frustumCulled = false; parent.add(p); let t = 0;
  return (dt) => { t += dt / 1.1; if (t >= 1) { p.removeFromParent(); g.dispose(); m.dispose(); return false; } for (let i = 0; i < N; i++) { const q = i / N, a = q * 34 + t * 5, r = 0.2 + 0.28 * sin(PI * min(1, t + q * 0.3)), y = q * 1.05 + t * 0.35; pos[i * 3] = sin(a) * r; pos[i * 3 + 1] = y; pos[i * 3 + 2] = cos(a) * r; } g.attributes.position.needsUpdate = true; m.opacity = sin(PI * min(1, t * 1.05)); return true; };
}

export function createWalker({ parent, a, assets, blob = false, onReady, onFail }) {
  const root = new THREE.Group(); root.name = 'walker'; root.visible = false; parent.add(root);
  let man = null, gone = false, idle = null, disc = null, was = null, speed = 0, phase = 0, w = 0, wet = 0, turn = null, back = 0, time = 0, cost = 2, doing = 0, deed = '', leg = LEG, odd = false, rested = false;
  let worn = false; const base = upright(a), holds = { R: holdsAny(a, 'R'), L: holdsAny(a, 'L') }, dir = new THREE.Vector3(), from = new THREE.Vector3();
  // somebody with a tail who can have legs has two bodies: which one is there is a matter of where they are
  const two = canLand(a) && a.charm.water, bodies = {}, shapes = { sea: base, land: canLand(a) ? landForm(base) : base }; let form = two ? 'land' : canLand(a) ? 'land' : 'sea', asked = '', spark = null;
  const wear = (made) => { man = made; root.add(man.group); idle = man.stiff ? null : poseOf(shapes[form]); if (!man.stiff) { man.rig.set(idle); leg = legOf(man.rig); } rested = false; w = wet = 0; };
  const turnInto = (to) => { if (to === form) return; if (bodies[to]) { const had = !!man; man?.group.removeFromParent(); form = to; wear(bodies[to]); if (had) spark = sparkle(root, a.charm.glow, spark); onReady?.(); return; } if (asked === to) return; asked = to; make(to); };
  const make = (which) => makePerson(shapes[which], assets, () => !gone).then((made) => {
    if (!made) return; bodies[which] = made; asked = ''; made.group.traverse((o) => { o.userData.person = true; if (o.isMesh) { o.castShadow = !blob; o.receiveShadow = !blob; } }); if (which !== form) { onReady?.(); return; } man = made; root.add(man.group); if (blob && !disc) root.add(disc = softDisc());
    if (!man.stiff) { idle = poseOf(shapes[form]); man.rig.set(idle); leg = legOf(man.rig); } onReady?.(); if (man.lost) onFail?.('Their 3D model could not be found, so the app’s own figure walks instead.');
  }).catch((err) => { console.error('A character to walk as could not be made', err); if (!gone) onFail?.('This character could not be made.'); });
  make(form);

  const acted = (k) => { const q = folkPose(k, time, 0.4); return { ...idle, joints: { ...idle.joints, ...Object.fromEntries(Object.entries(q).filter(([, v]) => Array.isArray(v))) } }; }; // (their own way of standing, with that done over it)
  const steps = (v) => gaitOf(idle, v, phase, holds, 0.5, leg);
  // swimming: which stroke, how far through it, and how the body lies in the water
  let way = 'tread', stroke = 0, lean = 0, rise = 0, tread = 0, before = null, mixed = 1;
  const strokes = (dt, at) => {
    const v = hypot(speed, rise), next = strokeFor(speed < 0.12 ? 0 : v, at.dived), fish = !!man.rig.fish, far = fish ? WAVE : STROKE; if (next !== way) { before = way; mixed = 0; way = next; } mixed = min(1, mixed + (at.still ? 1 : dt * 3.2));
    const to = way === 'tread' ? (fish && at.shoal < 1.5 ? 1.2 : 0) : at.dived ? PI / 2 - atan2(rise, max(speed, 0.05)) : way === 'crawl' ? 1.5 : 1.36; lean += (clamp(to, 0, 2.7) - lean) * (at.still ? 1 : 1 - exp(-dt * 4)); if (!at.still || way !== 'tread') tread = (tread + dt * (fish ? 0.42 : 0.62)) % 1; if (far[way]) stroke = (stroke + (dt * v) / far[way]) % 1;
    const of = (k) => swimming({ fish, way: k, u: far[k] ? stroke : tread, tilt: lean, idle, tall: leg / LEG, low: at.roof != null ? 0 : fish ? afloat(lean) : 0.2 * min(1, lean) }); return mixed < 1 && before ? blendPoses(of(before), of(way), mixed * mixed * (3 - 2 * mixed)) : of(way);
  };

  return {
    hand(v) { if (!man || !root.visible) return null; const o = !man.stiff && man.rig.sockets?.rightHand; root.updateWorldMatrix(true, false); if (o) { o.updateWorldMatrix(true, false); return v.setFromMatrixPosition(o.matrixWorld); } return v.set(-0.3, 1, 0.2).applyMatrix4(root.matrixWorld); },
    get there() { return !!man; },
    // bound to the water: a tail, and nothing that gives them legs, or it has worn off · tailed: they have one just now, so they swim faster · charm: what gives them legs
    get bound() { return seaBound(a) || (canLand(a) && worn); }, get tailed() { return !!man?.rig?.fish; }, get charm() { return canLand(a) ? a.charm : null; }, wearOff(v) { worn = v; }, get mer() { return hasTail(a); }, get back() { return back; },
    frame(dt, camera, at) {
      if (canLand(a)) turnInto(worn || (two && at.swim) ? 'sea' : 'land');
      const m = at.scale || 1, show = at.on && !!man; let busy = false; if (spark && !spark(dt)) { spark = null; busy = true; } else if (spark) busy = true;
      const step = was && dt > 0 ? hypot(at.x - was.x, at.z - was.z) / m : 0, v = step / max(dt, 1e-3) < 16 ? step / max(dt, 1e-3) : 0; // (further than that is a jump, not a step)
      if (was && step > 1e-4 && v) { const to = atan2(at.x - was.x, at.z - was.z); turn = turn === null ? to : turn + near(turn, to) * (at.still ? 1 : 1 - exp(-dt * 11)); } if (turn === null) turn = at.yaw + PI; if (at.face != null && !step) turn += near(turn, at.face) * (at.still ? 1 : 1 - exp(-dt * 6)); { const up = was && dt > 0 && at.swim ? (at.floor - was.y) / m / dt : 0; rise += ((abs(up) < 12 ? up : 0) - rise) * (1 - exp(-dt * 7)); } was = { x: at.x, z: at.z, y: at.floor };
      speed += (v - speed) * (1 - exp(-dt * 12)); if (speed < 0.03 && !v) speed = 0;
      // the camera
      const want = show ? FAR + (at.swim ? min(1.5, lean) * 0.75 * wet : 0) : 0; if (at.still) back = want; else if (abs(want - back) > 0.004) { back += (want - back) * (1 - exp(-dt * 6)); busy = true; } else back = want;
      if (back > 0.01) {
        from.copy(camera.position); const k = min(1, back / FAR); dir.set(0, 0, 1).applyEuler(camera.rotation); const side = SIDE * k * m, sx = cos(at.yaw), sz = -sin(at.yaw), room = at.clear ? min(1, at.clear(from, new THREE.Vector3(sx, 0, sz), side + 0.2 * m) / (side + 0.2 * m)) : 1; from.x += sx * side * room * (room < 1 ? 0.5 : 1); from.z += sz * side * room * (room < 1 ? 0.5 : 1); from.y += (0.12 + (at.lift || 0)) * k * m; if (at.roof != null) from.y = min(from.y, at.roof); if (at.sill != null) from.y = max(from.y, at.sill);
        let far = back * m; if (dir.y < 0) far = min(far, max(0, (from.y - at.floor - 0.22 * m) / -dir.y)); if (at.clear) far = min(far, max(0, at.clear(from, dir, far + 0.2 * m) - 0.2 * m)); if (far / m < back) back = max(far / m, want ? 0.02 : 0); camera.position.copy(from).addScaledVector(dir, far);
      }
      root.visible = !!man && back > HIDE; if (!root.visible) { if (man && speed) phase = onward(phase, dt * speed, speed, leg); return busy; }
      // the figure
      root.position.set(at.x, at.floor, at.z); root.rotation.y = turn; root.scale.setScalar(m); time += dt; if (disc) disc.visible = !at.wet;
      if (man.stiff) return busy || speed > 0; const { rig } = man, moving = speed > 0.12, ease = at.still ? 1 : 1 - exp(-dt * 9), w0 = w, wet0 = wet; w += ((moving ? 1 : 0) - w) * ease; if (abs(w - (moving ? 1 : 0)) < 0.01) w = moving ? 1 : 0; wet += ((at.swim ? 1 : 0) - wet) * ease * 0.7; if (wet < 0.01 && !at.swim) wet = 0; else if (wet > 0.99) wet = 1; if (moving || w) phase = onward(phase, dt * max(speed, 0.35), speed, leg);
      if (at.act) deed = at.act; const to = at.act && !moving && !at.swim ? 1 : 0; doing += (to - doing) * ease; if (abs(doing - to) < 0.01) doing = to; if (man.rig.held?.R) man.rig.held.R.visible = doing < 0.5; const calm = doing ? blendPoses(idle, acted(deed), doing) : idle;
      if (w === 0 && wet === 0 && doing === 0) { if (w0 || wet0 || !rested) { rig.set(idle); rested = true; return true; } return busy; }
      rested = false; if (wet === 1 && !moving && at.still) { if (wet0 < 1 || w0) rig.set(strokes(dt, at)); return busy; }
      let pose = wet === 1 ? null : w ? blendPoses(calm, steps(speed), w) : calm; if (wet) { const s = strokes(dt, at); pose = pose ? blendPoses(pose, s, wet) : s; }
      odd = !odd; if (cost > 4 && odd && (!wet || (wet === 1 && mixed === 1))) rig.set(pose, { quick: true }); else { const t = performance.now(); rig.set(pose); cost += (performance.now() - t - cost) * 0.1; } // (clothes that take long to fall are done every other time)
      return true;
    },
    drop() { gone = true; root.removeFromParent(); if (disc) { disc.geometry.dispose(); disc.material.map.dispose(); disc.material.dispose(); } Object.values(bodies).forEach((q) => q.free()); man = null; },
  };
}
