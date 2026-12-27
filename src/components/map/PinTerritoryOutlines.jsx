import React from 'react';
import { parseRect } from './SubMapOverlays';
import { pinLook } from '@/lib/pinStyles';

// Dashed outline of the area a pin's linked sub-map covers, for pins that ask for it.
export default function PinTerritoryOutlines({ pins, maps, width: W, height: H, themeId = 'atlas' }) {
  const outlines = pins
    .filter(p => p.show_outline && p.linked_map_id)
    .map(p => ({ p, rect: parseRect(maps.find(m => m.id === p.linked_map_id)?.parent_rect) }))
    .filter(o => o.rect);
  if (outlines.length === 0) return null;
  return (
    <svg className="pointer-events-none absolute inset-0" width={W} height={H}>
      {outlines.map(({ p, rect }) => {
        const c = pinLook(p, themeId).color;
        return (
          <rect key={p.id} x={rect.x} y={rect.y} width={rect.w} height={rect.h} rx={4}
            fill={c} fillOpacity={0.08} stroke={c} strokeWidth={1.5} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
        );
      })}
    </svg>
  );
}