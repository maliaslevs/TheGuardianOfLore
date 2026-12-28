import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { loadCharacterMesh } from '@/lib/character/loadCharacterMesh';

// Somebody's own 3D model as a creature: made as long as 1 with its head to +z, standing on nothing, its middle at the middle,
// so that it swims in the seas and stands in the pictures as the built-in ones do (see life.js).
//   bodyOf(asset, { turn: quarter turns [over, round, sideways], paint, move }) → { key, geometry, materials, heavy (its triangles), tall (how high against how long), wide, hues: [{ hex, part }] }
//   move 'still': it stands where it is as it was made, and is 1 along its longest side
//   paint: { 'm0': '#…' }: one colour for each material; where that has a picture, the colour tints it
const { max, abs, PI } = Math, kept = new Map(), KEEP = 24;
const cleanTurn = (t) => [0, 1, 2].map((i) => (((Math.round(Number(t?.[i]) || 0) % 4) + 4) % 4));
const parts = new Map(); // asset id → its meshes, laid out once
const partsOf = (asset) => {
  if (!parts.has(asset.id)) { const p = loadCharacterMesh(asset).then(({ object }) => {
    object.updateMatrixWorld(true); const by = new Map(), v = new THREE.Vector3(); object.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes.position) return; let g = o.geometry; const list = Array.isArray(o.material) ? o.material : [o.material]; g = g.index ? g.toNonIndexed() : g.clone();
      if (o.isSkinnedMesh) { o.skeleton.update(); const ix = o.geometry.index, q = g.attributes.position; for (let i = 0; i < q.count; i++) { o.getVertexPosition(ix ? ix.getX(i) : i, v); q.setXYZ(i, v.x, v.y, v.z); } g.deleteAttribute('normal'); } // (as it stands)
      if (!g.attributes.normal) g.computeVertexNormals(); g.applyMatrix4(o.matrixWorld); if (o.matrixWorld.determinant() < 0) { for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const x = a.array[(i + 1) * a.itemSize + k]; a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k]; a.array[(i + 2) * a.itemSize + k] = x; } }
      const groups = list.length > 1 && g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
      for (const { start, count, materialIndex } of groups) { const m = list[materialIndex] || list[0], n = Math.min(count, g.attributes.position.count - start), out = new THREE.BufferGeometry(); if (n <= 0) continue;
        for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const a = g.attributes[k], q = new Float32Array(n * size); if (a) for (let i = 0; i < n; i++) for (let j = 0; j < size; j++) q[i * size + j] = a.getComponent(start + i, j); else if (k === 'color') q.fill(1); out.setAttribute(k, new THREE.BufferAttribute(q, size)); }
        if (!by.has(m)) by.set(m, []); by.get(m).push(out); }
    });
    if (!by.size) throw new Error('There is nothing to see in this model'); return [...by].map(([m, l]) => ({ m, g: l.length > 1 ? mergeGeometries(l) : l[0] }));
  }); p.catch(() => parts.delete(asset.id)); parts.set(asset.id, p); } return parts.get(asset.id);
};

// which end of it along x is the heavier: a fish has more of itself in front · -0.5 to 0.5
const leans = (list, box) => { let sum = 0, all = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (const { g } of list) { const p = g.attributes.position, step = 3 * max(1, Math.floor(p.count / 30000)); for (let i = 0; i + 2 < p.count; i += step) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); const x = (a.x + b.x + c.x) / 3, s = b.sub(a).cross(c.sub(a)).length(); sum += x * s; all += s; } } return all ? (sum / all - (box.min.x + box.max.x) / 2) / max(1e-6, box.max.x - box.min.x) : 0; };

export async function bodyOf(asset, { turn = null, paint = null, move = 'fish' } = {}) {
  const list = await partsOf(asset), box = new THREE.Box3(); for (const { g } of list) { g.computeBoundingBox(); box.union(g.boundingBox); } const s = box.getSize(new THREE.Vector3());
  const fixed = move === 'still', t = turn ? cleanTurn(turn) : [0, !fixed && s.x > s.z * 1.15 && move !== 'ray' ? (leans(list, box) < -0.03 ? 1 : 3) : 0, 0], key = `${asset.id}|${t.join('')}|${move}|${JSON.stringify(paint || {})}`; if (kept.has(key)) return kept.get(key); // (untouched, it is laid along its longer side)
  const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((t[0] * PI) / 2, (t[1] * PI) / 2, (t[2] * PI) / 2, 'YXZ')), b = box.clone().applyMatrix4(M), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), k = 1 / max(1e-6, fixed ? max(z.x, z.y, z.z) : z.z); M.premultiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)).premultiply(new THREE.Matrix4().makeScale(k, k, k));
  const geometry = mergeGeometries(list.map(({ g }) => g.clone().applyMatrix4(M)), true), p = geometry.attributes.position, half = max(1e-6, (z.x * k) / 2), limb = new Float32Array(p.count * 2), shine = new Float32Array(p.count).fill(0.5); for (let i = 0; i < p.count; i++) if (move === 'ray') { limb[i * 2] = 20; limb[i * 2 + 1] = abs(p.getX(i)) / half; } // (0.5: no scales are drawn on it, it has a skin of its own)
  geometry.setAttribute('limb', new THREE.BufferAttribute(limb, 2)); geometry.setAttribute('shine', new THREE.BufferAttribute(shine, 1)); geometry.computeBoundingSphere(); geometry.computeBoundingBox(); if (list.length === 1) geometry.clearGroups();
  const hues = list.map(({ m }, i) => ({ key: `m${i}`, hex: `#${(m.color || new THREE.Color('#fff')).getHexString()}`, part: m.name && m.name.length < 28 ? m.name : `Colour ${i + 1}`, tint: !!m.map }));
  const materials = list.map(({ m }, i) => { const q = m.isMeshStandardMaterial ? m.clone() : new THREE.MeshStandardMaterial({ color: m.color || '#fff', map: m.map || null, roughness: 0.6, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest }); q.vertexColors = true; q.side = THREE.DoubleSide; const to = paint?.[`m${i}`]; if (/^#[0-9a-f]{6}$/i.test(to || '')) q.color.set(to); return q; });
  const body = { key, geometry, materials, heavy: Math.round(p.count / 3), tall: z.y * k, wide: z.x * k, hues, turn: t }; if (kept.size >= KEEP) kept.delete(kept.keys().next().value); kept.set(key, body); return body;
}
