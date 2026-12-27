import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, X, Search, ChevronDown } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { INGREDIENT_CATEGORY_LIST, OTHER_CATEGORY_LIST, RESOURCE_CATEGORIES, isUserCategory, resourceIsIngredient } from '@/lib/resourceCategories';

// A recipe card's ingredients: each a quantity and an ingredient picked from
// the planet's resources (Resource Bank), grouped by type — or typed in, with
// a type chosen for it. Stored on the card as JSON:
// [{ quantity, name, type, good_id, note }].
//
// kind 'food': food ingredients only (no magical reagents).
// kind 'spell': components for a spell or ritual — magical reagents first,
// then herbs, spices, jewels, metals and every other resource.

const muted = { color: 'hsl(var(--muted-foreground))' };
const border = { borderColor: 'hsl(var(--border))' };
const fg = { color: 'hsl(var(--foreground))' };

export const parseIngredients = (raw) => {
  try { const v = typeof raw === 'string' ? JSON.parse(raw || '[]') : raw; return Array.isArray(v) ? v : []; } catch { return []; }
};

// An ingredient type's label and icon ('custom:Name' for the planet's own types).
export function typeInfo(type) {
  if (type?.startsWith?.('custom:')) return { label: type.slice(7), icon: '🧺' };
  const t = RESOURCE_CATEGORIES.find((c) => c.key === type);
  return t ? { label: t.label, icon: t.icon } : { label: 'Other', icon: '🧺' };
}
const typeOf = (g) => (isUserCategory(g) ? `custom:${g.custom_category}` : g.category);

// The planet's ingredient resources, grouped by type in the usual order.
const FOOD_TYPES = INGREDIENT_CATEGORY_LIST.filter((c) => c.key !== 'reagent');
const SPELL_FIRST = ['reagent', 'herb', 'fungus', 'spice', 'jewel', 'metal'];
const SPELL_TYPES = [
  ...SPELL_FIRST.map((k) => RESOURCE_CATEGORIES.find((c) => c.key === k)).filter(Boolean),
  ...INGREDIENT_CATEGORY_LIST.filter((c) => !SPELL_FIRST.includes(c.key)),
  ...OTHER_CATEGORY_LIST.filter((c) => !SPELL_FIRST.includes(c.key)),
];
export const typesFor = (kind) => (kind === 'spell' ? SPELL_TYPES : FOOD_TYPES);
const fits = (kind, g) => (kind === 'spell' ? true : resourceIsIngredient(g) && g.category !== 'reagent');

function useIngredientGoods(worldId, kind) {
  const [goods, setGoods] = useState([]);
  useEffect(() => {
    if (!worldId) return;
    base44.entities.TradeGood.filter({ world_id: worldId }, 'name')
      .then((list) => setGoods(list.filter((g) => fits(kind, g))))
      .catch(() => setGoods([]));
  }, [worldId, kind]);
  return goods;
}

