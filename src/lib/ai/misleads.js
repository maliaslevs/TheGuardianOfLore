import { invokeLLM, contextBudget } from '@/lib/llm';
import { bare, chaptersOf, holds, partsOf, plain } from '@/lib/ai/continuity';
import { fetchBytes, openPdf, pdfText } from '@/lib/pdfDocs';
import { readLong } from '@/lib/longText';
import { bookAt, bookName, clean, strengthOf } from '@/lib/series/shelf';
import { KINDS } from '@/lib/series/judge';

// Reading books for how their misleads are doing. The books are read in parts, in order. For each part the AI
// only lists the moments that touch a mislead, with the words they are in; what they add up to over the whole
// series is worked out here (see series/judge.js), so that a small AI can do it too.
//   a moment: { kind, loud, quote, why, advice, chapter, at: which chapter it is (from 0), exact: the words are really there }
const LOUD = ['soft', 'right', 'heavy'];

// ── the text of a book ──
const PDF_CHAPTER = /^\s*(chapter|part|prologue|epilogue|interlude)\b[^.!?]{0,60}$/i;
function pdfChapters(text) {
  const out = []; let cur = { title: 'The beginning', text: '' };
  for (const l of String(text || '').split('\n')) { if (PDF_CHAPTER.test(l)) { out.push(cur); cur = { title: l.trim(), text: '' }; } cur.text += `${l}\n`; }
  return [...out, cur].filter((c) => c.text.trim().length > 1);
}
// By Heading 1, as the Chapters panel has them; by Heading 2 when there are none.
export function chaptersIn(html) { const big = chaptersOf(html, /^H1$/); return big.length > 1 || /<h1[\s>]/i.test(html || '') ? big : chaptersOf(html); }

const read = new Map(); // one book is read once until it changes
export function bookChapters(doc) {
  const key = `${doc.id}|${doc.updated_date}`;
  if (!read.has(key)) {
    if (read.size > 12) read.clear();
    const job = (async () => {
      if (doc.kind === 'written') return chaptersIn(await readLong(doc, 'body'));
      const text = await readLong(doc, 'text_content');
      if (text.trim() || !doc.file_url) return pdfChapters(text);
      const pdf = await openPdf(await fetchBytes(doc.file_url));
      try { return pdfChapters(await pdfText(pdf)); } finally { pdf.destroy(); }
    })();
    job.catch(() => read.delete(key)); read.set(key, job);
  }
  return read.get(key);
}
export const chapterAt = (chapters, title) => (clean(title) ? chapters.findIndex((c) => plain(c.title) === plain(title)) : -1);

// ── where a passage stands ── 'early' before the mislead begins · 'before' the reveal · 'reveal' in the very chapter · 'near' in the book, but no chapter is known · 'after' · 'open' it isn't decided where the truth comes out
export function stageOf(m, books, bi, chapters, ci) {
  const from = bookAt(books, m.plant_book), to = bookAt(books, m.reveal_book);
  if (to >= 0 && bi > to) return 'after';
  if (to === bi) {
    const at = chapterAt(chapters, m.reveal_chapter);
    if (at < 0) return 'near';
    return ci > at ? 'after' : ci === at ? 'reveal' : 'before';
  }
  if (from >= 0 && (bi < from || (bi === from && ci < chapterAt(chapters, m.plant_chapter)))) return 'early';
  return to < 0 ? 'open' : 'before';
}
const WHERE = {
  early: 'This passage comes before the mislead is meant to begin. Readers should know nothing of it yet.',
  before: 'This passage comes before the truth is told. Readers should still believe the false thing.',
  near: 'The truth is told somewhere in this book. It may be in this passage.',
  reveal: 'The truth is meant to come out in this chapter.',
  open: 'The writer has not decided yet where the truth comes out. If it is told outright here, that is a reveal.',
  after: 'The truth is already out by now. Readers know it.',
};

const words = { type: 'string' };
const SCHEMA = {
  type: 'object',
  properties: { moments: { type: 'array', items: { type: 'object', properties: {
    mislead: { type: 'number', description: 'The number of the mislead' }, kind: { type: 'string', enum: Object.keys(KINDS) }, loud: { type: 'string', enum: LOUD },
    quote: { type: 'string', description: 'The exact words in the passage' }, why: words, advice: words,
  } } } },
  required: ['moments'],
};

