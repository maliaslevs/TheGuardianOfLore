// The lines where `up(x, y)` crosses 0, over a grid of cols × rows cells looked at every `step`: closed rings of [x, y],
// with what lies above 0 always on the same side.
export function shoreOf(up, cols, rows, step) {
  const nx = Math.floor((cols - 1) / step) + 3, ny = Math.floor((rows - 1) / step) + 3, v = new Float32Array(nx * ny).fill(-0.02), next = new Map();
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) v[j * nx + i] = up((i - 1) * step, (j - 1) * step) || 1e-6;
  const cut = (i, j, down) => { const a = v[j * nx + i], b = down ? v[(j + 1) * nx + i] : v[j * nx + i + 1], t = a / (a - b); return [(i - 1 + (down ? 0 : t)) * step, (j - 1 + (down ? t : 0)) * step]; };
  const at = new Map(), key = (i, j, down) => { const k = (j * nx + i) * 2 + (down ? 1 : 0); if (!at.has(k)) at.set(k, cut(i, j, down)); return k; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = (v[j * nx + i] > 0 ? 1 : 0) | (v[j * nx + i + 1] > 0 ? 2 : 0) | (v[(j + 1) * nx + i + 1] > 0 ? 4 : 0) | (v[(j + 1) * nx + i] > 0 ? 8 : 0); if (!c || c === 15) continue;
    const T = () => key(i, j, false), R = () => key(i + 1, j, true), B = () => key(i, j + 1, false), L = () => key(i, j, true);
    for (const [p, q] of { 1: [[L, T]], 2: [[T, R]], 3: [[L, R]], 4: [[R, B]], 5: [[L, T], [R, B]], 6: [[T, B]], 7: [[L, B]], 8: [[B, L]], 9: [[B, T]], 10: [[T, R], [B, L]], 11: [[B, R]], 12: [[R, L]], 13: [[R, T]], 14: [[T, L]] }[c]) next.set(p(), q());
  }
  const lines = []; while (next.size) { const first = next.keys().next().value, line = []; let k = first; while (next.has(k)) { line.push(at.get(k)); const n = next.get(k); next.delete(k); k = n; } if (line.length > 5) lines.push(line); } return lines;
}
