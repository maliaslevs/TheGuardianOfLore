import React, { useEffect, useState } from 'react';
import { Check, Map as MapIcon, Search } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { KIND_INFO, SUB_GROUPS, TOP_GROUPS, mapKind } from '@/lib/mapKinds';

const SHOWN = 40, GROUPS = [['land', 'Landmasses and islands', TOP_GROUPS.flatMap((g) => g.kinds)], ...SUB_GROUPS.map((g) => [g.key, g.label, g.kinds])];

// Choose one of your maps (landmass, kingdom, town, floorplan…) for a piece of furniture to show.
//   kinds: with a menu to see only one kind
export default function MapLinkList({ value, onPick, className, kinds = false }) {
  const [maps, setMaps] = useState(null);
  const [q, setQ] = useState(''), [kind, setKind] = useState('');
  useEffect(() => {
    base44.entities.WorldMap.list('name', 2000, 0, ['id', 'name', 'map_kind', 'scale_type']).then(setMaps).catch(() => setMaps([]));
  }, []);
  if (!maps) return <p className="opacity-75">Loading your maps…</p>;
  if (!maps.length) return <p className="opacity-75">You have no maps yet. Make one in the Map Studio first.</p>;
  const s = q.trim().toLowerCase(), only = GROUPS.find(([k]) => k === kind)?.[2], found = maps.filter((m) => (!only || only.includes(mapKind(m)))).filter((m) => !s || String(m.name || 'Untitled').toLowerCase().includes(s)), list = found.slice(0, SHOWN);
  return (
    <div className="rounded-md border border-white/15 p-1.5">
      {kinds && <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind of map" className={`${className} mb-1`}><option value="">Every kind of map</option>{GROUPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}
      <div className="relative"><Search className="absolute left-2 top-2 h-3.5 w-3.5 opacity-60" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a map…" aria-label="Find a map" className={`${className} pl-7`} /></div>
      <ul aria-label="Your maps" className="mt-1 max-h-40 space-y-0.5 overflow-y-auto">
        {list.map((m) => (
          <li key={m.id}>
            <button type="button" aria-pressed={m.id === value} onClick={() => onPick(m.id)} className={`flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left hover:bg-white/10 ${m.id === value ? 'bg-white/15 font-bold' : ''}`}>
              {m.id === value ? <Check className="h-3.5 w-3.5 shrink-0" /> : <MapIcon className="h-3.5 w-3.5 shrink-0 opacity-60" />}
              <span className="min-w-0 flex-1 truncate">{m.name || 'Untitled'}</span>
              <span className="shrink-0 text-[10px] uppercase opacity-60">{KIND_INFO[mapKind(m)]?.label}</span>
            </button>
          </li>
        ))}
      </ul>
      {found.length > SHOWN && <p className="mt-1 px-1.5 opacity-70">{found.length - SHOWN} more. Type part of a name to find them.</p>}
      {!found.length && <p className="px-1.5 py-1 opacity-75">{q ? `Nothing matches “${q}”.` : 'You have no maps of this kind yet.'}</p>}
    </div>
  );
}