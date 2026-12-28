import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import useShellPictures from '@/hooks/useShellPictures';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
let left = null; // the groups that were open last time

// The ready-made buildings, to choose from: their groups fold away, and there is one box to search them all.
//   groups: [[name, buildings]…] · isOn(key) · onPick(building) · mark: { key: a small sign on its picture } · dim: those not chosen are paler
export default function ShellList({ groups, isOn, onPick, mark = {}, dim = false }) {
  const [q, setQ] = useState(''), words = q.trim().toLowerCase().split(/\s+/).filter(Boolean), chosen = (l) => l.filter((s) => isOn(s.key)).length;
  const [open, setOpen] = useState(() => left || new Set([groups[0]?.[0], ...(groups[0]?.[1][0]?.own ? ['Homes'] : []), ...groups.filter(([, l]) => chosen(l)).map(([g]) => g)]));
  const toggle = (g) => setOpen((o) => { const n = new Set(o); if (!n.delete(g)) n.add(g); left = n; return n; });
  const at = dim ? '' : groups.find(([, l]) => l.some((s) => isOn(s.key)))?.[0] || ''; useEffect(() => { if (at) setOpen((o) => { if (o.has(at)) return o; left = new Set(o).add(at); return left; }); }, [at]); // (one that was chosen elsewhere is seen here)
  const found = useMemo(() => (words.length ? groups.map(([g, l]) => [g, l.filter((s) => { const t = `${s.label} ${g} ${s.about || ''}`.toLowerCase(); return words.every((w) => t.includes(w)); })]).filter(([, l]) => l.length) : groups), [groups, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const isOpen = (g) => words.length > 0 || open.has(g), pics = useShellPictures(found.flatMap(([g, l]) => (isOpen(g) ? l.map((s) => s.key) : [])));
  return (
    <div className="space-y-1">
      <label className="relative mb-2 block"><Search className="pointer-events-none absolute left-2 top-2 h-4 w-4" style={muted} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder={`Search ${groups.reduce((n, [, l]) => n + l.length, 0)} buildings`} aria-label="Search the ready-made buildings" className="h-8 w-full rounded-md border bg-transparent pl-8 pr-2" style={line} /></label>
      {!found.length && <p style={muted}>Nothing is called that. Try “tower”, “garden” or “space”.</p>}
      {found.map(([g, list]) => { const on = isOpen(g), n = chosen(list); return (
        <div key={g} role="group" aria-label={g}>
          <button type="button" onClick={() => !words.length && toggle(g)} aria-expanded={on} className="flex h-7 w-full items-center gap-1 rounded-md text-left font-semibold hover:bg-[hsl(var(--muted))]" style={n ? undefined : muted}><ChevronRight className={`h-3.5 w-3.5 shrink-0 transition-transform ${on ? 'rotate-90' : ''}`} /><span className="flex-1 truncate">{g}</span><span className="pr-1.5 font-normal" style={muted}>{n && dim ? `${n} of ${list.length}` : list.length}</span></button>
          {on && <div className="grid grid-cols-[repeat(auto-fill,minmax(70px,1fr))] gap-0.5 pb-2 pt-0.5">{list.map((s) => { const at = isOn(s.key); return (
            <button key={s.key} type="button" onClick={() => onPick(s)} aria-pressed={at} title={s.about ? `${s.label}: ${s.about}` : s.label} className="relative flex flex-col items-center rounded-lg border py-0.5 text-center text-[10px] leading-tight hover:bg-[hsl(var(--muted))]" style={at ? { borderColor: 'hsl(var(--primary))', background: 'hsl(var(--muted))' } : { borderColor: 'transparent', opacity: dim ? 0.55 : 1 }}>
              {pics[s.key] ? <img src={pics[s.key]} alt="" className="h-11 w-11" /> : <span className="h-11 w-11" />}<span lang="en" className="line-clamp-2 w-full hyphens-auto break-words">{s.label}</span>{mark[s.key] && <span className="absolute right-0.5 top-0.5 rounded px-1 text-[9px]" style={{ background: 'hsl(var(--card))' }}>{mark[s.key]}</span>}</button>); })}</div>}
        </div>); })}
    </div>);
}
