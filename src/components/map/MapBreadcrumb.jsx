import React from 'react';
import { ChevronRight } from 'lucide-react';

// Path from the top-level map down to the open sub-map; each step opens that map.
export default function MapBreadcrumb({ activeMap, maps, onOpen }) {
  const chain = [];
  let cur = activeMap;
  while (cur && chain.length < 10) {
    chain.unshift(cur);
    cur = cur.parent_map_id ? maps.find(m => m.id === cur.parent_map_id) : null;
  }
  if (chain.length < 2) return null;
  return (
    <div className="absolute bottom-4 left-4 z-10 flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs backdrop-blur-md"
      style={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', color: 'hsl(var(--popover-foreground))' }}>
      {chain.map((m, i) => (
        <React.Fragment key={m.id}>
          {i > 0 && <ChevronRight className="h-3 w-3 opacity-50" />}
          {i === chain.length - 1
            ? <span className="font-semibold">{m.name}</span>
            : <button onClick={() => onOpen(m.id)} className="opacity-70 hover:underline hover:opacity-100">{m.name}</button>}
        </React.Fragment>
      ))}
    </div>
  );
}