// Map themes: how terrain, water, painted biomes, rivers, coastlines and
// borders are drawn. The same theme is used by the flat map, its zoomed-in
// close-ups and the globe.
import { terrainColor, clamp } from '@/lib/noise';

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const normOf = (h, sl) => clamp((h - sl) / Math.max(0.05, 1 - sl), 0, 1);

// --- Satellite: natural colours as seen from orbit ---
function satelliteColor(h, m, t, sl) {
  if (h < sl) {
    const depth = clamp((sl - h) / Math.max(0.05, sl), 0, 1);
    return mix([38, 92, 118], [6, 20, 46], smooth(0, 0.5, depth));
  }
  const n = normOf(h, sl);
  let c = mix([172, 150, 104], [44, 74, 34], clamp(m * 1.25 - 0.1, 0, 1)); // dry tan → deep forest
  c = mix(c, [64, 88, 44], clamp(1 - Math.abs(m - 0.5) * 2, 0, 1) * 0.3);
  c = mix(c, [112, 100, 86], smooth(0.32, 0.6, n)); // bare rock up high
  const cold = clamp((0.28 - (t - n * 0.35)) / 0.28, 0, 1);
  c = mix(c, [236, 240, 244], Math.max(smooth(0.68, 0.82, n), cold * 0.8));
  return c;
}

// --- Political: flat pale land so borders and labels stand out ---
function politicalColor(h, m, t, sl) {
  if (h < sl) {
    const depth = clamp((sl - h) / Math.max(0.05, sl), 0, 1);
    return mix([212, 230, 242], [184, 210, 230], smooth(0, 0.6, depth));
  }
  return mix([246, 241, 224], [226, 214, 190], smooth(0.35, 0.8, normOf(h, sl)));
}

// --- Ancient: inked parchment, like a hand-drawn fantasy map ---
const PARCHMENT = [233, 217, 178];
function ancientColor(h, m, t, sl) {
  if (h < sl) {
    const depth = clamp((sl - h) / Math.max(0.05, sl), 0, 1);
    return mix([222, 205, 163], [214, 196, 152], smooth(0, 0.7, depth));
  }
  return mix(PARCHMENT, [218, 198, 156], smooth(0.3, 0.85, normOf(h, sl)));
}

export const MAP_THEMES = {
  atlas: {
    id: 'atlas', label: 'Atlas', description: 'Shaded relief, like a modern atlas.',
    color: terrainColor, shade: 1, depthDarken: true,
    coast: { color: 'rgba(28,52,74,0.35)', width: 0.6, ripples: 0 },
    river: null, paint: 'normal', territories: 'atlas', ocean: '#1a5a8a',
  },
  satellite: {
    id: 'satellite', label: 'Satellite', description: 'Natural colours, as seen from orbit.',
    color: satelliteColor, shade: 1.3, depthDarken: false,
    coast: null,
    river: { color: '#1d4e74', outline: 'rgba(4,18,32,0.5)' }, paint: 'normal', territories: 'atlas', ocean: '#0b2a4a',
  },
  political: {
    id: 'political', label: 'Political', description: 'Flat land, bold borders and labels.',
    color: politicalColor, shade: 0.45, depthDarken: false,
    coast: { color: 'rgba(70,84,98,0.8)', width: 1.1, ripples: 0 },
    river: { color: '#7fb2dc', outline: 'rgba(50,90,130,0.35)' }, paint: 'pastel', territories: 'political', ocean: '#cfe3f1',
    glyphs: 'peaks',
  },
  ancient: {
    id: 'ancient', label: 'Ancient map', description: 'Inked parchment with drawn mountains and forests.',
    color: ancientColor, shade: 0.55, depthDarken: false,
    coast: { color: 'rgba(58,38,18,0.92)', width: 1.4, ripples: 2 },
    river: { color: '#6f5330', outline: null }, paint: 'sepia', territories: 'ancient', ocean: '#d9c69c',
    paper: true, glyphs: 'ink',
  },
};
export const THEME_IDS = Object.keys(MAP_THEMES);
export const themeFor = (id) => MAP_THEMES[id] || MAP_THEMES.atlas;
export const resolveTheme = (map, world) => themeFor(map?.map_theme || world?.map_theme || 'atlas');

