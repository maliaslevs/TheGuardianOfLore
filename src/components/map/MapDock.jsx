import React from 'react';

export const dockStyle = { background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', border: '1px solid hsl(var(--border))', boxShadow: '0 6px 24px rgba(0,0,0,.22)' };

// The floating row of tools at the foot of a map: an icon over its name.
export default function MapDock({ items, value, onChange }) {
  return (
    <div role="toolbar" aria-label="Map tools" className="absolute bottom-4 left-1/2 z-20 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 gap-1 overflow-x-auto rounded-2xl p-1.5" style={dockStyle}>
      {items.map(({ id, label, icon: Icon, hint }) => (
        <button key={id} onClick={() => onChange(id)} title={hint || label} aria-pressed={value === id} className="flex h-12 w-12 shrink-0 flex-col sm:w-14 items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors hover:bg-[hsl(var(--muted))]"
          style={value === id ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : undefined}>
          <Icon className="h-4 w-4" />{label}
        </button>
      ))}
    </div>
  );
}
