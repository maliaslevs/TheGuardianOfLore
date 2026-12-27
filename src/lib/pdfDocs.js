import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { PDFDocument, StandardFonts, rgb, degrees, LineCapStyle } from 'pdf-lib';
import { base44 } from '@/api/base44Client';
import { createDoc, deleteParts, isStored, saveDoc } from '@/lib/longText';

// PDFs on a planet: uploading them, showing their pages, changing pages
// (rotate, delete, reorder, add pages from another PDF) and drawing on them.
//
// Highlights, drawings and text notes ("annotations") are kept separately from
// the file, as JSON on the Document record, in 0–1 coordinates of the page as
// it is shown (rotation included):
//   { id, page, type: 'highlight', x, y, w, h, color }
//   { id, page, type: 'ink', points: [[x, y], …], color, width }   width: share of page width
//   { id, page, type: 'text', x, y, text, color, size }             size: share of page width
// They can be baked into a downloaded copy with exportWithAnnotations.

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export const Doc = base44.entities.Document;
export const DocLink = base44.entities.DocumentLink;

export const newId = () => Math.random().toString(36).slice(2, 10);
export const parseAnnotations = (s) => { try { const a = s ? JSON.parse(s) : []; return Array.isArray(a) ? a : []; } catch { return []; } };

export async function fetchBytes(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Couldn't download the PDF (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

// pdf.js takes ownership of the buffer it's given, so it always gets a copy.
export const openPdf = (bytes) => pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;

// All the words in a PDF (for the Lore Librarian), page by page.
export async function pdfText(pdf, maxChars = 5000000) {
  let out = '';
  for (let i = 1; i <= pdf.numPages && out.length < maxChars; i++) {
    const tc = await (await pdf.getPage(i)).getTextContent();
    out += `\n[page ${i}]\n${tc.items.map((it) => it.str + (it.hasEOL ? '\n' : ' ')).join('')}`;
  }
  return out.trim().slice(0, maxChars) || ' ';
}
const textOf = async (pdf) => { try { return await pdfText(pdf); } catch { return ''; } };

// A JPEG of page 1 (about 360px wide), as a Blob.
export async function firstPageImage(pdf, width = 360) {
  const page = await pdf.getPage(1);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: width / base.width });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
}

const upload = async (blob, name) => (await base44.integrations.Core.UploadFile({ file: new File([blob], name, { type: blob.type }) })).file_url;

const thumbFor = async (pdf, title) => {
  try {
    const blob = await firstPageImage(pdf);
    return blob ? await upload(blob, `${title || 'document'}-page1.jpg`) : '';
  } catch { return ''; }
};

const isPdf = (file) => file && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name || ''));

