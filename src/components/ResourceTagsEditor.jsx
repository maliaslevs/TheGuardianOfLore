import React, { useState } from 'react';
import { X, Leaf, Hammer } from 'lucide-react';
import { RARITIES } from '@/lib/resourceCategories';

const pill = (on, color) => on
  ? { background: `${color}26`, color, borderColor: color }
  : { background: 'transparent', color: 'hsl(var(--muted-foreground))', borderColor: 'hsl(var(--border))' };

// Per-resource classification: ingredient / material tags, rarity and free-form tags.
export default function ResourceTagsEditor({ isIngredient, isMaterial, rarity, tags, onChange }) {
  const [draft, setDraft] = useState('');
  const addTag = () => {
    const t = draft.trim();
    if (t && !tags.includes(t)) onChange({ tags: [...tags, t] });
    setDraft('');
  };
  return (
    <div className="space-y-3 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
      <div>
        <p className="mb-1.5 text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Type</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => onChange({ isIngredient: !isIngredient })}
            className="flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium" style={pill(isIngredient, '#4ade80')}>
            <Leaf className="h-3 w-3" /> Ingredient
          </button>
          <button type="button" onClick={() => onChange({ isMaterial: !isMaterial })}
            className="flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium" style={pill(isMaterial, '#f59e0b')}>
            <Hammer className="h-3 w-3" /> Material
          </button>
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Rarity</p>
        <div className="flex flex-wrap gap-2">
          {RARITIES.map((r) => (
            <button key={r.key} type="button" onClick={() => onChange({ rarity: r.key })}
              className="rounded-full border px-3 py-1 text-xs font-medium" style={pill(rarity === r.key, r.color)}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Tags</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {tags.map((t) => (
            <span key={t} className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
              {t}
              <button type="button" onClick={() => onChange({ tags: tags.filter((x) => x !== t) })}><X className="h-3 w-3" /></button>
            </span>
          ))}
          <input value={draft} onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } }}
            onBlur={addTag} placeholder="Add tag + Enter"
            className="min-w-[120px] flex-1 rounded-md border px-2 py-1 text-xs"
            style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} />
        </div>
      </div>
    </div>
  );
}