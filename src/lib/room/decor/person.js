import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { parseAppearance } from '@/lib/character/catalog';
import { bodyOnly, looksOf, makePerson, partsNeeded } from '@/lib/character/makePerson';
import { POSE_KEYS, blendPoses, changesOf, poseOf, withPose } from '@/lib/character/rig/pose';
import { POSE } from '@/lib/character/rig/poseLibrary';
import { reach, turnTo } from '@/lib/character/rig/move';

// Your characters, standing in a room. The piece is
//   { i, k: 'person', who, n, p, r, s, h, ps: how they stand here, if not as on their card, sat: the piece they sit or lie on }
//   who: 'e:' and a lore card's id, or 'm:' and the id of an uploaded model that is a character by itself
export const PERSON = 'person', MOST_PEOPLE = 16;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), r3 = (n) => Math.round(n * 1000) / 1000;

// ── who there is ──  told by hooks/usePeople.js, for every room there is
let cast = { cards: new Map(), assets: [], ready: false }, looks = new Map();
export const people = () => cast;
export function tellPeople({ cards = cast.cards, assets = cast.assets, ready = cast.ready }) { cast = { cards, assets, ready }; looks = new Map(); }
export const cardOf = (it) => (it.who?.startsWith('e:') ? cast.cards.get(it.who.slice(2)) || null : null);
const modelOf = (it) => (it.who?.startsWith('m:') ? cast.assets.find((x) => x.id === it.who.slice(2)) || null : null);
export const personName = (it) => cardOf(it)?.title || it.n || modelOf(it)?.name || 'Character';
// → { a: their appearance, look: what they are made of, in letters, lost: why they can't be shown }
const known = (who) => {
  if (!looks.has(who)) {
    const it = { who }, card = cardOf(it), model = modelOf(it), a = card?.appearance ? parseAppearance(card.appearance) : model ? bodyOnly(model.id, model.bones ? { bones: model.bones } : {}) : null;
    looks.set(who, a ? { a, look: `${looksOf(a)} ${partsNeeded(a).map((id) => ((x) => (x ? `${x.file_uri}${x.joints || ''}${x.hold || ''}${x.design || ''}` : '-'))(cast.assets.find((x) => x.id === id))).join()}` } : { a: null, look: 'none', lost: !cast.ready ? '' : who?.startsWith('m:') ? 'This 3D model has been deleted.' : card ? 'This character has no 3D appearance any more. Make one on their lore card.' : 'This character’s lore card no longer exists.' });
  } return looks.get(who);
};
export const personLook = (it) => `person ${it.who} ${cast.ready ? known(it.who).look : 'waiting'}`;

// ── how they stand ──
const blank = { joints: {}, hands: {}, aim: {}, stand: {}, free: undefined, own: undefined };
export const asPosed = (a, ps) => (ps ? { ...a, ...blank, ...ps } : a);
// a pose as a piece keeps it: nothing in it that says nothing
export const trimPose = (a) => { const out = {}; for (const k of POSE_KEYS) { const v = a[k]; if (v !== undefined && v !== '' && v !== false && !(v && typeof v === 'object' && !Object.keys(v).length)) out[k] = v; } return out; };
export const appearanceOf = (it) => { const { a } = known(it.who); return a && asPosed(a, it.ps); };
const resting = (id) => POSE[id]?.group === 'sit' || id === 'write' || id === 'ride';

