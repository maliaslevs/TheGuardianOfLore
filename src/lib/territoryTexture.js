// Kingdom / territory border outlines: parsing and drawing onto globe textures.

export function parsePoints(s) {
  try {
    const p = JSON.parse(s || '[]');
    return Array.isArray(p) ? p : [];
  } catch (e) {
    return [];
  }
}

export function centroid(pts) {
  const n = pts.length || 1;
  return pts.reduce((a, [x, y]) => [a[0] + x / n, a[1] + y / n], [0, 0]);
}

export const TERRITORY_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#f97316', '#14b8a6', '#ec4899'];

// Draws outlines (map units over W×H) onto a landmass texture canvas.
// `remap(u, v)` converts 0–1 map coords when the texture has extra ocean padding.
export function drawTerritoriesOnTexture(canvas, territories, W, H, remap) {
  if (!territories?.length) return;
  const ctx = canvas.getContext('2d');
  const cw = canvas.width, ch = canvas.height;
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop'; // only colour existing land pixels
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(1.5, cw / 450);
  territories.forEach((t) => {
    const pts = parsePoints(t.points);
    if (pts.length < 3) return;
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      let u = x / W, v = y / H;
      if (remap) [u, v] = remap(u, v);
      if (i) ctx.lineTo(u * cw, v * ch); else ctx.moveTo(u * cw, v * ch);
    });
    ctx.closePath();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = t.color || '#f97316';
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = t.color || '#f97316';
    ctx.stroke();
  });
  ctx.restore();
}

// The trade routes drawn on a map, on its patch of the globe (over the sea too: they may sail).
export function drawRoutesOnTexture(canvas, routes, W, H, remap) {
  if (!routes?.length) return;
  const ctx = canvas.getContext('2d'), cw = canvas.width, ch = canvas.height, wide = Math.max(2.5, cw / 260);
  ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
  for (const r of routes) {
    const pts = parsePoints(r.points); if (pts.length < 2) continue;
    ctx.beginPath();
    pts.forEach(([x, y], i) => { let u = x / W, v = y / H; if (remap) [u, v] = remap(u, v); ctx[i ? 'lineTo' : 'moveTo'](u * cw, v * ch); });
    for (const [colour, w] of [['rgba(20,14,6,0.55)', 1.7], [r.color || '#f59e0b', 1]]) { ctx.strokeStyle = colour; ctx.lineWidth = wide * w * (1 + (r.nth || 0) * 1.4); ctx.stroke(); }
  }
  ctx.restore();
}
