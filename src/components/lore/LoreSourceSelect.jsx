import React, { useState } from 'react';
import NameDialog from '@/components/NameDialog';
import useLoreCategories from '@/hooks/useLoreCategories';
import { LORE_CARD_CATEGORIES, PLANET_SOURCE, LANGUAGE_SOURCE, TRADE_SOURCE, CURRENCY_SOURCE, CAREER_SOURCE } from '@/lib/loreCategoryList';

// Pick a kind of lore card to draw a field's dropdown from: one of the usual
// categories or one of your own ('custom:<name>'), the universe's planets
// ('planet'), or make a new category.
// `entries`: cards whose own categories should be offered too.
export default function LoreSourceSelect({ value, onChange, entries = [], extraNames = [], className = '', style }) {
  const cats = useLoreCategories(entries);
  const [adding, setAdding] = useState(false);
  const own = [...new Set([...cats.names, ...extraNames, ...(value?.startsWith('custom:') ? [value.slice(7)] : [])])].sort((a, b) => a.localeCompare(b));
  return (
    <>
      <select value={value || ''} onChange={(e) => (e.target.value === '__new__' ? setAdding(true) : onChange(e.target.value))}
        className={`h-8 rounded-md border bg-transparent px-2 text-sm ${className}`}
        style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))', ...style }}>
        <option value="" disabled>Choose a category…</option>
        {LORE_CARD_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        <option value={PLANET_SOURCE.value}>🪐 {PLANET_SOURCE.label}</option>
        <option value={LANGUAGE_SOURCE.value}>🗣️ {LANGUAGE_SOURCE.label}</option>
        <option value={TRADE_SOURCE.value}>📦 {TRADE_SOURCE.label}</option>
        <option value={CURRENCY_SOURCE.value}>🪙 {CURRENCY_SOURCE.label}</option>
        <option value={CAREER_SOURCE.value}>💼 {CAREER_SOURCE.label}</option>
        {own.length > 0 && <option disabled>──────────</option>}
        {own.map((n) => <option key={n} value={`custom:${n}`}>✨ {n}</option>)}
        <option value="__new__">+ New category…</option>
      </select>
      {adding && (
        <NameDialog label="New Lore Category" onCancel={() => setAdding(false)}
          onSubmit={async (n) => { setAdding(false); onChange(`custom:${await cats.add(n)}`); }} />
      )}
    </>
  );
}
