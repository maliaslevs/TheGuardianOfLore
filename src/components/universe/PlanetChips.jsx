import React from 'react';

// The planets something is on: click one to open it there. `places`: [{ id, name }].
export default function PlanetChips({ places, onOpen, className = '' }) {
  if (!places.length) return null;
  return (
    <span className={`flex flex-wrap gap-1 ${className}`}>
      {places.map((p) => (
        <button key={p.id} type="button" title={`Open it on ${p.name}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onOpen(p.id); }}
          className="rounded-full px-2 py-0.5 text-[10px] font-medium hover:underline" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--primary))' }}>📍 {p.name}</button>
      ))}
    </span>
  );
}
