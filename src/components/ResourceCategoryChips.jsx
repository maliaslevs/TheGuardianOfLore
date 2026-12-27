import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { FILTER_CATEGORIES, categoryOf, INGREDIENT_CATEGORIES, MATERIAL_CATEGORIES, resourceIsIngredient, resourceIsMaterial, userCategoryKey } from '@/lib/resourceCategories';
import useResourceCategories from '@/hooks/useResourceCategories';
import NameDialog from '@/components/NameDialog';

const chipStyle = (on) => on
  ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
  : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' };

// Category filter chips for resources, including the user's own categories
// (keyed "custom:<name>"). Unused own categories can be removed. `pickOnly`:
// just the categories these resources have, with no adding or removing.
export default function ResourceCategoryChips({ goods, activeTab = 'all', active, onChange, pickOnly = false }) {
  const { names, add, remove, countFor } = useResourceCategories(goods);
  const [naming, setNaming] = useState(false);
  const inTab = activeTab === 'ingredients' ? resourceIsIngredient : activeTab === 'materials' ? resourceIsMaterial : () => true;
  const base = activeTab === 'ingredients' ? INGREDIENT_CATEGORIES : activeTab === 'materials' ? MATERIAL_CATEGORIES : null;

  const chips = FILTER_CATEGORIES.filter(c =>
    pickOnly ? c.key === 'all' || goods.some(g => categoryOf(g) === c.key) : c.key === 'all' || !base || base.includes(c.key) || goods.some(g => categoryOf(g) === c.key && inTab(g)));

  const removeCat = async (name) => {
    await remove(name);
    if (active === userCategoryKey(name)) onChange('all');
  };

  return (
    <div className="flex flex-wrap gap-1">
      {chips.map(c => (
        <button key={c.key} onClick={() => onChange(c.key)} className="rounded-lg px-3 py-1.5 text-xs font-medium transition-colors" style={chipStyle(active === c.key)}>
          {c.icon} {c.label}
        </button>
      ))}
      {names.filter(n => !pickOnly || countFor(n) > 0).map(n => {
        const key = userCategoryKey(n);
        return (
          <span key={key} className="flex items-center rounded-lg text-xs font-medium" style={chipStyle(active === key)}>
            <button onClick={() => onChange(key)} className="py-1.5 pl-3 pr-2">✨ {n}</button>
            {!pickOnly && countFor(n) === 0 && (
              <button onClick={() => removeCat(n)} title="Remove category" className="-ml-1 pr-2 opacity-60 hover:opacity-100"><X className="h-3 w-3" /></button>
            )}
          </span>
        );
      })}
      {!pickOnly && <button onClick={() => setNaming(true)} className="flex items-center gap-1 rounded-lg border border-dashed px-3 py-1.5 text-xs font-medium"
        style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
        <Plus className="h-3 w-3" /> New Category
      </button>}
      {naming && (
        <NameDialog label="New Category" onCancel={() => setNaming(false)}
          onSubmit={async (n) => { const name = await add(n); setNaming(false); onChange(userCategoryKey(name)); }} />
      )}
    </div>
  );
}