import React, { useState } from 'react';
import { INGREDIENT_CATEGORY_LIST, OTHER_CATEGORY_LIST, userCategoryKey } from '@/lib/resourceCategories';
import useResourceCategories from '@/hooks/useResourceCategories';
import NameDialog from '@/components/NameDialog';

const fieldStyle = { borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' };
const NEW = '__new__';

// Category select: built-in categories plus the user's own, with "New Category…" to add one.
export default function ResourceCategoryPicker({ category, customCategory, onCategory, onCustomCategory }) {
  const { names, add } = useResourceCategories();
  const [naming, setNaming] = useState(false);
  const isUser = (category === 'custom' || category === 'custom_ingredient') && customCategory;
  const value = isUser ? userCategoryKey(customCategory) : category;
  const own = isUser && !names.includes(customCategory) ? [...names, customCategory] : names;

  const pickUser = (name) => { onCategory('custom'); onCustomCategory(name); };
  const change = (v) => {
    if (v === NEW) return setNaming(true);
    if (v.startsWith('custom:')) return pickUser(v.slice(7));
    onCategory(v);
    onCustomCategory('');
  };

  return (
    <div>
      <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Category</label>
      <select value={value} onChange={e => change(e.target.value)}
        className="w-full rounded-lg border px-3 py-2 text-sm" style={fieldStyle}>
        {!isUser && (category === 'custom' || category === 'custom_ingredient') && <option value={category}>— Uncategorized —</option>}
        <optgroup label="Ingredients">
          {INGREDIENT_CATEGORY_LIST.map(c => <option key={c.key} value={c.key}>{c.icon} {c.label}</option>)}
        </optgroup>
        <optgroup label="Materials & Other">
          {OTHER_CATEGORY_LIST.map(c => <option key={c.key} value={c.key}>{c.icon} {c.label}</option>)}
        </optgroup>
        <optgroup label="Your Categories">
          {own.map(n => <option key={n} value={userCategoryKey(n)}>✨ {n}</option>)}
          <option value={NEW}>+ New Category…</option>
        </optgroup>
      </select>
      {naming && (
        <NameDialog label="New Category" onCancel={() => setNaming(false)}
          onSubmit={async (n) => { pickUser(await add(n)); setNaming(false); }} />
      )}
    </div>
  );
}