// Uploads a PDF file and creates its Document. Returns the record.
export async function uploadPdf(file, { worldId, universeId, folderId = '' }) {
  if (!isPdf(file)) throw new Error(`${file?.name || 'That file'} isn't a PDF`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdf = await openPdf(bytes);
  const title = (file.name || 'Document').replace(/\.pdf$/i, '');
  const { file_url } = await base44.integrations.Core.UploadFile({ file });
  const thumbnail_url = await thumbFor(pdf, title);
  const text_content = await textOf(pdf);
  const rec = await createDoc({
    world_id: worldId, universe_id: universeId || '', folder_id: folderId || '', kind: 'pdf', title, file_url, original_url: file_url, thumbnail_url,
    file_name: file.name || '', size: file.size || 0, page_count: pdf.numPages, annotations: '[]', text_content,
  });
  pdf.destroy();
  return rec;
}

// Saves changed PDF bytes as the document's new version (with a new thumbnail).
export async function saveVersion(doc, bytes, annotations) {
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const file_url = await upload(blob, `${doc.title || 'document'}.pdf`);
  const pdf = await openPdf(bytes);
  const thumbnail_url = await thumbFor(pdf, doc.title);
  const patch = { file_url, thumbnail_url: thumbnail_url || doc.thumbnail_url || '', page_count: pdf.numPages, size: bytes.length, annotations: JSON.stringify(annotations), text_content: await textOf(pdf) };
  pdf.destroy();
  await saveDoc(doc.id, patch);
  return { ...doc, ...patch };
}

// Goes back to the file as first uploaded, keeping notes on pages that still exist.
export async function restoreOriginal(doc, annotations) {
  const bytes = await fetchBytes(doc.original_url);
  const pdf = await openPdf(bytes);
  const keep = annotations.filter((a) => a.page < pdf.numPages);
  const thumbnail_url = await thumbFor(pdf, doc.title);
  const patch = { file_url: doc.original_url, thumbnail_url: thumbnail_url || doc.thumbnail_url || '', page_count: pdf.numPages, size: bytes.length, annotations: JSON.stringify(keep), text_content: await textOf(pdf) };
  pdf.destroy();
  await saveDoc(doc.id, patch);
  return { doc: { ...doc, ...patch }, bytes, annotations: keep };
}

const loadLib = async (bytes) => {
  try {
    return await PDFDocument.load(bytes);
  } catch (err) {
    if (/encrypt/i.test(String(err?.message))) throw new Error('This PDF is locked, so its pages can’t be changed. You can still highlight and write on it.');
    throw err;
  }
};

// ── Page changes. Each returns { bytes, annotations } with notes moved to match. ──

// Turns a shown point a quarter turn clockwise (as the page itself turns).
const turn = ([x, y], quarters) => {
  let p = [x, y];
  for (let i = 0; i < ((quarters % 4) + 4) % 4; i++) p = [1 - p[1], p[0]];
  return p;
};
// `aspect` is the shown page's width ÷ height before turning; sizes are shares
// of the page width, so on a quarter turn they're rescaled to stay the same size.
function turnAnnotation(a, quarters, aspect) {
  const k = quarters % 2 ? aspect : 1;
  if (a.type === 'ink') return { ...a, points: a.points.map((p) => turn(p, quarters)), width: (a.width || 0.004) * k };
  if (a.type === 'highlight') {
    const c1 = turn([a.x, a.y], quarters), c2 = turn([a.x + a.w, a.y + a.h], quarters);
    return { ...a, x: Math.min(c1[0], c2[0]), y: Math.min(c1[1], c2[1]), w: Math.abs(c1[0] - c2[0]), h: Math.abs(c1[1] - c2[1]) };
  }
  // text stays upright: move its corner, keep its size, and keep it on the page
  const size = (a.size || 0.02) * k;
  const longest = Math.max(1, ...String(a.text || '').split('\n').map((l) => l.length));
  const [x, y] = turn([a.x, a.y], quarters);
  return { ...a, size, x: Math.max(0, Math.min(x, 1 - longest * size * 0.55)), y: Math.min(y, 0.97) };
}

export async function rotatePage(bytes, annotations, index, quarters) {
  const lib = await loadLib(bytes);
  const page = lib.getPage(index);
  const was = (((page.getRotation().angle % 360) + 360) % 360);
  const { width, height } = page.getSize();
  const aspect = was % 180 ? height / width : width / height;
  page.setRotation(degrees((((was + quarters * 90) % 360) + 360) % 360));
  return { bytes: await lib.save(), annotations: annotations.map((a) => (a.page === index ? turnAnnotation(a, quarters, aspect) : a)) };
}

export async function deletePage(bytes, annotations, index) {
  const lib = await loadLib(bytes);
  if (lib.getPageCount() <= 1) throw new Error('A PDF needs at least one page.');
  lib.removePage(index);
  return {
    bytes: await lib.save(),
    annotations: annotations.filter((a) => a.page !== index).map((a) => (a.page > index ? { ...a, page: a.page - 1 } : a)),
  };
}

export async function movePage(bytes, annotations, from, to) {
  const lib = await loadLib(bytes);
  const count = lib.getPageCount();
  if (to < 0 || to >= count || from === to) return { bytes, annotations };
  const [copy] = await lib.copyPages(lib, [from]);
  lib.removePage(from);
  lib.insertPage(to, copy);
  // new position of each old page
  const order = [...Array(count).keys()];
  order.splice(to, 0, order.splice(from, 1)[0]);
  const where = Object.fromEntries(order.map((old, i) => [old, i]));
  return { bytes: await lib.save(), annotations: annotations.map((a) => ({ ...a, page: where[a.page] })) };
}

// Adds all the pages of another PDF after page `after` (−1 = at the start).
export async function insertPdf(bytes, annotations, otherFile, after) {
  if (!isPdf(otherFile)) throw new Error(`${otherFile?.name || 'That file'} isn't a PDF`);
  const lib = await loadLib(bytes);
  const other = await loadLib(new Uint8Array(await otherFile.arrayBuffer()));
  const pages = await lib.copyPages(other, other.getPageIndices());
  pages.forEach((p, i) => lib.insertPage(after + 1 + i, p));
  return {
    bytes: await lib.save(),
    annotations: annotations.map((a) => (a.page > after ? { ...a, page: a.page + pages.length } : a)),
  };
}

// ── A copy with the highlights, drawings and notes drawn into the pages. ──

const hexRgb = (h) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(h || '');
  const n = m ? parseInt(m[1], 16) : 0xffd43b;
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
// Only characters the built-in PDF font can draw.
const plain = (s) => String(s || '').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');

export async function exportWithAnnotations(bytes, annotations) {
  const lib = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await lib.embedFont(StandardFonts.Helvetica);
  lib.getPages().forEach((page, index) => {
    const notes = annotations.filter((a) => a.page === index);
    if (!notes.length) return;
    const r = (((page.getRotation().angle % 360) + 360) % 360);
    const box = page.getMediaBox();
    const W = box.width, H = box.height, ox = box.x, oy = box.y;
    const shownW = r % 180 ? H : W, shownH = r % 180 ? W : H;
    // shown (0–1, from the top left) → PDF page units
    const at = (u, v) => {
      if (r === 90) return { x: ox + v * W, y: oy + u * H };
      if (r === 180) return { x: ox + W - u * W, y: oy + v * H };
      if (r === 270) return { x: ox + W - v * W, y: oy + H - u * H };
      return { x: ox + u * W, y: oy + H - v * H };
    };
    for (const a of notes) {
      const color = hexRgb(a.color);
      if (a.type === 'highlight') {
        const p1 = at(a.x, a.y), p2 = at(a.x + a.w, a.y + a.h);
        page.drawRectangle({ x: Math.min(p1.x, p2.x), y: Math.min(p1.y, p2.y), width: Math.abs(p2.x - p1.x), height: Math.abs(p2.y - p1.y), color, opacity: 0.35 });
      } else if (a.type === 'ink') {
        const thickness = Math.max(0.5, (a.width || 0.004) * shownW);
        for (let i = 1; i < a.points.length; i++) {
          page.drawLine({ start: at(...a.points[i - 1]), end: at(...a.points[i]), thickness, color, lineCap: LineCapStyle.Round });
        }
      } else if (a.type === 'text') {
        const size = (a.size || 0.02) * shownW;
        plain(a.text).split('\n').forEach((line, i) => {
          const base = at(a.x, a.y + (size * (0.9 + i * 1.25)) / shownH);
          page.drawText(line, { x: base.x, y: base.y, size, font, color, rotate: degrees(r) });
        });
      }
    }
  });
  return lib.save();
}

export function downloadBytes(bytes, name) {
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name.endsWith('.pdf') ? name : `${name}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ── Links between PDFs and lore cards, events and maps ──

export const TARGET_LABEL = { lore: 'Lore card', event: 'Event', map: 'Map' };

export async function linkDocument(doc, targetType, targetId) {
  const existing = await DocLink.filter({ document_id: doc.id, target_id: targetId });
  if (existing.length) return existing[0];
  return DocLink.create({ document_id: doc.id, world_id: doc.world_id || '', universe_id: doc.universe_id || '', target_type: targetType, target_id: targetId });
}

// Deletes a document with its links and its cards on boards.
export async function deleteDocument(doc) {
  await Promise.all([
    Doc.delete(doc.id),
    deleteParts(doc.id),
    DocLink.deleteMany({ document_id: doc.id }).catch(() => {}),
    base44.entities.TimelineBoardCard.deleteMany({ document_id: doc.id }).catch(() => {}),
  ]);
}

export const formatSize = (n) => (!n ? '' : n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

// ── New documents made in the app ──

// Page sizes in PDF points (1/72 inch).
export const PAGE_SIZES = [
  { id: 'letter', label: 'Letter (8.5 × 11 in)', w: 612, h: 792 },
  { id: 'a4', label: 'A4', w: 595.28, h: 841.89 },
  { id: 'a5', label: 'A5', w: 419.53, h: 595.28 },
  { id: 'legal', label: 'Legal (8.5 × 14 in)', w: 612, h: 1008 },
  { id: 'book', label: 'Book (6 × 9 in)', w: 432, h: 648 },
  { id: 'book-5x8', label: 'Paperback (5 × 8 in)', w: 360, h: 576 },
  { id: 'book-55x85', label: 'Digest (5.5 × 8.5 in)', w: 396, h: 612 },
  { id: 'book-7x10', label: 'Large book (7 × 10 in)', w: 504, h: 720 },
  { id: 'book-8x10', label: 'Picture book (8 × 10 in)', w: 576, h: 720 },
  { id: 'book-85sq', label: 'Square book (8.5 × 8.5 in)', w: 612, h: 612 },
];
export const PAPERS = [['plain', 'Plain'], ['lined', 'Lined'], ['grid', 'Grid'], ['dotted', 'Dotted']];
export const pageSize = (id, landscape) => {
  const p = PAGE_SIZES.find((x) => x.id === id) || PAGE_SIZES[0];
  return landscape ? { w: p.h, h: p.w } : { w: p.w, h: p.h };
};

// A new PDF of empty pages (plain, lined, grid or dotted paper), saved to Documents.
export async function createBlankPdf({ title, size = 'letter', landscape = false, pages = 1, paper = 'plain', worldId, universeId, folderId = '' }) {
  const lib = await PDFDocument.create();
  lib.setTitle(title || 'Untitled');
  const { w, h } = pageSize(size, landscape);
  const ink = rgb(0.72, 0.8, 0.92);
  for (let i = 0; i < Math.max(1, Math.min(200, pages)); i++) {
    const page = lib.addPage([w, h]);
    if (paper === 'lined') {
      for (let y = h - 72; y > 36; y -= 24) page.drawLine({ start: { x: 36, y }, end: { x: w - 36, y }, thickness: 0.6, color: ink });
      page.drawLine({ start: { x: 72, y: 24 }, end: { x: 72, y: h - 24 }, thickness: 0.8, color: rgb(0.93, 0.6, 0.6) });
    } else if (paper === 'grid') {
      for (let x = 18; x < w; x += 18) page.drawLine({ start: { x, y: 0 }, end: { x, y: h }, thickness: 0.4, color: ink });
      for (let y = 18; y < h; y += 18) page.drawLine({ start: { x: 0, y }, end: { x: w, y }, thickness: 0.4, color: ink });
    } else if (paper === 'dotted') {
      for (let x = 18; x < w; x += 18) for (let y = 18; y < h; y += 18) page.drawCircle({ x, y, size: 0.7, color: rgb(0.6, 0.66, 0.75) });
    }
  }
  const bytes = await lib.save();
  const name = `${(title || 'Untitled').trim() || 'Untitled'}.pdf`;
  return uploadPdf(new File([bytes], name, { type: 'application/pdf' }), { worldId, universeId, folderId });
}

export const DEFAULT_PAGE = { size: 'letter', landscape: false, margin: 1, font: 'Georgia, "Times New Roman", serif', heading_font: '', font_size: 12, line_height: 1.5 };
export const parsePage = (s) => { try { return { ...DEFAULT_PAGE, ...(s ? JSON.parse(s) : {}) }; } catch { return { ...DEFAULT_PAGE }; } };

export function createWrittenDoc({ title, worldId, universeId, folderId = '', page = {}, body = '' }) {
  return createDoc({
    world_id: worldId, universe_id: universeId || '', folder_id: folderId || '', kind: 'written', title: title || 'Untitled', body,
    page_settings: JSON.stringify({ ...DEFAULT_PAGE, ...page }), page_count: 1, annotations: '[]',
  });
}

// Plain text of a written document, for previews.
export function docSnippet(doc, n = 220) {
  if (!doc?.body) return '';
  if (isStored(doc.body)) return (doc.text_content || '').trim().slice(0, n); // a long one keeps its first words there
  const d = document.createElement('div');
  d.innerHTML = doc.body.replace(/<\/(p|h[1-6]|li|blockquote)>/g, '$& ');
  return (d.textContent || '').replace(/\s+/g, ' ').trim().slice(0, n);
}

// Turns a written document into PDF bytes, laid out on its pages exactly as
// the Pages view shows them (see lib/book). Options: dpi, bleed, marks, spreads.
export async function writtenToPdf(doc, options) {
  const { bookPdf } = await import('@/lib/book/exportPdf');
  return bookPdf(doc, options);
}

// A–Z by title, ignoring case and putting "Chapter 2" before "Chapter 10".
export const byTitle = (a, b) => (a.title || 'Untitled').localeCompare(b.title || 'Untitled', undefined, { sensitivity: 'base', numeric: true });