import React from 'react';
import { ROOFS_OF, WALLS_OF } from '@/lib/grain/outside';

// What the walls and roof of a building on the map are made of, up close.
export default function MadeOf({ look, onLook, roofs = 'Roof' }) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {[['wm', 'Walls made of', WALLS_OF], ['rm', `${roofs} made of`, ROOFS_OF]].map(([k, label, list]) => <label key={k} className="block">{label}
          <select value={look[k] || ''} onChange={(e) => onLook({ [k]: e.target.value || undefined })} className="mt-1 h-8 w-full rounded-md border px-1.5" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--popover))' }}>{list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>)}
      </div>
      <label className="mt-2 block"><span className="flex justify-between"><span>Grime and rain streaks</span><span style={{ color: 'hsl(var(--muted-foreground))' }}>{Math.round((look.gr ?? 1) * 100)}%</span></span>
        <input type="range" min="0" max="2" step="0.05" value={look.gr ?? 1} onChange={(e) => onLook({ gr: Number(e.target.value) === 1 ? undefined : e.target.value })} className="mt-1 w-full" /></label>
      <p className="mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>Seen from close by, at Balanced or Finest 3D detail.</p>
    </div>
  );
}
