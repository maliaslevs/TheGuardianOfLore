import React, { useEffect, useState } from 'react';
import { MapPin, RotateCcw, RotateCw } from 'lucide-react';

// Beside a floorplan: the land its building stands on, shown faintly under it, and turning or moving it there.
//   ground: see usePlanGround
export default function PlanGroundPanel({ ground, editing, placing, onPlacing, border, muted, fg }) {
  const [typed, setTyped] = useState(null), turn = ground.turn; useEffect(() => { setTyped(null); }, [turn]);
  if (!ground.pin) return null; const put = () => { if (typed !== null && typed.trim() !== '' && Number.isFinite(Number(typed))) ground.turnTo(Number(typed)); setTyped(null); };
  const turner = (by, Icon, label) => <button onClick={() => ground.turnTo(turn + by)} className="flex h-7 items-center gap-0.5 rounded border px-1.5 hover:bg-[hsl(var(--muted))]" style={{ ...border, ...fg }} title={label} aria-label={label}><Icon className="h-3 w-3" />{Math.abs(by)}°</button>;
  return (
    <div className="mb-4 rounded-lg border p-2 text-xs" style={border}>
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider" style={muted}>On the map</p>
      {ground.places.length > 1 ? (
        <select value={ground.pin.id} onChange={(e) => ground.choose(e.target.value)} aria-label="Which of its places" className="mb-2 h-7 w-full rounded border bg-transparent px-1" style={{ ...border, ...fg }}>
          {ground.places.map(({ pin, host }, i) => <option key={pin.id} value={pin.id}>{host.name}{ground.places.some((q, k) => k !== i && q.host.id === host.id) ? ` (${i + 1})` : ''}</option>)}
        </select>
      ) : <p className="mb-2 truncate" style={fg}>{ground.host.name}</p>}
      <label className="mb-2 flex items-start gap-2" style={muted}>
        <input type="checkbox" className="mt-0.5" checked={ground.shown} onChange={(e) => { ground.setShown(e.target.checked); if (!e.target.checked && placing) onPlacing(false); }} /> Show roads, shores and water faintly
      </label>
      {ground.loading && <p className="mb-2" style={muted}>Drawing the land…</p>}
      {ground.failed && <p className="mb-2" style={{ color: 'hsl(var(--destructive))' }}>The land could not be read. Switch it off and on to try again.</p>}
      {editing && (
        <button onClick={() => onPlacing(!placing)} className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md border font-medium hover:bg-[hsl(var(--muted))]" style={placing ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { ...border, ...fg }} title="Move or turn the whole building over the land (G)">
          <MapPin className="h-3.5 w-3.5" /> {placing ? 'Done placing' : 'Move the building'}
        </button>
      )}
      {placing && (
        <div className="mt-2 flex items-center gap-1" style={muted}>
          {turner(-15, RotateCcw, 'Turn 15° to the left')}{turner(-1, RotateCcw, 'Turn 1° to the left')}
          <input value={typed ?? String(turn)} onChange={(e) => setTyped(e.target.value)} onBlur={put} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} inputMode="decimal" aria-label="Turned by, in degrees" className="h-7 w-10 min-w-0 flex-1 rounded border bg-transparent px-1 text-center" style={{ ...border, ...fg }} />
          {turner(1, RotateCw, 'Turn 1° to the right')}{turner(15, RotateCw, 'Turn 15° to the right')}
        </div>
      )}
    </div>
  );
}
