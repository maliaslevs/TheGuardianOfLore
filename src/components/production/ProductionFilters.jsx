import React from 'react';
import { kindsFor } from '@/lib/recipeKinds';

const GROUPS = [{ key: 'food', label: '🍲 Food Recipes' }, { key: 'magic', label: '✨ Magic & Rituals' }];
const chip = (on) => on
  ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
  : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' };

// Group switch (food vs magic) plus that group's own recipe-kind chips.
export default function ProductionFilters({ group, kind, onGroup, onKind }) {
  return (
    <div className="mb-4 space-y-2">
      <div className="inline-flex rounded-lg border p-1" style={{ borderColor: 'hsl(var(--border))' }}>
        {GROUPS.map(g => (
          <button key={g.key} onClick={() => { onGroup(g.key); onKind('all'); }}
            className="rounded-md px-4 py-1.5 text-sm font-medium" style={chip(group === g.key)}>{g.label}</button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        <button onClick={() => onKind('all')} className="rounded-lg px-3 py-1.5 text-xs font-medium" style={chip(kind === 'all')}>All</button>
        {kindsFor(group).map(k => (
          <button key={k.key} onClick={() => onKind(k.key)} className="rounded-lg px-3 py-1.5 text-xs font-medium" style={chip(kind === k.key)}>
            {k.icon} {k.label}
          </button>
        ))}
      </div>
    </div>
  );
}