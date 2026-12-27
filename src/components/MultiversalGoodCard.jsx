import React from 'react';
import { Copy, CheckSquare, Square, Trash2, Pencil } from 'lucide-react';
import GoodIcon from '@/components/GoodIcon';

const RARITY_STYLES = {
  common: { bg: 'rgba(156,163,175,0.15)', text: '#9ca3af', label: 'Common' },
  uncommon: { bg: 'rgba(74,222,128,0.15)', text: '#4ade80', label: 'Uncommon' },
  rare: { bg: 'rgba(96,165,250,0.15)', text: '#60a5fa', label: 'Rare' },
  very_rare: { bg: 'rgba(167,139,250,0.15)', text: '#a78bfa', label: 'Very Rare' },
  legendary: { bg: 'rgba(251,191,36,0.15)', text: '#fbbf24', label: 'Legendary' },
};

// One resource in a universe, merged across every planet that provides it.
export default function MultiversalGoodCard({ item, planets, selected, onToggle, onOpen, onRemove, onEdit, accent }) {
  const good = item.good;
  const rarity = RARITY_STYLES[good.rarity] || RARITY_STYLES.common;
  return (
    <div className="group relative cursor-pointer rounded-xl border p-4 transition-all hover:border-[hsl(var(--primary))]"
      style={{ borderColor: selected ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--muted))' }} onClick={onOpen}>
      <button onClick={(e) => { e.stopPropagation(); onToggle(); }}
        className="absolute left-2 top-2 z-10 flex items-center justify-center rounded-lg p-1.5 backdrop-blur-md transition-colors"
        style={selected ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'rgba(0,0,0,0.5)', color: 'white' }}>
        {selected ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
      </button>
      <div className="absolute right-2 top-2 z-10 flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
        {onEdit && (
          <button title="Edit resource (every planet's copy)" onClick={(e) => { e.stopPropagation(); onEdit(); }}
            className="rounded-lg p-1.5 hover:bg-[hsl(var(--card))]" style={{ color: 'hsl(var(--muted-foreground))' }}>
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
        <button title="Remove resource" onClick={(e) => { e.stopPropagation(); onRemove(); }}
          className="rounded-lg p-1.5 hover:bg-[hsl(var(--card))]" style={{ color: 'hsl(var(--destructive))' }}>
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex items-center gap-3">
        <GoodIcon good={good} className="h-11 w-11 rounded-lg text-2xl" style={{ background: 'hsl(var(--card))' }} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>{good.name}</h3>
          {good.subcategory && <p className="truncate text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{good.subcategory}</p>}
        </div>
      </div>
      {good.description && <p className="mt-2 line-clamp-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{good.description}</p>}
      <div className="mt-3 flex items-center justify-between border-t pt-3" style={{ borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-baseline gap-1">
          <span className="text-lg font-bold tabular-nums" style={{ color: 'hsl(var(--foreground))' }}>{good.base_value}</span>
          <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>per {good.unit || 'unit'}</span>
        </div>
        <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: rarity.bg, color: rarity.text }}>{rarity.label}</span>
      </div>
      <div className="mt-2">
        <p className="mb-1 text-[10px] uppercase tracking-wide" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Provided by {planets.length} planet{planets.length !== 1 ? 's' : ''}
        </p>
        <div className="flex flex-wrap gap-1">
          {planets.map(p => (
            <span key={p} className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: 'hsl(var(--card))', color: accent }}>📍 {p}</span>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium opacity-0 transition-opacity group-hover:opacity-100"
        style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
        <Copy className="h-3 w-3" /> Duplicate to another universe
      </div>
    </div>
  );
}