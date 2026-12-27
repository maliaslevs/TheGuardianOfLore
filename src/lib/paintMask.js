// Terrain paint only shows on land: a soft land/sea mask built from the
// displayed heightmap, cached per terrain + sea level.
const cache = new WeakMap();

export function landMask(display, seaLevel, W, H) {
  if (!display?.heightmap) return null;
  const hit = cache.get(display);
  if (hit && hit.seaLevel === seaLevel && hit.W === W && hit.H === H) return hit.canvas;
  const { heightmap, cols, rows } = display;
  const small = document.createElement('canvas');
  small.width = cols; small.height = rows;
  const sctx = small.getContext('2d');
  const img = sctx.createImageData(cols, rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (heightmap[y][x] > seaLevel) img.data[(y * cols + x) * 4 + 3] = 255;
  }
  sctx.putImageData(img, 0, 0);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(small, 0, 0, W, H);
  cache.set(display, { seaLevel, W, H, canvas });
  return canvas;
}

// Remove any paint that sits on water from the paint layer itself.
export function clipToLand(paintCanvas, mask) {
  if (!paintCanvas || !mask) return;
  const ctx = paintCanvas.getContext('2d');
  ctx.save();
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mask, 0, 0, paintCanvas.width, paintCanvas.height);
  ctx.restore();
}

// Draw the land-clipped paint layer (map units sx..sw) into a target area.
let tmp = null;
export function drawPaintOnLand(ctx, paintCanvas, mask, src, dst) {
  if (!paintCanvas || !mask) return;
  tmp ||= document.createElement('canvas');
  if (tmp.width !== paintCanvas.width || tmp.height !== paintCanvas.height) {
    tmp.width = paintCanvas.width; tmp.height = paintCanvas.height;
  }
  const t = tmp.getContext('2d');
  t.clearRect(0, 0, tmp.width, tmp.height);
  t.drawImage(paintCanvas, 0, 0);
  t.globalCompositeOperation = 'destination-in';
  t.drawImage(mask, 0, 0, tmp.width, tmp.height);
  t.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(tmp, src.x, src.y, src.w, src.h, dst.x, dst.y, dst.w, dst.h);
  ctx.restore();
}
// Older saves stored the paint layer as a JPEG, which can't be transparent:
// unpainted areas come back solid black. Clear that black out again.
export const isLegacyJpegPaint = (src) => typeof src === 'string' && src.startsWith('data:image/jpeg');
export function clearLegacyJpegBlack(canvas) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 40) d[i + 3] = 0;
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// An image drawn onto its own canvas at a given size, with legacy JPEG black removed.
export function paintImageCanvas(img, src, W, H) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  c.getContext('2d').drawImage(img, 0, 0, W, H);
  return isLegacyJpegPaint(src) ? clearLegacyJpegBlack(c) : c;
}
