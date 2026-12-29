import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadCharacterMesh } from '@/lib/character/loadCharacterMesh';
import { steady } from '@/lib/character/steady';
import { settingOf } from '@/lib/character/rig/autoBones';
import { limbsOf, toOwn, withChains } from './limbs';
import { bonesOf, tie, weighed } from './tie';
import { ACTS, actsOf, moverOf, wear } from './move';

// An uploaded model as a living creature: its joints are found (see limbs.js) or its own bones used, and it moves as its body lets it.
//   setting, kept on the model beside the joints of a person (CharacterAsset.joints, JSON): { creature: { tip: [quarter turns over, sideways],
//     turn, kind, legs, wings, tail, arms, chains: only those put right by hand, tune (see move.js), own: false to leave its own bones alone, clips: { act: the name of a movement of its file, or '' for the app's } } }
export const creatureOf = (asset) => { const c = settingOf(asset).creature; return c && typeof c === 'object' && !Array.isArray(c) ? c : {}; };
export const withCreature = (asset, c) => { const all = { ...settingOf(asset) }, full = Object.fromEntries(Object.entries(c || {}).filter(([, v]) => v !== undefined && v !== null && !(typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length))); if (Object.keys(full).length) all.creature = full; else delete all.creature; return Object.keys(all).length ? JSON.stringify(all) : ''; };
const fileOf = (asset) => (asset.make ? Promise.resolve({ object: asset.make() }) : loadCharacterMesh(asset)); // (make: one of the app's own animals, see tame.js)
const { max, min, abs, PI } = Math, shapes = new Map(), found = new Map(), KEEP = 8, remember = (m, k, p) => { p.catch(() => m.delete(k)); m.set(k, p); while (m.size > KEEP) m.delete(m.keys().next().value); return p; };

// its triangles as it stands, bones and all
export function trianglesOf(object) {
  object.updateMatrixWorld(true); let n = 0; const list = []; object.traverse((m) => { if (m.isMesh && m.geometry?.attributes.position) { list.push(m); n += Math.floor((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3) * 9; } }); const out = new Float32Array(n), v = new THREE.Vector3(); let o = 0;
  for (const m of list) { if (m.isSkinnedMesh) m.skeleton.update(); const p = m.geometry.attributes.position, ix = m.geometry.index, c = Math.floor((ix ? ix.count : p.count) / 3) * 3, had = m.isSkinnedMesh || m.morphTargetInfluences?.length ? new Float32Array(p.count * 3).fill(NaN) : null; for (let i = 0; i < c; i++) { const k = ix ? ix.getX(i) : i; if (had) { if (Number.isNaN(had[k * 3])) { m.getVertexPosition(k, v).applyMatrix4(m.matrixWorld); had[k * 3] = v.x; had[k * 3 + 1] = v.y; had[k * 3 + 2] = v.z; } out[o++] = had[k * 3]; out[o++] = had[k * 3 + 1]; out[o++] = had[k * 3 + 2]; } else { v.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld); out[o++] = v.x; out[o++] = v.y; out[o++] = v.z; } } }
  return out;
}
const ownBones = (object) => { const used = new Set(); object.traverse((m) => { if (m.isSkinnedMesh) m.skeleton.bones.forEach((b) => used.add(b)); }); return [...used]; };
const nameOf = (b) => String(b.userData?.name || b.name || '');
// bones that say what they are tell which end is the head
const aheadBy = (bones) => { const mid = (re) => { const l = bones.filter((b) => re.test(nameOf(b)) && !/nub|end$/i.test(nameOf(b))).map((b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld)); return l.length ? l.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(l.length) : null; }, head = mid(/head|skull|jaw|snout|muzzle|beak/i), tail = mid(/tail/i), hips = mid(/hip|pelvis|root|spine/i); if (!head || !(tail || hips)) return null; const d = head.sub(tail || hips); return (J) => { const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][J.turn], z = d.x * s + d.z * c; return abs(z) > J.long * 0.05 ? Math.sign(z) : 0; }; };
const standing = (object, tip) => { const o = clone(object), h = new THREE.Group(), t = Array.isArray(tip) ? tip : [0, 0]; h.add(o); o.rotation.set(((t[0] || 0) * PI) / 2, 0, ((t[1] || 0) * PI) / 2, 'YXZ'); h.updateMatrixWorld(true); return h; };