/** Applies the theme's relief strength to a hillshade value (1 = flat). */
export const themedShade = (theme, s) => 1 + (s - 1) * theme.shade;

// ---------- painted biomes ----------

const paintCache = new WeakMap();
// Tints a finished paint layer for themes that don't show raw biome colours.
// How the theme changes one painted pixel ([r, g, b, a] back).
export function themePaintPixel(theme, r, g, b, a) {
  if (theme.paint === 'pastel') return [lerp(r, 255, 0.45), lerp(g, 255, 0.45), lerp(b, 255, 0.45), a];
  if (theme.paint === 'sepia') {
    const l = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
    return [lerp(r, lerp(170, 236, l), 0.8), lerp(g, lerp(140, 220, l), 0.8), lerp(b, lerp(96, 182, l), 0.8), Math.round(a * 0.28)];
  }
  return [r, g, b, a];
}

export function themePaint(canvas, theme, version) {
  if (!canvas || theme.paint === 'normal') return canvas;
  const key = `${theme.id}|${version}`;
  const hit = paintCache.get(canvas);
  if (hit && hit.key === key) return hit.out;
  const out = document.createElement('canvas');
  out.width = canvas.width; out.height = canvas.height;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0);
  const img = ctx.getImageData(0, 0, out.width, out.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    if (theme.paint === 'pastel') {
      d[i] = lerp(d[i], 255, 0.45); d[i + 1] = lerp(d[i + 1], 255, 0.45); d[i + 2] = lerp(d[i + 2], 255, 0.45);
    } else if (theme.paint === 'sepia') {
      const l = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
      const sep = [lerp(170, 236, l), lerp(140, 220, l), lerp(96, 182, l)];
      d[i] = lerp(sep[0], d[i], 0.2); d[i + 1] = lerp(sep[1], d[i + 1], 0.2); d[i + 2] = lerp(sep[2], d[i + 2], 0.2);
      d[i + 3] = Math.round(d[i + 3] * 0.28); // a faint wash; the drawn glyphs carry the look
    }
  }
  ctx.putImageData(img, 0, 0);
  paintCache.set(canvas, { key, out });
  return out;
}

// ---------- ancient map ink ----------

const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const INK = 'rgba(52,34,16,0.9)';
const FOREST_BIOMES = new Set(['forest', 'denseForest', 'taiga', 'wetland', 'jungle', 'bamboo', 'autumn', 'swamp', 'mangrove', 'fungal', 'blossom']);

