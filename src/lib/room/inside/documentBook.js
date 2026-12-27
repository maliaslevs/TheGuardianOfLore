import { readLong } from '@/lib/longText';
import { openPdf, fetchBytes, parsePage } from '@/lib/pdfDocs';
import { layoutBook } from '@/lib/book/layout';
import { bookOf } from '@/lib/book/settings';
import { designPictures, paintPage } from '@/lib/book/paint';

// A document from the shelf as a book: written ones exactly as they would be
// printed, PDFs page by page. (Spreadsheets open in their own page.)
const sharp = () => Math.min(3, (window.devicePixelRatio || 1) * 1.15);
export const canRead = (doc) => !!doc && doc.kind !== 'sheet' && (doc.kind === 'written' || !!doc.file_url);

export async function documentBook(doc, series = '') {
  const base = { id: `document:${doc.id}`, title: doc.title || 'Untitled', over: series, colour: /^#[0-9a-f]{6}$/i.test(doc.color || '') ? doc.color : null, head: false, page: `/world/${doc.world_id}/documents/${doc.id}`, editable: doc.kind === 'written' };
  return { ...base, ...(doc.kind === 'written' ? await written(doc) : await printed(doc)) };
}

async function written(doc) {
  const ps = parsePage(doc.page_settings), body = await readLong(doc, 'body'), [layout, pics] = await Promise.all([layoutBook({ body, ps }), designPictures(ps)]), { W, H } = layout.geo, v = `${doc.updated_date || ''}`, look = bookOf(ps), bare = (!look.paper || /^#f{6}$/i.test(look.paper)) && !look.bg_url && !look.paper_look && !Object.values(look.tints || {}).some((t) => t?.paper); // bare: no paper of its own, so it is printed on the book's
  const said = (i) => layout.pages[i].items.filter((x) => x.t === 'text' || x.t === 'cap').map((x) => x.text).join(' ');
  const items = layout.pages.map((p, i) => ({ key: `p${i}`, title: p.opens && p.chapter ? p.chapter : `Page ${i + 1}`, page: i + 1, version: v, bare, say: () => said(i), paint: (c, S) => { const k = (S.W * sharp()) / W; c.width = Math.round(W * k); c.height = Math.round(H * k); const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); paintPage(x, { layout, ps, title: doc.title, index: i, pics }); } }));
  return { aspect: W / H, items, toc: layout.pages.flatMap((p, i) => (p.opens && p.chapter ? [{ key: `p${i}`, title: p.chapter, level: 0, page: i + 1 }] : [])), note: `${items.length} page${items.length === 1 ? '' : 's'}` };
}

async function printed(doc) {
  const pdf = await openPdf(await fetchBytes(doc.file_url)), first = (await pdf.getPage(1)).getViewport({ scale: 1 }), aspect = first.width / first.height, words = [];
  const paint = (n) => async (c, S, wanted) => {
    const page = await pdf.getPage(n), one = page.getViewport({ scale: 1 }), k = Math.min(S.W / one.width, S.H / one.height) * sharp(), view = page.getViewport({ scale: k }), sheet = document.createElement('canvas'); if (!wanted()) return;
    sheet.width = Math.round(S.W * sharp()); sheet.height = Math.round(S.H * sharp()); const x = sheet.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, sheet.width, sheet.height);
    await page.render({ canvasContext: x, viewport: view, transform: [1, 0, 0, 1, (sheet.width - view.width) / 2, (sheet.height - view.height) / 2] }).promise; if (!wanted()) return;
    c.width = sheet.width; c.height = sheet.height; c.getContext('2d').drawImage(sheet, 0, 0); words[n - 1] = words[n - 1] ?? (await page.getTextContent().then((t) => t.items.map((i) => i.str).join(' ')).catch(() => ''));
  };
  const items = Array.from({ length: pdf.numPages }, (_, i) => ({ key: `p${i}`, title: `Page ${i + 1}`, page: i + 1, version: doc.updated_date, bare: true, say: () => words[i] || '', paint: paint(i + 1) })), toc = [];
  try { // the chapters it lists for itself
    const walk = async (list, level) => { for (const o of list.slice(0, 300)) { const dest = typeof o.dest === 'string' ? await pdf.getDestination(o.dest) : o.dest, i = dest ? await pdf.getPageIndex(dest[0]).catch(() => -1) : -1; if (i >= 0 && o.title?.trim()) toc.push({ key: `p${i}`, title: o.title.trim(), level, page: i + 1 }); if (o.items?.length && level < 1) await walk(o.items, 1); } };
    await walk((await pdf.getOutline()) || [], 0);
  } catch (err) { console.warn('No list of chapters', err); }
  // its words are read a little later, so they can be searched
  setTimeout(async () => { try { for (let n = 1; n <= Math.min(pdf.numPages, 800); n++) if (words[n - 1] === undefined) words[n - 1] = (await (await pdf.getPage(n)).getTextContent()).items.map((i) => i.str).join(' '); } catch { /* closed meanwhile */ } }, 1500);
  return { aspect, items, toc, note: `${items.length} page${items.length === 1 ? '' : 's'}`, close: () => pdf.destroy?.() };
}
