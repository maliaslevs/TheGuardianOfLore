import { base44 } from '@/api/base44Client';
import { readLong, saveDoc } from '@/lib/longText';
import { loadSheet, parseLook, saveSheet } from '@/lib/sheets/sheetDocs';
import { colName, parseCell } from '@/lib/sheets/refs';
import { recalc, valueAt } from '@/lib/sheets/formula';
import { editText, formatValue } from '@/lib/sheets/format';
import { MAX_COLS, MAX_ROWS, isEmpty, putCells } from '@/lib/sheets/workbook';
import { typed } from '@/lib/sheets/typing';
import { stripHtml } from '@/lib/loreKnowledge';

// Changes to the words of a document that the Librarian proposes: act.edits = [{ sheet, cell, was, value }].
//   a spreadsheet   the cell (such as C4) of a sheet becomes value; was = what it says now, to be sure it's the right one
//   a written one   the words `was` become value, keeping their looks; without `was`, value is added at the end
// PDFs can't be changed. Where the document is open in its editor just now, the change goes through that (`live`).

const Doc = base44.entities.Document;
const low = (s) => String(s ?? '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();

// ── spreadsheets ──
function planSheet(wb, edits) {
  const values = recalc(wb.sheets), shows = (si, r, c) => { const cell = wb.sheets[si].rows[r]?.[c]; return cell ? String(formatValue(valueAt(values, si, cell, r, c), cell.s?.nf) ?? '').trim() : ''; };
  return edits.map((e) => {
    const name = low(e.sheet.replace(/^\[?sheet:\s*|, continued\]?$|\]$/gi, '')), si = name ? wb.sheets.findIndex((s) => low(s.name) === name) : wb.sheets.length === 1 ? 0 : -1;
    if (si < 0) return { ...e, stop: name ? `There is no sheet called “${e.sheet}”.` : 'It doesn’t say which sheet.' };
    const s = wb.sheets[si], at = parseCell(e.cell.trim().replace(/^.*!/, ''));
    if (!at || at.r === null || at.c === null || at.r < 0 || at.r >= MAX_ROWS || at.c >= MAX_COLS) return { ...e, stop: `“${e.cell}” isn’t a cell.` };
    let { r, c } = at;
    const m = s.merges.find((x) => r >= x.r && r < x.r + x.rs && c >= x.c && c < x.c + x.cs);
    if (m) ({ r, c } = m);
    // the wrong column by a slip: the one cell of that row which does say what it should
    if (e.was && low(shows(si, r, c)) !== low(e.was)) { const there = (s.rows[r] || []).map((_, i) => i).filter((i) => low(shows(si, r, i)) === low(e.was)); if (there.length === 1) [c] = there; }
    const now = shows(si, r, c), cell = s.rows[r]?.[c] || null;
    const row = (s.rows[r] || []).map((_, i) => (i === c ? '' : shows(si, r, i))).filter(Boolean).slice(0, 3).join(' · ');
    let top = ''; for (let i = 0; i < Math.min(r, 6) && !top; i++) if ((s.rows[i] || []).filter((x) => !isEmpty(x)).length > 1) top = shows(si, i, c);
    return {
      ...e, si, r, c, now, place: `${wb.sheets.length > 1 ? `${s.name}, ` : ''}${colName(c)}${r + 1}`, about: [row, top].filter(Boolean).join(' · '),
      same: now === e.value.trim() || editText(cell) === e.value,
      doubt: e.was && low(now) !== low(e.was) ? `This cell says “${now || 'nothing'}”, not “${e.was}”.` : cell?.f ? 'This cell holds a formula, which would be replaced.' : '',
    };
  });
}
function editSheet(wb, plan) {
  let next = wb; const old = [];
  for (const p of plan) { const cell = next.sheets[p.si].rows[p.r]?.[p.c] || null; next = typed(next, p.si, { r: p.r, c: p.c }, cell, p.value); old.push({ ...p, cell, put: next.sheets[p.si].rows[p.r]?.[p.c] || null }); }
  return { next, old };
}
const alike = (a, b) => (isEmpty(a) && isEmpty(b)) || ((a?.v ?? null) === (b?.v ?? null) && (a?.f || '') === (b?.f || ''));

