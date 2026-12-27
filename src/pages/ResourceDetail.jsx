import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import { Globe2, BookOpen, Clock, Map as MapIcon, Network, Settings as SettingsIcon, Coins, Loader2, MapPin, Trash2, Check, Leaf, UtensilsCrossed, Sparkles, PawPrint, Plus } from 'lucide-react';
import { useTheme } from '@/lib/ThemeContext';
import { applyWorldTheme } from '@/lib/applyWorldTheme';
import ResourceCategoryPicker from '@/components/ResourceCategoryPicker';
import { categoryLabel, RARITY_STYLES, resourceIsIngredient, resourceIsMaterial, parseTags, isSpeciesProduct, isUserCategory } from '@/lib/resourceCategories';
import { parseIngredients } from '@/components/lore/RecipeIngredients';
import ResourceTagsEditor from '@/components/ResourceTagsEditor';
import GoodImageField from '@/components/GoodImageField';
import GoodIcon from '@/components/GoodIcon';
import SpeciesProducts from '@/components/lore/SpeciesProducts';
import { Button } from '@/components/ui/button';
import RemoveResourceDialog from '@/components/RemoveResourceDialog';
import BackLink from '@/components/BackLink';
import PriceTable from '@/components/economy/PriceTable';
import { primaryCurrencyOf } from '@/lib/tradePrices';
import { usePageLabel } from '@/lib/navHistory';

