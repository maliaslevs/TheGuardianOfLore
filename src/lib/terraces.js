// The Terrace brush: cuts slopes into flat steps that follow the shape of the hill. The edge of each step is kept as a
// line like that of a cliff (see landscape/cliffs), so the 3D map draws it sheer however low it is.
//
// `step` is how tall a step is, as a share of the highest peak. Where the land is too low for that, the steps are halved
// until there are at least three; where it is so steep that they would run into each other, they are doubled.
// (Always by two, so that strokes side by side meet.)
import { bell } from './terrainBrush';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const NARROW = 4.5; // in squares of the grid: a step narrower than this can't be drawn
const COVERED = 0.3; // how much of the brush a spot needs to count as covered
const LOWEST = 0.006; // heights are stored in 255 parts: anything lower would be lost with the next save

// the land as it was, without its smallest bumps, so that the edges run clean
function calmed(h, cols, rows, sea) {
  let a = new Float32Array(cols * rows), b = new Float32Array(cols * rows); for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) a[y * cols + x] = Math.max(sea - 0.01, h[y][x]);
  for (let pass = 0; pass < 4; pass++) {
    for (let y = 0; y < rows; y++) for (let x = 0, i = y * cols; x < cols; x++, i++) b[i] = (a[x ? i - 1 : i] + a[i] * 2 + a[x < cols - 1 ? i + 1 : i]) / 4;
    for (let y = 0; y < rows; y++) for (let x = 0, i = y * cols, up = y ? cols : 0, down = y < rows - 1 ? cols : 0; x < cols; x++, i++) a[i] = (b[i - up] + b[i] * 2 + b[i + down]) / 4;
  }
  return a;
}
// `far`: over how many squares to either side (over several, steps cut earlier count as the slope they stand on)
const slopeAt = (c, cols, rows, x, y, far = 1) => { const p = Math.max(0, x - far), q = Math.min(cols - 1, x + far), u = Math.max(0, y - far), v = Math.min(rows - 1, y + far); return Math.hypot(c[y * cols + q] - c[y * cols + p], c[v * cols + x] - c[u * cols + x]) / (far * 2); };

// How tall the steps are, in the heightmap's own measure, on the land a stroke has covered so far.
const BINS = 400, FINEST = 0.0002; // (how many of its squares are how steep)
function stepFor({ low, high, steep, count }, sea, step) {
  let s = Math.max(LOWEST, step * (1 - sea)), slope = 0; const relief = Math.max(0, high - low);
  for (let n = 0; slope < BINS && n < count * 0.85; slope++) n += steep[slope];
  while (s / 2 >= LOWEST && s > relief / 4) s /= 2;
  while (s < slope * FINEST * NARROW && s * 2 < relief / 1.5) s *= 2;
  return s;
}

// One touch of the brush. orig: the land as the stroke began; stroke: what the stroke remembers. The steps suit all the
// land it has covered: when more of it calls for others, those cut so far are cut again (stroke.redone: where).
export function terraceDab(hm, cols, rows, { gx, gy, radius, strength, hardness, seaLevel: sea, orig, stroke, step, share = 1 }) {
  const c = stroke.calm ||= calmed(orig, cols, rows, sea), mask = stroke.mask ||= new Float32Array(cols * rows), land = stroke.land ||= { low: Infinity, high: sea, steep: new Uint32Array(BINS), count: 0, x0: cols, y0: rows, x1: -1, y1: -1 }, rate = clamp(0.25 + strength * 6, 0.25, 0.9) * share;
  const r = { x0: Math.max(0, Math.floor(gx - radius)), y0: Math.max(0, Math.floor(gy - radius)), x1: Math.min(cols - 1, Math.ceil(gx + radius)), y1: Math.min(rows - 1, Math.ceil(gy + radius)) };
  for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) {
    const fall = bell(Math.hypot(x - gx, y - gy) / radius, hardness * 0.5); if (!fall || orig[y][x] <= sea) continue;
    const i = y * cols + x, was = mask[i]; mask[i] += (1 - was) * rate * fall;
    if (was < COVERED && mask[i] >= COVERED) { land.count++; land.steep[Math.min(BINS - 1, Math.floor(slopeAt(c, cols, rows, x, y, 3) / FINEST))]++; land.low = Math.min(land.low, c[i]); land.high = Math.max(land.high, c[i]); }
  }
  land.x0 = Math.min(land.x0, r.x0); land.y0 = Math.min(land.y0, r.y0); land.x1 = Math.max(land.x1, r.x1); land.y1 = Math.max(land.y1, r.y1);
  const S = stepFor(land, sea, step), again = stroke.step && S !== stroke.step, at = again ? land : r; stroke.step = S; if (again) stroke.redone = { x0: land.x0, y0: land.y0, x1: land.x1, y1: land.y1 };
  for (let y = at.y0; y <= at.y1; y++) for (let x = at.x0; x <= at.x1; x++) {
    const i = y * cols + x, m = mask[i]; if (!m) continue; const o = orig[y][x], a = (c[i] - sea) / S, n = Math.round(a), wide = clamp((0.7 * slopeAt(c, cols, rows, x, y)) / S, 0.03, 0.5);
    const flat = sea + (n + clamp((a - n) / wide, -1, 1) * 0.5) * S, to = o + (flat - o) * smooth((a - 0.35) / 0.15); // (the lowest step runs down to the shore as it did)
    hm[y][x] = Math.max(sea + 0.001, o + (to - o) * smooth((m - 0.1) / 0.4));
  }
}