// ── movements that came with the file ──
const CLIP = { stand: /idle|stand|breath|wait/i, walk: /walk|crawl|slither|creep/i, run: /run|gallop|trot|sprint|canter/i, fly: /fly|flap|glide|soar|hover/i, graze: /eat|graz|feed|peck|drink/i, rest: /sleep|\blie\b|\blay|\brest\b(?! ?pose)|\bsit/i, swim: /swim/i };
const clipName = (c) => c.name.replace(/^.*\|/, '').replace(/[_.]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim() || 'Movement';
const clipsOf = (object) => { const out = [], names = new Set(); object.traverse((o) => { for (const c of o.animations || []) if (c.duration > 0.05 && c.tracks.length && !names.has(c.name)) { names.add(c.name); out.push(c); } }); return out; };
// how fast a movement carries it over the ground, in its own lengths a second: while a foot is down, the ground goes back under it as fast as the foot does
function paceOf(object, clip, J) {
  const bones = ownBones(object); if (!bones.length) return { pace: 0, gone: 0 }; const mixer = new THREE.AnimationMixer(object), N = 28, P = [], v = new THREE.Vector3(); mixer.clipAction(clip).play(); for (let i = 0; i <= N; i++) { mixer.setTime((clip.duration * i * 0.9999) / N); object.updateMatrixWorld(true); P.push(bones.map((b) => toOwn(J, v.setFromMatrixPosition(b.matrixWorld).toArray()))); } mixer.stopAllAction(); mixer.uncacheRoot(object);
  const dt = clip.duration / N, low = bones.map((_, i) => min(...P.map((q) => q[i][1]))), floor = min(...low), feet = bones.map((_, i) => i).filter((i) => low[i] < floor + J.high * 0.12), speeds = []; for (const i of feet) for (let k = 0; k < N; k++) if (max(P[k][i][1], P[k + 1][i][1]) < low[i] + J.high * 0.03) speeds.push(-(P[k + 1][i][2] - P[k][i][2]) / dt); speeds.sort((a, b) => a - b); const mid = speeds.length ? speeds[Math.floor(speeds.length * 0.6)] : 0;
  const hips = bones.reduce((n, b, i) => n + P[N][i][2] - P[0][i][2], 0) / bones.length; return abs(hips) > 0.25 ? { pace: 0, gone: hips } : { pace: max(0, mid), gone: 0 }; // (gone: it walks away from its place, and starts there again)
}

// How it lies and where its joints are, worked out once for each way it is set. A model that lies on its belly as printed ones do is stood up by itself.
const FORM = ['tip', 'turn', 'kind', 'legs', 'wings', 'tail', 'arms', 'own'];
export function shapeOf(asset, set = {}) {
  const form = Object.fromEntries(FORM.filter((k) => set[k] !== undefined).map((k) => [k, set[k]])), key = `${asset.id}|${asset.pieces || ''}|${JSON.stringify(form)}`; if (shapes.has(key)) return shapes.get(key);
  return remember(shapes, key, (async () => {
    const { object } = await fileOf(asset); await new Promise((r) => setTimeout(r)); const look = (tip) => { const h = standing(object, tip), own = ownBones(h), T = trianglesOf(h); return { tip, bones: own.length, clips: clipsOf(h), heavy: Math.round(T.length / 9), J: limbsOf(T, { ...form, ahead: own.length > 5 ? aheadBy(own) : null }) }; };
    let S = look(form.tip || [0, 0]); if (!form.tip && form.turn === undefined && !(S.J?.found.legs >= 2) && !S.clips.length) { const other = look([3, 0]); if (other.J?.found.legs && other.J.sure > 0.2 && other.J.stands > max(other.J.found.legs > 1 ? 0.15 : 0.3, (S.J?.stands || 0) * 1.6 + 0.12)) S = other; } if (!S.J) throw new Error('No shape could be made out in this model'); return S;
  })());
}
// … and which bone each spot of it goes with
async function studied(asset, set) {
  const S = await shapeOf(asset, set), key = `${asset.id}|${asset.pieces || ''}|${JSON.stringify([...FORM.map((k) => set[k] ?? null), set.chains || {}])}`; if (found.has(key)) return found.get(key);
  return remember(found, key, (async () => {
    const J = withChains(S.J, set.chains), out = { ...S, J, kept: null, follow: null }; if (S.bones <= 5 || set.own === false) return out;
    const { object } = await fileOf(asset), list = bonesOf(J), v = new THREE.Vector3(), Q = weighed(J, list); // (its own bones: each goes with the one of ours that it lies along)
    out.follow = ownBones(standing(object, S.tip)).map((b) => { v.setFromMatrixPosition(b.matrixWorld); const kids = b.children.filter((c) => c.isBone); if (kids.length) { const m = new THREE.Vector3(); kids.forEach((c) => m.add(new THREE.Vector3().setFromMatrixPosition(c.matrixWorld))); v.lerp(m.divideScalar(kids.length), 0.45); } return Q.ix[J.S.nearest(v.x, v.y, v.z) * Q.K]; }); return out;
  })());
}

// asset: the upload · set: how it is set (as kept on it) · long: how long it is drawn along its longest side · metre: how many metres that is, for its pace (as long as it is drawn without) · paint: { m0: '#…' } one colour for each material
//   → { object: standing on y 0 with its head to +z, J, acts: what it can do, names: the movements of its file, step(dt, { act, speed, turn, ground, look }) → how far it has gone, as it is drawn, usual(act): its own speed in metres a second, up(): how much it is in the air (0–1),
//       tune(t), dye(paint): in other colours, grow(metres), still(): as it was made, box, size, hues, heavy, ownBones, free() }
export async function livingCreature(asset, { set = creatureOf(asset), long = 1, metre = long, paint = null, seed = 0 } = {}) {
  const S = await studied(asset, set), { J } = S, { object: raw } = await fileOf(asset), holder = standing(raw, S.tip), mats = new Map(), hues = [], made = [], v = new THREE.Vector3(), scale = long / J.long; let tune = set.tune || {};
  const dressed = (root) => root.traverse((m) => { if (!m.isMesh) return; const one = (q) => { if (!mats.has(q)) { const i = mats.size, k = q.clone(), to = paint?.[`m${i}`]; made.push(k); mats.set(q, k); hues.push({ key: `m${i}`, hex: `#${(q.color || new THREE.Color('#fff')).getHexString()}`, part: q.name && q.name.length < 28 ? q.name : `Color ${i + 1}`, tint: !!q.map }); if (/^#[0-9a-f]{6}$/i.test(to || '') && k.color) k.color.set(to); } return mats.get(q); }; m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material); m.castShadow = true; m.frustumCulled = false; }); dressed(holder);
  let mover = moverOf(J, tune, { metre, seed }); const own = S.follow ? ownBones(holder) : [], pace = new Map(); let bones, frame, links = null, mixer = null, now = null;
  if (own.length) { // its own bones move it: ours are only counted, and each of its own goes along with one of them
    const probe = new THREE.Group(); ({ frame, bones } = tie(probe, J, { list: bonesOf(J), skins: [] })); steady(holder);
    const deep = (o) => { let n = 0; for (let p = o.parent; p; p = p.parent) n++; return n; }; links = own.map((b, i) => ({ b, i: S.follow[i], rest: b.matrixWorld.clone(), local: b.matrix.clone(), n: deep(b) })).sort((a, b) => a.n - b.n);
  } else { const t = tie(holder, J, S.kept); ({ frame, bones } = t); S.kept ||= { list: t.list, skins: t.skins }; }
  const object = new THREE.Group(), body = new THREE.Group(), F = frame.matrix.clone(), back = F.clone().invert(); object.add(body); body.add(holder); new THREE.Matrix4().makeScale(long, long, long).multiply(back).decompose(body.position, body.quaternion, body.scale); const place = body.position.clone();
  let film = holder; if (S.clips.length && !links) { film = standing(raw, S.tip); dressed(film); film.visible = false; body.add(film); } // (movements without bones are shown on a copy as it came)
  const chosen = {}; for (const act of Object.keys(ACTS)) { const w = set.clips?.[act], c = w === '' ? null : w ? S.clips.find((q) => q.name === w) : S.clips.find((q) => CLIP[act].test(clipName(q))); if (c) chosen[act] = c; }
  const order = Object.keys(ACTS), acts = [...new Set([...actsOf(J), ...Object.keys(chosen)])].sort((a, b) => order.indexOf(a) - order.indexOf(b)), clipOf = (act) => (act.startsWith('clip:') ? S.clips.find((c) => c.name === act.slice(5)) : chosen[act]), moves = (act) => act === 'walk' || act === 'run', paced = (c) => { if (!pace.has(c)) pace.set(c, paceOf(standing(raw, S.tip), c, J)); return pace.get(c); };
  const usual = (act) => { const c = clipOf(act); if (c && moves(act)) { const { pace: p, gone } = paced(c), q = p || abs(gone) / c.duration; if (q > 0.02) return q * metre * (tune.speed || 1); } return act.startsWith('clip:') ? 0 : mover.usual(act); };
  const M = new THREE.Matrix4(), A = new THREE.Matrix4(), unit = new THREE.Vector3(), rest = () => { for (const { b, local } of links || []) local.decompose(b.position, b.quaternion, b.scale); };
  const follow = () => { // each of its own bones, moved as the one of ours it goes with has moved from its rest (counted in the holder's own frame, where it stood when it was looked at)
    const moved = bones.map((_, i) => new THREE.Matrix4().compose(mover.at[i], mover.rot[i], unit.setScalar(mover.size[i])).multiply(A.makeTranslation(...mover.list[i].a.map((q) => -q))).premultiply(F).multiply(back)), done = new Map(); let un = null;
    for (const { b, i, rest: was } of links) { const to = new THREE.Matrix4().multiplyMatrices(moved[i], was); done.set(b, to); let up = done.get(b.parent); if (!up) { if (!un) { holder.updateWorldMatrix(true, true); un = holder.matrixWorld.clone().invert(); } up = new THREE.Matrix4().multiplyMatrices(un, b.parent.matrixWorld); } M.copy(up).invert().multiply(to).decompose(b.position, b.quaternion, b.scale); }
  };
  const quit = () => { if (!now) return; mixer.stopAllAction(); now = null; body.position.copy(place); if (film !== holder) { film.visible = false; holder.visible = true; } };
  const play = (act, dt, speed) => {
    const c = clipOf(act); if (!c) { quit(); return false; } mixer ||= new THREE.AnimationMixer(film); if (!now) { rest(); if (film !== holder) { film.visible = true; holder.visible = false; } } if (now?.c !== c) { const next = mixer.clipAction(c); next.reset().play(); if (now) next.crossFadeFrom(now.a, 0.35); now = { c, a: next }; }
    const { pace: p, gone } = moves(act) ? paced(c) : { pace: 0, gone: 0 }, v0 = p || abs(gone) / c.duration; mixer.update(dt * (v0 > 0.02 ? max(0.2, min(4, speed / metre / v0)) : tune.speed || 1)); body.position.copy(place); if (gone) body.position.z -= (gone * long * now.a.time) / c.duration; return true;
  };
  const box = new THREE.Box3(); for (const x of [J.S.lo[0], J.S.hi[0]]) for (const y of [J.S.lo[1], J.S.hi[1]]) for (const z of [J.S.lo[2], J.S.hi[2]]) box.expandByPoint(v.set(...toOwn(J, [x, y, z])).multiplyScalar(long));
  return {
    object, J, acts, usual, box, long, scale, hues, heavy: S.heavy, ownBones: S.bones, tip: S.tip, size: box.getSize(new THREE.Vector3()), names: S.clips.map((c) => ({ id: c.name, label: clipName(c) })), chosen: Object.fromEntries(Object.entries(chosen).map(([k, c]) => [k, c.name])), up: () => (now ? (now.c === chosen.fly ? 1 : 0) : mover.st.fly || 0), tune(t) { tune = t || {}; mover.tune(tune); }, dye(p) { let i = 0; for (const k of made) { const to = p?.[`m${i}`]; if (k.color) k.color.set(/^#[0-9a-f]{6}$/i.test(to || '') ? to : hues[i].hex); i += 1; } }, grow(m) { metre = m; const { st } = mover; mover = moverOf(J, tune, { metre, seed }); Object.assign(mover.st, st); }, // (grow: it is so many metres long now, and goes at the pace of one that size)
   
    step(dt, o = {}) { const act = o.act || acts[0], speed = o.speed ?? usual(act); if (play(act, dt, speed)) { mover.st.v = speed; return (speed * dt * long) / metre; } mover.step(dt, { ...o, act, speed, ground: o.ground ? (x, z) => o.ground(x * long, z * long) / long : null }); if (links) follow(); else wear(mover, bones); return (mover.st.v * dt * long) / metre; },
    still() { quit(); if (links) rest(); else bones.forEach((b, i) => { b.position.set(...mover.list[i].a); b.quaternion.identity(); b.scale.setScalar(1); }); },
    free() { mixer?.stopAllAction(); made.forEach((m) => m.dispose()); object.traverse((m) => { if (m.isSkinnedMesh) m.skeleton.dispose(); }); object.removeFromParent(); },
  };
}

// What it does by itself when nobody tells it: stands about, eats, walks a little, now and then runs or flies.
const OFTEN = { stand: [3, 3, 6], walk: [4, 4, 8], run: [1.6, 3, 5], fly: [2.4, 6, 11], graze: [2.2, 4, 8], rest: [1, 7, 12], swim: [3, 6, 12] };
export function ofItsOwn(acts, dice = Math.random) {
  const can = acts.filter((a) => OFTEN[a]); let act = can.includes('stand') ? 'stand' : can[0] || acts[0], left = 2.5; return (dt) => { left -= dt; if (left <= 0 && can.length > 1) { const others = can.filter((a) => a !== act && !(act === 'rest' && a !== 'stand')), all = others.reduce((n, a) => n + OFTEN[a][0], 0); let r = dice() * all; act = others.find((a) => (r -= OFTEN[a][0]) <= 0) || others[0]; const [, a, b] = OFTEN[act]; left = a + dice() * (b - a); } return act; };
}