const BONES2 = [['pelvis', 'chest', 0.15], ['chest', 'neck', 0.14], ['upperArm_R', 'upperArm_L', 0.085], ['upperLeg_R', 'upperLeg_L', 0.11], ...['R', 'L'].flatMap((s) => [[`upperArm_${s}`, `lowerArm_${s}`, 0.055], [`lowerArm_${s}`, `hand_${s}`, 0.048], [`upperLeg_${s}`, `lowerLeg_${s}`, 0.085], [`lowerLeg_${s}`, `foot_${s}`, 0.062]])];
const unseen = new THREE.MeshBasicMaterial({ visible: false });
// the body as a few simple rods: what a click meets and what is measured, as a figure itself has hundreds of thousands of triangles
export const rodsOf = (rig) => {
  const k = rig.rest.head[1] / 1.6, rods = BONES2.map(([a, b, r]) => [rig.at(a), rig.at(b), r * k]), way = (id, v, l) => v.multiplyScalar(l * k).applyQuaternion(rig.frame(id)).add(rig.at(id));
  rods.push([way('head', V(0, 0.06, 0.01), rig.headUp || 1), way('head', V(0, 0.15, 0.01), rig.headUp || 1), 0.115 * k * (rig.headUp || 1)]);
  for (const s of ['R', 'L']) rods.push([rig.at(`hand_${s}`), way(`hand_${s}`, V(0, -0.11, 0), 1), 0.045 * k], [way(`foot_${s}`, V(0, -0.035, -0.03), 1), way(`foot_${s}`, V(0, -0.035, 0.13), 1), 0.04 * k]); return rods;
};
const solidOf = (rods) => mergeGeometries(rods.map(([a, b, r]) => { const d = b.clone().sub(a), l = d.length(), g = new THREE.CapsuleGeometry(r, l, 3, 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, l > 1e-5 ? d.divideScalar(l) : UP)); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }));
const boxOf = (rods) => { const box = new THREE.Box3(), e = new THREE.Box3(); for (const [a, b, r] of rods) box.union(e.setFromPoints([a, b]).expandByScalar(r)); return box; };
const seenBox = (g) => { const box = new THREE.Box3(), e = new THREE.Box3(); g.updateWorldMatrix(true, true); const inv = g.matrixWorld.clone().invert(); g.traverseVisible((o) => { if (!o.isMesh) return; o.geometry.boundingBox || o.geometry.computeBoundingBox(); box.union(e.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); }); return box.applyMatrix4(inv); };
export const SPACE = () => new THREE.Box3(V(-0.3, 0, -0.2), V(0.3, 1.75, 0.2)); // (until they are there)

// Someone in the body of a piece.
//   onReady(box): they are there, or stand another way · onFail(words)
//   → { pose(ps, now), step(dt) → 'moving' to another pose, 'there' at the end of it, or nothing, rig(), stick: the simple shape, drop() }
export function createPerson({ it, body, alive, onReady, onFail }) {
  const { a, lost } = known(it.who), stick = new THREE.Mesh(new THREE.BufferGeometry(), unseen); stick.userData.loose = true; stick.name = 'stick'; body.add(stick);
  let man = null, posed = null, ps = it.ps, way = null, gone = false;
  const measure = () => { let box; stick.geometry.dispose(); if (man.stiff || !man.rig.rest) { box = seenBox(man.group); stick.geometry = new THREE.BoxGeometry(...box.getSize(V()).toArray()).translate(...box.getCenter(V()).toArray()); } else { const rods = rodsOf(man.rig); box = boxOf(rods); stick.geometry = solidOf(rods); } stick.updateWorldMatrix(true, false); onReady(box); };
  const take = (now) => {
    const key = JSON.stringify(ps || 0); if (key === posed || !man) return; posed = key; if (man.stiff) { if (!stick.geometry.attributes.position) measure(); return; }
    const { rig } = man, to = poseOf(asPosed(a, ps)), from = rig.pose, h = rig.height; way = null; rig.set(to); measure(); if (now || !from) return; way = { from, to, h, high: rig.height, t: 0 }; rig.set(from, { hold: h });
  };
  if (a) makePerson(asPosed(a, ps), cast.assets, () => alive() && !gone).then((made) => {
    if (!made) return; man = made; man.group.traverse((o) => { o.userData.person = true; if (o.isMesh) o.receiveShadow = true; }); body.add(man.group); take(true);
    if (man.lost) onFail('The 3D model of this character could not be found, so the app’s own figure stands in.'); else if (man.failed.length) onFail(`Could not load: ${[...new Set(man.failed)].join(', ')}.`);
  }).catch((err) => { console.error('A character could not be made', err); onFail('This character could not be made.'); }); else if (lost) onFail(lost);
  return {
    stick, rig: () => (man && !man.stiff ? man.rig : null), get stiff() { return man?.stiff || null; }, get there() { return !!man; },
    pose(next, now) { ps = next; if (man?.rig?.moved && !man.stiff) man.rig.moved(); take(now); },
    step(dt) { if (!way || !man) return false; way.t = Math.min(1, way.t + dt / 0.3); const { rig } = man, k = way.t * way.t * (3 - 2 * way.t); if (way.t >= 1) { rig.set(way.to); way = null; } else rig.set(blendPoses(way.from, way.to, k), { hold: way.h + (way.high - way.h) * k }); return way ? 'moving' : 'there'; },
    drop() { gone = true; way = null; stick.geometry.dispose(); if (man) { man.group.removeFromParent(); man.free(); man = null; } },
  };
}
// the same for a room seen from another one: only to look at
export function farPerson(it, body, alive, onReady) {
  const a = appearanceOf(it); let man = null, gone = false; if (a) makePerson(a, cast.assets, () => alive() && !gone).then((made) => { if (!made) return; man = made; body.add(man.group); onReady(); }).catch((err) => console.warn('A character in another room could not be made', err));
  return { free() { gone = true; if (man) { man.group.removeFromParent(); man.free(); man = null; } } };
}