// One inked peak: a jagged outline, sometimes a shoulder peak, a spine from
// the summit and hatching on the shadowed (east) flank.
let glyphFill = 'rgba(236,222,186,0.97)';
function drawMountain(ctx, x, y, s, seed) {
  const w = s * (0.95 + hash(seed, 1) * 0.5), hgt = s * (0.7 + hash(seed, 2) * 0.45);
  const px = x + (hash(seed, 3) - 0.5) * w * 0.22, py = y - hgt;
  const L = [x - w / 2, y], R = [x + w / 2, y];
  const jag = (a, b, t, out) => [a[0] + (b[0] - a[0]) * t + out, a[1] + (b[1] - a[1]) * t - Math.abs(out) * 0.4];
  const left1 = jag(L, [px, py], 0.45, -w * (hash(seed, 4) - 0.3) * 0.1);
  const left2 = jag(L, [px, py], 0.78, w * (hash(seed, 5) - 0.5) * 0.06);
  const shoulder = hash(seed, 6) < 0.55;
  const right = shoulder
    ? [[px + w * 0.14, py + hgt * 0.3], [px + w * 0.22, py + hgt * 0.2], [px + w * 0.3, py + hgt * 0.38]]
    : [jag([px, py], R, 0.35, w * (hash(seed, 7) - 0.4) * 0.07)];
  const outline = [L, left1, left2, [px, py], ...right, R];
  ctx.beginPath();
  ctx.moveTo(L[0], L[1]);
  for (let i = 1; i < outline.length; i++) ctx.lineTo(outline[i][0], outline[i][1]);
  ctx.fillStyle = glyphFill;
  ctx.fill();
  ctx.stroke();
  // spine
  const sx = px + w * 0.06;
  ctx.save();
  ctx.lineWidth *= 0.75;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.quadraticCurveTo(px + w * 0.02, py + hgt * 0.5, sx, y - hgt * 0.04);
  ctx.stroke();
  // hatching between the spine and the east outline
  ctx.lineWidth *= 0.7;
  const rightX = (yy) => {
    for (let i = 3; i < outline.length - 1; i++) {
      const a = outline[i], b = outline[i + 1];
      if (yy >= a[1] && yy <= b[1]) return a[0] + (b[0] - a[0]) * ((yy - a[1]) / (b[1] - a[1] || 1));
    }
    return R[0];
  };
  const n = clamp(Math.round(hgt / 2.4), 3, 12);
  for (let i = 1; i < n; i++) {
    const f = i / n;
    const yy = py + hgt * f * 0.96;
    const x0 = px + (sx - px) * f;
    const x1 = rightX(yy);
    const len = (x1 - x0) * (0.55 + hash(seed, 40 + i) * 0.35);
    if (len < 0.6) continue;
    ctx.beginPath();
    ctx.moveTo(x0 + len * 0.08, yy);
    ctx.lineTo(x0 + len, yy + hgt * 0.07);
    ctx.stroke();
  }
  ctx.restore();
}

// A low rounded hill for foothills.
function drawHill(ctx, x, y, s, seed) {
  const w = s * (1 + hash(seed, 1) * 0.4), hgt = s * 0.38;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x - w * 0.1, y - hgt * 1.4, x + w / 2, y);
  ctx.fillStyle = 'rgba(236,222,186,0.9)';
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.lineWidth *= 0.6;
  for (let i = 0; i < 2; i++) {
    const t = 0.25 + i * 0.18;
    ctx.beginPath();
    ctx.moveTo(x + w * t, y - hgt * (0.55 - i * 0.18));
    ctx.lineTo(x + w * (t + 0.12), y - hgt * 0.1);
    ctx.stroke();
  }
  ctx.restore();
}

