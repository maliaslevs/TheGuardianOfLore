import * as THREE from 'three';
import { base44 } from '@/api/base44Client';
import { parseModel, readModel } from '../loadCharacterMesh';
import { cutModel, settlePart } from './cutModel';
import { BONES, BONE, baseOf, mirrorId, restJoints } from './skeleton';

// Body part files ("kits"). A kit is one 3D file holding any number of body
// parts, each a separate object named after its part, modelled in place on
// the reference body (download it from the creator) in its rest pose:
// metres, Y up, facing +Z, arms hanging down. Names are matched loosely, so
// "upperArm_L", "UpperArm.L", "upper_arm_left" and "L_UpperArm" all work.
// A part given for one side only is mirrored for the other.
//
// Optional shape keys (morph targets) named "muscle" and "fat" on a part are
// driven by its Muscle and Fat sliders (1 = the most); without them the part
// just gets a little wider.
//
// Kits come from two places:
//  - files in src/assets/character/parts/ (shipped with the app), and
//  - 3D models uploaded to the user's model library.
// A file with no recognisable part names may be a whole body: then it is cut
// into parts at its joints (see cutModel.js). Anything else is a single part,
// used for whichever part it is chosen for.

const BUNDLED = import.meta.glob('/src/assets/character/parts/*.{glb,gltf,fbx,obj}', { eager: true, query: '?url', import: 'default' });
const fileName = (p) => p.split('/').pop();
const pretty = (n) => n.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');

export function listKits(assets = []) {
  return [
    ...Object.entries(BUNDLED).map(([path, url]) => ({ id: `file:${fileName(path)}`, label: pretty(fileName(path)), url, format: fileName(path).split('.').pop().toLowerCase(), source: 'app' })),
    ...assets.filter((x) => ['glb', 'gltf', 'fbx', 'obj', 'stl'].includes(x.format)).map((x) => ({ id: `asset:${x.id}`, label: x.name, asset: x, format: x.format, source: 'upload' })),
  ];
}

// The part files an appearance uses.
export const kitsIn = (a) => [...new Set([a.shape?.kit, ...Object.values(a.shape?.parts || {}).map((p) => p.model)].filter((k) => k && k !== 'builtin'))];

// ---- name matching ---------------------------------------------------------

const ALIASES = {
  pelvis: ['pelvis', 'hips', 'hip'], stomach: ['stomach', 'abdomen', 'belly', 'waist', 'spine'], chest: ['chest', 'torso', 'ribcage', 'upperbody'],
  neck: ['neck'], head: ['head', 'skull'],
  upperArm: ['upperarm', 'arm', 'bicep'], lowerArm: ['lowerarm', 'forearm'], hand: ['hand', 'palm'],
  upperLeg: ['upperleg', 'thigh'], lowerLeg: ['lowerleg', 'shin', 'calf', 'leg'], foot: ['foot'],
};
const SIDE_WORDS = { L: ['l', 'left'], R: ['r', 'right'] };

const wordsOf = (raw) => String(raw || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const nameHasSide = (raw) => { const w = wordsOf(raw); return [w[0], w[w.length - 1]].some((x) => ['l', 'r', 'left', 'right'].includes(x)) || w.includes('left') || w.includes('right'); };

// The bone a node name refers to, or null.
export function boneForName(raw) {
  const words = wordsOf(raw);
  const flat = words.join('');
  let side = null;
  for (const [s, ws] of Object.entries(SIDE_WORDS)) {
    if (ws.includes(words[0]) || ws.includes(words[words.length - 1]) || words.includes(ws[1])) side = s;
  }
  const core = words.filter((w) => !SIDE_WORDS.L.includes(w) && !SIDE_WORDS.R.includes(w)).join('');
  for (const [base, names] of Object.entries(ALIASES)) {
    if (!names.includes(core) && !(names.includes(flat))) continue;
    if (BONE[base]) return base;
    return `${base}_${side || 'L'}`;
  }
  return null;
}

// ---- loading ---------------------------------------------------------------

async function urlFor(kit) {
  if (kit.url) return kit.url;
  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: kit.asset.file_uri, expires_in: 600 });
  return signed_url;
}

// A copy of `node` with its place in the file baked in, measured from `origin`.
function bake(node, origin) {
  node.updateWorldMatrix(true, false);
  const c = node.clone(true);
  node.matrixWorld.decompose(c.position, c.quaternion, c.scale);
  const shift = new THREE.Group();
  shift.position.set(-origin[0], -origin[1], -origin[2]);
  shift.add(c);
  const wrap = new THREE.Group();
  wrap.add(shift);
  return wrap;
}

const mirrored = (piece) => {
  const g = new THREE.Group();
  g.scale.x = -1;
  g.add(piece.clone(true));
  return g;
};

const hasShape = (o) => { let has = false; o.traverse((m) => { has ||= m.isMesh; }); return has; };
// A whole body, taken apart; a file whose parts are named is left to its names (unless bones move it)
function cutPieces(scene, asset) {
  const names = new Set(); let skinned = false; scene.traverse((o) => { if (o.isSkinnedMesh) skinned = true; if (o !== scene && !o.isBone && hasShape(o)) { const id = boneForName(o.userData?.name || o.name); if (id) names.add(baseOf(id)); } });
  if (!skinned && names.size > 1) return null; try { return cutModel(scene, asset); } catch (err) { console.warn('This model could not be taken apart', err); return null; }
}