// The edges of the steps a stroke has cut: [[x, y, x, y, …], …] in map units.
export function terraceLines(stroke, cols, rows, W, H, sea) {
  const { calm: c, mask, step: S } = stroke, out = []; if (!mask) return out;
  let x0 = cols, y0 = rows, x1 = -1, y1 = -1, top = 0; for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) if (mask[i] >= COVERED) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; if (c[i] > top) top = c[i]; }
  for (let n = 1; sea + n * S < top; n++) {
    const level = sea + n * S, at = new Map(), next = new Map(); // points on the edges of the grid, and which joins which
    const point = (x, y, down) => { const i = y * cols + x, a = c[i], b = c[down ? i + cols : i + 1], k = i * 2 + (down ? 1 : 0); if (!at.has(k)) { const t = (level - a) / (b - a || 1); at.set(k, down ? [x, y + t] : [x + t, y]); } return k; };
    const join = (p, q) => { for (const [a, b] of [[p, q], [q, p]]) { if (!next.has(a)) next.set(a, []); next.get(a).push(b); } };
    for (let y = Math.max(0, y0); y < Math.min(rows - 1, y1); y++) for (let x = Math.max(0, x0); x < Math.min(cols - 1, x1); x++) {
      const i = y * cols + x; if (mask[i] < COVERED || S < slopeAt(c, cols, rows, x, y, 3) * (NARROW - 0.3)) continue;
      const tl = c[i] >= level, tr = c[i + 1] >= level, bl = c[i + cols] >= level, br = c[i + cols + 1] >= level, cross = []; if (tl === tr && tr === bl && bl === br) continue;
      if (tl !== tr) cross.push(point(x, y, false)); if (tr !== br) cross.push(point(x + 1, y, true)); if (bl !== br) cross.push(point(x, y + 1, false)); if (tl !== bl) cross.push(point(x, y, true));
      join(cross[0], cross[1]); if (cross.length === 4) join(cross[2], cross[3]);
    }
    const used = new Set(), walk = (from) => { const path = [from]; used.add(from); for (let k = from; ;) { const to = next.get(k).find((q) => !used.has(q)); if (to === undefined) break; used.add(to); path.push(to); k = to; } if (path.length > 6 && next.get(path.at(-1)).includes(from)) path.push(from); return path; };
    const ends = [...next.keys()].filter((k) => next.get(k).length === 1);
    for (const from of [...ends, ...next.keys()]) {
      if (used.has(from)) continue; const pts = walk(from).map((k) => at.get(k)), l = []; let long = 0, px = -9, py = -9;
      pts.forEach(([x, y], i) => { const d = Math.hypot(x - px, y - py); if (i && d < 0.8 && i < pts.length - 1) return; if (i) long += d; px = x; py = y; l.push((x / (cols - 1)) * W, (y / (rows - 1)) * H); });
      if (long >= 5 && l.length >= 4) out.push(l);
    }
  }
  return out;
}
