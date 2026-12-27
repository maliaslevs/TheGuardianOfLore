import React from 'react';
import { RotateCcw } from 'lucide-react';

// One landmass, every era: tick the eras it exists in. Same settings as the
// globe's era panel (a change holds for later eras until a later era changes it).
export default function LandmassEraList({ landmass, eras, timeline, onSetPresence, onClearPresence }) {
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const eraName = (id) => eras.find((e) => e.id === id)?.name || 'an earlier era';
  if (!eras.length) return <p className="text-sm" style={muted}>This planet has no eras yet.</p>;
  return (
    <div className="space-y-2">
      <p className="text-xs" style={muted}>
        Untick the eras it doesn't exist in. A change carries into later eras until a later era changes it again.
        The Base map always shows every landmass. You can also set this on the globe: Globe → Arrange.
      </p>
      <div className="space-y-1">
        {eras.map((e) => {
          const { present, from } = timeline.landmassIn(landmass, e.id);
          const setHere = from === e.id;
          return (
            <div key={e.id} className="flex items-start gap-2 rounded-md px-1 py-1 hover:bg-[hsl(var(--muted))]">
              <input type="checkbox" id={`era-${e.id}`} checked={present} onChange={(ev) => onSetPresence(landmass, e.id, ev.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer" />
              <label htmlFor={`era-${e.id}`} className="min-w-0 flex-1 cursor-pointer">
                <span className="block text-sm" style={present ? { color: 'hsl(var(--foreground))' } : { ...muted, textDecoration: 'line-through' }}>{e.name}</span>
                <span className="block text-[11px]" style={muted}>
                  {setHere ? (present ? 'Appears in this era' : 'Gone from this era') : from ? `${present ? 'Present' : 'Gone'} since ${eraName(from)}` : ''}
                </span>
              </label>
              {setHere && (
                <button onClick={() => onClearPresence(landmass, e.id)} title="Undo: go back to what the earlier eras say"
                  className="mt-0.5 rounded p-0.5 hover:bg-[hsl(var(--background))]">
                  <RotateCcw className="h-3 w-3" style={muted} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
