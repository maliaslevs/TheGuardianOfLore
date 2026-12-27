import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { base44 } from '@/api/base44Client';

const cache = new Map();
const plain = () => new THREE.MeshStandardMaterial({ color: '#b8aa98', roughness: 0.7 });

async function parse(format, url) {
  if (format === 'glb' || format === 'gltf') return (await new GLTFLoader().loadAsync(url)).scene;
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

// Loads an uploaded model once, centers it, and remembers its largest dimension for scaling.
export function loadCharacterMesh(asset) {
  if (!cache.has(asset.id)) {
    const p = (async () => {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: asset.file_uri, expires_in: 600 });
      const obj = await parse(asset.format, signed_url);
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());
      obj.position.sub(box.getCenter(new THREE.Vector3()));
      const wrap = new THREE.Group();
      wrap.add(obj);
      return { object: wrap, maxDim: Math.max(size.x, size.y, size.z) || 1 };
    })();
    p.catch(() => cache.delete(asset.id));
    cache.set(asset.id, p);
  }
  return cache.get(asset.id);
}