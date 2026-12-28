import * as THREE from 'three';

// The hands of an uploaded body. Where the palm is and how long the hand is get measured on its skin; and where there are no
// bones for the fingers, the hand gets two folds, at the knuckles and in the middle of the fingers, so that it can close
// round what it holds: all four fingers together, the thumb staying as it was made.
const { min, max, abs } = Math, soft = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const FOLDS = [0.5, 0.74]; // where, along the hand
const cache = new WeakMap(); // geometry → { side: what was measured, or the geometry with its folds } (the same model is worn by many)
const kept = (g) => { if (!cache.has(g)) cache.set(g, {}); return cache.get(g); };

const meshesOf = (holder, bone) => { const out = []; holder.traverse((m) => { if (m.isSkinnedMesh && m.skeleton?.bones.includes(bone)) out.push(m); }); return out; };
// every point of the skin that goes with a bone, seen from its joint as the standing body has it → f(x, y, z, mesh, index, weight)
function eachPoint(holder, bone, toRoot, joint, fix, f) {
  const v = new THREE.Vector3(), M = new THREE.Matrix4();
  for (const m of meshesOf(holder, bone)) {
    const at = m.skeleton.bones.indexOf(bone), idx = m.geometry.attributes.skinIndex, wt = m.geometry.attributes.skinWeight; M.multiplyMatrices(toRoot, m.matrixWorld);
    for (let i = 0; i < idx.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (idx.getComponent(i, j) === at) w += wt.getComponent(i, j); if (w < 0.02) continue; m.getVertexPosition(i, v).applyMatrix4(M).sub(joint).applyQuaternion(fix); f(v.x, v.y, v.z, m, i, w); }
  }
}
const part = (l, q) => { const s = [...l].sort((a, b) => a - b); return s[min(s.length - 1, Math.floor(s.length * q))] ?? 0; };

// → { long: how long the hand is, palm: how far its palm is from the line down the hand, mid: how far the middle of the palm is
// to the thumb's side, clear: nothing else goes along
// with it, curl: how far the fingers were made bent, from 0 to 1 as in a hand at rest }, in the model's own measure, or null · palm: where that is (+1 or −1 in x)
export function measureHand(holder, bone, s, { toRoot, joint, fix, k, fingers }) {
  const first = meshesOf(holder, bone)[0]; if (!first) return null; const was = kept(first.geometry), key = `size ${s} ${fingers}`; if (was[key] === undefined) {
    const side = s === 'L' ? -1 : 1, all = []; let astray = 0; // (clothes beside it that go along with it)
     eachPoint(holder, bone, toRoot, joint, fix, (x, y, z, m, i, w) => { if (w > 0.25 && -y > 0.08 * k && (abs(x) > 0.055 * k || abs(z) > 0.085 * k)) astray += 1; if (w > 0.5 && y < 0.02 * k && abs(x) < 0.1 * k && abs(z) < 0.13 * k && y > -0.3 * k) all.push([(x * side) / k, -y / k, z / k]); });
    const long = fingers ? 0 : min(0.27, max(0.13, part(all.map((p) => p[1]), 0.985))), L = long || 0.19, flat = all.filter((p) => p[1] > L * 0.26 && p[1] < L * 0.5), mid = part(flat.map((p) => p[2]), 0.45), inner = flat.filter((p) => abs(p[2] - mid) < 0.022).map((p) => p[0]);
    const lie = (from, to) => { const l = all.filter((p) => p[1] > L * from && p[1] < L * to); return [part(l.map((p) => p[0]), 0.5), part(l.map((p) => p[1]), 0.5)]; }, [x0, y0] = lie(0.4, 0.52), [x1, y1] = lie(0.84, 1), curl = Math.atan2(x1 - x0, max(0.01, y1 - y0));
    was[key] = inner.length < 8 ? null : { long, palm: min(0.05, max(0.002, part(inner, 0.93))), mid: min(0.03, max(-0.03, mid)), clear: astray < all.length * 0.06, curl: min(1, max(0, curl / 0.62)) };
  }
  const o = was[key]; return o && { long: o.long * k, palm: o.palm * k, mid: o.mid * k, clear: o.clear, curl: o.curl };
}

