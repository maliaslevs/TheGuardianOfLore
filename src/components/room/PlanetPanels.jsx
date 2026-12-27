import React from 'react';
import { X } from 'lucide-react';
import { panel } from '@/components/room/RoomFrame';

const box = 'absolute bottom-6 left-5 z-20 w-72 space-y-2 rounded-xl shadow-2xl backdrop-blur-md';
const shut = 'rounded p-1 hover:bg-white/10';

// A list of planets, a solar system at a time.
export function SystemPanel({ title, groups, group, onGroup, onPick, onClose }) {
  return (
    <div role="dialog" aria-label={title} className={`${box} p-3`} style={panel}>
      <div className="flex items-center justify-between"><h2 className="text-sm font-bold">{title}</h2><button aria-label="Close" onClick={onClose} className={shut}><X className="h-4 w-4" /></button></div>
      {groups.length > 1 && <select aria-label="Solar system" value={group?.id ?? ''} onChange={(e) => onGroup(e.target.value)} className="w-full rounded-md border border-white/20 bg-slate-900 px-2 py-1.5 text-xs text-white">
        {groups.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.worlds.length})</option>)}
      </select>}
      <div className="max-h-56 overflow-y-auto">
        {(group?.worlds || []).map((w) => <button key={w.id} onClick={() => onPick(w)} className="block w-full truncate rounded px-2 py-1 text-left text-xs hover:bg-white/10">{w.name || 'Unnamed'}</button>)}
        {!group?.worlds.length && <p className="px-2 py-1 text-xs opacity-70">No bodies here yet. Add them through the Space Hatch.</p>}
      </div>
    </div>
  );
}

// One planet, and what can be done with it. actions: [[label, onClick, main?]]
export function BodyPanel({ body, main, actions, onClose }) {
  return (
    <div role="dialog" aria-label={body.name} className={`${box} p-4`} style={panel}>
      <div className="flex items-start justify-between gap-2"><h2 className="font-bold">{body.name || 'Unnamed'}</h2><button aria-label="Close" onClick={onClose} className={shut}><X className="h-4 w-4" /></button></div>
      <p className="text-xs capitalize opacity-70">{(body.planet_type || 'habitable_planet').replace(/_/g, ' ')}</p>
      {body.description && <p className="line-clamp-4 text-xs opacity-90">{body.description}</p>}
      <div className="flex gap-2 pt-1">{actions.filter(Boolean).map(([words, go, first]) => <button key={words} onClick={go} className={`flex-1 rounded-md px-3 py-1.5 text-xs ${first ? 'font-semibold text-slate-900' : 'border border-white/25 hover:bg-white/10'}`} style={first ? { background: main } : undefined}>{words}</button>)}</div>
    </div>
  );
}
