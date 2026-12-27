import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { steady } from './steady';
import { loadCharacterMesh } from './loadCharacterMesh';
import { modelRig, readBones } from './rig/modelRig';
import { autoBones } from './rig/autoBones';
import { holdThings } from './buildFigure';
import { buildBack } from './buildBack';

// Default size (in figure units) a model is scaled to for each attachment slot.
const SLOT_SIZE = { body: 1.8, head: 0.4, rightHand: 0.7, leftHand: 0.7, back: 0.8, chest: 0.4, waist: 0.5 };
const rad = THREE.MathUtils.degToRad;

export async function attachCustom(item, asset) {
  const { object, maxDim } = await loadCharacterMesh(asset);
  const o = clone(object);
  o.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = true;
    if (item.color) m.material = new THREE.MeshStandardMaterial({ color: item.color, roughness: 0.6 });
  });
  steady(o); const holder = new THREE.Group();
  holder.add(o);
  holder.rotation.set(rad(item.rotX || 0), rad(item.rotY || 0), 0);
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
  holder.position.y += item.offsetY || 0;
  return { object: holder, rig: null };
}

// Puts a character's own models on its figure, the body first. When the body is a
// model with bones, that is what is posed and what holds things from then on.
//   → { rig, failed: [names], stiff: the body model that cannot be posed, if there is one,
//       found: which of its bones are known, with the id of its item }
export async function wearCustoms(fig, a, assets, alive = () => true) {
  const failed = []; let rig = fig, stiff = null;
  const load = async (item) => { const asset = assets.find((x) => x.id === item.asset_id); if (!asset) return null; try { return { item, asset, ...(await attachCustom(item, asset)) }; } catch (e) { console.warn('Could not load model', asset.name, e); failed.push(asset.name); return null; } };
  const all = (await Promise.all(a.customs.map(load))).filter(Boolean); if (!alive()) return { rig, failed, stiff, found: null };
  const body = all.find((x) => x.item.slot === 'body' && x.rig) || all.find((x) => x.item.slot === 'body');
  if (body?.rig) { rig = body.rig; rig.asset = body.asset; holdThings(rig, a, rig.dims); if (a.back !== 'none') buildBack(rig, a, rig.dims); } else if (body) stiff = body.asset;
  if (a.customs.some((x) => x.slot === 'body')) fig.group.traverse((o) => { if (o.userData.proc || o.userData.bodyPart) o.visible = false; });
  for (const x of all) (x.item.slot === 'body' ? fig.sockets.root : rig.sockets[x.item.slot] || rig.sockets.root).add(x.object);
  return { rig, failed, stiff, found: body?.found ? { ...body.found, item: body.item.id } : null };
}