// Gives a hand its two folds → [knuckles, middles], the new bones. long: how long the hand is
export function foldHand(holder, bone, s, { toRoot, joint, fix, k, long }) {
  const made = [], fromRoot = toRoot.clone().invert(), back = fix.clone().invert(), spot = (q) => new THREE.Vector3(0, -long * q, 0).applyQuaternion(back).add(joint).applyMatrix4(fromRoot); let up = bone;
  for (const q of FOLDS) { const b = new THREE.Bone(); b.name = `fold_${made.length + 1}_${s}`; b.position.copy(up.worldToLocal(spot(q))); up.add(b); b.updateMatrixWorld(true); made.push(b); up = b; }
  const meshes = meshesOf(holder, bone), first = new Map(), lists = new Map();
  for (const m of meshes) { const { skeleton: S } = m; if (first.has(S)) continue; first.set(S, S.bones.length); const H = S.bones.indexOf(bone); for (const b of made) { S.bones.push(b); S.boneInverses.push(b.matrixWorld.clone().invert().multiply(bone.matrixWorld).multiply(S.boneInverses[H])); } S.boneMatrices = new Float32Array(S.bones.length * 16); S.boneTexture?.dispose(); S.boneTexture = null; }
  const need = meshes.filter((m) => !kept(m.geometry)[`folds ${s}`]);
  if (need.length) eachPoint(holder, bone, toRoot, joint, fix, (x, y, z, m, i) => { const a = -y / long; if (a < 0.42 || (a < 0.68 && z > 0.04 * k) || !need.includes(m)) return; if (!lists.has(m)) lists.set(m, []); lists.get(m).push([i, a]); }); // (what is out to the side there is the thumb)
  for (const m of meshes) {
    const was = kept(m.geometry), key = `folds ${s}`; if (!was[key]) {
      const g = new THREE.BufferGeometry(), old = m.geometry, n = old.attributes.position.count, idx = new Uint16Array(n * 4), wt = new Float32Array(n * 4), H = m.skeleton.bones.indexOf(bone), K = first.get(m.skeleton); for (const [name, a] of Object.entries(old.attributes)) g.setAttribute(name, a); g.setIndex(old.index); old.groups.forEach((o) => g.addGroup(o.start, o.count, o.materialIndex)); g.morphAttributes = old.morphAttributes; g.morphTargetsRelative = old.morphTargetsRelative; g.userData = old.userData;
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { idx[i * 4 + j] = old.attributes.skinIndex.getComponent(i, j); wt[i * 4 + j] = old.attributes.skinWeight.getComponent(i, j); }
      for (const [i, a] of lists.get(m) || []) {
        const one = soft(FOLDS[0] - 0.07, FOLDS[0] + 0.07, a), two = soft(FOLDS[1] - 0.06, FOLDS[1] + 0.06, a), l = []; for (let j = 0; j < 4; j++) { const b = idx[i * 4 + j], w = wt[i * 4 + j]; if (!w) continue; if (b === H) l.push([H, w * (1 - one)], [K, w * one * (1 - two)], [K + 1, w * one * two]); else l.push([b, w]); }
        l.sort((p, q) => q[1] - p[1]); const top = l.slice(0, 4), sum = top.reduce((p, q) => p + q[1], 0) || 1; for (let j = 0; j < 4; j++) { idx[i * 4 + j] = top[j]?.[0] || 0; wt[i * 4 + j] = (top[j]?.[1] || 0) / sum; }
      }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wt, 4)); was[key] = g;
    }
    m.geometry = was[key];
  }
  return made;
}
