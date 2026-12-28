import * as THREE from 'three';
import { BONES, BONE, baseOf, mirrorId, orderOf, sideOf, sideSign } from './skeleton';
import { POSES as SHAPES, grip } from '@/lib/room/use/hands';
import { POSE } from './poseLibrary';

// A pose is plain data, the same for the built-in figure and for an uploaded
// model with bones of its own, and light enough to work out many times a
// second, so a walk can be made of poses too:
//   joints  { boneId: [x, y, z] } angles in radians (see skeleton.js); what is not there is 0
//   hands   { R, L } five fingers of [first joint, second, third, spread], the thumb last
//   set     { R, L } whether that hand was shaped by hand: else what it holds shapes it (see heldThings.js)
//   aim     { R, L } how far what is held is tilted in the hand, away from the arm, in radians
//   clear   { R, L } the same for something long, where the pose would have it go through the body
//   stand   { ground, lift, x, z } whether the lowest part of the body rests on the ground,
//           how far above it the body is, and where the hips are, in metres
//
// An appearance keeps it as a ready-made pose (a.pose) with what was changed on
// top: a.joints, a.hands (a hand shape's name or its fingers), a.aim and a.stand.
// a.free: joints may bend further than a body can.

export const STAND = { ground: true, lift: 0, x: 0, z: 0 };
const { PI } = Math, clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v)), ZERO = [0, 0, 0], near = (v) => Math.abs(v) < 1e-5;

// ---- angles ----------------------------------------------------------------

const E = new THREE.Euler();
export const quatOf = (id, r, out = new THREE.Quaternion()) => { const [x, y, z] = r || ZERO; return out.setFromEuler(E.set(x, y, z, orderOf(id))); };

export function clampToLimits(id, [x, y, z]) {
  const lim = BONE[id]?.limits;
  return lim ? [clamp(x, lim.x), clamp(y, lim.y), clamp(z, lim.z)] : [x, y, z];
}

// The angles of a rotation. There are always two sets that give the same one:
// this takes the one a body can do, and of those the nearest to `prev`.
const spin = (v, prev, [lo, hi]) => { let best = v, score = Infinity; for (const k of [-2, -1, 0, 1, 2]) { const w = v + k * 2 * PI, s = Math.max(0, lo - w, w - hi) * 20 + Math.abs(w - prev); if (s < score) { score = s; best = w; } } return [best, score]; };
export function anglesOf(id, q, prev = ZERO, free = false) {
  const order = orderOf(id); E.setFromQuaternion(q, order);
  const mid = order[1].toLowerCase(), one = { x: E.x, y: E.y, z: E.z }, two = { x: E.x + PI, y: E.y + PI, z: E.z + PI }; two[mid] = PI - one[mid];
  const lim = BONE[id].limits, any = [-PI * 2, PI * 2]; let best = null, least = Infinity;
  for (const c of [one, two]) { let sum = 0; const r = ['x', 'y', 'z'].map((k, i) => { const [v, s] = spin(c[k], prev[i], free ? any : lim[k]); sum += s; return v; }); if (sum < least) { least = sum; best = r; } }
  return free ? best : clampToLimits(id, best);
}

// Which way every bone is turned, in the figure's own space.
export function framesOf(pose) {
  const out = {};
  for (const b of BONES) { const q = quatOf(b.id, pose.joints[b.id]); out[b.id] = b.parent ? out[b.parent].clone().multiply(q) : q; }
  return out;
}

// ---- what a joint can do, in words -----------------------------------------
// Each move is one angle; `sign` makes more mean the same thing on both sides
// (for y and z a right arm is the mirror of a left one).

const M = (axis, sign, label, less, more) => ({ axis, i: 'xyz'.indexOf(axis), sign, label, less, more });
const TRUNK = [M('x', 1, 'Bend', 'Back', 'Forward'), M('y', 1, 'Turn', 'Right', 'Left'), M('z', 1, 'Lean', 'Left', 'Right')];
export const MOVES = {
  pelvis: [M('y', 1, 'Turn', 'Right', 'Left'), M('x', 1, 'Tip', 'Back', 'Forward'), M('z', 1, 'Roll', 'Left', 'Right')],
  stomach: TRUNK, chest: TRUNK, neck: TRUNK, head: [M('x', 1, 'Nod', 'Up', 'Down'), M('y', 1, 'Turn', 'Right', 'Left'), M('z', 1, 'Tilt', 'Left', 'Right')],
  upperArm: [M('x', -1, 'Swing', 'Back', 'Forward'), M('z', 1, 'Raise', 'In', 'Out'), M('y', 1, 'Twist', 'In', 'Out')],
  lowerArm: [M('x', -1, 'Bend', 'Straight', 'Bent'), M('y', 1, 'Turn the palm', 'Back', 'Front')],
  hand: [M('z', -1, 'Bend', 'Back', 'Palm'), M('x', 1, 'Tilt', 'Thumb', 'Little finger')],
  upperLeg: [M('x', -1, 'Swing', 'Back', 'Forward'), M('z', 1, 'Raise', 'In', 'Out'), M('y', 1, 'Turn', 'In', 'Out')],
  lowerLeg: [M('x', 1, 'Bend', 'Straight', 'Bent'), M('y', 1, 'Turn', 'In', 'Out')],
  foot: [M('x', 1, 'Point', 'Up', 'Down'), M('y', 1, 'Turn', 'In', 'Out'), M('z', 1, 'Roll', 'In', 'Out')],
};
export const signFor = (id, move) => move.sign * (move.axis !== 'x' && sideOf(id) ? sideSign(id) : 1);
export const rangeFor = (id, move, free) => { const s = signFor(id, move), [lo, hi] = free ? [-PI, PI] : BONE[id].limits[move.axis]; return s > 0 ? [lo, hi] : [-hi, -lo]; };

