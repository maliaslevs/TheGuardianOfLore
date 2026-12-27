// How values are shown (number formats, as Excel writes them) and how typed
// text becomes a value. Dates are day numbers, as in Excel: 1 = 1 January 1900.

export const FORMATS = [
  ['', 'Automatic', ''], ['@', 'Plain text', 'as typed'],
  ['#,##0', 'Whole number', '1,235'], ['#,##0.00', 'Number', '1,234.50'], ['0%', 'Percent', '12%'],
  ['"$"#,##0.00', 'Money ($)', '$1,234.50'], ['#,##0" gp"', 'Gold pieces', '1,235 gp'], ['0.00E+00', 'Scientific', '1.23E+03'],
  ['yyyy-mm-dd', 'Date', '2026-12-21'], ['d mmmm yyyy', 'Long date', '21 December 2026'], ['h:mm AM/PM', 'Time', '3:30 PM'],
];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY = 86400000;
export const toDate = (n) => new Date(Date.UTC(1899, 11, 30) + Math.round((n < 60 ? n + 1 : n) * DAY));
export const fromDate = (y, m, d) => { const n = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / DAY); return n < 61 ? n - 1 : n; };

const bare = (nf) => nf.replace(/"[^"]*"|\\.|_.|\*./g, '').replace(/\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, '');
const dateCache = new Map();
export function isDateFormat(nf) {
  if (!nf || nf === '@' || /general/i.test(nf)) return false;
  if (!dateCache.has(nf)) dateCache.set(nf, /[ymdhs]/i.test(bare(nf).replace(/e[+-]/gi, '')));
  return dateCache.get(nf);
}

export function general(n) {
  if (!Number.isFinite(n)) return '#NUM!';
  const a = Math.abs(n);
  if (a && (a >= 1e15 || a < 1e-9)) return n.toExponential(5).replace(/\.?0+e/, 'E').replace('e', 'E');
  return String(+n.toPrecision(12));
}

