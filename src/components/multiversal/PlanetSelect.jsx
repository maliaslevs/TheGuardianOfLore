import React from 'react';

// Choose a planet, grouped by universe (only one universe's when universeId is set).
export default function PlanetSelect({ value, onChange, universes, worlds, universeId = '', className = '' }) {
  const unis = universes.filter((u) => !universeId || u.id === universeId);
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={`w-full rounded-md border px-2 py-1.5 text-sm ${className}`}
      style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>
      <option value="">— Choose a planet —</option>
      {unis.map((u) => {
        const list = worlds.filter((w) => w.universe_id === u.id).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        return list.length ? (
          <optgroup key={u.id} label={u.name}>
            {list.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </optgroup>
        ) : null;
      })}
    </select>
  );
}

// The universe a planet belongs to.
export const universeOfWorld = (worlds, worldId) => worlds.find((w) => w.id === worldId)?.universe_id || '';
