import { bareNumber, bookOf, coloursFor, hasBorder, isDark, isRight, pageNumber } from './settings';
import { drawBorder, drawCap, drawOrnament, drawPaper, drawTitle } from './art';
import { isOn, textX } from './layout';
import { drawPageBorder, loadPicture } from './pictures';

// Draws a finished page: paper, background, border, pictures, text, running
// heads and page numbers. Everything is in 96-to-the-inch pixels from the
// page's top left corner; the caller sets the scale.

const TAU = Math.PI * 2;
export { drawBorder };

// Loads what a design needs before pages are drawn. → Map(url → drawable)
export async function designPictures(ps) {
  const book = bookOf(ps);
  const urls = [...new Set([book.bg_url, ...(book.pictures || []).map((p) => p.url)].filter(Boolean))];
  const out = new Map();
  await Promise.all(urls.map(async (u) => { const p = await loadPicture(u); if (p) out.set(u, p); }));
  return out;
}

export const pictureOnPage = isOn;

function drawPicture(ctx, geo, p, pics) {
  const pic = pics.get(p.url);
  if (!pic) return;
  const w = p.w * geo.W, h = (w * pic.h) / pic.w;
  ctx.save();
  ctx.globalAlpha = p.opacity ?? 1;
  ctx.translate(p.x * geo.W + w / 2, p.y * geo.H + h / 2);
  ctx.rotate(((p.rot || 0) * Math.PI) / 180);
  if (p.flip) ctx.scale(-1, 1);
  ctx.drawImage(pic.img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

// A line in the list of chapters: dots from the title to the page's number.
function tocLine(ctx, it, n, C) {
  ctx.font = it.font; ctx.fillStyle = C.text;
  const y = it.y + it.base, wide = ctx.measureText(n).width, dot = ctx.measureText('.').width * 2.2;
  ctx.fillText(n, it.x + it.w - wide, y);
  ctx.globalAlpha *= 0.6;
  for (let x = it.x + it.w - wide - dot * 1.4; x > it.from + dot * 0.6; x -= dot) ctx.fillText('.', x, y);
  ctx.globalAlpha = 1;
}

// `bleed`: how far paper, background and pictures run past the page's edge.
export function paintPage(ctx, { layout, ps, title, index, pics, bleed = 0 }) {
  const { geo, pages } = layout;
  const page = pages[index];
  const book = bookOf(ps);
  const { W, H } = geo;
  const C = coloursFor(book, page, index);
  ctx.save();
  ctx.beginPath(); ctx.rect(-bleed, -bleed, W + bleed * 2, H + bleed * 2); ctx.clip();
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = C.paper;
  ctx.fillRect(-bleed, -bleed, W + bleed * 2, H + bleed * 2);
  drawPaper(ctx, book.paper_look, -bleed, -bleed, W + bleed * 2, H + bleed * 2, isDark(C.paper), index);
  const bg = pics.get(book.bg_url);
  if (bg) {
    const fw = W + bleed * 2, fh = H + bleed * 2, k = Math.max(fw / bg.w, fh / bg.h);
    ctx.globalAlpha = book.bg_opacity;
    ctx.drawImage(bg.img, W / 2 - (bg.w * k) / 2, H / 2 - (bg.h * k) / 2, bg.w * k, bg.h * k);
    ctx.globalAlpha = 1;
  }
  const mine = (book.pictures || []).filter((p) => pictureOnPage(p, index));
  mine.filter((p) => p.behind).forEach((p) => drawPicture(ctx, geo, p, pics));
  const framed = hasBorder(book, index, page?.opens);
  if (framed) drawPageBorder(ctx, geo, book, mine, pics, C.border);

  if (page) {
    ctx.save();
    ctx.translate(textX(geo, index), geo.top);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fontKerning = 'normal';
    if ('textRendering' in ctx) ctx.textRendering = 'geometricPrecision';
    for (const it of page.items) if (it.t === 'rect') { ctx.fillStyle = C[it.role] || it.color; ctx.fillRect(it.x, it.y, it.w, it.h); }
    for (const it of page.items) {
      if (it.t === 'title') drawTitle(ctx, it.kind, it.x, it.y, it.w, it.h, C.ornament, it.em);
      if (it.t === 'orn') drawOrnament(ctx, it.id, it.x + it.w / 2, it.y + it.h / 2, it.h, C.ornament);
      if (it.t === 'cap') drawCap(ctx, it, C.cap, C.paper);
    }
    for (const it of page.items) if (it.t === 'img') ctx.drawImage(it.img, it.x, it.y, it.w, it.h);
    for (const it of page.items) if (it.t === 'text') { ctx.font = it.font; ctx.fillStyle = C[it.role] || it.color; ctx.fillText(it.text, it.x, it.y + it.base); }
    for (const it of page.items) if (it.t === 'toc') tocLine(ctx, it, bareNumber(book, it.to), C);
    ctx.restore();

    // running head and page number: never on an empty page; no head where a chapter opens
    if (!page.blank) {
      const right = isRight(index), x0 = textX(geo, index), x1 = x0 + geo.textW;
      const size = Math.max(9, ps.font_size * (96 / 72) * (book.head_size || 0.78));
      const what = right ? book.head_right : book.head_left;
      const n = pageNumber(book, index);
      // between the border (or the page's edge) and the text
      const edge = framed ? book.border_inset * 96 + 6 : 0;
      const headY = Math.max(size + 4, edge ? (edge + geo.top + size * 0.7) / 2 : geo.top * 0.6);
      let head = page.opens || page.contents || (book.num_from > index + 1) ? '' : { title, author: book.author, chapter: page.chapter, custom: right ? book.head_right_text : book.head_left_text }[what] || '';
      if (book.head_style === 'caps') head = head.toUpperCase();
      const top = book.num_pos === 'top-outside' && !page.opens;
      if (head) {
        ctx.font = `${book.head_style === 'italic' ? 'italic ' : ''}${size}px ${ps.font}`;
        ctx.fillStyle = C.head;
        ctx.textAlign = 'center';
        ctx.fillText(head, (x0 + x1) / 2, headY, geo.textW * 0.8);
        if (book.head_rule) ctx.fillRect(x0, headY + size * 0.55, geo.textW, 0.7);
      }
      if (n) {
        ctx.font = `${size}px ${ps.font}`;
        ctx.fillStyle = C.num;
        const footY = Math.min(H - 6, edge ? H - (edge + geo.bottom) / 2 + size * 0.35 : H - geo.bottom * 0.42);
        const mid = book.num_pos === 'bottom-center' || (book.num_pos === 'top-outside' && !top);
        const y = top ? headY : footY, wide = ctx.measureText(n).width, ring = book.num_style === 'circle' ? Math.max(size * 0.95, wide / 2 + size * 0.4) : 0;
        const x = mid ? (x0 + x1) / 2 : right ? x1 - Math.max(ring, wide / 2) : x0 + Math.max(ring, wide / 2); // its middle
        ctx.textAlign = 'center'; ctx.fillText(n, x, y);
        if (ring) { ctx.strokeStyle = C.num; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(x, y - size * 0.34, ring, 0, TAU); ctx.stroke(); }
      }
    }
  }
  mine.filter((p) => !p.behind).forEach((p) => drawPicture(ctx, geo, p, pics));
  ctx.restore();
}
