import React, { useState } from 'react';
import { ChevronRight, Globe2, Rocket, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { bodyColor } from '@/lib/planetTextures';
import { HOLDS_LORE } from '@/lib/universeReligions';

// The bodies of a universe that can hold lore cards, by name: its planets and
// moons, and anything else that has cards already (`used`: their ids).
export const cardPlanets = (worlds, universeId, used = new Set()) => worlds
  .filter((w) => w.universe_id === universeId && (HOLDS_LORE(w) || used.has(w.id)))
  .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

// A new lore card from the Multiversal Library: where it belongs. Picking the
// planet opens the normal card editor there (onPick gets the planet).
// The community page asks the same question with its own title.
export default function NewCardPlaceModal({ universes, worlds, universeId = '', used, title = 'New Lore Card', question = 'Which planet is it from?', onClose, onPick }) {
  const [chosen, setChosen] = useState(universeId || (universes.length === 1 ? universes[0].id : ''));
  const planets = chosen ? cardPlanets(worlds, chosen, used) : [];
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const row = (on) => (on
    ? { borderColor: 'hsl(var(--primary))', background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
    : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' });
  const cls = 'flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium transition-colors hover:border-[hsl(var(--primary))]';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div role="dialog" aria-label={title} className="relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{title}</h2>
            <p className="mt-0.5 text-sm" style={muted}>{question}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>
        <div className="space-y-5 overflow-y-auto p-6">
          {!universeId && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider" style={muted}>Universe</h3>
              {universes.length === 0 && <p className="text-sm" style={muted}>Create a universe first; its lore cards live on its planets.</p>}
              {universes.filter((u) => !chosen || u.id === chosen).map((u) => (
                <button key={u.id} onClick={() => setChosen(chosen && universes.length > 1 ? '' : u.id)} className={cls} style={row(chosen === u.id)}>
                  {u.cover_image ? <img src={u.cover_image} alt="" className="h-5 w-5 rounded object-cover" /> : <Globe2 className="h-4 w-4" />}
                  <span className="min-w-0 flex-1 truncate">{u.name}</span>
                  {chosen && universes.length > 1 && <span className="text-xs font-normal opacity-80">Change</span>}
                </button>
              ))}
            </div>
          )}
          {chosen && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider" style={muted}>Planet</h3>
              {planets.length === 0 && <p className="text-sm" style={muted}>This universe has no planet that can hold lore cards yet.</p>}
              {planets.map((w) => (
                <button key={w.id} onClick={() => onPick(w)} className={cls} style={row(false)}>
                  <Rocket className="h-4 w-4 shrink-0" style={{ color: bodyColor(w) }} />
                  <span className="min-w-0 flex-1 truncate">{w.name}</span>
                  <ChevronRight className="h-4 w-4 opacity-50" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
