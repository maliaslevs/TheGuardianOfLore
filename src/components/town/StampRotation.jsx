import React from 'react';
import { RotateCcw, RotateCw } from 'lucide-react';

const muted = { color: 'hsl(var(--muted-foreground))' };
const btn = 'rounded-md border p-1.5 hover:bg-[hsl(var(--muted))]';

// Rotation for the next element placed: random, or a set angle.
export default function StampRotation({ random, onRandom, deg, onDeg }) {
  const turn = (d) => { onRandom(false); onDeg(((deg + d + 540) % 360) - 180); };
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="text-xs" style={muted}>Rotation: {random ? 'random' : `${deg}°`}</label>
        <div className="flex gap-1">
          <button onClick={() => turn(-15)} title="Rotate left (Q)" className={btn} style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}><RotateCcw className="h-3 w-3" /></button>
          <button onClick={() => turn(15)} title="Rotate right (E)" className={btn} style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}><RotateCw className="h-3 w-3" /></button>
        </div>
      </div>
      <input type="range" min="-180" max="180" value={deg} disabled={random}
        onChange={(e) => onDeg(Number(e.target.value))} className="w-full disabled:opacity-40" />
      <label className="flex items-center gap-2 text-xs" style={muted}>
        <input type="checkbox" checked={random} onChange={(e) => onRandom(e.target.checked)} />
        Random rotation
      </label>
    </div>
  );
}