// Where the ancient map draws peaks and hills: picked from the sculpted
// heightmap so the glyphs follow its ridgelines. Peaks go on ridge points
// (higher than their surroundings), biggest and tallest first, sized by
// elevation; lower ridges become foothills. Done once per terrain for the
// whole map so close-ups and the full view agree.
const reliefCache = new WeakMap();
export function reliefGlyphs(terrain, seaLevel, W, H) {
  const { heightmap, cols, rows } = terrain;
  const hit = reliefCache.get(heightmap);
  if (hit && hit.seaLevel === seaLevel && hit.W === W) return hit.list;
  const sample = (x, y) => {
    const fx = clamp((x / W) * (cols - 1), 0, cols - 1), fy = clamp((y / H) * (rows - 1), 0, rows - 1);
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(cols - 1, x0 + 1), y1 = Math.min(rows - 1, y0 + 1);
    const tx = fx - x0, ty = fy - y0;
    return lerp(lerp(heightmap[y0][x0], heightmap[y0][x1], tx), lerp(heightmap[y1][x0], heightmap[y1][x1], tx), ty);
  };
  const step = W / 110;
  const ring = step * 2.2;
  const cands = [];
  for (let gy = 0; gy * step <= H; gy++) {
    for (let gx = 0; gx * step <= W; gx++) {
      const x = gx * step + (hash(gx, gy, 3) - 0.5) * step * 0.8;
      const y = gy * step + (hash(gx, gy, 4) - 0.5) * step * 0.8;
      if (x < 0 || y < 0 || x > W || y > H) continue;
      const h = sample(x, y);
      if (h <= seaLevel) continue;
      const n = normOf(h, seaLevel);
      if (n < 0.16) continue;
      let mean = 0;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        mean += sample(x + Math.cos(a) * ring, y + Math.sin(a) * ring);
      }
      mean /= 8;
      const ridge = (h - mean) / Math.max(0.05, 1 - seaLevel); // > 0 on ridges and summits
      if (ridge < 0.002 && n < 0.8) continue;
      const mountain = n > 0.3;
      cands.push({ x, y, n, ridge, kind: mountain ? 'm' : 'h', score: n + ridge * 4, seed: gx * 7919 + gy * 104729 });
    }
  }
  cands.sort((a, b) => b.score - a.score);
  const placed = [];
  const cell = step * 6, grid = new Map();
  const keyOf = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  for (const c of cands) {
    c.s = c.kind === 'm' ? step * Math.min(5.2, 1.4 + c.n * 3.2 + Math.max(0, c.ridge) * 14) : step * 1.5;
    const gap = c.kind === 'm' ? c.s * 0.58 : c.s * 1.6;
    const cx = Math.floor(c.x / cell), cy = Math.floor(c.y / cell);
    let ok = true;
    for (let yy = cy - 1; yy <= cy + 1 && ok; yy++) for (let xx = cx - 1; xx <= cx + 1 && ok; xx++) {
      for (const p of grid.get(`${xx},${yy}`) || []) {
        // peaks overlap like a range; they just mustn't sit on one another
        const need = Math.max(gap, p.kind === 'm' ? p.s * 0.58 : p.s * 1.2);
        if (Math.hypot((p.x - c.x) * 1.0, (p.y - c.y) * 1.5) < need) { ok = false; break; }
      }
    }
    if (!ok) continue;
    if (c.kind === 'h' && hash(c.seed, 5) < 0.35) continue;
    placed.push(c);
    const k = keyOf(c.x, c.y);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(c);
  }
  reliefCache.set(heightmap, { seaLevel, W, list: placed });
  return placed;
}