// Reads a kit into pieces: bone id → Object3D in that joint's frame, at the
// reference body's size. `whole` is the file when no part names were found.
export function buildPieces(scene, asset) {
  const cut = cutPieces(scene, asset); if (cut) return { pieces: cut, whole: null, kind: 'cut' };
  const rest = restJoints();
  scene.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(scene).getSize(new THREE.Vector3());
  if (Math.max(size.x, size.y, size.z) > 20) { scene.scale.multiplyScalar(0.01); scene.updateMatrixWorld(true); } // centimetres
  const found = {};
  const nameOf = (o) => o.userData?.name || o.name; // glTF keeps the original name (dots and all) here
  scene.traverse((o) => {
    if (o === scene || o.isBone || !hasShape(o)) return;
    const id = boneForName(nameOf(o));
    if (!id || found[id]) return;
    // the top-most node with the name (a mesh's parent object, not its mesh)
    let p = o.parent, nested = false;
    while (p && p !== scene) { if (boneForName(nameOf(p)) === id) nested = true; p = p.parent; }
    if (!nested) found[id] = o;
  });
  const pieces = {};
  for (const [id, node] of Object.entries(found)) {
    // a part named without a side is matched to the side it is modelled on
    let bone = id;
    if (BONE[`${baseOf(id)}_L`] && !nameHasSide(nameOf(node))) {
      const c = new THREE.Box3().setFromObject(node).getCenter(new THREE.Vector3());
      bone = `${baseOf(id)}_${c.x < 0 ? 'R' : 'L'}`;
    }
    pieces[bone] = bake(node, rest[bone]);
  }
  for (const b of BONES) if (!pieces[b.id] && pieces[mirrorId(b.id)] && mirrorId(b.id) !== b.id) pieces[b.id] = mirrored(pieces[mirrorId(b.id)]);
  const whole = Object.keys(pieces).length ? null : scene;
  return { pieces, whole, kind: whole ? 'one' : 'named' };
}

const cache = new Map();
export function loadKit(kit) {
  const key = `${kit.id}|${kit.asset?.joints || ''}|${kit.asset?.pieces || ''}`; // (its joints may have been put right by hand)
  if (!cache.has(key)) {
    const p = (async () => buildPieces(await (kit.asset ? readModel(kit.asset) : parseModel(kit.format, await urlFor(kit))), kit.asset))();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key);
}

// The piece a loaded kit gives for a bone (a single-part file is used whole).
export function pieceFor(kitData, boneId) {
  if (!kitData) return null;
  if (kitData.pieces[boneId]) return kitData.pieces[boneId].clone(true);
  if (kitData.whole) { const side = boneId.endsWith('_R') ? mirrorId(boneId) : boneId, one = settlePart(kitData.whole, side); return side === boneId ? one : mirrored(one); } // (made for the left, and mirrored)
  return null;
}

// What a kit gives: the parts it has, by their names without a side. A single part can be any.
export const givenBy = (kitData) => (kitData?.kind === 'one' ? null : new Set(Object.keys(kitData?.pieces || {}).map(baseOf)));

// How a part was moved by hand on top of that. fit: { size, turn, tilt, roll (degrees), x, y, z (metres), flip }
export function adjusted(piece, fit, boneId) {
  if (!fit || !Object.keys(fit).length) return piece;
  const g = new THREE.Group(), s = boneId.endsWith('_R') ? -1 : 1, k = fit.size ?? 1, d = THREE.MathUtils.degToRad; g.userData = piece.userData;
  g.position.set(s * (fit.x || 0), fit.y || 0, fit.z || 0); g.rotation.set(d(fit.tilt || 0), s * d(fit.turn || 0), s * d(fit.roll || 0)); g.scale.set(fit.flip ? -k : k, k, k); g.add(piece); return g;
}

// Fit a piece (made at the reference size) to the part's current size, and
// drive its muscle and fat shape keys.
export function fitPiece(piece, bone, dims) {
  const lenAxis = bone.axis === 'z+' ? 'z' : 'y';
  let hasMuscle = false, hasFat = false;
  piece.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = true;
    m.userData.bodyPart = true;
    const dict = m.morphTargetDictionary;
    if (!dict || !m.morphTargetInfluences) return;
    for (const [k, i] of Object.entries(dict)) {
      if (/muscle/i.test(k)) { m.morphTargetInfluences[i] = Math.min(1, Math.max(0, dims.muscle)); hasMuscle = true; }
      if (/fat/i.test(k)) { m.morphTargetInfluences[i] = Math.min(1, Math.max(0, dims.fat)); hasFat = true; }
    }
  });
  // a hand hangs with its palm to the thigh, so it is broad from front to back (older files have it from side to side)
  const across = baseOf(bone.id) === 'hand' && (() => { const s = new THREE.Box3().setFromObject(piece).getSize(new THREE.Vector3()); return s.z >= s.x; })();
  const bulk = 1 + (hasMuscle ? 0 : 0.2 * (dims.muscle - 0.35)) + (hasFat ? 0 : 0.35 * (dims.fat - 0.25));
  const w = (dims.width / bone.width) * bulk, d = (dims.depth / bone.depth) * bulk, l = dims.len / bone.len;
  const g = new THREE.Group();
  g.scale.set(across ? d : w, lenAxis === 'y' ? l : d, across ? w : lenAxis === 'z' ? l : d);
  g.add(piece);
  return g;
}
