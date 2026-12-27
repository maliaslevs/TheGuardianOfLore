import { parseInput, formatValue } from '@/lib/sheets/format';
import { recalc, valueAt } from '@/lib/sheets/formula';
import { newSheet, style, used } from '@/lib/sheets/workbook';

// Comma, semicolon or tab separated text ↔ rows of cells.

export function decodeText(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}

export function splitText(text, sep) {
  const rows = [[]];
  let i = 0;
  const n = text.length;
  if (text.charCodeAt(0) === 0xfeff) i = 1;
  while (i <= n) {
    let value = '';
    if (text[i] === '"') {
      let j = i + 1;
      for (;;) {
        const q = text.indexOf('"', j);
        if (q < 0) { value += text.slice(j); i = n; break; }
        value += text.slice(j, q);
        if (text[q + 1] === '"') { value += '"'; j = q + 2; } else { i = q + 1; break; }
      }
    }
    let j = i;
    while (j < n && text[j] !== sep && text[j] !== '\n' && text[j] !== '\r') j++;
    value += text.slice(i, j);
    rows[rows.length - 1].push(value);
    if (j >= n) break;
    if (text[j] === sep) { i = j + 1; continue; }
    i = text[j] === '\r' && text[j + 1] === '\n' ? j + 2 : j + 1;
    if (i >= n) break;
    rows.push([]);
  }
  return rows;
}

// The separator that splits the first lines most evenly.
export function guessSeparator(text) {
  const head = text.slice(0, 20000);
  let best = ',', score = 0;
  for (const sep of [',', ';', '\t', '|']) {
    const rows = splitText(head, sep).slice(0, 20).filter((r) => r.length > 1 || r[0]);
    const w = rows[0]?.length || 1;
    const s = w > 1 ? (rows.filter((r) => r.length === w).length / rows.length) * Math.min(w, 8) : 0;
    if (s > score) { score = s; best = sep; }
  }
  return best;
}

export const typedCell = (text) => {
  if (text === '') return null;
  const p = parseInput(text);
  return p.f ? { f: p.f } : p.nf ? { v: p.v, s: style({ nf: p.nf }) } : { v: p.v };
};

export function sheetFromText(text, name, sep = guessSeparator(text)) {
  const s = newSheet(name);
  s.rows = splitText(text, sep).map((row) => row.map(typedCell));
  return s;
}

const quote = (s, sep) => (s.includes(sep) || /["\n\r]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
export function rangeToText(sheets, si, { r1, c1, r2, c2 }, sep = '\t', eol = '\n') {
  const values = recalc(sheets), rows = sheets[si].rows, out = [];
  for (let r = r1; r <= r2; r++) {
    const line = [];
    for (let c = c1; c <= c2; c++) { const cell = rows[r]?.[c]; line.push(quote(formatValue(valueAt(values, si, cell, r, c), cell?.s?.nf), sep)); }
    out.push(line.join(sep));
  }
  return out.join(eol);
}
export function sheetToCsv(wb, si) {
  const u = used(wb.sheets[si]);
  return u.rows ? rangeToText(wb.sheets, si, { r1: 0, c1: 0, r2: u.rows - 1, c2: u.cols - 1 }, ',', '\r\n') : '';
}
