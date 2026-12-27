import React, { useState } from 'react';
import { ChevronRight, ChevronDown, ArrowUpRight } from 'lucide-react';
import { orbitOrder } from '@/lib/orbitOrder';
import { planetSwatchCss } from '@/lib/planetStyle';

// A solar system row whose caret reveals its planets; each planet can be focused or opened.
export default function SystemTreeRow({ system, worlds, active, onFocus, onSelectWorld, onOpenWorld }) {
  const [open, setOpen] = useState(false);
  const bodies = orbitOrder(worlds);

  return (
    <div>
      <div className="flex items-center">
        <button onClick={() => setOpen(o => !o)} aria-label={open ? 'Hide planets' : 'Show planets in this system'}
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
          {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </button>
        <button onClick={onFocus} className="flex min-w-0 flex-1 items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-[hsl(var(--muted))]"
          style={{ color: active ? 'hsl(var(--primary))' : 'hsl(var(--sidebar-foreground))' }}>
          <span className="truncate">{system.name}</span>
          <span className="ml-1 shrink-0 text-xs opacity-50">{worlds.length}</span>
        </button>
      </div>
      {open && (
        <div className="ml-5 space-y-0.5 border-l pl-2" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          {bodies.length === 0 && <p className="px-2 py-1 text-xs opacity-50" style={{ color: 'hsl(var(--sidebar-foreground))' }}>No bodies yet</p>}
          {bodies.map(({ world: w, depth }) => (
            <div key={w.id} className="group flex items-center rounded-md hover:bg-[hsl(var(--muted))]" style={{ paddingLeft: depth * 12 }}>
              <button onClick={() => onSelectWorld(w)} onDoubleClick={() => onOpenWorld(w)}
                className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1 text-xs" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: planetSwatchCss(w, 'hsl(var(--primary))') }} />
                <span className="truncate">{w.name}</span>
              </button>
              <button onClick={() => onOpenWorld(w)} aria-label={`Open ${w.name}`}
                className="mr-1 rounded p-1 opacity-60 hover:opacity-100" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}