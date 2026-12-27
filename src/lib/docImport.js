import { base44 } from '@/api/base44Client';
import { uploadPdf, createWrittenDoc, Doc } from '@/lib/pdfDocs';

// Bringing files into Documents: PDFs as they are; Word (.docx) and Apple
// Pages files become written documents you can edit, with the original file
// kept so it can be downloaded again. Excel and CSV files become spreadsheets.

export const SHEETS = '.xlsx,.xlsm,.csv,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/tab-separated-values';
export const ACCEPT = `${SHEETS},.xls,.ods,.numbers,.pdf,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.doc,application/msword,.pages`;
const ext = (f) => (f?.name || '').toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] || '';
const baseName = (f) => (f.name || 'Document').replace(/\.[^.]+$/, '');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const uploadBlob = async (blob, name) => (await base44.integrations.Core.UploadFile({ file: new File([blob], name, { type: blob.type || 'application/octet-stream' }) })).file_url;

export async function importFile(file, { worldId, universeId, folderId = '' }) {
  const kind = ext(file);
  if (kind === 'pdf' || file.type === 'application/pdf') return uploadPdf(file, { worldId, universeId, folderId });
  if (kind === 'docx') return importWord(file, { worldId, universeId, folderId });
  if (kind === 'pages') return importPages(file, { worldId, universeId, folderId });
  if (/^(xlsx|xlsm|csv|tsv)$/.test(kind)) return (await import('@/lib/sheets/sheetDocs')).importSheet(file, { worldId, universeId, folderId });
  if (kind === 'xls') throw new Error('Older Excel files (.xls) can’t be read. In Excel, choose File › Save As › Excel Workbook (.xlsx), then upload that.');
  if (kind === 'numbers') throw new Error('In Numbers, choose File › Export To › Excel, then upload that file.');
  if (kind === 'ods') throw new Error('In LibreOffice, choose File › Save As › Excel (.xlsx), then upload that file.');
  if (kind === 'doc') throw new Error('Older Word files (.doc) can’t be read. In Word, choose File › Save As › Word Document (.docx), then upload that.');
  throw new Error('Only PDF, Word (.docx), Pages, Excel (.xlsx) and CSV files can be added.');
}

// Keeps the original upload on the new written document.
async function keepOriginal(rec, file) {
  try {
    const url = await uploadBlob(file, file.name);
    await Doc.update(rec.id, { original_url: url, file_name: file.name, size: file.size || 0 });
    return { ...rec, original_url: url, file_name: file.name, size: file.size || 0 };
  } catch { return rec; }
}

// ── Word ──
async function importWord(file, opts) {
  const mammoth = (await import('mammoth')).default;
  const arrayBuffer = await file.arrayBuffer();
  const { value } = await mammoth.convertToHtml({ arrayBuffer }, {
    convertImage: mammoth.images.imgElement(async (image) => {
      const b64 = await image.read('base64');
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const type = image.contentType || 'image/png';
      return { src: await uploadBlob(new Blob([bytes], { type }), `picture.${type.split('/')[1] || 'png'}`) };
    }),
  });
  const rec = await createWrittenDoc({ title: baseName(file), worldId: opts.worldId, universeId: opts.universeId, folderId: opts.folderId, body: value || '<p><br></p>' });
  return keepOriginal(rec, file);
}

// ── Pages ──
// A .pages file is a zip. Its words live in Index/Document.iwa, made of
// Snappy-compressed chunks of protobuf messages; the document's body text is
// its longest text string. Some files also carry a preview PDF or picture.
async function importPages(file, opts) {
  const JSZip = (await import('jszip')).default;
  let zip;
  try { zip = await JSZip.loadAsync(await file.arrayBuffer()); } catch {
    throw new Error('This Pages file couldn’t be opened. In Pages, choose File › Export To › Word (or PDF), then upload that.');
  }
  const find = (re) => Object.keys(zip.files).find((n) => re.test(n));
  const title = baseName(file);

  let text = '';
  const iwa = find(/(^|\/)Index\/Document\.iwa$/i);
  if (iwa) {
    try { text = pagesBodyText(await zip.file(iwa).async('uint8array')); } catch (err) { console.warn('Pages text', err); }
  }
  if (text) {
    const body = text.split(/\r\n|[\n\r\u2028\u2029]/).map((p) => `<p>${p.trim() ? esc(p) : '<br>'}</p>`).join('');
    const rec = await createWrittenDoc({ title, ...opts, body });
    return keepOriginal(rec, file);
  }
  const pdfName = find(/(^|\/)QuickLook\/Preview\.pdf$/i);
  if (pdfName) {
    const bytes = await zip.file(pdfName).async('uint8array');
    return uploadPdf(new File([bytes], `${title}.pdf`, { type: 'application/pdf' }), opts);
  }
  const jpg = find(/(^|\/)preview\.jpg$/i) || find(/(^|\/)QuickLook\/Thumbnail\.jpg$/i);
  if (jpg) {
    const url = await uploadBlob(new Blob([await zip.file(jpg).async('uint8array')], { type: 'image/jpeg' }), `${title}-preview.jpg`);
    const body = `<p><em>The words in this Pages file couldn’t be read, so here is the preview picture it came with. To edit it here, open it in Pages, choose File › Export To › Word, and upload that.</em></p><p><img src="${url}"></p>`;
    const rec = await createWrittenDoc({ title, ...opts, body });
    return keepOriginal(rec, file);
  }
  throw new Error('No text was found in this Pages file. In Pages, choose File › Export To › Word (or PDF), then upload that.');
}