export default function ResourceDetail() {
  const { id, goodId } = useParams();
  const navigate = useNavigate();
  const themeApi = useTheme();
  const [world, setWorld] = useState(null);
  const [universe, setUniverse] = useState(null);
  const [good, setGood] = useState(null);
  const [settlements, setSettlements] = useState([]);
  const [factions, setFactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [name, setName] = useState('');
  const [icon, setIcon] = useState('📦');
  const [imageUrl, setImageUrl] = useState('');
  const [category, setCategory] = useState('custom');
  const [subcategory, setSubcategory] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [description, setDescription] = useState('');
  const [baseValue, setBaseValue] = useState(1);
  const [unit, setUnit] = useState('unit');
  const [rarity, setRarity] = useState('common');
  const [settlementId, setSettlementId] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [classes, setClasses] = useState({ isIngredient: false, isMaterial: false, tags: [] });
  // Animal products: the species they come from. Recipes using this resource.
  const [sourceSpeciesId, setSourceSpeciesId] = useState('');
  const [species, setSpecies] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [addingTo, setAddingTo] = useState('');

  usePageLabel(good?.name);
  useEffect(() => {
    base44.entities.World.get(id).then(w => {
      setWorld(w);
      if (w.universe_id) {
        base44.entities.Universe.get(w.universe_id).then((u) => { setUniverse(u); applyWorldTheme(themeApi, w, u); }).catch(() => {});
      }
    }).catch(() => {});
    base44.entities.LoreEntry.filter({ world_id: id, category: 'location' }).then(setSettlements).catch(() => {});
    base44.entities.LoreEntry.filter({ world_id: id, category: 'faction' }, 'title').then(setFactions).catch(() => {});
    base44.entities.LoreEntry.filter({ world_id: id, category: 'species' }, 'title').then(setSpecies).catch(() => {});
    Promise.all([
      base44.entities.LoreEntry.filter({ world_id: id, category: 'recipe' }, 'title').catch(() => []),
      base44.entities.LoreEntry.filter({ world_id: id, category: 'spell' }, 'title').catch(() => []),
    ]).then(([a, b]) => setRecipes([...a, ...b]));
    base44.entities.TradeGood.get(goodId).then(g => {
      setGood(g);
      setName(g.name || '');
      setIcon(g.icon || '📦');
      setImageUrl(g.image_url || '');
      setCategory(g.category || 'custom');
      setSubcategory(g.subcategory || '');
      setCustomCategory(g.custom_category || '');
      setDescription(g.description || '');
      setBaseValue(g.base_value ?? 1);
      setUnit(g.unit || 'unit');
      setRarity(g.rarity || 'common');
      setSettlementId(g.settlement_id || '');
      setIsCustom(g.is_custom !== false);
      setClasses({ isIngredient: resourceIsIngredient(g), isMaterial: resourceIsMaterial(g), tags: parseTags(g.tags) });
      setSourceSpeciesId(g.source_species_id || '');
    }).catch(() => {}).finally(() => setLoading(false));
  }, [id, goodId]);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await base44.entities.TradeGood.update(goodId, {
        name: name.trim(),
        icon: icon || '📦',
        image_url: imageUrl || '',
        category,
        custom_category: category === 'custom' || category === 'custom_ingredient' ? customCategory.trim() : '',
        subcategory: subcategory.trim(),
        description: description.trim(),
        base_value: baseValue,
        unit: unit.trim() || 'unit',
        rarity,
        settlement_id: settlementId || '',
        is_custom: isCustom,
        isIngredient: classes.isIngredient,
        isMaterial: classes.isMaterial,
        tags: JSON.stringify(classes.tags),
        source_species_id: sourceSpeciesId || '',
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) { console.error(err); toast({ title: 'Changes not saved', description: 'Nothing on this page is lost. Please try again in a moment.', variant: 'destructive' }); }
    setSaving(false);
  };

  const handleDelete = async () => {
    try {
      await base44.entities.TradeGood.delete(goodId);
      navigate(`/world/${id}/economy`);
    } catch (err) { console.error(err); }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: 'hsl(var(--muted-foreground))' }} />
      </div>
    );
  }

  if (!good) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3">
        <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>This resource could not be found.</p>
        <BackLink fallback={`/world/${id}/economy`} fallbackLabel="Resource Bank" className="text-sm font-medium" />
      </div>
    );
  }

  const ingredient = classes.isIngredient;
  // This resource as it is being edited (for the plant/animal-product check).
  const current = { ...good, name, category, custom_category: customCategory, source_species_id: sourceSpeciesId };
  const animal = isSpeciesProduct(current);
  const sourceCard = species.find((s) => s.id === sourceSpeciesId);
  // Recipe cards using this resource (linked to it, or naming it).
  const uses = (card) => parseIngredients(card.ingredients).some((r) => r.good_id === goodId || (r.name || '').trim().toLowerCase() === name.trim().toLowerCase());
  const usedIn = recipes.filter(uses);
  const canJoin = recipes.filter((r) => !uses(r) && (r.category === 'spell' || (ingredient && category !== 'reagent')));
  const addToRecipe = async (cardId) => {
    const card = recipes.find((r) => r.id === cardId);
    if (!card) return;
    const row = { quantity: '', name: name.trim(), type: isUserCategory(current) ? `custom:${customCategory}` : category, good_id: goodId, note: '' };
    const ingredients = JSON.stringify([...parseIngredients(card.ingredients), row]);
    try {
      await base44.entities.LoreEntry.update(card.id, { ingredients });
      setRecipes((prev) => prev.map((r) => (r.id === card.id ? { ...r, ingredients } : r)));
    } catch (err) { console.error(err); }
    setAddingTo('');
  };
  const rarityStyle = RARITY_STYLES[rarity] || RARITY_STYLES.common;
  const catLabel = categoryLabel({ category, custom_category: customCategory });

  return (
    <div className="flex h-screen" style={{ background: 'hsl(var(--background))' }}>
      <aside className="app-rail fixed left-0 top-0 z-30 flex h-screen w-60 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 border-b px-5 py-5" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>The Guardian of Lore</span>
        </Link>
        <div className="flex-1 overflow-y-auto p-4">
          <BackLink fallback={`/world/${id}/economy`} fallbackLabel="Resource Bank" />
          <h2 className="mt-1 font-bold" style={{ color: 'hsl(var(--foreground))' }}>{world?.name}</h2>
        </div>
        <div className="space-y-1 border-t p-3" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          {world?.enable_map !== false && (
            <Link to={`/world/${id}/map`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <MapIcon className="h-4 w-4" /> Map Studio
            </Link>
          )}
          {world?.enable_lore !== false && (
            <Link to={`/world/${id}/lore`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <BookOpen className="h-4 w-4" /> Lore Library
            </Link>
          )}
          <Link to={`/world/${id}/economy`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium" style={{ background: 'hsl(var(--sidebar-accent))', color: 'hsl(var(--sidebar-accent-foreground))' }}>
            <Coins className="h-4 w-4" /> Resource Bank
          </Link>
          {world?.enable_timeline !== false && (
            <Link to={`/world/${id}/timeline`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <Clock className="h-4 w-4" /> Timeline
            </Link>
          )}
          {world?.enable_taxonomy !== false && (
            <Link to={`/world/${id}/taxonomy`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <Network className="h-4 w-4" /> Taxonomy
            </Link>
          )}
          <Link to={`/world/${id}/settings`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
            <SettingsIcon className="h-4 w-4" /> Settings
          </Link>
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="ml-60 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-2xl p-8">
          <div className="mb-6"><BackLink fallback={`/world/${id}/economy`} fallbackLabel="Resource Bank" className="text-sm opacity-70 hover:opacity-100" /></div>

          <div className="mb-8 flex items-center gap-4">
            <GoodIcon good={{ name, icon, image_url: imageUrl }} className="h-16 w-16 rounded-xl text-3xl" style={{ background: 'hsl(var(--muted))' }} />
            <div>
              <h1 className="text-3xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>{name || 'Untitled Resource'}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                <span>{catLabel}</span>
                {subcategory && <span>· {subcategory}</span>}
                <span className="rounded-full px-2 py-0.5" style={{ background: rarityStyle.bg, color: rarityStyle.text }}>{rarityStyle.label}</span>
                {ingredient && (
                  <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5" style={{ background: 'rgba(74,222,128,0.15)', color: '#4ade80' }}>
                    <Leaf className="h-3 w-3" /> Ingredient
                  </span>
                )}
                {classes.isMaterial && (
                  <span className="rounded-full px-2 py-0.5" style={{ background: 'rgba(245,158,11,0.15)', color: '#f59e0b' }}>Material</span>
                )}
                {classes.tags.map(t => (
                  <span key={t} className="rounded-full px-2 py-0.5" style={{ background: 'hsl(var(--muted))' }}>{t}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <GoodImageField url={imageUrl} onChange={setImageUrl} icon={icon}
              meta={{ universe_id: world?.universe_id || '', world_id: id }} />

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
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <ResourceCategoryPicker worldId={id} category={category} customCategory={customCategory}
                onCategory={setCategory} onCustomCategory={setCustomCategory} />
              <div>
                <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Subtype / Variety</label>
                <input value={subcategory} onChange={e => setSubcategory(e.target.value)}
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
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} />
              </div>
            </div>

            <ResourceTagsEditor {...classes} rarity={rarity}
              onChange={({ rarity: r, ...rest }) => { if (r) setRarity(r); setClasses(p => ({ ...p, ...rest })); }} />

            {good.species_entry_id && <SpeciesProducts entryId={good.species_entry_id} worldId={id} />}

            {animal && (
              <div>
                <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Comes from (species)</label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <PawPrint className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-40" style={{ color: 'hsl(var(--foreground))' }} />
                    <select value={sourceSpeciesId} onChange={e => setSourceSpeciesId(e.target.value)}
                      className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm"
                      style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>
                      <option value="">— Choose the plant or animal —</option>
                      {species.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
                    </select>
                  </div>
                  {sourceCard && (
                    <Link to={`/world/${id}/lore/${sourceCard.id}`} className="shrink-0 text-xs underline" style={{ color: 'hsl(var(--primary))' }}>Open card</Link>
                  )}
                </div>
                {species.length === 0 && <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>This planet has no species cards yet. Add one in the Lore Library.</p>}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Used in recipes</label>
              {usedIn.length === 0 ? (
                <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>No recipe cards use it yet.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {usedIn.map(r => (
                    <Link key={r.id} to={`/world/${id}/lore/${r.id}`} className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs hover:bg-[hsl(var(--muted))]"
                      style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
                      {r.category === 'spell' ? <Sparkles className="h-3 w-3" style={{ color: '#9333ea' }} /> : <UtensilsCrossed className="h-3 w-3" style={{ color: '#ea580c' }} />}
                      {r.title}
                    </Link>
                  ))}
                </div>
              )}
              {canJoin.length > 0 && (
                <div className="mt-2 flex items-center gap-2">
                  <select value={addingTo} onChange={e => setAddingTo(e.target.value)}
                    className="flex-1 rounded-lg border px-3 py-1.5 text-sm"
                    style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>
                    <option value="">Add it to a recipe…</option>
                    {canJoin.map(r => <option key={r.id} value={r.id}>{r.category === 'spell' ? '✨ ' : '🍽 '}{r.title}</option>)}
                  </select>
                  <Button type="button" variant="outline" size="sm" className="gap-1" disabled={!addingTo} onClick={() => addToRecipe(addingTo)}>
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>{category === 'currency' ? 'Currency of (its prices there default to it)' : 'Assign to Settlement'}</label>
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
            </div>

            {category === 'currency' && (() => {
              // the kingdoms and factions whose cards name this as their Primary Currency
              const users = [...settlements, ...factions].filter((e) => primaryCurrencyOf(e, [good]))
                .sort((a, b) => (a.title || '').localeCompare(b.title || ''));
              return (
                <div>
                  <p className="mb-1 text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Primary currency of</p>
                  {users.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {users.map((e) => (
                        <Link key={e.id} to={`/world/${id}/lore/${e.id}`} className="rounded-full bg-[hsl(var(--muted))] px-2.5 py-0.5 text-xs hover:underline" style={{ color: 'hsl(var(--primary))' }}>
                          {e.category === 'faction' ? '⚑' : '📍'} {e.title}
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>No kingdom names it yet. Set Primary Currency on a kingdom’s card to make it theirs.</p>
                  )}
                </div>
              );
            })()}

            {category !== 'currency' && <PriceTable key={good.id} worldId={id} universeId={world?.universe_id || good.universe_id} good={good} />}

            <div>
              <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Description</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)} rows={4}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} />
            </div>

            <label className="flex items-center gap-2 text-sm" style={{ color: 'hsl(var(--foreground))' }}>
              <input type="checkbox" checked={isCustom} onChange={e => setIsCustom(e.target.checked)} className="h-4 w-4 rounded" />
              Custom resource (created by you)
            </label>
          </div>

          <div className="sticky bottom-0 mt-8 flex items-center justify-between gap-2 border-t py-4" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))' }}>
            <Button variant="destructive" onClick={() => setConfirmDelete(true)} className="gap-2">
              <Trash2 className="h-4 w-4" /> Remove…
            </Button>
            <div className="flex items-center gap-2">
              {saved && <span className="flex items-center gap-1 text-sm" style={{ color: 'hsl(var(--primary))' }}><Check className="h-4 w-4" /> Saved!</span>}
              <Button variant="outline" onClick={() => navigate(`/world/${id}/economy`)}>Back</Button>
              <Button onClick={handleSave} disabled={!name.trim() || saving}>{saving ? 'Saving...' : 'Save Changes'}</Button>
            </div>
          </div>
        </div>
      </main>

      {confirmDelete && (
        <RemoveResourceDialog
          good={{ ...good, name, settlement_id: settlementId }}
          settlementName={settlements.find(s => s.id === settlementId)?.title}
          worldName={world?.name}
          onClose={() => setConfirmDelete(false)}
          onRemoved={(scope) => {
            setConfirmDelete(false);
            if (scope === 'settlement') setSettlementId('');
            else navigate(`/world/${id}/economy`);
          }}
        />
      )}
    </div>
  );
}