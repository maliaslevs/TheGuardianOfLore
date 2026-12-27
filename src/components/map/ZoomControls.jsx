import React, { useState } from 'react';
import { ZoomIn, ZoomOut, Maximize, Castle, Home, Tent, Loader2, Building2 } from 'lucide-react';

const KINDS = [
  { kind: 'region', label: 'Kingdom / Region', hint: 'Detailed terrain of this area', icon: Castle },
  { kind: 'city', label: 'City', hint: 'A large settlement: streets and buildings', icon: Building2 },
  { kind: 'town', label: 'Town', hint: 'Streets and buildings', icon: Home },
  { kind: 'hamlet', label: 'Hamlet / Village', hint: 'A small settlement', icon: Tent },
];

const panel = { background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', color: 'hsl(var(--popover-foreground))' };

export default function ZoomControls({ zoom, onZoom, onReset, onAddHere, busy }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="absolute bottom-4 right-4 z-20 flex flex-col items-end gap-2">
      {open && (
        <div className="w-56 overflow-hidden rounded-lg shadow-xl" style={panel}>
          <p className="px-3 pt-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Pick a type, then drag a box over the part of the landmass it covers</p>
          {KINDS.map(({ kind, label, hint, icon: Icon }) => (
            <button key={kind} onClick={() => { setOpen(false); onAddHere(kind); }}
              className="flex w-full items-start gap-2 px-3 py-2 text-left hover:bg-[hsl(var(--muted))]">
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <span><span className="block text-xs font-medium">{label}</span>
                <span className="block text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>{hint}</span></span>
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-1 rounded-lg p-1 backdrop-blur-md" style={panel}>
        {onAddHere && (
          <button onClick={() => setOpen(v => !v)} disabled={busy}
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium"
            style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Castle className="h-3.5 w-3.5" />} Add sub-map
          </button>
        )}
        <button onClick={() => onZoom(1 / 1.5)} title="Zoom out" className="rounded-md p-1.5 hover:bg-[hsl(var(--muted))]"><ZoomOut className="h-4 w-4" /></button>
        <span className="min-w-[3rem] px-1 text-center text-xs tabular-nums">{zoom < 10 ? `${Math.round(zoom * 100)}%` : `${Math.round(zoom).toLocaleString()}×`}</span>
        <button onClick={() => onZoom(1.5)} title="Zoom in" className="rounded-md p-1.5 hover:bg-[hsl(var(--muted))]"><ZoomIn className="h-4 w-4" /></button>
        <button onClick={onReset} title="Fit map" className="rounded-md p-1.5 hover:bg-[hsl(var(--muted))]"><Maximize className="h-4 w-4" /></button>
      </div>
    </div>
  );
}