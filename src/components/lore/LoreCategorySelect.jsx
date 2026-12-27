import React, { useState } from 'react';
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select';
import NameDialog from '@/components/NameDialog';
import useLoreCategories, { customKey, isCustomKey, customName } from '@/hooks/useLoreCategories';

// Category picker: built-in categories, the user's own categories, and "+ New Category…".
export default function LoreCategorySelect({ builtIns, category, customCategory, onChange, disabled }) {
  const cats = useLoreCategories();
  const [adding, setAdding] = useState(false);
  const names = customCategory && !cats.names.includes(customCategory) ? [...cats.names, customCategory] : cats.names;
  const value = category === 'custom' ? (customCategory ? customKey(customCategory) : '') : category;

  const pick = (v) => {
    if (v === '__new__') return setAdding(true);
    if (isCustomKey(v)) onChange('custom', customName(v));
    else onChange(v, '');
  };

  return (
    <>
      <Select value={value} onValueChange={pick} disabled={disabled}>
        <SelectTrigger className="mt-1"><SelectValue placeholder="Choose a category" /></SelectTrigger>
        <SelectContent>
          {builtIns.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
          {names.length > 0 && <SelectSeparator />}
          {names.map(n => <SelectItem key={n} value={customKey(n)}>✨ {n}</SelectItem>)}
          <SelectSeparator />
          <SelectItem value="__new__">+ New Category…</SelectItem>
        </SelectContent>
      </Select>
      {adding && (
        <NameDialog label="New Lore Category" onCancel={() => setAdding(false)}
          onSubmit={async (n) => { setAdding(false); onChange('custom', await cats.add(n)); }} />
      )}
    </>
  );
}