import React from 'react';
import { Map as MapIcon, Box, Globe2 } from 'lucide-react';

const VIEWS = [
  { id: '2d', label: '2D Map', icon: MapIcon },
  { id: '3d', label: '3D Map', icon: Box },
  { id: 'globe', label: 'Globe', icon: Globe2 },
];

export default function MapViewSwitcher({ view, onChange }) {
  return (
    <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
      {VIEWS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium"
          style={view === id
            ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
            : { color: 'hsl(var(--muted-foreground))' }}
        >
          <Icon className="h-3.5 w-3.5" /> {label}
        </button>
      ))}
    </div>
  );
}