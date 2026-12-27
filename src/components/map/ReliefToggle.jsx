import React from 'react';
import { Map as MapIcon, Box } from 'lucide-react';

const VIEWS = [
  { id: '2d', label: '2D', icon: MapIcon },
  { id: '3d', label: '3D Relief', icon: Box },
];

export default function ReliefToggle({ view, onChange }) {
  return (
    <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
      {VIEWS.map(({ id, label, icon: Icon }) => (
        <button key={id} onClick={() => onChange(id)}
          className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium"
          style={view === id
            ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
            : { color: 'hsl(var(--muted-foreground))' }}>
          <Icon className="h-3 w-3" /> {label}
        </button>
      ))}
    </div>
  );
}