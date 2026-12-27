import React, { useState, useEffect } from 'react';
import { X, Loader2, MapPin } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import ResourceCategoryPicker from '@/components/ResourceCategoryPicker';
import { resourceIsIngredient, resourceIsMaterial, isIngredientCategory, isMaterialCategory, parseTags } from '@/lib/resourceCategories';
import ResourceTagsEditor from '@/components/ResourceTagsEditor';
import GoodImageField from '@/components/GoodImageField';

export default function TradeGoodEditor({ good, universeId, worldId, onClose, onSaved }) {
  const [name, setName] = useState(good?.name || '');
  const [category, setCategory] = useState(good?.category || 'custom');
  const [subcategory, setSubcategory] = useState(good?.subcategory || '');
  const [customCategory, setCustomCategory] = useState(good?.custom_category || '');
  const [description, setDescription] = useState(good?.description || '');
  const [baseValue, setBaseValue] = useState(good?.base_value ?? 1);
  const [unit, setUnit] = useState(good?.unit || 'unit');
  const [rarity, setRarity] = useState(good?.rarity || 'common');
  const [icon, setIcon] = useState(good?.icon || '📦');
  const [imageUrl, setImageUrl] = useState(good?.image_url || '');
  const [settlementId, setSettlementId] = useState(good?.settlement_id || '');
  const [classes, setClasses] = useState({
    isIngredient: resourceIsIngredient(good || { category: 'custom' }),
    isMaterial: resourceIsMaterial(good || { category: 'custom' }),
    tags: parseTags(good?.tags),
  });
  const changeCategory = (c) => {
    setCategory(c);
    // New resources start with the category's usual tags; they stay editable.
    if (!good?.id) setClasses((p) => ({ ...p, isIngredient: isIngredientCategory(c), isMaterial: isMaterialCategory(c) }));
  };
  const [settlements, setSettlements] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!worldId) return;
    base44.entities.LoreEntry.filter({ world_id: worldId, category: 'location' })
      .then(locs => setSettlements(locs))
      .catch(() => {});
  }, [worldId]);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    const data = {
      universe_id: universeId,
      world_id: worldId,
      name: name.trim(),
      category,
      custom_category: category === 'custom' || category === 'custom_ingredient' ? customCategory.trim() : '',
      subcategory: subcategory.trim(),
      description: description.trim(),
      base_value: baseValue,
      unit: unit.trim() || 'unit',
      rarity,
      icon: icon || '📦',
      image_url: imageUrl || '',
      is_custom: true,
      isIngredient: classes.isIngredient,
      isMaterial: classes.isMaterial,
      tags: JSON.stringify(classes.tags),
      settlement_id: settlementId || '',
    };
    try {
      if (good?.id) {
        await base44.entities.TradeGood.update(good.id, data);
      } else {
        await base44.entities.TradeGood.create(data);
      }
      onSaved?.(data);
      onClose();
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border p-6 shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
            {good?.id ? 'Edit' : 'Add'} Resource
          </h2>
          <button onClick={onClose} className="rounded-md p-1 hover:bg-[hsl(var(--muted))]">
            <X className="h-5 w-5" style={{ color: 'hsl(var(--muted-foreground))' }} />
          </button>
        </div>

        <div className="space-y-4">
          <div className="flex gap-3">
            <div className="w-16">
              <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Icon</label>
              <input value={icon} onChange={e => setIcon(e.target.value)}
                className="w-full rounded-lg border px-2 py-2 text-center text-xl"
                style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))' }} maxLength={4} />
            </div>
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Name</label>
              <input value={name} onChange={e => setName(e.target.value)}
                placeholder="e.g. Star-Spice Saffron"
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}
                autoFocus />
            </div>
          </div>

          <GoodImageField url={imageUrl} onChange={setImageUrl} icon={icon}
            meta={{ universe_id: universeId || '', world_id: worldId || '' }} />

          <div className="grid grid-cols-2 gap-3">
            <ResourceCategoryPicker worldId={worldId} category={category} customCategory={customCategory}
              onCategory={changeCategory} onCustomCategory={setCustomCategory} />
            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Subtype / Variety</label>
              <input value={subcategory} onChange={e => setSubcategory(e.target.value)}
                placeholder="e.g. Winter Wheat, Fire Opal"
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Base Value</label>
              <input type="number" min="0" step="0.5" value={baseValue} onChange={e => setBaseValue(Number(e.target.value))}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Unit</label>
              <input value={unit} onChange={e => setUnit(e.target.value)}
                placeholder="bushel, carat..."
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} />
            </div>
          </div>

          <ResourceTagsEditor {...classes} rarity={rarity}
            onChange={({ rarity: r, ...rest }) => { if (r) setRarity(r); setClasses((p) => ({ ...p, ...rest })); }} />

          <div>
            <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Assign to Settlement</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-40" style={{ color: 'hsl(var(--foreground))' }} />
              <select value={settlementId} onChange={e => setSettlementId(e.target.value)}
                className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm"
                style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>
                <option value="">— World-level (no settlement) —</option>
                {settlements.map(s => (
                  <option key={s.id} value={s.id}>{s.custom_category ? `[${s.custom_category}] ` : ''}{s.title}</option>
                ))}
              </select>
            </div>
            {settlements.length === 0 && (
              <p className="mt-1 text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
                No location lore entries found. Create locations in the Lore Library first.
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Description</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)}
              rows={3} placeholder="Trade notes, origin, typical markets..."
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Cancel
            </button>
            <button onClick={handleSave} disabled={!name.trim() || saving}
              className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-50"
              style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {good?.id ? 'Update' : 'Create'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}