import React from 'react';
import { Castle, Home } from 'lucide-react';
import { parseRect } from '@/components/map/SubMapOverlays';

// Pins that open a sub-map (kingdom, town, hamlet). They keep a constant
// on-screen size however far the map is zoomed. A town drawn onto the map is
// labelled from just above its area so the marker doesn't cover it.
export default function SubMapMarkers({ pins, maps = [], width, height, zoom, onEnter }) {
  const linked = pins.filter(p => p.linked_map_id);
  return linked.map(pin => {
    const sub = maps.find(m => m.id === pin.linked_map_id);
    const Icon = sub?.scale_type === 'region' ? Castle : Home;
    const rect = sub?.scale_type !== 'region' ? parseRect(sub?.parent_rect) : null;
    const x = rect ? rect.x + rect.w / 2 : pin.x;
    const y = rect ? rect.y : pin.y;
    return (
      <div key={pin.id} className="absolute"
        style={{ left: 0, top: 0, transform: `translate(${x}px, ${y}px) translate(-50%, ${rect ? '-100%' : '-50%'}) scale(${1 / zoom})`, transformOrigin: rect ? '50% 100%' : '50% 50%' }}>
        <button onMouseDown={e => e.stopPropagation()} onClick={() => onEnter(pin)}
          title={`Enter ${pin.label || sub?.name || 'sub-map'}`}
          className="flex items-center gap-1 whitespace-nowrap rounded-full border-2 border-white px-2 py-0.5 text-xs font-medium shadow-lg transition-transform hover:scale-110"
          style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
          <Icon className="h-3 w-3" /> {zoom >= 2 || rect ? (pin.label || sub?.name) : null}
        </button>
      </div>
    );
  });
}