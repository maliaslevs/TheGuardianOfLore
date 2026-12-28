// Surfaces of shapes that are only known by how far a point is from them (below 0: inside). The body is measured once, on a
// grid, and everything worn is worked out from the same measurements; only the parts of space near a surface are looked at.
//   measure(x, y, z) → writes what it finds into `into` (an array of `each` numbers) · lo, hi: the box, s: how fine
//   steep: how much faster than the distance itself the numbers may change (more: slower, but no holes in shapes that swell suddenly)
//   half: both sides are alike, so only x ≥ 0 is worked out, and mirrored
const { ceil, abs, sqrt, hypot } = Math, SIDE = 4;
export function gridOf({ measure, each, lo, hi, s, half, steep = 1.45 }) {
  const L = [half ? -s / 2 : lo[0], lo[1], lo[2]], B = L.map((v, i) => ceil((hi[i] - v) / s / SIDE) + 1), [nx, ny, nz] = B.map((b) => b * SIDE + 1), slot = new Int32Array(nx * ny * nz).fill(-1), into = new Float64Array(each); let kept = new Float32Array(each * 65536), used = 0;
  const look = (q, i, j, k) => { let at = slot[q]; if (at < 0) { if ((used + 1) * each > kept.length) { const more = new Float32Array(kept.length * 2); more.set(kept); kept = more; } at = slot[q] = used++; measure(half && !i ? s / 2 : L[0] + i * s, L[1] + j * s, L[2] + k * s, into); kept.set(into, at * each); } return at * each; };
  // of(x, y, z, data, at) → how far from this surface, given what was measured there
  return (of) => {
    const D = new Float32Array(nx * ny * nz).fill(NaN), reach = SIDE * s * 0.5 * sqrt(3) * steep, near = [], pos = [], nor = [], idx = [], cells = [], vert = new Int32Array(nx * ny * nz).fill(-1);
    const val = (i, j, k) => { const q = i + nx * (j + ny * k); let d = D[q]; if (d !== d) { const at = look(q, i, j, k); d = D[q] = of(half && !i ? s / 2 : L[0] + i * s, L[1] + j * s, L[2] + k * s, kept, at) || 1e-9; } return d; };
    const h = SIDE / 2; for (let c = 0; c < B[2]; c++) for (let b = 0; b < B[1]; b++) for (let a = 0; a < B[0]; a++) if (abs(val(a * SIDE + h, b * SIDE + h, c * SIDE + h)) < reach) near.push([a * SIDE, b * SIDE, c * SIDE]);
    const v = new Float64Array(8);
    for (const [a, b, c] of near) for (let k = c; k < c + SIDE; k++) for (let j = b; j < b + SIDE; j++) for (let i = a; i < a + SIDE; i++) {
      if (i >= nx - 1 || j >= ny - 1 || k >= nz - 1) continue; let neg = 0; for (let q = 0; q < 8; q++) { v[q] = val(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2)); if (v[q] < 0) neg++; } if (!neg || neg === 8) continue;
      let n = 0, x = 0, y = 0, z = 0; for (let q = 0; q < 8; q++) for (let e = 0; e < 3; e++) { if (q & (1 << e)) continue; const r = q | (1 << e), p = v[q], o = v[r]; if (p < 0 === o < 0) continue; const t = p / (p - o); x += (q & 1) + (e === 0 ? t : 0); y += ((q >> 1) & 1) + (e === 1 ? t : 0); z += (q >> 2) + (e === 2 ? t : 0); n++; } x /= n; y /= n; z /= n;
      const X = 1 - x, Y = 1 - y, Z = 1 - z; let gx = ((v[1] - v[0]) * Y + (v[3] - v[2]) * y) * Z + ((v[5] - v[4]) * Y + (v[7] - v[6]) * y) * z; const gy = ((v[2] - v[0]) * X + (v[3] - v[1]) * x) * Z + ((v[6] - v[4]) * X + (v[7] - v[5]) * x) * z, gz = ((v[4] - v[0]) * X + (v[5] - v[1]) * x) * Y + ((v[6] - v[2]) * X + (v[7] - v[3]) * x) * y; if (half && !i) { x = 0.5; gx = 0; } const l = hypot(gx, gy, gz) || 1;
      vert[i + nx * (j + ny * k)] = pos.length / 3; pos.push(half && !i ? 0 : L[0] + (i + x) * s, L[1] + (j + y) * s, L[2] + (k + z) * s); nor.push(gx / l, gy / l, gz / l); cells.push(i, j, k);
    }
    const id = (i, j, k) => vert[i + nx * (j + ny * k)], quad = (p, q, r, t, flip) => { if (p < 0 || q < 0 || r < 0 || t < 0) return; if (flip) idx.push(t, r, q, t, q, p); else idx.push(p, q, r, p, r, t); };
    for (let q = 0; q < cells.length; q += 3) {
      const i = cells[q], j = cells[q + 1], k = cells[q + 2], a = val(i, j, k) < 0; // (the three edges from the lowest corner of each cell)
      if (j && k && !(half && !i) && a !== val(i + 1, j, k) < 0) quad(id(i, j - 1, k - 1), id(i, j, k - 1), id(i, j, k), id(i, j - 1, k), !a);
      if (i && k && a !== val(i, j + 1, k) < 0) quad(id(i - 1, j, k - 1), id(i - 1, j, k), id(i, j, k), id(i, j, k - 1), !a);
      if (i && j && a !== val(i, j, k + 1) < 0) quad(id(i - 1, j - 1, k), id(i, j - 1, k), id(i, j, k), id(i - 1, j, k), !a);
    }
    return { pos, nor, idx };
  };
}
