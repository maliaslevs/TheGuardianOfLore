import { cellName, colName, mapRefs, renameInFormula, restructureFormula, shiftFormula } from '@/lib/sheets/refs';
import { formatValue } from '@/lib/sheets/format';
import { recalc, valueAt } from '@/lib/sheets/formula';

// A spreadsheet in memory. Nothing is changed in place: every edit makes a new
// workbook that shares what didn't change, which is what undo keeps.
//   workbook: { sheets: [sheet] }
//   sheet: { name, rows: [[cell]], w: {col: px}, h: {row: px}, merges: [{r,c,rs,cs}], freeze: {r,c}, header }
//   cell: null | { v: text|number|true/false, f: formula without "=", s: style, l: web link }
//   style: { b, i, u, x (struck), color, bg, al (left|center|right), va (top|middle), wrap, nf, bd ("tblr"), size }
export const MAX_ROWS = 20000, MAX_COLS = 400, MAX_CELLS = 300000;
export const COL_W = 100, ROW_H = 24;

const styles = new Map();
const STYLE_KEYS = ['al', 'b', 'bd', 'bg', 'color', 'i', 'nf', 'size', 'u', 'va', 'wrap', 'x'];
// One shared object per look, so thousands of cells don't each carry a copy.
export function style(s) {
  if (!s) return undefined;
  const clean = {};
  for (const k of STYLE_KEYS) if (s[k]) clean[k] = s[k];
  const id = JSON.stringify(clean);
  if (id === '{}') return undefined;
  if (!styles.has(id)) styles.set(id, Object.freeze(clean));
  return styles.get(id);
}

export const newSheet = (name = 'Sheet 1') => ({ name, rows: [], w: {}, h: {}, merges: [], freeze: { r: 0, c: 0 } });
export const newWorkbook = () => ({ sheets: [newSheet()] });
export const isEmpty = (cell) => !cell || (!cell.f && (cell.v === null || cell.v === undefined || cell.v === ''));

export function used(sheet) {
  let r = 0, c = 0;
  sheet.rows.forEach((row, i) => { for (let j = (row?.length || 0) - 1; j >= 0; j--) if (!isEmpty(row[j])) { r = i + 1; c = Math.max(c, j + 1); break; } });
  return { rows: r, cols: c };
}

// ── saving ── plain values are stored as themselves, others as objects
export function serialize(wb) {
  const values = recalc(wb.sheets);
  const looks = [], at = new Map();
  const sheets = wb.sheets.map((s, si) => {
    const rows = s.rows.map((row, r) => {
      const out = (row || []).map((cell, c) => {
        if (!cell || (isEmpty(cell) && !cell.s)) return null;
        const v = valueAt(values, si, cell, r, c);
        if (!cell.f && !cell.s && !cell.l) return v;
        const o = {};
        if (v !== null && v !== undefined) o.v = v;
        if (cell.f) o.f = cell.f;
        if (cell.l) o.l = cell.l;
        if (cell.s) { if (!at.has(cell.s)) { at.set(cell.s, looks.length); looks.push(cell.s); } o.s = at.get(cell.s); }
        return o;
      });
      while (out.length && out[out.length - 1] === null) out.pop();
      return out;
    });
    while (rows.length && !rows[rows.length - 1].length) rows.pop();
    return { ...s, rows };
  });
  return JSON.stringify({ v: 1, styles: looks, sheets });
}

export function parseWorkbook(json) {
  const d = typeof json === 'string' ? JSON.parse(json) : json;
  if (!d?.sheets?.length) return newWorkbook();
  const looks = (d.styles || []).map(style);
  return {
    sheets: d.sheets.map((s) => ({
      ...newSheet(s.name), ...s,
      rows: s.rows.map((row) => row.map((x) => (x === null ? null : typeof x !== 'object' ? { v: x } : { ...x, s: x.s === undefined ? undefined : looks[x.s] }))),
    })),
  };
}

