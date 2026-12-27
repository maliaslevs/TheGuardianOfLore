import { drawBorder } from './art';
import { stopsAtPictures } from './settings';

// Pictures in written documents, and text that follows a PNG's outline.
//
// A picture's outline is read from its pixels: for every row, where the first
// and last visible (not see-through) pixels are. That becomes the CSS shape
// the text flows along, in the editor and on the finished pages alike.
//
// On the <img> itself only small attributes are kept:
//   width="40%"  data-wrap="left|right|center"  data-shape="box" (else its outline)
//   data-gap="8" (points between picture and text)  data-pic (key for its outline)

const TAU = Math.PI * 2;
const cache = new Map();

// The picture as a clean, drawable copy: { img, url, w, h }, or null if it can't be read.
export function loadPicture(src) {
  if (!src) return Promise.resolve(null);
  if (!cache.has(src)) {
    const p = (async () => {
      const open = (url, cors) => new Promise((resolve, reject) => {
        const img = new Image();
        if (cors) img.crossOrigin = 'anonymous';
        img.onload = () => resolve({ img, url, w: img.naturalWidth || 300, h: img.naturalHeight || 300 });
        img.onerror = () => reject(new Error('picture'));
        img.src = url;
      });
      try {
        const res = await fetch(src);
        if (!res.ok) throw new Error(String(res.status));
        return await open(URL.createObjectURL(await res.blob()), false);
      } catch { return open(src, true); }
    })().catch((err) => { cache.delete(src); console.warn('picture', err); return null; });
    cache.set(src, p);
  }
  return cache.get(src);
}

const VISIBLE = 40;   // alpha (0–255) from which a pixel counts, so faint glows don't push text away
const MAX_ROWS = 600;

// Pure: the first and last visible pixel of each row, as shares of the width (null for an empty row).
export function traceRows(data, w, h) {
  const rows = [];
  let clear = false;
  for (let y = 0; y < h; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] >= VISIBLE) { a = x; break; }
    if (a >= 0) for (let x = w - 1; x >= a; x--) if (data[(y * w + x) * 4 + 3] >= VISIBLE) { b = x; break; }
    if (a > 0 || b < w - 1) clear = true;
    rows.push(a < 0 ? null : [a / w, (b + 1) / w]);
  }
  return { rows, clear };
}

const outlines = new Map();
// { rows, clear } — clear: false when the picture has no see-through edge to follow. null if unreadable.
export function outlineOf(src) {
  if (!outlines.has(src)) {
    outlines.set(src, (async () => {
      const pic = await loadPicture(src);
      if (!pic) { outlines.delete(src); return null; }
      const k = Math.min(1, MAX_ROWS / pic.h, 1600 / pic.w);
      const w = Math.max(1, Math.round(pic.w * k)), h = Math.max(1, Math.round(pic.h * k));
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(pic.img, 0, 0, w, h);
      try { return traceRows(ctx.getImageData(0, 0, w, h).data, w, h); } catch { return null; }
    })());
  }
  return outlines.get(src);
}

const pct = (v) => `${+(v * 100).toFixed(2)}%`;
// Text on the right of a left-hand picture only meets its right edge, and the other way round.
export function outlinePolygon(rows, side) {
  const n = rows.length;
  const edge = side === 'left' ? '0%' : '100%';
  const pts = [`${edge} 0%`];
  let last = null;
  rows.forEach((r, i) => {
    const x = !r ? edge : pct(side === 'left' ? r[1] : r[0]);
    if (x === last) return;
    if (last !== null) pts.push(`${last} ${pct(i / n)}`);
    pts.push(`${x} ${pct(i / n)}`);
    last = x;
  });
  pts.push(`${last ?? edge} 100%`, `${edge} 100%`);
  return `polygon(${pts.join(', ')})`;
}

export const picKey = (src) => { let h = 5381; for (let i = 0; i < src.length; i++) h = ((h * 33) ^ src.charCodeAt(i)) >>> 0; return h.toString(36); };

// The style rules for every wrapped picture in some HTML. `scope` is the
// selector they apply under; --pt there is one point in pixels.
export async function pictureCss(html, scope) {
  if (!html || !html.includes('data-wrap')) return '';
  const d = new DOMParser().parseFromString(html, 'text/html');
  const rules = new Map();
  for (const img of d.querySelectorAll('img[data-wrap]')) {
    const side = img.getAttribute('data-wrap');
    if (side !== 'left' && side !== 'right') continue;
    const src = img.getAttribute('src') || '';
    const key = img.getAttribute('data-pic') || '';
    const box = img.getAttribute('data-shape') === 'box';
    const gap = Math.max(0, Number(img.getAttribute('data-gap') ?? 8) || 0);
    const sel = `${scope} img[data-wrap="${side}"]${key ? `[data-pic="${key.replace(/[^\w-]/g, '')}"]` : ''}${img.hasAttribute('data-gap') ? `[data-gap="${gap}"]` : ':not([data-gap])'}${box ? '[data-shape="box"]' : ':not([data-shape])'}`;
    if (rules.has(sel)) continue;
    const g = `calc(var(--pt, 1.333px) * ${gap})`;
    let css = `margin:${side === 'left' ? `0 ${g} ${g} 0` : `0 0 ${g} ${g}`};`;
    if (!box && key) {
      const o = await outlineOf(src);
      if (o?.clear) css += `shape-outside:${outlinePolygon(o.rows, side)} content-box;shape-margin:${g};`;
    }
    rules.set(sel, `${sel}{${css}}`);
  }
  return [...rules.values()].join('\n');
}

