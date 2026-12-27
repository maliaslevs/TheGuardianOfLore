// Soft, blendable brush for the globe's ocean texture (an equirectangular canvas).

const hexToRgb = (hex) => {
  const n = parseInt((hex || '#000000').slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// One brush dab. Stretched sideways by latitude so it lands round on the globe,
// and repeated across the left/right seam so strokes wrap cleanly.
export function stampOcean(ctx, w, h, cx, cy, { size, color, strength, softness }) {
  const lat = (cy / h - 0.5) * Math.PI;
  const sx = Math.min(12, 1 / Math.max(Math.cos(lat), 0.01));
  const [r, g, b] = hexToRgb(color);
  const solid = `rgba(${r},${g},${b},${strength})`;
  const inner = Math.max(0, Math.min(0.99, 1 - softness));
  for (const ox of [-w, 0, w]) {
    const x = cx + ox;
    if (x + size * sx < 0 || x - size * sx > w) continue;
    ctx.save();
    ctx.translate(x, cy);
    ctx.scale(sx, 1);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, size);
    grad.addColorStop(0, solid);
    grad.addColorStop(inner, solid);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Blend dab: softens the colours already under the brush into each other
// (a masked blur), for seamless transitions between ocean colours. Like the
// paint dab it is stretched by latitude and wraps across the seam.
const scratch = { src: null, out: null };
const scratchCanvas = (key, w, h) => {
  const c = scratch[key] || (scratch[key] = document.createElement('canvas'));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return c;
};

export function blendOcean(ctx, w, h, cx, cy, { size, strength, softness }) {
  const lat = (cy / h - 0.5) * Math.PI;
  const sx = Math.min(12, 1 / Math.max(Math.cos(lat), 0.01));
  const blur = Math.max(1, size * 0.35);
  const pad = Math.ceil(blur * 2);
  const rw = Math.min(Math.ceil(size * sx), w / 2);
  const rh = Math.ceil(size);
  const W = 2 * (rw + pad);
  const H = 2 * (rh + pad);
  const x0 = Math.round(cx - rw - pad);
  const y0 = Math.round(cy - rh - pad);

  // What's under the brush, including whatever wraps across the seam.
  const src = scratchCanvas('src', W, H).getContext('2d');
  src.clearRect(0, 0, W, H);
  for (const ox of [-w, 0, w]) src.drawImage(ctx.canvas, ox - x0, -y0);

  // Blur it, then keep only a soft round patch of the blurred result.
  const outCanvas = scratchCanvas('out', W, H);
  const out = outCanvas.getContext('2d');
  out.clearRect(0, 0, W, H);
  out.filter = `blur(${blur}px)`;
  out.drawImage(src.canvas, 0, 0);
  out.filter = 'none';
  out.globalCompositeOperation = 'destination-in';
  out.save();
  out.translate(W / 2, H / 2);
  out.scale(rw / size, 1);
  const inner = Math.max(0, Math.min(0.99, 1 - softness));
  const grad = out.createRadialGradient(0, 0, 0, 0, 0, size);
  grad.addColorStop(0, `rgba(0,0,0,${strength})`);
  grad.addColorStop(inner, `rgba(0,0,0,${strength})`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  out.fillStyle = grad;
  out.fillRect(-size, -size, size * 2, size * 2);
  out.restore();
  out.globalCompositeOperation = 'source-over';

  for (const ox of [-w, 0, w]) {
    if (x0 + ox + W < 0 || x0 + ox > w) continue;
    ctx.drawImage(outCanvas, x0 + ox, y0);
  }
}

// Fills the gap between two pointer samples with evenly spaced dabs, so fast
// strokes stay continuous instead of leaving dotted gaps.
// opts.mode: 'paint' (default) lays down colour, 'blend' mixes what's there.
export function strokeOcean(ctx, w, h, from, to, opts) {
  const dab = opts.mode === 'blend' ? blendOcean : stampOcean;
  if (!from) { dab(ctx, w, h, to.x, to.y, opts); return; }
  let dx = to.x - from.x;
  if (dx > w / 2) dx -= w; else if (dx < -w / 2) dx += w;
  const dy = to.y - from.y;
  const step = Math.max(1, opts.size * (opts.mode === 'blend' ? 0.35 : 0.2));
  const n = Math.ceil(Math.hypot(dx, dy) / step);
  for (let i = 1; i <= n; i++) {
    const x = (((from.x + (dx * i) / n) % w) + w) % w;
    dab(ctx, w, h, x, from.y + (dy * i) / n, opts);
  }
}

export function pickOceanColor(ctx, x, y) {
  const [r, g, b] = ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}