import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Eye, PersonStanding, Search } from 'lucide-react';
import useKept from '@/hooks/useKept';
import usePeople from '@/hooks/usePeople';
import { personLook, appearanceOf, personName } from '@/lib/room/decor/person';

// Who you walk about as, in the 3D rooms and on the 3D map: one choice for both, kept with your account.
//   'e:' and a lore card's id, or 'm:' and an uploaded character's; '' for your own eyes
//   → { who, choose, behind: seen from behind (or through their eyes), flip, a: their appearance once it is here, look: changes when they look different, assets, people, name }
export function useWalkAs() {
  const [kept, setKept] = useKept('walkAs', null), who = kept?.who || '', behind = kept?.eyes !== true, [people, turned] = usePeople(!!who);
  const look = who && people.ready ? personLook({ who }) : '', a = useMemo(() => (look ? appearanceOf({ who }) : null), [who, look, turned]);
  return { who, behind, a, look, assets: people.assets, people, lost: !!look && !a, name: who ? (people.ready ? personName({ who }) : '…') : '', choose: (id) => setKept(id ? { who: id } : null), flip: () => who && setKept({ who, ...(behind ? { eyes: true } : {}) }) };
}
// V switches between the two, wherever you walk
export function useEyesKey(as, on) {
  const now = useRef(as); now.current = as;
  useEffect(() => { if (!on) return undefined; const key = (e) => { if (e.key.toLowerCase() !== 'v' || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.defaultPrevented || e.target?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"]') || !now.current.who) return; e.preventDefault(); now.current.flip(); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [on]);
}

// The choices themselves. home: { world, universe } whose characters come first · on: whether they are on show · onPick(): one was chosen · scroll: the list scrolls by itself
function Choices({ as, home, on = true, onPick, scroll = 'min-h-0' }) {
  const [q, setQ] = useState(''), [people, turned] = usePeople(on);
  const lists = useMemo(() => {
    const t = q.trim().toLowerCase(), fits = (n) => !t || (n || '').toLowerCase().includes(t), cards = [...people.cards.values()].filter((e) => e.appearance && !e.source_record_id && !e.is_multiversal_copy && fits(e.title)), here = (e) => home?.world && e.world_id === home.world, close = (e) => !here(e) && home?.universe && e.universe_id === home.universe, row = (e) => ({ id: `e:${e.id}`, name: e.title || 'Character' });
    return [['On this planet', cards.filter(here).map(row)], ['In this universe', cards.filter(close).map(row)], [home?.world || home?.universe ? 'Elsewhere' : 'Your characters', cards.filter((e) => !here(e) && !close(e)).map(row)], ['Uploaded 3D characters', people.assets.filter((x) => x.area === 'character' && !x.archived && fits(x.name)).map((x) => ({ id: `m:${x.id}`, name: x.name || 'Model' }))]].filter(([, l]) => l.length);
  }, [people, turned, q, home?.world, home?.universe]);
  const pick = (id) => { as.choose(id); setQ(''); onPick?.(); }, item = 'flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs hover:bg-white/10';
  return (<>
    <button type="button" className={item} aria-pressed={!as.who} onClick={() => pick('')}><Eye className="h-3.5 w-3.5 shrink-0" /><span className="flex-1">Yourself, through your own eyes</span>{!as.who && <Check className="h-3.5 w-3.5" />}</button>
    {as.who && !as.lost && <button type="button" className={item} onClick={() => as.flip()}>{as.behind ? <Eye className="h-3.5 w-3.5 shrink-0" /> : <PersonStanding className="h-3.5 w-3.5 shrink-0" />}<span className="flex-1">{as.behind ? 'See through their eyes' : 'See them from behind'}</span><kbd className="rounded border border-white/30 px-1 text-[10px] opacity-75">V</kbd></button>}
    {as.lost && <p className="px-2.5 py-1.5 text-xs opacity-80">The character you walked as is no longer here, or has no 3D appearance. Choose someone else.</p>}
    <label className="my-1 flex items-center gap-2 rounded border border-white/20 px-2 py-1"><Search className="h-3.5 w-3.5 opacity-60" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search characters…" aria-label="Search characters" className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-current placeholder:opacity-50" /></label>
    <div className={`overflow-y-auto ${scroll}`}>
      {lists.map(([title, rows]) => <div key={title}><p className="px-2.5 pb-0.5 pt-1.5 text-[11px] font-semibold opacity-60">{title}</p>{rows.map((x) => <button type="button" key={x.id} className={item} aria-pressed={as.who === x.id} onClick={() => pick(x.id)}><span className="min-w-0 flex-1 truncate">{x.name}</span>{as.who === x.id && <Check className="h-3.5 w-3.5 shrink-0" />}</button>)}</div>)}
      {!lists.length && <p className="px-2.5 py-2 text-xs opacity-75">{!people.ready ? 'Finding your characters…' : q ? 'No character has that name.' : 'None of your characters has a 3D appearance yet. Give one to a character on their lore card, or upload a 3D character in the Multiversal Library.'}</p>}
    </div>
  </>);
}

// In the settings of a room. The room says who one walks as: { as, home }
export const WalkAsHere = createContext(null);
export function WalkAsSetting() {
  const here = useContext(WalkAsHere); if (!here) return null;
  return (
    <section aria-label="Who you walk about as" className="border-t border-white/15 pt-3">
      <h3 className="mb-1 font-bold">Who you are in 3D</h3><p className="mb-1 text-white/60">Walk about as one of your characters, here, in every other room and on the 3D map.</p>
      <div className="-mx-1"><Choices as={here.as} home={here.home} scroll="max-h-48" /></div>
    </section>
  );
}

//   btn, style: how the button looks · up: the list opens upwards
export default function WalkAs({ as, home, btn, style, up = false }) {
  const [open, setOpen] = useState(false), box = useRef(null);
  useEffect(() => { if (!open) return undefined; const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); }, key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); box.current?.querySelector('button')?.focus(); } }; window.addEventListener('pointerdown', away, true); window.addEventListener('keydown', key, true); return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', key, true); }; }, [open]);
  return (
    <div className="relative" ref={box}>
      <button type="button" className={btn} style={style} aria-expanded={open} aria-label={as.who ? `Walking as ${as.name}` : 'Walk as a character'} title={as.who ? `You walk as ${as.name}. V switches between seeing them and seeing through their eyes` : 'Walk about as one of your characters, seen from behind'} onClick={() => setOpen(!open)}><PersonStanding className="h-3.5 w-3.5 shrink-0" /> <span className="max-w-28 truncate max-md:hidden">{as.who ? as.name : 'Walk as'}</span> <ChevronDown className="h-3 w-3 shrink-0" /></button>
      {open && <div className={`absolute z-20 flex max-h-[min(60vh,26rem)] w-64 flex-col rounded-lg p-1.5 text-left shadow-2xl ${up ? 'bottom-11 left-0' : 'right-0 top-11 max-sm:fixed max-sm:inset-x-3 max-sm:top-24 max-sm:w-auto'}`} style={style}><Choices as={as} home={home} onPick={() => setOpen(false)} /></div>}
    </div>
  );
}
