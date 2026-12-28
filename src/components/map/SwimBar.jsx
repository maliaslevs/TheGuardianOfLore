import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';

// While you walk on the 3D map and come to the water: what the keys do there, how deep you are, and two buttons to
// rise and dive with where there is no keyboard.
//   w: what the walk says of the water (see streetWalk.js) · units: 'km' or 'mi' · onRise(1 | -1 | 0): hold to rise or dive
const say = (metres, units) => (units === 'km' ? `${metres < 10 ? metres.toFixed(1) : Math.round(metres)} m` : `${Math.round(metres * 3.281)} ft`);
export function swimWords(w) {
  if (!w) return ''; if (w.jump) return 'W A S D walks, Shift runs · C dives in from here · drag to look';
  if (w.mode === 'wade') return 'W A S D wades · go on until it is deep enough to swim';
  if (w.mode === 'float') return `W A S D swims, Shift faster · C dives, or look down and swim${w.climb ? ' · Space climbs out' : ''}`;
  if (w.mode === 'bed') return 'W A S D walks along the bottom · Space lifts you off it · drag to look';
  return 'W A S D swims where you look, Shift faster · Space up, C down · E catches what is near';
}
export default function SwimBar({ w, units, onRise, style }) {
  if (!w || w.mode === 'wade') return null; const hold = (k) => ({ onPointerDown: (e) => { e.currentTarget.setPointerCapture?.(e.pointerId); onRise(k); }, onPointerUp: () => onRise(0), onPointerCancel: () => onRise(0), onKeyDown: (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); e.stopPropagation(); onRise(k); } }, onKeyUp: (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); onRise(0); } }, onContextMenu: (e) => e.preventDefault() });
  const btn = 'flex h-10 select-none items-center gap-1.5 rounded-xl px-3 text-xs font-medium touch-none';
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {(w.mode === 'dive' || w.mode === 'bed' || w.climb) && <button type="button" {...hold(1)} className={btn} style={style}><ArrowUp className="h-4 w-4" /> {w.climb ? 'Climb out' : 'Up'}</button>}
      {w.mode !== 'bed' && <button type="button" {...hold(-1)} className={btn} style={style}><ArrowDown className="h-4 w-4" /> {w.jump ? 'Dive in' : 'Dive'}</button>}
      {w.mode && <p className="rounded-lg px-3 py-1.5 text-xs tabular-nums" style={style} role="status">{w.dive > 0.05 ? `${say(w.dive, units)} down · ` : ''}{say(Math.max(0, w.deep - (w.dive || 0)), units)} of water below</p>}
    </div>
  );
}
