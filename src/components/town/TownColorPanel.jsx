import React from 'react';
import { RotateCcw } from 'lucide-react';

const SWATCHES = ['#b8442f', '#d47c4c', '#e8c25a', '#7a9a3a', '#3f7a5a', '#2f7a7a', '#3a6fb0', '#5a4a9a', '#9a3a6a', '#7a5434', '#8a8f96', '#2a2a30'];
const muted = { color: 'hsl(var(--muted-foreground))' };

// Recolor tool: pick a colour, then click or drag over elements to apply it.
export default function TownColorPanel({ color, onColor, amount, onAmount, clear, onClear }) {
  return (
    <div className="space-y-3 p-3">
      <div className="grid grid-cols-6 gap-1.5">
        {SWATCHES.map((c) => (
          <button key={c} onClick={() => onColor(c)} title={c} className="h-7 rounded-md border-2"
            style={{ background: c, borderColor: !clear && color === c ? 'hsl(var(--foreground))' : 'transparent' }} />
        ))}
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-xs" style={{ color: 'hsl(var(--foreground))' }}>
        <span className="relative h-6 w-6 overflow-hidden rounded-md border" style={{ background: color, borderColor: 'hsl(var(--border))' }}>
          <input type="color" value={color} onChange={(e) => onColor(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </span>
        Custom colour
      </label>
      <div>
        <label className="text-xs" style={muted}>Strength: {Math.round(amount * 100)}%</label>
        <input type="range" min="0.1" max="1" step="0.05" value={amount} onChange={(e) => onAmount(Number(e.target.value))} className="w-full" disabled={clear} />
      </div>
      <button onClick={() => onClear(!clear)}
        className="flex w-full items-center justify-center gap-1 rounded-md border py-1.5 text-xs"
        style={clear ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' } : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
        <RotateCcw className="h-3 w-3" /> {clear ? 'Restoring original colours' : 'Restore original colours'}
      </button>
      <p className="text-[11px] leading-snug" style={muted}>Click or drag over elements to recolour them. Shading and detail are kept.</p>
    </div>
  );
}