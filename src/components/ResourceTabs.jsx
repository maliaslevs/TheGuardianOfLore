import React from 'react';

const TABS = [
  { key: 'all', label: 'All Resources' },
  { key: 'ingredients', label: '🌿 Ingredients' },
  { key: 'materials', label: '⚒️ Materials' },
  { key: 'food', label: '🍲 Food Recipes' },
  { key: 'magic', label: '🧪 Magic & Rituals' },
  { key: 'chains', label: '🔗 Production Chains' },
];

export default function ResourceTabs({ active, onChange }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {TABS.map((t) => (
        <button key={t.key} onClick={() => onChange(t.key)}
          className="rounded-lg px-3 py-1.5 text-xs font-medium transition-colors"
          style={active === t.key
            ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
            : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
          {t.label}
        </button>
      ))}
    </div>
  );
}