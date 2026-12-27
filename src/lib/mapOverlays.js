import { parsePoints } from '@/lib/territoryTexture';
// Canvas overlays for the studio map: contours, coastline, trade routes and
// kingdom borders. `view` = { RW, RH, scale } — render size and supersampling.

export function drawContours(ctx, terrain, sl, view) {
  const { heightmap, cols, rows } = terrain;
  const { RW, RH, scale } = view;
  const sx = RW / (cols - 1);
  const sy = RH / (rows - 1);

  // Contour levels: every 0.1 in elevation, skipping the sea level itself
  const levels = [];
  for (let lv = 0.1; lv <= 0.95; lv += 0.1) {
    if (Math.abs(lv - sl) > 0.02) levels.push(lv);
  }

  ctx.save();
  ctx.lineJoin = 'round';

  for (const level of levels) {
    const isMajor = Math.abs(level % 0.2) < 0.01;
    ctx.strokeStyle = level < sl
      ? (isMajor ? 'rgba(60,100,140,0.45)' : 'rgba(60,100,140,0.22)')
      : (isMajor ? 'rgba(80,50,20,0.5)' : 'rgba(80,50,20,0.25)');
    ctx.lineWidth = (isMajor ? 1.3 : 0.9) * scale;

    // Marching squares pass
    for (let y = 0; y < rows - 1; y++) {
      for (let x = 0; x < cols - 1; x++) {
        const h00 = heightmap[y][x];
        const h10 = heightmap[y][x + 1];
        const h01 = heightmap[y + 1][x];
        const h11 = heightmap[y + 1][x + 1];
        const idx = (h00 >= level ? 1 : 0) | (h10 >= level ? 2 : 0) | (h11 >= level ? 4 : 0) | (h01 >= level ? 8 : 0);
        if (idx === 0 || idx === 15) continue;

        const px = x * sx, py = y * sy;
        const lerp = (a, b) => {
          const d = b - a;
          return d === 0 ? 0.5 : (level - a) / d;
        };
        const eT = { x: px + sx * lerp(h00, h10), y: py };
        const eR = { x: px + sx, y: py + sy * lerp(h10, h11) };
        const eB = { x: px + sx * lerp(h01, h11), y: py + sy };
        const eL = { x: px, y: py + sy * lerp(h00, h01) };

        const draw = (a, b) => {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        };

        switch (idx) {
          case 1: case 14: draw(eL, eT); break;
          case 2: case 13: draw(eT, eR); break;
          case 4: case 11: draw(eR, eB); break;
          case 8: case 7: draw(eB, eL); break;
          case 3: case 12: draw(eL, eR); break;
          case 6: case 9: draw(eT, eB); break;
          case 5: draw(eL, eT); draw(eR, eB); break; // saddle
          case 10: draw(eT, eR); draw(eB, eL); break; // saddle
        }
      }
    }
  }
  ctx.restore();
}

export function drawCoastlineGlow(ctx, terrain, sl, view) {
  const { heightmap, cols, rows } = terrain;
  const { RW, RH, scale } = view;
  ctx.save();
  ctx.strokeStyle = 'rgba(100, 150, 190, 0.3)';
  ctx.lineWidth = 1.5 * scale;
  const sx = RW / (cols - 1);
  const sy = RH / (rows - 1);
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      const isLand = heightmap[y][x] >= sl;
      if (isLand !== (heightmap[y][x + 1] >= sl)) {
        const px = (x + 1) * sx;
        const py = y * sy;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + sy);
        ctx.stroke();
      }
      if (isLand !== (heightmap[y + 1]?.[x] >= sl)) {
        const px = x * sx;
        const py = (y + 1) * sy;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + sx, py);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// The colour of the kingdom that holds each spot of the land: RGBA cells, see-through where no one does.
export function territoryCells(territories, cols, rows, W, H) {
  const c = document.createElement('canvas'); c.width = cols; c.height = rows;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  for (const t of territories || []) {
    const pts = parsePoints(t.points); if (pts.length < 3) continue;
    ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo']((x / W) * cols, (y / H) * rows)); ctx.closePath();
    ctx.fillStyle = t.color || '#f97316'; ctx.fill();
  }
  return ctx.getImageData(0, 0, cols, rows).data;
}
