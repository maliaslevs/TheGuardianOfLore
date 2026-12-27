// Realistic shaded-relief finish for the studio map: smooth colour gradients,
// an anti-aliased shoreline and a soft coast line — no grain or ink outlines,
// so the map reads like a real atlas relief map rather than an enlarged grid.

// Blend weighted cell colours from cellRGBA into out[o..o+2].
function mixCells(cellRGBA, idx, w, ws, res) {
  res[0] = res[1] = res[2] = 0;
  for (let k = 0; k < 4; k++) {
    if (!w[k]) continue;
    const a = idx[k] * 4, f = w[k] / ws;
    res[0] += cellRGBA[a] * f; res[1] += cellRGBA[a + 1] * f; res[2] += cellRGBA[a + 2] * f;
  }
}

// cellRGBA: per-cell colours (cols × rows × 4). Land and water colours are
// interpolated separately and blended by sub-pixel shoreline coverage, so the
// coast is smooth and anti-aliased instead of stair-stepped.
export function renderCrisp(ctx, cellRGBA, heightmap, cols, rows, sl, RW, RH, cache) {
  if (!cache.img || cache.img.width !== RW || cache.img.height !== RH) cache.img = ctx.createImageData(RW, RH);
  const out = cache.img.data;
  const hf = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) hf[y * cols + x] = heightmap[y][x];
  const kx = (cols - 1) / (RW - 1), ky = (rows - 1) / (RH - 1);
  const idx = [0, 0, 0, 0], w = [0, 0, 0, 0], wl = [0, 0, 0, 0], ww = [0, 0, 0, 0];
  const hs = [0, 0, 0, 0];
  const landC = [0, 0, 0], waterC = [0, 0, 0];
  for (let py = 0; py < RH; py++) {
    const fy = py * ky;
    const y0 = Math.min(rows - 2, fy | 0), ty = fy - y0;
    for (let px = 0; px < RW; px++) {
      const fx = px * kx;
      const x0 = Math.min(cols - 2, fx | 0), tx = fx - x0;
      idx[0] = y0 * cols + x0; idx[1] = idx[0] + 1; idx[2] = idx[0] + cols; idx[3] = idx[2] + 1;
      for (let k = 0; k < 4; k++) hs[k] = hf[idx[k]];
      w[0] = (1 - tx) * (1 - ty); w[1] = tx * (1 - ty); w[2] = (1 - tx) * ty; w[3] = tx * ty;
      const h = hs[0] * w[0] + hs[1] * w[1] + hs[2] * w[2] + hs[3] * w[3];
      let sL = 0, sW = 0;
      for (let k = 0; k < 4; k++) {
        const isLand = hs[k] >= sl;
        wl[k] = isLand ? w[k] : 0; ww[k] = isLand ? 0 : w[k];
        sL += wl[k]; sW += ww[k];
      }
      const o = (py * RW + px) * 4;
      let cov;
      if (sW < 1e-6) cov = 1;
      else if (sL < 1e-6) cov = 0;
      else {
        // Shoreline coverage from the height gradient, measured in pixels
        const gx = ((hs[1] - hs[0]) * (1 - ty) + (hs[3] - hs[2]) * ty) * kx;
        const gy = ((hs[2] - hs[0]) * (1 - tx) + (hs[3] - hs[1]) * tx) * ky;
        cov = Math.min(1, Math.max(0, 0.5 + (h - sl) / Math.max(Math.hypot(gx, gy), 1e-6)));
      }
      if (cov > 0) mixCells(cellRGBA, idx, sL > 1e-6 ? wl : ww, sL > 1e-6 ? sL : sW, landC);
      if (cov < 1) mixCells(cellRGBA, idx, sW > 1e-6 ? ww : wl, sW > 1e-6 ? sW : sL, waterC);
      out[o] = landC[0] * cov + waterC[0] * (1 - cov);
      out[o + 1] = landC[1] * cov + waterC[1] * (1 - cov);
      out[o + 2] = landC[2] * cov + waterC[2] * (1 - cov);
      out[o + 3] = 255;
    }
  }
  ctx.putImageData(cache.img, 0, 0);
}

