import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Anchor, AppWindow, Archive, Armchair, Bath, BedDouble, BookOpen, Box, Castle, ChevronLeft, DoorClosed, DoorOpen, Frame, History, Lamp, Landmark, Mountain, Music, Rocket, Search, Shell, Skull, Sofa, Sparkles, Star, Store, Table2, Tent, Tractor, TrainFront, Trees, TrendingUp, UtensilsCrossed, X } from 'lucide-react';
import { findIn } from '@/lib/catalogue';

const ICONS = { Anchor, AppWindow, Archive, Armchair, Bath, BedDouble, BookOpen, Box, Castle, DoorClosed, DoorOpen, Frame, History, Lamp, Landmark, Mountain, Music, Rocket, Shell, Skull, Sofa, Sparkles, Star, Store, Table2, Tent, Tractor, TrainFront, Trees, TrendingUp, UtensilsCrossed };
const LIGHT = { box: 'border-[hsl(var(--border))]', tile: 'border-transparent hover:border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))]', on: 'border-[hsl(var(--primary))] bg-[hsl(var(--muted))]', nav: 'hover:bg-[hsl(var(--muted))]', navOn: 'bg-[hsl(var(--muted))] font-semibold', soft: 'text-[hsl(var(--muted-foreground))]', field: 'border-[hsl(var(--border))] bg-transparent text-[hsl(var(--foreground))]' };
const DARK = { box: 'border-white/15', tile: 'border-white/10 bg-white/5 hover:border-white/50 hover:bg-white/10', on: 'border-white bg-white/15', nav: 'bg-white/5 hover:bg-white/15', navOn: 'bg-white/20 font-bold', soft: 'opacity-70', field: 'border-white/20 bg-slate-900 text-white' };
const MOST = 90; // found things shown at once

