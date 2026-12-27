// Soft borders between painted biomes. A painted spot is always exactly one
// biome's colour: that is how the map knows what grows there, and how a biome
// can be recoloured. So where biomes run into each other, their spots are mixed
// finely and evenly, and marked by how opaque they are: SOFT when painted, HINT
// when left bare. Every view then draws marked spots as one smooth change of colour.
export const SOFT = 250, HINT = 4;
const REACH = 4, SQUARE = 96, SPOTS = 56, TURN = Math.PI * (3 - Math.sqrt(5));
export const isSoft = (a) => (a >= SOFT - 3 && a <= SOFT + 2) || (a >= HINT - 2 && a <= HINT + 2);
const spots = Array.from({ length: SPOTS }, (_, i) => { const r = Math.sqrt((i + 0.5) / SPOTS); return [r, i * TURN, Math.exp(-2 * r * r)]; });
const kernel = Array.from({ length: REACH * 2 + 1 }, (_, i) => Math.exp(-((i - REACH) ** 2) / (2 * 1.8 * 1.8))), full = kernel.reduce((n, v) => n + v, 0);
const even = (x, y) => { const v = 52.9829189 * ((0.06711056 * x + 0.00583715 * y) % 1); return v % 1; }; // 0–1, spread so that neighbours differ as much as they can
const anySoft = (d, w, r) => { for (let y = r.y0; y <= r.y1; y++) for (let i = (y * w + r.x0) * 4 + 3, n = r.x0; n <= r.x1; n++, i += 4) if (d[i] && isSoft(d[i])) return true; return false; };

// One layer of paint over another, spot by spot: like drawing it on top, but marks are kept.
export function layPaint(ctx, over) {
  const w = ctx.canvas.width, h = ctx.canvas.height, all = { x0: 0, y0: 0, x1: w - 1, y1: h - 1 };
  const top = over.width === w && over.height === h ? over.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h) : null;
  if (!top || !anySoft(top.data, w, all)) { ctx.drawImage(over, 0, 0, w, h); return; }
  const low = ctx.getImageData(0, 0, w, h); layData(low.data, top.data);
  ctx.putImageData(low, 0, 0);
}
export function layData(d, o) {
  for (let i = 0; i < d.length; i += 4) {
    const a = o[i + 3]; if (!a) continue;
    if (a <= HINT + 2) { if (d[i + 3] > 90) d[i + 3] = SOFT; else if (!d[i + 3]) d[i + 3] = HINT; continue; }
    if (a >= SOFT - 3 || !d[i + 3]) { d[i] = o[i]; d[i + 1] = o[i + 1]; d[i + 2] = o[i + 2]; d[i + 3] = a; continue; }
    const k = a / 255, u = d[i + 3] / 255, t = k + u * (1 - k); for (let q = 0; q < 3; q++) d[i + q] = (o[i + q] * k + d[i + q] * u * (1 - k)) / t; d[i + 3] = t * 255;
  }
}

// What the marked spots look like together: { rgba (colour × cover), soft 0–255 (0: not marked, draw it as it is), any }.
// The whole map is gone through in squares, and only those with marks in them are worked out (the rest is drawn as it is).
//   tone(r, g, b): the colour to show for a biome's colour · r, into: only this part, into what was made before
export function smoothPaint({ data, w, h }, { tone = null, r = null, into = null } = {}) {
  if (!r && !into && w * h > SQUARE * SQUARE) {
    const all = { rgba: new Uint8ClampedArray(w * h * 4), soft: new Uint8Array(w * h), any: false };
    for (let y0 = 0; y0 < h; y0 += SQUARE) for (let x0 = 0; x0 < w; x0 += SQUARE) {
      const x1 = Math.min(w, x0 + SQUARE) - 1, y1 = Math.min(h, y0 + SQUARE) - 1;
      if (anySoft(data, w, { x0, y0, x1, y1 })) smoothPaint({ data, w, h }, { tone, r: { x0: x0 - 1, y0: y0 - 1, x1: x1 + 1, y1: y1 + 1 }, into: all });
    }
    return all;
  }
  const out = into || { rgba: new Uint8ClampedArray(w * h * 4), soft: new Uint8Array(w * h), any: false }, a = r ? { x0: Math.max(0, r.x0 - REACH), y0: Math.max(0, r.y0 - REACH), x1: Math.min(w - 1, r.x1 + REACH), y1: Math.min(h - 1, r.y1 + REACH) } : { x0: 0, y0: 0, x1: w - 1, y1: h - 1 };
  const b = { x0: Math.max(0, a.x0 - REACH), y0: Math.max(0, a.y0 - REACH), x1: Math.min(w - 1, a.x1 + REACH), y1: Math.min(h - 1, a.y1 + REACH) };
  if (!anySoft(data, w, b)) { if (into) for (let y = a.y0; y <= a.y1; y++) out.soft.fill(0, y * w + a.x0, y * w + a.x1 + 1); return out; }
  out.any = true; const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1, from = new Float32Array(bw * bh * 5), mid = new Float32Array(bw * bh * 5);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const i = ((y + b.y0) * w + x + b.x0) * 4, o = (y * bw + x) * 5, on = data[i + 3]; if (on && isSoft(on)) from[o + 4] = 1; if (on <= 90) continue;
    const c = tone ? tone(data[i], data[i + 1], data[i + 2]) : null; from[o] = c ? c[0] : data[i]; from[o + 1] = c ? c[1] : data[i + 1]; from[o + 2] = c ? c[2] : data[i + 2]; from[o + 3] = 1;
  }
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const o = (y * bw + x) * 5; for (let k = -REACH; k <= REACH; k++) { const q = (y * bw + Math.max(0, Math.min(bw - 1, x + k))) * 5, f = kernel[k + REACH]; for (let c = 0; c < 5; c++) mid[o + c] += from[q + c] * f; } }
  const v = [0, 0, 0, 0, 0], K = full * full;
  for (let y = a.y0; y <= a.y1; y++) for (let x = a.x0; x <= a.x1; x++) {
    v.fill(0); for (let k = -REACH; k <= REACH; k++) { const q = (Math.max(0, Math.min(bh - 1, y - b.y0 + k)) * bw + x - b.x0) * 5, f = kernel[k + REACH]; for (let c = 0; c < 5; c++) v[c] += mid[q + c] * f; }
    const p = y * w + x, t = Math.max(0, Math.min(1, (v[4] / K - 0.06) / 0.4)); out.soft[p] = t * t * (3 - 2 * t) * 255; out.rgba[p * 4] = v[0] / K; out.rgba[p * 4 + 1] = v[1] / K; out.rgba[p * 4 + 2] = v[2] / K; out.rgba[p * 4 + 3] = (v[3] / K) * 255;
  }
  return out;
}