// One batched path along an iso-height line (marching squares).
function contourPath(heightmap, cols, rows, level, sx, sy) {
  const path = new Path2D();
  const t = (a, b) => (b - a === 0 ? 0.5 : (level - a) / (b - a));
  const seg = (a, b) => { path.moveTo(a[0], a[1]); path.lineTo(b[0], b[1]); };
  for (let y = 0; y < rows - 1; y++) {
    for (let x = 0; x < cols - 1; x++) {
      const h00 = heightmap[y][x], h10 = heightmap[y][x + 1];
      const h01 = heightmap[y + 1][x], h11 = heightmap[y + 1][x + 1];
      const idx = (h00 >= level ? 1 : 0) | (h10 >= level ? 2 : 0) | (h11 >= level ? 4 : 0) | (h01 >= level ? 8 : 0);
      if (idx === 0 || idx === 15) continue;
      const px = x * sx, py = y * sy;
      const T = [px + sx * t(h00, h10), py], R = [px + sx, py + sy * t(h10, h11)];
      const B = [px + sx * t(h01, h11), py + sy], L = [px, py + sy * t(h00, h01)];
      switch (idx) {
        case 1: case 14: seg(L, T); break;
        case 2: case 13: seg(T, R); break;
        case 4: case 11: seg(R, B); break;
        case 8: case 7: seg(B, L); break;
        case 3: case 12: seg(L, R); break;
        case 6: case 9: seg(T, B); break;
        case 5: seg(L, T); seg(R, B); break;
        case 10: seg(T, R); seg(B, L); break;
      }
    }
  }
  return path;
}

// A soft, thin shoreline — just enough to define the coast, like an atlas map.
// style (from the map theme): { color, width, ripples } or null for no ink.
// Ripples are fainter lines offshore, as on hand-drawn maps.
export function drawCoastline(ctx, terrain, sl, view, style = { color: 'rgba(28,52,74,0.35)', width: 0.6, ripples: 0 }) {
  if (!style) return;
  const { heightmap, cols, rows } = terrain;
  const { RW, RH, scale } = view;
  const sx = RW / (cols - 1), sy = RH / (rows - 1);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = style.color;
  ctx.lineWidth = style.width * scale;
  ctx.stroke(contourPath(heightmap, cols, rows, sl, sx, sy));
  for (let i = 1; i <= (style.ripples || 0); i++) {
    ctx.globalAlpha = 0.45 / i;
    ctx.lineWidth = style.width * 0.55 * scale;
    ctx.stroke(contourPath(heightmap, cols, rows, sl - 0.012 * i, sx, sy));
  }
  ctx.restore();
}

// Very light edge darkening for depth.
// Feathers the map's border into the surrounding sea so no rectangle shows.
const FADE = 'linear-gradient(to right, transparent, #000 6%, #000 94%, transparent), linear-gradient(to bottom, transparent, #000 6%, #000 94%, transparent)';
export const EDGE_FADE = { maskImage: FADE, WebkitMaskImage: FADE, maskComposite: 'intersect', WebkitMaskComposite: 'source-in' };

// Average colour along the map's border (the open sea), as a CSS colour.
export function borderColor(ctx, RW, RH) {
  const samples = [[0.02, 0.02], [0.5, 0.01], [0.98, 0.02], [0.01, 0.5], [0.99, 0.5], [0.02, 0.98], [0.5, 0.99], [0.98, 0.98]]
    .map(([fx, fy]) => ctx.getImageData(Math.floor(fx * (RW - 1)), Math.floor(fy * (RH - 1)), 1, 1).data);
  const avg = [0, 1, 2].map((i) => Math.round(samples.reduce((s, d) => s + d[i], 0) / samples.length));
  return `rgb(${avg.join(',')})`;
}

export function drawVignette(ctx, RW, RH) {
  const g = ctx.createRadialGradient(RW / 2, RH / 2, Math.min(RW, RH) * 0.5, RW / 2, RH / 2, Math.hypot(RW, RH) / 2);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,10,20,0.12)');
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, RW, RH);
  ctx.restore();
}