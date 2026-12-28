import React, { useEffect, useId, useState } from 'react';
import { Check, ChevronDown, ChevronRight, ExternalLink, Loader2, SearchCheck, Trash2, Undo2, X } from 'lucide-react';
import { bookChapters, chapterAt, chaptersIn } from '@/lib/ai/misleads';
import { KINDS, countsAt, judge } from '@/lib/series/judge';
import { STRENGTHS, bookAt, bookName, clean } from '@/lib/series/shelf';

export const muted = { color: 'hsl(var(--muted-foreground))' };
export const line = { borderColor: 'hsl(var(--border))' };
export const field = { ...line, background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' };
const TONES = { bad: { background: 'hsl(var(--destructive))', color: 'hsl(var(--destructive-foreground))' }, good: { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }, look: { background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }, none: { background: 'hsl(var(--muted))', ...muted } };
export const Verdict = ({ tone, label }) => <span data-verdict={tone} className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium" style={TONES[tone]}>{label}</span>;
const when = (d) => Date.parse(/Z|[+-]\d\d:?\d\d$/.test(d || '') ? d : `${d}Z`) || 0; // the server's times are UTC
export const isOld = (book, r) => !!book.doc && when(book.doc.updated_date) > when(r.at) + 60000;
const quoted = (s) => (/[“”"]/.test(s) ? s : `“${s}”`);

// A text field that grows with what is in it
export function Grow({ value, onChange, rows = 2, className = '', style, ...more }) {
  const fit = (el) => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; } };
  return <textarea ref={fit} rows={rows} value={value} onChange={(e) => { onChange(e.target.value); fit(e.target); }} className={`w-full resize-none overflow-hidden rounded-md border px-2.5 py-1.5 text-sm outline-none focus:ring-1 ${className}`} style={{ ...field, ...style }} {...more} />;
}

// A book, and a chapter in it: chosen from its own chapters, or typed when it isn't written yet
function Place({ label, books, book, chapter, live, onChange, hint }) {
  const id = useId(), b = books[bookAt(books, book)], [titles, setTitles] = useState([]);
  useEffect(() => {
    let on = true; setTitles([]);
    if (b?.doc) Promise.resolve(live?.docId === b.doc.id ? chaptersIn(live.html()) : bookChapters(b.doc)).then((l) => { if (on) setTitles(l.map((c) => c.title)); }, () => {});
    return () => { on = false; };
  }, [b?.doc?.id]); // eslint-disable-line
  const lost = !!b?.doc && titles.length > 0 && clean(chapter) && chapterAt(titles.map((title) => ({ title })), chapter) < 0;
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs font-medium" style={muted}>{label}</p>
      <div className="flex gap-1.5">
        {books.length > 1 && (
          <select aria-label={`${label}: book`} value={b?.key || ''} onChange={(e) => onChange(e.target.value, '')} className="min-w-0 flex-1 rounded-md border px-2 py-1.5 text-sm" style={field}>
            <option value="">Not decided</option>
            {books.map((x, i) => <option key={x.key} value={x.key}>{bookName(x, i)}{x.doc ? '' : ' (planned)'}</option>)}
          </select>
        )}
        <input aria-label={`${label}: chapter`} list={id} value={chapter || ''} disabled={books.length > 1 && !b} placeholder="Chapter (optional)" onChange={(e) => onChange(b?.key || books[0]?.key || '', e.target.value)}
          className="min-w-0 flex-1 rounded-md border px-2 py-1.5 text-sm disabled:opacity-50" style={field} />
        <datalist id={id}>{[...new Set(titles)].map((t) => <option key={t} value={t} />)}</datalist>
      </div>
      <p className="mt-0.5 text-[11px]" style={muted}>{lost ? 'There is no chapter with that title in the book just now.' : hint}</p>
    </div>
  );
}