// The words in it, sheet by sheet, for search and the Lore Librarian.
// named: each cell with its place, as “4: A=Potions | C=Dungeon”, so that the Librarian can say which one to change
export function workbookText(wb, max = 300000, named = false) {
  const values = recalc(wb.sheets);
  let out = '';
  for (let si = 0; si < wb.sheets.length && out.length < max; si++) {
    const s = wb.sheets[si];
    out += `${out ? '\n\n' : ''}[sheet: ${s.name}]`;
    for (let r = 0; r < s.rows.length && out.length < max; r++) {
      const row = (s.rows[r] || []).map((cell, c) => formatValue(valueAt(values, si, cell, r, c), cell?.s?.nf).replace(/\s+/g, ' '));
      while (row.length && !row[row.length - 1]) row.pop();
      if (row.length) out += named ? `\n${r + 1}: ${row.map((t, c) => t && `${colName(c)}=${t}`).filter(Boolean).join(' | ')}` : `\n${row.join(' | ')}`;
    }
  }
  return out.slice(0, max) || ' ';
}

// The corner of the first sheet with anything in it, for the little picture on cards.
export function previewOf(wb, rows = 14, cols = 5) {
  const values = recalc(wb.sheets);
  const si = Math.max(0, wb.sheets.findIndex((s) => used(s).rows));
  const s = wb.sheets[si];
  return s.rows.slice(0, rows).map((row, r) => Array.from({ length: Math.min(cols, row?.length || 0) }, (_, c) => formatValue(valueAt(values, si, row[c], r, c), row[c]?.s?.nf).slice(0, 24)));
}

// ── editing ── each returns a new workbook
export const setSheet = (wb, si, patch) => ({ ...wb, sheets: wb.sheets.map((s, i) => (i === si ? { ...s, ...(typeof patch === 'function' ? patch(s) : patch) } : s)) });

// changes: [{ r, c, cell }] (cell replaces what is there)
export function putCells(wb, si, changes) {
  const rows = [...wb.sheets[si].rows], fresh = new Set();
  for (const { r, c, cell } of changes) {
    if (r >= MAX_ROWS || c >= MAX_COLS || r < 0 || c < 0) continue;
    while (rows.length <= r) rows.push([]);
    if (!fresh.has(r)) { rows[r] = [...(rows[r] || [])]; fresh.add(r); }
    while (rows[r].length <= c) rows[r].push(null);
    rows[r][c] = cell && (!isEmpty(cell) || cell.s) ? cell : null;
  }
  return setSheet(wb, si, { rows });
}

export function mapRange(wb, si, { r1, c1, r2, c2 }, fn) {
  const changes = [], rows = wb.sheets[si].rows;
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) { const old = rows[r]?.[c] || null, cell = fn(old, r, c); if (cell !== old) changes.push({ r, c, cell }); }
  return changes.length ? putCells(wb, si, changes) : wb;
}
export const patchStyle = (wb, si, range, patch) => mapRange(wb, si, range, (cell, r, c) => {
  const s = style({ ...(cell?.s || {}), ...(typeof patch === 'function' ? patch(cell?.s || {}, r, c) : patch) });
  return s === cell?.s ? cell : { ...(cell || { v: null }), s };
});
export const clearRange = (wb, si, range) => mapRange(wb, si, range, (cell) => (isEmpty(cell) ? cell : cell.s ? { v: null, s: cell.s } : null));

const eachFormula = (wb, fn) => ({
  ...wb,
  sheets: wb.sheets.map((s) => ({ ...s, rows: s.rows.map((row) => {
    let out = row;
    row?.forEach((cell, c) => { if (!cell?.f) return; const f = fn(cell.f, s.name); if (f !== cell.f) { if (out === row) out = [...row]; out[c] = { ...cell, f }; } });
    return out;
  }) })),
});

const shiftKeys = (o, at, n) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => { const i = Number(k); return i < at ? [[i, v]] : n < 0 && i < at - n ? [] : [[i + n, v]]; }));
const shiftMerges = (merges, axis, at, n) => {
  const span = axis === 'r' ? 'rs' : 'cs';
  return merges.flatMap((m) => {
    let a = m[axis], b = a + m[span];
    if (n > 0) { if (a >= at) { a += n; b += n; } else if (b > at) b += n; } else {
      const past = at - n;
      a = a >= past ? a + n : Math.min(a, at);
      b = b >= past ? b + n : Math.min(b, at);
    }
    const out = { ...m, [axis]: a, [span]: b - a };
    return b > a && (out.rs > 1 || out.cs > 1) ? [out] : [];
  });
};

