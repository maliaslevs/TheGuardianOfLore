import React from 'react';

export const BOARD_COLORS = ['#f97316', '#ef4444', '#eab308', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#64748b'];

// Row of preset color dots plus a custom color picker.
export default function BoardColorSwatches({ value, onChange }) {
  return (
    <div onPointerDown={(e) => e.stopPropagation()} className="flex items-center gap-1 rounded-full border border-border bg-card px-1.5 py-1 shadow-md">
      {BOARD_COLORS.map((c) => (
        <button key={c} type="button" onClick={() => onChange(c)} title={c}
          className={`h-5 w-5 rounded-full border-2 ${value === c ? 'border-foreground' : 'border-transparent'}`} style={{ background: c }} />
      ))}
      <label title="Custom color" className="relative h-5 w-5 cursor-pointer overflow-hidden rounded-full border border-border"
        style={{ background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}>
        <input type="color" value={value || '#f97316'} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
    </div>
  );
}