// A picture's visible shape, filled in: whatever lies between two visible
// pixels of a row or a column counts, so nothing shows between fine stems.
const shapes = new WeakMap();
function shapeOf(pic) {
  if (!shapes.has(pic.img)) {
    const k = Math.min(1, 500 / Math.max(pic.w, pic.h)), w = Math.max(1, Math.round(pic.w * k)), h = Math.max(1, Math.round(pic.h * k));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(pic.img, 0, 0, w, h);
    try {
      const d = x.getImageData(0, 0, w, h).data, seen = (i, j) => d[(j * w + i) * 4 + 3] >= 40;
      x.clearRect(0, 0, w, h); x.fillStyle = '#000';
      for (let j = 0; j < h; j++) { let a = 0, b = w - 1; while (a < w && !seen(a, j)) a++; while (b > a && !seen(b, j)) b--; if (a < w) x.fillRect(a, j, b - a + 1, 1); }
      for (let i = 0; i < w; i++) { let a = 0, b = h - 1; while (a < h && !seen(i, a)) a++; while (b > a && !seen(i, b)) b--; if (a < h) x.fillRect(i, a, 1, b - a + 1); }
    } catch { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); } // its pixels can't be read: its whole box
    shapes.set(pic.img, c);
  }
  return shapes.get(pic.img);
}

// Fills the place on a page that a decoration takes up, `gap` wider all round.
export function stampShape(x, geo, p, pic, gap) {
  const shape = shapeOf(pic), w = p.w * geo.W, h = (w * pic.h) / pic.w;
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2, r = i === 24 ? 0 : gap;
    x.save();
    x.translate(p.x * geo.W + w / 2 + Math.cos(a) * r, p.y * geo.H + h / 2 + Math.sin(a) * r);
    x.rotate(((p.rot || 0) * Math.PI) / 180);
    if (p.flip) x.scale(-1, 1);
    x.drawImage(shape, -w / 2, -h / 2, w, h);
    x.restore();
  }
}

// A picture over a corner of the border takes the whole corner with it, so no
// scrap of line is left between the picture and the page's edges.
function clearCorner(x, geo, p, pic, gap, inset) {
  const W = Math.ceil(geo.W / 2), H = Math.ceil(geo.H / 2), c = document.createElement('canvas');
  c.width = W; c.height = H;
  const m = c.getContext('2d', { willReadFrequently: true });
  m.scale(0.5, 0.5);
  stampShape(m, geo, p, pic, gap);
  const d = m.getImageData(0, 0, W, H).data, rows = [], cols = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (d[(j * W + i) * 4 + 3] > 40) { const r = (rows[j] ||= [i, i]), q = (cols[i] ||= [j, j]); r[1] = i; q[1] = j; }
  const ys = Object.keys(rows).map(Number), xs = Object.keys(cols).map(Number);
  if (!ys.length) return;
  const x0 = xs[0] * 2, x1 = xs[xs.length - 1] * 2, y0 = ys[0] * 2, y1 = ys[ys.length - 1] * 2, inside = (a, b) => a >= x0 && a <= x1 && b >= y0 && b <= y1;
  for (const [right, low] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    if (!inside(right ? geo.W - inset : inset, low ? geo.H - inset : inset)) continue;
    for (const j of ys) if (right) x.fillRect(rows[j][0] * 2, j * 2, geo.W, 2.2); else x.fillRect(0, j * 2, rows[j][1] * 2 + 2, 2.2);
    for (const i of xs) if (low) x.fillRect(i * 2, cols[i][0] * 2, 2.2, geo.H); else x.fillRect(i * 2, 0, 2.2, cols[i][1] * 2 + 2);
  }
}

