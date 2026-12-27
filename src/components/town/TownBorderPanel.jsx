import React from 'react';
import { Spline } from 'lucide-react';
import { WALLS, wallOf, wallParts } from '@/lib/town/townWall';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
// A place's border and what stands on it. onWall(wall, now): now is false while a slider still moves
export default function TownBorderPanel({ doc, word, metric, onBorder, onWall }) {
  if (!doc.edge) return (
    <div className="space-y-3 p-3 text-xs"><p style={muted}>This {word} has no border yet. With one, houses put down inside it belong to it, and it can have a wall.</p>
      <button onClick={onBorder} className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}><Spline className="h-3.5 w-3.5" /> Put a border round it</button></div>);
  const w = wallOf(doc), gates = w ? wallParts(doc).gates.length : 0, usual = WALLS.find((k) => k.key === w?.key), tall = doc.wall?.tall || 1;
  return (
    <div className="space-y-3 p-3 text-xs">
      <p style={muted}>Drag a corner to move it, or a small dot to add one. Double-click a corner to take it away. The 3D map follows.</p>
      <label className="block">On the border<select value={w?.key || ''} onChange={(e) => onWall(e.target.value ? { kind: e.target.value } : null, true)} className="mt-1 h-8 w-full rounded-md border px-2" style={{ ...line, background: 'hsl(var(--popover))' }}>{WALLS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}</select></label>
      {w && <>
        <label className="block"><span className="flex justify-between">Height <span style={muted}>{metric ? `${w.high.toFixed(1)} m` : `${Math.round(w.high / 0.3048)} ft`}</span></span><input type="range" min="0.5" max="2.5" step="0.05" value={tall} onChange={(e) => onWall({ ...doc.wall, tall: Number(e.target.value) }, false)} className="mt-1 w-full" /></label>
        <div className="flex items-center gap-3"><label className="flex items-center gap-2">Colour<input type="color" value={w.hue} onChange={(e) => onWall({ ...doc.wall, hue: e.target.value }, false)} className="h-7 w-10 cursor-pointer rounded border bg-transparent" style={line} /></label>{doc.wall.hue && doc.wall.hue !== usual.hue && <button onClick={() => onWall({ kind: doc.wall.kind, tall }, true)} className="underline" style={muted}>Reset</button>}</div>
        <p style={muted}>{gates ? `${gates} ${gates === 1 ? 'opening' : 'openings'}, where the streets cross it.` : 'It has no way in yet. Draw a street across the border and it opens there.'}</p></>}
    </div>);
}