// Raw Snappy decompression (as used inside .iwa chunks).
export function snappyDecompress(src) {
  let pos = 0;
  let len = 0, shift = 0;
  for (;;) { const b = src[pos++]; len |= (b & 0x7f) << shift; if (b < 0x80) break; shift += 7; }
  const out = new Uint8Array(len);
  let op = 0;
  while (pos < src.length && op < len) {
    const tag = src[pos++];
    const type = tag & 3;
    if (type === 0) {
      let n = tag >> 2;
      if (n >= 60) { const bytes = n - 59; n = 0; for (let i = 0; i < bytes; i++) n |= src[pos++] << (8 * i); }
      n += 1;
      out.set(src.subarray(pos, pos + n), op);
      pos += n; op += n;
      continue;
    }
    let n, off;
    if (type === 1) { n = ((tag >> 2) & 7) + 4; off = ((tag >> 5) << 8) | src[pos++]; }
    else if (type === 2) { n = (tag >> 2) + 1; off = src[pos] | (src[pos + 1] << 8); pos += 2; }
    else { n = (tag >> 2) + 1; off = (src[pos] | (src[pos + 1] << 8) | (src[pos + 2] << 16) | (src[pos + 3] << 24)) >>> 0; pos += 4; }
    for (let i = 0; i < n; i++, op++) out[op] = out[op - off];
  }
  return out.subarray(0, op);
}

// An .iwa file: chunks of [0x00][3-byte length][snappy data].
export function iwaDecompress(bytes) {
  const parts = [];
  let p = 0;
  while (p + 4 <= bytes.length) {
    const n = bytes[p + 1] | (bytes[p + 2] << 8) | (bytes[p + 3] << 16);
    const chunk = bytes.subarray(p + 4, p + 4 + n);
    parts.push(bytes[p] === 0 ? snappyDecompress(chunk) : chunk);
    p += 4 + n;
  }
  const out = new Uint8Array(parts.reduce((s, x) => s + x.length, 0));
  let o = 0;
  for (const x of parts) { out.set(x, o); o += x.length; }
  return out;
}

const utf8 = new TextDecoder('utf-8', { fatal: true });
// Every readable string inside protobuf data, looking inside nested messages too.
function protoStrings(buf, out, depth = 0) {
  let p = 0;
  const varint = () => { let v = 0, s = 0, b; do { b = buf[p++]; v += (b & 0x7f) * 2 ** s; s += 7; } while (b >= 0x80 && p < buf.length); return v; };
  while (p < buf.length) {
    const key = varint();
    const wire = key % 8;
    if (key === 0) return false;
    if (wire === 0) varint();
    else if (wire === 1) p += 8;
    else if (wire === 5) p += 4;
    else if (wire === 2) {
      const n = varint();
      if (n < 0 || p + n > buf.length) return false;
      const sub = buf.subarray(p, p + n);
      p += n;
      // a nested message, or else (if it reads as text) a string
      if (!(depth < 12 && n > 1 && protoStrings(sub, out, depth + 1))) {
        try { const s = utf8.decode(sub); if (/\p{L}/u.test(s) && !/[\u0000-\u0008\u000e-\u001f]/.test(s)) out.push(s); } catch { /* not text */ }
      }
    } else return false;
  }
  return p === buf.length;
}

// The body text of a Pages document (its longest text), or ''.
export function pagesBodyText(iwaBytes) {
  const data = iwaDecompress(iwaBytes);
  // the data is a run of [varint length][ArchiveInfo][message payloads…]; reading
  // it all as one stream of fields finds the same strings
  const strings = [];
  let p = 0;
  while (p < data.length) {
    let len = 0, s = 0, b;
    do { b = data[p++]; len += (b & 0x7f) * 2 ** s; s += 7; } while (b >= 0x80 && p < data.length);
    const info = data.subarray(p, p + len);
    p += len;
    // ArchiveInfo lists the length of each message that follows (field 2 → MessageInfo, field 3 = length)
    const lengths = [];
    const msgInfos = [];
    protoFields(info, (field, wire, val) => { if (field === 2 && wire === 2) msgInfos.push(val); });
    for (const mi of msgInfos) protoFields(mi, (field, wire, val) => { if (field === 3 && wire === 0) lengths.push(val); });
    if (!lengths.length) break;
    for (const n of lengths) { protoStrings(data.subarray(p, p + n), strings); p += n; }
  }
  const best = strings.map((t) => t.replace(/\uFFFC/g, '')).sort((a, c) => c.length - a.length)[0] || '';
  return best.trim().length >= 2 ? best : '';
}

function protoFields(buf, cb) {
  let p = 0;
  const varint = () => { let v = 0, s = 0, b; do { b = buf[p++]; v += (b & 0x7f) * 2 ** s; s += 7; } while (b >= 0x80 && p < buf.length); return v; };
  while (p < buf.length) {
    const key = varint();
    const field = Math.floor(key / 8), wire = key % 8;
    if (wire === 0) cb(field, wire, varint());
    else if (wire === 1) p += 8;
    else if (wire === 5) p += 4;
    else if (wire === 2) { const n = varint(); cb(field, wire, buf.subarray(p, p + n)); p += n; }
    else return;
  }
}
