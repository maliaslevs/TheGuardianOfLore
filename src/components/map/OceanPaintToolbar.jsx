import React from 'react';

const OCEAN_SWATCHES = ['#1a5a8a', '#0d4f6e', '#2d8ab7', '#1e6091', '#3a7ca5', '#2563eb', '#0e7490', '#155e75'];
const muted = { color: 'hsl(var(--muted-foreground))' };

function Slider({ label, value, min, max, step, onChange, display }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-medium" style={muted}>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} className="w-20" />
      <span className="w-8 text-xs tabular-nums" style={muted}>{display}</span>
    </div>
  );
}

export default function OceanPaintToolbar({ mode = 'paint', onMode, color, onColor, size, onSize, strength, onStrength, softness, onSoftness }) {
  return (
    <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 flex-wrap items-center justify-center gap-3 rounded-lg px-4 py-2 backdrop-blur-md"
      style={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', maxWidth: 'calc(100% - 2rem)' }}>
      <div className="flex rounded-md p-0.5" style={{ background: 'hsl(var(--muted))' }}>
        {[['paint', 'Paint'], ['blend', 'Blend']].map(([key, label]) => (
          <button key={key} onClick={() => onMode?.(key)}
            title={key === 'blend' ? 'Mix the colours under the brush for smooth transitions' : 'Lay down the chosen colour'}
            className="rounded px-2.5 py-1 text-xs font-medium"
            style={mode === key ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--foreground))' }}>
            {label}
          </button>
        ))}
      </div>
      {mode === 'paint' && <>
      <div className="flex gap-1">
        {OCEAN_SWATCHES.map(c => (
          <button key={c} onClick={() => onColor(c)} className="h-6 w-6 rounded-full border-2"
            style={{ background: c, borderColor: color === c ? 'hsl(var(--foreground))' : 'transparent' }} />
        ))}
      </div>
      <label title="Pick any colour" className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium"
        style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
        <span className="relative h-5 w-5 overflow-hidden rounded-full border-2"
          style={{ background: color, borderColor: OCEAN_SWATCHES.includes(color) ? 'transparent' : 'hsl(var(--foreground))' }}>
          <input type="color" value={color} onChange={e => onColor(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </span>
        Custom
      </label>
      </>}
      <Slider label="Size" value={size} min={5} max={160} step={1} onChange={onSize} display={size} />
      <Slider label="Strength" value={strength} min={0.02} max={1} step={0.01} onChange={onStrength} display={`${Math.round(strength * 100)}%`} />
      <Slider label="Softness" value={softness} min={0} max={1} step={0.05} onChange={onSoftness} display={`${Math.round(softness * 100)}%`} />
      <span className="whitespace-nowrap text-xs" style={muted}>{mode === 'blend' ? 'Drag over colour edges to smooth them' : 'Drag to paint · Alt+click to pick a colour'}</span>
    </div>
  );
}