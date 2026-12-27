import { base44 } from '@/api/base44Client';
import { newWorkbook, parseWorkbook, previewOf, serialize, workbookText } from '@/lib/sheets/workbook';
import { createDoc, readLong, saveDoc } from '@/lib/longText';
import { decodeText, sheetFromText } from '@/lib/sheets/csv';

// Spreadsheets in Documents (kind "sheet"). The cells are JSON in sheet_data,
// zipped or split up when long (see lib/longText). text_content only holds the
// first words: the Librarian reads the cells themselves (sheetText).
// page_settings holds the font and the few cells shown on its card; page_count
// is the number of sheets.

const WORDS = 4000; // characters
const upload = async (blob, name) => (await base44.integrations.Core.UploadFile({ file: new File([blob], name, { type: blob.type || 'application/octet-stream' }) })).file_url;

export const DEFAULT_LOOK = { font: '', size: 10 };
export const parseLook = (s) => { try { return { ...DEFAULT_LOOK, ...(s ? JSON.parse(s) : {}) }; } catch { return { ...DEFAULT_LOOK }; } };

const fields = (wb, look) => ({
  sheet_data: serialize(wb), file_url: '', page_count: wb.sheets.length, text_content: workbookText(wb, WORDS),
  page_settings: JSON.stringify({ font: look.font || '', size: look.size || DEFAULT_LOOK.size, preview: previewOf(wb) }),
});

export const createSheet = ({ title, worldId, universeId, folderId = '', wb = newWorkbook(), look = DEFAULT_LOOK, extra = {} }) => createDoc({
  world_id: worldId, universe_id: universeId || '', folder_id: folderId || '', kind: 'sheet', title: title || 'Untitled', annotations: '[]',
  ...fields(wb, look), ...extra,
});
export const saveSheet = (doc, wb, look) => saveDoc(doc.id, fields(wb, look));
export async function loadSheet(doc) {
  if (doc.sheet_data) return parseWorkbook(await readLong(doc, 'sheet_data'));
  if (!doc.file_url) return newWorkbook();
  const res = await fetch(doc.file_url); // very big ones were first kept in a file
  if (!res.ok) throw new Error(`Couldn't open the spreadsheet (${res.status})`);
  return parseWorkbook(await res.text());
}

// All its words, for the Librarian; the first ones if the cells can't be read.
export async function sheetText(doc) {
  try { return workbookText(await loadSheet(doc), undefined, true); } catch (err) { console.warn('Spreadsheet text', err); return doc.text_content || ''; }
}

// An uploaded .xlsx, .csv or .tsv. The file itself is kept too.
export async function importSheet(file, { worldId, universeId, folderId = '' }) {
  const [, name, ext] = /^(.*?)\.([^.]+)$/.exec(file.name || '') || ['', file.name || 'Spreadsheet', 'csv'];
  const bytes = new Uint8Array(await file.arrayBuffer());
  let wb, notes = [];
  if (/^xls[xm]$/i.test(ext)) {
    const { readXlsx } = await import('@/lib/sheets/xlsx');
    ({ wb, notes } = await readXlsx(bytes));
  } else {
    const { cleanSheetName, MAX_ROWS, MAX_COLS } = await import('@/lib/sheets/workbook');
    const s = sheetFromText(decodeText(bytes), cleanSheetName(name) || 'Sheet 1', /^tsv$/i.test(ext) ? '\t' : undefined);
    if (s.rows.length > MAX_ROWS || s.rows.some((r) => r.length > MAX_COLS)) { notes = ['cut']; s.rows = s.rows.slice(0, MAX_ROWS).map((r) => r.slice(0, MAX_COLS)); }
    wb = { sheets: [s] };
  }
  const original_url = await upload(file, file.name);
  const rec = await createSheet({ title: name, worldId, universeId, folderId, wb, extra: { original_url, file_name: file.name, size: file.size || 0 } });
  const left = ['charts', 'pictures', 'cell comments'].filter((n) => notes.includes(n));
  const message = [notes.includes('cut') && 'It is very large, so only the first part is shown.', left.length && `Its ${left.join(', ').replace(/, ([^,]*)$/, ' and $1')} aren’t shown here.`].filter(Boolean).join(' ');
  return message ? { ...rec, notice: `${message} The original file is kept, and you can download it any time.` } : rec;
}