// ── written documents ──
const BLOCKS = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,td,th';
const parse = (html) => new DOMParser().parseFromString(html, 'text/html');
// A paragraph's words with single spaces and straight quotes, and where each letter stands
function lettersOf(block) {
  const w = block.ownerDocument.createTreeWalker(block, 4), at = []; let s = '';
  for (let n = w.nextNode(); n; n = w.nextNode()) for (let i = 0; i < n.data.length; i++) {
    const ch = /\s/.test(n.data[i]) ? ' ' : n.data[i].replace(/[’‘]/, "'").replace(/[“”]/, '"');
    if (ch === ' ' && (!s || s.endsWith(' '))) continue;
    s += ch; at.push([n, i]);
  }
  return { s, at };
}
function findWords(dom, was) {
  const want = was.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim(), hits = [];
  if (!want) return hits;
  const blocks = [...dom.body.querySelectorAll(BLOCKS)].filter((b) => !b.querySelector(BLOCKS));
  for (const exact of [true, false]) {
    for (const b of blocks) {
      const { s, at } = lettersOf(b), hay = exact ? s : s.toLowerCase(), needle = exact ? want : want.toLowerCase();
      if (hay.length !== at.length) continue; // (a letter that is two in small letters)
      for (let i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + needle.length)) hits.push({ s, at, i, n: needle.length });
    }
    if (hits.length) break;
  }
  return hits;
}
// Several paragraphs at once are taken one by one.
const onePerLine = (edits) => edits.flatMap((e) => {
  const a = e.was.split(/\n+/).filter((x) => x.trim()), b = e.value.split(/\n+/).filter((x) => x.trim());
  return a.length > 1 && a.length === b.length ? a.map((was, i) => ({ ...e, was, value: b[i] })).filter((x) => x.was !== x.value) : [e];
});
function planText(html, edits) {
  const dom = parse(html);
  return onePerLine(edits).map((e) => {
    if (!e.was.trim()) return e.value.trim() ? { ...e, place: 'Added at the end', now: '' } : { ...e, stop: 'There is nothing to add.' };
    const hits = findWords(dom, e.was);
    if (!hits.length) return { ...e, stop: `I can’t find “${e.was.slice(0, 80)}” in it.` };
    if (hits.length > 1) return { ...e, stop: `“${e.was.slice(0, 80)}” is in it ${hits.length} times. Ask for the whole sentence to be changed.` };
    const { s, i, n } = hits[0], from = Math.max(0, i - 50), to = Math.min(s.length, i + n + 50);
    return { ...e, now: s.slice(i, i + n), about: n < s.length ? `${from ? '…' : ''}${s.slice(from, to).trim()}${to < s.length ? '…' : ''}` : '', same: s.slice(i, i + n) === e.value };
  });
}
function editWords(html, plan) {
  const dom = parse(html);
  for (const p of plan) {
    if (!p.was.trim()) { for (const l of p.value.split(/\n+/).filter((x) => x.trim())) { const el = dom.createElement('p'); el.textContent = l.trim(); dom.body.append(el); } continue; }
    const hits = findWords(dom, p.was);
    if (hits.length !== 1) throw new Error('Two of these changes are about the same words. Make them one at a time.');
    // only what differs is replaced, so bold and links elsewhere in the sentence stay
    let value = p.value.replace(/\s*\n\s*/g, ' '), { i: x, n } = hits[0];
    const { s, at } = hits[0], plain = (t) => t.replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
    while (n > 1 && value && plain(value[0]) === s[x]) { x += 1; n -= 1; value = value.slice(1); }
    while (n > 1 && value && plain(value.at(-1)) === s[x + n - 1]) { n -= 1; value = value.slice(0, -1); }
    const [a, i] = at[x], [b, j] = at[x + n - 1];
    if (a === b) { a.data = a.data.slice(0, i) + value + a.data.slice(j + 1); continue; }
    const w = dom.createTreeWalker(dom.body, 4); w.currentNode = a;
    for (let n = w.nextNode(); n && n !== b; n = w.nextNode()) n.data = '';
    a.data = a.data.slice(0, i) + value; b.data = b.data.slice(j + 1);
  }
  return dom.body.innerHTML;
}

// ── both ──
// The document as it is this moment: { doc, wb } or { doc, html }. live(): what its editor has open: { key, wb | html, change(next) }
async function openDoc(id, live) {
  const now = live?.(), mine = now?.key === `document:${id}` && now.change ? now : null, doc = await Doc.get(id);
  if (doc.kind === 'sheet') return { doc, mine, wb: mine ? mine.wb : await loadSheet(doc) };
  if (doc.kind === 'written') return { doc, mine, html: mine ? mine.html : await readLong(doc, 'body') };
  throw new Error('This is a PDF, and the words of a PDF can’t be changed here. You can write a note on its page instead.');
}
const put = (o, next) => (o.mine ? o.mine.change(next) : o.wb ? saveSheet(o.doc, next, parseLook(o.doc.page_settings)) : saveDoc(o.doc.id, { body: next }));

/** What each edit would do: [{ …edit, place, about, now, value, same, doubt, stop }]. Nothing is changed yet. */
export async function planEdits(id, edits, live) {
  const o = await openDoc(id, live);
  return o.wb ? planSheet(o.wb, edits) : planText(o.html, edits);
}

/** Makes the edits of a plan the writer chose → { doc, undo }. Stops when the document isn't as it was shown. */
export async function applyEdits(id, plan, live) {
  const o = await openDoc(id, live), again = o.wb ? planSheet(o.wb, plan) : planText(o.html, plan);
  if (again.length !== plan.length || again.some((p, i) => p.stop || p.now !== plan[i].now || p.r !== plan[i].r || p.c !== plan[i].c)) throw new Error('The document has been changed since, so nothing was done. Ask me again.');
  if (o.wb) {
    const { next, old } = editSheet(o.wb, again);
    await put(o, next);
    return { doc: o.doc, undo: async () => {
      const u = await openDoc(id, live); let back = u.wb;
      if (old.some((p) => !alike(u.wb.sheets[p.si]?.rows[p.r]?.[p.c], p.put) || u.wb.sheets[p.si]?.name !== o.wb.sheets[p.si].name)) throw new Error('These cells have been changed since, so nothing was undone.');
      for (const p of [...old].reverse()) back = putCells(back, p.si, [{ r: p.r, c: p.c, cell: p.cell }]);
      await put(u, back);
    } };
  }
  const next = editWords(o.html, again);
  await put(o, next);
  return { doc: o.doc, undo: async () => {
    const u = await openDoc(id, live);
    if (low(stripHtml(u.html)) !== low(stripHtml(next))) throw new Error('The document has been changed since, so nothing was undone.');
    await put(u, o.html);
  } };
}
