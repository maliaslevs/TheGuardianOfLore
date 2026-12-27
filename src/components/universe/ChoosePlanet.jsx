import React, { useState } from 'react';
import { X, Rocket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// A list of planets to pick from, with a search box when there are many.
export function PlanetPicks({ worlds, onPick }) {
  const [q, setQ] = useState('');
  const list = worlds.filter((w) => (w.name || '').toLowerCase().includes(q.trim().toLowerCase()));
  if (!worlds.length) return <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>There are no habitable planets in this universe yet.</p>;
  return (
    <div className="w-full space-y-2">
      {worlds.length > 8 && <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search planets…" />}
      <div className="max-h-72 space-y-1 overflow-y-auto">
        {list.map((w) => (
          <button key={w.id} type="button" onClick={() => onPick(w)} className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors hover:bg-[hsl(var(--muted))]"
            style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
            <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: w.planet_color || 'hsl(var(--primary))' }} /> {w.name}
          </button>
        ))}
        {!list.length && <p className="py-3 text-center text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No planet by that name.</p>}
      </div>
    </div>
  );
}

// Asks which planet something is for: a new card or resource has to live on one.
export default function ChoosePlanet({ title, worlds, onPick, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}>
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 w-full max-w-sm rounded-2xl border p-6 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}><Rocket className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} /> {title}</h2>
            <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Which planet is it for?</p>
          </div>
          <Button autoFocus={worlds.length <= 8} variant="ghost" size="icon" onClick={onClose} title="Close"><X className="h-5 w-5" /></Button>
        </div>
        <PlanetPicks worlds={worlds} onPick={onPick} />
      </div>
    </div>
  );
}
