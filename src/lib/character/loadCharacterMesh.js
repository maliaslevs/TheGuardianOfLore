import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { base44 } from '@/api/base44Client';
import { cutPieces } from './pieces';
import { piecesOf } from './piecesOf';

const cache = new Map();
const plain = () => new THREE.MeshStandardMaterial({ color: '#b8aa98', roughness: 0.7 });

// A VRM avatar says itself which of its bones is which → { ourId: node }
const VRM = { hips: 'pelvis', neck: 'neck', head: 'head', UpperArm: 'upperArm', LowerArm: 'lowerArm', Hand: 'hand', UpperLeg: 'upperLeg', LowerLeg: 'lowerLeg', Foot: 'foot', Toes: 'toe' };
function humanBones(json) {
  const now = json?.extensions?.VRMC_vrm?.humanoid?.humanBones, old = json?.extensions?.VRM?.humanoid?.humanBones, list = now ? Object.entries(now).map(([bone, v]) => [bone, v.node]) : (old || []).map((v) => [v.bone, v.node]), out = {};
  for (const [bone, node] of list) { const side = /^(left|right)/.exec(bone)?.[1], id = VRM[side ? bone.slice(side.length) : bone]; if (id && Number.isInteger(node)) out[side ? `${id}_${side === 'left' ? 'L' : 'R'}` : id] = node; } return out;
}

export async function parseModel(format, url) {
  if (format === 'glb' || format === 'gltf') {
    const file = await new GLTFLoader().loadAsync(url), human = humanBones(file.parser.json);
    for (const [id, node] of Object.entries(human)) human[id] = (await file.parser.getDependency('node', node))?.name;
    file.scene.userData.human = human; file.scene.animations = file.animations || []; return file.scene; // (its own movements: see lib/creature/living.js)
  }
  if (format === 'fbx') return new FBXLoader().loadAsync(url);
  if (format === 'obj') {
    const o = await new OBJLoader().loadAsync(url);
    o.traverse((m) => { if (m.isMesh) m.material = plain(); });
    return o;
  }
  const geo = await new STLLoader().loadAsync(url);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, plain());
}

// An uploaded model as it is in its file, without what was taken off it as gear (whole: with it)
export async function readModel(asset, { whole = false } = {}) {
  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: asset.file_uri, expires_in: 600 }), obj = await parseModel(asset.format, signed_url), { off } = piecesOf(asset);
  return off.length && !whole ? cutPieces(obj, off) : obj;
}

// Loads an uploaded model once, centers it, and remembers its largest dimension for scaling.
export function loadCharacterMesh(asset) {
  const key = piecesOf(asset).off.length ? `${asset.id}|${asset.pieces}` : asset.id;
  if (!cache.has(key)) {
    const p = (async () => {
      const obj = await readModel(asset);
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());
      obj.position.sub(box.getCenter(new THREE.Vector3()));
      const wrap = new THREE.Group();
      wrap.add(obj);
      return { object: wrap, maxDim: Math.max(size.x, size.y, size.z) || 1 };
    })();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key);
}