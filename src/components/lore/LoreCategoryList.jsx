import React, { useMemo } from 'react';
import { BookOpen, ScrollText, Church, Leaf, Wand2, Sun, UtensilsCrossed, Sparkles, Thermometer, Skull } from 'lucide-react';
import { RailHeading, RailChoice } from '@/components/AppRail';
import CustomCategoryChips from '@/components/lore/CustomCategoryChips';
import { matchesCategory } from '@/hooks/useLoreCategories';
import { LORE_FILTERS } from '@/lib/loreCategoryList';

const ICONS = { event: ScrollText, religion: Church, deity: Sun, species: Leaf, magic_system: Wand2, recipe: UtensilsCrossed, spell: Sparkles, illness: Thermometer, curse: Skull };

// What a category (built in, or one of your own) is called; null if unknown.
export const loreCategoryLabel = (id) => LORE_FILTERS.find((c) => c.value === id)?.label || (id.startsWith('custom:') ? id.slice(7) : null);

// The Lore Library's left column list: every category with its number of cards,
// then your own categories. `cats` is what useLoreCategories gives.
export default function LoreCategoryList({ entries, cats, active, onSelect }) {
  const counts = useMemo(() => Object.fromEntries(LORE_FILTERS.map((c) => [c.value, entries.filter((e) => matchesCategory(e, c.value)).length])), [entries]);
  return (
    <>
      <RailHeading>Categories</RailHeading>
      <div className="space-y-1">
        {LORE_FILTERS.map((c) => (
          <RailChoice key={c.value} icon={ICONS[c.value] || BookOpen} label={c.label} count={counts[c.value]} active={active === c.value} onClick={() => onSelect(c.value)} />
        ))}
        <CustomCategoryChips variant="list" cats={cats} active={active} onSelect={onSelect} />
      </div>
    </>
  );
}
