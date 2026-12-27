import { REF, parseCell } from '@/lib/sheets/refs';
import { formatValue, fromDate, toDate, parseInput } from '@/lib/sheets/format';

// Works out formulas: a small parser, the everyday functions, and recalc(),
// which finds the value of every formula in a workbook. A formula using
// something this doesn't know keeps the value it was last saved with.

const err = (code) => ({ err: code });
export const isErr = (v) => !!v && typeof v === 'object' && !!v.err;
const NA = err('#N/A'), DIV0 = err('#DIV/0!'), VALUE = err('#VALUE!'), REFERR = err('#REF!'), NUM = err('#NUM!'), CIRC = err('#CIRC!');
class Unknown extends Error {}
class Defer extends Error {}

// ── parsing ──
const TOKEN = new RegExp(`\\s+|("(?:[^"]|"")*")|(#(?:REF!|N/A|VALUE!|DIV/0!|NAME\\?|NUM!|NULL!))|${REF}|(\\d+(?:\\.\\d*)?(?:[eE][+-]?\\d+)?|\\.\\d+(?:[eE][+-]?\\d+)?)|([\\p{L}_][\\p{L}\\p{N}_.]*)|(<>|<=|>=|[-+*/^&=<>%(),;:{}])`, 'uy');

function tokens(src) {
  const out = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const m = TOKEN.exec(src);
    if (!m) throw new Unknown('bad formula');
    const [, str, error, quoted, plain, ref, num, name, op] = m;
    if (str) out.push({ t: 'str', v: str.slice(1, -1).replace(/""/g, '"') });
    else if (error) out.push({ t: 'err', v: err(error) });
    else if (ref) { const [a, b] = ref.split(':').map(parseCell); out.push({ t: 'ref', sheet: quoted ? quoted.replace(/''/g, "'") : plain || '', a, b: b || a }); }
    else if (num) out.push({ t: 'num', v: Number(num) });
    else if (name) out.push({ t: 'name', v: name });
    else if (op) out.push({ t: op });
  }
  return out;
}

const LEVELS = [['=', '<>', '<', '>', '<=', '>='], ['&'], ['+', '-'], ['*', '/'], ['^']];
function parse(src) {
  const ts = tokens(src);
  let i = 0;
  const is = (t) => ts[i]?.t === t;
  const need = (t) => { if (!is(t)) throw new Unknown('bad formula'); i++; };
  const binary = (level) => {
    if (level === LEVELS.length) return unary();
    let left = binary(level + 1);
    while (ts[i] && LEVELS[level].includes(ts[i].t)) { const op = ts[i++].t; left = { t: 'bin', op, a: left, b: binary(level + 1) }; }
    return left;
  };
  const unary = () => {
    if (is('-') || is('+')) { const op = ts[i++].t; return { t: 'un', op, a: unary() }; }
    let x = atom();
    while (is('%')) { i++; x = { t: 'pct', a: x }; }
    return x;
  };
  const atom = () => {
    const k = ts[i++];
    if (!k) throw new Unknown('bad formula');
    if (['str', 'num', 'err', 'ref'].includes(k.t)) return k;
    if (k.t === '(') { const x = binary(0); need(')'); return x; }
    if (k.t === '{') { // {1,2;3,4}
      const rows = [[]];
      while (!is('}')) { if (is(';')) { i++; rows.push([]); } else if (is(',')) i++; else rows[rows.length - 1].push(unary()); if (i >= ts.length) throw new Unknown('bad formula'); }
      i++;
      return { t: 'arr', rows };
    }
    if (k.t === 'name') {
      const name = k.v.toUpperCase().replace(/^_XLFN\.(_XLWS\.)?/, '');
      if (is('(')) {
        i++;
        const args = [];
        while (!is(')')) {
          if (is(',') || is(';')) { args.push(null); i++; continue; }
          args.push(binary(0));
          if (is(',') || is(';')) { i++; if (is(')')) args.push(null); } else if (!is(')')) throw new Unknown('bad formula');
        }
        i++;
        return { t: 'fn', name, args };
      }
      if (name === 'TRUE' || name === 'FALSE') return { t: 'num', v: name === 'TRUE' };
    }
    throw new Unknown(k.v || k.t);
  };
  const tree = binary(0);
  if (i < ts.length) throw new Unknown('bad formula');
  return tree;
}
const trees = new Map();
function treeOf(src) {
  if (!trees.has(src)) {
    if (trees.size > 50000) trees.clear();
    let t;
    try { t = parse(src); } catch { t = null; }
    trees.set(src, t);
  }
  return trees.get(src);
}

