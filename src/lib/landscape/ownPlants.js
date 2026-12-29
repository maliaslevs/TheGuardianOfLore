import * as THREE from 'three';
import { OWN } from '@/lib/farming';
import { ownModel, plainFruit } from '@/lib/food/ownModel';
import { byDetail } from '@/lib/detailSetting';

// Fields of somebody's own plants: their uploaded model, as big as it has grown, with ripe fruit lying under those that drop it.
const fruits = new Map(); // (simple fruit: one shape for each colour)
const plain = (g) => { const k = `${g.what}${g.hue}`; if (!fruits.has(k)) fruits.set(k, plainFruit(g.what, g.hue)); return fruits.get(k); };
// a word that changes when a model has arrived
export const ownSig = (crop) => { const g = OWN.get(crop); if (!g) return ''; const m = ownModel(crop.slice(4)), f = g.how === 'drop' && g.fruit ? ownModel(g.fruit) : false; return `${JSON.stringify(g)}|${m === null ? 0 : !!m}|${f === null ? 0 : !!f}`; };
// → the plants as meshes · null: the model can't be had · world(f, u, v): a spot of the field on the ground
export function ownField(f, world, hash, seed) {
  const g = OWN.get(f.crop), m = ownModel(f.crop.slice(4)); if (!g || m === false) return null; if (!m) return [];
  const tree = g.what === 'tree', wide = g.tall * m.wide, most = byDetail(150000, 400000, 900000), gap = tree ? Math.max(4, Math.min(f.w, wide * 0.8)) : Math.max(0.5, Math.min(f.w, wide * 0.85)); let rows = Math.max(1, Math.round(f.d / (tree ? gap : Math.max(0.8, gap)))), n = Math.max(1, Math.floor((f.w - 0.8) / gap));
  const over = Math.sqrt(Math.max(1, (rows * n * m.tris) / most)); rows = Math.max(1, Math.floor(rows / over)); n = Math.max(1, Math.floor(n / over));
  const size = g.tall * (0.12 + 0.88 * Math.min(1, f.grown)), out = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  const lay = (model, places) => { for (const p of model.parts) { const mesh = new THREE.InstancedMesh(p.geo, p.mat, places.length); places.forEach(([x, y, z, a, s], i) => mesh.setMatrixAt(i, M.compose(pos.set(x, y, z), q.setFromAxisAngle(Y, a), sc.setScalar(s)))); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; out.push(mesh); } };
  const spots = []; for (let j = 0, i = 0; j < rows; j++) for (let k = 0; k < n; k++, i++) spots.push([((k + 0.5) / n - 0.5) * (f.w - 0.8) + (hash(i, seed) - 0.5) * gap * 0.25, ((j + 0.5) / rows - 0.5) * f.d]);
  lay(m, spots.map(([u, v], i) => { const [x, y, z] = world(f, u, v); return [x, y + 0.14, z, hash(i, seed + 3) * 6.28, size * (0.88 + hash(i * 3.1, 5) * 0.24)]; }));
  if (g.how === 'drop' && f.grown >= 1) { const fm = (g.fruit && ownModel(g.fruit)) || plain(g), each = Math.max(1, Math.min(8, Math.floor(most / 4 / (spots.length * fm.tris)))), high = (g.size / 100) / Math.max(1, fm.wide), list = []; spots.forEach(([u, v], i) => { for (let j = 0; j < each; j++) { const a = hash(i, j + 20) * 6.28, r = (0.3 + hash(i, j + 40) * 0.6) * Math.min(1.8, wide / 2 || 1), [x, y, z] = world(f, Math.max(-f.w / 2, Math.min(f.w / 2, u + Math.cos(a) * r)), Math.max(-f.d / 2, Math.min(f.d / 2, v + Math.sin(a) * r))); list.push([x, y + 0.16, z, a * 3, high]); } }); lay(fm, list); }
  return out;
}
