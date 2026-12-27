import React from 'react';
import { OUTER_WALLS } from '@/lib/fences';
import { FINISHES } from '@/lib/room/planLook';

const muted = { color: 'hsl(var(--muted-foreground))' };

// A wall's own look in 3D: its material and colour, whatever its room's theme.
//   value: the wall's style · onLive(patch) · onCommit()
export default function WallLook({ value, onLive, onCommit }) {
  const finish = value?.finish || '', paint = value?.paint || '';
  const set = (patch) => { onLive(patch); onCommit(); };
  return (
    <div className="mt-3 space-y-2 border-t pt-2" style={{ borderColor: 'hsl(var(--border))' }}>
      <p className="text-xs font-medium" style={muted}>In 3D (this wall only)</p>
      <label className="flex items-center gap-2 text-xs" style={muted}>
        Inside
        <select value={finish} onChange={(e) => set({ finish: e.target.value })}
          className="h-7 min-w-0 flex-1 rounded-md border px-1 text-xs" style={{ borderColor: 'hsl(var(--input))' }}>
          <option value="">As the room</option>
          {FINISHES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 text-xs" style={muted}>
        Outside
        <select value={value?.outer || ''} onChange={(e) => set({ outer: e.target.value })}
          className="h-7 min-w-0 flex-1 rounded-md border px-1 text-xs" style={{ borderColor: 'hsl(var(--input))' }}>
          <option value="">As the building</option>
          {OUTER_WALLS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </label>
      <div className="flex items-center gap-2 text-xs" style={muted}>
        Colour inside
        <input type="color" value={paint || '#d8ccb6'} onChange={(e) => onLive({ paint: e.target.value })} onBlur={onCommit}
          className="h-6 w-10 cursor-pointer rounded border bg-transparent" style={{ borderColor: 'hsl(var(--border))' }} />
        {paint ? <button type="button" className="underline" onClick={() => set({ paint: '' })}>As the room</button> : <span>As the room</span>}
      </div>
    </div>
  );
}