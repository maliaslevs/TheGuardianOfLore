import React from 'react';
import { Hand, MapPin } from 'lucide-react';
import useMapKeybinds from '@/hooks/useMapKeybinds';
import { formatCombo } from '@/lib/mapKeybinds';

// Pins mode: switch between placing pins and panning the map.
export default function PinToolToggle({ tool, onTool }) {
  const binds = useMapKeybinds();
  const opts = [
    { key: 'place', label: 'Place Pins', icon: MapPin, combo: binds.pinPlace },
    { key: 'pan', label: 'Pan', icon: Hand, combo: binds.pan },
  ];
  return (
    <div className="absolute left-4 top-4 z-10 flex gap-1 rounded-lg p-1 shadow-lg backdrop-blur-md"
      style={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))' }}>
      {opts.map(({ key, label, icon: Icon, combo }) => (
        <button key={key} onClick={() => onTool(key)} title={`${label} (${formatCombo(combo)})`}
          className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium"
          style={tool === key ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
          <Icon className="h-3.5 w-3.5" /> {label}
        </button>
      ))}
    </div>
  );
}