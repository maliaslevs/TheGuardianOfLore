import React from 'react';
import { Globe, Map } from 'lucide-react';

// Switches the globe between the 3D sphere and a flat map of the whole world.
export default function GlobeFlatToggle({ flat, onChange }) {
  const opts = [[false, Globe, 'Globe'], [true, Map, 'Flat map']];
  return (
    <div className="absolute bottom-4 right-4 flex gap-1 rounded-lg p-1 backdrop-blur-md"
      style={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))' }}>
      {opts.map(([value, Icon, label]) => (
        <button key={label} onClick={() => onChange(value)}
          className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium"
          style={flat === value
            ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
            : { color: 'hsl(var(--muted-foreground))' }}>
          <Icon className="h-3 w-3" /> {label}
        </button>
      ))}
    </div>
  );
}