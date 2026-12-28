import * as THREE from 'three';
import { buildHeld } from './buildHeld';
import { GRIP, fingersOf, poseOf } from './rig/pose';
import { IN_HAND, REACH, SKIN, closeRound, findHold, isLong, isTall, pointsOn, quat, usualSize } from './rig/grasp';
import { tiltOf } from './rig/posable';
import { grip } from '@/lib/room/use/hands';

// What a character has in their hands: the app's own things (a.rightHand, a.leftHand) and gear of their own (a.customs).
// How each lies in the hand, and how the fingers go round it, is a "hold" (see rig/grasp.js).
//
//   rig.things[side]  { T tilted by the pose > G moved > H hanging > R turned > I the thing · P: points on it · size: metres of its
//                     largest side · item, asset or id · k: how large the hand is · hold: how it is held now }
//   rig.grasp[side]   { f: the fingers, own: they were set for this thing } (see rig/posable.js)
export const HAND_SLOT = { R: 'rightHand', L: 'leftHand' }, SIDE_OF = { rightHand: 'R', leftHand: 'L' };
export const ownIn = (a, s) => a.customs?.find((c) => c.slot === HAND_SLOT[s]) || a.customs?.find((c) => c.pair && c.slot === HAND_SLOT[s === 'R' ? 'L' : 'R']) || null;
export const oursIn = (a, s) => (a[HAND_SLOT[s]] && a[HAND_SLOT[s]] !== 'none' ? a[HAND_SLOT[s]] : null);
export const holdsAny = (a, s) => !!(ownIn(a, s) || oursIn(a, s));
// nothing in their hands
export const handsFree = (a) => ({ ...a, rightHand: 'none', leftHand: 'none', customs: (a.customs || []).filter((c) => !SIDE_OF[c.slot]) });

const read = (s) => { if (!s) return null; if (typeof s === 'object') return s; try { const h = JSON.parse(s); return h && Array.isArray(h.at) ? h : null; } catch { return null; } };
export const sharedHold = (asset) => read(asset?.hold);
const rad = THREE.MathUtils.degToRad, shift = (item) => item.rotX || item.rotY || item.rotZ || item.offsetX || item.offsetZ;
// How a piece of gear is held: as set for this character, as it was placed with the older sliders, as set for everybody, or as found
export function holdOwn(item, asset, P, size) {
  if (item.hold) return item.hold; if (shift(item)) return { at: [0, 0, 0], b: [rad(item.rotX || 0), rad(item.rotY || 0), rad(item.rotZ || 0)], t: 0, p: [(item.offsetX || 0) - SKIN, item.offsetY || 0, item.offsetZ || 0] };
  return sharedHold(asset) || findHold(P, size, asset?.name);
}

// the edge of a blade leads as they strike
const OURS = { sword: { b: [0, Math.PI / 2, 0] }, greatsword: { b: [0, Math.PI / 2, 0] }, dagger: { b: [0, Math.PI / 2, 0] }, axe: { b: [0, Math.PI, 0] } };

const LONG = ['sword', 'greatsword', 'dagger', 'axe', 'hammer', 'mace', 'spear', 'staff', 'wand', 'torch'];

function group(rig, s, inner) {
  const [T, G, H, R] = [0, 1, 2, 3].map(() => new THREE.Group()); T.add(G); G.add(H); H.add(R); R.add(inner); rig.sockets[HAND_SLOT[s]].add(T); rig.held[s] = T;
  return ((rig.things ||= {})[s] = { side: s, T, G, H, R, I: inner, k: (rig.handLen?.[s] || REACH) / REACH });
}
// one of the app's own things
export function putOurs(rig, id, a, d, s) {
  const g = buildHeld(id, a, d, s); if (!g) return; const palm = Math.abs(g.position.x); g.position.x = 0; Object.assign(group(rig, s, g), { id, palm }); g.traverse((o) => { if (o.userData.hang) rig.hang.push(o); });
}
// gear of one's own. object: the model, centred · maxDim: its largest side, as it was made
const seen = new WeakMap(); // (the points on a model, found once)
export function putOwn(rig, object, maxDim, item, asset, s, source = object) {
  if (!seen.has(source)) seen.set(source, pointsOn(source).map((v) => v / maxDim)); const size = IN_HAND * (item.scale || 1); object.scale.setScalar(size / maxDim); Object.assign(group(rig, s, object), { item, asset, maxDim, P: seen.get(source), size });
}

