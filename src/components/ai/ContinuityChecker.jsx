import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SearchCheck, X, Loader2, ExternalLink, Check } from 'lucide-react';
import { gatherKnowledge } from '@/lib/loreKnowledge';
import { chaptersOf, readingPlan, checkContinuity } from '@/lib/ai/continuity';

const muted = { color: 'hsl(var(--muted-foreground))' };
const line = { borderColor: 'hsl(var(--border))' };
const quoted = (s) => (/[“”"]/.test(s) ? s : `“${s}”`); // words with speech in them keep their own marks
const hrefOf = (it) => (it?.wid && (it.kind === 'lore' ? `/world/${it.wid}/lore/${it.id}` : it.kind === 'document' ? `/world/${it.wid}/documents/${it.id}` : it.kind === 'event' ? `/world/${it.wid}/timeline` : '')) || '';

// Reads a document beside the lore and lists what disagrees. It never changes the text.
// `html`: the text of a written document as it is now (none for a PDF, which is read from the library).
// `onShow(quote)`: goes to those words in the text.
export default function ContinuityChecker({ docId, title, html, worldId, universeId, onShow, buttonClassName }) {
  const [open, setOpen] = useState(false);
  const [which, setWhich] = useState('all');
  const [run, setRun] = useState(null); // { note, done, total, list, over, failed, error }
  const job = useRef(0);
  const chapters = useMemo(() => (open && html !== undefined ? chaptersOf(html) : []), [open, html]);
  useEffect(() => () => { job.current = -1; }, []);

  const start = async () => {
    const mine = ++job.current, on = () => job.current === mine, put = (p) => { if (on()) setRun((r) => ({ ...r, ...p })); };
    setRun({ note: 'Opening your lore…', list: [], done: 0, total: 0 });
    try {
      const kb = await gatherKnowledge({ worldId, universeId, onProgress: (note) => put({ note }) });
      if (!on()) return;
      const text = html === undefined ? (kb.items.find((it) => it.key === `document:${docId}`)?.text.split('\nText:\n').slice(1).join('\nText:\n') || '')
        : which === 'all' ? chapters.map((c) => c.text).join('\n') : chapters[+which]?.text || '';
      if (!text.trim()) throw new Error('There are no words to read here yet.');
      const plan = await readingPlan(text);
      put({ note: 'Reading beside your lore…', total: plan.parts.length });
      const failed = await checkContinuity({
        kb, plan, docId, title, stop: () => !on(),
        onPart: (found, done, total) => { if (on()) setRun((r) => ({ ...r, done, total, list: [...r.list, ...found.filter((f) => !r.list.some((x) => x.quote === f.quote && x.source === f.source))] })); },
      });
      put({ over: true, failed });
    } catch (err) { console.error(err); put({ over: true, error: err?.message || 'Something went wrong. Please try again.' }); }
  };
  const stop = () => { job.current += 1; setRun((r) => ({ ...r, over: true, stopped: true })); };
  const list = [...(run?.list || [])].sort((a, b) => (a.sure === 'clear' ? 0 : 1) - (b.sure === 'clear' ? 0 : 1)), left = list.filter((f) => !f.fine);
  const fine = (f) => setRun((r) => ({ ...r, list: r.list.map((x) => (x.quote === f.quote && x.source === f.source ? { ...x, fine: true } : x)) }));

  return (
    <>
      <button onClick={() => setOpen(true)} className={buttonClassName}><SearchCheck className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} /> Check continuity</button>
      {open && (
        <div role="dialog" aria-label="Check continuity" className="fixed right-6 top-20 z-50 flex h-[640px] max-h-[calc(100vh-6rem)] w-[440px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border text-sm shadow-2xl"
          style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', ...line }}>
          <div className="flex items-center gap-2 border-b px-4 py-3" style={line}>
            <SearchCheck className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} />
            <div className="min-w-0 flex-1"><h3 className="font-bold">Check continuity</h3><p className="truncate text-xs" style={muted}>{title}</p></div>
            <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-md p-1 hover:bg-[hsl(var(--muted))]" style={muted}><X className="h-4 w-4" /></button>
          </div>
          <div className="space-y-2 border-b px-4 py-3" style={line}>
            {!run && <p className="text-xs" style={muted}>Reads this beside your cards, timeline and other documents, and lists what disagrees. It never changes your text.</p>}
            <div className="flex gap-2">
              {chapters.length > 1 && (
                <select aria-label="What to check" value={which} onChange={(e) => setWhich(e.target.value)} disabled={run && !run.over} className="min-w-0 flex-1 rounded-md border px-2 py-1.5 text-xs" style={{ ...line, background: 'hsl(var(--background))' }}>
                  <option value="all">The whole document</option>
                  {chapters.map((c, i) => <option key={i} value={i}>{c.title}</option>)}
                </select>
              )}
              {run && !run.over
                ? <button onClick={stop} className="rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-[hsl(var(--muted))]" style={line}>Stop</button>
                : <button onClick={start} className="rounded-md px-3 py-1.5 text-xs font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>{run ? 'Check again' : 'Start checking'}</button>}
            </div>
            {run && !run.over && <p className="flex items-center gap-2 text-xs" style={muted}><Loader2 className="h-3.5 w-3.5 animate-spin" /> {run.note}{run.total > 1 ? ` ${run.done} of ${run.total} parts` : ''}</p>}
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {run?.error && <p className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>{run.error}</p>}
            {run?.over && !run.error && (
              <p className="text-xs" style={muted}>
                {run.stopped ? 'Stopped early. ' : ''}{left.length ? `${left.length} thing${left.length === 1 ? '' : 's'} to look at. AI can be mistaken, so check each against your lore.` : list.length ? 'All looked at.' : run.stopped ? 'Nothing found so far.' : 'Nothing found that disagrees with your lore. AI can miss things, so this is a help, not a promise.'}
                {run.failed ? ` ${run.failed} part${run.failed === 1 ? '' : 's'} couldn’t be read. Check again to retry.` : ''}
              </p>
            )}
            {left.map((f) => (
              <div key={`${f.quote}|${f.source}`} data-finding className="space-y-2 rounded-lg border p-3 text-xs" style={{ ...line, background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}>
                <p className="font-medium">{f.problem} {f.sure !== 'clear' && <span className="font-normal" style={muted}>(maybe)</span>}</p>
                <p><span style={muted}>{f.inText ? 'You wrote:' : 'About this (not your exact words):'}</span> {quoted(f.quote)}</p>
                <p><span style={muted}>{f.source || 'Your lore'}{f.says ? (f.inLore ? ' says:' : ' (not its exact words):') : ''}</span> {f.says && quoted(f.says)}</p>
                <div className="flex flex-wrap items-center gap-3">
                  {onShow && f.inText && <button onClick={() => onShow(f.quote)} className="underline">Show in the text</button>}
                  {hrefOf(f.item) && <a href={hrefOf(f.item)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 underline">Open {f.item.kind === 'event' ? 'the timeline' : 'it'} <ExternalLink className="h-3 w-3" /></a>}
                  <button onClick={() => fine(f)} className="ml-auto flex items-center gap-1 hover:opacity-70" style={muted}><Check className="h-3 w-3" /> It’s fine</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
