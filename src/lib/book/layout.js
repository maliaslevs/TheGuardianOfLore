import { ensureFont } from '@/lib/fonts';
import { pageSize } from '@/lib/pdfDocs';
import { bookOf, hasBorder, isRight, numberChapters, stopsAtPictures, ornamentOf, ornamentText } from './settings';
import { ROW, loadPicture, pictureCss, reaches } from './pictures';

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

function addOrnament(id, size = 1, tag = 'p') {
  const p = document.createElement(tag), o = ornamentOf(id);
  p.className = 'book-ornament';
  if (o?.em) { // a drawn one: an empty space, where paint.js draws it
    const gap = document.createElement('span');
    gap.dataset.orn = id;
    gap.style.cssText = `display:inline-block;vertical-align:middle;max-width:100%;height:${o.em * size}em;width:${o.em * o.wide * size}em;`;
    p.append(gap);
  } else {
    p.textContent = ornamentText(id);
    p.style.fontSize = `${size}em`;
  }
  return p;
}

const family = (css) => css.replace(/"/g, "'");
const firstText = (p) => {
  const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  let node = walk.nextNode();
  while (node && !node.data.trim()) node = walk.nextNode();
  return node;
};

function dropCap(p, ps, book) {
  if (!p || p.classList.contains('ql-align-center') || p.classList.contains('ql-align-right')) return;
  const node = firstText(p);
  const m = node?.data.match(/^\s*(["“‘'«¿¡]?[\p{L}\p{N}])/u);
  if (!m) return;
  const lines = Math.max(2, Math.min(6, Math.round(book.cap_lines) || 3));
  const size = ps.font_size * PX, lh = size * ps.line_height;
  const face = book.cap_font || ps.heading_font || ps.font;
  const body = fontMetrics(`${size}px ${ps.font}`);
  const span = document.createElement('span');
  span.className = 'book-cap';
  if (book.cap_style) { // a shape with the letter in it, drawn by paint.js
    const top = (lh - body.asc - body.desc) / 2 + body.asc - body.cap, side = (lines - 1) * lh + body.cap;
    span.dataset.cap = m[1]; span.dataset.face = face;
    span.style.cssText = `float:left;width:${side}px;height:${side}px;margin:${top}px ${size * 0.5}px ${lines * lh - side - top - 1}px 0;`;
  } else {
    const probe = fontMetrics(`100px ${face}`);
    // as tall as the capitals of its lines, standing on the last of them
    const capSize = (((lines - 1) * lh + body.cap) / (probe.cap || 70)) * 100;
    const mine = fontMetrics(`${capSize}px ${face}`);
    const baseline = (lines - 1) * lh + (lh - body.asc - body.desc) / 2 + body.asc;
    span.textContent = m[1];
    span.style.cssText = `float:left;font-family:${family(face)};font-size:${capSize}px;font-weight:400;font-style:normal;height:${lines * lh - 1}px;line-height:${2 * (baseline - mine.asc) + mine.asc + mine.desc}px;padding-right:${size * 0.35}px;text-indent:0;`;
  }
  node.data = node.data.slice(m[0].length);
  node.parentNode.insertBefore(span, node);
  p.classList.add('book-first');
}

// The first four words in small capitals (real capitals, a little smaller).
function leadIn(p) {
  const nodes = [], walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.parentElement.closest('.book-cap')) nodes.push(n);
  let left = 4;
  for (const n of nodes) {
    if (left <= 0) return;
    let end = 0;
    for (const m of n.data.matchAll(/\S+/g)) { if (left-- <= 0) break; end = m.index + m[0].length; }
    if (!end) continue;
    const span = document.createElement('span');
    span.style.fontSize = '0.84em';
    span.textContent = n.data.slice(0, end).toUpperCase();
    n.data = n.data.slice(end);
    n.parentNode.insertBefore(span, n);
  }
}

const isEmpty = (n) => n?.nodeName === 'P' && !n.textContent.trim() && !n.querySelector('img');
export const isChapter = (n) => n.nodeName === 'H1' && !!n.textContent.trim();
// What the app knows about a heading: its own id (for its colours and notes) and whether it opens a part.
export const chapterOf = (h) => ({ id: h.getAttribute('data-chapter') || '', title: h.textContent.replace(/\s+/g, ' ').trim(), part: h.getAttribute('data-part') === '1' });

// The document's elements, dressed for the page (never changes the document).
// → { chapters: [{ el, id, title, part, n, label }], contents }
function dress(root, ps, book) {
  numberLists(root);
  const kids = [...root.children], size = Number(book.ornament_size) || 1;
  if (book.scene_break) {
    for (const p of kids) {
      if (p.nodeName === 'P' && !p.querySelector('img') && /^(\*\s*){3,}$|^⁂$|^[-–—~]{3,}$/.test(p.textContent.trim())) p.replaceWith(addOrnament(book.scene_break, size));
    }
  }
  const heads = [...root.children].filter(isChapter);
  const chapters = numberChapters(book, heads.map((el) => ({ el, ...chapterOf(el) })));
  chapters.forEach(({ el: h, part, label }, i) => {
    // the ornament where the chapter before this one ends
    if (i && book.chapter_end && !chapters[i - 1].part) endChapter(h.previousElementSibling, root, book, size);
    h.classList.add('book-chapter');
    if (part) h.classList.add('book-part');
    if (part) h.style.textAlign = 'center'; else if (book.chapter_align) h.style.textAlign = book.chapter_align;
    if (book.title_style) {
      const t = document.createElement('span');
      t.className = 'book-title';
      t.append(...h.childNodes);
      h.append(t);
    }
    if (label) { const l = document.createElement('span'); l.className = 'book-label'; l.textContent = label; h.prepend(l); }
    if (book.chapter_over) { const o = addOrnament(book.chapter_over, size, 'span'); o.classList.add('book-over-title'); h.prepend(o); }
    let after = h;
    if (book.chapter_ornament) { const o = addOrnament(book.chapter_ornament, size); o.classList.add('book-under-title'); h.after(o); after = o; }
    if (part) return;
    let next = after.nextElementSibling;
    while (isEmpty(next)) next = next.nextElementSibling;
    if (next?.nodeName === 'P' && next.textContent.trim() && !next.classList.contains('book-ornament')) {
      if (book.drop_cap && next.textContent.trim().length > 47 * (book.cap_lines || 3) - 1) dropCap(next, ps, book);
      if (book.lead_in) leadIn(next);
      next.classList.add('book-first');
    }
  });
  if (book.chapter_end && chapters.length && !chapters[chapters.length - 1].part) endChapter(root.lastElementChild, root, book, size);
  return { chapters, contents: book.contents && chapters.length ? addContents(root, chapters, book) : null };
}
function endChapter(last, root, book, size) {
  while (last && (isEmpty(last) || isBreak(last))) last = last.previousElementSibling;
  if (!last || last.nodeName === 'H1' || last.classList.contains('book-ornament')) return;
  const o = addOrnament(book.chapter_end, size);
  o.classList.add('book-end');
  last.after(o);
}
// A list of the chapters before the first of them; the page numbers are known once it is laid out.
function addContents(root, chapters, book) {
  const box = document.createElement('div');
  box.className = 'book-contents';
  if ((book.contents_title || '').trim()) { const t = document.createElement('h2'); t.textContent = book.contents_title; box.append(t); }
  const rows = chapters.map((c) => {
    const p = document.createElement('p'), t = document.createElement('span');
    if (c.part) p.className = 'book-toc-part';
    t.textContent = `${c.label ? `${c.label}${/\s/.test(c.label) ? ':' : '.'} ` : ''}${c.title}`;
    p.append(t); box.append(p);
    return t;
  });
  let before = chapters[0].el.previousElementSibling;
  while (before && isEmpty(before)) before = before.previousElementSibling;
  if (before) { chapters[0].el.before(box); if (!isBreak(before)) box.style.breakBefore = 'column'; } else root.prepend(box);
  return { box, rows };
}

// pictures placed on pages that text goes around
const aroundOf = (book) => (book.pictures || []).filter((p) => p.wrap);
export const isOn = (p, index) => p.on === 'all' || (p.on === 'left' && !isRight(index)) || (p.on === 'right' && isRight(index)) || ((p.on || 'page') === 'page' && p.page === index);

// Only what moves text needs a new layout; colours, borders and pictures laid
// over pages (unless text goes around them) don't.
export const layoutKey = (ps) => {
  const b = bookOf(ps);
  return JSON.stringify([ps.size, ps.landscape, ps.margin, ps.font, ps.heading_font, ps.font_size, ps.line_height, b.margins, b.justify, b.indent, b.chapter_start, b.chapter_align, b.chapter_space, b.chapter_ornament, b.drop_cap, b.scene_break,
    b.chapter_over, b.chapter_end, b.chapter_label, b.chapter_word, b.part_word, b.title_style, b.cap_style, b.cap_lines, b.cap_font, b.lead_in, b.ornament_size, b.contents, b.contents_title,
    Object.entries(b.chapters || {}).filter(([, c]) => c?.numbered !== undefined).map(([id, c]) => [id, c.numbered]),
    aroundOf(b).map((p) => [p.url, p.x, p.y, p.w, p.rot, p.flip, p.on, p.page]), aroundOf(b).length || b.border ? b.border_gap : 0,
    b.border && b.border_wrap ? [b.border, b.border_inset, b.border_weight, b.border_on, b.border_skip_first, stopsAtPictures(b) && (b.pictures || []).map((p) => [p.url, p.x, p.y, p.w, p.rot, p.flip, p.on, p.page, p.cut])] : 0]);
};

// What text has to go around: (index, opens) → what is in the way, or null
// for one page (see reaches). null when nothing gets near the text anywhere.
async function obstacles(geo, book) {
  const pictures = book.pictures || [], around = aroundOf(book), pics = new Map(), known = new Map();
  if (!around.length && !(book.border && book.border_wrap)) return null;
  for (const p of pictures) if (!pics.has(p.url) && (p.wrap || stopsAtPictures(book))) { const got = await loadPicture(p.url); if (got) pics.set(p.url, got); }
  const at = (index, opens) => {
    const mine = pictures.filter((p) => isOn(p, index)), framed = hasBorder(book, index, opens), key = `${isRight(index)}:${framed}:${mine.map((p) => pictures.indexOf(p)).join()}`;
    if (!known.has(key)) known.set(key, reaches(geo, textX(geo, index), book, { framed, pictures: mine, around: mine.filter((p) => p.wrap), pics }));
    return known.get(key);
  };
  const single = pictures.filter((p) => (p.on || 'page') === 'page').map((p) => p.page);
  return [0, 1, 2, 3, ...single].some((i) => at(i, false) || at(i, true)) ? at : null;
}

// One side's obstacle: an empty shape floating there, `rows` wide.
function obstacle(side, rows, { height }) {
  let end = rows.length;
  while (end && !rows[end - 1]) end--;
  if (!end) return null;
  const wide = Math.max(...rows), x = (v) => `${(side === 'left' ? v : wide - v).toFixed(1)}px`, pts = [`${x(0)} 0px`], el = document.createElement('div');
  for (let j = 0; j < end; j++) if (rows[j] !== rows[j - 1] || rows[j] !== rows[j + 1]) pts.push(`${x(rows[j])} ${j * ROW}px`, `${x(rows[j])} ${(j + 1) * ROW}px`);
  pts.push(`${x(0)} ${end * ROW}px`);
  el.style.cssText = `float:${side};width:${wide}px;height:${Math.min(end * ROW, Math.floor(height)) - 2}px;shape-outside:polygon(${pts.join(',')});`;
  const at = document.createElement('div'); // (one after the other at the same height, below where the page starts)
  at.style.cssText = 'height:0;'; at.append(el);
  return at;
}

// Sets the pages one at a time, so the text on each can flow along whatever
// is in its way. Every page's text is put on a stage of its own; what doesn't
// fit there goes back for the next. The finished pages are then put back, each
// after a break, where they fall just as they did on the stage.
function pageByPage(holder, flow, { geo, book, chapters, shapes, blanks }) {
  const step = geo.textW + GAP, justified = book.justify;
  for (const p of flow.querySelectorAll(':scope > p')) p.style.textIndent = getComputedStyle(p).textIndent; // (depends on what comes before it)
  const wait = [...flow.childNodes].filter((n) => n.nodeType === 1), done = document.createDocumentFragment(), heads = new Set(chapters);
  const stage = flow.cloneNode(false);
  flow.replaceChildren();
  holder.append(stage);
  const range = document.createRange();
  const opener = () => { const d = document.createElement('div'); d.style.cssText = 'height:1px;margin:0 0 -1px;break-before:column;box-sizing:border-box;'; return d; };
  for (let i = 0; wait.length && i < 5000; i++) {
    const page = opener();
    if (book.chapter_start === 'right' && heads.has(wait[0]) && !isRight(i)) { blanks.add(i); done.append(page); continue; }
    wait[0].style.breakBefore = 'auto';
    stage.replaceChildren(page);
    const x0 = stage.getBoundingClientRect().left, col = (r) => Math.floor((r.left - x0 + 0.5) / step);
    const far = (n) => { const rs = n.getClientRects(); return rs.length ? col(rs[rs.length - 1]) : 0; };
    const near = (n) => { const rs = n.getClientRects(); return rs.length ? col(rs[0]) : 0; };
    // a page's worth, and what comes next (so a heading isn't left alone at the end)
    const fill = () => { while (wait.length && !(stage.lastChild !== page && near(stage.lastChild) > 0)) stage.append(wait.shift()); };
    fill();
    const shape = shapes(i, [...stage.children].some((n) => heads.has(n) && near(n) === 0));
    stage.style.height = `${geo.textH}px`;
    if (shape) {
      page.style.height = `${shape.top + 1}px`; page.style.paddingTop = `${shape.top}px`;
      stage.style.height = `${Math.min(geo.textH, shape.top + shape.height)}px`;
      const left = [...shape.left], right = [...shape.right], put = () => page.replaceChildren(...[['left', left], ['right', right]].map(([side, rows]) => obstacle(side, rows, shape)).filter(Boolean));
      // A large first letter floats too, and floats keep clear of each other's
      // whole box. So it is taken out, and its place added to the left side.
      const caps = [...stage.querySelectorAll('.book-cap')].filter((c) => near(c) === 0).map((c) => ({ c, w: c.getBoundingClientRect().width + parseFloat(getComputedStyle(c).marginRight), h: c.getBoundingClientRect().height + parseFloat(getComputedStyle(c).marginTop), was: c.style.cssText }));
      for (const { c } of caps) { c.style.float = 'none'; c.style.position = 'absolute'; c.closest('p').style.position = 'relative'; }
      put();
      for (const { c, w, h, was } of caps) {
        const p = c.closest('p'), y0 = stage.getBoundingClientRect().top;
        let word = c.nextSibling; while (word && !word.textContent.trim()) word = word.nextSibling;
        if (!p || !word || near(p) > 0) { c.style.cssText = was; continue; }
        range.selectNodeContents(word);
        const line = range.getClientRects()[0], lh = parseFloat(getComputedStyle(p).lineHeight), y = line.top + line.height / 2 - lh / 2 - y0;
        const a = Math.max(0, Math.floor((y - shape.top) / ROW)), b = Math.min(left.length, Math.ceil((y - shape.top + h) / ROW)), x = Math.max(0, ...left.slice(a, b));
        for (let j = a; j < b; j++) left[j] = x + w;
        c.style.left = `${x}px`; c.style.top = `${y + y0 - p.getClientRects()[0].top}px`;
        put();
      }
    }
    // where the next page starts
    const kids = [...stage.children].slice(1), k = kids.findIndex((n) => far(n) > 0);
    if (k >= 0) {
      const over = kids.slice(k), n = over[0];
      if (near(n) === 0) { // partly on this page: split at its first letter or picture on the next
        const walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (m) => (m.nodeType === 3 ? (m.data.trim() ? 1 : 3) : m.nodeName === 'IMG' || m.dataset.orn ? 1 : 3));
        const at = (m, c) => { range.setStart(m, c); range.setEnd(m, c + 1); const r = [...range.getClientRects()].find((q) => q.width > 0); return r ? col(r) : -1; };
        let cut = null;
        for (let m = walk.nextNode(); m && !cut; m = walk.nextNode()) {
          if (m.nodeType === 1) { if (near(m) > 0) cut = [m]; continue; }
          range.selectNodeContents(m);
          const rs = [...range.getClientRects()].filter((q) => q.width > 0);
          if (!rs.length || col(rs[rs.length - 1]) < 1) continue;
          let lo = 0, hi = m.data.length - 1;
          while (lo < hi) { const half = (lo + hi) >> 1; let c = half; while (c > lo && at(m, c) < 0) c--; if (at(m, c) > 0) hi = c; else lo = half + 1; }
          while (/\s/.test(m.data[lo] || '')) lo++;
          cut = [m, lo];
        }
        if (cut) {
          if (cut[1]) range.setStart(cut[0], cut[1]);
          else { let m = cut[0]; while (m.parentNode !== n && !m.previousSibling) m = m.parentNode; range.setStartBefore(m); }
          const started = range.startContainer !== n || range.startOffset > 0;
          if (started) {
            range.setEndAfter(n);
            const rest = range.extractContents().firstChild;
            rest.style.textIndent = '0'; rest.style.marginTop = '0'; rest.style.paddingTop = '0';
            const cs = getComputedStyle(n);
            if (justified && n.nodeName === 'P' && cs.textAlign === 'justify') n.style.textAlignLast = 'justify';
            n.style.marginBottom = '0';
            over[0] = rest;
          }
        }
      }
      // a title isn't left alone at the end of a page
      if (over[0] === n) for (let j = k - 1; j > 0 && (/^H[1-3]$/.test(kids[j].nodeName) || kids[j].classList.contains('book-under-title')); j--) over.unshift(kids[j]);
      if (over.length === kids.length && over[0] === kids[0]) over.shift(); // something no page can hold: it stays as it is
      over.forEach((m) => m.remove());
      wait.unshift(...over);
    }
    done.append(...stage.childNodes);
  }
  stage.remove();
  flow.append(done, ...wait);
}

// → { geo, pages: [{ items, chapter, chapterId, opens, blank, contents }], chapters: [{ page, title, id, part, label }], missing }
// An item's `role` says what it is, for its colour (see ELEMENTS in settings.js); without one it keeps its own.
// (missing: pictures that couldn't be read)
export async function layoutBook({ body, ps }) {
  const book = bookOf(ps);
  const geo = pageGeometry(ps);
  await Promise.all([fontReady(ps.font), fontReady(ps.heading_font), fontReady(book.drop_cap && book.cap_font)]);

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
    const shapes = await obstacles(geo, book);
    const { chapters: parts, contents } = dress(flow, ps, book), chapters = parts.map((c) => c.el);
    const newPage = book.chapter_start !== 'flow';
    // a part has a page to itself, and what follows the list of chapters starts afresh too
    chapters.forEach((h, i) => { if ((newPage || parts[i].part || parts[i - 1]?.part || (contents && !i)) && h !== flow.firstElementChild && !isBreak(h.previousElementSibling)) h.style.breakBefore = 'column'; });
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
    const emptyBefore = (h) => { // an empty left-hand page before a chapter
      const gap = document.createElement('div');
      gap.style.cssText = 'height:1px;break-before:column;';
      if (isBreak(h.previousElementSibling)) gap.style.breakBefore = 'auto';
      h.before(gap);
      h.style.breakBefore = 'column';
    };
    if (shapes) pageByPage(holder, flow, { geo, book, chapters, shapes, blanks });
    else if (book.chapter_start === 'right') {
      const o = base();
      const where = chapters.map((h) => pageOf(h.getClientRects()[0].left - o.left));
      let shift = 0;
      chapters.forEach((h, i) => {
        if (isRight(where[i] + shift)) return;
        emptyBefore(h);
        blanks.add(where[i] + shift);
        shift++;
      });
    }

    const o = base();
    const pages = [];
    const put = (left, top, item) => {
      const p = pageOf(left - o.left);
      while (pages.length <= p) pages.push({ items: [], chapter: '', chapterId: '', opens: false, blank: false });
      pages[p].items.push({ ...item, x: left - o.left - p * step, y: top - o.top });
      return p;
    };

    for (const el of flow.querySelectorAll('[data-orn]')) { const b = el.getBoundingClientRect(); put(b.left, b.top, { t: 'orn', id: el.dataset.orn, w: b.width, h: b.height, role: 'ornament' }); }
    for (const el of flow.querySelectorAll('[data-cap]')) { const b = el.getBoundingClientRect(); put(b.left, b.top, { t: 'cap', style: book.cap_style, text: el.dataset.cap, family: el.dataset.face, s: b.width, w: b.width, h: b.height, role: 'cap' }); }
    for (const el of flow.querySelectorAll('.book-title')) {
      const rg = document.createRange(); rg.selectNodeContents(el);
      const rs = [...rg.getClientRects()].filter((b) => b.width > 0);
      if (!rs.length) continue;
      const left = Math.min(...rs.map((b) => b.left)), top = Math.min(...rs.map((b) => b.top));
      put(left, top, { t: 'title', kind: book.title_style, w: Math.max(...rs.map((b) => b.right)) - left, h: Math.max(...rs.map((b) => b.bottom)) - top, em: parseFloat(getComputedStyle(el).fontSize), role: 'ornament' });
    }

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
    // what a word is, unless the writer gave it a colour
    const roleOf = (el) => {
      for (let e = el; e && e !== flow; e = e.parentElement) if (e.style.color) return '';
      if (el.closest('.book-cap')) return 'cap';
      if (el.closest('a')) return 'link';
      if (el.closest('.book-ornament')) return 'ornament';
      if (el.closest('.book-label')) return 'label';
      if (el.closest('.book-title') && book.title_style === 'banner') return 'paper';
      return el.closest('h1, h2, h3') ? 'heading' : 'text';
    };
    const styleOf = (el) => {
      if (!styles.has(el)) {
        const cs = getComputedStyle(el);
        const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        styles.set(el, { font, color: cs.color, role: roleOf(el), asc: fontMetrics(font).asc, size: parseFloat(cs.fontSize), under: !!el.closest('u, a'), strike: !!el.closest('s, strike, del') });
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
        if (rects[0]) put(rects[0].left, rects[0].top, { t: 'text', text: node.data.slice(from, to), font: st.font, color: st.color, role: st.role, base: st.asc, w: rects[0].width });
      };
      for (const m of node.data.matchAll(/[^\s\u00a0]+/g)) word(m.index, m.index + m[0].length);
      if (st.under || st.strike) {
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) {
          if (st.under) put(r.left, r.top + st.asc + st.size * 0.1, { t: 'rect', w: r.width, h: Math.max(0.6, st.size * 0.055), color: st.color, role: st.role });
          if (st.strike) put(r.left, r.top + st.asc - st.size * 0.28, { t: 'rect', w: r.width, h: Math.max(0.6, st.size * 0.055), color: st.color, role: st.role });
        }
      }
    }
    if (!pages.length) pages.push({ items: [], chapter: '', chapterId: '', opens: false, blank: false });

    // which chapter each page is in, for the line at the top of the page
    const starts = parts.map(({ el, ...c }) => ({ ...c, page: pageOf(el.getClientRects()[0].left - o.left) }));
    if (contents) {
      contents.rows.forEach((t, i) => {
        const rs = t.getClientRects(), b = rs[rs.length - 1], line = t.parentElement.getClientRects(), row = line[line.length - 1], st = styleOf(t);
        const p = put(b.left, b.top, { t: 'toc', to: starts[i].page, font: st.font, base: st.asc, h: b.height, w: 0, role: 'text' }), it = pages[p].items[pages[p].items.length - 1];
        it.from = it.x + b.width; it.w = row.left - o.left - p * step + geo.textW - it.x;
      });
      for (const b of [...flow.querySelectorAll('.book-contents')].flatMap((el) => [...el.getClientRects()])) { const p = pages[pageOf(b.left - o.left)]; if (p) p.contents = true; }
    }
    let chapter = { title: '', id: '' };
    pages.forEach((p, i) => {
      const here = starts.filter((s) => s.page === i);
      if (here.length) { chapter = here[here.length - 1]; p.opens = true; }
      p.chapter = chapter.title; p.chapterId = chapter.id;
      p.blank = blanks.has(i) || !p.items.length;
    });
    return { geo, pages, chapters: starts, missing };
  } finally {
    holder.remove();
  }
}