const sections = (nf) => {
  const out = [''];
  for (const t of nf.match(/"[^"]*"|\\.|[\s\S]/g) || []) { if (t === ';') out.push(''); else out[out.length - 1] += t; }
  return out;
};

function dateText(n, nf) {
  if (n < 0) return general(n);
  const d = toDate(n);
  const twelve = /am\/pm|a\/p/i.test(nf);
  const tokens = nf.replace(/\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, '').match(/"[^"]*"|\\.|_.|\*.|\[[hms]+\]|am\/pm|a\/p|y+|m+|d+|h+|s+(?:\.0+)?|./gi) || [];
  const kind = (t) => (/^["\\_*[]/.test(t) ? '' : t[0].toLowerCase());
  const secs = Math.round(n * 86400);
  return tokens.map((t, i) => {
    const l = t.length, p = (v) => (l > 1 ? String(v).padStart(2, '0') : String(v));
    if (t[0] === '"') return t.slice(1, -1);
    if (t[0] === '\\') return t[1];
    if (t[0] === '_' || t[0] === '*') return t[0] === '_' ? ' ' : '';
    if (/^\[h/i.test(t)) return Math.floor(secs / 3600);
    if (/^\[m/i.test(t)) return Math.floor(secs / 60);
    if (/^\[s/i.test(t)) return secs;
    if (/^a/i.test(t) && twelve) return d.getUTCHours() < 12 ? 'AM' : 'PM';
    switch (t[0].toLowerCase()) {
      case 'y': return l > 2 ? d.getUTCFullYear() : String(d.getUTCFullYear()).slice(-2);
      case 'd': return l > 3 ? DAYS[d.getUTCDay()] : l === 3 ? DAYS[d.getUTCDay()].slice(0, 3) : p(d.getUTCDate());
      case 'h': return p(twelve ? d.getUTCHours() % 12 || 12 : d.getUTCHours());
      case 's': return String(d.getUTCSeconds()).padStart(Math.min(2, l), '0');
      case 'm': {
        // minutes when next to hours or seconds, months otherwise
        const near = (step) => { for (let j = i + step; j >= 0 && j < tokens.length; j += step) { const k = kind(tokens[j]); if (/[ymdhs]/.test(k) || /^\[h/i.test(tokens[j])) return k || 'h'; } return ''; };
        if (near(-1) === 'h' || near(1) === 's') return p(d.getUTCMinutes());
        return l > 3 ? MONTHS[d.getUTCMonth()].slice(0, l === 5 ? 1 : undefined) : l === 3 ? MONTHS[d.getUTCMonth()].slice(0, 3) : p(d.getUTCMonth() + 1);
      }
      default: return t;
    }
  }).join('');
}

function numberText(n, nf) {
  const parts = nf.replace(/\[[^\]]*\]/g, '').match(/"[^"]*"|\\.|_.|\*.|[0#?][0#?,.]*(?:e[+-]0+)?|\.[0#?]+|./gi) || [];
  const isNum = (t) => /^[0#?.]/.test(t) && /[0#?]/.test(t);
  if (parts.filter(isNum).length > 1) return general(n); // fractions, phone numbers…
  let v = Math.abs(n) * 100 ** parts.filter((t) => t === '%').length;
  return parts.map((t) => {
    if (t[0] === '"') return t.slice(1, -1);
    if (t[0] === '\\') return t[1];
    if (t[0] === '_') return ' ';
    if (t[0] === '*') return '';
    if (!isNum(t)) return t;
    const exp = /e([+-])(0+)$/i.exec(t);
    const pat = exp ? t.slice(0, -exp[0].length) : t;
    const scale = /,+$/.exec(pat); // each comma at the end divides by a thousand
    if (scale) v /= 1000 ** scale[0].length;
    const [whole, frac = ''] = pat.replace(/,+$/, '').split('.');
    const most = frac.replace(/[^0#?]/g, '').length, least = frac.replace(/[^0]/g, '').length;
    if (exp) { const [m, e] = v.toExponential(most).split('e'); return `${m}E${Number(e) < 0 ? '-' : exp[1] === '+' ? '+' : ''}${String(Math.abs(Number(e))).padStart(exp[2].length, '0')}`; }
    let [w, f = ''] = (v < 1e21 ? (Math.round((v + Number.EPSILON * v) * 10 ** most) / 10 ** most).toFixed(most) : String(v)).split('.');
    while (f.length > least && f.endsWith('0')) f = f.slice(0, -1);
    w = w.padStart(whole.replace(/[^0]/g, '').length, '0');
    if (w === '0' && !whole.includes('0')) w = '';
    if (/,(?=[0#?])/.test(whole)) w = w.replace(/\B(?=(\d{3})+$)/g, ',');
    return f || (pat.endsWith('.') && !most) ? `${w}.${f}` : w;
  }).join('');
}

// The text shown for a value.
export function formatValue(v, nf = '') {
  if (v === null || v === undefined) return '';
  if (v === true) return 'TRUE';
  if (v === false) return 'FALSE';
  if (typeof v === 'object') return v.err || '';
  if (typeof v === 'string' || !nf || nf === '@' || /^general$/i.test(nf)) {
    if (typeof v === 'number') return general(v);
    const text = nf && nf !== '@' && sections(nf)[3];
    return text ? text.replace(/"([^"]*)"|\\(.)|_.|\*./g, (_, q, e) => q ?? e ?? '').replace('@', () => v) : v;
  }
  try {
    if (isDateFormat(nf)) return dateText(v, sections(nf)[0]);
    const s = sections(nf);
    if (v < 0 && s[1]) return numberText(v, s[1]);
    if (v === 0 && s[2] !== undefined && s.length > 2) return numberText(v, s[2]);
    if (/general/i.test(s[0])) return s[0].replace(/"([^"]*)"/g, '$1').replace(/general/i, general(v));
    const out = numberText(v, s[0]);
    return v < 0 && /[1-9]/.test(out) ? `-${out}` : out;
  } catch { return general(v); }
}

// What someone typed → { v } or { f }, plus the number format it implies.
// Dates stay as text unless the cell is already a date, so "3/12/1040" in an
// invented calendar is never changed into something else.
export function parseInput(text, nf = '') {
  const t = text.trim();
  if (!t) return { v: text === '' ? null : text };
  if (nf === '@') return { v: text };
  if (text[0] === "'") return { v: text.slice(1) };
  if (t[0] === '=' && t.length > 1) return { f: t.slice(1) };
  if (/^(true|false)$/i.test(t)) return { v: /^t/i.test(t) };
  if (isDateFormat(nf)) {
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(t);
    if (m) return { v: fromDate(+m[1], +m[2], +m[3]) + ((+m[4] || 0) * 3600 + (+m[5] || 0) * 60 + (+m[6] || 0)) / 86400 };
    m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?$/i.exec(t);
    if (m) return { v: ((+m[1] % (m[4] ? 12 : 24)) + (/pm/i.test(m[4] || '') ? 12 : 0)) / 24 + +m[2] / 1440 + +(m[3] || 0) / 86400 };
  }
  const m = /^([-+]?)([$€£]?)((?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)?(?:\.\d+)?)(e[+-]?\d{1,3})?\s?(%?)$/i.exec(t);
  if (m && m[3] && m[3].replace(/\D/g, '').length <= 15) {
    let v = Number(m[1] + m[3].replace(/,/g, '') + (m[4] || ''));
    const dec = m[3].includes('.');
    if (m[5]) return { v: +(v / 100).toPrecision(15), nf: dec ? '0.00%' : '0%' };
    if (nf.includes('%')) v = +(v / 100).toPrecision(15);
    if (m[2]) return { v, nf: `"${m[2]}"#,##0${dec ? '.00' : ''}` };
    return { v, nf: m[3].includes(',') ? `#,##0${dec ? '.00' : ''}` : undefined };
  }
  return { v: text };
}

// What the cell's editor shows.
export function editText(cell) {
  if (!cell) return '';
  if (cell.f) return `=${cell.f}`;
  const v = cell.v, nf = cell.s?.nf || '';
  if (typeof v === 'number') {
    if (isDateFormat(nf)) return formatValue(v, v < 1 ? 'h:mm:ss' : v % 1 ? 'yyyy-mm-dd h:mm:ss' : 'yyyy-mm-dd');
    return nf.includes('%') ? `${+(v * 100).toPrecision(15)}%` : String(v);
  }
  if (typeof v === 'string') return nf !== '@' && (parseInput(v).f || typeof parseInput(v).v !== 'string' || v[0] === "'") ? `'${v}` : v;
  return formatValue(v);
}
