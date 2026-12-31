// Borders and town walls stay open to the sea: no line runs over water, nor along a shore.
export const SHORE = 6; // how near the sea a border on a landmass counts as lying at it, in map units

const turnOf = (ring) => { let a = 0; ring.forEach((q, i) => { const f = ring[(i + 1) % ring.length]; a += q[0] * f[1] - f[0] * q[1]; }); return a > 0 ? 1 : -1; };

// Scraps left between two openings go too. open: 1 where it is open · gap[i]: how far it is from i to the next · least: the shortest stretch worth keeping
export function tidyOpen(open, gap, least) {
  const n = open.length, first = open.indexOf(1); if (first < 0) return open;
  let from = -1, far = 0; for (let k = 1; k <= n; k++) { const i = (first + k) % n; if (!open[i]) { if (from < 0) { from = k; far = 0; } far += gap[i]; } else if (from >= 0) { if (far < least) for (let j = from; j < k; j++) open[(first + j) % n] = 1; from = -1; } }
  return open;
}
// ring: points close together, the last one joining the first · seaAt(x, y) → true over the sea. → 1 for each point where the border is open
export function openPoints(ring, seaAt, reach) {
  const n = ring.length, out = -turnOf(ring), open = new Uint8Array(n), gap = ring.map((q, i) => { const f = ring[(i + 1) % n]; return Math.hypot(f[0] - q[0], f[1] - q[1]); });
  ring.forEach((q, i) => { const p = ring[(i - 1 + n) % n], f = ring[(i + 1) % n], l = Math.hypot(f[0] - p[0], f[1] - p[1]) || 1, nx = (-(f[1] - p[1]) / l) * out, ny = ((f[0] - p[0]) / l) * out; if ([0, 0.35, 0.7, 1].some((k) => seaAt(q[0] + nx * reach * k, q[1] + ny * reach * k))) open[i] = 1; });
  return tidyOpen(open, gap, reach * 2.5);
}
// A border drawn corner by corner → the lines that are left of it: [[[x, y]…]…], the whole of it (closed) when no sea is near
export function openLines(ring, seaAt, reach, step = reach / 3) {
  const whole = [[...ring, ring[0]]]; if (ring.length < 3 || !seaAt) return whole;
  const len = ring.reduce((n, q, i) => { const f = ring[(i + 1) % ring.length]; return n + Math.hypot(f[0] - q[0], f[1] - q[1]); }, 0), by = Math.max(step, len / 3000), pts = [];
  ring.forEach((q, i) => { const f = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(f[0] - q[0], f[1] - q[1]) / by)); for (let k = 0; k < n; k++) pts.push([q[0] + ((f[0] - q[0]) * k) / n, q[1] + ((f[1] - q[1]) * k) / n]); });
  const open = openPoints(pts, seaAt, reach), first = open.indexOf(1), n = pts.length; if (first < 0) return whole;
  const lines = []; let l = []; for (let k = 1; k <= n; k++) { const i = (first + k) % n; if (open[i]) { if (l.length > 1) lines.push(l); l = []; } else l.push(pts[i]); } return lines;
}
// The sea of a grid of heights, for a map of W × H units: rows of heights, h[y][x]
export const seaOf = (h, cols, rows, seaLevel, W, H) => (x, y) => {
  const u = Math.max(0, Math.min(cols - 1.001, (x / W) * (cols - 1))), v = Math.max(0, Math.min(rows - 1.001, (y / H) * (rows - 1))), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  return (h[j][i] * (1 - a) + h[j][i + 1] * a) * (1 - b) + (h[j + 1][i] * (1 - a) + h[j + 1][i + 1] * a) * b <= seaLevel;
};
// The land by itself as a picture, so that a kingdom's colour ends at the shore
export function landPicture(seaAt, W, H) {
  const k = Math.min(1, 1100 / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); const x = c.getContext('2d'), img = x.createImageData(c.width, c.height);
  for (let j = 0, o = 0; j < c.height; j++) for (let i = 0; i < c.width; i++, o += 4) if (!seaAt((i + 0.5) / k, (j + 0.5) / k)) img.data[o] = img.data[o + 1] = img.data[o + 2] = img.data[o + 3] = 255;
  x.putImageData(img, 0, 0); return c.toDataURL();
}
