import React from 'react';
import { Cloud } from 'lucide-react';
import { FLOAT_LEVELS } from '@/lib/floatingIslands';

const muted = { color: 'hsl(var(--muted-foreground))' };

// Sidebar card for a floating island: how high it floats in this era (later
// eras carry it on until changed), and the land it hovers over.
export default function FloatingIslandPanel({ level, eraName, onLevel, over = [] }) {
  return (
    <div className="border-t p-3" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
      <h3 className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider" style={muted}>
        <Cloud className="h-3.5 w-3.5" /> Floating island
      </h3>
      <label className="mb-1 block text-[11px]" style={muted}>Height in {eraName}</label>
      <div className="space-y-1">
        {FLOAT_LEVELS.map((l) => (
          <button key={l.id} onClick={() => onLevel(l.id)} title={l.height}
            className="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-xs"
            style={level.id === l.id
              ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
              : { background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
            <span className="mt-0.5 flex w-3 shrink-0 flex-col-reverse gap-px">
              {FLOAT_LEVELS.map((x, i) => (
                <span key={x.id} className="h-0.5 rounded-full" style={{ background: 'currentColor', opacity: i <= FLOAT_LEVELS.indexOf(l) ? 0.9 : 0.2 }} />
              ))}
            </span>
            <span className="min-w-0">
              <span className="block font-medium">{l.name}</span>
              {level.id === l.id && <span className="block text-[10px] opacity-80">{l.height}</span>}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-[11px]" style={muted}>Later eras keep this height until you change it there.</p>
      <p className="mt-2 text-[11px]" style={muted}>
        {over.length
          ? <>Hovers over <b style={{ color: 'hsl(var(--foreground))' }}>{over.join(', ')}</b>. Its shadow shows on {over.length === 1 ? 'that map' : 'those maps'}.</>
          : 'Over open sea. Move it on the globe (Arrange) to set it over land.'}
      </p>
    </div>
  );
}
