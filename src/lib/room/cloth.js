import * as THREE from 'three';

// Cloth hung on walls and across ceilings, in soft folds.
const lerp = (a, b, t) => a + (b - a) * t;
function sheet(b, mat, cols, rows, at) {
  const p = [], ix = [], uv = []; for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { p.push(...at(i / cols, j / rows)); uv.push(i / cols, j / rows); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i; ix.push(a, a + 1, a + cols + 2, a, a + cols + 2, a + cols + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); b.add(mat, g);
}
// Along a wall from u0 to u1, from the top down to `low`. at(u, off) → [x, z]; edge: a band along the bottom
export function drape(b, mat, edge, at, normal, u0, u1, top, low = 0.02) {
  const L = u1 - u0; if (L < 0.08 || top - low < 0.05) return; const cols = Math.max(4, Math.min(260, Math.round(L / 0.035))), fold = (u) => 0.045 + Math.sin(u * 21) * 0.024 + Math.sin(u * 8.3 + 1) * 0.014;
  sheet(b, mat, cols, 3, (s, t) => { const u = lerp(u0, u1, s), [x, z] = at(u, fold(u) * (0.75 + t * 0.35)); return [x, lerp(top, low, t), z]; });
  if (edge) sheet(b, edge, cols, 1, (s, t) => { const u = lerp(u0, u1, s), [x, z] = at(u, fold(u) * 1.1 + 0.004); return [x, low + 0.05 + (1 - t) * 0.05, z]; });
}
// A tent for a ceiling: strips of cloth, sagging between the edge and a point in the middle.
// fall: how far below that point the edge is, for a real tent rather than a cloth under a flat ceiling
export function tentRoof(b, mats, trim, ring, [cx, cz], high, { drop = 0.42, peak = 0.02, fall = 0, curve = 1.4 } = {}) {
  let len = 0; const pts = ring.map((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), o = { p, q, from: len, l }; len += l; return o; });
  const on = (u) => { const w = ((u % len) + len) % len, e = pts.find((o) => w <= o.from + o.l) || pts[pts.length - 1], t = e.l ? (w - e.from) / e.l : 0; return [lerp(e.p[0], e.q[0], t), lerp(e.p[1], e.q[1], t)]; };
  const n = Math.max(6, 2 * Math.round(len / 2.4)), wide = len / n, low = fall || Math.min(drop, high * 0.16);
  for (let i = 0; i < n; i++) sheet(b, mats[i % mats.length], 14, 14, (s, t) => { const [x, z] = on((i + s) * wide), k = 1 - t, sag = Math.sin(s * Math.PI) * Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.16 + Math.sin(s * Math.PI * 7) * 0.012 * k; return [lerp(cx, x, k), high - peak - low * k ** curve - sag, lerp(cz, z, k)]; });
  // a scalloped edge along the walls
  sheet(b, mats[0], Math.min(700, Math.round(len / 0.05)), 2, (s, t) => { const u = s * len, [x, z] = on(u), l = Math.hypot(cx - x, cz - z) || 1, k = 0.05 / l; return [lerp(x, cx, k), high - peak - low + 0.03 - t * (0.16 + Math.abs(Math.sin((u / wide) * Math.PI * 2)) * 0.12), lerp(z, cz, k)]; });
  b.add(trim, new THREE.SphereGeometry(0.09, 20, 14), { p: [cx, high - peak - 0.03, cz], s: [1, 0.6, 1] });
}
