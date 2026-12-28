import { bookAt, bookName, pack, strengthOf } from '@/lib/series/shelf';

// What the Librarian's findings about a mislead add up to. (How they are found: ai/misleads.js)

export const KINDS = {
  plant: { label: 'Leads readers on', one: 'hint' },
  clue: { label: 'Fair clue to the truth', one: 'fair clue' },
  leak: { label: 'Gives the truth away', one: 'giveaway' },
  clash: { label: 'Can’t be squared with the truth', one: 'unfair moment' },
  reveal: { label: 'The truth comes out', one: 'reveal' },
};

// A mislead's findings with one book's added. Kept small enough to store: what matters least goes first.
const WEIGHT = (x) => (x.kind === 'plant' ? { heavy: 4, right: 2, soft: 1 }[x.loud] : { leak: 6, clash: 6, reveal: 5, clue: 3 }[x.kind]) + (x.exact ? 0.5 : 0);
export function withBook(check, key, moments, more = {}) {
  const fine = new Set((check?.books?.[key]?.moments || []).filter((x) => x.fine).map((x) => `${x.kind}|${x.quote}`)); // what the writer waved through stays so
  moments = moments.map((x) => (fine.has(`${x.kind}|${x.quote}`) ? { ...x, fine: true } : x));
  const next = { books: { ...(check?.books || {}), [key]: { at: new Date().toISOString(), n: tally(moments), moments: [...moments].sort((a, b) => a.at - b.at), ...(more.missed ? { missed: more.missed } : {}) } } };
  for (;;) {
    try { pack(JSON.stringify(next)); return next; } catch {
      const big = Object.values(next.books).sort((a, b) => b.moments.length - a.moments.length)[0];
      if (!big?.moments.length) return next;
      const least = big.moments.reduce((a, b) => (WEIGHT(b) < WEIGHT(a) ? b : a)); big.moments = big.moments.filter((x) => x !== least);
    }
  }
}
// How many of each there were (the moments themselves may be trimmed)
function tally(list) {
  const n = { plant: 0, heavy: 0, soft: 0, clue: 0, leak: 0, clash: 0, reveal: 0 }, by = {};
  for (const x of list) { n[x.kind] += 1; if (x.kind === 'plant') { if (x.loud !== 'right') n[x.loud] += 1; by[x.chapter] = (by[x.chapter] || 0) + 1; } }
  const [chapter, times] = Object.entries(by).sort((a, b) => b[1] - a[1])[0] || [];
  return { ...n, ...(times > 3 ? { crowd: [chapter, times] } : {}) };
}

const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
/**
 * What the findings add up to, over all the books: { tone: 'none' | 'good' | 'look' | 'bad', label, notes: [{ bad, text }] }
 * notes are in plain words, the most important first. Moments the writer said are fine don't count.
 */
export function judge(m, books) {
  const got = m.check?.books || {}, at = books.map((b) => { const r = got[b.key] || (b.doc && got[b.doc.id]); return r ? { ...r, n: counted(r) } : null; });
  const from = Math.max(0, bookAt(books, m.plant_book)), to = bookAt(books, m.reveal_book), end = to < 0 ? books.length - 1 : to, notes = [], say = (text, bad = false) => notes.push({ text, bad });
  if (!at.some(Boolean)) return { tone: 'none', label: 'Not checked yet', notes: [] };
  const span = at.map((r, i) => ({ r, i, b: books[i] })).filter(({ i, r }) => r && i >= from && i <= end), sum = (k) => span.reduce((n, x) => n + x.r.n[k], 0), name = (i) => bookName(books[i], i);
  const leaks = at.reduce((n, r) => n + (r?.n.leak || 0), 0), plants = sum('plant'), heavy = sum('heavy'), clash = at.reduce((n, r) => n + (r?.n.clash || 0), 0);
  if (leaks) say(`The truth shows too early in ${many(leaks, 'place')}.`, true);
  if (clash) say(`${many(clash, 'moment')} can’t be squared with the truth. Readers may feel cheated when it comes out.`, true);
  const pushy = heavy >= 3 || (heavy >= 1 && heavy / Math.max(1, plants) > 0.5), light = strengthOf(m).id === 'subtle' && heavy > 0;
  if (pushy || light) say(`Heavy-handed: ${heavy} of ${many(plants, 'hint')} push${heavy === 1 ? 'es' : ''} too hard.`, true);
  for (const { r, i } of span) if (r.n.crowd) say(`“${r.n.crowd[0]}” in ${name(i)} hints at it ${r.n.crowd[1]} times. Once or twice is usually enough in a chapter.`);
  if (span.length && !plants) say(`Nothing in ${span.length === 1 ? name(span[0].i) : 'the books read so far'} leads readers to believe it yet.`, true);
  else for (const { r, i } of span) if (!r.n.plant && i !== end) say(`Nothing in ${name(i)} keeps the belief going. After a whole book, readers may have forgotten.`);
  if (plants && sum('soft') === plants) say('Every hint is very faint. Most readers may never form the wrong idea.');
  const told = to >= 0 && at[to]; // the book it comes out in has been read
  if (told && !told.n.reveal) say(`The truth doesn’t clearly come out in ${name(to)}, where you planned it.`, true);
  if (to >= 0 && to >= from && span.length === to - from + 1 && plants && !sum('clue')) say('There is no fair clue to the truth before it comes out. One or two, easy to miss, make a reveal feel earned.');
  const missed = at.reduce((n, r) => n + (r?.missed || 0), 0); if (missed) say(`${many(missed, 'part')} couldn’t be read. Check again to fill ${missed === 1 ? 'it' : 'them'} in.`);
  notes.sort((a, b) => b.bad - a.bad);
  const label = leaks ? 'Gives itself away' : clash ? 'Not quite fair' : pushy || light ? 'Too heavy-handed' : span.length && !plants ? 'Not planted yet' : told && !told.n.reveal ? 'Reveal is missing' : notes.length ? 'Worth a look' : 'Working';
  return { tone: notes.some((n) => n.bad) ? 'bad' : notes.length ? 'look' : 'good', label, notes };
}
// the counts, less what the writer said is fine
function counted(r) {
  const n = { plant: 0, heavy: 0, soft: 0, clue: 0, leak: 0, clash: 0, reveal: 0, ...r.n };
  for (const x of r.moments.filter((y) => y.fine)) { if (x.kind === 'plant') { if (x.loud === 'heavy') n.heavy -= 1; } else if (x.kind === 'leak' || x.kind === 'clash') n[x.kind] -= 1; }
  return n;
}
export const countsAt = (m, book) => { const r = m.check?.books?.[book.key] || (book.doc && m.check?.books?.[book.doc.id]); return r ? { ...r, n: counted(r) } : null; };
