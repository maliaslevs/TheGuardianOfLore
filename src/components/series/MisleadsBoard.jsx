import React, { useEffect, useRef, useState } from 'react';
import { EyeOff, Loader2, Plus, SearchCheck } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { changeAISettings, useAISettings } from '@/lib/aiSettings';
import { bookChapters, chaptersIn, checkMisleads, planReading } from '@/lib/ai/misleads';
import { countsAt, judge, withBook } from '@/lib/series/judge';
import { bookAt, bookName, clean, misleadsOf } from '@/lib/series/shelf';
import { confirmDelete, confirmDialog } from '@/lib/dialogs';
import { fetchAll } from '@/lib/fetchAll';
import { aiRoom } from '@/lib/llm';
import { toast } from '@/components/ui/use-toast';
import MisleadCard, { Verdict, field, line, muted } from '@/components/series/MisleadCard';

// Each mislead against the books: where it begins, is kept up and comes out, and what was found there
function Track({ books, list, onPick }) {
  return (
    <div className="overflow-x-auto rounded-xl border" style={{ ...line, background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}>
      <table className="w-full text-left text-xs">
        <thead><tr className="border-b" style={line}>
          <th className="px-3 py-2 font-medium" style={muted}>Mislead</th>
          {books.map((b, i) => <th key={b.key} className="min-w-[8.5rem] px-3 py-2 font-medium" title={b.title}><span className="line-clamp-2">{bookName(b, i)}</span>{!b.doc && <span className="font-normal" style={muted}>not written yet</span>}</th>)}
        </tr></thead>
        <tbody>{list.map((m) => {
          const from = bookAt(books, m.plant_book), to = bookAt(books, m.reveal_book), j = judge(m, books);
          return (
            <tr key={m.id} className="border-b align-top last:border-0" style={line}>
              <td className="px-3 py-2"><button type="button" onClick={() => onPick(m.id)} className="mb-1 block text-left font-semibold hover:underline">{m.title || 'Unnamed mislead'}</button><Verdict {...j} /></td>
              {books.map((b, i) => {
                const r = countsAt(m, b), word = i === to ? 'Truth comes out' : i === from ? 'Begins' : i > Math.max(0, from) && (to < 0 ? from >= 0 : i < to) ? 'Kept up' : '';
                const bits = r ? [r.n.plant && `${r.n.plant} hint${r.n.plant === 1 ? '' : 's'}`, r.n.heavy > 0 && `${r.n.heavy} too hard`, r.n.clue && `${r.n.clue} fair clue${r.n.clue === 1 ? '' : 's'}`, r.n.leak > 0 && `gives it away ×${r.n.leak}`, r.n.clash > 0 && `unfair ×${r.n.clash}`, r.n.reveal && 'truth told'].filter(Boolean) : [];
                return <td key={b.key} className="px-3 py-2" style={word ? { background: 'hsl(var(--muted) / 0.45)' } : undefined}>{word && <span className="block font-medium">{word}</span>}
                  <span className="block" style={r && (r.n.leak > 0 || r.n.clash > 0) ? { color: 'hsl(var(--destructive))' } : muted}>{r ? bits.join(', ') || 'nothing found' : word && b.doc ? 'not read yet' : ''}</span></td>;
              })}
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

/**
 * The misleads of a series or a single book: planned here, and checked by the Librarian.
 *   scope: { series, books } · api: useSeriesShelf · focus: the key of the book that is open beside it
 *   live: { docId, html() } that book as it is in its editor · onShow(quote) · places: where a mislead may be moved to
 */
export default function MisleadsBoard({ scope, api, focus = '', live, onShow, places = null, small = false }) {
  const { user } = useAuth(), ai = useAISettings(), canCheck = !!(ai.enabled && ai.extras?.misleads);
  const { books, series } = scope, list = scope.lost || misleadsOf(scope, api.shelf.misleads), written = books.filter((b) => b.doc);
  const [open, setOpen] = useState(''), [cards, setCards] = useState([]), [which, setWhich] = useState(focus || 'all'), [run, setRun] = useState(null), [busy, setBusy] = useState(false);
  const job = useRef(0), uid = scope.universeId;
  useEffect(() => () => { job.current = -1; }, []);
  useEffect(() => { let on = true; if (uid) fetchAll(base44.entities.LoreEntry, { universe_id: uid }, 'title').then((l) => { if (on) setCards(l.map(({ id, title, category, custom_category }) => ({ id, title, category, custom_category }))); }, console.error); return () => { on = false; }; }, [uid]);

  const add = async () => {
    setBusy(true);
    try {
      const kept = series && await api.seriesFor(series);
      const made = await api.addMislead({ series_id: kept?.id || '', document_id: kept ? '' : books[0]?.doc?.id || '', order: list.reduce((n, m) => Math.max(n, m.order || 0), 0) + 1, title: '', plant_book: focus || books[0]?.key || '' });
      setOpen(made.id);
    } catch (err) { console.error(err); toast({ title: 'Could not add a mislead', description: 'Please try again.', variant: 'destructive' }); }
    setBusy(false);
  };
  const remove = async (m) => {
    if (!(await confirmDelete(`“${m.title || 'this mislead'}”`, 'The plan and what the Librarian found go with it. Your books are not touched. This can’t be undone.'))) return;
    try { await api.removeMislead(m.id); } catch (err) { console.error(err); toast({ title: 'Could not delete it', description: 'Please try again.', variant: 'destructive' }); }
  };

  const check = async (only = null) => {
    const some = (only ? [only] : list).filter((m) => clean(m.assume) || clean(m.truth));
    if (!some.length) { setRun({ over: true, error: 'Write down what readers should believe, and the truth, first. Then there is something to check.' }); return; }
    const mine = ++job.current, on = () => job.current === mine, put = (p) => { if (on()) setRun((r) => ({ ...r, ...p })); };
    setRun({ note: 'Opening the books…', done: 0, total: 0, ids: some.map((m) => m.id) });
    try {
      const room = await aiRoom();
      if (room.small) throw new Error(`Your AI, “${room.small}”, is too small for this: it can only take in a page or two at once. Choose a bigger one in AI Settings, such as gemma4:e4b-it-qat.`);
      if (room.heavy) throw new Error(`${room.heavy.text} Choose a lighter one in AI Settings, or press “Test connection” there to use this one anyway.`);
      const plan = await planReading(books, which === 'all' || !books.some((b) => b.key === which) ? written.map((b) => b.key) : [which], (b) => (live?.docId === b.doc.id ? chaptersIn(live.html()) : bookChapters(b.doc)));
      if (!on()) return;
      if (!plan.total) throw new Error('There are no words to read here yet.');
      if (plan.total > 40 && !(await confirmDialog({ title: `Read ${plan.jobs.length === 1 ? 'this book' : `${plan.jobs.length} books`}?`, message: `That is ${plan.total} parts, with one question to your AI for each. ${room.local ? 'On your own computer that can take hours: leave this open, or check one book at a time.' : 'It takes some minutes, and uses that much of your AI plan.'} Every book is kept as soon as it has been read.`, confirmLabel: 'Start reading' }))) { put({ over: true, stopped: true }); return; }
      put({ total: plan.total });
      const names = new Map(cards.map((c) => [c.id, c.title]));
      const failed = await checkMisleads({
        books, misleads: some, plan, stop: () => !on(), about: (m) => m.about.map((id) => names.get(id)).filter(Boolean).join(', '),
        onPart: (done, total, book) => put({ done, total, note: `Reading ${book.title}…` }),
        onBook: (book, found, more) => { for (const m of some) { const now = api.now.current?.misleads.find((x) => x.id === m.id); if (now) api.changeMislead(m.id, { check: withBook(now.check, book.key, found[m.id], more) }); } },
      });
      put({ over: true, failed });
    } catch (err) { console.error(err); put({ over: true, error: err?.message || 'Something went wrong. Please try again.' }); }
  };
  const stop = () => { job.current += 1; setRun((r) => ({ ...r, over: true, stopped: true })); };
  const turnOn = async () => { try { await changeAISettings(user, (s) => ({ extras: { ...s.extras, misleads: true } })); } catch (err) { console.error(err); toast({ title: 'Your AI settings could not be saved', description: 'Please try again.', variant: 'destructive' }); } };
  const going = run && !run.over;

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 text-xs" style={muted}><EyeOff className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <span>Only you and the Librarian see these. They are never part of a book, its pages or its PDF.</span></p>
      {!scope.lost && (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={add} disabled={busy} className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium disabled:opacity-50" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}><Plus className="h-4 w-4" /> New mislead</button>
          {list.length > 0 && written.length > 0 && canCheck && (<>
            {written.length > 1 && (
              <select aria-label="What to read" value={which} onChange={(e) => setWhich(e.target.value)} disabled={going} className="min-w-0 max-w-[16rem] rounded-md border px-2 py-1.5 text-sm" style={field}>
                <option value="all">All the books, in order</option>
                {written.map((b) => <option key={b.key} value={b.key}>{bookName(b, books.indexOf(b))}</option>)}
              </select>
            )}
            {going ? <button type="button" onClick={stop} className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-[hsl(var(--muted))]" style={line}>Stop</button>
              : <button type="button" onClick={() => check()} className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-[hsl(var(--muted))]" style={line}><SearchCheck className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} /> Check with the Librarian</button>}
          </>)}
          {list.length > 0 && !canCheck && (ai.enabled
            ? <button type="button" onClick={turnOn} title="Turns on “Mislead checker” in AI Settings" className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-[hsl(var(--muted))]" style={line}>Let the Librarian check them</button>
            : <span className="text-xs" style={muted}>To have the Librarian check them against your books, turn on AI in AI Settings (in the profile menu).</span>)}
        </div>
      )}
      {going && <p role="status" className="flex items-center gap-2 text-xs" style={muted}><Loader2 className="h-3.5 w-3.5 animate-spin" /> {run.note}{run.total > 1 ? ` ${run.done} of ${run.total} parts` : ''}</p>}
      {run?.over && (run.error ? <p role="status" className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>{run.error}</p>
        : <p role="status" className="text-xs" style={muted}>{run.stopped ? 'Stopped. Books that were read to the end are kept.' : `Done. AI can be mistaken, so check each point yourself.${run.failed ? ` ${run.failed} part${run.failed === 1 ? '' : 's'} couldn’t be read.` : ''}`}</p>)}
      {list.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed px-6 py-8 text-center" style={line}>
          <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>What should your readers get wrong?</p>
          <p className="mx-auto mt-1 max-w-md text-xs" style={muted}>Write down what they should believe, what is really true, and where the truth comes out{series ? ', even if that is several books away' : ''}. The Librarian can then read your {series ? 'books' : 'book'} and tell you where it works, where it pushes too hard, and where it gives itself away.</p>
        </div>
      ) : (<>
        {!small && books.length > 1 && <Track books={books} list={list} onPick={setOpen} />}
        <div className="space-y-3">{list.map((m) => (
          <MisleadCard key={m.id} m={m} books={books} cards={cards} live={live} onShow={onShow} open={open === m.id} onOpen={() => setOpen(open === m.id ? '' : m.id)} checking={!!going && run.ids.includes(m.id)}
            onChange={(patch) => api.changeMislead(m.id, patch)} onRemove={() => remove(m)} onCheck={canCheck && written.length && !scope.lost ? () => check(m) : null} move={places?.(m)} />
        ))}</div>
      </>)}
    </div>
  );
}
