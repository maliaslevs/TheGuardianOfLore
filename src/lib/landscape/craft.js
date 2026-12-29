import * as THREE from 'three';
import { houseShell } from './houseShells';

// The boats that stand on the 3D map, wherever they belong: by themselves, at a dock, or drawn on a town's map.
//   → { b: what it belongs to, key (see lib/boats.js), kind, len, beam, high, k: table units in one of its metres, y: how high its water lies (as drawn),
//       to(x, z) → along it from its middle and across it, in its metres; out(u, v): the other way round }
const DEG = Math.PI / 180, towns = new WeakMap();
// those drawn on a town's map (see `boat` in settlement.js)
const inTown = (model) => { let l = towns.get(model); if (!l) towns.set(model, (l = (model.spots || []).filter((q) => q[4] === 'boat').map(([x, z, r, , , id, rot]) => { const S = r / 0.4; return { key: `t${id}`, kind: 'boat', x: x + Math.cos(rot) * 0.05 * S, z: z + Math.sin(rot) * 0.05 * S, turn: rot, len: 0.94 * S, beam: 0.34 * S, high: 0.17 * S, land: true }; }))); return l; };
const listOf = (b) => {
  const { model, map } = b; if (model.settlement) return inTown(model);
  const s = map.shell && houseShell(map.shell), own = s && !s.own ? s : null; if (own?.design) return [{ key: 'hull', kind: own.design, whole: own.label.split(',')[0], x: 0, z: 0, turn: 0, len: model.width, beam: model.depth, high: model.height - (model.sink || 0) }];
  return (model.boats || []).map((o, i) => ({ ...o, i, key: own?.boat ? 'hull' : map.shell ? o.name : o.id, ...(own?.boat ? { whole: own.label.split(',')[0] } : {}) }));
};
export function craftOf(b, near, { all = false } = {}) {
  if (b.ghost || b.sunk) return []; const a = ((b.look.turn || 0) + (b.owner?.look.turn || 0)) * DEG, c = Math.cos(a), n = Math.sin(a);
  return listOf(b).filter((o) => o.key && (all || !b.away?.includes(o.i))).map((o) => {
    const ct = Math.cos(o.turn), st = Math.sin(o.turn), q = { b, key: o.key, kind: o.kind, whole: o.whole, len: o.len, beam: o.beam, high: o.high || 1, k: b.s,
      to(x, z) { const dx = (x - b.x) / b.s, dz = (z - b.z) / b.s, X = dx * c + dz * n - o.x, Z = -dx * n + dz * c - o.z; return [X * ct + Z * st, -X * st + Z * ct]; },
      out(u, v) { const X = o.x + u * ct - v * st, Z = o.z + u * st + v * ct; return [b.x + (X * c - Z * n) * b.s, b.z + (X * n + Z * c) * b.s]; } };
    const [x, z] = q.out(0, 0); return Object.assign(q, { x, z, y: (o.land ? Math.max(0, near.heightHere(x, z)) : b.y) * near.flat });
  });
}
// one under way, or tied up at a town's quay (see harbourLife.js). set: what is drawn, its bow along x
const V = new THREE.Vector3(), M = new THREE.Matrix4();
export function craftAt({ set, b, key, kind, len, beam, high }) {
  set.updateWorldMatrix(true, false); const m = set.matrixWorld.clone(), back = M.clone().copy(m).invert(), [x, y, z] = V.setFromMatrixPosition(m).toArray(), k = V.setFromMatrixScale(m).x;
  return { b, key, kind, len, beam, high, k, x, y, z, set, to: (X, Z) => { V.set(X, y, Z).applyMatrix4(back); return [V.x, V.z]; }, out: (u, v) => { V.set(u, 0, v).applyMatrix4(m); return [V.x, V.z]; } };
}
// how far a spot is from its side, in table units: 0 in it
export const besideIt = (q, x, z) => { const [u, v] = q.to(x, z); return Math.hypot(Math.max(0, Math.abs(u) - q.len / 2), Math.max(0, Math.abs(v) - q.beam / 2)) * q.k; };
// where a line of sight first meets its hull: how far along, or null. (Its masts are left out: there is mostly air between them.)
export function meetsHull(q, { origin: o, direction: d }) {
  const high = Math.min(q.high, Math.max(1.1, q.beam * 0.6)), [u0, v0] = q.to(o.x, o.z), [u1, v1] = q.to(o.x + d.x, o.z + d.z), from = [u0, (o.y - q.y) / q.k, v0], way = [u1 - u0, d.y / q.k, v1 - v0], lo = [-q.len / 2, -0.3, -q.beam / 2], hi = [q.len / 2, high, q.beam / 2]; return meetsBox(from, way, lo, hi);
}
export function meetsBox(from, way, lo, hi) {
  let a = 0, z = Infinity;
  for (let i = 0; i < 3; i++) { if (Math.abs(way[i]) < 1e-9) { if (from[i] < lo[i] || from[i] > hi[i]) return null; continue; } const p = (lo[i] - from[i]) / way[i], r = (hi[i] - from[i]) / way[i]; a = Math.max(a, Math.min(p, r)); z = Math.min(z, Math.max(p, r)); } return a <= z ? a : null;
}