function About({ ids, cards, onChange }) {
  const [q, setQ] = useState(''), byId = new Map(cards.map((c) => [c.id, c])), term = q.trim().toLowerCase();
  const hits = term ? cards.filter((c) => !ids.includes(c.id) && clean(c.title).toLowerCase().includes(term)).sort((a, b) => clean(a.title).toLowerCase().indexOf(term) - clean(b.title).toLowerCase().indexOf(term)).slice(0, 7) : [];
  const add = (c) => { onChange([...ids, c.id]); setQ(''); };
  return (
    <div>
      <p className="mb-1 text-xs font-medium" style={muted}>Who or what it is about</p>
      <div className="relative flex flex-wrap items-center gap-1.5 rounded-md border px-2 py-1.5" style={field}>
        {ids.map((id) => (
          <span key={id} className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))' }}>{byId.get(id)?.title || 'A deleted card'}
            <button type="button" onClick={() => onChange(ids.filter((x) => x !== id))} aria-label={`Remove ${byId.get(id)?.title || 'card'}`}><X className="h-3 w-3" /></button></span>
        ))}
        <input aria-label="Who or what it is about" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) { e.preventDefault(); add(hits[0]); } }}
          placeholder={ids.length ? 'Add another…' : 'Find a lore card…'} className="min-w-[8rem] flex-1 bg-transparent text-sm outline-none" />
        {hits.length > 0 && (
          <div className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-md border shadow-lg" style={{ ...line, background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))' }}>
            {hits.map((c) => <button key={c.id} type="button" onClick={() => add(c)} className="flex w-full items-baseline gap-2 px-3 py-1.5 text-left text-sm hover:bg-[hsl(var(--muted))]">{c.title} <span className="text-xs" style={muted}>{String(c.custom_category || c.category || '').replace(/_/g, ' ')}</span></button>)}
          </div>
        )}
      </div>
    </div>
  );
}

const canWave = (x) => x.kind === 'leak' || x.kind === 'clash' || x.loud === 'heavy';
const LOUD = { soft: 'very faint', heavy: 'too hard' };

