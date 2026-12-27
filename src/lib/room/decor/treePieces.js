import * as THREE from 'three';
import { atNewDetail } from '@/lib/detailSetting';
import { TREES, treeParts } from '@/lib/landscape/trees';
import { TREE_KINDS, barkKey, treeKey, treeSize } from '@/lib/treeItems';

// The 3D map's trees and bushes as pieces of a room: the same shapes, made to fit
// the space they take on the plan. Under a ceiling they are made smaller to fit under it.
const made = new Map(); atNewDetail(() => made.clear());
const partsOf = (kind) => {
  if (!made.has(kind)) {
    const bark = [], leaf = [];
    for (const g of treeParts(kind)) { const wood = !(g.attributes.part?.getX(0) > 0.5); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); g.userData.coloured = true; (wood ? bark : leaf).push(g); }
    made.set(kind, { bark, leaf });
  }
  return made.get(kind);
};

function makeTree(b, kind, w, d, o) {
  const { wide, high, cx, cz } = treeSize(kind), { bark, leaf } = partsOf(kind);
  let k = Math.min(w, d) / wide; if (!o.open) k = Math.min(k, Math.max(0.3, (o.H || 2.7) - 0.12) / high);
  const m = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-cx, 0, -cz));
  for (const g of bark) b.add(barkKey(kind), g, m);
  for (const g of leaf) b.add('main', g, m);
}

// one of them planted in another piece of furniture, `high` metres tall
export const plantIn = (b, kind, m, high) => { const { cx, cz, high: h } = treeSize(kind), { bark, leaf } = partsOf(kind), k = high / h, M = m.clone().multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-cx, 0, -cz)); for (const g of bark) b.add(barkKey(kind), g, M); for (const g of leaf) b.add(treeKey(kind), g, M); };

export const TREE_PIECES = Object.fromEntries(TREE_KINDS.map((kind) => [treeKey(kind), { main: treeKey(kind), fit: [1, 1], make: (b, w, d, o) => makeTree(b, kind, w, d, o) }]));
// how much of each can't be walked through: the trunk of a tree, nothing of a bush
export const TREE_FIRM = Object.fromEntries(TREE_KINDS.map((kind) => [treeKey(kind), TREES[kind].group === 3 || TREES[kind].low ? 0 : 0.25]));