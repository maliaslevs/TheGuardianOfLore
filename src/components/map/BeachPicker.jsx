import React from 'react';
import { BEACHES } from '@/lib/beach';

// What the beaches of a landmass are made of, for the flat map and the 3D map.
export default function BeachPicker({ value = '', onChange }) {
  return (
    <label className="block text-xs">Beach along the whole coast
      <select value={value === 'none' ? '' : value || ''} onChange={(e) => onChange(e.target.value)} className="mt-1 h-8 w-full rounded-md border px-1.5" style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))' }}>{BEACHES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
      <span className="mt-1 block text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>{value && value !== 'none' ? 'A little under a mile wide, all around this landmass.' : 'The land runs straight down to the sea. For a beach just here and there, use the Beach brush; for cliffs, the Cliff brush.'}</span>
    </label>
  );
}