// ── values ── (a range or list of values is { A: rows })
const isArr = (v) => !!v && typeof v === 'object' && !!v.A;
const one = (v) => (isArr(v) ? v.A[0]?.[0] ?? null : v);
const rowsOf = (v) => (isArr(v) ? v.A : [[v]]);
const flat = (v) => (isArr(v) ? v.A.flat() : [v]);
class Stop extends Error { constructor(e) { super(e.err); this.value = e; } }
const check = (v) => { if (isErr(v)) throw new Stop(v); return v; };
function num(v) {
  v = check(one(v));
  if (typeof v === 'number') return v;
  if (v === null || v === undefined || v === '') { if (v === '') throw new Stop(VALUE); return 0; }
  if (typeof v === 'boolean') return v ? 1 : 0;
  const p = parseInput(v).v;
  if (typeof p !== 'number') throw new Stop(VALUE);
  return p;
}
const str = (v) => { v = check(one(v)); return typeof v === 'number' ? formatValue(v) : formatValue(v ?? ''); };
const bool = (v) => { v = check(one(v)); if (typeof v === 'string') { if (/^true$/i.test(v)) return true; if (/^false$/i.test(v)) return false; throw new Stop(VALUE); } return !!v; };
// the numbers in some arguments: text inside ranges is skipped, as in Excel
const nums = (args) => args.flatMap((a) => (isArr(a) ? flat(a).map(check).filter((v) => typeof v === 'number') : a === null ? [] : [num(a)]));
const rank = (v) => (typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2);
function compare(a, b) {
  if (a === null || a === undefined) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0;
  if (b === null || b === undefined) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0;
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (typeof a === 'string') { const x = a.toLowerCase(), y = b.toLowerCase(); return x === y ? 0 : x.localeCompare(y) || (x < y ? -1 : 1); }
  return a - b;
}
const wild = (p) => new RegExp(`^${p.replace(/~([*?~])|([*?])|([.+^${}()|[\]\\])/g, (_, lit, w, esc) => (lit ? `\\${lit}` : w ? (w === '*' ? '[\\s\\S]*' : '[\\s\\S]') : `\\${esc}`))}$`, 'i');
function matcher(crit) {
  crit = one(crit);
  if (typeof crit !== 'string') return (v) => (crit === null ? v === 0 : v !== null && rank(v) === rank(crit) && compare(v, crit) === 0);
  const [, op, rest] = /^(<>|<=|>=|=|<|>)?([\s\S]*)$/.exec(crit);
  const target = parseInput(rest).v;
  if (op && !/^(=|<>)$/.test(op)) return (v) => { if (v === null || isErr(v) || rank(v) !== rank(target)) return false; const c = compare(v, target); return op === '<' ? c < 0 : op === '>' ? c > 0 : op === '<=' ? c <= 0 : c >= 0; };
  const re = typeof target === 'string' ? wild(target) : null;
  const same = (v) => (rest === '' ? v === null || v === '' : re ? typeof v === 'string' && re.test(v) : !isErr(v) && v !== null && (v === target || (typeof v === 'string' && parseInput(v).v === target)));
  return op === '<>' ? (v) => !same(v) : same;
}
const round = (v, d, how) => { const k = 10 ** d, x = v * k, s = Math.sign(x), a = Math.abs(x), e = a * 1e-15 * 4; return (s * (how === 'up' ? Math.ceil(a - e) : how === 'down' ? Math.floor(a + e) : Math.floor(a + 0.5 + e))) / k; };
const mean = (l) => { if (!l.length) throw new Stop(DIV0); return l.reduce((s, v) => s + v, 0) / l.length; };
const spread = (l, n) => { if (n < 1) throw new Stop(DIV0); const m = mean(l); return l.reduce((s, v) => s + (v - m) ** 2, 0) / n; };
const sorted = (l) => [...l].sort((a, b) => a - b);
// rows/values that match every (range, criteria) pair
function where(pairs) {
  const tests = [];
  for (let i = 0; i + 1 < pairs.length; i += 2) tests.push([flat(pairs[i]), matcher(pairs[i + 1])]);
  return tests[0][0].map((_, i) => tests.every(([vals, ok]) => ok(vals[i] ?? null)));
}
function find(list, want, mode) { // mode 0 exact (wildcards), 1 next smaller, -1 next larger
  want = check(one(want));
  if (mode === 0) { const re = typeof want === 'string' && /[*?~]/.test(want) ? wild(want) : null; return list.findIndex((v) => (re ? typeof v === 'string' && re.test(v) : v !== null && !isErr(v) && rank(v) === rank(want ?? 0) && compare(v, want) === 0)); }
  let best = -1;
  list.forEach((v, i) => {
    if (v === null || isErr(v) || rank(v) !== rank(want)) return;
    const c = compare(v, want);
    if (mode > 0 ? c <= 0 && (best < 0 || compare(v, list[best]) >= 0) : c >= 0 && (best < 0 || compare(v, list[best]) < 0)) best = i;
  });
  return best;
}
const today = () => { const d = new Date(); return fromDate(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
const addMonths = (n, m) => { const d = toDate(num(n)); const y = d.getUTCFullYear(), k = d.getUTCMonth() + m; const last = new Date(Date.UTC(y, k + 1, 0)); return fromDate(last.getUTCFullYear(), last.getUTCMonth() + 1, Math.min(d.getUTCDate(), last.getUTCDate())); };
const math = (fn) => (a) => fn(num(a));

const FN = {
  SUM: (...a) => nums(a).reduce((s, v) => s + v, 0),
  AVERAGE: (...a) => mean(nums(a)),
  COUNT: (...a) => a.reduce((n, x) => n + flat(x).filter((v) => typeof v === 'number').length, 0),
  COUNTA: (...a) => a.reduce((n, x) => n + flat(x).filter((v) => v !== null && v !== undefined).length, 0),
  COUNTBLANK: (a) => flat(a).filter((v) => v === null || v === '').length,
  MIN: (...a) => { const l = nums(a); return l.length ? l.reduce((x, y) => Math.min(x, y)) : 0; },
  MAX: (...a) => { const l = nums(a); return l.length ? l.reduce((x, y) => Math.max(x, y)) : 0; },
  PRODUCT: (...a) => nums(a).reduce((s, v) => s * v, 1),
  MEDIAN: (...a) => { const l = sorted(nums(a)); if (!l.length) throw new Stop(NUM); const m = l.length >> 1; return l.length % 2 ? l[m] : (l[m - 1] + l[m]) / 2; },
  MODE: (...a) => { const l = nums(a), n = new Map(); l.forEach((v) => n.set(v, (n.get(v) || 0) + 1)); const [v, k] = [...n].reduce((x, y) => (y[1] > x[1] ? y : x), [0, 1]); if (k < 2) throw new Stop(NA); return v; },
  STDEV: (...a) => { const l = nums(a); return Math.sqrt(spread(l, l.length - 1)); },
  STDEVP: (...a) => { const l = nums(a); return Math.sqrt(spread(l, l.length)); },
  VAR: (...a) => { const l = nums(a); return spread(l, l.length - 1); },
  VARP: (...a) => { const l = nums(a); return spread(l, l.length); },
  LARGE: (a, k) => { const l = sorted(nums([a])).reverse(); if (l[num(k) - 1] === undefined) throw new Stop(NUM); return l[num(k) - 1]; },
  SMALL: (a, k) => { const l = sorted(nums([a])); if (l[num(k) - 1] === undefined) throw new Stop(NUM); return l[num(k) - 1]; },
  RANK: (v, a, up) => { const n = num(v), l = nums([a]); if (!l.includes(n)) throw new Stop(NA); return 1 + l.filter((x) => (up && num(up) ? x < n : x > n)).length; },
  SUMPRODUCT: (...a) => { const l = a.map(flat); return l[0].reduce((s, _, i) => s + l.reduce((p, x) => p * (typeof check(x[i]) === 'number' ? x[i] : 0), 1), 0); },
  SUMSQ: (...a) => nums(a).reduce((s, v) => s + v * v, 0),
  SUMIF: (a, crit, b) => { const v = flat(b || a); return where([a, crit]).reduce((s, ok, i) => s + (ok && typeof v[i] === 'number' ? v[i] : 0), 0); },
  SUMIFS: (b, ...p) => { const v = flat(b); return where(p).reduce((s, ok, i) => s + (ok && typeof v[i] === 'number' ? v[i] : 0), 0); },
  COUNTIF: (...p) => where(p).filter(Boolean).length,
  COUNTIFS: (...p) => where(p).filter(Boolean).length,
  AVERAGEIF: (a, crit, b) => { const v = flat(b || a); return mean(where([a, crit]).flatMap((ok, i) => (ok && typeof v[i] === 'number' ? [v[i]] : []))); },
  AVERAGEIFS: (b, ...p) => { const v = flat(b); return mean(where(p).flatMap((ok, i) => (ok && typeof v[i] === 'number' ? [v[i]] : []))); },
  MINIFS: (b, ...p) => { const v = flat(b); return FN.MIN({ A: [where(p).flatMap((ok, i) => (ok ? [v[i]] : []))] }); },
  MAXIFS: (b, ...p) => { const v = flat(b); return FN.MAX({ A: [where(p).flatMap((ok, i) => (ok ? [v[i]] : []))] }); },

  ROUND: (v, d) => round(num(v), num(d)), ROUNDUP: (v, d) => round(num(v), num(d), 'up'), ROUNDDOWN: (v, d) => round(num(v), num(d), 'down'),
  TRUNC: (v, d) => round(num(v), num(d ?? 0), 'down'), INT: math(Math.floor), ABS: math(Math.abs), SIGN: math(Math.sign),
  EXP: math(Math.exp), LN: math(Math.log), LOG10: math(Math.log10), LOG: (v, b) => Math.log(num(v)) / Math.log(b === undefined ? 10 : num(b)),
  SQRT: math(Math.sqrt), POWER: (a, b) => num(a) ** num(b), PI: () => Math.PI,
  SIN: math(Math.sin), COS: math(Math.cos), TAN: math(Math.tan), ASIN: math(Math.asin), ACOS: math(Math.acos), ATAN: math(Math.atan), ATAN2: (x, y) => Math.atan2(num(y), num(x)),
  RADIANS: (v) => (num(v) * Math.PI) / 180, DEGREES: (v) => (num(v) * 180) / Math.PI,
  MOD: (a, b) => { const x = num(a), y = num(b); if (!y) throw new Stop(DIV0); return x - y * Math.floor(x / y); },
  QUOTIENT: (a, b) => { if (!num(b)) throw new Stop(DIV0); return Math.trunc(num(a) / num(b)); },
  CEILING: (v, s) => { const k = s === undefined ? 1 : num(s); return k ? +(Math.ceil(+(num(v) / k).toPrecision(14)) * k).toPrecision(14) : 0; },
  FLOOR: (v, s) => { const k = s === undefined ? 1 : num(s); if (!k) throw new Stop(DIV0); return +(Math.floor(+(num(v) / k).toPrecision(14)) * k).toPrecision(14); },
  EVEN: (v) => { const n = num(v); return Math.sign(n) * Math.ceil(Math.abs(n) / 2) * 2; }, ODD: (v) => { const n = num(v), a = Math.ceil(Math.abs(n)); return (n < 0 ? -1 : 1) * (a % 2 ? a : a + 1); },
  RAND: () => Math.random(), RANDBETWEEN: (a, b) => { const x = Math.ceil(num(a)); return x + Math.floor(Math.random() * (Math.floor(num(b)) - x + 1)); },

  AND: (...a) => a.flatMap((x) => flat(x).filter((v) => v !== null && !(isArr(x) && typeof v === 'string'))).every(bool),
  OR: (...a) => a.flatMap((x) => flat(x).filter((v) => v !== null && !(isArr(x) && typeof v === 'string'))).some(bool),
  XOR: (...a) => a.flatMap(flat).filter((v) => bool(v)).length % 2 === 1,
  NOT: (a) => !bool(a),

  ROWS: (a) => rowsOf(a).length, COLUMNS: (a) => rowsOf(a)[0]?.length || 0,
  INDEX: (a, r, c) => {
    const rows = rowsOf(a);
    let i = num(r ?? 0), j = c === undefined || c === null ? null : num(c);
    if (j === null) { if (rows.length === 1) { j = i; i = 1; } else j = 1; }
    if (i < 0 || j < 0 || i > rows.length || j > (rows[0]?.length || 0)) throw new Stop(REFERR);
    if (!i) return { A: rows.map((x) => [x[(j || 1) - 1]]) };
    if (!j) return { A: [rows[i - 1]] };
    return rows[i - 1][j - 1] ?? null;
  },
  MATCH: (want, a, mode) => { const i = find(flat(a), want, mode === undefined ? 1 : num(mode)); if (i < 0) throw new Stop(NA); return i + 1; },
  VLOOKUP: (want, a, col, near) => { const rows = rowsOf(a), i = find(rows.map((r) => r[0]), want, near === undefined || (near !== null && bool(near)) ? 1 : 0); if (i < 0) throw new Stop(NA); if (num(col) > rows[0].length || num(col) < 1) throw new Stop(REFERR); return rows[i][num(col) - 1]; },
  HLOOKUP: (want, a, row, near) => { const rows = rowsOf(a), i = find(rows[0], want, near === undefined || (near !== null && bool(near)) ? 1 : 0); if (i < 0) throw new Stop(NA); if (num(row) > rows.length || num(row) < 1) throw new Stop(REFERR); return rows[num(row) - 1][i]; },
  LOOKUP: (want, a, b) => { const i = find(flat(a), want, 1); if (i < 0) throw new Stop(NA); return flat(b || a)[i] ?? null; },
  XLOOKUP: (want, a, b, none, mode) => {
    const m = mode === undefined || mode === null ? 0 : num(mode), i = m === 2 ? find(flat(a), want, 0) : find(flat(a), want, 0) >= 0 ? find(flat(a), want, 0) : m ? find(flat(a), want, m < 0 ? 1 : -1) : -1;
    if (i < 0) { if (none === undefined || none === null) throw new Stop(NA); return one(none); }
    const rows = rowsOf(b);
    return rowsOf(a).length === 1 ? { A: rows.map((r) => [r[i] ?? null]) } : { A: [rows[i] || [null]] };
  },

  CONCATENATE: (...a) => a.map(str).join(''), CONCAT: (...a) => a.flatMap(flat).map(str).join(''),
  TEXTJOIN: (sep, skip, ...a) => a.flatMap(flat).map(str).filter((s) => s || !bool(skip)).join(str(sep)),
  LEFT: (s, n) => str(s).slice(0, n === undefined ? 1 : num(n)), RIGHT: (s, n) => { const k = n === undefined ? 1 : num(n); return k ? str(s).slice(-k) : ''; },
  MID: (s, i, n) => str(s).substr(num(i) - 1, num(n)), LEN: (s) => str(s).length,
  LOWER: (s) => str(s).toLowerCase(), UPPER: (s) => str(s).toUpperCase(), PROPER: (s) => str(s).toLowerCase().replace(/(^|[^\p{L}'])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()),
  TRIM: (s) => str(s).replace(/ +/g, ' ').trim(), CLEAN: (s) => [...str(s)].filter((c) => c >= ' ').join(''), REPT: (s, n) => str(s).repeat(Math.min(5000, Math.max(0, num(n)))),
  SUBSTITUTE: (s, a, b, n) => { const x = str(s), from = str(a); if (!from) return x; if (n === undefined) return x.split(from).join(str(b)); let k = 0; return x.split(from).reduce((o, p) => { k += 1; return o + (k === num(n) ? str(b) : from) + p; }); },
  REPLACE: (s, i, n, t) => str(s).slice(0, num(i) - 1) + str(t) + str(s).slice(num(i) - 1 + num(n)),
  FIND: (a, s, i) => { const k = str(s).indexOf(str(a), i === undefined ? 0 : num(i) - 1); if (k < 0) throw new Stop(VALUE); return k + 1; },
  SEARCH: (a, s, i) => { const from = i === undefined ? 0 : num(i) - 1, src = wild(str(a)).source.slice(1, -1), m = new RegExp(src, 'i').exec(str(s).slice(from)); if (!m) throw new Stop(VALUE); return m.index + from + 1; },
  TEXT: (v, f) => { const x = check(one(v)); return formatValue(typeof x === 'string' ? parseInput(x).v : x ?? 0, str(f)); },
  VALUE: (s) => num(s), EXACT: (a, b) => str(a) === str(b), CHAR: (n) => String.fromCharCode(num(n)), UNICHAR: (n) => String.fromCodePoint(num(n)), CODE: (s) => str(s).charCodeAt(0),
  T: (v) => { const x = one(v); return typeof x === 'string' ? x : ''; }, N: (v) => { const x = check(one(v)); return typeof x === 'number' ? x : x === true ? 1 : 0; },

  TODAY: today, NOW: () => { const d = new Date(); return today() + (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400; },
  DATE: (y, m, d) => { const k = new Date(Date.UTC(num(y), num(m) - 1, num(d))); return fromDate(k.getUTCFullYear(), k.getUTCMonth() + 1, k.getUTCDate()); },
  TIME: (h, m, s) => ((num(h) * 3600 + num(m) * 60 + num(s)) / 86400) % 1,
  YEAR: (v) => toDate(num(v)).getUTCFullYear(), MONTH: (v) => toDate(num(v)).getUTCMonth() + 1, DAY: (v) => toDate(num(v)).getUTCDate(),
  HOUR: (v) => toDate(num(v)).getUTCHours(), MINUTE: (v) => toDate(num(v)).getUTCMinutes(), SECOND: (v) => toDate(num(v)).getUTCSeconds(),
  WEEKDAY: (v, k) => { const d = toDate(num(v)).getUTCDay(); return k !== undefined && num(k) === 2 ? d || 7 : k !== undefined && num(k) === 3 ? (d + 6) % 7 : d + 1; },
  DAYS: (a, b) => Math.trunc(num(a)) - Math.trunc(num(b)), EDATE: (d, m) => addMonths(d, num(m)),
  EOMONTH: (d, m) => { const x = toDate(num(d)); const e = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + num(m) + 1, 0)); return fromDate(e.getUTCFullYear(), e.getUTCMonth() + 1, e.getUTCDate()); },
  DATEDIF: (a, b, u) => { const x = toDate(num(a)), y = toDate(num(b)); const m = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth() - (y.getUTCDate() < x.getUTCDate() ? 1 : 0); const k = str(u).toUpperCase(); return k === 'Y' ? Math.floor(m / 12) : k === 'M' ? m : k === 'YM' ? m % 12 : Math.trunc(num(b)) - Math.trunc(num(a)); },

  ISBLANK: (v) => { const x = one(v); return x === null || x === undefined; }, ISNUMBER: (v) => typeof one(v) === 'number', ISTEXT: (v) => typeof one(v) === 'string', ISLOGICAL: (v) => typeof one(v) === 'boolean',
  ISERROR: (v) => isErr(one(v)), ISERR: (v) => isErr(one(v)) && one(v).err !== '#N/A', ISNA: (v) => one(v)?.err === '#N/A', ISEVEN: (v) => Math.trunc(num(v)) % 2 === 0, ISODD: (v) => Math.trunc(num(v)) % 2 !== 0,
  NA: () => NA,
};
Object.assign(FN, { 'STDEV.S': FN.STDEV, 'STDEV.P': FN.STDEVP, 'VAR.S': FN.VAR, 'VAR.P': FN.VARP, 'MODE.SNGL': FN.MODE, 'RANK.EQ': FN.RANK, 'CEILING.MATH': FN.CEILING, 'FLOOR.MATH': FN.FLOOR });

// Functions that must not work out every argument first.
const LAZY = {
  IF: (ev, a) => (bool(ev(a[0])) ? (a[1] ? ev(a[1]) : a.length > 1 ? 0 : true) : a[2] ? ev(a[2]) : a.length > 2 ? 0 : false),
  IFS: (ev, a) => { for (let i = 0; i + 1 < a.length; i += 2) if (bool(ev(a[i]))) return ev(a[i + 1]); return NA; },
  IFERROR: (ev, a) => { const v = attempt(() => one(ev(a[0]))); return isErr(v) ? (a[1] ? ev(a[1]) : '') : v; },
  IFNA: (ev, a) => { const v = attempt(() => one(ev(a[0]))); return v?.err === '#N/A' ? (a[1] ? ev(a[1]) : '') : v; },
  SWITCH: (ev, a) => { const v = check(one(ev(a[0]))); let i = 1; for (; i + 1 < a.length; i += 2) if (compare(v, one(ev(a[i]))) === 0) return ev(a[i + 1]); return i < a.length ? ev(a[i]) : NA; },
  CHOOSE: (ev, a) => { const i = Math.trunc(num(ev(a[0]))); return a[i] && i > 0 ? ev(a[i]) : VALUE; },
};
function attempt(fn) { try { return fn(); } catch (e) { if (e instanceof Stop) return e.value; throw e; } }
export const FUNCTIONS = [...new Set([...Object.keys(FN), ...Object.keys(LAZY), 'ROW', 'COLUMN'])].filter((n) => !n.includes('.')).sort();
// Newer functions are stored with a prefix in Excel files.
export const NEW_IN_EXCEL = ['XLOOKUP', 'CONCAT', 'TEXTJOIN', 'IFS', 'SWITCH', 'MINIFS', 'MAXIFS', 'IFNA', 'DAYS', 'XOR', 'UNICHAR', 'STDEV.S', 'STDEV.P', 'VAR.S', 'VAR.P', 'MODE.SNGL', 'RANK.EQ', 'CEILING.MATH', 'FLOOR.MATH'];

function math2(op, a, b) {
  if (isErr(a)) return a;
  if (isErr(b)) return b;
  if (op === '&') return str(a) + str(b);
  if (LEVELS[0].includes(op)) { const c = compare(a, b); return op === '=' ? c === 0 : op === '<>' ? c !== 0 : op === '<' ? c < 0 : op === '>' ? c > 0 : op === '<=' ? c <= 0 : c >= 0; }
  const x = num(a), y = num(b);
  if (op === '/') return y ? x / y : DIV0;
  const v = op === '+' ? x + y : op === '-' ? x - y : op === '*' ? x * y : x ** y;
  return Number.isFinite(v) ? v : NUM;
}
// one value with one value, or element by element when a range is involved
function spreadOver(a, b, fn) {
  if (!isArr(a) && !isArr(b)) return fn(a, b);
  const A = rowsOf(a), B = rowsOf(b), R = Math.max(A.length, B.length), C = Math.max(A[0]?.length || 0, B[0]?.length || 0);
  const pick = (X, r, c) => X[X.length === 1 ? 0 : r]?.[X[0].length === 1 ? 0 : c] ?? null;
  return { A: Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_x, c) => attempt(() => fn(pick(A, r, c), pick(B, r, c))))) };
}

function evaluate(node, env) {
  const ev = (n) => evaluate(n, env);
  if (!node) return null;
  switch (node.t) {
    case 'num': case 'str': case 'err': return node.v;
    case 'arr': return { A: node.rows.map((r) => r.map((n) => one(ev(n)))) };
    case 'pct': return num(ev(node.a)) / 100;
    case 'un': return spreadOver(ev(node.a), null, (v) => (node.op === '-' ? -num(v) : v));
    case 'bin': return spreadOver(ev(node.a), ev(node.b), (x, y) => math2(node.op, x, y));
    case 'ref': return env.range(node);
    case 'fn': {
      if (node.name === 'ROW' || node.name === 'COLUMN') { const k = node.name === 'ROW' ? 'r' : 'c'; const a = node.args[0]; if (a && a.t !== 'ref') return VALUE; return (a ? a.a[k] ?? 0 : env.at[k]) + 1; }
      if (LAZY[node.name]) return LAZY[node.name](ev, node.args);
      const fn = Object.prototype.hasOwnProperty.call(FN, node.name) ? FN[node.name] : null;
      if (!fn) throw new Unknown(node.name);
      const args = node.args.map((n) => (n ? attempt(() => ev(n)) : null));
      if (!/^(IS|COUNT|N?A$)/.test(node.name)) args.forEach((a) => { if (!isArr(a)) check(a); });
      const v = fn(...args);
      return typeof v === 'number' && !Number.isFinite(v) ? NUM : v;
    }
    default: throw new Unknown(node.t);
  }
}

const key = (r, c) => r * 1024 + c;
export const valueAt = (values, si, cell, r, c) => (cell?.f ? values[si]?.get(key(r, c)) ?? null : cell?.v ?? null);

// The value of every formula: one Map per sheet. Read it with valueAt().
export function recalc(sheets) {
  const values = sheets.map(() => new Map());
  const todo = [];
  sheets.forEach((s, si) => s.rows.forEach((row, r) => row?.forEach((cell, c) => { if (cell?.f) todo.push([si, r, c]); })));
  if (!todo.length) return values;
  const wide = sheets.map((s) => s.rows.reduce((m, r) => Math.max(m, r?.length || 0), 0));
  const byName = new Map(sheets.map((s, i) => [s.name.toLowerCase(), i]));
  const busy = new Set();
  let depth = 0;

  const read = (si, r, c) => {
    const cell = sheets[si].rows[r]?.[c];
    if (!cell) return null;
    if (!cell.f) return cell.v ?? null;
    if (values[si].has(key(r, c))) return values[si].get(key(r, c));
    return work(si, r, c);
  };
  const work = (si, r, c) => {
    const id = `${si}:${key(r, c)}`;
    if (busy.has(id)) return CIRC;
    if (depth > 200) { const d = new Defer('deep'); d.cell = [si, r, c]; throw d; }
    const cell = sheets[si].rows[r][c];
    const tree = treeOf(cell.f);
    let v;
    busy.add(id); depth++;
    try {
      if (!tree) throw new Unknown('bad formula');
      const env = {
        at: { r, c },
        range: ({ sheet, a, b }) => {
          const k = sheet ? byName.get(sheet.toLowerCase()) : si;
          if (k === undefined) return REFERR;
          if (a === b) return read(k, a.r, a.c);
          const r1 = Math.min(a.r ?? 0, b.r ?? 0), r2 = a.r === null ? Math.max(0, sheets[k].rows.length - 1) : Math.max(a.r, b.r);
          const c1 = Math.min(a.c ?? 0, b.c ?? 0), c2 = a.c === null ? Math.max(0, wide[k] - 1) : Math.max(a.c, b.c);
          // nothing beyond the used cells but blanks; keep the shape, without walking a million rows
          const last = Math.min(r2, Math.max(r1, sheets[k].rows.length + 1000));
          const A = [];
          for (let i = r1; i <= last; i++) { const row = []; for (let j = c1; j <= c2; j++) row.push(read(k, i, j)); A.push(row); }
          return { A };
        },
      };
      v = one(evaluate(tree, env));
      if (v === undefined || v === null) v = 0; // as Excel shows a reference to an empty cell
    } catch (e) {
      if (e instanceof Stop) v = e.value;
      else if (e instanceof Unknown) v = cell.v !== undefined && cell.v !== null ? cell.v : err(tree ? '#NAME?' : '#ERROR!');
      else if (e instanceof Defer) throw e;
      else { console.warn('formula', cell.f, e); v = VALUE; }
    } finally { busy.delete(id); depth--; }
    values[si].set(key(r, c), v);
    return v;
  };

  // Long chains (a running total going up the page) are worked out from the far end.
  for (const cell of todo) {
    const stack = [cell], seen = new Set([cell.join()]);
    while (stack.length) {
      const [si, r, c] = stack[stack.length - 1];
      if (values[si].has(key(r, c))) { stack.pop(); continue; }
      try { work(si, r, c); stack.pop(); } catch (e) {
        if (!(e instanceof Defer)) throw e;
        if (seen.has(e.cell.join())) { stack.forEach(([a, b, d]) => values[a].set(key(b, d), CIRC)); break; }
        seen.add(e.cell.join());
        stack.push(e.cell);
      }
    }
  }
  return values;
}
