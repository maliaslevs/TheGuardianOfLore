import * as THREE from 'three';
import { coastDistance } from '@/lib/relief3d';
import { bilinearSample, smoothFlat } from '@/lib/noise';
import { soft } from './land';

// A floating island: where it ends, and the rock that hangs beneath it.

// → { at: (gx, gy) => whether a spot under sea level is open sky round the island, not a lake on it; wide: 1 for each such cell }
// (a little at a time, for while the map is in use)
export function* skySteps(land) {
  const { cols, rows } = land, low = new Uint8Array(cols * rows), sky = new Uint8Array(cols * rows), queue = [];
  for (let y = 0; y < rows; y++) { for (let x = 0; x < cols; x++) low[y * cols + x] = land.up(x, y) <= 0 ? 1 : 0; if (y % 8 === 7) yield; }
  const reach = (x, y) => { const i = y * cols + x; if (low[i] && !sky[i]) { sky[i] = 1; queue.push(i); } };
  for (let x = 0; x < cols; x++) { reach(x, 0); reach(x, rows - 1); } for (let y = 0; y < rows; y++) { reach(0, y); reach(cols - 1, y); }
  for (let q = 0; q < queue.length; q++) { const i = queue[q], x = i % cols, y = (i / cols) | 0; if (x) reach(x - 1, y); if (x < cols - 1) reach(x + 1, y); if (y) reach(x, y - 1); if (y < rows - 1) reach(x, y + 1); }
  // (and what lies within two cells of it: by the edge the ground may dip a little, seen from close by, but that is no lake)
  const wide = new Uint8Array(cols * rows); for (const i of queue) { const x = i % cols, y = (i / cols) | 0; for (let v = Math.max(0, y - 2); v <= Math.min(rows - 1, y + 2); v++) wide.fill(1, v * cols + Math.max(0, x - 2), v * cols + Math.min(cols - 1, x + 2) + 1); }
  return { wide, at: (gx, gy) => !!wide[Math.max(0, Math.min(rows - 1, Math.round(gy))) * cols + Math.max(0, Math.min(cols - 1, Math.round(gx)))] };
}

// The rock underneath: deepest below the middle of the land, in ribs and spurs, and rising to the very edge of
// the ground all the way round. `below` (an attribute) is how far under the edge a corner lies.
export function hangingRock(land, how) {
  const steps = hangSteps(land, how); let q = steps.next(); while (!q.done) q = steps.next();
  const mesh = new THREE.Mesh(q.value, new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide })); mesh.receiveShadow = true; return mesh;
}
// its shape, a little at a time
export function* hangSteps(land, { W, D, lift, sky, most }) {
  const { cols, rows } = land, far = coastDistance(land.terrain); let deepest = 1; for (const v of far) if (v !== Infinity && v > deepest) deepest = v;
  yield; const flat = smoothFlat(Float64Array.from(far, (v) => Math.min(deepest, v)), cols, rows, 4), inland = Array.from({ length: rows }, (_, y) => flat.subarray(y * cols, (y + 1) * cols)); yield;
  const deep = Math.min(deepest * (W / Math.max(1, cols - 1)) * 1.3, most); // as deep as the island is wide, and never down among the clouds
  const NX = 360, NZ = Math.max(1, Math.round(NX * (D / W))), M = NX + 1, step = [(cols - 1) / NX, (rows - 1) / NZ], up = new Float32Array(M * (NZ + 1)), pos = new Float32Array(M * (NZ + 1) * 3), below = new Float32Array(M * (NZ + 1)), idx = [];
  const isIn = (gx, gy, u) => u > 0 || !sky(gx, gy), rib = (x, z) => 1 - Math.abs(soft(x, z) * 2 - 1);
  for (let j = 0; j <= NZ; j++) { if (j % 4 === 3) yield; for (let i = 0; i <= NX; i++) { const u = land.up(i * step[0], j * step[1]); up[j * M + i] = isIn(i * step[0], j * step[1], u) ? Math.max(1e-6, u) : Math.min(-1e-6, u); } }
  for (let j = 0; j <= NZ; j++) { if (j % 2) yield; for (let i = 0; i <= NX; i++) {
    const q = j * M + i; let a = i, b = j, edge = false;
    if (up[q] < 0) { // a corner out in the sky beside the land is drawn in to the edge between them
      let best = 9, di = 0, dj = 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (i + u < 0 || j + v < 0 || i + u > NX || j + v > NZ) continue; const w = up[q + v * M + u]; if (w <= 0) continue; const t = (-up[q] / (w - up[q])) * Math.hypot(u, v); if (t < best) { best = t; di = u; dj = v; } }
      if (best < 9) { let lo = 0, hi = 1; for (let k = 0; k < 7; k++) { const t = (lo + hi) / 2; if (land.up((i + di * t) * step[0], (j + dj * t) * step[1]) > 0) hi = t; else lo = t; } hi = Math.min(1, hi + 0.06); a += di * hi; b += dj * hi; } edge = true; // (a hair inside it)
    }
    const gx = a * step[0], gy = b * step[1], x = (a / NX - 0.5) * W, z = (b / NZ - 0.5) * D, top = Math.max(0, lift(land.up(gx, gy), gx, gy)), t = edge ? 0 : Math.min(1, bilinearSample(inland, cols, rows, gx, gy) / deepest);
    const spurs = rib(x * 0.8 + 5, z * 0.8) * 0.5 + rib(x * 1.9, z * 1.9 + 9) * 0.3 + rib(x * 4.3 + 2, z * 4.3) * 0.16, y = top * (1 - Math.min(1, t * 5)) - (edge ? 0.002 : 0.02 + deep * t ** 0.72 * (0.5 + spurs * 0.75));
    pos[q * 3] = x; pos[q * 3 + 1] = y; pos[q * 3 + 2] = z; below[q] = edge ? 0 : Math.max(0, -y);
    if (i && j) for (const tri of [[q - M - 1, q - M, q - 1], [q - M, q, q - 1]]) if (tri.some((k) => up[k] > 0)) idx.push(...tri);
  } }
  yield;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('below', new THREE.BufferAttribute(below, 1)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
}
