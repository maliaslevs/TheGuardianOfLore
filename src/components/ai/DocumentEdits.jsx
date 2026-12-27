import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, FilePenLine, Loader2, Undo2, X } from 'lucide-react';
import { applyEdits, planEdits } from '@/lib/ai/docEdits';
import { notYours } from '@/lib/ai/librarianActs';
import { named } from '@/lib/loreKnowledge';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };

// Changes the Librarian proposes to one document: each cell or sentence, before and after, with a tick.
// Only the ticked ones are made, and only when the button is pressed.
// `known`: all the writer said and wrote, in small letters · `live`: see LoreLibrarian
export default function DocumentEdits({ act, kb, known, live: liveNow, worldId, onChanged }) {
  const latest = useRef(liveNow), live = useRef(() => latest.current?.()).current; latest.current = liveNow; // (Undo, later, needs the document as it is then)
  const [plan, setPlan] = useState(null), [off, setOff] = useState(() => new Set()), [s, setS] = useState({});
  const [hits] = useState(() => { const l = named((kb?.items || []).filter((it) => it.kind === 'document'), act.card); return [...l.filter((d) => d.wid === worldId), ...l.filter((d) => d.wid !== worldId)]; });
  const doc = hits[0];
  useEffect(() => {
    if (!doc) return;
    planEdits(doc.id, act.edits, live).then((all) => {
      const l = all.filter((p) => !p.same).map((p) => ({ ...p, odd: p.stop ? [] : notYours({ do: 'x', card: '', value: p.value, details: [] }, known) }));
      setPlan(l); setOff(new Set(l.flatMap((p, i) => (p.doubt || p.odd.length ? [i] : [])))); // these wait for the writer to look
    }, (err) => { console.error(err); setS({ error: err.message || 'The document could not be opened.' }); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const chosen = (plan || []).filter((p, i) => !p.stop && !off.has(i)), able = (plan || []).filter((p) => !p.stop);
  const toggle = (i) => setOff((o) => { const n = new Set(o); if (!n.delete(i)) n.add(i); return n; });
  const run = async () => {
    setS({ busy: true });
    try { setS({ done: await applyEdits(doc.id, chosen, live), n: chosen.length }); onChanged(); } catch (err) { console.error(err); setS({ error: err.message || 'That didn’t work. Please try again.' }); }
  };
  const undo = async () => {
    setS((x) => ({ ...x, busy: true, error: '' }));
    try { await s.done.undo(); setS({}); onChanged(); } catch (err) { console.error(err); setS((x) => ({ ...x, busy: false, error: err.message })); }
  };
  if (s.skipped) return <p className="text-xs italic" style={muted}>Skipped: {act.card}</p>;
  const open = doc && live?.()?.key === doc.key;
  return (
    <div data-act="edit_document" className="rounded-lg border px-3 py-2 text-xs" style={{ ...line, background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
      <div className="flex items-start gap-2">
        <FilePenLine className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'hsl(var(--primary))' }} />
        <div className="min-w-0 flex-1 space-y-1 break-words">
          <p className="font-medium">Change “{doc?.title || act.card}”{doc && doc.wid !== worldId && doc.where ? ` (${doc.where})` : ''}</p>
          {hits.length > 1 && <p style={muted}>There are {hits.length} documents with this name. This is the one on {doc.where}.</p>}
          {!doc && <p style={muted}>There is no document with this name.</p>}
          {doc && !plan && !s.error && <p className="flex items-center gap-1" style={muted}><Loader2 className="h-3 w-3 animate-spin" /> Opening it…</p>}
          {plan && !plan.length && <p style={muted}>It already says all of this. Nothing needs to change.</p>}
          {plan?.length > 0 && (
            <ul className="max-h-72 divide-y overflow-y-auto" style={line}>
              {plan.map((p, i) => (
                <li key={i} className="border-inherit py-1.5" style={line}>
                  <label className="flex items-start gap-2">
                    <input type="checkbox" className="mt-0.5 shrink-0" checked={!p.stop && !off.has(i)} disabled={!!p.stop || !!s.done || s.busy} onChange={() => toggle(i)} aria-label={`Change ${p.place || p.was || p.cell}`} />
                    <span className="min-w-0 flex-1">
                      {(p.place || p.about) && <span className="block" style={muted}>{[p.place, p.about].filter(Boolean).join(' · ')}</span>}
                      <span className="block">
                        {(p.now || p.was) && <span className="line-through opacity-70">{p.now || p.was}</span>}
                        {(p.now || p.was) && <ArrowRight className="mx-1 inline h-3 w-3" />}
                        <b className="font-medium">{p.value || '(empty)'}</b>
                      </span>
                      {(p.stop || p.doubt || p.odd.length > 0) && <span className="block" style={{ color: 'hsl(var(--destructive))' }}>{p.stop || p.doubt || `Check this one: I can’t find ${p.odd.slice(0, 6).map((w) => `“${w}”`).join(', ')} in what you said or wrote.`}</span>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {act.from && <p style={muted}>From: {act.from}</p>}
          {s.error && <p style={{ color: 'hsl(var(--destructive))' }}>{s.error}</p>}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-end gap-2">
        {s.done ? (<>
          <span className="mr-auto flex items-center gap-1 font-medium" style={{ color: 'hsl(var(--primary))' }}><Check className="h-3.5 w-3.5" /> {s.n} changed</span>
          {!open && <a href={`/world/${doc.wid}/documents/${doc.id}`} target="_blank" rel="noopener noreferrer" className="underline">Open it</a>}
          <button onClick={undo} disabled={s.busy} className="flex items-center gap-1 rounded-md px-2 py-1 hover:opacity-70 disabled:opacity-40"><Undo2 className="h-3 w-3" /> Undo</button>
        </>) : (<>
          <button onClick={() => setS({ skipped: true })} disabled={s.busy} className="flex items-center gap-1 rounded-md px-2 py-1 hover:opacity-70 disabled:opacity-40"><X className="h-3 w-3" /> Skip</button>
          {able.length > 0 && (
            <button onClick={run} disabled={s.busy || !chosen.length} className="flex items-center gap-1 rounded-md px-2 py-1 font-medium disabled:opacity-40" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
              {s.busy && <Loader2 className="h-3 w-3 animate-spin" />} Make {chosen.length === 1 ? 'this change' : `these ${chosen.length} changes`}
            </button>
          )}
        </>)}
      </div>
    </div>
  );
}
