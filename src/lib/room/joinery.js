import * as THREE from 'three';
import { isPlain } from '@/lib/detailSetting';

// What a joiner adds to a plain box of boards: mouldings, plank backs, panels, shaped fronts (b: a Builder, see builder.js)
const { PI } = Math, slab = (s, d, bevel = 0) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 18 });

// A moulding round the front and both sides of a case, its corners mitred. back, front: where the case ends, in z
//   profile: [[how far out, how high]…] from the bottom up, in metres
export const CROWN = (out, h) => { const pts = [[0, 0], [out * 0.18, 0], [out * 0.18, h * 0.16]]; const n = isPlain() ? 3 : 7; for (let i = 0; i <= n; i++) { const a = (i / n) * PI / 2; pts.push([out * (0.24 + 0.6 * (1 - Math.cos(a))), h * (0.2 + 0.5 * Math.sin(a))]); } pts.push([out, h * 0.74], [out, h], [0, h]); return pts; };
export const FOOT = (out, h) => { const pts = [[0, 0], [out, 0], [out, h * 0.7]]; const n = isPlain() ? 2 : 5; for (let i = 1; i <= n; i++) { const a = (i / n) * PI / 2; pts.push([out * (1 - 0.85 * (1 - Math.cos(a))), h * (0.7 + 0.26 * Math.sin(a))]); } pts.push([0, h]); return pts; };
export function moulding(b, mat, w, back, front, y, profile, x = 0) {
  const P = [], N = [], U = [], at = (o, h) => [[-w / 2 - o, h, back], [-w / 2 - o, h, front + o], [w / 2 + o, h, front + o], [w / 2 + o, h, back]];
  const quad = (q, n) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...q[i]); N.push(...n); U.push(q[i][0] + q[i][2], q[i][1]); } };
  for (let j = 1; j < profile.length; j++) { const [o0, h0] = profile[j - 1], [o1, h1] = profile[j], l = Math.hypot(o1 - o0, h1 - h0); if (l < 1e-6) continue; const n = (h1 - h0) / l, up = -(o1 - o0) / l, A = at(o0, h0), B = at(o1, h1); [[-n, up, 0], [0, up, n], [n, up, 0]].forEach((nm, i) => quad([A[i], A[i + 1], B[i + 1], B[i]], nm)); }
  const g = new THREE.BufferGeometry(); for (const [k, list, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(list, n)); b.add(mat, g, { p: [x, y, 0] });
}
// upright boards side by side, a groove between each and the next; their front at z
export function planks(b, mat, x0, x1, y0, y1, z, { wide = 0.13, thick = 0.014 } = {}) { const n = isPlain() ? 1 : Math.max(1, Math.round((x1 - x0) / wide)), w = (x1 - x0) / n; for (let i = 0; i < n; i++) b.box(mat, w - (n > 1 ? 0.0006 : 0), y1 - y0, thick, { p: [x0 + w * (i + 0.5), (y0 + y1) / 2, z - thick / 2] }, n > 1 ? 0.0035 : 0); }
// a raised panel in a frame, lying in the plane facing +z of m, standing `out` proud of it
export function panel(b, mat, w, h, m, out = 0.007) {
  const M = (x, y, z) => m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)), t = Math.min(0.016, w * 0.12); for (const s of [-1, 1]) { b.box(mat, w, t, out, M(0, s * (h - t) / 2, out / 2), out * 0.45); b.box(mat, t, h - t * 2, out, M(s * (w - t) / 2, 0, out / 2), out * 0.45); }
  if (w > 0.12 && h > 0.12) b.box(mat, w - t * 2 - 0.036, h - t * 2 - 0.036, out * 1.3, M(0, 0, out * 0.2), out * 0.6);
}
// a shelf: the board and the rounded lip along its front (y: its top, z0 … z1: from back to front)
export function shelfBoard(b, mat, x0, x1, y, z0, z1, { thick = 0.024, lip = 0.036 } = {}) { b.box(mat, x1 - x0, thick, z1 - z0 - 0.008, { p: [(x0 + x1) / 2, y - thick / 2, (z0 + z1) / 2 - 0.004] }, 0); b.box(mat, x1 - x0, lip, 0.016, { p: [(x0 + x1) / 2, y - lip / 2 + 0.002, z1 - 0.008] }, 0.006); }
// the board across the top of a bay, cut to a shallow arch · y: its top
export function archedRail(b, mat, x0, x1, y, z, { drop = 0.05, deep = 0.09, thick = 0.016 } = {}) { const a = (x1 - x0) / 2, s = new THREE.Shape(); s.moveTo(-a, 0); s.lineTo(-a, -deep); s.quadraticCurveTo(-a * 0.86, -deep, -a * 0.8, -deep * 0.86); s.quadraticCurveTo(0, -drop * 0.3 - (deep - drop) * 0.2, a * 0.8, -deep * 0.86); s.quadraticCurveTo(a * 0.86, -deep, a, -deep); s.lineTo(a, 0); s.closePath(); b.add(mat, slab(s, thick - 0.004, 0.002), { p: [(x0 + x1) / 2, y, z - thick + 0.002] }); }
// the front of an upright: a flat post with beads down it · z: what it stands against
export function post(b, mat, x, y0, y1, z, { w = 0.05, thick = 0.012, beads = 2 } = {}) { b.box(mat, w, y1 - y0, thick, { p: [x, (y0 + y1) / 2, z + thick / 2] }, 0.003); if (isPlain()) return; const l = y1 - y0 - 0.16; for (let i = 0; i < beads; i++) b.add(mat, new THREE.CapsuleGeometry(w * 0.09, l, 3, 6), { p: [x + ((i + 0.5) / beads - 0.5) * w * 0.7, (y0 + y1) / 2, z + thick] }); for (const y of [y0 + 0.028, y1 - 0.028]) b.box(mat, w + 0.006, 0.056, thick + 0.006, { p: [x, y, z + (thick + 0.006) / 2] }, 0.004); }
