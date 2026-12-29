import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Anchor, AppWindow, Archive, Armchair, Bath, BedDouble, BookOpen, Box, Castle, ChevronLeft, Crown, DoorClosed, DoorOpen, Ear, Feather, Fish, Folder, Footprints, Frame, Hammer, History, Image, Lamp, Landmark, Layers, Mountain, Music, PawPrint, Pencil, PersonStanding, Rocket, Scissors, Search, Shell, Shirt, Skull, Sofa, Sparkles, Star, Store, Sword, Swords, Table2, Tent, Tractor, TrainFront, Trees, TrendingUp, UtensilsCrossed, X } from 'lucide-react';
import { findIn } from '@/lib/catalogue';

export const ICONS = { Anchor, AppWindow, Archive, Armchair, Bath, BedDouble, BookOpen, Box, Castle, Crown, DoorClosed, DoorOpen, Ear, Feather, Fish, Folder, Footprints, Frame, Hammer, History, Image, Lamp, Landmark, Layers, Mountain, Music, PawPrint, PersonStanding, Rocket, Scissors, Shell, Shirt, Skull, Sofa, Sparkles, Star, Store, Sword, Swords, Table2, Tent, Tractor, TrainFront, Trees, TrendingUp, UtensilsCrossed };
const LIGHT = { box: 'border-[hsl(var(--border))]', tile: 'border-transparent hover:border-[hsl(var(--border))] hover:bg-[hsl(var(--muted))]', on: 'border-[hsl(var(--primary))] bg-[hsl(var(--muted))]', nav: 'hover:bg-[hsl(var(--muted))]', navOn: 'bg-[hsl(var(--muted))] font-semibold', soft: 'text-[hsl(var(--muted-foreground))]', field: 'border-[hsl(var(--border))] bg-transparent text-[hsl(var(--foreground))]' };
const DARK = { box: 'border-white/15', tile: 'border-white/10 bg-white/5 hover:border-white/50 hover:bg-white/10', on: 'border-white bg-white/15', nav: 'bg-white/5 hover:bg-white/15', navOn: 'bg-white/20 font-bold', soft: 'opacity-70', field: 'border-white/20 bg-slate-900 text-white' };
const MOST = 90; // found things shown at once
// one of each: things that are the same but for the room they come from (`like`) are shown once until you ask for the rest
const fold = (l) => { const had = new Set(), one = [], more = []; for (const x of l) { if (x.like && had.has(x.like)) more.push(x); else { if (x.like) had.add(x.like); one.push(x); } } return { one, more }; };

