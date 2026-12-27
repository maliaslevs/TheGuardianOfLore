import React, { useMemo } from 'react';
import { KIND_INFO, SUB_GROUPS, TOP_GROUPS, mapKind } from '@/lib/mapKinds';

const GROUPS = [...TOP_GROUPS, ...SUB_GROUPS];

// A planet's maps, rolled up in their rack: take one out and it unrolls.
export default function MapChest({ maps, onOpen }) {
  const groups = useMemo(() => { const known = new Map(maps.map((m) => [m.id, m])); return GROUPS.map((g) => ({ ...g, list: maps.filter((m) => g.kinds.includes(mapKind(m))).sort((a, b) => (a.sort_order ?? 1e9) - (b.sort_order ?? 1e9) || String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true })) })).filter((g) => g.list.length).map((g) => ({ ...g, list: g.list.map((m) => ({ m, of: known.get(m.parent_map_id)?.name || '' })) })); }, [maps]);
  return (
    <div className="mc"><div className="mc-rack">{groups.map((g) => (
      <section key={g.key} aria-label={g.label} style={{ flex: `${g.list.length} 1 ${Math.min(5, g.list.length) * 196 + 36}px` }}><h2>{g.label}</h2>
        <ul>{g.list.map(({ m, of }) => (
          <li key={m.id}><button type="button" onClick={() => onOpen(m)} title={`${KIND_INFO[mapKind(m)]?.label || 'Map'}${of ? ` in ${of}` : ''} · unroll it`}>
            <span className="mc-roll" aria-hidden="true"><i /></span><span className="mc-name">{m.name || 'Untitled map'}</span>{of && <small>{of}</small>}
          </button></li>
        ))}</ul>
      </section>
    ))}</div></div>
  );
}