// Things to choose from, in sections, with a search, stars and what was used last.
//   sections: [{ key, label, icon, team, parts: [[heading, items]…], note }] · items: { id, label, words, sub } · picks: see hooks/usePicks.js
//   value: the chosen one · onPick(item) · picture(item) · onShown(ids): what is on show now, for whoever draws the pictures · onSection(key)
//   side: the sections stand beside the things (where there is space), otherwise they are tiles you go into · dark: on the panels of 3D rooms
//   rows: things have a line each, with their picture beside their name · cols: how many in a row
export default function Catalogue({ sections, value, onPick, picture, picks, onShown, onSection, placeholder, name, side = false, dark = false, cols = 'grid-cols-3', focus = false, onEscape, children }) {
  const C = dark ? DARK : LIGHT, [q, setQ] = useState(''), looked = useDeferredValue(q.trim()), pane = useRef(null), input = useRef(null);
  const all = useMemo(() => { const m = new Map(); for (const s of sections) for (const [, l] of s.parts) for (const x of l) if (!m.has(x.id)) m.set(x.id, x); return m; }, [sections]);
  const starred = picks.stars.map((id) => all.get(id)).filter(Boolean), used = picks.used.map((id) => all.get(id)).filter(Boolean);
  const own = [['stars', 'Starred', 'Star', starred], ['used', 'Used last', 'History', used]].filter((o) => o[3].length || o[0] === 'stars').map(([key, label, icon, l]) => ({ key, label, icon, team: '', parts: [['', l]] }));
  const nav = side ? [...own, ...sections] : sections, here = nav.find((s) => s.key === picks.at) || own.find((s) => s.key === picks.at) || (side ? sections[0] : null);
  const found = useMemo(() => (looked ? findIn([...all.values()], looked) : null), [looked, all]);
  const parts = found ? [['', found.slice(0, MOST)]] : here ? here.parts.filter(([, l]) => l.length) : [];
  const shown = [...parts.flatMap(([, l]) => l), ...(side || found || here ? [] : [...starred, ...used])].map((x) => x.id), key = shown.join();
  useEffect(() => { onShown?.(shown); }, [key]);
  useEffect(() => { onSection?.(found ? '' : here?.key || ''); }, [here?.key, !!found]);
  useEffect(() => { pane.current?.scrollTo?.({ top: 0 }); }, [here?.key, looked]);
  useEffect(() => { if (focus) input.current?.focus({ preventScroll: true }); }, []);
  const go = (k) => { setQ(''); picks.go(k); }, choose = (x) => { picks.use(x.id); onPick(x); };
  const count = (s) => new Set(s.parts.flatMap(([, l]) => l.map((x) => x.id))).size;

  const tile = (x) => { const star = picks.stars.includes(x.id); return (
    <div key={x.id} className="group relative">
      <button type="button" onClick={() => choose(x)} aria-pressed={value === undefined ? undefined : value === x.id} title={x.tip || x.label}
        className={`flex h-full w-full flex-col items-center gap-1 rounded-md border p-1.5 text-center text-[11px] leading-tight ${value === x.id ? C.on : C.tile}`}>
        {picture(x)}<span className="w-full [overflow-wrap:anywhere]">{x.label}</span>{x.sub && <span className={C.soft}>{x.sub}</span>}
      </button>
      <button type="button" onClick={() => picks.star(x.id)} aria-pressed={star} aria-label={star ? `Take the star off ${x.label}` : `Star ${x.label}`} title={star ? 'Take the star off' : 'Star it, to find it quickly'}
        className={`absolute right-0.5 top-0.5 rounded-full p-1 focus-visible:opacity-100 ${star ? '' : 'opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-60'} ${dark ? 'bg-slate-900/80' : 'bg-[hsl(var(--popover))]'}`}>
        <Star className="h-3 w-3" style={star ? { fill: '#f0b429', color: '#f0b429' } : undefined} /></button>
    </div>); };
  const grid = ([head, l], i) => l.length > 0 && <div key={head || i} className="mb-3">{head && <h3 className={`mb-1 text-[11px] font-semibold ${C.soft}`}>{head}</h3>}<div className={`grid gap-1.5 ${cols}`}>{l.map(tile)}</div></div>;
  const link = (s) => { const I = ICONS[s.icon] || Box, on = !found && here?.key === s.key; return (
    <button key={s.key} type="button" onClick={() => go(s.key)} aria-current={on ? 'true' : undefined} className={`flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left leading-tight ${C.nav} ${on ? C.navOn : ''}`}>
      <I className="h-3.5 w-3.5 shrink-0 opacity-80" /><span className="min-w-0 flex-1">{s.label}</span><span className={`text-[10px] tabular-nums ${C.soft}`}>{count(s)}</span></button>); };
  const teams = (list) => [...new Set(list.map((s) => s.team))].map((t) => { const l = list.filter((s) => s.team === t); return <div key={t || 'own'} className="mb-2">{t && <p className={`px-1 pb-1 pt-1 text-[10px] font-semibold ${C.soft}`}>{t}</p>}<div className={side ? 'space-y-0.5' : 'grid grid-cols-2 gap-1'}>{l.map(link)}</div></div>; });

  const search = (
    <div className="relative"><Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-60" />
      <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label={placeholder.replace('…', '')}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); if (q) setQ(''); else onEscape?.(); } else if (e.key === 'Enter' && q.trim()) { const [x] = findIn([...all.values()], q.trim()); if (x) choose(x); } }}
        className={`h-8 w-full rounded-md border pl-7 pr-7 text-xs ${C.field}`} />
      {q && <button type="button" onClick={() => { setQ(''); input.current?.focus(); }} aria-label="Clear the search" className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-1 opacity-70 hover:opacity-100"><X className="h-3.5 w-3.5" /></button>}
    </div>);
  const body = (
    <>
      {found && <p aria-live="polite" className={`mb-2 text-[11px] ${C.soft}`}>{found.length ? `${found.length} found${found.length > MOST ? `, the first ${MOST} shown` : ''}` : `Nothing like “${looked}”. Try another word, or look through the ${name}.`}</p>}
      {parts.map(grid)}
      {!found && here && !parts.length && <p className={C.soft}>{here.key === 'stars' ? 'Nothing starred yet. Point at something and click its star, and it will always be here.' : here.note || 'Nothing here yet.'}</p>}
    </>);
  if (side) return (
    <div className="flex h-full min-h-0 flex-col gap-2 text-xs">{search}
      <div className="flex min-h-0 flex-1 gap-2"><nav aria-label="Kinds" className={`w-44 shrink-0 overflow-y-auto border-r pr-1.5 max-sm:w-32 ${C.box}`}>{teams(nav)}</nav><div ref={pane} className="min-w-0 flex-1 overflow-y-auto pr-1">{body}</div></div>
    </div>);
  return (
    <div className="space-y-2.5">{search}{children}
      {!found && here && <button type="button" onClick={() => go('')} className="flex items-center gap-1 rounded-md py-1 pr-2 font-bold hover:underline"><ChevronLeft className="h-4 w-4" /> {here.label}</button>}
      {found || here ? body : <>
        {starred.length > 0 && grid(['Starred', starred.slice(0, 9)], 0)}
        {starred.length > 9 && <button type="button" className="underline" onClick={() => go('stars')}>All {starred.length} starred</button>}
        {used.length > 0 && grid(['Used last', used.slice(0, 6)], 1)}
        {teams(sections)}</>}
    </div>);
}