// The border, left out wherever it comes within `gap` of a picture.
function borderAround(ctx, geo, pictures, pics, gap, inset, draw) {
  const near = pictures.filter((p) => p.cut !== false && pics.has(p.url));
  if (!near.length) { draw(ctx); return; }
  const t = ctx.getTransform(), k = Math.hypot(t.a, t.b) || 1, c = document.createElement('canvas');
  c.width = Math.ceil(geo.W * k); c.height = Math.ceil(geo.H * k);
  const x = c.getContext('2d');
  x.scale(k, k);
  draw(x);
  x.globalCompositeOperation = 'destination-out';
  for (const p of near) {
    stampShape(x, geo, p, pics.get(p.url), gap);
    clearCorner(x, geo, p, pics.get(p.url), gap, inset);
  }
  ctx.drawImage(c, 0, 0, c.width / k, c.height / k);
  c.width = 0;
}

// The border of a page, as the book has it. pictures: those on that page.
export function drawPageBorder(ctx, geo, book, pictures, pics, colour) {
  const draw = (x) => drawBorder(x, book.border === 'around' ? 'line' : book.border, geo.W, geo.H, book.border_inset * 96, colour, book.border_weight);
  if (stopsAtPictures(book)) borderAround(ctx, geo, pictures, pics, (book.border_gap * 96) / 72, book.border_inset * 96, draw); else draw(ctx);
}

// How far the border and pictures reach into a page's text from each side:
// { top, height, left, right }: where text can start, how much height it has
// from there, and the reach for every ROW pixels of that. null: nothing does. x0: where the text starts. around: the pictures text goes around.
export const ROW = 3;
export function reaches(geo, x0, book, { framed, pictures, around, pics }) {
  const gap = (book.border_gap * 96) / 72, W = Math.ceil(geo.W / ROW), H = Math.ceil(geo.textH / ROW), sheet = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.setTransform(1 / ROW, 0, 0, 1 / ROW, 0, -geo.top / ROW); return x; };
  const a = Math.max(0, Math.floor(x0 / ROW)), b = Math.min(W - 1, Math.floor((x0 + geo.textW) / ROW)), mid = Math.round((a + b) / 2), left = new Array(H).fill(0), right = new Array(H).fill(0);
  // the innermost marks of each row, looking from `l` towards the left edge or from `r` towards the right one
  const read = (x, l, r) => {
    const d = x.getImageData(0, 0, W, H).data, seen = (i, j) => d[(j * W + i) * 4 + 3] > 40;
    for (let j = 0; j < H; j++) {
      if (l !== null) for (let i = l; i >= a; i--) if (seen(i, j)) { left[j] = Math.max(left[j], (i + 1) * ROW - x0); break; }
      if (r !== null) for (let i = r; i <= b; i++) if (seen(i, j)) { right[j] = Math.max(right[j], x0 + geo.textW - i * ROW); break; }
    }
  };
  for (const side of ['left', 'right']) {
    const mine = around.filter((p) => pics.get(p.url) && (p.x + p.w / 2 < 0.5 ? 'left' : 'right') === side);
    if (!mine.length) continue;
    const x = sheet();
    for (const p of mine) stampShape(x, geo, p, pics.get(p.url), gap);
    if (side === 'left') read(x, b, null); else read(x, null, a);
  }
  if (framed && book.border_wrap) {
    const c = document.createElement('canvas'), one = c.getContext('2d'), x = sheet();
    c.width = Math.ceil(geo.W); c.height = Math.ceil(geo.H);
    drawPageBorder(one, geo, { ...book, border_weight: Math.max(1.5, book.border_weight) }, pictures, pics, '#000');
    for (let i = 0; i <= 16; i++) { const t = (i / 16) * TAU, q = i === 16 ? 0 : gap; for (const f of [0.5, 1]) x.drawImage(c, Math.cos(t) * q * f, Math.sin(t) * q * f); }
    read(x, mid, mid);
  }
  if (!left.some((v) => v > 0) && !right.some((v) => v > 0)) return null;
  // Rows with hardly any room between the two sides hold no text. At the top
  // and bottom (a border's own lines, mostly) the page simply starts later or
  // ends sooner; further in, both sides meet.
  const shut = left.map((v, j) => v + right[j] > geo.textW - 70);
  if (shut.filter(Boolean).length > H * 0.6) return null; // it covers the page: nothing to go around
  let top = 0, bottom = H;
  for (let j = 0; j < H * 0.35; j++) if (shut[j]) top = j + 1;
  for (let j = H - 1; j > H * 0.65; j--) if (shut[j]) bottom = j;
  const L0 = left.slice(top, bottom), R0 = right.slice(top, bottom);
  L0.forEach((v, j) => { if (shut[top + j]) { L0[j] = geo.textW / 2; R0[j] = geo.textW / 2; } });
  // both sides must fit beside each other
  const wide = Math.max(...L0), R = Math.min(Math.max(...R0), Math.max(geo.textW / 2, geo.textW - wide)), L = Math.min(wide, geo.textW - R);
  return { top: top * ROW, height: Math.min(bottom * ROW, geo.textH) - top * ROW, left: L0.map((v) => Math.min(L, v)), right: R0.map((v) => Math.min(R, v)) };
}
