import * as THREE from 'three';
import { THUMB } from '@/lib/room/use/hands';
import { BONES } from './skeleton';
import { posable } from './posable';
import { TURN } from './hand';
import { foldHand, measureHand } from './mitt';
import { fingersOf } from './pose';

// An uploaded model with bones of its own (Mixamo, Unreal, Blender, VRM, 3ds Max,
// Daz…), made to take the same poses as the built-in figure. Its bones are found by
// name; then, for each, how it has to be turned from the way it was made to stand
// as our figure does at rest. After that every pose fits, whatever the model's own
// axes, size or starting pose (arms out or half down).

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), DOWN = V(0, -1, 0), { max, min, atan2, hypot, abs, sin, cos, PI } = Math;

// ---- which bone is which -----------------------------------------------------

const NAMES = {
  pelvis: ['hips', 'pelvis', 'hip'], neck: ['neck'], head: ['head'],
  upperArm: ['upperarm', 'uparm', 'arm', 'shldrbend', 'shldr', 'bicep', 'humerus'], lowerArm: ['forearm', 'lowerarm', 'lowarm', 'forearmbend', 'elbow'], hand: ['hand', 'wrist'],
  upperLeg: ['upperleg', 'upleg', 'thigh', 'thighbend', 'femur'], lowerLeg: ['lowerleg', 'lowleg', 'shin', 'calf', 'knee', 'leg'], foot: ['foot', 'ankle'], toe: ['toebase', 'toe', 'toes', 'ball'],
};
const DIGITS = { index: 0, pointer: 0, middle: 1, mid: 1, ring: 2, pinky: 3, little: 3, thumb: 4 };
const nameOf = (o) => o.userData?.name || o.name || '';
const PREFIX = /^(mixamorig\d*|bip\d*|def|org|cc_?base|j_?bip|j_?sec|armature|rig|character\d*|valvebiped|genesis\d*)(?=[^a-z]|$)/i;
// → { core, side, n } "mixamorig:LeftForeArm" → forearm, L
function read(raw) {
  let s = raw.replace(/^.*[|]/, ''); for (let i = 0; i < 3; i++) s = s.replace(PREFIX, '').replace(/^[\s:_.-]+/, ''); if (/^mixamorig\d*/i.test(s)) s = s.replace(/^mixamorig\d*:?/i, '');
  const w = s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').replace(/(\d+)/g, ' $1 ').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean); let side = null; const rest = [], n = [];
  w.forEach((x) => { if (/^\d+$/.test(x)) n.push(x); else if (x === 'l' || x === 'left') side = 'L'; else if (x === 'r' || x === 'right') side = 'R'; else if (x === 'c' || x === 'center' || x === 'centre' || x === 'bone' || x === 'jnt' || x === 'joint') return; else rest.push(x); });
  return { core: rest.join(''), side, n };
}
export const NEEDED = ['pelvis', 'head', ...['upperArm', 'lowerArm', 'hand', 'upperLeg', 'lowerLeg', 'foot'].flatMap((b) => [`${b}_R`, `${b}_L`])];
const under = (o, top) => { for (let p = o?.parent; p; p = p.parent) if (p === top) return true; return false; };

