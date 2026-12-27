import { bookOf, isRight, pageNumber } from './settings';
import { textX } from './layout';
import { loadPicture } from './pictures';

// Draws a finished page: paper, background, border, pictures, text, running
// heads and page numbers. Everything is in 96-to-the-inch pixels from the
// page's top left corner; the caller sets the scale.

const TAU = Math.PI * 2;

// Loads what a design needs before pages are drawn. → Map(url → drawable)
export async function designPictures(ps) {
  const book = bookOf(ps);
  const urls = [...new Set([book.bg_url, ...(book.pictures || []).map((p) => p.url)].filter(Boolean))];
  const out = new Map();
  await Promise.all(urls.map(async (u) => { const p = await loadPicture(u); if (p) out.set(u, p); }));
  return out;
}

export const pictureOnPage = (p, index) => p.on === 'all' || (p.on === 'left' && !isRight(index)) || (p.on === 'right' && isRight(index)) || ((p.on || 'page') === 'page' && p.page === index);

function leaf(ctx, x, y, angle, len) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.42, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.42, 0, 0);
  ctx.fill(); ctx.restore();
}
function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2, q = i % 2 ? r * 0.38 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  ctx.closePath(); ctx.fill();
}
// Runs `draw` at each corner, turned so that +x and +y always point into the page.
function corners(ctx, x, y, w, h, draw) {
  for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]]) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(sx, sy); draw(); ctx.restore();
  }
}

export function drawBorder(ctx, kind, W, H, inset, colour) {
  if (!kind) return;
  const x = inset, y = inset, w = W - inset * 2, h = H - inset * 2;
  if (w < 60 || h < 60) return;
  ctx.save();
  ctx.strokeStyle = colour; ctx.fillStyle = colour; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const u = Math.min(w, h) / 100;
  ctx.lineWidth = 1.2;
  if (kind === 'line') ctx.strokeRect(x, y, w, h);
  if (kind === 'double') { ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h); ctx.lineWidth = 0.8; ctx.strokeRect(x + 6, y + 6, w - 12, h - 12); }
  if (kind === 'corners') {
    ctx.lineWidth = 1.6;
    corners(ctx, x, y, w, h, () => {
      ctx.beginPath(); ctx.moveTo(0, u * 14); ctx.lineTo(0, 0); ctx.lineTo(u * 14, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(u * 1.6, u * 9); ctx.lineTo(u * 1.6, u * 1.6); ctx.lineTo(u * 9, u * 1.6); ctx.stroke();
      ctx.beginPath(); ctx.arc(u * 3.6, u * 3.6, u * 0.6, 0, TAU); ctx.fill();
    });
  }
  if (kind === 'deco') {
    const s = u * 4;
    ctx.lineWidth = 1.4;
    for (const [d, lw] of [[0, 1.6], [5, 0.8]]) {
      ctx.lineWidth = lw;
      const a = x + d, b = y + d, c = x + w - d, e = y + h - d;
      ctx.beginPath();
      ctx.moveTo(a + s * 2, b); ctx.lineTo(c - s * 2, b); ctx.lineTo(c - s * 2, b + s); ctx.lineTo(c - s, b + s); ctx.lineTo(c - s, b + s * 2); ctx.lineTo(c, b + s * 2);
      ctx.lineTo(c, e - s * 2); ctx.lineTo(c - s, e - s * 2); ctx.lineTo(c - s, e - s); ctx.lineTo(c - s * 2, e - s); ctx.lineTo(c - s * 2, e);
      ctx.lineTo(a + s * 2, e); ctx.lineTo(a + s * 2, e - s); ctx.lineTo(a + s, e - s); ctx.lineTo(a + s, e - s * 2); ctx.lineTo(a, e - s * 2);
      ctx.lineTo(a, b + s * 2); ctx.lineTo(a + s, b + s * 2); ctx.lineTo(a + s, b + s); ctx.lineTo(a + s * 2, b + s); ctx.closePath(); ctx.stroke();
    }
  }
  if (kind === 'scroll') {
    const r = u * 13;
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.moveTo(x + w, y + r); ctx.lineTo(x + w, y + h - r);
    ctx.moveTo(x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.moveTo(x, y + h - r); ctx.lineTo(x, y + r); ctx.stroke();
    ctx.lineWidth = 1.5;
    const curl = () => {
      ctx.beginPath(); ctx.moveTo(r, 0);
      ctx.bezierCurveTo(r * 0.5, 0, r * 0.15, r * 0.2, r * 0.3, r * 0.5);
      ctx.bezierCurveTo(r * 0.42, r * 0.7, r * 0.68, r * 0.55, r * 0.58, r * 0.38);
      ctx.bezierCurveTo(r * 0.5, r * 0.27, r * 0.38, r * 0.36, r * 0.44, r * 0.45); ctx.stroke();
      leaf(ctx, r * 0.62, r * 0.05, 0.75, r * 0.28);
    };
    corners(ctx, x, y, w, h, () => {
      curl();
      ctx.save(); ctx.transform(0, 1, 1, 0, 0, 0); curl(); ctx.restore();
      ctx.beginPath(); ctx.arc(r * 0.12, r * 0.12, r * 0.05, 0, TAU); ctx.fill();
    });
  }
  if (kind === 'vine') {
    const amp = Math.min(6, inset * 0.18);
    const side = (x0, y0, len, ang) => {
      const n = Math.max(4, Math.round(len / 44)), seg = len / n;
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(ang);
      ctx.beginPath(); ctx.moveTo(0, 0);
      for (let i = 0; i < n; i++) ctx.quadraticCurveTo((i + 0.5) * seg, (i % 2 ? 2 : -2) * amp, (i + 1) * seg, 0);
      ctx.stroke();
      for (let i = 0; i < n; i++) {
        const d = i % 2 ? 1 : -1;
        leaf(ctx, (i + 0.5) * seg, d * amp, d * 0.7, 11);
        leaf(ctx, (i + 0.42) * seg, d * amp * 0.9, -d * 0.9, 8);
      }
      ctx.restore();
    };
    side(x, y, w, 0); side(x + w, y, h, Math.PI / 2); side(x + w, y + h, w, Math.PI); side(x, y + h, h, -Math.PI / 2);
    corners(ctx, x, y, w, h, () => { for (const a of [0.2, 0.785, 1.37]) leaf(ctx, 0, 0, a, 15); ctx.beginPath(); ctx.arc(0, 0, 3, 0, TAU); ctx.fill(); });
  }
  if (kind === 'stars') {
    const along = (x0, y0, x1, y1) => {
      const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / 34));
      for (let i = 1; i < n; i++) star(ctx, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, i % 2 ? 1.7 : 3.4);
    };
    along(x, y, x + w, y); along(x + w, y, x + w, y + h); along(x + w, y + h, x, y + h); along(x, y + h, x, y);
    corners(ctx, x, y, w, h, () => star(ctx, 0, 0, 8));
  }
  ctx.restore();
}

