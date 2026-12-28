import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { universeRecords } from '@/lib/universeRecords';
import { opened } from '@/lib/backup/links';
import { deflateSync, strToU8 } from 'fflate';

// Series of books, and misleads: what readers are meant to believe until the truth comes out.
// Both are private plans in records of their own. Nothing here is ever part of a document, its pages or its PDF.
//   BookSeries  documents belong to one by its name (their own `series` and `series_number`);
//               its `books` hold what is planned for each, and books that aren't written yet
//   Mislead     belongs to a series, or to a single document

export const Series = base44.entities.BookSeries, Misleads = base44.entities.Mislead;
export const clean = (v) => String(v ?? '').trim();
export const newKey = () => `b${Math.random().toString(36).slice(2, 10)}`;
export const DEFAULT_SECTIONS = [{ id: 'themes', title: 'Themes', text: '' }, { id: 'threads', title: 'Threads to tie up by the end', text: '' }];

// ── long texts ── a field holds 20,000 characters, so longer ones are squeezed: {"z":"…"}, a form that backups can look into
const ROOM = 19000, bytes = (s) => new Blob([s]).size;
export function pack(text) {
  if (bytes(text) <= ROOM) return text;
  const u = deflateSync(strToU8(text), { level: 9 }); let s = '';
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  const out = JSON.stringify({ z: btoa(s) });
  if (out.length > ROOM) throw Object.assign(new Error('This has grown too long to save. Move some of it into a document of its own.'), { tooLong: true });
  return out;
}
export const unpack = (v) => (v ? opened(v) : '');
const parse = (v, or) => { try { return JSON.parse(unpack(v)) ?? or; } catch { return or; } };
const listOf = (v) => { const l = parse(v, []); return Array.isArray(l) ? l : []; };

// As they are worked with: lists as lists, long texts whole. And back, for the fields in a change.
export const readSeries = (r) => ({ ...r, plot: unpack(r.plot), details: r.details ? listOf(r.details) : DEFAULT_SECTIONS, books: listOf(r.books) });
export const readMislead = (r) => ({ ...r, plan: unpack(r.plan), assume: unpack(r.assume), truth: unpack(r.truth), about: listOf(r.about), check: parse(r.check, null)?.books ? parse(r.check, null) : { books: {} } });
export const stored = (patch) => Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, typeof v === 'string' ? pack(v) : v && typeof v === 'object' ? pack(JSON.stringify(v)) : v]));

// ── books ──
const numberOf = (b) => (typeof b.number === 'number' && Number.isFinite(b.number) ? b.number : Infinity);
export const isBook = (d) => (d.kind || 'pdf') !== 'sheet';
const inOrder = (a, b) => (numberOf(a) - numberOf(b) || 0) || clean(a.title).localeCompare(clean(b.title), undefined, { numeric: true, sensitivity: 'base' });
export const docsIn = (name, docs) => docs.filter((d) => clean(d.series) === clean(name) && isBook(d));

// The books of a series in order, written or only planned: [{ key, doc: its document or null, number, title, plot }]
export function booksOf(series, docs) {
  if (!series) return [];
  const mine = docsIn(series.name, docs), kept = series.books || [], out = mine.map((d) => {
    const e = kept.find((x) => x.doc === d.id);
    return { key: e?.key || d.id, doc: d, number: typeof d.series_number === 'number' ? d.series_number : null, title: d.title || 'Untitled', plot: e?.plot || '' };
  });
  for (const e of kept) if (!mine.some((d) => d.id === e.doc)) {
    if (e.doc && docs.some((d) => d.id === e.doc)) continue; // it was moved out of the series
    out.push({ key: e.key, doc: null, number: typeof e.number === 'number' ? e.number : null, title: e.title || 'Untitled', plot: e.plot || '' });
  }
  return out.sort(inOrder);
}
export const bookAt = (books, key) => (key ? books.findIndex((b) => b.key === key || b.doc?.id === key) : -1);
export const bookName = (b, i) => `Book ${b.number ?? i + 1}: ${b.title}`;
export const single = (d) => [{ key: d.id, doc: d, number: null, title: d.title || 'Untitled', plot: '' }];

// ── whose misleads ──
export const misleadsOf = ({ series, books }, all) => all.filter((m) => (series?.id && m.series_id === series.id) || (!m.series_id && m.document_id && books.some((b) => b.doc?.id === m.document_id)))
  .sort((a, b) => (a.order || 0) - (b.order || 0) || (String(a.created_date) < String(b.created_date) ? -1 : 1));

// Everything a universe has of these. Series that documents name but nobody has planned yet come without an id.
export async function loadShelf(universeId, given = null) {
  const worlds = given ? [] : (await fetchAll(base44.entities.World, { universe_id: universeId })).map((w) => w.id);
  const none = (err) => { if (err?.status === 404 || err?.response?.status === 404) return []; throw err; }; // (the app hasn't been published with these yet)
  const [docs, series, misleads] = await Promise.all([given || universeRecords(base44.entities.Document, universeId, worlds, 'title'), fetchAll(Series, { universe_id: universeId }).catch(none), fetchAll(Misleads, { universe_id: universeId }).catch(none)]);
  return { docs, series: allSeries(series.map(readSeries), docs, universeId), misleads: misleads.map(readMislead) };
}
export function allSeries(kept, docs, universeId) {
  const names = new Set(kept.map((s) => clean(s.name))), more = [...new Set(docs.filter(isBook).map((d) => clean(d.series)).filter((n) => n && !names.has(n)))];
  return [...kept, ...more.map((name) => ({ id: '', universe_id: universeId, name, plot: '', details: DEFAULT_SECTIONS, books: [] }))].sort((a, b) => clean(a.name).localeCompare(clean(b.name), undefined, { numeric: true, sensitivity: 'base' }));
}

// Two at once (the page and a panel) must not make a series twice.
const making = new Map();
export function ensureSeries(series) {
  if (series.id) return Promise.resolve(series);
  const key = `${series.universe_id}|${clean(series.name)}`;
  if (!making.has(key)) making.set(key, (async () => {
    const there = (await Series.filter({ universe_id: series.universe_id })).find((s) => clean(s.name) === clean(series.name));
    return readSeries(there || await Series.create({ universe_id: series.universe_id, name: clean(series.name) }));
  })().finally(() => making.delete(key)));
  return making.get(key);
}

// The Librarian wrote something down: the plans that are open are read again.
const readers = new Set();
export const onPlans = (f) => { readers.add(f); return () => readers.delete(f); };
export const plansChanged = () => readers.forEach((f) => f());

export const STRENGTHS = [
  { id: 'subtle', label: 'Barely there', text: 'Most readers shouldn’t notice they are being led.' },
  { id: 'even', label: 'Even', text: 'Noticeable to someone reading closely.' },
  { id: 'strong', label: 'Strong', text: 'Readers should be quite sure of it.' },
];
export const strengthOf = (m) => STRENGTHS.find((s) => s.id === m.strength) || STRENGTHS[1];