const M = new THREE.Vector3(), Q = new THREE.Quaternion(), HALF = new THREE.Quaternion(0, 1, 0, 0), AX = new THREE.Vector3(1, 0, 0);
const mirror = (q, s) => (s === 'L' ? q.set(q.x, -q.y, -q.z, q.w) : q);
function place(rig, th) {
  const { T, G, H, R, I, side: s, hold: h, size, k } = th, m = s === 'L' ? -1 : 1, [x, y, z] = h.p || [0, 0, 0], base = quat(h.b); if (h.face && s === 'L') base.premultiply(HALF);
  const skin = rig.palms?.[s], deep = skin?.palm ?? SKIN * k; T.position.set(m * (th.item ? deep + h.t * size : th.palm - SKIN * rig.dims.H + deep), skin?.mid || 0, 0); G.position.set(m * x, y, z); R.quaternion.copy(mirror(quat(h.r), s)).multiply(base); if (th.item) I.position.set(...h.at).multiplyScalar(-size);
  rig.hang = rig.hang.filter((o) => o !== H); H.quaternion.identity(); if (h.hang) { H.userData.hang = 'up'; rig.hang.push(H); }
}
// the points of it as they lie by the hand, as for a right one
function byHand(th, aim) {
  const { P, T, G, R, I, side: s, size } = th, out = new Float32Array(P.length), m = s === 'L' ? -1 : 1, tilt = Q.setFromAxisAngle(AX, aim).clone();
  for (let i = 0; i < P.length; i += 3) { M.set(P[i], P[i + 1], P[i + 2]); if (th.item) M.multiplyScalar(size).add(I.position); M.applyQuaternion(R.quaternion).add(G.position).applyQuaternion(tilt).add(T.position); out[i] = M.x * m; out[i + 1] = M.y; out[i + 2] = M.z; } return out;
}
// how their fingers go round it
function grasp(th, aim) {
  const { hold: h, item } = th; if (h.hand && h.hand !== 'auto') { const f = fingersOf(h.hand); if (f) return { f, own: true }; }
  if (h.hang) return { f: grip(h.t * th.size) }; if (!item && !h.p && !h.r) return null; // (the app's own things have hands made for them)
  if (!th.P) { const g = th.I, up = g.parent; g.removeFromParent(); th.P = pointsOn(g); const S = g.scale.x; th.P = th.P.map((v) => v * S); up.add(g); }
  return { f: closeRound(byHand(th, aim), th.k, item ? h.t * th.size : GRIP[th.id]) || grip(item ? Math.max(0.006, h.t * th.size) : 0.02) };
}
// Everything they hold put in their hands as the appearance has it. Quick: also while it is being moved
export function regrip(rig, a) {
  if (!rig.things) return rig; rig.grasp = {}; const pose = poseOf(a);
  for (const s of ['R', 'L']) { const th = rig.things[s]; if (!th) continue; if (th.item) { th.item = a.customs.find((c) => c.id === th.item.id) || th.item; th.size = IN_HAND * (th.item.scale || 1); th.I.scale.setScalar(th.size / th.maxDim); } th.hold = th.item ? holdOwn(th.item, th.asset, th.P, th.size) : { ...OURS[th.id], ...a.grips?.[th.id] }; th.T.userData.long = !th.hold.hang && !th.hold.face && (th.item ? isLong(th.P) : LONG.includes(th.id)); place(rig, th); rig.grasp[s] = grasp(th, tiltOf(pose, s, th.T.userData.long)); }
  return rig;
}

// ---- changing it ---------------------------------------------------------------

const near = (v) => Math.round(v * 1e4) / 1e4;
// a change to how something is held → a change for the appearance
export function withHold(a, s, hold) {
  const own = ownIn(a, s), id = oursIn(a, s); if (own) return { customs: a.customs.map((c) => (c.id === own.id ? { ...c, hold } : c)) };
  if (!id) return {}; const grips = { ...a.grips }; if (hold && (hold.p || hold.r || (hold.hand && hold.hand !== 'auto'))) grips[id] = hold; else delete grips[id]; return { grips };
}
// where it was pulled to on the figure → the hold that says so
export function holdFrom(th) {
  const { G, R, hold: h, side: s } = th, m = s === 'L' ? -1 : 1, base = quat(h.b); if (h.face && s === 'L') base.premultiply(HALF);
  const e = new THREE.Euler().setFromQuaternion(mirror(R.quaternion.clone().multiply(base.invert()), s)); return { ...h, p: [near(m * G.position.x), near(G.position.y), near(G.position.z)], r: [near(e.x), near(e.y), near(e.z)] };
}
// as it was before anything was changed
export function clearHold(a, s) {
  const own = ownIn(a, s), id = oursIn(a, s); if (own) return { customs: a.customs.map((c) => { if (c.id !== own.id) return c; const { hold: _hold, ...rest } = c; return { ...rest, rotX: 0, rotY: 0, rotZ: 0, offsetX: 0, offsetY: 0, offsetZ: 0, tall: c.tall ?? c.offsetY > 0 }; }) };
  const grips = { ...a.grips }; delete grips[id]; return { grips };
}
export { IN_HAND, isTall, usualSize };
