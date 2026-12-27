import React from 'react';

// How stairs that follow the walls of a room are made: how wide they are, how
// far round they go and which way. They fit themselves to the room again
// whenever one of these changes.
//   item: { tw, fr, cw } · onChange(patch)
export default function StairFields({ item, onChange, className = '', fieldClass = '' }) {
  const tw = item.tw || 0.9, cw = item.cw || 0;
  return (
    <div className={`space-y-2 ${className}`}>
      <label className="block"><span className="flex justify-between"><span>Width of the steps</span><span className="opacity-70">{tw.toFixed(2)} m</span></span>
        <input type="range" min={0.5} max={2} step={0.05} value={tw} onChange={(e) => onChange({ tw: Number(e.target.value) === 0.9 ? undefined : Number(e.target.value) })} className="mt-0.5 w-full" /></label>
      <label className="block"><span className="flex justify-between"><span>How far round the room</span><span className="opacity-70">{item.fr ? `${Math.round(item.fr * 100)}%` : 'as suits the height'}</span></span>
        <input type="range" min={0.1} max={2} step={0.05} value={item.fr || 0.5} onChange={(e) => onChange({ fr: Number(e.target.value) })} className="mt-0.5 w-full" /></label>
      <div role="group" aria-label="Which way they turn" className="grid grid-cols-3 gap-1">{[[0, 'Either way'], [1, 'Clockwise'], [-1, 'Anticlockwise']].map(([v, l]) => <button key={v} type="button" aria-pressed={cw === v} onClick={() => onChange({ cw: v || undefined })} className={fieldClass} style={cw === v ? { outline: '2px solid #ffd24a' } : undefined}>{l}</button>)}</div>
      <button type="button" className={`${fieldClass} w-full`} onClick={() => onChange({})}>Fit to the walls again</button>
      <p className="opacity-70">They start by the wall nearest to where you put them, and keep clear of doors where they can. Drag them to start somewhere else.</p>
    </div>
  );
}
