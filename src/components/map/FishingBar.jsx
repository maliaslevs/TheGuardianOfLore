import React, { useEffect, useRef, useState } from 'react';
import { Fish, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { creaturePicture } from '@/lib/sea/cards';
import { foodOf } from '@/lib/sea/fishing';
import { lengthWords } from '@/lib/sea/facts';

// What there is to catch while you walk or swim on the 3D map, what you have just caught, and your bag. f: see useFishing
const pictureOf = (c) => c?.pic || (c && !c.made && !String(c.id).startsWith('card:') ? creaturePicture(c.shape || c.id) : '');
const Picture = ({ c, className }) => { const url = pictureOf(c); return <span className={`flex shrink-0 items-center justify-center ${className}`}>{url ? <img src={url} alt="" className="h-full w-full object-contain" /> : <Fish className="h-1/2 w-1/2 opacity-40" />}</span>; };
const an = (w) => `${/^[aeiou]/i.test(w) ? 'an' : 'a'} ${w}`, soft = { color: 'hsl(var(--muted-foreground))' }, strong = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' };
const LINE = { cast: 'The line goes out…', wait: 'Waiting for a bite…', reel: 'Pulling it in…', got: '' };

export default function FishingBar({ f, onUse, metric, style, keyed = true }) {
  const { now, got, said } = f, hand = now?.hand, q = now?.line, big = 'flex min-h-10 items-center gap-2 rounded-xl px-4 py-1.5 text-sm font-semibold', key = keyed && <kbd className="hidden rounded border px-1.5 text-xs font-semibold md:inline" style={{ borderColor: 'currentColor', opacity: 0.75 }}>E</kbd>, c = got && f.kindOf(got.id);
  const use = (e) => { e.currentTarget.blur(); onUse(); }, box = useRef(null); useEffect(() => { if (got) box.current?.scrollIntoView?.({ block: 'nearest' }); }, [got]);
  return (
    <>
      {got && (
        <div ref={box} role="status" className="flex max-w-[min(26rem,calc(100vw-2rem))] items-center gap-3 rounded-xl p-3 text-xs" style={style}>
          <Picture c={c} className="h-16 w-20 rounded-lg bg-[hsl(var(--muted))] p-1" />
          <div className="min-w-0 flex-1 space-y-1.5"><p className="text-sm font-semibold">You caught {an(got.name)}{got.first ? '!' : ''}</p><p style={soft}>{lengthWords(got.long, metric)}{got.first ? ' · the first one of its kind' : ''} · it is in your bag</p>
            <div className="flex flex-wrap gap-1.5">{foodOf(c || { id: got.id }) > 0 && <Do onClick={() => f.eat(got.id)}>Eat it</Do>}<Do onClick={() => f.letGo(got.id)}>Let it go</Do>{f.town && foodOf(c || { id: got.id }) > 0 && <Do onClick={() => f.give(got.id)}>Give it to {f.town}</Do>}</div></div>
          <button type="button" onClick={f.forget} aria-label="Close" title="Keep it, and close" className="self-start rounded-md p-1 hover:bg-[hsl(var(--muted))]"><X className="h-3.5 w-3.5" /></button>
        </div>)}
      {said && <p role="status" className="max-w-[min(26rem,calc(100vw-2rem))] rounded-lg px-3 py-1.5 text-center text-xs" style={style}>{said}</p>}
      {hand && (hand.why ? <p className="rounded-lg px-3 py-1.5 text-xs" style={style}><b>{hand.c.name}</b> · {hand.why}</p> : <button type="button" onClick={use} className={big} style={{ ...style, ...strong }}>{key} Catch the {hand.c.name}</button>)}
      {q === 'bite' ? <button type="button" role="alert" onClick={use} className={`${big} motion-safe:animate-pulse`} style={{ ...style, ...strong }}>{key} Something bites. Pull it in!</button> : LINE[q] ? <button type="button" onClick={use} disabled={q === 'reel'} title={q === 'reel' ? undefined : 'Take the line in again'} className="rounded-lg px-3 py-1.5 text-xs" style={style}><Fish className="mr-1.5 inline h-3.5 w-3.5" />{LINE[q]}</button> : null}
      {now?.cast && !q && !got && <button type="button" onClick={use} className="flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-medium" style={style}>{key} Fish here</button>}
    </>
  );
}
const Do = ({ onClick, children }) => <button type="button" onClick={onClick} className="rounded-md border px-2 py-1 font-medium hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>{children}</button>;

// The bag: everything caught on this planet · worldId: to open its species cards
export function CatchBag({ f, metric, worldId, btn, style }) {
  const [open, setOpen] = useState(false), { bag } = f, n = bag.reduce((q, b) => q + b.n, 0), here = bag.filter((b) => b.n), ever = bag.filter((b) => b.all); if (!ever.length) return null;
  return (
    <>
      <button type="button" onClick={(e) => { e.currentTarget.blur(); setOpen(true); }} className={btn} style={style} title="What you have caught on this planet"><Fish className="h-4 w-4" /> My catch{n ? ` (${n})` : ''}</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[88dvh] max-w-lg flex-col gap-3 overflow-hidden" onKeyDown={(e) => { if (e.key !== 'Escape') e.stopPropagation(); }}>
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Fish className="h-5 w-5" />My catch</DialogTitle><DialogDescription>You have caught {ever.length} of the {Math.max(f.kinds, ever.length)} kinds that live in these waters.</DialogDescription></DialogHeader>
          {f.said && <p role="status" className="rounded-md bg-muted px-3 py-2 text-sm text-foreground">{f.said}</p>}
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
            {here.length ? <ul className="space-y-2">{here.map((b) => { const c = f.kindOf(b.id), food = foodOf(c || { id: b.id }); return (
              <li key={b.id} className="flex items-center gap-3 rounded-lg border border-border p-2"><Picture c={c} className="h-14 w-16 rounded-md bg-muted p-1" />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-foreground">{b.n > 1 ? `${b.n} × ` : ''}{c?.name || b.name}</p><p className="text-xs text-muted-foreground">Longest: {lengthWords(b.big, metric).replace(/ long$/, '')} · {food === 1 ? 'good to eat' : food === 2 ? 'eaten only with care' : 'not good to eat'}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-foreground">{food > 0 && <Do onClick={() => f.eat(b.id)}>{b.n > 1 ? 'Eat one' : 'Eat it'}</Do>}<Do onClick={() => f.letGo(b.id)}>{b.n > 1 ? 'Let one go' : 'Let it go'}</Do>{f.town && food > 0 && <Do onClick={() => f.give(b.id, b.n)}>Give {b.n > 1 ? 'them' : 'it'} to {f.town}</Do>}{c?.card && worldId && <Link to={`/world/${worldId}/lore/${c.card}`} className="rounded-md px-2 py-1 underline">Its card</Link>}</div></div></li>); })}</ul>
              : <p className="text-sm text-muted-foreground">Your bag is empty just now.</p>}
            {ever.length > here.length && <section><h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Caught before</h3><div className="flex flex-wrap gap-2">{ever.filter((b) => !b.n).map((b) => { const c = f.kindOf(b.id); return <span key={b.id} className="flex w-20 flex-col items-center gap-1 text-center text-[11px] text-foreground" title={`${b.all} caught, the longest ${lengthWords(b.big, metric)}`}><Picture c={c} className="h-12 w-16 rounded-md bg-muted p-1" /><span className="line-clamp-2">{c?.name || b.name}</span></span>; })}</div></section>}
          </div>
          {!f.town && here.length > 0 && <p className="border-t border-border pt-2 text-xs text-muted-foreground">Near a town where people live you can also give what you caught to its stores.</p>}
        </DialogContent>
      </Dialog>
    </>
  );
}
