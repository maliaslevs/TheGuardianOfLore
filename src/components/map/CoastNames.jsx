import React, { useEffect, useRef } from 'react';
import { Dices, Undo2, Waves, X } from 'lucide-react';
import { COAST_KINDS } from '@/lib/coastShapes';

const muted = { color: 'hsl(var(--muted-foreground))' }, fg = { color: 'hsl(var(--sidebar-foreground))' }, border = { borderColor: 'hsl(var(--sidebar-border))' };
const soft = { background: 'hsl(var(--muted))', ...fg }, main = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' };
const plural = (n) => `${n} name${n === 1 ? '' : 's'}`;

// Names for the shapes of the coast, found by the app (see coastShapes): each can be renamed, left out or given another
// name before any of them goes on the map. list: [{ id, kind, name, on }], or null while closed.
export default function CoastNames({ list, busy, focus, onFocus, onFind, onChange, onDice, onAdd, onClose, undo }) {
  const top = useRef(null), open = !!list; useEffect(() => { if (open) top.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, [open]); // (it lies far down the sidebar)
  if (!list) return (
    <div className="border-t px-3 pt-3" style={border}>
      <button onClick={onFind} disabled={busy} className="flex w-full items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium disabled:opacity-50" style={soft} title="Finds the bays, straits, capes and islands on this map and suggests names for them">
        <Waves className="h-3.5 w-3.5" /> {busy ? 'Reading the coast…' : 'Name the coast…'}
      </button>
      {undo && <button onClick={undo} disabled={busy} className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-md px-2 py-1 text-xs disabled:opacity-50" style={muted}><Undo2 className="h-3 w-3" /> Remove the coast names just added</button>}
    </div>
  );
  const on = list.filter((s) => s.on && s.name.trim());
  return (
    <div ref={top} className="border-t p-3" style={border}>
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider" style={muted}>Coast names</h3>
        <button onClick={onClose} className="rounded p-0.5" title="Close without adding any" aria-label="Close coast names"><X className="h-3.5 w-3.5" style={muted} /></button>
      </div>
      <p className="mb-2 text-[11px]" style={muted}>Found on your map, with a name to start from. Change any of them, untick what you don’t want, then add them as labels.</p>
      <div className="mb-1.5 flex gap-1 text-[11px]">
        <button onClick={() => onChange(list.map((s) => ({ ...s, on: on.length < list.length })))} className="flex-1 rounded-md px-2 py-1" style={soft}>{on.length < list.length ? 'Tick all' : 'Untick all'}</button>
        <button onClick={() => onDice(null)} className="flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1" style={soft} title="Another name for every one you haven’t changed yourself"><Dices className="h-3 w-3" /> Other names</button>
      </div>
      <div className="max-h-[44vh] space-y-1 overflow-y-auto pr-0.5" onMouseLeave={() => onFocus(null)}>
        {list.map((s) => (
          <div key={s.id} onMouseEnter={() => onFocus(s.id)} className="flex items-center gap-1.5 rounded px-1 py-1" style={focus === s.id ? { background: 'hsl(var(--muted))' } : {}}>
            <input type="checkbox" checked={s.on} onChange={(e) => onChange(list.map((q) => (q.id === s.id ? { ...q, on: e.target.checked } : q)))} aria-label={`Add ${s.name}`} className="accent-[hsl(var(--primary))]" />
            <div className="min-w-0 flex-1" style={{ opacity: s.on ? 1 : 0.5 }}>
              <input value={s.name} onFocus={() => onFocus(s.id)} onChange={(e) => onChange(list.map((q) => (q.id === s.id ? { ...q, name: e.target.value, own: true, on: true } : q)))} aria-label={`${COAST_KINDS[s.kind].name} name`} className="w-full rounded border bg-transparent px-1.5 py-0.5 text-sm" style={{ ...border, ...fg }} />
              <span className="block truncate px-1.5 text-[10px]" style={muted}>{COAST_KINDS[s.kind].name}: {COAST_KINDS[s.kind].hint}</span>
            </div>
            <button onClick={() => onDice(s.id)} className="rounded p-1 hover:bg-[hsl(var(--background))]" title="Another name" aria-label={`Another name for ${s.name}`}><Dices className="h-3.5 w-3.5" style={muted} /></button>
          </div>
        ))}
      </div>
      <button onClick={onAdd} disabled={busy || !on.length} className="mt-2 w-full rounded-md px-2 py-1.5 text-xs font-medium disabled:opacity-40" style={main}>{busy ? 'Adding…' : on.length ? `Add ${plural(on.length)} to the map` : 'Tick the ones to add'}</button>
    </div>
  );
}