export function promptFor({ misleads, stages, about, book, chapter, text }) {
  return `You are an editor helping a novelist keep secrets from readers. A mislead is something readers are led to believe that isn't true, until the truth comes out. Good misleads are fair and light: nothing on the page is a lie, a first-time reader draws the wrong conclusion by themselves, and on a second reading everything fits. Read the passage twice: first as someone who knows nothing, then as someone who knows the truth.

THE MISLEADS (the writer's secret notes, never shown to readers)
${misleads.map((m, i) => `[${i + 1}] ${m.title || 'Untitled'}${about(m) ? ` (about ${about(m)})` : ''}
  Readers should believe: ${clean(m.assume) || '(not written down)'}
  The truth: ${clean(m.truth) || '(not written down)'}${clean(m.plan) ? `\n  The writer's plan: ${clean(m.plan).slice(0, 800)}` : ''}
  How noticeable it should be: ${strengthOf(m).label.toLowerCase()}. ${strengthOf(m).text}
  ${WHERE[stages[i]]}`).join('\n')}

=== THE PASSAGE (${book}, “${chapter}”) ===
${text}
=== END OF THE PASSAGE ===

List the moments in the passage that touch one of the misleads. For each:
- mislead: its number.
- kind, one of:
  "plant": it leads readers towards the false belief, quietly (a gesture, a detail) or loudly.
  "leak": the truth hasn't come out yet, and someone who reads only this line, knowing nothing, would now suspect the truth. A narrator or a character's thoughts saying the truth, or part of it, is always a leak.
  "clue": a small, innocent detail that fits the truth, and that only someone who already knows the truth would notice. If it names or explains the truth, it is a leak and not a clue.
  "clash": the page itself says the FALSE thing in a way that would be cheating, so that readers feel lied to later: the narrator says the false thing as plain fact, or a character who knows the truth thinks the false thing in private. A character who is lying or mistaken is not a clash. Words that say the TRUE thing are never a clash; they are a leak.
  "reveal": the truth is told, where the writer means it to be.
- loud, for a plant: "soft" when hardly anyone would catch it, "right" when it does its work without being noticed, "heavy" when readers feel pushed: it is spelled out, repeated, or a character explains it for the readers' sake.
- quote: copy the words exactly from the passage (at most 200 letters).
- why: one short, plain sentence to the writer.
- advice: only when something should change, how to change it: cut it, say it once, let someone else notice it, move it earlier or later. Never write new sentences for the book and never invent anything about its world. Otherwise an empty string.
Go through the passage from the first line to the last, and list the quiet moments as well as the loud ones. Most passages touch no mislead at all. Then give an empty list; that is a good answer. Don't list a moment just because it names the character.`;
}

const norm = (kind, stage) => (kind === 'reveal' && (stage === 'before' || stage === 'early') ? 'leak' : kind === 'leak' && (stage === 'reveal' || stage === 'after') ? 'reveal' : kind);
const listIn = (r) => (Array.isArray(r?.moments) ? r.moments : Array.isArray(r?.response?.moments) ? r.response.moments : []);

/** What reading these books takes. chaptersFor(book) → its chapters. */
export async function planReading(books, which, chaptersFor) {
  const budget = await contextBudget(), near = budget <= 40000, size = near ? Math.max(2500, Math.min(7000, budget - 6000)) : 16000, jobs = [];
  for (const b of books.filter((x) => x.doc && which.includes(x.key))) {
    const bi = books.indexOf(b), chapters = await chaptersFor(b);
    jobs.push({ book: b, bi, chapters, parts: chapters.flatMap((c, ci) => partsOf(c.text, size).filter((t) => t.trim()).map((text) => ({ ci, chapter: c.title, text }))) });
  }
  return { jobs, total: jobs.reduce((n, j) => n + j.parts.length, 0), abreast: near ? 1 : 3 };
}

/**
 * Reads the books, one after another. onPart(done, total, book) after each part; onBook(book, found) when one has been
 * read whole: found is { mislead id: [moments] }; stop() says whether to leave off (a book that isn't finished is not kept).
 * Returns the parts that could not be read.
 */
export async function checkMisleads({ books, misleads, plan, about = () => '', onPart, onBook, stop = () => false }) {
  let done = 0, failed = 0, last = null;
  for (const job of plan.jobs) {
    const found = Object.fromEntries(misleads.map((m) => [m.id, []])), got = []; let next = 0, bad = 0;
    const one = async () => {
      while (next < job.parts.length && !stop()) {
        const n = next++, p = job.parts[n], stages = misleads.map((m) => stageOf(m, books, job.bi, job.chapters, p.ci));
        try {
          const res = await invokeLLM({ model: 'claude_sonnet_4_6', response_json_schema: SCHEMA, prompt: promptFor({ misleads, stages, about, book: bookName(job.book, job.bi), chapter: p.chapter, text: p.text }) });
          got[n] = listIn(res).map((x) => {
            const i = Math.round(Number(x?.mislead)) - 1, m = misleads[i], quote = bare(x?.quote).slice(0, 300);
            if (!m || !KINDS[x.kind] || !quote) return null;
            const kind = norm(x.kind, stages[i]);
            return [m.id, { kind, ...(kind === 'plant' ? { loud: LOUD.includes(x.loud) ? x.loud : 'right' } : {}), quote, why: clean(x.why).slice(0, 400), advice: clean(x.advice).slice(0, 400), chapter: p.chapter, at: p.ci, exact: holds(p.text, x.quote) }];
          }).filter(Boolean);
        } catch (err) { console.error(err); last = err; bad += 1; failed += 1; if (failed >= 3 && failed === done + 1) throw err; }
        done += 1; if (!stop()) onPart(done, plan.total, job.book);
      }
    };
    await Promise.all(Array.from({ length: plan.abreast }, one));
    if (stop()) return failed;
    if (bad === job.parts.length && bad) continue; // nothing of it was read: what was known before stays
    for (const [id, x] of got.flat().filter(Boolean)) if (!found[id].some((y) => y.kind === x.kind && plain(y.quote) === plain(x.quote))) found[id].push(x);
    await onBook(job.book, found, { missed: bad, chapters: job.chapters.map((c) => c.title) });
  }
  if (failed && failed === plan.total) throw last;
  return failed;
}
