import * as THREE from 'three';
import { enliven } from './alive';

// The face of an uploaded model: when its maker gave it shapes to blink, smile or talk with (as ARKit, VRM, Ready
// Player Me, Reallusion and Blender models have), or eyes that can turn, it comes alive like our own. A model without
// any of these keeps the face it was made with; its head still turns to what it looks at.
const { max, min } = Math, plain = (s) => s.replace(/^.*[.:]/, '').toLowerCase().replace(/[^a-z0-9]/g, '');
// what each shape does, by its name: [which movement, which way, the names]. The first row that fits counts
const PARTS = [
  ['shut', 1, /^(eyes?blink|blink|eyes?close|eyesclosed|fcleyeclose|vrcblink)(l|r|left|right|both)?$/], ['wide', 1, /^eyes?wide(l|r|left|right)?$/],
  ['smile', 1, /^(mouthsmile|smile|fclmthjoy|fclmthfun)(l|r|left|right)?$/], ['smile', -1, /^(mouthfrown|frown|fclmthsorrow|fclmthangry)(l|r|left|right)?$/],
  ['inner', 1, /^(browinnerup|browraiseinner|fclbrwsorrow)(l|r|left|right)?$/], ['inner', -1, /^(browdown|browdrop|browlowerer|fclbrwangry)(l|r|left|right)?$/], ['lift', 1, /^(browouterup|browraiseouter|browup|browsup|browraise|fclbrwsurprised)(l|r|left|right)?$/],
  ['open', 1, /^(jawopen|mouthopen|vopen|fclmtha|visemeaa|vrcvaa|aa|a|ah)$/],
  ['lookL', 1, /^eyelook(inleft|outright)$/], ['lookR', 1, /^eyelook(outleft|inright)$/], ['lookU', 1, /^eyelookup(left|right)$/], ['lookD', 1, /^eyelookdown(left|right)$/],
];
// shapes for a whole face, for models that have only those
const WHOLE = [['smile', 1, /^(joy|happy|fclalljoy|fun|relaxed)$/], ['smile', -1, /^(sorrow|sad|fclallsorrow)$/], ['inner', -1, /^(angry|fclallangry)$/], ['lift', 1, /^(surprised|fclallsurprised)$/]];

export function shapesOf(object) {
  const out = []; object.traverse((m) => { const names = m.isMesh && m.morphTargetInfluences && m.morphTargetDictionary; if (!names) return; for (const [name, i] of Object.entries(names)) { const id = plain(name), hit = PARTS.find(([, , fit]) => fit.test(id)); if (hit) out.push({ m, i, k: hit[0], way: hit[1], was: m.morphTargetInfluences[i] }); } });
  const has = new Set(out.map((q) => q.k)); object.traverse((m) => { const names = m.isMesh && m.morphTargetInfluences && m.morphTargetDictionary; if (!names) return; for (const [name, i] of Object.entries(names)) { const hit = WHOLE.find(([k, , fit]) => !has.has(k) && fit.test(plain(name))); if (hit) out.push({ m, i, k: hit[0], way: hit[1], was: m.morphTargetInfluences[i] }); } });
  return out;
}

// rig: a model that takes poses (see rig/modelRig.js) → whether its face can do anything
export function ownFace(rig, seed = 1) {
  const shapes = shapesOf(rig.group), eyes = rig.eyes?.length > 0; if (!shapes.length && !eyes) return false;
  let mesh = null, most = -1; rig.group.traverse((o) => { if (!o.isMesh || !o.visible) return; const n = shapes.filter((q) => q.m === o).length * 1e7 + o.geometry.attributes.position.count; if (n > most) { most = n; mesh = o; } }); if (!mesh) return false;
  const M = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), none = new THREE.Quaternion(), k = rig.rest.head[1] / 1.6;
  enliven(mesh, { eye: [0, 0.07 * k, 0.07 * k], seed, space: () => M.compose(rig.at('head', p), rig.frame('head') || none, one).premultiply(rig.group.matrixWorld), set(o) {
    const [a, u] = o.look, to = { shut: max(o.shut, -o.lid * (1 - o.shut)), wide: max(0, o.lid * 3), smile: o.smile, inner: o.inner, lift: o.lift, open: o.open * 1.1, lookL: eyes ? 0 : -a * 2, lookR: eyes ? 0 : a * 2, lookU: u * 2.5, lookD: -u * 2.5 };
    for (const q of shapes) q.m.morphTargetInfluences[q.i] = max(0, min(1, q.was + max(0, to[q.k] * q.way))); if (eyes) rig.gaze(a, u);
  } }); return true;
}
