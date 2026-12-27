import { PDFDocument, PDFHexString, rgb } from 'pdf-lib';
import { parsePage } from '@/lib/pdfDocs';
import { layoutBook } from './layout';
import { designPictures, paintPage } from './paint';
import { spreadsOf } from './settings';

const IN = 96;            // our pixels in an inch
const PT = 72 / 96;       // points in one of them
const SLUG = 0.3 * IN;    // room around the page for crop marks

// A written document as PDF bytes, one PDF page per page, at print sharpness.
//   spreads: facing pages together on one sheet (for looking, not for printers)
//   bleed:   inches of background past the edge, cut off by the printer
//   marks:   crop marks showing where to cut
export async function bookPdf(doc, { dpi = 300, bleed = 0, marks = false, spreads = false, onProgress = () => {} } = {}) {
  const ps = parsePage(doc.page_settings);
  const layout = await layoutBook({ body: doc.body, ps });
  const pics = await designPictures(ps);
  const { W, H } = layout.geo;
  const over = spreads ? 0 : bleed * IN;
  const edge = over + (marks && !spreads ? SLUG : 0);
  const sheets = spreads ? spreadsOf(layout.pages.length) : layout.pages.map((_, i) => [i]);
  const sheetW = (spreads ? W * 2 : W) + edge * 2, sheetH = H + edge * 2;

  const pdf = await PDFDocument.create();
  pdf.setTitle(doc.title || 'Document');
  const canvas = document.createElement('canvas');
  // what's drawn as a picture: the page and its bleed (crop marks are drawn as real lines)
  const areaW = (spreads ? W * 2 : W) + over * 2, areaH = H + over * 2;
  const scale = dpi / IN;
  canvas.width = Math.round(areaW * scale); canvas.height = Math.round(areaH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('These pages are too large to draw at this quality. Choose the standard print quality.');
  for (let s = 0; s < sheets.length; s++) {
    onProgress(s + 1, sheets.length);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    sheets[s].forEach((index, slot) => {
      if (index === null) return;
      ctx.setTransform(canvas.width / areaW, 0, 0, canvas.height / areaH, 0, 0);
      ctx.translate(over + slot * W, over);
      paintPage(ctx, { layout, ps, title: doc.title || '', index, pics, bleed: over });
    });
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.95));
    if (!blob) throw new Error('These pages are too large to draw at this quality. Choose the standard print quality.');
    const jpg = await pdf.embedJpg(await blob.arrayBuffer());
    const page = pdf.addPage([sheetW * PT, sheetH * PT]);
    const slug = (edge - over) * PT;
    page.drawImage(jpg, { x: slug, y: slug, width: areaW * PT, height: areaH * PT });
    if (!spreads) {
      const e = edge * PT;
      page.setTrimBox(e, e, W * PT, H * PT);
      page.setBleedBox(slug, slug, areaW * PT, areaH * PT);
      if (marks) {
        const len = SLUG * PT * 0.75, xs = [e, e + W * PT], ys = [e, e + H * PT];
        const line = (x1, y1, x2, y2) => page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.4, color: rgb(0, 0, 0) });
        for (const x of xs) { line(x, 0, x, len); line(x, sheetH * PT, x, sheetH * PT - len); }
        for (const y of ys) { line(0, y, len, y); line(sheetW * PT, y, sheetW * PT - len, y); }
      }
    }
    await new Promise((r) => setTimeout(r)); // let the page breathe between sheets
  }
  canvas.width = 0;
  if (layout.chapters.length) addOutline(pdf, layout.chapters, (page) => sheets.findIndex((s) => s.includes(page)));
  return pdf.save();
}

// The chapters in the PDF reader's own sidebar; those of a part go under it.
function addOutline(pdf, chapters, sheetOf) {
  const { context } = pdf, root = context.nextRef(), top = [];
  let part = null;
  for (const c of chapters) {
    const it = { ref: context.nextRef(), kids: [], title: c.label ? `${c.label}${/\s/.test(c.label) ? ':' : '.'} ${c.title}` : c.title, page: pdf.getPage(Math.max(0, sheetOf(c.page))).ref };
    if (c.part) part = it;
    (part && !c.part ? part.kids : top).push(it);
  }
  const put = (list, parent) => list.forEach((it, i) => {
    context.assign(it.ref, context.obj({ Title: PDFHexString.fromText(it.title), Parent: parent, Dest: [it.page, 'Fit'],
      ...(i ? { Prev: list[i - 1].ref } : {}), ...(i < list.length - 1 ? { Next: list[i + 1].ref } : {}),
      ...(it.kids.length ? { First: it.kids[0].ref, Last: it.kids[it.kids.length - 1].ref, Count: it.kids.length } : {}) }));
    put(it.kids, it.ref);
  });
  put(top, root);
  context.assign(root, context.obj({ Type: 'Outlines', First: top[0].ref, Last: top[top.length - 1].ref, Count: chapters.length }));
  pdf.catalog.set(context.obj('Outlines'), root);
}
