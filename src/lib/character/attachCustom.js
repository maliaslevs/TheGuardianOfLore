import { wearable } from './merfolk';
import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { steady } from './steady';
import { loadCharacterMesh } from './loadCharacterMesh';
import { modelRig, readBones } from './rig/modelRig';
import { autoBones } from './rig/autoBones';
import { holdThings } from './buildFigure';
import { buildBack } from './buildBack';
import { WEAR_KINDS } from './wearKinds';
import { wear } from './wear';
import { ownFace } from './face/modelFace';
import { SIDE_OF, putOwn, regrip } from './heldThings';
import { poseOf } from './rig/pose';

// Default size (in figure units) a model is scaled to for each attachment slot.
const SLOT_SIZE = { body: 1.8, head: 0.4, back: 0.8, chest: 0.4, waist: 0.5, shoulders: 0.3, wings: 1.3, tail: 0.9 };
const rad = THREE.MathUtils.degToRad;

export async function attachCustom(item, asset) {
  if (asset.design) return { design: asset.design, rig: null }; // (made in the fashion studio: sewn for whoever wears it)
  const { object, maxDim } = await loadCharacterMesh(asset); if (WEAR_KINDS[item.slot]) return { garment: object, rig: null }; // (fitted once it is known on whom)
  const o = clone(object);
  o.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = true;
    if (item.color) m.material = new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.6 });
  });
  steady(o); if (SIDE_OF[item.slot]) return { held: o, maxDim, source: object, rig: null }; // (how it is held is known once there is a hand)
  const holder = new THREE.Group();
  holder.add(o);
  holder.rotation.set(rad(item.rotX || 0), rad(item.rotY || 0), rad(item.rotZ || 0));
  holder.scale.setScalar(((SLOT_SIZE[item.slot] || 0.5) * (item.scale || 1)) / maxDim);
  if (item.slot === 'body') {
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(holder);
    holder.position.y = -box.min.y;
    // a model with bones we know takes poses, and everything it holds goes with it
    // (one without any gets some, see autoBones)
    let given = null; if (!readBones(holder).any) try { given = autoBones(holder, asset, `${item.rotX || 0}|${item.rotY || 0}`); } catch (err) { console.warn('No bones could be given to', asset.name, err); }
    const rig = modelRig(holder, given ? { arms: given.arms ? 'free' : 'close' } : item);
    if (rig) { if (given) rig.given = given.joints; rig.group.position.y = item.offsetY || 0; return { object: rig.group, rig, found: { ...rig.found, given: !!given } }; }
    holder.position.y += item.offsetY || 0; const found = readBones(holder, item.bones); return { object: holder, rig: null, found: { ...found, given: !found.any } };
  }
  // wings and a tail begin at the body: their front edge is on it, and a single wing its inner edge too
  if (item.slot === 'wings' || item.slot === 'tail') { holder.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(holder); holder.position.z = -box.max.z; if (item.pair) holder.position.x = 0.03 - box.min.x; }
  holder.position.x += item.offsetX || 0; holder.position.y += item.offsetY || 0; holder.position.z += item.offsetZ || 0;
  return { object: holder, rig: null };
}

// the same on the other side
const otherSide = (object) => { const g = new THREE.Group(); g.scale.x = -1; g.add(steady(clone(object))); return g; };

// Puts a character's own models on its figure, the body first. When the body is a
// model with bones, that is what is posed and what holds things from then on.
//   soon: what has to be sewn for them first comes later, all else is there · quick: and only what is at hand already
//   → { rig, sewing: until all of it is on (when `soon`), failed: [names], stiff: the body model that cannot be posed, if there is one,
//       found: which of its bones are known, with the id of its item }
export async function wearCustoms(fig, a, assets, alive = () => true, { soon = false, quick = false } = {}) {
  const failed = []; let rig = fig, stiff = null;
  const load = async (item) => { const asset = assets.find((x) => x.id === item.asset_id); if (!asset) return null; try { return { item, asset, ...(await attachCustom(item, asset)) }; } catch (e) { console.warn('Could not load model', asset.name, e); failed.push(asset.name); return null; } };
  const all = (await Promise.all(wearable(a).map(load))).filter(Boolean); if (!alive()) return { rig, failed, stiff, found: null };
  const body = all.find((x) => x.item.slot === 'body' && x.rig) || all.find((x) => x.item.slot === 'body');
  if (body?.rig) { rig = body.rig; rig.asset = body.asset; ownFace(rig, [...`${body.asset?.id}`].reduce((q, c) => (q * 31 + c.charCodeAt(0)) % 997, 7) / 97); holdThings(rig, a, rig.dims); if (a.back !== 'none') buildBack(rig, a, rig.dims); } else if (body) stiff = body.asset;
  if (a.customs.some((x) => x.slot === 'body')) fig.group.traverse((o) => { if (o.userData.proc || o.userData.bodyPart) o.visible = false; });
  for (const x of all) if (x.garment) try { wear(rig, a, x.garment, x.item, x.asset); } catch (e) { console.warn('Could not be worn', x.asset.name, e); failed.push(x.asset.name); }
  for (const x of all) if (x.object) {
    const { slot, pair } = x.item, S = rig.sockets; if (slot === 'body') { fig.sockets.root.add(x.object); continue; }
    if (slot === 'shoulders') { S.shoulderR.add(otherSide(x.object)); S.shoulderL.add(x.object); continue; }
    const at = (slot === 'wings' ? S.back : S[slot]) || S.root; if (pair) at.add(otherSide(x.object)); at.add(x.object);
  }
  let holds = false; for (const x of all) if (x.held) { const s = SIDE_OF[x.item.slot]; holds = true; putOwn(rig, x.held, x.maxDim, x.item, x.asset, s, x.source); if (x.item.pair) putOwn(rig, steady(clone(x.held)), x.maxDim, x.item, x.asset, s === 'R' ? 'L' : 'R', x.source); }
  if (holds) { regrip(rig, a); if (rig === fig && rig.pose) rig.set(poseOf(a)); }
  const cloth = all.filter((x) => x.design), late = cloth.filter(() => rig.shape && !stiff), needle = late.length ? await import('@/lib/fashion/sewn') : null; if (!alive()) return { rig, failed, stiff, found: null }; if (cloth.length && !late.length) failed.push(...cloth.map((x) => `${x.asset.name} (what you design fits the app’s own bodies, not uploaded ones yet)`));
  const sewing = late.length ? Promise.all(late.map((x) => needle.wearSewn(rig, a, x.design, { alive, known: quick, first: soon }).then(() => '', (e) => { console.warn('Could not be sewn', x.asset.name, e); return x.asset.name; }))).then((l) => l.filter(Boolean)) : null;
  if (sewing && !soon) failed.push(...await sewing);
  return { rig, sewing: soon ? sewing : null, failed, stiff, found: body?.found ? { ...body.found, item: body.item.id } : null };
}