// Every bone of a model, and which of ours they are. given: { ourId: bone name } set by hand
export function readBones(object, given = {}) {
  const all = [], used = new Set(); object.traverse((o) => { if (o.isBone) all.push(o); if (o.isSkinnedMesh) o.skeleton.bones.forEach((b) => used.add(b)); });
  const list = all.filter((b) => used.size === 0 || used.has(b) || [...used].some((u) => under(u, b))), out = {}, info = new Map(list.map((b) => [b, read(nameOf(b))])), fingers = { L: [[], [], [], [], []], R: [[], [], [], [], []] };
  const pick = (cores, side) => { for (const c of cores) { const hit = list.find((b) => { const i = info.get(b); return i.core === c && i.side === side; }); if (hit) return hit; } return null; };
  for (const [base, names] of Object.entries(NAMES)) for (const s of ['pelvis', 'neck', 'head'].includes(base) ? [null] : ['R', 'L']) { const b = pick(names, s); if (b) out[s ? `${base}_${s}` : base] = b; }
  for (const s of ['R', 'L']) { // "Leg" is the shin beside an "UpLeg", but the thigh beside a "Shin" or a "Knee"
    if (!out[`upperLeg_${s}`]) { const b = pick(['leg', 'hip'], s); if (b && b !== out[`lowerLeg_${s}`]) out[`upperLeg_${s}`] = b; }
    if (!out[`upperArm_${s}`]) { const b = pick(['shoulder'], s); if (b) out[`upperArm_${s}`] = b; }
  }
  let human = null; object.traverse((o) => { human ||= o.userData.human; }); // (a VRM avatar says which is which)
  for (const [id, name] of [...Object.entries(human || {}), ...Object.entries(given || {})]) { const b = list.find((x) => nameOf(x) === name || x.name === name); if (b) out[id] = b; }
  if (!out.head) { // (Blender's own rig calls everything from the hips to the head "spine")
    const deep = (b) => { let n = 0; for (let p = b.parent; p; p = p.parent) n += 1; return n; }, back = list.filter((b) => info.get(b).core === 'spine').sort((x, y) => deep(x) - deep(y));
    if (back.length >= 5) { out.head = back.at(-1); if (!out.neck && back.length >= 7) out.neck = back.at(-3); }
  }
  // the hips are what the legs and the back both hang from, whatever that is called
  const all3 = [out.head, out.upperLeg_L, out.upperLeg_R]; if (all3.every(Boolean)) { let p = out.pelvis || out.upperLeg_L.parent; while (p && p !== object && !all3.every((o) => under(o, p))) p = p.parent; if (p && p !== object) out.pelvis = p; else delete out.pelvis; }
  for (const s of ['R', 'L']) {
    const h = out[`hand_${s}`]; if (!h) continue; const inHand = list.filter((b) => under(b, h)), digit = (b) => (info.get(b).core === 'finger' && info.get(b).n.length ? +info.get(b).n[0][0] : -1), first = Math.min(...inHand.map(digit).filter((d) => d >= 0));
    for (const b of inHand) {
      const { core } = info.get(b); if (/metacarpal|carpal|palm|tip$|end$|nub$/.test(core)) continue;
      const c = core.replace(/^(hand|finger|f)/, '').replace(/(finger|proximal|intermediate|distal)$/, ''), d = digit(b), k = DIGITS[c] ?? (d >= 0 ? (d === first ? 4 : d - first - 1) : undefined); if (fingers[s][k]) fingers[s][k].push(b); // (some only number them, the thumb first)
    }
    fingers[s] = fingers[s].map((f) => f.slice(0, 3));
  }
  const missing = NEEDED.filter((id) => !out[id]), chain = [['upperArm', 'lowerArm'], ['lowerArm', 'hand'], ['upperLeg', 'lowerLeg'], ['lowerLeg', 'foot']];
  if (!missing.length) for (const s of ['R', 'L']) for (const [a, b] of chain) if (!under(out[`${b}_${s}`], out[`${a}_${s}`])) missing.push(`${b}_${s}`);
  const eyes = list.filter((b) => { const { core } = info.get(b); return /eye(ball)?$/.test(core) && (!out.head || under(b, out.head)); });
  return { bones: out, eyes, fingers, missing, names: list.map(nameOf), any: list.length > 0 };
}

// ---- the rig -------------------------------------------------------------------

// how far the folds of a hand without fingers bend: as it was made while it is at rest, and once it closes, by what its own curl is short of
const AT_REST = [0, 1].map((j) => fingersOf('rest').slice(0, 4).reduce((sum, f) => sum + f[j] / 4, 0)), foldsOf = (h, curl) => { const v = [0, 1].map((j) => (h[0][j] + h[1][j] + h[2][j] + h[3][j]) / 4), k = min(1, max(0, (v[1] - AT_REST[1]) / 0.3)); return [k * max(0, v[0] - AT_REST[0] * curl), k * max(0, v[1] - AT_REST[1] * curl), 0, 0]; };

