import { COL_W, ROW_H, MAX_COLS, MAX_ROWS, used } from '@/lib/sheets/workbook';
import { formatValue } from '@/lib/sheets/format';

// Where every row and column sits on screen, and how wide words are.

let ctx = null;
const widths = new Map();
export function textWidth(text, font) {
  const id = `${font}|${text}`;
  let w = widths.get(id);
  if (w === undefined) {
    if (!ctx) ctx = document.createElement('canvas').getContext('2d');
    if (widths.size > 20000) widths.clear();
    ctx.font = font;
    w = ctx.measureText(text).width;
    widths.set(id, w);
  }
  return w;
}
export const PX = 96 / 72;
export const cellFont = (s, look, zoom = 1) => `${s?.i ? 'italic ' : ''}${s?.b ? '700 ' : ''}${(s?.size || look.size) * PX * zoom}px ${look.font || 'ui-sans-serif, system-ui, sans-serif'}`;

export function wrapLines(text, width, font) {
  let n = 0;
  for (const para of text.split('\n')) {
    let line = 0;
    n += 1;
    for (const word of para.match(/\S*\s*/g)) {
      const w = textWidth(word, font);
      if (line && line + w > width) { n += 1; line = 0; }
      line += w;
      if (line > width && width > 0) { n += Math.ceil(line / width) - 1; line %= width; }
    }
  }
  return n;
}

const autoCache = new WeakMap(); // row → { key, h }
function autoHeight(row, sheet, look) {
  if (!row?.length) return ROW_H;
  const key = `${look.font}|${look.size}|${row.map((x, c) => (x?.s?.wrap ? sheet.w[c] ?? COL_W : '')).join()}`;
  const had = autoCache.get(row);
  if (had?.key === key) return had.h;
  let h = ROW_H;
  row.forEach((cell, c) => {
    if (!cell) return;
    const line = (cell.s?.size || look.size) * PX * 1.3;
    let n = 1;
    if (typeof cell.v === 'string' && !cell.f && (cell.s?.wrap || cell.v.includes('\n'))) n = cell.s?.wrap ? wrapLines(formatValue(cell.v), (sheet.w[c] ?? COL_W) - 9, cellFont(cell.s, look)) : cell.v.split('\n').length;
    h = Math.max(h, Math.ceil(n * line + 6));
  });
  h = Math.min(h, 400);
  autoCache.set(row, { key, h });
  return h;
}

// lefts/tops: where each column/row starts; one extra entry for the end.
export function geometry(sheet, look, zoom, want = { rows: 0, cols: 0 }) {
  const u = used(sheet);
  const rows = Math.min(MAX_ROWS, Math.max(100, u.rows + 30, sheet.rows.length, want.rows + 20)), cols = Math.min(MAX_COLS, Math.max(26, u.cols + 6, want.cols + 5));
  const lefts = new Float64Array(cols + 1), tops = new Float64Array(rows + 1);
  for (let c = 0; c < cols; c++) lefts[c + 1] = lefts[c] + Math.round((sheet.w[c] ?? COL_W) * zoom);
  for (let r = 0; r < rows; r++) tops[r + 1] = tops[r] + Math.round((sheet.h[r] ?? autoHeight(sheet.rows[r], sheet, look)) * zoom);
  return { rows, cols, lefts, tops, used: u };
}
// The row or column at a distance from the start.
export function indexAt(starts, x) {
  let a = 0, b = starts.length - 2;
  while (a < b) { const m = (a + b + 1) >> 1; if (starts[m] <= x) a = m; else b = m - 1; }
  return a;
}
