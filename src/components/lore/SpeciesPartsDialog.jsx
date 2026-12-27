import React, { useEffect, useState } from 'react';
import { Loader2, Plus, X, Check } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { RESOURCE_CATEGORIES, isIngredientCategory, isMaterialCategory } from '@/lib/resourceCategories';
import { partsFor } from '@/lib/speciesParts';

const field = 'w-full rounded-md border px-2 py-1 text-xs';
const fieldStyle = { borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' };
const COLS = 'grid-cols-[1.5rem_2.25rem_6.5rem_1fr_8rem_4.5rem_6rem_1fr]';
// Units offered when changing one (any other can be typed).
const UNITS = ['unit', 'piece', 'lb', 'oz', 'kg', 'g', 'ton', 'pint', 'quart', 'gallon', 'liter', 'vial', 'flask', 'barrel', 'dozen',
  'bundle', 'bunch', 'sack', 'crate', 'bushel', 'basket', 'hide', 'pelt', 'skin', 'fleece', 'bolt', 'yard', 'coil', 'board foot', 'log', 'cord', 'carcass', 'head', 'pair', 'set'];
const usesOf = (g) => (g.description || '').replace(/^Uses:\s*/i, '');

// Makes resources from a plant or animal's parts, and edits the ones already
// made: tick the parts it gives (meat, hide, bone… or fruit, bark, wood…),
// and set or change each one's part, name, category, price, unit and uses.
// Each is its own resource linked back to the species card.
export default function SpeciesPartsDialog({ open, entry, existing = [], onClose, onMade }) {
  const plant = entry?.species_subtype === 'plant';
  const initial = () => {
    const made = existing.map((g) => ({
      key: g.id, goodId: g.id, made: true, on: true, changed: false,
      part: g.subcategory || '', name: g.name || '', category: g.category || 'material', value: g.base_value ?? 1,
      unit: g.unit || 'unit', icon: g.icon || '📦', uses: usesOf(g),
    }));
    const have = new Set(existing.map((g) => (g.subcategory || '').trim().toLowerCase()));
    const presets = partsFor(entry).filter((p) => !have.has(p.part.toLowerCase())).map((p) => ({
      ...p, key: p.part, on: false, name: `${entry?.title || ''} ${p.part}`.trim(),
    }));
    return [...made, ...presets];
  };
  const [rows, setRows] = useState(initial);
  const [saving, setSaving] = useState(false);
  // Start fresh each time it opens, with the parts already made first.
  useEffect(() => { if (open) setRows(initial()); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Editing a new part ticks it; editing a made one marks it to be saved.
  const set = (key, patch, edit = true) => setRows((rs) => rs.map((r) => (r.key !== key ? r
    : { ...r, ...patch, ...(edit ? (r.made ? { changed: true } : { on: true }) : {}) })));
  const addCustom = () => {
    const key = `custom-${Date.now()}`;
    setRows((rs) => [...rs, { key, part: '', category: 'material', unit: 'unit', icon: '📦', value: 1, uses: '', on: true, name: entry?.title ? `${entry.title} ` : '', custom: true }]);
  };
  const toMake = rows.filter((r) => !r.made && r.on && r.name.trim());
  const toUpdate = rows.filter((r) => r.made && r.changed && r.name.trim());
  const fieldsOf = (r) => ({
    name: r.name.trim(), subcategory: (r.part || r.name).trim(), category: r.category,
    description: r.uses.trim() ? `Uses: ${r.uses.trim()}` : '', base_value: Number(r.value) || 0,
    unit: r.unit.trim() || 'unit', icon: r.icon || '📦',
    isIngredient: isIngredientCategory(r.category), isMaterial: isMaterialCategory(r.category),
  });

  const save = async () => {
    if (!toMake.length && !toUpdate.length) return;
    setSaving(true);
    try {
      await Promise.all(toUpdate.map((r) => {
        const before = existing.find((g) => g.id === r.goodId) || {};
        const next = fieldsOf(r);
        // keep a description that wasn't a uses list unless the uses were changed
        if (r.uses === usesOf(before)) delete next.description;
        // ingredient/material tags set by hand stay unless the category changed
        if (r.category === before.category) { delete next.isIngredient; delete next.isMaterial; }
        return base44.entities.TradeGood.update(r.goodId, next);
      }));
      if (toMake.length) {
        await base44.entities.TradeGood.bulkCreate(toMake.map((r) => ({
          universe_id: entry.universe_id, world_id: entry.world_id, source_species_id: entry.id,
          ...fieldsOf(r), rarity: 'common', is_custom: true,
          tags: JSON.stringify([plant ? 'Plant part' : 'Animal part']),
        })));
      }
      onMade?.();
      onClose();
    } catch (err) { console.error(err); }
    setSaving(false);
  };
  const label = [toMake.length && `Make ${toMake.length}`, toUpdate.length && `Save ${toUpdate.length} change${toUpdate.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ') || 'Save';

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Products from {entry?.title || 'this species'}’s parts</DialogTitle>
          <DialogDescription>
            Tick the parts of this {plant ? 'plant' : 'animal'} that are traded, and rename or re-unit any of them, including ones already made. Each is its own resource with its own price, unit and uses, linked back to this card.
          </DialogDescription>
        </DialogHeader>

        <datalist id="species-part-units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
        <div className="space-y-1.5">
          <div className={`grid ${COLS} gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider`} style={{ color: 'hsl(var(--muted-foreground))' }}>
            <span /><span>Icon</span><span>Part</span><span>Product name</span><span>Category</span><span>Value</span><span>Unit</span><span>Uses</span>
          </div>
          {rows.map((r, i) => (
            <React.Fragment key={r.key}>
              {i > 0 && rows[i - 1].made && !r.made && <div className="border-t pt-1" style={{ borderColor: 'hsl(var(--border))' }} />}
              <div className={`grid ${COLS} items-center gap-1.5 rounded-lg px-1 py-1`}
                style={{ background: (r.made ? r.changed : r.on) ? 'hsl(var(--muted))' : 'transparent' }}>
                {r.made ? <Check className="h-4 w-4" style={{ color: '#4ade80' }} title="Already made: edit it here" />
                  : <input type="checkbox" checked={r.on} onChange={(e) => set(r.key, { on: e.target.checked }, false)} className="h-4 w-4" />}
                <input value={r.icon} onChange={(e) => set(r.key, { icon: e.target.value })} maxLength={4}
                  className={`${field} text-center text-base`} style={fieldStyle} />
                <input value={r.part} onChange={(e) => set(r.key, { part: e.target.value })} placeholder="e.g. Pelt"
                  className={field} style={fieldStyle} title="The part of the plant or animal it is" />
                <div className="flex min-w-0 items-center gap-1">
                  <input value={r.name} onChange={(e) => set(r.key, { name: e.target.value })}
                    className={field} style={fieldStyle} placeholder={r.custom ? 'e.g. Glowcap Spores' : ''} />
                  {r.made && <span className="shrink-0 text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>{r.changed ? 'edited' : 'made'}</span>}
                  {r.custom && (
                    <button type="button" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} className="shrink-0 rounded p-0.5 hover:bg-[hsl(var(--background))]">
                      <X className="h-3.5 w-3.5" style={{ color: 'hsl(var(--muted-foreground))' }} />
                    </button>
                  )}
                </div>
                <select value={r.category} onChange={(e) => set(r.key, { category: e.target.value })} className={field} style={fieldStyle}>
                  {RESOURCE_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.icon} {c.label}</option>)}
                  {!RESOURCE_CATEGORIES.some((c) => c.key === r.category) && <option value={r.category}>{r.category}</option>}
                </select>
                <input type="number" min="0" step="0.5" value={r.value} onChange={(e) => set(r.key, { value: e.target.value })}
                  className={field} style={fieldStyle} />
                <input value={r.unit} onChange={(e) => set(r.key, { unit: e.target.value })} list="species-part-units"
                  className={field} style={fieldStyle} title="Pick a unit or type your own" />
                <input value={r.uses} onChange={(e) => set(r.key, { uses: e.target.value })} className={field} style={fieldStyle} />
              </div>
            </React.Fragment>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={addCustom} className="gap-1">
            <Plus className="h-3.5 w-3.5" /> Another part
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
            <Button type="button" size="sm" onClick={save} disabled={(!toMake.length && !toUpdate.length) || saving} className="gap-1">
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {label}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
