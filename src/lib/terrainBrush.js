import { smoothBrush } from '@/lib/smoothBrush';
import { valueNoise } from '@/lib/noise';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// How strongly a brush works at a share u (0 middle, 1 rim) of its radius: a bell that
// flattens out at both ends, so strokes leave neither a peak in the middle nor a rim.
// hardness 0 broad … 1 pointed
export const bell = (u, hardness) => (u >= 1 ? 0 : (1 - u * u) ** (1.5 + hardness * 3.5));

// Rain: drops start somewhere under the brush, run downhill, carry soil along and drop it where the ground levels out.
function weather(hm, cols, rows, { gx, gy, radius, strength, hardness, seaLevel, top }) {
  const drops = clamp(Math.round(radius * radius * 0.12), 3, 320);
  for (let n = 0; n < drops; n++) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * radius; let x = Math.round(gx + Math.cos(a) * d), y = Math.round(gy + Math.sin(a) * d), soil = 0;
    for (let step = 0; step < 48; step++) {
      const far = Math.hypot(x - gx, y - gy) / radius; if (far >= 1 || x < 1 || y < 1 || x > cols - 2 || y > rows - 2) break;
      const h = hm[y][x]; if (h <= seaLevel) break;
      let bx = 0, by = 0, fall = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const k = (h - hm[y + j][x + i]) / (i && j ? 1.414 : 1); if (k > fall) { fall = k; bx = i; by = j; } }
      if (fall < 1e-4) { hm[y][x] = Math.min(top, h + Math.min(soil, 0.004)); break; }
      const cut = Math.min(fall * 0.4, strength * 1.6 * bell(far, hardness)), drop = soil * clamp(0.3 - fall * 12, 0.02, 0.3);
      hm[y][x] = h - cut + drop; soil += cut - drop; x += bx; y += by;
    }
  }
}

// One brush stamp on the heightmap at grid point (gx, gy). `share`: how much of a
// whole stamp this is (strokes are laid down as many light ones). `top`: the greatest height
// there is; `from`: where this grid lies on a larger one, so crags carry on from one to the next (see landscape/fineBrush).
export function stampTerrain(heightmap, cols, rows, { tool, gx, gy, radius, strength, hardness, seaLevel, levelTarget, share = 1, top = 1, from: [ax, ay] = [0, 0] }) {
  if (tool === 'smooth') { smoothBrush(heightmap, cols, rows, { gx, gy, radius, strength, hardness, share, seaLevel }); return; }
  if (tool === 'weather') { weather(heightmap, cols, rows, { gx, gy, radius, strength: strength * share, hardness, seaLevel, top }); return; }
  const delta = (tool === 'raise' ? strength : -strength) * share, rate = clamp(strength * 10, 0.05, 0.6) * share;
  const minGx = Math.max(0, Math.floor(gx - radius)), maxGx = Math.min(cols - 1, Math.ceil(gx + radius));
  const minGy = Math.max(0, Math.floor(gy - radius)), maxGy = Math.min(rows - 1, Math.ceil(gy + radius));
  for (let y = minGy; y <= maxGy; y++) {
    const row = heightmap[y];
    for (let x = minGx; x <= maxGx; x++) {
      const falloff = bell(Math.hypot(x - gx, y - gy) / radius, hardness); if (!falloff) continue;
      // Add/Remove Land push past sea level, Level pulls toward the stroke's
      // starting height, Raise/Lower nudge the existing height.
      if (tool === 'add') row[x] = Math.max(row[x], seaLevel + 0.04 * falloff + 0.02);
      else if (tool === 'remove') row[x] = Math.min(row[x], seaLevel - 0.04 * falloff - 0.02);
      else if (tool === 'level') row[x] += (levelTarget - row[x]) * rate * falloff;
      else if (tool === 'rugged') { // crags and hollows, always the same ones in the same place
        if (row[x] <= seaLevel) continue; const X = x + ax, Y = y + ay, n = valueNoise(X * 0.09, Y * 0.09, 29) * 0.5 + valueNoise(X * 0.21, Y * 0.21, 53) * 0.33 + valueNoise(X * 0.45, Y * 0.45, 71) * 0.17 - 0.5;
        row[x] = clamp(row[x] + n * 1.3 * strength * share * falloff, seaLevel + 0.004, top);
      } else row[x] = clamp(row[x] + delta * falloff, top === 1 ? 0 : -top, top);
    }
  }
}
