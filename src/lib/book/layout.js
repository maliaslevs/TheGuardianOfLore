import { ensureFont } from '@/lib/fonts';
import { pageSize } from '@/lib/pdfDocs';
import { bookOf, isRight, ornamentText } from './settings';
import { loadPicture, pictureCss } from './pictures';

// Lays a written document out on its pages.
//
// The browser does the typesetting: the text is put (out of sight) into
// columns exactly the size of a page's text area, so lines, pictures with text
// around them and page breaks fall as they would in print. Then every word and
// picture is noted down with its page and place, and paint.js draws the pages
// from that list, for the preview and for the PDF alike.

export const PX = 96 / 72;   // screen pixels in a point
const GAP = 60;              // between the hidden columns

export function pageGeometry(ps) {
  const { w, h } = pageSize(ps.size, ps.landscape);
  const W = w * PX, H = h * PX;
  const m = bookOf(ps).margins || { top: ps.margin, bottom: ps.margin, inside: ps.margin, outside: ps.margin };
  const at = (v) => Math.max(0, Number(v) || 0) * 96;
  const box = { top: at(m.top), bottom: at(m.bottom), inside: at(m.inside), outside: at(m.outside) };
  // whole pixels: browsers round column widths, which would add up over hundreds of pages
  return { W, H, ...box, textW: Math.max(96, Math.floor(W - box.inside - box.outside)), textH: Math.max(96, Math.floor(H - box.top - box.bottom)) };
}
// Where a page's text starts: the inside margin is always at the binding.
export const textX = (geo, index) => (isRight(index) ? geo.inside : geo.outside);

