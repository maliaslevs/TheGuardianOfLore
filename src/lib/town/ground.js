import { getPattern, getTile } from '@/lib/town/textures';
import { valueNoise } from '@/lib/noise';
import { paintTerrainBase } from '@/lib/town/terrainGround';
import { groundStrokes } from '@/lib/town/streets';

// Ground = base texture + painted texture strokes; water lives on its own layer
// so it gets a wet-sand shore and foam line where it meets the land.
// All layers are rendered at `rs`× resolution but drawn in map units.
export function createGroundLayers(w, h, rs = 2) {
  const make = () => {
    const c = document.createElement('canvas');
    c.width = w * rs; c.height = h * rs;
    c.getContext('2d').setTransform(rs, 0, 0, rs, 0, 0);
    return c;
  };
  return { land: make(), water: make(), dab: make(), w, h, rs };
}

const clearLayer = (c) => { const ctx = c.getContext('2d'); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height); ctx.restore(); };

function blotches(ctx, w, h, seed) {
  // Broad light/dark patches so large areas don't read as one repeated tile.
  const nw = Math.ceil(w / 16), nh = Math.ceil(h / 16);
  const n = document.createElement('canvas'); n.width = nw; n.height = nh;
  const nctx = n.getContext('2d');
  const img = nctx.createImageData(nw, nh);
  const s = String(seed).length * 31;
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    const v = 0.65 * valueNoise(x * 0.12, y * 0.12, s) + 0.35 * valueNoise(x * 0.35, y * 0.35, s + 7);
    const i = (y * nw + x) * 4, dark = v < 0.5;
    img.data[i] = dark ? 20 : 255; img.data[i + 1] = dark ? 30 : 245; img.data[i + 2] = dark ? 10 : 200;
    img.data[i + 3] = Math.abs(v - 0.5) * 2 * 70;
  }
  nctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(n, 0, 0, w, h);
}

export function fillBase(layers, doc, terrain) {
  const ctx = layers.land.getContext('2d');
  clearLayer(layers.water);
  ctx.fillStyle = getPattern(ctx, doc.base);
  ctx.fillRect(0, 0, layers.w, layers.h);
  if (terrain) paintTerrainBase(layers, terrain);
  blotches(ctx, layers.w, layers.h, doc.seed || 'town');
}

const softMask = (c, x, y, r, hardness) => {
  const g = c.createRadialGradient(x, y, r * hardness * 0.95, x, y, r);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  return g;
};

// One soft round dab of texture at (x, y), aligned to the world so tiles never seam.
function dab(layers, tex, x, y, size, hardness) {
  const r = size / 2;
  if (tex === 'water') {
    const ctx = layers.water.getContext('2d');
    ctx.fillStyle = softMask(ctx, x, y, r, hardness);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    return;
  }
  // Land textures wash any water out of the area they cover…
  const wctx = layers.water.getContext('2d');
  wctx.globalCompositeOperation = 'destination-out';
  wctx.fillStyle = softMask(wctx, x, y, r, hardness);
  wctx.beginPath(); wctx.arc(x, y, r, 0, Math.PI * 2); wctx.fill();
  wctx.globalCompositeOperation = 'source-over';
  // …then blend in through a soft mask.
  const d = layers.dab.getContext('2d');
  const x0 = Math.floor(x - r) - 1, y0 = Math.floor(y - r) - 1, sz = Math.ceil(size) + 3;
  d.clearRect(x0, y0, sz, sz);
  d.fillStyle = getPattern(d, tex);
  d.fillRect(x0, y0, sz, sz);
  d.globalCompositeOperation = 'destination-in';
  d.fillStyle = softMask(d, x, y, r, hardness);
  d.fillRect(x0, y0, sz, sz);
  d.globalCompositeOperation = 'source-over';
  const rs = layers.rs;
  layers.land.getContext('2d').drawImage(layers.dab, x0 * rs, y0 * rs, sz * rs, sz * rs, x0, y0, sz, sz);
  d.clearRect(x0, y0, sz, sz);
}

// Dabs between two points, spaced so the stroke reads as continuous.
export function paintSegment(layers, stroke, ax, ay, bx, by) {
  const step = Math.max(1, stroke.s * 0.18);
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    dab(layers, stroke.t, ax + (bx - ax) * f, ay + (by - ay) * f, stroke.s, stroke.h);
  }
}

export function startStroke(layers, stroke) {
  dab(layers, stroke.t, stroke.p[0], stroke.p[1], stroke.s, stroke.h);
}

export function replayStroke(layers, stroke) {
  const p = stroke.p;
  startStroke(layers, stroke);
  for (let i = 2; i < p.length; i += 2) paintSegment(layers, stroke, p[i - 2], p[i - 1], p[i], p[i + 1]);
}

export function rebuildGround(layers, doc, terrain, riverStrokes = []) {
  fillBase(layers, doc, terrain);
  for (const s of riverStrokes) replayStroke(layers, s);
  for (const s of groundStrokes(doc)) replayStroke(layers, s);
}

// Final ground composite: land, then wet-sand + foam haloes, then the water.
export function composeGround(ctx, layers) {
  const { w, h, rs, water, dab: tmp } = layers;
  ctx.drawImage(layers.land, 0, 0, w, h);
  ctx.save();
  ctx.shadowColor = 'rgba(95,75,40,0.75)'; ctx.shadowBlur = 14 * rs;
  ctx.drawImage(water, 0, 0, w, h);
  ctx.shadowColor = 'rgba(235,245,250,0.9)'; ctx.shadowBlur = 3 * rs;
  ctx.drawImage(water, 0, 0, w, h);
  ctx.restore();
  const t = tmp.getContext('2d');
  t.clearRect(0, 0, w, h);
  t.drawImage(water, 0, 0, w, h);
  t.globalCompositeOperation = 'source-in';
  t.fillStyle = getPattern(t, 'water');
  t.fillRect(0, 0, w, h);
  t.globalCompositeOperation = 'source-over';
  ctx.drawImage(tmp, 0, 0, w, h);
  t.clearRect(0, 0, w, h);
}

// Aged-print finish: a soft vignette over the whole map.
export function drawFinish(ctx, w, h) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(25,15,5,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export { getTile };