// ---- hands -----------------------------------------------------------------

export const FINGERS = ['Index finger', 'Middle finger', 'Ring finger', 'Little finger', 'Thumb'];
// how thick what they hold is, where a hand closes round it (half its width, in metres)
export const GRIP = { sword: 0.018, greatsword: 0.024, dagger: 0.012, axe: 0.02, hammer: 0.02, mace: 0.02, spear: 0.016, staff: 0.022, wand: 0.01, bow: 0.014, shield_round: 0.012, shield_kite: 0.012, lantern: 0.008, torch: 0.02 };
export const HAND_SHAPES = [['auto', 'By itself'], ['rest', 'Relaxed'], ['open', 'Open'], ['flat', 'Flat'], ['spread', 'Spread'], ['fist', 'Fist'], ['point', 'Pointing'], ['pinch', 'Pinching'], ['cup', 'Cupped'], ['peace', 'Two fingers'], ['thumb', 'Thumb up'], ['horns', 'Horns'], ['claw', 'Claw'], ['hold', 'Holding']];
const FIST = SHAPES.fist, STRAIGHT = [-0.02, 0.05, 0.03, 0];
const MORE = {
  rest: [[0.34, 0.42, 0.26, 0.03], [0.4, 0.5, 0.3, 0.01], [0.45, 0.56, 0.33, -0.01], [0.5, 0.6, 0.35, -0.04], [0.28, 0.25, 0.2, 0]], // (a hand that hangs is half closed)
  peace: [[-0.02, 0.05, 0.03, 0.16], [-0.02, 0.05, 0.03, -0.12], FIST[2], FIST[3], [0.75, 0.75, 0.6, 0]],
  thumb: [...FIST.slice(0, 4), [-0.5, -0.1, -0.15, 0]], horns: [STRAIGHT, FIST[1], FIST[2], STRAIGHT, [0.7, 0.75, 0.6, 0]],
  claw: [[-0.1, 1, 0.75, 0.1], [-0.1, 1, 0.75, 0.02], [-0.1, 1, 0.75, -0.06], [-0.1, 1, 0.75, -0.16], [-0.1, 0.5, 0.6, 0]], hold: grip(0.02),
};
export const fingersOf = (v) => { const f = Array.isArray(v) ? v : MORE[v] || SHAPES[v]; return f ? [0, 1, 2, 3, 4].map((i) => [0, 1, 2, 3].map((j) => +f[i]?.[j] || 0)) : null; };
// how a hand is held: as it was set, or else as the pose has it, unless there is something in it
export function handFor(a, side) {
  const own = a.hands?.[side], held = side === 'R' ? a.rightHand : a.leftHand, ready = POSE[a.pose]?.hands?.[side];
  if (own && own !== 'auto') { const f = fingersOf(own); if (f) return f; }
  if (held === 'tome') return fingersOf('cup'); if (held === 'orb') return fingersOf(grip(0.09));
  return fingersOf(GRIP[held] ? grip(GRIP[held]) : ready || 'rest');
}

// ---- a character's pose -----------------------------------------------------

