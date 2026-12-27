// Pictures in written documents, and text that follows a PNG's outline.
//
// A picture's outline is read from its pixels: for every row, where the first
// and last visible (not see-through) pixels are. That becomes the CSS shape
// the text flows along, in the editor and on the finished pages alike.
//
// On the <img> itself only small attributes are kept:
//   width="40%"  data-wrap="left|right|center"  data-shape="box" (else its outline)
//   data-gap="8" (points between picture and text)  data-pic (key for its outline)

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