// Adds (n > 0) or removes (n < 0) rows ('r') or columns ('c') at `at`.
export function restructure(wb, si, axis, at, n) {
  const sheet = wb.sheets[si];
  let rows;
  if (axis === 'r') {
    rows = [...sheet.rows];
    if (n < 0) rows.splice(at, -n);
    else if (at < rows.length) { // new rows look like the one above
      const like = (rows[at - 1] || []).map((c) => (c?.s ? { v: null, s: c.s } : null));
      rows.splice(at, 0, ...Array.from({ length: n }, () => like));
    }
  } else {
    rows = sheet.rows.map((row) => {
      if (!row || row.length <= at) return row;
      const out = [...row];
      if (n < 0) out.splice(at, -n); else out.splice(at, 0, ...Array.from({ length: n }, () => (at && row[at - 1]?.s ? { v: null, s: row[at - 1].s } : null)));
      return out;
    });
  }
  const size = axis === 'r' ? 'h' : 'w', fr = sheet.freeze?.[axis] || 0;
  const freeze = { ...sheet.freeze, [axis]: n > 0 ? (at < fr ? fr + n : fr) : fr - Math.max(0, Math.min(fr, at - n) - Math.min(fr, at)) };
  const next = setSheet(wb, si, { rows: rows.slice(0, MAX_ROWS), [size]: shiftKeys(sheet[size], at, n), merges: shiftMerges(sheet.merges, axis, at, n), freeze });
  return eachFormula(next, (f, home) => restructureFormula(f, { axis, at, n, sheet: sheet.name, home }));
}

const order = (a, b) => {
  const blank = (v) => v === null || v === undefined || v === '';
  if (blank(a) || blank(b)) return blank(a) - blank(b) || 0; // blanks last, either way up
  const kind = (v) => (typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2);
  if (kind(a) !== kind(b)) return kind(a) - kind(b);
  return typeof a === 'string' ? a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }) : a - b;
};
export function sortRows(wb, si, { r1, c1, r2, c2 }, by, down) {
  const values = recalc(wb.sheets), sheet = wb.sheets[si];
  const val = (r) => valueAt(values, si, sheet.rows[r]?.[by], r, by);
  const empty = (v) => v === null || v === undefined || v === '';
  const list = Array.from({ length: r2 - r1 + 1 }, (_, i) => r1 + i);
  list.sort((a, b) => { const x = val(a), y = val(b); return empty(x) || empty(y) ? empty(x) - empty(y) || a - b : (down ? -order(x, y) : order(x, y)) || a - b; });
  const changes = [];
  list.forEach((from, i) => {
    const to = r1 + i;
    if (from === to) return;
    for (let c = c1; c <= c2; c++) { const cell = sheet.rows[from]?.[c] || null; changes.push({ r: to, c, cell: cell?.f ? { ...cell, f: moveInRow(cell.f, from, to) } : cell }); }
  });
  return changes.length ? putCells(wb, si, changes) : wb;
}
// A sorted row's formulas keep pointing at their own row; others stay put.
const moveInRow = (f, from, to) => mapRefs(f, ({ sheet, a, b }) => {
  if (sheet || a.r !== from || a.ar || (b && b.r !== from)) return undefined;
  return { sheet, a: { ...a, r: to }, b: b && { ...b, r: to } };
});

// ── sheets ──
export const cleanSheetName = (s) => s.replace(/[[\]:*?/\\]/g, ' ').replace(/^'+|'+$/g, '').replace(/\s+/g, ' ').trim().slice(0, 31).trim();
export function freeName(wb, want, except = -1) {
  const taken = new Set(wb.sheets.filter((_, i) => i !== except).map((s) => s.name.toLowerCase()));
  const base = cleanSheetName(want) || 'Sheet';
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) { const name = `${base.slice(0, 27)} ${n}`; if (!taken.has(name.toLowerCase())) return name; }
}
export function renameSheet(wb, si, name) {
  const from = wb.sheets[si].name, to = freeName(wb, name, si);
  return from === to ? wb : eachFormula(setSheet(wb, si, { name: to }), (f) => renameInFormula(f, from, to));
}