const TALL = ['staff', 'spear', 'torch'], tall = (a, s) => TALL.includes(s === 'R' ? a.rightHand : a.leftHand) || !!a.customs?.some((c) => c.slot === (s === 'R' ? 'rightHand' : 'leftHand') && (c.tall ?? c.offsetY > 0) && (c.scale || 1) * 0.7 > 1);
// how far something long is tilted in the hand so that it stays clear of the body, in the poses where it would not
const CLEAR = { sit: [70, 70], throne: [75, 75], crosslegged: [60, 60], legsup: [70, 70], lounge: [70, 70], knees: [60, 60], kneel: [60, 60], wave: [80, 0], salute: [80, 0], thinking: [85, 0], victory: [70, 0] };
// one who sits holds a staff beside them, upright
const SEATED = ['sit', 'throne'];
export function poseOf(a) {
  const ready = POSE[a.pose] || POSE.idle, joints = { ...ready.joints };
  // a staff is held upright: an arm that would only hang down is bent
  if (['stand', 'sign'].includes(ready.group) || ready.id === 'walk') for (const s of ['R', 'L']) if (tall(a, s) && [`upperArm_${s}`, `lowerArm_${s}`].every((id) => (joints[id] || ZERO).every((v) => Math.abs(v) < 0.62))) { const k = s === 'L' ? 1 : -1; joints[`upperArm_${s}`] = [0.1, 0, k * 0.2]; joints[`lowerArm_${s}`] = [-1.5, 0, 0]; joints[`hand_${s}`] = [-0.16, 0, 0]; }
  if (SEATED.includes(ready.id)) for (const s of ['R', 'L']) if (tall(a, s)) { const k = s === 'L' ? 1 : -1; joints[`upperArm_${s}`] = [-0.75, 0, k * 0.4]; joints[`lowerArm_${s}`] = [-1.15, 0, 0]; joints[`hand_${s}`] = [0.33, 0, 0]; }
  const clear = (s, i) => (a.aim?.[s] === undefined && !(SEATED.includes(ready.id) && tall(a, s)) ? ((CLEAR[ready.id]?.[i] || 0) * PI) / 180 : 0);
  for (const [id, r] of Object.entries(a.joints || {})) if (BONE[id] && Array.isArray(r)) joints[id] = r.map((v) => +v || 0);
  if (!a.free) for (const id of Object.keys(joints)) joints[id] = clampToLimits(id, joints[id]);
  return { joints, hands: { R: handFor(a, 'R'), L: handFor(a, 'L') }, set: { R: !!a.hands?.R && a.hands.R !== 'auto', L: !!a.hands?.L && a.hands.L !== 'auto' }, aim: { ...ready.aim, ...(a.aim || {}) }, clear: { R: clear('R', 0), L: clear('L', 1) }, stand: { ...STAND, ...ready.stand, ...(a.stand || {}) } };
}
// the part of an appearance that is its pose, and the rest of it
// (own: which of the person's own poses it came from)
export const POSE_KEYS = ['pose', 'joints', 'hands', 'aim', 'stand', 'free', 'own'];
export const withPose = (id) => ({ pose: id, joints: {}, hands: {}, aim: {}, stand: {} });
export const isChanged = (a) => ['joints', 'hands', 'aim', 'stand'].some((k) => Object.keys(a[k] || {}).length);

const round = (r) => r.map((v) => Math.round(v * 1e4) / 1e4);
// A pose as an appearance keeps it: only what differs from its ready-made one.
export function changesOf(a, pose) {
  const base = poseOf({ ...a, joints: {}, stand: {} }), joints = {}, stand = {};
  for (const b of BONES) { const r = pose.joints[b.id] || ZERO, was = base.joints[b.id] || ZERO; if (r.some((v, i) => Math.abs(v - was[i]) > 1e-4)) joints[b.id] = round(r); }
  for (const k of Object.keys(STAND)) if (pose.stand[k] !== base.stand[k] && !(typeof base.stand[k] === 'number' && near(pose.stand[k] - base.stand[k]))) stand[k] = typeof pose.stand[k] === 'number' ? round([pose.stand[k]])[0] : pose.stand[k];
  return { joints, stand };
}

// The other way round, as in a mirror.
export const flip = ([x, y, z]) => [x, y && -y, z && -z];
export function mirrorPose(pose) {
  return { ...pose, joints: Object.fromEntries(Object.entries(pose.joints).map(([id, r]) => [mirrorId(id), flip(r)])), hands: { R: pose.hands.L, L: pose.hands.R }, set: { R: pose.set?.L, L: pose.set?.R }, aim: { R: pose.aim.L, L: pose.aim.R }, clear: { R: pose.clear?.L || 0, L: pose.clear?.R || 0 }, stand: { ...pose.stand, x: pose.stand.x && -pose.stand.x } };
}
// One side's arm and leg copied to the other.
export function copyPoseSide(pose, from) {
  const joints = { ...pose.joints }; for (const b of BONES) if (sideOf(b.id) === from) { if (pose.joints[b.id]) joints[mirrorId(b.id)] = flip(pose.joints[b.id]); else delete joints[mirrorId(b.id)]; }
  return { ...pose, joints };
}

// Part of the way from one pose to another (0 to 1), each joint the short way round.
const A = new THREE.Quaternion(), B = new THREE.Quaternion(), mix = (a, b, t) => a + (b - a) * t;
export function blendPoses(from, to, t) {
  if (t <= 0) return from; if (t >= 1) return to; const joints = {};
  for (const id of new Set([...Object.keys(from.joints), ...Object.keys(to.joints)])) { const r = to.joints[id] || ZERO; joints[id] = anglesOf(id, quatOf(id, from.joints[id], A).slerp(quatOf(id, r, B), t), r, true); }
  const hand = (s) => from.hands[s].map((f, i) => f.map((v, j) => mix(v, to.hands[s][i][j], t))), stand = { ...to.stand }; for (const k of ['lift', 'x', 'z']) stand[k] = mix(from.stand[k], to.stand[k], t);
  return { joints, hands: { R: hand('R'), L: hand('L') }, set: to.set, aim: { R: mix(from.aim.R, to.aim.R, t), L: mix(from.aim.L, to.aim.L, t) }, clear: { R: mix(from.clear?.R || 0, to.clear?.R || 0, t), L: mix(from.clear?.L || 0, to.clear?.L || 0, t) }, stand };
}
export { baseOf };