// ── sitting and lying down ──
// it: the piece, or { a: an appearance, s } for somebody who is none · seat: { p, yaw, dir, lie, how } where that is (see seatFor in use/index.js) · floor: how high the floor is there · ps: a pose to do it in
//   → { p, r, ps } for the piece, or null where they can't be posed
export function seated(it, rig, seat, floor, ps) {
  const base = it.a || known(it.who).a; if (!base || !rig) return null; const s = it.s || 1, had = rig.pose, high = rig.height, k = rig.rest.head[1] / 1.6;
  const lies = (id) => ['lieback', 'behindhead', 'asleep', 'belly'].includes(id), id = ps?.pose, start = ps && (ps.own || resting(id)) && (seat.lie || !lies(id)) ? ps : withPose(seat.lie ? 'lieback' : seat.how === 'grand' ? 'throne' : ['ride', 'bike'].includes(seat.how) ? 'ride' : 'sit');
  const a = asPosed(base, { ...start, stand: {} }), pose = poseOf(a); pose.stand = { ground: true, lift: 0, x: 0, z: 0 }; rig.set(pose, { quick: true }); let r, p;
  if (seat.lie && lies(a.pose)) { // the head where the pillow is
    const h = rig.at('head').multiplyScalar(s), to = seat.dir.clone().negate(); r = Math.atan2(to.x, to.z) - Math.atan2(h.x, h.z); h.applyAxisAngle(UP, r); p = [seat.p.x - h.x, seat.p.y, seat.p.z - h.z];
  } else {
    const flat = ['R', 'L'].filter((q) => rig.at(`foot_${q}`).y < rig.rest[`foot_${q}`][1] + 0.05 * k), frames = Object.fromEntries(flat.map((q) => [q, rig.frame(`foot_${q}`).clone()])); r = seat.lie ? Math.atan2(seat.dir.x, seat.dir.z) : seat.yaw + Math.PI;
    const mid = seat.lie ? seat.p.clone().addScaledVector(seat.dir, 0.55) : seat.p, hips = (seat.p.y - floor) / s + 0.1 * k; p = [mid.x, floor, mid.z]; pose.stand = { ground: false, lift: hips - rig.rest.pelvis[1], x: 0, z: 0 }; rig.set(pose, { quick: true });
    if (!seat.lie) for (const q of flat) { // their feet reach the floor, if it is not too far down
      const f = rig.at(`foot_${q}`), y = rig.rest[`foot_${q}`][1]; if (f.y - y > 0.3 * k) continue; const o = { hold: hips }; reach(pose, rig, 'leg', q, V(f.x, y, f.z), o); turnTo(pose, rig, `foot_${q}`, frames[q], o); rig.set(pose, { ...o, quick: true });
    }
  }
  const out = trimPose({ ...a, ...changesOf(a, pose) }); if (had) rig.set(had, { hold: high }); return { p: p.map(r3), r: r3(Math.atan2(Math.sin(r), Math.cos(r))), ps: out };
}
// up from where they sat: as on their card, or just standing if that is a way to sit too
export const risen = ({ sat: _s, ps: _p, h: _h, ...it }) => { const a = known(it.who).a; return a && resting(a.pose) ? { ...it, ps: { pose: 'idle' } } : it; };
export const isResting = (ps) => !!ps && (!!ps.own || resting(ps.pose));
