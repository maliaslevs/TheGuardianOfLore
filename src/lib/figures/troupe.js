import * as THREE from 'three';
import { parseAppearance } from '@/lib/character/catalog';
import { bodyOnly, looksOf, makePerson, partsNeeded } from '@/lib/character/makePerson';
import { RACE_PRESETS } from '@/lib/character/racePresets';
import { blendPoses, poseOf } from '@/lib/character/rig/pose';
import { createBench } from '@/lib/models/bench';
import { APP_SECTIONS } from '@/lib/models/list';
import { asPosed } from '@/lib/room/decor/person';
import { modelIn, personIn, raceIn } from './scene';

// Makes the figures of a scene (see scene.js): characters, uploaded models and whatever else is in the 3D Models library.
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), B = () => new THREE.Box3();
let shelf = null; const itemOf = (id) => { shelf ||= new Map(APP_SECTIONS.flatMap((s) => s.parts.flatMap(([, l]) => l.map((x) => [x.id, x]))).reverse()); return shelf.get(id) || null; };

// Someone's looks here, in their pose · known: { cards: { id: lore card }, assets, ready }
//   → { a } , { lost: why they can't be shown }, { item } for what is no person, or null while that isn't known yet
export function lookOf(f, { cards = {}, assets = [], ready = true }) {
  const who = personIn(f), up = modelIn(f), kind = raceIn(f); let a;
  if (who) { const card = cards[who]; if (!card) return { lost: 'This character’s lore card no longer exists.' }; if (!card.appearance) return { lost: 'This character has no 3D look any more. Make one on their lore card.' }; a = parseAppearance(card.appearance); }
  else if (up) { const asset = assets.find((x) => x.id === up); if (!asset) return ready ? { lost: 'This 3D model has been deleted.' } : null; if (asset.area === 'decor') return { item: { id: f.from, label: asset.name, kind: 'model', asset }, version: asset.file_uri }; a = bodyOnly(asset.id); }
  else if (kind) { const race = RACE_PRESETS.find((r) => r.id === kind); if (!race) return { lost: 'This kind of figure is no longer in the app.' }; a = parseAppearance(JSON.stringify(race.patch)); }
  else { const item = itemOf(f.from); return item ? { item } : { lost: 'This is no longer in the app.' }; }
  if (f.mood) a = { ...a, face: { ...a.face, mood: f.mood } }; for (const [s, slot] of [['R', 'rightHand'], ['L', 'leftHand']]) if (f[s]) a = { ...a, [slot]: f[s], customs: a.customs.filter((c) => c.slot !== slot) };
  return { a: asPosed(a, f.ps) };
}
// What they are made of, in letters: only when this changes are they made again. null: wait, it isn't all known yet
export function madeOf(f, known) {
  const look = lookOf(f, known); if (!look) return null; if (!look.a) return look.item ? `item ${f.from} ${look.version || ''}` : `lost ${look.lost}`;
  const parts = partsNeeded(look.a); if (parts.length && known.ready === false) return null;
  return `person ${f.from} ${looksOf(look.a)} ${parts.map((id) => { const x = known.assets.find((y) => y.id === id); return x ? `${x.file_uri}${x.joints || ''}${x.hold || ''}${x.design || ''}` : '-'; }).join()}`;
}

// ── the body as a few rods, each with the name of its joint: what a click meets, and how much space it takes ──
const LIMBS = [['pelvis', 'stomach', 0.15], ['stomach', 'chest', 0.14], ['chest', 'neck', 0.15], ['neck', 'head', 0.06], ...['R', 'L'].flatMap((s) => [[`upperArm_${s}`, `lowerArm_${s}`, 0.055], [`lowerArm_${s}`, `hand_${s}`, 0.048], [`upperLeg_${s}`, `lowerLeg_${s}`, 0.085], [`lowerLeg_${s}`, `foot_${s}`, 0.062]])];
function rodsOf(rig) {
  const k = rig.rest.head[1] / 1.6, h = rig.headUp || 1, way = (id, v) => v.multiplyScalar(k).applyQuaternion(rig.frame(id)).add(rig.at(id)), rods = LIMBS.map(([a, b, r]) => ({ id: a, a: rig.at(a), b: rig.at(b), r: r * k }));
  rods.push({ id: 'head', a: way('head', V(0, 0.06 * h, 0.01)), b: way('head', V(0, 0.17 * h, 0.01)), r: 0.115 * k * h });
  for (const s of ['R', 'L']) rods.push({ id: `hand_${s}`, a: rig.at(`hand_${s}`), b: way(`hand_${s}`, V(0, -0.11, 0)), r: 0.05 * k }, { id: `foot_${s}`, a: way(`foot_${s}`, V(0, -0.035, -0.03)), b: way(`foot_${s}`, V(0, -0.035, 0.13)), r: 0.045 * k }); return rods;
}
// all that can be seen of it, in the space of `top`
function seen(top) {
  top.updateWorldMatrix(true, true); const box = B(), e = B(), inv = top.matrixWorld.clone().invert();
  top.traverseVisible((o) => { if (!o.isMesh || o.isSkinnedMesh || !o.geometry?.attributes.position) return; if (o.isInstancedMesh) { box.union(e.setFromObject(o)); return; } o.geometry.computeBoundingBox(); box.union(e.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); }); return box.isEmpty() ? box : box.applyMatrix4(inv);
}
const near = (a, b) => Object.keys({ ...a.joints, ...b.joints }).every((id) => (a.joints[id] || [0, 0, 0]).every((v, i) => Math.abs(v - (b.joints[id]?.[i] || 0)) < 0.02));

