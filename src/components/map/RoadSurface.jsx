import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { SURFACES, surfaceName, surfaceOf, usualHue } from '@/lib/roadSurface';
import PatternSwatch from '@/components/room/PatternSwatch';

const line = { borderColor: 'hsl(var(--border))' };
// The pattern as it looks in that colour
function Patch({ k, c, className }) {
  return <span className={`relative block overflow-hidden rounded ${className}`} style={{ background: c }}><PatternSwatch k={k} className="absolute inset-0 h-full w-full object-cover mix-blend-multiply" /></span>;
}
// What a paved road or a square is laid with, shown as in the rooms: { surface, color } · onChange(patch) · compact: folded away under one button
export default function RoadSurface({ value, onChange, compact = false, label = 'Surface', columns = 4 }) {
  const [open, setOpen] = useState(false), now = surfaceOf({ style: 'paved', ...value }), grid = (
    <div className="space-y-1.5">
      <div role="group" aria-label={label} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {SURFACES.map(([k, l, c]) => (
          <button key={k} type="button" aria-pressed={now.k === k} title={l} onClick={() => onChange({ surface: k, color: '' })} className="rounded-md border p-0.5 text-[10px] leading-tight hover:bg-[hsl(var(--muted))]"
            style={now.k === k ? { borderColor: 'hsl(var(--primary))', boxShadow: '0 0 0 1px hsl(var(--primary))' } : line}><Patch k={k} c={now.k === k ? now.c : c} className="mb-0.5 h-8 w-full" /><span className="block truncate">{l}</span></button>
        ))}
      </div>
      <label className="flex items-center justify-between gap-2">Colour<span className="flex items-center gap-1.5">{value?.color && <button type="button" className="underline opacity-80 hover:opacity-100" onClick={() => onChange({ color: '' })}>Usual colour</button>}
        <input type="color" value={now.c} aria-label="Colour of the surface" onChange={(e) => onChange({ surface: now.k, color: e.target.value === usualHue(now.k) ? '' : e.target.value }, true)} onBlur={(e) => onChange({ surface: now.k, color: e.target.value === usualHue(now.k) ? '' : e.target.value })} className="h-6 w-10 cursor-pointer rounded border bg-transparent" style={line} /></span></label>
    </div>);
  if (!compact) return <div><p className="mb-1">{label}: {surfaceName(now.k)}</p>{grid}</div>;
  return (
    <div className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} title="What it is paved with" className="flex h-8 w-full items-center gap-1.5 rounded-md border px-1.5 text-xs" style={{ ...line, background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>
        <Patch k={now.k} c={now.c} className="h-5 w-8 shrink-0" /><span className="min-w-0 flex-1 truncate text-left">{surfaceName(now.k)}</span><ChevronDown className="h-3 w-3 shrink-0" /></button>
      {open && <div className="mt-1 rounded-lg border p-2 text-xs" style={{ ...line, background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}>{grid}</div>}
    </div>
  );
}