function IngredientPicker({ value, goods, onPick, kind = 'food' }) {
  const TYPES = typesFor(kind);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [newType, setNewType] = useState(TYPES[0].key);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    window.addEventListener('pointerdown', away);
    return () => window.removeEventListener('pointerdown', away);
  }, [open]);

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const order = TYPES.map((c) => c.key);
    const by = new Map();
    for (const g of goods) {
      if (term && !g.name.toLowerCase().includes(term)) continue;
      const t = typeOf(g);
      if (!by.has(t)) by.set(t, []);
      by.get(t).push(g);
    }
    return [...by.entries()].sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  }, [goods, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (v) => { onPick(v); setOpen(false); setQ(''); };
  const typed = q.trim();
  const exact = typed && goods.some((g) => g.name.toLowerCase() === typed.toLowerCase());

  return (
    <div className="relative min-w-0 flex-1" ref={box}>
      <button type="button" onClick={() => setOpen((o) => !o)}
        className="flex h-8 w-full items-center gap-1.5 rounded-md border px-2 text-left text-sm" style={{ ...border, ...fg, background: 'hsl(var(--background))' }}>
        {value.name ? <><span>{typeInfo(value.type).icon}</span><span className="min-w-0 flex-1 truncate">{value.name}</span></> : <span className="flex-1" style={muted}>{kind === 'spell' ? 'Choose a component…' : 'Choose an ingredient…'}</span>}
        <ChevronDown className="h-3.5 w-3.5 shrink-0" style={muted} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 w-72 overflow-hidden rounded-lg border shadow-xl" style={{ ...border, background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))' }}>
          <div className="flex items-center gap-2 border-b px-2" style={border}>
            <Search className="h-3.5 w-3.5 shrink-0" style={muted} />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={kind === 'spell' ? 'Search components…' : 'Search ingredients…'}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setOpen(false);
                if (e.key === 'Enter') {
                  const first = groups[0]?.[1]?.[0];
                  if (first) pick({ name: first.name, type: typeOf(first), good_id: first.id });
                  else if (typed) pick({ name: typed, type: newType, good_id: '' });
                }
              }}
              className="h-9 w-full bg-transparent text-sm outline-none" />
          </div>
          <div className="max-h-64 overflow-y-auto p-1">
            {groups.map(([t, list]) => (
              <div key={t}>
                <p className="px-2 pb-0.5 pt-2 text-[10px] font-semibold uppercase tracking-wider" style={muted}>{typeInfo(t).icon} {typeInfo(t).label}</p>
                {list.map((g) => (
                  <button key={g.id} type="button" onClick={() => pick({ name: g.name, type: t, good_id: g.id })}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm hover:bg-[hsl(var(--muted))]">
                    <span>{g.icon || typeInfo(t).icon}</span><span className="min-w-0 flex-1 truncate">{g.name}</span>
                  </button>
                ))}
              </div>
            ))}
            {!groups.length && !typed && (
              <p className="px-2 py-3 text-xs" style={muted}>{kind === 'spell' ? 'This planet has no resources yet. Add reagents and other materials in the Resource Bank, or type one here.' : 'This planet has no ingredients yet. Add them in the Resource Bank, or type one here.'}</p>
            )}
            {typed && !exact && (
              <div className="mt-1 space-y-1.5 border-t px-2 pb-1 pt-2" style={border}>
                <p className="text-xs" style={muted}>Not in the Resource Bank. Add “{typed}” as</p>
                <div className="flex gap-1">
                  <select value={newType} onChange={(e) => setNewType(e.target.value)} className="h-7 min-w-0 flex-1 rounded border bg-transparent px-1 text-xs" style={{ ...border, ...fg }}>
                    {TYPES.map((c) => <option key={c.key} value={c.key}>{c.icon} {c.label}</option>)}
                  </select>
                  <button type="button" onClick={() => pick({ name: typed, type: newType, good_id: '' })}
                    className="rounded-md px-2 text-xs font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>Add</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// The editor on a recipe card.
export function IngredientEditor({ worldId, rows, onChange, kind = 'food' }) {
  const goods = useIngredientGoods(worldId, kind);
  const set = (i, patch) => onChange(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  return (
    <div className="space-y-1.5">
      {rows.map((r, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <input value={r.quantity || ''} onChange={(e) => set(i, { quantity: e.target.value })} placeholder={kind === 'spell' ? '3 drops' : '2 cups'}
            className="h-8 w-20 shrink-0 rounded-md border bg-transparent px-2 text-sm" style={{ ...border, ...fg }} />
          <IngredientPicker value={r} goods={goods} kind={kind} onPick={(v) => set(i, v)} />
          <input value={r.note || ''} onChange={(e) => set(i, { note: e.target.value })} placeholder={kind === 'spell' ? 'ground' : 'chopped'}
            className="h-8 w-24 shrink-0 rounded-md border bg-transparent px-2 text-sm" style={{ ...border, ...fg }} title="How it's prepared (optional)" />
          <button type="button" onClick={() => onChange(rows.filter((_, k) => k !== i))} className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="Remove">
            <X className="h-3.5 w-3.5" style={muted} />
          </button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...rows, { quantity: '', name: '', type: '', good_id: '', note: '' }])}
        className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium hover:bg-[hsl(var(--muted))]" style={fg}>
        <Plus className="h-3.5 w-3.5" /> {kind === 'spell' ? 'Add component' : 'Add ingredient'}
      </button>
    </div>
  );
}

// Add an ingredient straight from the card's page: a quantity and the
// ingredient dropdown; picking one adds it.
function QuickAdd({ worldId, kind, onAdd }) {
  const goods = useIngredientGoods(worldId, kind);
  const [quantity, setQuantity] = useState('');
  return (
    <div className="mt-3 flex items-center gap-1.5 border-t pt-3" style={border}>
      <input value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder={kind === 'spell' ? '3 drops' : '2 cups'} aria-label="Quantity"
        className="h-8 w-20 shrink-0 rounded-md border bg-transparent px-2 text-sm" style={{ ...border, ...fg }} />
      <IngredientPicker value={{}} goods={goods} kind={kind} onPick={(v) => { onAdd({ quantity: quantity.trim(), note: '', ...v }); setQuantity(''); }} />
    </div>
  );
}

// The ingredients shown on a recipe card's page, grouped by type. With
// `onAdd`, the box always shows, with a dropdown to add more.
export function IngredientList({ rows, worldId, kind = 'food', onAdd = null }) {
  const list = rows.filter((r) => r.name);
  if (!list.length && !onAdd) return null;
  const order = typesFor(kind).map((c) => c.key);
  const groups = new Map();
  for (const r of list) { const t = r.type || 'other'; if (!groups.has(t)) groups.set(t, []); groups.get(t).push(r); }
  const sorted = [...groups.entries()].sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  return (
    <div className="rounded-xl border p-4" style={{ ...border, background: 'hsl(var(--card))' }}>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider" style={muted}>{kind === 'spell' ? 'Components' : 'Ingredients'}</h3>
      <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {sorted.map(([t, items]) => (
          <div key={t}>
            <p className="mb-1 text-[11px] font-medium" style={muted}>{typeInfo(t).icon} {typeInfo(t).label}</p>
            <ul className="space-y-0.5 text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>
              {items.map((r, i) => (
                <li key={i}>
                  {r.quantity && <span className="font-medium">{r.quantity} </span>}
                  {r.good_id && worldId
                    ? <Link to={`/world/${worldId}/resource/${r.good_id}`} className="underline decoration-dotted underline-offset-2 hover:opacity-80">{r.name}</Link>
                    : r.name}
                  {r.note && <span style={muted}>, {r.note}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {!list.length && <p className="text-sm" style={muted}>{kind === 'spell' ? 'No components yet.' : 'No ingredients yet.'}</p>}
      {onAdd && <QuickAdd worldId={worldId} kind={kind} onAdd={onAdd} />}
    </div>
  );
}