function drawPicture(ctx, geo, p, pics) {
  const pic = pics.get(p.url);
  if (!pic) return;
  const w = p.w * geo.W, h = (w * pic.h) / pic.w;
  ctx.save();
  ctx.globalAlpha = p.opacity ?? 1;
  ctx.translate(p.x * geo.W + w / 2, p.y * geo.H + h / 2);
  ctx.rotate(((p.rot || 0) * Math.PI) / 180);
  ctx.drawImage(pic.img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

// `bleed`: how far paper, background and pictures run past the page's edge.
export function paintPage(ctx, { layout, ps, title, index, pics, bleed = 0 }) {
  const { geo, pages } = layout;
  const page = pages[index];
  const book = bookOf(ps);
  const { W, H } = geo;
  ctx.save();
  ctx.beginPath(); ctx.rect(-bleed, -bleed, W + bleed * 2, H + bleed * 2); ctx.clip();
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = book.paper || '#ffffff';
  ctx.fillRect(-bleed, -bleed, W + bleed * 2, H + bleed * 2);
  const bg = pics.get(book.bg_url);
  if (bg) {
    const fw = W + bleed * 2, fh = H + bleed * 2, k = Math.max(fw / bg.w, fh / bg.h);
    ctx.globalAlpha = book.bg_opacity;
    ctx.drawImage(bg.img, W / 2 - (bg.w * k) / 2, H / 2 - (bg.h * k) / 2, bg.w * k, bg.h * k);
    ctx.globalAlpha = 1;
  }
  const mine = (book.pictures || []).filter((p) => pictureOnPage(p, index));
  mine.filter((p) => p.behind).forEach((p) => drawPicture(ctx, geo, p, pics));
  if (!(book.border_skip_first && index === 0)) drawBorder(ctx, book.border, W, H, book.border_inset * 96, book.accent);

  if (page) {
    ctx.save();
    ctx.translate(textX(geo, index), geo.top);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fontKerning = 'normal';
    if ('textRendering' in ctx) ctx.textRendering = 'geometricPrecision';
    for (const it of page.items) if (it.t === 'rect') { ctx.fillStyle = it.color; ctx.fillRect(it.x, it.y, it.w, it.h); }
    for (const it of page.items) if (it.t === 'img') ctx.drawImage(it.img, it.x, it.y, it.w, it.h);
    for (const it of page.items) if (it.t === 'text') { ctx.font = it.font; ctx.fillStyle = it.color; ctx.fillText(it.text, it.x, it.y + it.base); }
    ctx.restore();

    // running head and page number: never on an empty page; no head where a chapter opens
    if (!page.blank) {
      const right = isRight(index), x0 = textX(geo, index), x1 = x0 + geo.textW;
      const size = Math.max(9, ps.font_size * (96 / 72) * 0.78);
      ctx.font = `${size}px ${ps.font}`;
      ctx.fillStyle = '#444';
      const what = right ? book.head_right : book.head_left;
      const n = pageNumber(book, index);
      // between the border (or the page's edge) and the text
      const edge = book.border && !(book.border_skip_first && index === 0) ? book.border_inset * 96 + 6 : 0;
      const headY = Math.max(size + 4, edge ? (edge + geo.top + size * 0.7) / 2 : geo.top * 0.6);
      const head = page.opens || (book.num_from > index + 1) ? '' : { title, author: book.author, chapter: page.chapter }[what] || '';
      const top = book.num_pos === 'top-outside' && !page.opens;
      if (head) {
        ctx.textAlign = 'center';
        ctx.fillText(head, (x0 + x1) / 2, headY, geo.textW * 0.8);
      }
      if (n) {
        const footY = Math.min(H - 6, edge ? H - (edge + geo.bottom) / 2 + size * 0.35 : H - geo.bottom * 0.42);
        if (book.num_pos === 'bottom-center' || (book.num_pos === 'top-outside' && !top)) { ctx.textAlign = 'center'; ctx.fillText(n, (x0 + x1) / 2, footY); }
        else { ctx.textAlign = right ? 'right' : 'left'; ctx.fillText(n, right ? x1 : x0, top ? headY : footY); }
      }
    }
  }
  mine.filter((p) => !p.behind).forEach((p) => drawPicture(ctx, geo, p, pics));
  ctx.restore();
}
