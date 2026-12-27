import React from 'react';
import { stepsOf } from '@/lib/room/decor/stages';

// How a raised floor is made: its height, its steps and its railing.
//   item: { q, hi, st, ra } · onChange(patch)
const SIDES = [['f', 'Front'], ['b', 'Back'], ['l', 'Left'], ['r', 'Right']];
export const tidyStage = (d3) => { const out = Object.fromEntries(Object.entries(d3).filter(([, v]) => v !== undefined && v !== '')); return Object.keys(out).length ? out : undefined; };

export default function StageFields({ item, onChange, className = '', fieldClass = '' }) {
  const hi = item.hi || 0.45, st = stepsOf(item), round = item.q !== 'stage';
  const flip = (k) => { const next = SIDES.map(([s]) => s).filter((s) => (s === k ? !st.includes(s) : st !== 'n' && st.includes(s))).join(''); onChange({ st: next === 'f' ? undefined : next || 'n' }); };
  return (
    <div className={`space-y-2 ${className}`}>
      <label className="block"><span className="flex justify-between"><span>Height of the floor</span><span className="opacity-70">{hi.toFixed(2)} m</span></span>
        <input type="range" min={0.15} max={3} step={0.05} value={hi} onChange={(e) => onChange({ hi: Number(e.target.value) === 0.45 ? undefined : Number(e.target.value) })} className="mt-0.5 w-full" /></label>
      {round ? <label className="flex items-center gap-2"><input type="checkbox" checked={st !== 'n'} onChange={(e) => onChange({ st: e.target.checked ? undefined : 'n' })} /> Steps all the way round</label> : (
        <div role="group" aria-label="Sides with steps"><span className="mb-1 block">Steps on</span>
          <div className="grid grid-cols-4 gap-1">{SIDES.map(([k, l]) => <button key={k} type="button" aria-pressed={st !== 'n' && st.includes(k)} onClick={() => flip(k)} className={fieldClass} style={st !== 'n' && st.includes(k) ? { outline: '2px solid #ffd24a' } : undefined}>{l}</button>)}</div>
        </div>)}
      <label className="flex items-center gap-2"><input type="checkbox" checked={!!item.ra} onChange={(e) => onChange({ ra: e.target.checked ? 1 : undefined })} /> Railing round the edge</label>
      {st === 'n' && hi > 0.32 && <p className="opacity-70">Without steps this is too high to walk up to. You can still click on top to go there.</p>}
    </div>
  );
}
