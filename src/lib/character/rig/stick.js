import * as THREE from 'three';
import { BONES, jointOffset, restJoints } from './skeleton';
import { framesOf } from './pose';

// A pose as a few thick lines, for a small picture of it: worked out from the
// joints alone, so a hundred of them cost nothing.
const dims = Object.fromEntries(BONES.map((b) => [b.id, { len: b.len, width: b.width, depth: b.depth }])), REST = restJoints(), kept = new Map(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LINES = [['L', ['upperLeg_L', 'lowerLeg_L', 'foot_L', 'toe_L'], 8.5], ['L', ['upperArm_L', 'lowerArm_L', 'hand_L', 'tip_L'], 7], ['', ['hips', 'chest', 'top'], 17], ['R', ['upperLeg_R', 'lowerLeg_R', 'foot_R', 'toe_R'], 8.5], ['R', ['upperArm_R', 'lowerArm_R', 'hand_R', 'tip_R'], 7]];
const YAW = 0.62, TILT = 0.12, SIZE = 100;

// get(): the pose, asked for once → { parts: [{ key, d, w, far }], head: { x, y, r } } in a picture of 100 by 100
export function stick(key, get) {
  if (kept.has(key)) return kept.get(key);
  const W = framesOf(get()), at = {}; for (const b of BONES) at[b.id] = b.parent ? V(...jointOffset(b, dims[b.parent], dims[b.id])).applyQuaternion(W[b.parent]).add(at[b.parent]) : V(...REST.pelvis);
  const on = (id, x, y, z) => V(x, y, z).applyQuaternion(W[id]).add(at[id]);
  Object.assign(at, { hips: on('pelvis', 0, 0.02, 0), top: on('chest', 0, 0.2, 0), skull: on('head', 0, 0.13, 0) }); for (const s of ['L', 'R']) { at[`toe_${s}`] = on(`foot_${s}`, 0, -0.03, 0.17); at[`tip_${s}`] = on(`hand_${s}`, 0, -0.13, 0); }
  const c = Math.cos(YAW), n = Math.sin(YAW), see = (p) => { const x = p.x * c - p.z * n, z = p.x * n + p.z * c; return { x, y: -(p.y * Math.cos(TILT) - z * Math.sin(TILT)), z }; }, seen = Object.fromEntries(Object.entries(at).map(([k, p]) => [k, see(p)]));
  const all = [...LINES.flatMap(([, ids]) => ids.map((id) => seen[id])), { x: seen.skull.x - 0.12, y: seen.skull.y - 0.12 }, { x: seen.skull.x + 0.12, y: seen.skull.y + 0.12 }], x0 = Math.min(...all.map((p) => p.x)), x1 = Math.max(...all.map((p) => p.x)), y0 = Math.min(...all.map((p) => p.y)), y1 = Math.max(...all.map((p) => p.y)), k = Math.min(86 / Math.max(x1 - x0, 0.1), 84 / Math.max(y1 - y0, 0.1), 60);
  const X = (p) => +(SIZE / 2 + (p.x - (x0 + x1) / 2) * k).toFixed(1), Y = (p) => +(SIZE / 2 + (p.y - (y0 + y1) / 2) * k).toFixed(1), mid = (ids) => ids.reduce((s, id) => s + seen[id].z, 0) / ids.length;
  const parts = LINES.map(([side, ids, w]) => ({ key: ids[0], d: `M${ids.map((id) => `${X(seen[id])} ${Y(seen[id])}`).join('L')}`, w: +(w * k / 50).toFixed(1), z: mid(ids), limb: !!side })), body = parts.find((p) => !p.limb).z; for (const p of parts) p.far = p.limb && p.z < body - 0.005;
  const out = { parts: parts.sort((a, b) => a.z - b.z), head: { x: X(seen.skull), y: Y(seen.skull), r: +(0.118 * k).toFixed(1) } }; kept.set(key, out); if (kept.size > 400) kept.delete(kept.keys().next().value); return out;
}