export function createTroupe() {
  let bench = null, line = Promise.resolve(); // (one thing after another is made on the bench)
  const person = async (a, assets, alive) => {
    const man = await makePerson(a, assets, alive); if (!man) return null; const faces = []; man.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } if (o.userData.express) faces.push(o); });
    const { rig, stiff } = man, can = !stiff && !!rig.rest; let way = null, posed = JSON.stringify(poseOf(a));
    const sleep = (id) => faces.forEach((o) => { o.userData.asleep = id === 'asleep'; }); sleep(a.pose);
    return {
      object: man.group, rig: can ? rig : null, stiff: stiff?.name || '', faces, note: man.lost ? 'The 3D model of this character could not be found, so the app’s own figure stands in.' : man.failed.length ? `Could not load: ${[...new Set(man.failed)].join(', ')}.` : '', free: man.free,
      rods: () => (can ? rodsOf(rig) : null),
      box() { const box = seen(man.group), e = B(); if (can) for (const { a: p, b: q, r } of rodsOf(rig)) box.union(e.setFromPoints([p, q]).expandByScalar(r)); else if (box.isEmpty()) box.setFromObject(man.group); return box; },
      // goes to a pose, by itself unless `now` → whether that is another one
      pose(b, now) { if (!can) return false; const to = poseOf(b), key = JSON.stringify(to); sleep(b.pose); if (key === posed) return false; posed = key; const from = rig.pose, h = rig.height; way = null; rig.set(to); if (now || !from || near(from, to)) return true; way = { from, to, h, high: rig.height, t: 0 }; rig.set(from, { hold: h }); return true; },
      took(pose) { way = null; posed = JSON.stringify(pose); },
      step(dt) { if (!way) return false; way.t = Math.min(1, way.t + dt / 0.3); const k = way.t * way.t * (3 - 2 * way.t); if (way.t >= 1) { rig.set(way.to); way = null; } else rig.set(blendPoses(way.from, way.to, k), { hold: way.h + (way.high - way.h) * k }); return true; },
      settle() { if (way) { rig.set(way.to); way = null; } }, moved() { rig?.moved?.(); },
    };
  };
  const thing = async (item, assets, alive) => {
    bench ||= createBench(); const made = await bench.make(item, { assets }); if (!alive()) { made.free(); return null; }
    const object = new THREE.Group(), box = made.focus.clone(), c = box.getCenter(V()), size = box.getSize(V()), long = Math.max(size.x, size.y, size.z), k = item.kind === 'model' && (long > 8 || long < 0.03) ? 1 / long : 1; // (an upload may be measured in anything)
    made.object.position.sub(V(c.x, box.min.y, c.z)); object.add(made.object); object.scale.setScalar(k); object.traverse((o) => { if (o.isMesh && o.receiveShadow !== true && !o.material?.transparent) o.receiveShadow = true; });
    const local = B().setFromCenterAndSize(V(0, (size.y * k) / 2, 0), size.multiplyScalar(k)), none = () => false;
    return { object, rig: null, stiff: '', faces: [], note: '', free: made.free, rods: () => null, box: () => local.clone(), pose: none, took: none, step: () => false, settle: none, moved: none };
  };
  return {
    // → what was made, null when it is no longer wanted
    make(f, known, alive) {
      const look = lookOf(f, known); if (look.a) return person(look.a, known.assets, alive);
      if (!look.item) return Promise.resolve(null); const run = line.then(() => (alive() ? thing(look.item, known.assets, alive) : null)); line = run.catch(() => {}); return run;
    },
    dispose() { line.finally(() => bench?.dispose()); },
  };
}
