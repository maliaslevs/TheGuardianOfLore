import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import GoodIcon from '@/components/GoodIcon';
import { resourceIsIngredient, resourceIsMaterial, parseTags } from '@/lib/resourceCategories';

export const RARITY_STYLES = {
  common: { bg: 'rgba(156,163,175,0.15)', text: '#9ca3af', label: 'Common' },
  uncommon: { bg: 'rgba(74,222,128,0.15)', text: '#4ade80', label: 'Uncommon' },
  rare: { bg: 'rgba(96,165,250,0.15)', text: '#60a5fa', label: 'Rare' },
  very_rare: { bg: 'rgba(167,139,250,0.15)', text: '#a78bfa', label: 'Very Rare' },
  legendary: { bg: 'rgba(251,191,36,0.15)', text: '#fbbf24', label: 'Legendary' },
};

// A small button shown beside a resource's rarity while its card is pointed at.
export function ResourceAction({ icon: Icon, title, onClick, danger = false }) {
  return (
    <button title={title} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClick(e); }}
      className="rounded-md p-1 opacity-0 transition-opacity hover:bg-[hsl(var(--muted))] focus-visible:opacity-100 group-hover:opacity-100"
      style={{ color: danger ? 'hsl(var(--destructive))' : 'hsl(var(--muted-foreground))' }}>
      <Icon className="h-3.5 w-3.5" />
    </button>
  );
}

// A resource in a Resource Bank. `to` is its page (onClick may stop the click);
// `actions` are buttons beside its rarity, `corner` larger ones at the top right,
// `box` a tick box for selecting it, and `places` what's shown about where it is found.
export default function ResourceCard({ good, to, onClick, settlement, actions = null, corner = null, box = null, places = null, selected = false }) {
  const rarity = RARITY_STYLES[good.rarity] || RARITY_STYLES.common;
  const tags = parseTags(good.tags);
  return (
    <Link to={to} onClick={onClick}
      className="group relative block rounded-xl border p-4 transition-shadow hover:shadow-lg"
      style={{ borderColor: selected ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--card))', boxShadow: selected ? '0 0 0 2px hsl(var(--primary))' : undefined }}>
      {box}
      {corner && <div className="absolute right-2 top-2 z-10 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">{corner}</div>}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <GoodIcon good={good} className="h-12 w-12 rounded-lg text-2xl" style={{ background: 'hsl(var(--muted))' }} />
          <div>
            <h3 className="font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>{good.name}</h3>
            {good.subcategory && (
              <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{good.subcategory}</p>
            )}
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          {resourceIsIngredient(good) && (
            <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: 'rgba(74,222,128,0.15)', color: '#4ade80' }}>Ingredient</span>
          )}
          {resourceIsMaterial(good) && (
            <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}>Material</span>
          )}
        </div>
      </div>

      {good.description && (
        <p className="mt-2 line-clamp-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{good.description}</p>
      )}
      {tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {tags.map((t) => (
            <span key={t} className="rounded-full px-2 py-0.5 text-[10px]" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>{t}</span>
          ))}
        </div>
      )}

      {settlement && (
        <div className="mt-2 flex items-center gap-1 text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
          <MapPin className="h-2.5 w-2.5" /> {settlement.title}
          {settlement.custom_category && <span className="opacity-60"> · {settlement.custom_category}</span>}
        </div>
      )}
      {places}

      <div className="mt-3 flex items-center justify-between border-t pt-3" style={{ borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-baseline gap-1">
          <span className="text-lg font-bold tabular-nums" style={{ color: 'hsl(var(--foreground))' }}>{good.base_value}</span>
          <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>per {good.unit || 'unit'}</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: rarity.bg, color: rarity.text }}>
            {rarity.label}
          </span>
          {actions}
        </div>
      </div>
    </Link>
  );
}