// One mislead: what it says, and what the Librarian found.
//   live: { docId, html() } the book open in the editor · onShow(quote): goes to those words in it
export default function MisleadCard({ m, books, cards, live, onShow, open, onOpen, onChange, onRemove, onCheck, checking, move }) {
  const [tab, setTab] = useState('plan'), j = judge(m, books), about = m.about.map((id) => cards.find((c) => c.id === id)?.title).filter(Boolean).join(', ');
  const read = books.map((b, i) => ({ b, i, r: countsAt(m, b) })).filter((x) => x.r);
  const wave = (b, x) => { const key = m.check.books[b.key] ? b.key : b.doc.id, r = m.check.books[key]; onChange({ check: { ...m.check, books: { ...m.check.books, [key]: { ...r, moments: r.moments.map((y) => (y.quote === x.quote && y.kind === x.kind ? { ...y, fine: !y.fine } : y)) } } } }); };
  return (
    <article data-mislead={m.title || ''} className="rounded-xl border" style={{ ...line, background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}>
      <button type="button" onClick={onOpen} aria-expanded={open} className="flex w-full items-center gap-2 px-4 py-3 text-left">
        {open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{m.title || 'Unnamed mislead'}{about && <span className="font-normal" style={muted}> · {about}</span>}</span>
          {!open && clean(m.assume) && <span className="block truncate text-xs" style={muted}>Readers should believe: {m.assume}</span>}
        </span>
        {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : <Verdict {...j} />}
      </button>
      {open && (
        <div className="space-y-4 border-t px-4 pb-4 pt-3" style={line}>
          <div className="flex gap-1" role="tablist">
            {[['plan', 'The plan'], ['found', 'What the Librarian found']].map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className="rounded-md px-3 py-1.5 text-xs font-medium" style={tab === k ? TONES.good : TONES.none}>{label}</button>
            ))}
          </div>
          {tab === 'plan' ? (<>
            <label className="block"><span className="mb-1 block text-xs font-medium" style={muted}>Short name</span>
              <input value={m.title || ''} onChange={(e) => onChange({ title: e.target.value })} placeholder="The loyal steward" className="w-full rounded-md border px-2.5 py-1.5 text-sm" style={field} /></label>
            <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))]">
              <label className="block"><span className="mb-1 block text-xs font-medium" style={muted}>What readers should believe</span>
                <Grow value={m.assume || ''} onChange={(v) => onChange({ assume: v })} rows={3} placeholder="That the steward has been poisoning the queen." /></label>
              <label className="block"><span className="mb-1 block text-xs font-medium" style={muted}>The truth</span>
                <Grow value={m.truth || ''} onChange={(v) => onChange({ truth: v })} rows={3} placeholder="The steward is the one keeping her alive." /></label>
            </div>
            <About ids={m.about} cards={cards} onChange={(about2) => onChange({ about: about2 })} />
            {books.length > 0 && (
              <div className="grid gap-4 grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))]">
                <Place label="It begins in" books={books} book={m.plant_book} chapter={m.plant_chapter} live={live} onChange={(b, c) => onChange({ plant_book: b, plant_chapter: c })} hint="Before this, readers should have no idea." />
                <Place label="The truth comes out in" books={books} book={m.reveal_book} chapter={m.reveal_chapter} live={live} onChange={(b, c) => onChange({ reveal_book: b, reveal_chapter: c })} hint="Until then, nothing may give it away." />
              </div>
            )}
            <div>
              <p className="mb-1 text-xs font-medium" style={muted}>How noticeable should it be?</p>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="How noticeable should it be?">
                {STRENGTHS.map((s) => <button key={s.id} type="button" role="radio" aria-checked={(m.strength || 'even') === s.id} title={s.text} onClick={() => onChange({ strength: s.id })} className="rounded-md px-3 py-1.5 text-xs font-medium" style={(m.strength || 'even') === s.id ? TONES.good : TONES.none}>{s.label}</button>)}
              </div>
              <p className="mt-1 text-[11px]" style={muted}>{(STRENGTHS.find((s) => s.id === m.strength) || STRENGTHS[1]).text}</p>
            </div>
            <label className="block"><span className="mb-1 block text-xs font-medium" style={muted}>How you mean to do it</span>
              <Grow value={m.plan || ''} onChange={(v) => onChange({ plan: v })} placeholder="Scenes, glances, things left unsaid. Only you and the Librarian read this." /></label>
            <div className="flex flex-wrap items-center gap-3">
              {move}
              <button type="button" onClick={onRemove} className="ml-auto flex items-center gap-1 text-xs hover:opacity-70" style={{ color: 'hsl(var(--destructive))' }}><Trash2 className="h-3.5 w-3.5" /> Delete this mislead</button>
            </div>
          </>) : (<>
            {j.notes.length > 0 && <ul className="space-y-1.5 text-sm">{j.notes.map((n) => <li key={n.text} className="flex gap-2"><span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: n.bad ? 'hsl(var(--destructive))' : 'hsl(var(--muted-foreground))' }} />{n.text}</li>)}</ul>}
            {j.tone === 'good' && <p className="text-sm">So far this works: readers are led there without being pushed, and nothing gives it away.</p>}
            {!read.length && <p className="text-sm" style={muted}>The Librarian hasn’t read for this one yet.</p>}
            {onCheck && <button type="button" onClick={onCheck} disabled={checking} className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-50" style={line}><SearchCheck className="h-3.5 w-3.5" /> Check only this one</button>}
            {read.map(({ b, i, r }) => (
              <section key={b.key} className="space-y-2">
                <h4 className="flex flex-wrap items-baseline gap-2 text-xs font-semibold">{books.length > 1 ? bookName(b, i) : b.title}
                  <span className="font-normal" style={muted}>read {new Date(r.at).toLocaleDateString()}{isOld(b, r) ? ' · the book has changed since' : ''}</span></h4>
                {!r.moments.length && <p className="text-xs" style={muted}>Nothing here touches it.</p>}
                {r.moments.map((x, k) => (
                  <div key={k} data-moment={x.kind} className={`space-y-1.5 rounded-lg border p-3 text-xs ${x.fine ? 'opacity-60' : ''}`} style={line}>
                    <p className="flex flex-wrap items-center gap-2"><span className="font-semibold" style={{ color: canWave(x) && !x.fine ? 'hsl(var(--destructive))' : 'hsl(var(--primary))' }}>{KINDS[x.kind].label}{LOUD[x.loud] ? `, ${LOUD[x.loud]}` : ''}</span><span style={muted}>{x.chapter}</span></p>
                    <p><span style={muted}>{x.exact ? '' : 'Not your exact words: '}</span>{quoted(x.quote)}</p>
                    {x.why && <p>{x.why}</p>}
                    {x.advice && !x.fine && <p><span style={muted}>Try: </span>{x.advice}</p>}
                    <div className="flex items-center gap-3">
                      {x.exact && live?.docId === b.doc?.id && b.doc && onShow ? <button type="button" onClick={() => onShow(x.quote)} className="underline">Show in the text</button>
                        : b.doc && <a href={`/world/${b.doc.world_id}/documents/${b.doc.id}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 underline">Open the book <ExternalLink className="h-3 w-3" /></a>}
                      {canWave(x) && <button type="button" onClick={() => wave(b, x)} className="ml-auto flex items-center gap-1 hover:opacity-70" style={muted}>{x.fine ? <><Undo2 className="h-3 w-3" /> Count it again</> : <><Check className="h-3 w-3" /> It’s fine</>}</button>}
                    </div>
                  </div>
                ))}
              </section>
            ))}
          </>)}
        </div>
      )}
    </article>
  );
}