// ── copying ──
export function copyCells(wb, si, { r1, c1, r2, c2 }) {
  const rows = [];
  for (let r = r1; r <= r2; r++) rows.push(Array.from({ length: c2 - c1 + 1 }, (_, i) => wb.sheets[si].rows[r]?.[c1 + i] || null));
  return rows;
}
// Fills `to` with the copied cells, repeating them; formulas move along unless they were cut.
export function pasteCells(wb, si, to, clip, from, { cut = false } = {}) {
  const changes = [], H = clip.length, W = clip[0].length;
  for (let r = to.r1; r <= to.r2; r++) for (let c = to.c1; c <= to.c2; c++) {
    const i = (r - to.r1) % H, j = (c - to.c1) % W, cell = clip[i][j];
    changes.push({ r, c, cell: cell?.f && !cut ? { ...cell, v: undefined, f: shiftFormula(cell.f, r - from.r1 - i, c - from.c1 - j) } : cell });
  }
  return putCells(wb, si, changes);
}

// Pulling the corner handle: carries on number patterns and "Chapter 1, 2…", otherwise repeats.
export function fillRange(wb, si, from, to) {
  const down = to.r2 > from.r2 || to.r1 < from.r1, back = down ? to.r1 < from.r1 : to.c1 < from.c1;
  const sheet = wb.sheets[si], n = down ? from.r2 - from.r1 + 1 : from.c2 - from.c1 + 1;
  const changes = [];
  const lines = down ? [from.c1, from.c2] : [from.r1, from.r2];
  for (let k = lines[0]; k <= lines[1]; k++) {
    const cells = Array.from({ length: n }, (_, i) => (down ? sheet.rows[from.r1 + i]?.[k] : sheet.rows[k]?.[from.c1 + i]) || null);
    const plain = cells.every((x) => x && !x.f), all = (t) => plain && cells.every((x) => typeof x.v === t);
    const tail = all('string') ? cells.map((x) => /^([\s\S]*?)(\d{1,9})(\D*)$/.exec(x.v)) : [];
    const words = tail.length && tail.every((m) => m && m[1] === tail[0][1] && m[3] === tail[0][3]);
    const ns = all('number') && n > 1 ? cells.map((x) => x.v) : words ? tail.map((m) => Number(m[2])) : null;
    const step = ns ? (n > 1 ? ns[1] - ns[0] : 1) : 0;
    const even = ns && ns.every((v, i) => !i || Math.abs(v - ns[i - 1] - step) < 1e-9);
    const range = down ? (back ? [to.r1, from.r1 - 1] : [from.r2 + 1, to.r2]) : back ? [to.c1, from.c1 - 1] : [from.c2 + 1, to.c2];
    for (let p = range[0]; p <= range[1]; p++) {
      const d = p - (down ? from.r1 : from.c1), i = ((d % n) + n) % n, cell = cells[i];
      let out = cell;
      if (cell?.f) out = { ...cell, v: undefined, f: shiftFormula(cell.f, down ? d - i : 0, down ? 0 : d - i) };
      else if (even) { const v = +(ns[0] + step * d).toPrecision(15); out = { ...cell, v: words ? (v < 0 ? cell.v : `${tail[0][1]}${String(v).padStart(tail[0][2][0] === '0' ? tail[0][2].length : 1, '0')}${tail[0][3]}`) : v }; }
      changes.push(down ? { r: p, c: k, cell: out } : { r: k, c: p, cell: out });
    }
  }
  return putCells(wb, si, changes);
}

export const rangeName = ({ r1, c1, r2, c2 }, sheet) => {
  if (sheet && r1 === 0 && r2 >= sheet.rows - 1 && c2 - c1 < sheet.cols - 1) return `${colName(c1)}:${colName(c2)}`;
  if (sheet && c1 === 0 && c2 >= sheet.cols - 1 && r2 - r1 < sheet.rows - 1) return `${r1 + 1}:${r2 + 1}`;
  return r1 === r2 && c1 === c2 ? cellName(r1, c1) : `${cellName(r1, c1)}:${cellName(r2, c2)}`;
};
