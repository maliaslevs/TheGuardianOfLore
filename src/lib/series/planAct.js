import { Misleads, STRENGTHS, bookAt, booksOf, clean, ensureSeries, loadShelf, misleadsOf, plansChanged, readMislead, single, stored } from '@/lib/series/shelf';

// A mislead the Librarian writes down from what the writer told it (one of the changes it can propose, see ai/librarianActs.js).
const low = (v) => clean(v).toLowerCase().replace(/[’‘]/g, "'").replace(/^["“]+|["”]+$/g, '');
export const PLAN_FIELDS = ['Readers should believe', 'The truth', 'About', 'Begins in', 'Comes out in', 'How noticeable', 'Plan'];
const FIND = [[/believe|assume|think/, 'assume'], [/truth/, 'truth'], [/about|concern/, 'about'], [/begin|plant|start/, 'plant'], [/come|reveal|out in/, 'reveal'], [/notice|strength|strong/, 'strength'], [/plan|how/, 'plan']];
export const planParts = (act) => { const out = {}; for (const d of act.details) { const k = FIND.find(([re]) => re.test(d.field.toLowerCase()))?.[1]; if (k) out[k] = out[k] ? `${out[k]}\n${d.value}` : d.value; } if (act.value) out.plan = [out.plan, act.value].filter(Boolean).join('\n'); return out; };

// “Book 3: The Crown, chapter 12”, “the third book”, “The Crown” → { book, chapter }
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const NUM = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export function placeIn(books, said) {
  const s = low(said); if (!s) return null;
  const byTitle = books.filter((b) => low(b.title).length > 2 && s.includes(low(b.title))).sort((a, b) => b.title.length - a.title.length)[0];
  const w = s.match(/\bbook\s+(\d+|[a-z]+)\b/)?.[1], nth = NTH.findIndex((n) => s.includes(n)), n = /^\d+$/.test(w || '') ? +w : NUM.includes(w) ? NUM.indexOf(w) + 1 : nth >= 0 ? nth + 1 : 0;
  const last = /\b(last|final)\b/.test(s), book = byTitle || (n && (books.find((b) => b.number === n) || (books.every((b) => b.number == null) && books[n - 1]))) || (last && books[books.length - 1]) || (books.length === 1 && books[0]) || null;
  const chapter = clean(said).match(/\b(chapter\s+[^,;.]+|prologue|epilogue)/i)?.[1] || '';
  return { book, chapter, number: book ? null : n };
}

export async function planMislead(act, { universeId, cards }) {
  const shelf = await loadShelf(universeId), parts = planParts(act), to = low(act.to).replace(/^(series|document|book)\s*:\s*/, '');
  let series = shelf.series.find((s) => low(s.name) === to) || null, doc = series ? null : shelf.docs.find((d) => low(d.title) === to && (d.kind || 'pdf') !== 'sheet');
  if (doc && clean(doc.series)) { series = shelf.series.find((s) => clean(s.name) === clean(doc.series)) || null; if (series) doc = null; }
  if (!series && !doc && shelf.series.length === 1 && !to) series = shelf.series[0];
  if (!series && !doc) throw new Error(to ? `There is no series or book called “${act.to}”. Make the series first on the Series & misleads page, or tell me which book it is for.` : 'Tell me which book or series this is for, and I’ll write it down again.');
  const books = series ? booksOf(series, shelf.docs) : single(doc), patch = {}, notes = [];
  for (const k of ['assume', 'truth', 'plan']) if (parts[k]) patch[k] = parts[k];
  if (parts.strength) { const l = low(parts.strength); patch.strength = (STRENGTHS.find((s) => s.id === l || s.label.toLowerCase() === l) || (/strong|clear|bold/.test(l) ? STRENGTHS[2] : /subtle|barely|faint|light/.test(l) ? STRENGTHS[0] : STRENGTHS[1])).id; }
  if (parts.about) {
    const names = parts.about.split(/[,;\n]| and /).map(low).filter(Boolean), ids = names.map((n) => cards.find((c) => low(c.title) === n)?.id);
    patch.about = [...new Set(ids.filter(Boolean))];
    const lost = names.filter((_, i) => !ids[i]); if (lost.length) notes.push(`I found no card for ${lost.join(', ')}.`);
  }
  for (const [k, word] of [['plant', 'begins'], ['reveal', 'comes out']]) if (parts[k]) {
    const p = placeIn(books, parts[k]);
    if (p?.book) { patch[`${k}_book`] = p.book.key; patch[`${k}_chapter`] = p.chapter; } else notes.push(`Choose the book it ${word} in on the Series & misleads page: ${p?.number ? `there is no book ${p.number} in the series yet` : `I couldn’t tell which one “${parts[k]}” is`}.`);
  }
  const kept = series ? await ensureSeries(series) : null, scope = { series: kept, books }, there = misleadsOf(scope, shelf.misleads).find((m) => low(m.title) === low(act.card));
  const wid = (doc || books.find((b) => b.doc)?.doc)?.world_id || '', href = `/universe/${universeId}/series?${kept ? `s=${kept.id}` : `book=${doc.id}`}&tab=misleads`;
  const same = async (id, was) => { const m = await Misleads.get(id).catch(() => null); if (m && Object.entries(was).some(([k, v]) => (m[k] || '') !== v)) throw new Error('This mislead has been changed since, so it was left alone. You can change it on the Series & misleads page.'); return m; };
  if (there) {
    const sent = stored(patch), old = Object.fromEntries(Object.keys(sent).map((k) => [k, there[k] ?? '']));
    await Misleads.update(there.id, sent); plansChanged();
    return { card: { id: there.id, title: there.title, wid, href }, note: ['It was already planned, so only these parts were changed.', ...notes].join(' '), undo: async () => { if (await same(there.id, sent)) await Misleads.update(there.id, stored(old)); plansChanged(); } };
  }
  const sent = stored({ universe_id: universeId, series_id: kept?.id || '', document_id: kept ? '' : doc.id, title: act.card, strength: 'even', ...patch }), made = readMislead(await Misleads.create(sent)); plansChanged();
  return { card: { id: made.id, title: act.card, wid, href }, note: [bookAt(books, patch.reveal_book) < 0 && !parts.reveal ? 'It doesn’t say yet where the truth comes out.' : '', ...notes].filter(Boolean).join(' '), undo: async () => { if (await same(made.id, sent)) await Misleads.delete(made.id); plansChanged(); } };
}