// The smoothed paint between four spots, into `to` [r, g, b (× cover), cover 0–1, softness 0–1]; false where nothing is soft.
export function softAt(s, w, h, x, y, to) {
  if (!s.any) return false; const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0; to[0] = to[1] = to[2] = to[3] = to[4] = 0;
  for (let k = 0; k < 4; k++) {
    const f = (k & 1 ? fx : 1 - fx) * (k & 2 ? fy : 1 - fy); if (!f) continue; const p = Math.max(0, Math.min(h - 1, y0 + (k >> 1))) * w + Math.max(0, Math.min(w - 1, x0 + (k & 1)));
    to[4] += s.soft[p] * f; for (let c = 0; c < 4; c++) to[c] += s.rgba[p * 4 + c] * f;
  }
  to[3] /= 255; to[4] /= 255; return to[4] > 0;
}

// The blend brush, one piece of a stroke from (x0, y0) to (x1, y1). It lays the biome down softly, full in
// the middle and fading to nothing at the edge, and softens the borders it passes over.
//   was: the paint before this stroke (null: none) · done: Float32Array, how strongly each spot was blended in this stroke
//   amount 0–1: how much of the biome (0: only soften what is there) · held: how long it was held still · dry(x, y): may be painted
// Gives back the part that changed, or null.
export function blendPaint({ data, w, h }, { was, done, x0, y0, x1, y1, radius, colour, amount = 0.8, held = 0, dry = () => true }) {
  const R = Math.max(1.5, radius), dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy, mine = (colour[0] << 16) | (colour[1] << 8) | colour[2], step = R > 40 ? 0.1 : 0.04; let hit = null;
  const at = (i) => (was && was[i * 4 + 3] > 90 ? (was[i * 4] << 16) | (was[i * 4 + 1] << 8) | was[i * 4 + 2] : -1);
  for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - R)); y <= Math.min(h - 1, Math.ceil(Math.max(y0, y1) + R)); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - R)); x <= Math.min(w - 1, Math.ceil(Math.max(x0, x1) + R)); x++) {
    const f = len2 ? Math.max(0, Math.min(1, ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / len2)) : 0, u = 1 - Math.hypot(x + 0.5 - x0 - dx * f, y + 0.5 - y0 - dy * f) / R; if (u <= 0) continue;
    const i = y * w + x, e = Math.min(1, u * 1.4), k = e * e * (3 - 2 * e), q = k * (1 + held * 0.35); if (q < done[i] + step && !(done[i] === 0 && q > 0.01)) continue; if (!dry(x, y)) continue; done[i] = q;
    const reach = 1.5 + R * 0.95 * Math.sqrt(k), spin = even(y, x) * 6.283, parts = new Map([[at(i), 0.5]]); let all = 0.5;
    for (const [r, a, g] of spots) { const sx = Math.floor(x + 0.5 + Math.cos(a + spin) * r * reach), sy = Math.floor(y + 0.5 + Math.sin(a + spin) * r * reach); if (sx < 0 || sy < 0 || sx >= w || sy >= h || !dry(sx, sy)) continue; const c = at(sy * w + sx); parts.set(c, (parts.get(c) || 0) + g); all += g; }
    const lay = 1 - (1 - amount * k) ** (q / k); for (const [c, v] of parts) parts.set(c, (v / all) * (1 - lay)); if (lay > 0) parts.set(mine, (parts.get(mine) || 0) + lay);
    const list = [...parts].filter(([, v]) => v > 0.02).sort((a, b) => a[0] - b[0]), o = i * 4; if (!list.length) continue; let to = list[0][0], a;
    if (list.length === 1) { if (to === at(i) && !(was && isSoft(was[o + 3]))) { data[o] = was ? was[o] : 0; data[o + 1] = was ? was[o + 1] : 0; data[o + 2] = was ? was[o + 2] : 0; data[o + 3] = was ? was[o + 3] : 0; continue; } a = to < 0 ? 0 : 255; } else {
      let t = even(x, y) * list.reduce((n, [, v]) => n + v, 0); for (const [c, v] of list) { to = c; t -= v; if (t <= 0) break; } a = to < 0 ? HINT : SOFT;
    }
    data[o] = to < 0 ? 0 : (to >> 16) & 255; data[o + 1] = to < 0 ? 0 : (to >> 8) & 255; data[o + 2] = to < 0 ? 0 : to & 255; data[o + 3] = a;
    if (!hit) hit = { x0: x, y0: y, x1: x, y1: y }; else { if (x < hit.x0) hit.x0 = x; if (x > hit.x1) hit.x1 = x; hit.y1 = y; }
  }
  return hit;
}
