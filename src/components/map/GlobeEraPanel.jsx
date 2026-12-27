import React from 'react';
import { Hourglass, RotateCcw } from 'lucide-react';

// Globe "Arrange" sidebar: pick an era, then tick which landmasses exist in it.
// A tick or untick holds for later eras too, until a later era changes it.
export default function GlobeEraPanel({ eras, eraId, onSelectEra, landmasses, timeline, onSetPresence, onClearPresence }) {
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const fg = { color: 'hsl(var(--sidebar-foreground))' };
  const eraName = (id) => eras.find((e) => e.id === id)?.name || 'an earlier era';
  const current = eras.find((e) => e.id === eraId);

  return (
    <aside className="flex w-60 shrink-0 flex-col overflow-y-auto border-r"
      style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
      <div className="p-3">
        <h3 className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider" style={muted}>
          <Hourglass className="h-3 w-3" /> Eras
        </h3>
        <div className="space-y-0.5">
          {[{ id: '', name: 'Base map (all landmasses)' }, ...eras].map((e) => (
            <button key={e.id || 'base'} onClick={() => onSelectEra(e.id)}
              className="w-full truncate rounded-md px-2.5 py-1.5 text-left text-sm"
              style={eraId === e.id ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : fg}>
              {e.name}
            </button>
          ))}
        </div>
        {eras.length === 0 && <p className="mt-2 text-xs" style={muted}>This planet has no eras yet. Add eras in the timeline to show how the world changed.</p>}
      </div>

      <div className="border-t p-3" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
        <h3 className="mb-1 text-xs font-medium uppercase tracking-wider" style={muted}>
          {current ? `Landmasses in ${current.name}` : 'Landmasses'}
        </h3>
        {!current ? (
          <p className="text-xs" style={muted}>The base map shows every landmass. Choose an era above to tick which landmasses exist in it.</p>
        ) : (
          <>
            <p className="mb-2 text-[11px]" style={muted}>A change here carries into later eras until a later era changes it again.</p>
            <div className="space-y-1">
              {landmasses.map((m) => {
                const { present, from } = timeline.landmassIn(m, eraId);
                const setHere = from === eraId;
                return (
                  <div key={m.id} className="flex items-start gap-2 rounded-md px-1 py-1 hover:bg-[hsl(var(--muted))]">
                    <input type="checkbox" checked={present} onChange={(e) => onSetPresence(m, eraId, e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer" id={`lm-${m.id}`} />
                    <label htmlFor={`lm-${m.id}`} className="min-w-0 flex-1 cursor-pointer">
                      <span className="block truncate text-sm" style={present ? fg : { ...muted, textDecoration: 'line-through' }}>{m.name}</span>
                      <span className="block text-[11px]" style={muted}>
                        {setHere ? (present ? 'Appears in this era' : 'Gone from this era')
                          : from ? `${present ? 'Present' : 'Gone'} since ${eraName(from)}`
                          : m.on_globe === false ? 'Hidden from the globe' : ''}
                      </span>
                    </label>
                    {setHere && (
                      <button onClick={() => onClearPresence(m, eraId)} title="Undo: go back to what the earlier eras say"
                        className="mt-0.5 rounded p-0.5 hover:bg-[hsl(var(--background))]">
                        <RotateCcw className="h-3 w-3" style={muted} />
                      </button>
                    )}
                  </div>
                );
              })}
              {landmasses.length === 0 && <p className="text-xs" style={muted}>No landmasses yet.</p>}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