// Waits until a library font can really be used (its stylesheet loads first).
async function fontReady(css) {
  if (!css) return;
  await ensureFont(css);
  const name = css.split(',')[0].trim().replace(/["']/g, '');
  if (/^(ui-|system-ui|Georgia|serif|sans-serif|monospace|cursive)/i.test(name)) return;
  for (let i = 0; i < 40; i++) {
    const got = await Promise.all(['', 'bold ', 'italic '].map((s) => document.fonts.load(`${s}20px "${name}"`).catch(() => [])));
    if (got.some((f) => f.length)) return;
    await new Promise((r) => setTimeout(r, 75));
  }
}

const measure = (() => { let ctx; return () => (ctx ||= document.createElement('canvas').getContext('2d')); })();
const metricCache = new Map();
export function fontMetrics(font) {
  if (!metricCache.has(font)) {
    const ctx = measure();
    ctx.font = font;
    const m = ctx.measureText('Hxg');
    const cap = ctx.measureText('H');
    metricCache.set(font, { asc: m.fontBoundingBoxAscent, desc: m.fontBoundingBoxDescent, cap: cap.actualBoundingBoxAscent });
  }
  return metricCache.get(font);
}

const isBreak = (n) => n?.nodeName === 'HR' && n.classList.contains('page-break');
const alpha = (n) => { let s = ''; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(97 + ((n - 1) % 26)) + s; return s; };
const ROMANS = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii', 'xiv', 'xv', 'xvi', 'xvii', 'xviii', 'xix', 'xx'];

// List numbers and bullets come from CSS in the editor; here they become real text.
function numberLists(root) {
  for (const list of root.querySelectorAll('ol, ul')) {
    const counts = [];
    const nested = (() => { let n = 0; for (let p = list.parentElement; p && p !== root; p = p.parentElement) if (/^(OL|UL)$/.test(p.nodeName)) n++; return n; })();
    for (const li of [...list.children].filter((c) => c.nodeName === 'LI')) {
      const depth = Number((li.className.match(/ql-indent-(\d)/) || [])[1] || 0);
      counts.length = depth + 1;
      counts[depth] = (counts[depth] || 0) + 1;
      const n = counts[depth], level = (depth + nested) % 3;
      const mark = document.createElement('span');
      mark.className = 'book-li';
      mark.textContent = list.nodeName === 'UL' ? '•' : `${level === 1 ? alpha(n) : level === 2 ? (ROMANS[n] || n) : n}.`;
      li.prepend(mark);
    }
  }
}

function addOrnament(id, colour) {
  const p = document.createElement('p');
  p.className = 'book-ornament';
  p.textContent = ornamentText(id);
  p.style.color = colour;
  return p;
}

function dropCap(p, ps, colour) {
  if (!p || p.classList.contains('ql-align-center') || p.classList.contains('ql-align-right')) return;
  const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  let node = walk.nextNode();
  while (node && !node.data.trim()) node = walk.nextNode();
  const m = node?.data.match(/^\s*(["“‘'«¿¡]?[\p{L}\p{N}])/u);
  if (!m) return;
  const lines = 3;
  const size = ps.font_size * PX, lh = size * ps.line_height;
  const family = ps.heading_font || ps.font;
  const body = fontMetrics(`${size}px ${ps.font}`);
  const probe = fontMetrics(`100px ${family}`);
  // as tall as the capitals of its three lines, standing on the third line
  const capSize = (((lines - 1) * lh + body.cap) / (probe.cap || 70)) * 100;
  const mine = fontMetrics(`${capSize}px ${family}`);
  const baseline = (lines - 1) * lh + (lh - body.asc - body.desc) / 2 + body.asc;
  const span = document.createElement('span');
  span.textContent = m[1];
  span.style.cssText = `float:left;font-family:${family.replace(/"/g, "'")};font-size:${capSize}px;font-weight:400;font-style:normal;color:${colour};height:${lines * lh - 1}px;line-height:${2 * (baseline - mine.asc) + mine.asc + mine.desc}px;padding-right:${size * 0.35}px;text-indent:0;`;
  node.data = node.data.slice(m[0].length);
  node.parentNode.insertBefore(span, node);
  p.classList.add('book-first');
}

// The document's elements, dressed for the page (never changes the document).
function dress(root, ps, book) {
  numberLists(root);
  const kids = [...root.children];
  if (book.scene_break) {
    for (const p of kids) {
      if (p.nodeName === 'P' && !p.querySelector('img') && /^(\*\s*){3,}$|^⁂$|^[-–—~]{3,}$/.test(p.textContent.trim())) p.replaceWith(addOrnament(book.scene_break, book.accent));
    }
  }
  const chapters = [...root.children].filter((n) => n.nodeName === 'H1' && n.textContent.trim());
  for (const h of chapters) {
    h.classList.add('book-chapter');
    if (book.chapter_align) h.style.textAlign = book.chapter_align;
    let after = h;
    if (book.chapter_ornament) { const o = addOrnament(book.chapter_ornament, book.accent); o.classList.add('book-under-title'); h.after(o); after = o; }
    let next = after.nextElementSibling;
    while (next && next.nodeName === 'P' && !next.textContent.trim() && !next.querySelector('img')) next = next.nextElementSibling;
    if (next?.nodeName === 'P' && next.textContent.trim() && !next.classList.contains('book-ornament')) {
      if (book.drop_cap && next.textContent.trim().length > 140) dropCap(next, ps, book.accent);
      next.classList.add('book-first');
    }
  }
  return chapters;
}

// Only what moves text needs a new layout; colours, borders and pictures laid
// over pages don't.
export const layoutKey = (ps) => {
  const b = bookOf(ps);
  return JSON.stringify([ps.size, ps.landscape, ps.margin, ps.font, ps.heading_font, ps.font_size, ps.line_height, b.margins, b.justify, b.indent, b.chapter_start, b.chapter_align, b.chapter_space, b.chapter_ornament, b.drop_cap, b.scene_break, b.accent]);
};

// → { geo, pages: [{ items, chapter, opens, blank }], missing } (missing: pictures that couldn't be read)
export async function layoutBook({ body, ps }) {
  const book = bookOf(ps);
  const geo = pageGeometry(ps);
  await Promise.all([fontReady(ps.font), fontReady(ps.heading_font)]);

  const holder = document.createElement('div');
  holder.setAttribute('aria-hidden', 'true');
  holder.className = 'ql-snow book-flow';
  holder.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;overflow:hidden;visibility:hidden;pointer-events:none;';
  const style = document.createElement('style');
  const flow = document.createElement('div');
  flow.className = `ql-editor written-doc${book.justify ? ' book-justify' : ''}${book.indent ? ' book-indent' : ''}`;
  flow.innerHTML = body || '<p><br></p>';
  flow.style.cssText = `color:#111;padding:0;margin:0;overflow:visible;min-height:0;width:${geo.textW}px;height:${geo.textH}px;column-width:${geo.textW}px;column-gap:${GAP}px;column-fill:auto;`
    + `font-family:${ps.font.replace(/"/g, "'")};font-size:${ps.font_size * PX}px;line-height:${ps.line_height};--pt:${PX}px;--chapter-space:${Math.round(geo.textH * (Number(book.chapter_space) || 0))}px;`
    + (ps.heading_font ? `--heading-font:${ps.heading_font.replace(/"/g, "'")};` : '');
  holder.append(style, flow);

  try {
    style.textContent = await pictureCss(flow.innerHTML, '.book-flow');
    // pictures: a clean copy of each, so its size is known and it can be drawn
    const pics = new Map();
    let missing = 0;
    await Promise.all([...flow.querySelectorAll('img')].map(async (img) => {
      const pic = await loadPicture(img.getAttribute('src'));
      if (!pic) { missing++; img.remove(); return; }
      pics.set(img, pic);
      img.src = pic.url;
      await img.decode?.().catch(() => {});
    }));
    const chapters = dress(flow, ps, book);
    const newPage = book.chapter_start !== 'flow';
    if (newPage) chapters.forEach((h) => { if (h !== flow.firstElementChild && !isBreak(h.previousElementSibling)) h.style.breakBefore = 'column'; });
    document.body.appendChild(holder);
    if (document.fonts?.ready) await document.fonts.ready;

    // a picture taller than the page is made to fit it
    for (const [img, pic] of pics) {
      if (img.getBoundingClientRect().height > geo.textH * 0.97) { img.style.height = 'auto'; img.style.width = `${(geo.textH * 0.95 * pic.w) / pic.h}px`; }
    }

    const step = geo.textW + GAP;
    const base = () => flow.getBoundingClientRect();
    const pageOf = (x) => Math.max(0, Math.floor((x + 0.5) / step));
    const blanks = new Set();
    if (book.chapter_start === 'right') {
      const o = base();
      const where = chapters.map((h) => pageOf(h.getClientRects()[0].left - o.left));
      let shift = 0;
      chapters.forEach((h, i) => {
        if (isRight(where[i] + shift)) return;
        const gap = document.createElement('div');   // an empty left-hand page before it
        gap.style.cssText = 'height:1px;break-before:column;';
        if (isBreak(h.previousElementSibling)) gap.style.breakBefore = 'auto';
        h.before(gap);
        h.style.breakBefore = 'column';
        blanks.add(where[i] + shift);
        shift++;
      });
    }

    const o = base();
    const pages = [];
    const put = (left, top, item) => {
      const p = pageOf(left - o.left);
      while (pages.length <= p) pages.push({ items: [], chapter: '', opens: false, blank: false });
      pages[p].items.push({ ...item, x: left - o.left - p * step, y: top - o.top });
      return p;
    };

    for (const el of flow.querySelectorAll('blockquote, [style*="background"]')) {
      const cs = getComputedStyle(el);
      const fill = cs.backgroundColor;
      for (const r of el.getClientRects()) {
        if (fill && !/^rgba\(.*, 0\)$|transparent/.test(fill)) put(r.left, r.top, { t: 'rect', w: r.width, h: r.height, color: fill });
        if (el.nodeName === 'BLOCKQUOTE' && parseFloat(cs.borderLeftWidth)) put(r.left, r.top, { t: 'rect', w: parseFloat(cs.borderLeftWidth), h: r.height, color: cs.borderLeftColor });
      }
    }
    for (const [img, pic] of pics) {
      const r = img.getBoundingClientRect();
      if (r.width && r.height) put(r.left, r.top, { t: 'img', w: r.width, h: r.height, img: pic.img });
    }

    const styles = new Map();
    const styleOf = (el) => {
      if (!styles.has(el)) {
        const cs = getComputedStyle(el);
        const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        styles.set(el, { font, color: cs.color, asc: fontMetrics(font).asc, size: parseFloat(cs.fontSize), under: !!el.closest('u, a'), strike: !!el.closest('s, strike, del') });
      }
      return styles.get(el);
    };
    const range = document.createRange();
    const walk = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      if (!node.data.trim()) continue;
      const st = styleOf(node.parentElement);
      const word = (from, to) => {
        range.setStart(node, from); range.setEnd(node, to);
        const rects = [...range.getClientRects()].filter((r) => r.width > 0);
        if (rects.length > 1 && to - from > 1) { // a word broken over two lines: letter by letter
          let i = from;
          for (const ch of node.data.slice(from, to)) { word(i, i + ch.length); i += ch.length; }
          return;
        }
        if (rects[0]) put(rects[0].left, rects[0].top, { t: 'text', text: node.data.slice(from, to), font: st.font, color: st.color, base: st.asc, w: rects[0].width });
      };
      for (const m of node.data.matchAll(/[^\s\u00a0]+/g)) word(m.index, m.index + m[0].length);
      if (st.under || st.strike) {
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) {
          if (st.under) put(r.left, r.top + st.asc + st.size * 0.1, { t: 'rect', w: r.width, h: Math.max(0.6, st.size * 0.055), color: st.color });
          if (st.strike) put(r.left, r.top + st.asc - st.size * 0.28, { t: 'rect', w: r.width, h: Math.max(0.6, st.size * 0.055), color: st.color });
        }
      }
    }
    if (!pages.length) pages.push({ items: [], chapter: '', opens: false, blank: false });

    // which chapter each page is in, for the line at the top of the page
    const starts = chapters.map((h) => ({ page: pageOf(h.getClientRects()[0].left - o.left), title: h.textContent.trim() }));
    let chapter = '';
    pages.forEach((p, i) => {
      const here = starts.filter((s) => s.page === i);
      if (here.length) { chapter = here[here.length - 1].title; p.opens = true; }
      p.chapter = chapter;
      p.blank = blanks.has(i) || !p.items.length;
    });
    return { geo, pages, missing };
  } finally {
    holder.remove();
  }
}
