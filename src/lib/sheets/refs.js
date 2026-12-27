// Cell references: "B3" ↔ row 2, column 1, and rewriting the references inside
// a formula when it is copied, or when rows and columns are added or removed.

export function colName(c) {
  let s = '';
  for (let n = c + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
export const colIndex = (s) => [...s.toUpperCase()].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
export const cellName = (r, c) => `${colName(c)}${r + 1}`;

// "$B$3" → { r, c, ar, ac }; "B" → { r: null }; "3" → { c: null }
export function parseCell(s) {
  const m = /^(\$?)([A-Za-z]{1,3})?(\$?)(\d{1,7})?$/.exec(s);
  if (!m || (!m[2] && !m[4])) return null;
  if (!m[2]) return { r: Number(m[4]) - 1, c: null, ar: !!(m[1] || m[3]), ac: false };
  return { r: m[4] ? Number(m[4]) - 1 : null, c: colIndex(m[2]), ar: !!m[3], ac: !!m[1] };
}
const cellText = (p) => `${p.c === null ? '' : `${p.ac ? '$' : ''}${colName(p.c)}`}${p.r === null ? '' : `${p.ar ? '$' : ''}${p.r + 1}`}`;

// "B3" or "B3:D9" → { r1, c1, r2, c2 }
export function parseRange(s) {
  const [a, b] = String(s).trim().replace(/\$/g, '').split(':').map((x) => (/^[A-Za-z]{1,3}\d{1,7}$/.test(x) ? parseCell(x) : null));
  if (!a || a.r < 0 || (String(s).includes(':') && !b)) return null;
  const e = b || a;
  return { r1: Math.min(a.r, e.r), c1: Math.min(a.c, e.c), r2: Math.max(a.r, e.r), c2: Math.max(a.c, e.c) };
}

// Strings and whole words are matched too, so a reference is never found inside one.
const SHEET = "(?:'((?:[^']|'')+)'|([\\p{L}_][\\p{L}\\p{N}_.]*))!";
const CELL = '\\$?[A-Za-z]{1,3}\\$?\\d{1,7}';
export const REF = `(?:${SHEET})?(${CELL}(?::${CELL})?|\\$?[A-Za-z]{1,3}:\\$?[A-Za-z]{1,3}|\\$?\\d{1,7}:\\$?\\d{1,7})(?![\\p{L}\\p{N}_(.!])`;
const SCAN = new RegExp(`"(?:[^"]|"")*"|${REF}|[\\p{L}_][\\p{L}\\p{N}_.]*|\\d+(?:\\.\\d+)?`, 'gu');

export const quoteSheet = (name) => (/^[\p{L}_][\p{L}\p{N}_]*$/u.test(name) && !/^[A-Za-z]{1,3}\d+$/.test(name) ? name : `'${name.replace(/'/g, "''")}'`);

// Calls fn({ sheet, a, b }) for every reference; it returns the new
// { sheet, a, b }, null for a reference that no longer exists, or undefined to leave it.
export function mapRefs(formula, fn) {
  return formula.replace(SCAN, (all, quoted, plain, ref) => {
    if (!ref) return all;
    const sheet = quoted ? quoted.replace(/''/g, "'") : plain || '';
    const [a, b] = ref.split(':').map(parseCell);
    const out = fn({ sheet, a, b: b || null });
    if (out === undefined) return all;
    if (!out) return '#REF!';
    return `${out.sheet ? `${quoteSheet(out.sheet)}!` : ''}${cellText(out.a)}${out.b ? `:${cellText(out.b)}` : ''}`;
  });
}

// A formula copied dr rows down and dc columns across.
export function shiftFormula(formula, dr, dc) {
  if (!dr && !dc) return formula;
  const move = (p) => p && { ...p, r: p.r === null || p.ar ? p.r : p.r + dr, c: p.c === null || p.ac ? p.c : p.c + dc };
  const bad = (p) => p && ((p.r !== null && p.r < 0) || (p.c !== null && p.c < 0));
  return mapRefs(formula, ({ sheet, a, b }) => { const x = move(a), y = move(b); return bad(x) || bad(y) ? null : { sheet, a: x, b: y }; });
}

// References after n rows ('r') or columns ('c') are added (n > 0) or removed
// (n < 0) at `at` on the sheet called `sheet`. `home` is the formula's own sheet.
export function restructureFormula(formula, { axis, at, n, sheet, home }) {
  const gone = -n;
  return mapRefs(formula, (ref) => {
    if ((ref.sheet || home).toLowerCase() !== sheet.toLowerCase() || ref.a[axis] === null) return undefined;
    const a = { ...ref.a }, b = ref.b && { ...ref.b };
    if (n > 0) {
      if (a[axis] >= at) a[axis] += n;
      if (b && b[axis] >= at) b[axis] += n;
      return { sheet: ref.sheet, a, b };
    }
    const past = at + gone;
    if (!b) {
      if (a[axis] >= past) a[axis] -= gone; else if (a[axis] >= at) return null;
      return { sheet: ref.sheet, a, b };
    }
    a[axis] = a[axis] >= past ? a[axis] - gone : Math.min(a[axis], at);
    b[axis] = b[axis] >= past ? b[axis] - gone : b[axis] >= at ? at - 1 : b[axis];
    return b[axis] < a[axis] ? null : { sheet: ref.sheet, a, b };
  });
}

export const renameInFormula = (formula, from, to) => mapRefs(formula, (ref) => (ref.sheet && ref.sheet.toLowerCase() === from.toLowerCase() ? { ...ref, sheet: to } : undefined));
