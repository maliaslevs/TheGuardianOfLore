import React from 'react';
import { Hourglass } from 'lucide-react';

// Chooses which era of the map is shown and edited (borders + globe arrangement).
export default function EraPicker({ eras, value, onChange }) {
  return (
    <label title="Show the map as it was in this era" className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium"
      style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
      <Hourglass className="h-3 w-3" />
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className="max-w-[10rem] bg-transparent py-0.5 outline-none" style={{ color: 'hsl(var(--foreground))' }}>
        <option value="">Base map (no era)</option>
        {eras.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
    </label>
  );
}