function drawTrees(ctx, x, y, s, seed) {
  const n = 3;
  for (let i = 0; i < n; i++) {
    const tx = x + (hash(seed, 10 + i) - 0.5) * s * 1.6, ty = y + (hash(seed, 20 + i) - 0.5) * s * 0.9;
    const r = s * (0.32 + hash(seed, 30 + i) * 0.15);
    ctx.beginPath();
    ctx.moveTo(tx, ty + r * 0.2);
    ctx.lineTo(tx, ty + r * 1.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(tx, ty - r * 0.2, r * 0.75, r, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(214,196,150,0.95)';
    ctx.fill();
    ctx.stroke();
  }
}

/**
 * Hand-drawn mountains and forests. Glyphs sit on a fixed grid in map units,
 * so they stay put at every zoom. src: visible map rect { x, y, w, h } in map
 * units; dst: target pixels { w, h }; biomeAt(x, y) -> biome id or null.
 */
// style 'ink': the ancient map's peaks, foothills and forests.
// style 'peaks': quiet grey mountain symbols for flat themes (political).
export function drawAncientGlyphs(ctx, terrain, seaLevel, W, H, src, dst, biomeAt, style = 'ink') {
  const ink = style !== 'peaks';
  const { heightmap, moisture, temperature, cols, rows } = terrain;
  const k = dst.w / src.w; // pixels per map unit
  const glyphs = [];
  const at = (x, y) => {
    const gx = clamp(Math.round((x / W) * (cols - 1)), 0, cols - 1), gy = clamp(Math.round((y / H) * (rows - 1)), 0, rows - 1);
    return { h: heightmap[gy][gx], m: moisture?.[gy]?.[gx] ?? 0.5, t: temperature?.[gy]?.[gx] ?? 0.5 };
  };
  // One pass per glyph kind, each on its own fixed grid (jittered so it doesn't look ruled).
  const pass = (step, salt, place) => {
    const x0 = Math.floor((src.x - step * 2) / step) * step, y0 = Math.floor((src.y - step * 2) / step) * step;
    for (let y = y0; y <= src.y + src.h + step * 2; y += step) {
      for (let x = x0; x <= src.x + src.w + step * 2; x += step) {
        const ix = Math.round(x / step), iy = Math.round(y / step);
        const jx = x + (hash(ix, iy, salt) - 0.5) * step * 0.7 + ((iy & 1) ? step / 2 : 0);
        const jy = y + (hash(ix, iy, salt + 1) - 0.5) * step * 0.5;
        if (jx < 0 || jy < 0 || jx > W || jy > H) continue;
        const p = at(jx, jy);
        if (p.h <= seaLevel) continue;
        place(jx, jy, p, normOf(p.h, seaLevel), ix * 7919 + iy * 104729 + salt);
      }
    }
  };
  // Mountains and foothills follow the sculpted ridges.
  const margin = W / 12;
  for (const g of reliefGlyphs(terrain, seaLevel, W, H)) {
    if (g.x < src.x - margin || g.x > src.x + src.w + margin || g.y < src.y - margin || g.y > src.y + src.h + margin * 2) continue;
    if (!ink && (g.kind !== 'm' || g.n < 0.38)) continue;
    glyphs.push({ kind: g.kind, x: g.x, y: g.y, s: ink ? g.s : g.s * 0.8, seed: g.seed });
  }
  // Forests: smaller tree clumps where forest is painted (or, unpainted, on damp lowland).
  const stepT = W / 70;
  if (ink) pass(stepT, 7, (x, y, p, n, seed) => {
    if (n > 0.3) return;
    const biome = biomeAt ? biomeAt(x, y) : null;
    const forest = biome ? FOREST_BIOMES.has(biome) : (p.m > 0.64 && n < 0.3 && p.t > 0.25 && hash(seed, 9) < 0.55);
    if (forest) glyphs.push({ kind: 't', x, y, s: stepT * 0.62, seed });
  });
  glyphs.sort((a, b) => a.y - b.y);
  ctx.save();
  ctx.setTransform(k, 0, 0, k, -src.x * k, -src.y * k);
  ctx.strokeStyle = ink ? INK : 'rgba(96,90,82,0.7)';
  glyphFill = ink ? 'rgba(236,222,186,0.97)' : 'rgba(240,235,222,0.92)';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(0.35, 0.9 / Math.sqrt(k));
  for (const g of glyphs) (g.kind === 'm' ? drawMountain : g.kind === 'h' ? drawHill : drawTrees)(ctx, g.x, g.y, g.s, g.seed);
  ctx.restore();
}

let grain = null;
/** Aged-paper grain and darkened edges over a rendered map area. */
export function drawPaper(ctx, w, h, { vignette = true } = {}) {
  if (!grain) {
    grain = document.createElement('canvas');
    grain.width = grain.height = 256;
    const g = grain.getContext('2d');
    const img = g.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = hash(i, 7) * 255;
      img.data[i] = 120 + v * 0.3; img.data[i + 1] = 90 + v * 0.25; img.data[i + 2] = 50 + v * 0.2;
      img.data[i + 3] = hash(i, 11) < 0.5 ? 18 : 6;
    }
    g.putImageData(img, 0, 0);
  }
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = ctx.createPattern(grain, 'repeat');
  ctx.fillRect(0, 0, w, h);
  if (vignette) {
    const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) / 2);
    v.addColorStop(0, 'rgba(90,60,20,0)');
    v.addColorStop(1, 'rgba(90,60,20,0.28)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}