// Things to choose from, in sections, with a search, stars and what was used last.
//   sections: [{ key, label, icon, team, parts: [[heading, items, key]…], note }] · items: { id, label, words, sub, styles, like } · picks: see hooks/usePicks.js
//   value: the chosen one · onPick(item) · picture(item) · onShown(ids): what is on show now, for whoever draws the pictures
//   onEdit(item): opens what can be changed about it, for those with `edit`: they have a pencil
//   styles: [[key, label]…] things can be narrowed down by, whichever section you are in; with them the parts of a section can be chosen too
//   side: the sections stand beside the things (where there is space), otherwise they are tiles you go into · dark: on the panels of 3D rooms
//   rows: things have a line each, with their picture beside their name · cols: how many in a row
export default function Catalogue({ sections, value, onPick, picture, picks, onShown, onEdit, placeholder, name, styles = null, side = false, dark = false, cols = 'grid-cols-3', focus = false, onEscape, children }) {
  const C = dark ? DARK : LIGHT, [q, setQ] = useState(''), looked = useDeferredValue(q.trim()), pane = useRef(null), input = useRef(null);
  const all = useMemo(() => { const m = new Map(); for (const s of sections) for (const [, l] of s.parts) for (const x of l) if (!m.has(x.id)) m.set(x.id, x); return m; }, [sections]);
  const starred = picks.stars.map((id) => all.get(id)).filter(Boolean), used = picks.used.map((id) => all.get(id)).filter(Boolean);
  const own = [['stars', 'Starred', 'Star', starred], ['used', 'Used last', 'History', used]].filter((o) => o[3].length || o[0] === 'stars').map(([key, label, icon, l]) => ({ key, label, icon, team: '', parts: [['', l]] }));
  const style = styles?.some(([k]) => k === picks.style) ? picks.style : '';
  // what goes with the style that was chosen (your own things go with any)
  const fits = useMemo(() => (style ? sections.map((s) => ({ ...s, parts: s.parts.map(([h, l, k]) => [h, l.filter((x) => !x.styles?.length || x.styles.includes(style)), k]) })) : sections), [sections, style]);
  const offered = fits.filter((s) => s.note || s.parts.some(([, l]) => l.length)), nav = side ? [...own, ...offered] : offered, here = nav.find((s) => s.key === picks.at) || own.find((s) => s.key === picks.at) || fits.find((s) => s.key === picks.at) || (side ? offered[0] : null);
  const [open, setOpen] = useState([]), styleName = style && styles.find(([k]) => k === style)[1]; // open: the parts showing every one of those alike
  const every = useMemo(() => (looked ? findIn([...all.values()], looked) : null), [looked, all]), found = useMemo(() => (every && style ? every.filter((x) => !x.styles?.length || x.styles.includes(style)) : every), [every, style]);
  const kinds = styles && !found && here ? here.parts.filter(([, l, k]) => k && l.length) : [], kind = kinds.some(([, , k]) => k === picks.part) ? picks.part : '';
  const parts = (found ? [['', found.slice(0, MOST * 3), 'found']] : here ? here.parts.filter(([, l, k]) => l.length && (!kind || k === kind)) : []).map(([h, l, k]) => { const at = `${here?.key} ${k}`, f = fold(l), all = open.includes(at); return [h, (all ? l : f.one).slice(0, found ? MOST : undefined), k, f.more.length, at, all]; });
  const shown = [...parts.flatMap(([, l]) => l), ...(side || found || here ? [] : [...starred, ...used])].map((x) => x.id), key = shown.join();
  useEffect(() => { onShown?.(shown); }, [key]);
  useEffect(() => { pane.current?.scrollTo?.({ top: 0 }); }, [here?.key, looked, kind, style]);
  useEffect(() => { if (focus) input.current?.focus({ preventScroll: true }); }, []);
  const go = (k) => { setQ(''); picks.go(k); }, choose = (x) => { picks.use(x.id); onPick(x); };
  const count = (s) => new Set(s.parts.flatMap(([, l]) => fold(l).one.map((x) => x.id))).size;

  const tile = (x) => { const star = picks.stars.includes(x.id); return (
    <div key={x.id} className="group relative">
      <button type="button" onClick={() => choose(x)} aria-pressed={value === undefined ? undefined : value === x.id} title={x.tip || x.label}
        className={`flex h-full w-full flex-col items-center gap-1 rounded-md border p-1.5 text-center text-[11px] leading-tight ${value === x.id ? C.on : C.tile}`}>
        {picture(x)}<span className="w-full [overflow-wrap:anywhere]">{x.label}</span>{x.sub && <span className={C.soft}>{x.sub}</span>}
      </button>
      {onEdit && x.edit && <button type="button" onClick={() => onEdit(x)} aria-label={`Edit ${x.label}`} title="Rename, archive or delete" className={`absolute left-0.5 top-0.5 rounded-full p-1 opacity-70 hover:opacity-100 focus-visible:opacity-100 ${dark ? 'bg-slate-900/80' : 'bg-[hsl(var(--popover))]'}`}><Pencil className="h-3 w-3" /></button>}
      <button type="button" onClick={() => picks.star(x.id)} aria-pressed={star} aria-label={star ? `Take the star off ${x.label}` : `Star ${x.label}`} title={star ? 'Take the star off' : 'Star it, to find it quickly'}
        className={`absolute right-0.5 top-0.5 rounded-full p-1 focus-visible:opacity-100 ${star ? '' : 'opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-60'} ${dark ? 'bg-slate-900/80' : 'bg-[hsl(var(--popover))]'}`}>
        <Star className="h-3 w-3" style={star ? { fill: '#f0b429', color: '#f0b429' } : undefined} /></button>
    </div>); };
  const grid = ([head, l, , more, at, all], i) => l.length > 0 && <div key={at || head || i} className="mb-3">{head && !kind && <h3 className={`mb-1 text-[11px] font-semibold ${C.soft}`}>{head}</h3>}<div className={`grid gap-1.5 ${cols}`}>{l.map(tile)}</div>
    {more > 0 && <button type="button" onClick={() => setOpen((o) => (all ? o.filter((x) => x !== at) : [...o, at]))} aria-expanded={all} className="mt-1.5 underline opacity-80 hover:opacity-100">{all ? 'Show one of each' : `Show ${more} more like these, from other rooms`}</button>}</div>;
  const link = (s) => { const I = ICONS[s.icon] || Box, on = !found && here?.key === s.key; return (
    <button key={s.key} type="button" onClick={() => go(s.key)} aria-current={on ? 'true' : undefined} className={`flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left leading-tight ${C.nav} ${on ? C.navOn : ''}`}>
      <I className="h-3.5 w-3.5 shrink-0 opacity-80" /><span className="min-w-0 flex-1">{s.label}</span><span className={`text-[10px] tabular-nums ${C.soft}`}>{count(s)}</span></button>); };
  const teams = (list) => [...new Set(list.map((s) => s.team))].map((t) => { const l = list.filter((s) => s.team === t); return <div key={t || 'own'} className="mb-2">{t && <p className={`px-1 pb-1 pt-1 text-[10px] font-semibold ${C.soft}`}>{t}</p>}<div className={side ? 'space-y-0.5' : 'grid grid-cols-2 gap-1'}>{l.map(link)}</div></div>; });

  const search = (
    <div className="relative"><Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-60" />
      <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-label={placeholder.replace('…', '')}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); if (q) setQ(''); else onEscape?.(); } else if (e.key === 'Enter' && q.trim()) { const [x] = findIn([...all.values()], q.trim()).filter((y) => !style || !y.styles?.length || y.styles.includes(style)); if (x) choose(x); } }}
        className={`h-8 w-full rounded-md border pl-7 pr-7 text-xs ${C.field}`} />
      {q && <button type="button" onClick={() => { setQ(''); input.current?.focus(); }} aria-label="Clear the search" className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-1 opacity-70 hover:opacity-100"><X className="h-3.5 w-3.5" /></button>}
    </div>);
  const chosen = styles && (
    <label className="flex items-center gap-2"><span className={C.soft}>Style</span>
      <select value={style} onChange={(e) => picks.wear(e.target.value)} className={`h-8 min-w-0 flex-1 rounded-md border px-2 text-xs ${C.field} ${style ? C.on : ''}`}><option value="">Any style</option>{styles.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      {style && <button type="button" onClick={() => picks.wear('')} aria-label="Any style" title="Any style" className="rounded p-1 opacity-70 hover:opacity-100"><X className="h-3.5 w-3.5" /></button>}
    </label>);
  const chip = (k, label) => <button key={k} type="button" onClick={() => picks.into(here.key, k)} aria-pressed={kind === k} className={`rounded-full border px-2 py-0.5 text-[11px] ${kind === k ? C.on : `${C.box} ${C.nav}`}`}>{label}</button>;
  const body = (
    <>
      {kinds.length > 1 && <div role="group" aria-label={`Kinds of ${here.label.toLowerCase()}`} className="mb-2.5 flex flex-wrap gap-1">{chip('', 'All')}{kinds.map(([l, , k]) => chip(k, l))}</div>}
      {found && <p aria-live="polite" className={`mb-2 text-[11px] ${C.soft}`}>{found.length ? `${found.length} found${found.length > MOST ? `, the first ${MOST} shown` : ''}.` : `Nothing like “${looked}”. Try another word, or look through the ${name}.`}{found.length < every.length && <> {every.length - found.length} more in other styles. <button type="button" className="underline" onClick={() => picks.wear('')}>Show any style</button></>}</p>}
      {parts.map(grid)}
      {!found && here && !parts.length && <p className={C.soft}>{here.key === 'stars' ? 'Nothing starred yet. Point at something and click its star, and it will always be here.' : style && !here.note ? <>Nothing here goes with “{styleName}”. <button type="button" className="underline" onClick={() => picks.wear('')}>Show any style</button></> : here.note || 'Nothing here yet.'}</p>}
    </>);
  if (side) return (
    <div className="flex h-full min-h-0 flex-col gap-2 text-xs">{chosen ? <div className="flex gap-2"><div className="min-w-0 flex-1">{search}</div><div className="w-60 shrink-0 max-sm:w-40">{chosen}</div></div> : search}
      <div className="flex min-h-0 flex-1 gap-2"><nav aria-label="Kinds" className={`w-44 shrink-0 overflow-y-auto border-r pr-1.5 max-sm:w-32 ${C.box}`}>{teams(nav)}</nav><div ref={pane} className="min-w-0 flex-1 overflow-y-auto pr-1">{body}</div></div>
    </div>);
  return (
    <div className="space-y-2.5">{search}{chosen}{children}
      {!found && here && <button type="button" onClick={() => go('')} className="flex items-center gap-1 rounded-md py-1 pr-2 font-bold hover:underline"><ChevronLeft className="h-4 w-4" /> {here.label}</button>}
      {found || here ? body : <>
        {starred.length > 0 && grid(['Starred', starred.slice(0, 6)], 0)}
        {starred.length > 6 && <button type="button" className="underline" onClick={() => go('stars')}>All {starred.length} starred</button>}
        {used.length > 0 && grid(['Used last', used.slice(0, 3)], 1)}
        {teams(offered)}</>}
    </div>);
}