// item.hands: false, its hands stay as they are
// holder: the model, sized and turned to face forward, standing on y = 0. null when its bones are not known.
export function modelRig(holder, item = {}) {
  const found = readBones(holder, item.bones); if (found.missing.length) return null;
  const { bones: b, fingers } = found, root = new THREE.Group(); root.add(holder); root.updateMatrixWorld(true);
  { const l = V().setFromMatrixPosition(b.upperLeg_L.matrixWorld).sub(V().setFromMatrixPosition(b.upperLeg_R.matrixWorld)), a = atan2(-l.z, l.x); if (abs(a) > 0.6) { holder.rotation.order = 'YXZ'; holder.rotation.y -= a; const p = holder.position; [p.x, p.z] = [p.x * cos(a) - p.z * sin(a), p.x * sin(a) + p.z * cos(a)]; root.updateMatrixWorld(true); } } // (it faces forward: its left hip is on the left)
  const inv = root.matrixWorld.clone().invert(), at = (o) => V().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv), turnOf = (o) => { const q = Q(); o.matrixWorld.decompose(V(), q, V()); return q; };
  const neck = b.neck && under(b.head, b.neck) ? b.neck : null, path = []; for (let p = b.head.parent; p && p !== b.pelvis; p = p.parent) path.unshift(p); const cutAt = neck ? path.indexOf(neck) : path.length, spine = path.slice(0, cutAt), nape = path.slice(cutAt);
  const joints = { ...b, stomach: spine[0] || b.pelvis, chest: spine.at(-1) || b.pelvis, neck: neck || b.head }, rest = Object.fromEntries(BONES.map((x) => [x.id, at(joints[x.id]).toArray()]));
  const box = new THREE.Box3(); holder.traverse((m) => { if (m.isMesh) { m.frustumCulled = false; box.expandByObject(m); } }); const foot0 = min(rest.foot_L[1], rest.foot_R[1]), tall = max(0.2, rest.head[1] - foot0), k = tall / 1.42; // (against the built-in figure)

  // how each bone is turned from the way it was made to our standing body, and how it was made
  const fix = {}, line = (from, to, q) => at(to).sub(at(from)).applyQuaternion(q).normalize(), lineUp = (from, to, q) => (to ? Q().setFromUnitVectors(line(from, to, q), DOWN).multiply(q) : q.clone());
  for (const id of ['pelvis', 'stomach', 'chest', 'neck', 'head']) fix[id] = Q();
  for (const s of ['R', 'L']) {
    const ul = b[`upperLeg_${s}`], ll = b[`lowerLeg_${s}`], ft = b[`foot_${s}`], ua = b[`upperArm_${s}`], la = b[`lowerArm_${s}`], ha = b[`hand_${s}`], toe = b[`toe_${s}`], F = fingers[s], thumb = F[4][0], mid = F[1][0] || F[2][0] || F[0][0];
    fix[`upperLeg_${s}`] = lineUp(ul, ll, Q()); fix[`lowerLeg_${s}`] = lineUp(ll, ft, fix[`upperLeg_${s}`]);
    const f = toe ? at(toe).sub(at(ft)) : V(0, 0, 1); fix[`foot_${s}`] = hypot(f.x, f.z) > 1e-4 ? Q().setFromAxisAngle(V(0, 1, 0), -atan2(f.x, f.z)) : Q();
    fix[`upperArm_${s}`] = lineUp(ua, la, Q()); fix[`lowerArm_${s}`] = lineUp(la, ha, fix[`upperArm_${s}`]); fix[`hand_${s}`] = lineUp(ha, mid, fix[`lowerArm_${s}`]);
    if (thumb) { const t = at(thumb).sub(at(ha)).applyQuaternion(fix[`hand_${s}`]), a = atan2(t.x, t.z); if (hypot(t.x, t.z) > 0.004 * k && abs(a) > 0.6) { const by = (w) => Q().setFromAxisAngle(V(0, 1, 0), -a * w); fix[`hand_${s}`].premultiply(by(1)); fix[`lowerArm_${s}`].premultiply(by(0.6)); } } // (made with the palms to the front)
  }
  // its hands: how large they are, where their palms are, and folds where there are no bones for the fingers
  const palms = {}, folded = {}; if (item.hands !== false) for (const s of ['R', 'L']) {
    const bone = b[`hand_${s}`], bare = fingers[s].every((f) => !f.length), way = { toRoot: inv, joint: at(bone), fix: fix[`hand_${s}`], k, fingers: !bare }; palms[s] = measureHand(holder, bone, s, way);
    if (bare && palms[s]?.clear) { fingers[s][1] = foldHand(holder, bone, s, { ...way, long: palms[s].long }); folded[s] = true; }
  }
  // every bone from the hips down, parents first: what it goes with, and how it was made
  const goal = new Map(), set = (o, id, f) => goal.set(o, { made: (fix[id] || Q()).clone().multiply(turnOf(o)), f });
  spine.forEach((o, i) => set(o, 'chest', (W) => (spine.length > 1 ? W.stomach.clone().slerp(W.chest, i / (spine.length - 1)) : W.chest))); nape.forEach((o, i) => set(o, 'neck', (W) => W.neck.clone().slerp(W.head, nape.length > 1 ? (i / nape.length) * 0.6 : 0)));
  for (const { id } of BONES) if (!['stomach', 'chest', 'neck'].includes(id)) set(b[id], id, (W) => W[id]);
  // arms that are one piece with the clothes beside them (item.arms: 'close') stay about as they were made, and only swing a little
  if (item.arms === 'close') for (const s of ['R', 'L']) { const swing = (pose, id, most) => max(-most, min(most, (pose.joints[id]?.[0] || 0) * 0.4)), by = (a) => Q().setFromAxisAngle(V(1, 0, 0), a); for (const id of ['upperArm', 'lowerArm', 'hand']) goal.set(b[`${id}_${s}`], { made: turnOf(b[`${id}_${s}`]), f: (W, pose) => W.chest.clone().multiply(by(swing(pose, `upperArm_${s}`, 0.2) + (id === 'upperArm' ? 0 : swing(pose, `lowerArm_${s}`, 0.12)))) }); }
  // which way a hand is really turned, seen as a hand of ours: arms that stay as they were made have hands that do too
  const handAt = Object.fromEntries(['R', 'L'].map((s) => { const id = `hand_${s}`, stays = item.arms === 'close' && goal.get(b[id]).f, back = fix[id].clone().invert(); return [s, stays ? (W, pose) => stays(W, pose).clone().multiply(back) : (W) => W[id]]; }));
  const X = V(1, 0, 0), Z = V(0, 0, 1), bendsTo = THUMB.bends.clone().applyQuaternion(TURN), held = [];
  for (const s of ['R', 'L']) fingers[s].forEach((f, i) => {
    if (!f.length) return; const id = `hand_${s}`, k1 = s === 'L' ? -1 : 1; let axis = Z.clone().multiplyScalar(k1);
    if (i === 4 && f[1]) { const d = line(f[0], f[1], fix[id]), to = bendsTo.clone(); to.x *= -k1; axis = d.cross(to); if (axis.lengthSq() < 1e-4) axis = Z.clone().multiplyScalar(k1); axis.normalize(); }
    f.forEach((o, j) => set(o, id, (W, pose) => { const v = folded[s] ? foldsOf(pose.hands[s], palms[s].curl) : pose.hands[s][i], q = handAt[s](W, pose).clone(); if (!j && i < 4) q.multiply(Q().setFromAxisAngle(X, -v[3])); let sum = 0; for (let n = 0; n <= j; n++) sum += v[n]; return q.multiply(Q().setFromAxisAngle(axis, sum)); })); held.push(...f);
  });
  // eyes of its own turn in the head, wherever that looks
  const gazing = Q(), EYES = new THREE.Euler(), eyes = found.eyes.filter((o) => under(o, b.head)); for (const o of eyes) set(o, 'head', (W) => W.head.clone().multiply(gazing));
  const order = []; (function walk(o, up) { const me = { o, up, own: o.quaternion.clone(), want: goal.get(o), now: Q() }; order.push(me); o.children.forEach((c) => { if (!c.isMesh) walk(c, me); }); })(b.pelvis, null);
  const above = turnOf(b.pelvis.parent), into = b.pelvis.parent.matrixWorld.clone().invert().multiply(root.matrixWorld);

  // what it stands on, and its body as rods, sized to it
  const points = [], pt = (id, p, r = 0) => points.push({ o: joints[id], p: p.clone().applyMatrix4(root.matrixWorld).applyMatrix4(joints[id].matrixWorld.clone().invert()), r }), A = (id, x = 0, y = 0, z = 0) => V(...rest[id]).add(V(x, y, z)), bars = [], bar = (id, to, r0, r1) => bars.push({ id, a: V(), b: V(...rest[to]).sub(V(...rest[id])), r0: r0 * k, r1: r1 * k });
  const handLong = {};
  for (const s of ['R', 'L']) {
    const ft = `foot_${s}`, toe = b[`toe_${s}`] ? at(b[`toe_${s}`]) : A(ft, 0, 0, 0.14 * k), sole = min(0.02 * k, max(0, box.min.y)), tips = fingers[s][1]; handLong[s] = palms[s]?.long || (tips.length > 1 ? at(b[`hand_${s}`]).distanceTo(at(tips.at(-1))) * 1.22 : 0.18 * k);
    const side = Q().copy(fix[ft]).invert(); for (const p of [V(rest[ft][0], sole, rest[ft][2] - 0.03 * k), V(toe.x, sole, toe.z), V(toe.x, sole, toe.z).add(V(0, 0, 0.06 * k).applyQuaternion(side))]) pt(ft, p);
    pt(`lowerLeg_${s}`, A(`lowerLeg_${s}`), 0.05 * k); pt(`upperLeg_${s}`, A(`upperLeg_${s}`), 0.075 * k); pt(`upperArm_${s}`, A(`upperArm_${s}`), 0.05 * k); pt(`lowerArm_${s}`, A(`lowerArm_${s}`), 0.04 * k); pt(`hand_${s}`, A(`hand_${s}`), 0.025 * k); if (tips.length) pt(`hand_${s}`, at(tips[0]), 0.018 * k);
    bar(`upperLeg_${s}`, `lowerLeg_${s}`, 0.08, 0.055); bar(`lowerLeg_${s}`, `foot_${s}`, 0.055, 0.04);
  }
  for (const id of ['pelvis', 'chest']) pt(id, A(id), 0.105 * k); pt('head', A('head', 0, 0.1 * k, 0), 0.105 * k); const wide = V(...rest.upperArm_L).distanceTo(V(...rest.upperArm_R)) * 0.86, chestLen = max(0.1 * k, rest.neck[1] - rest.chest[1]);
  for (const x of [-1, 1]) { bars.push({ id: 'chest', a: V(x * wide * 0.24, -0.06 * k, 0), b: V(x * wide * 0.24, chestLen * 0.7, 0), r0: 0.105 * k, r1: 0.1 * k }, { id: 'pelvis', a: V(0, 0, 0), b: V(x * 0.07 * k, 0.02 * k, 0), r0: 0.11 * k, r1: 0.11 * k }); }
  // the legs and the trunk as our own rest pose has them, for what is measured on a body at rest
  const down = (id, up, len) => { const p = rest[up]; return [p[0], p[1] - len, p[2]]; }, stands = { ...rest }; for (const s of ['R', 'L']) { const u = `upperLeg_${s}`, l = `lowerLeg_${s}`, d = (p, q) => V(...rest[p]).distanceTo(V(...rest[q])); stands[l] = down(l, u, d(u, l)); stands[`foot_${s}`] = [stands[l][0], stands[l][1] - d(l, `foot_${s}`), stands[l][2]]; }

  let rig = null; const sockets = { root }, sock = (name, id, p, turned = 0, way = null) => { const g = new THREE.Group(), o = p; sockets[name] = g; root.add(g); return () => { const q = way ? way(rig.frames, rig.pose) : rig.frame(id); g.position.copy(o).applyQuaternion(q).add(rig.at(id)); g.quaternion.copy(q); if (turned) g.rotateX(turned); }; };
  const carry = [sock('rightHand', 'hand_R', V(0, -handLong.R * 0.41, 0), PI / 2, handAt.R), sock('leftHand', 'hand_L', V(0, -handLong.L * 0.41, 0), PI / 2, handAt.L), sock('head', 'head', V(0, 0.12 * k, 0)), sock('back', 'chest', V(0, chestLen - 0.14 * k, -0.11 * k)), sock('chest', 'chest', V(0, chestLen - 0.18 * k, 0.11 * k)), sock('waist', 'pelvis', V()), sock('shoulderL', 'upperArm_L', V()), sock('shoulderR', 'upperArm_R', V()), sock('tail', 'pelvis', V(0, -0.02 * k, -0.1 * k))];
  const inverseOf = Q(); rig = posable({
    kind: 'model', group: root, joints, parts: {}, sockets, rest: stands, points, bars, fingers: () => carry.forEach((f) => f()), fromFile: {}, found, handLen: handLong, palms,
    partDims: { head: { len: 0.24 * k, width: 0.2 * k, depth: 0.22 * k }, chest: { len: chestLen, width: wide, depth: 0.21 * k }, pelvis: { len: 0.16 * k, width: 0.32 * k, depth: 0.21 * k } },
    dims: { H: k, W: 1, rt: 0.162 * k, headR: 0.12 * k, hipY: rest.pelvis[1], shoulderY: rest.upperArm_L[1], topY: rest.neck[1] },
    hips(x, y, z) { b.pelvis.position.set(rest.pelvis[0] + x, y, rest.pelvis[2] + z).applyMatrix4(into); },
    eyes, gaze(aside, up) { gazing.setFromEuler(EYES.set(-up, aside, 0)); if (rig.pose) for (const n of order) if (eyes.includes(n.o)) { n.now.copy(n.want.f(rig.frames)).multiply(n.want.made); n.o.quaternion.copy(inverseOf.copy(n.up.now).invert()).multiply(n.now); n.o.updateMatrixWorld(true); } },
    turn(pose, W) { for (const n of order) { const up = n.up ? n.up.now : above; if (n.want) { n.now.copy(n.want.f(W, pose)).multiply(n.want.made); n.o.quaternion.copy(inverseOf.copy(up).invert()).multiply(n.now); } else { n.o.quaternion.copy(n.own); n.now.copy(up).multiply(n.own); } } },
  });
  return rig;
}
