import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Search, Check, Loader2, Coins, MapPin, Download, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

const CATEGORIES = [
  { key: 'all', label: 'All', icon: '🌍' },
  { key: 'grain', label: 'Grain', icon: '🌾' },
  { key: 'jewel', label: 'Jewel', icon: '💎' },
  { key: 'metal', label: 'Metal', icon: '⚒️' },
  { key: 'spice', label: 'Spice', icon: '🧂' },
  { key: 'textile', label: 'Textile', icon: '🧵' },
  { key: 'livestock', label: 'Livestock', icon: '🐄' },
  { key: 'timber', label: 'Timber', icon: '🪵' },
  { key: 'beverage', label: 'Beverage', icon: '🍺' },
  { key: 'material', label: 'Material', icon: '📦' },
  { key: 'currency', label: 'Currency', icon: '🪙' },
  { key: 'custom', label: 'Custom', icon: '✨' },
];

const RARITY_COLORS = {
  common: '#9ca3af',
  uncommon: '#4ade80',
  rare: '#60a5fa',
  very_rare: '#a78bfa',
  legendary: '#fbbf24',
};

export default function AssignResourcesModal({ world, onClose, onAssigned }) {
  const { id: worldId, universe_id: universeId } = world;
  const [globalGoods, setGlobalGoods] = useState([]);
  const [worldGoods, setWorldGoods] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(new Set());
  const [targetSettlement, setTargetSettlement] = useState('');

  useEffect(() => {
    loadData();
  }, [universeId, worldId]);

  const loadData = async () => {
    try {
      const [allGoods, worldGoodsList, locs] = await Promise.all([
        base44.entities.TradeGood.filter({ universe_id: universeId }),
        base44.entities.TradeGood.filter({ world_id: worldId }),
        base44.entities.LoreEntry.filter({ world_id: worldId, category: 'location' }),
      ]);
      setGlobalGoods(allGoods.filter(g => !g.world_id));
      setWorldGoods(worldGoodsList);
      setSettlements(locs);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const isAssigned = (globalGood) => {
    return worldGoods.some(wg =>
      wg.name === globalGood.name &&
      wg.category === globalGood.category &&
      (!targetSettlement || wg.settlement_id === targetSettlement)
    );
  };

  const filtered = useMemo(() => {
    let result = globalGoods;
    if (category !== 'all') result = result.filter(g => g.category === category);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(g =>
        g.name?.toLowerCase().includes(q) ||
        (g.subcategory || '').toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q)
      );
    }
    return result;
  }, [globalGoods, search, category]);

  const handleToggle = async (good) => {
    if (assigning.has(good.id)) return;
    setAssigning(prev => new Set(prev).add(good.id));
    try {
      if (isAssigned(good)) {
        // Remove matching world goods
        const toDelete = worldGoods.filter(wg =>
          wg.name === good.name &&
          wg.category === good.category &&
          (!targetSettlement || wg.settlement_id === targetSettlement)
        );
        for (const wd of toDelete) {
          await base44.entities.TradeGood.delete(wd.id);
        }
        setWorldGoods(prev => prev.filter(wg => !toDelete.find(d => d.id === wg.id)));
      } else {
        // Assign (create copy in this world)
        await base44.entities.TradeGood.create({
          universe_id: universeId,
          world_id: worldId,
          settlement_id: targetSettlement || '',
          name: good.name,
          category: good.category,
          subcategory: good.subcategory || '',
          description: good.description || '',
          base_value: good.base_value ?? 1,
          unit: good.unit || 'unit',
          rarity: good.rarity || 'common',
          icon: good.icon || '📦',
          image_url: good.image_url || '',
          is_custom: false,
        });
        const refreshed = await base44.entities.TradeGood.filter({ world_id: worldId });
        setWorldGoods(refreshed);
      }
    } catch (err) { console.error(err); }
    setAssigning(prev => { const s = new Set(prev); s.delete(good.id); return s; });
  };

  const handleAssignAll = async () => {
    for (const good of filtered) {
      if (!isAssigned(good)) await handleToggle(good);
    }
  };

  const targetSettlementName = targetSettlement
    ? settlements.find(s => s.id === targetSettlement)?.title
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
              <Coins className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} /> Assign Resources to {world.name}
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Select from global trade goods to make them available {targetSettlementName ? `to ${targetSettlementName}` : 'across this world'}.
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="flex items-center gap-3 border-b px-6 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" style={{ color: 'hsl(var(--foreground))' }} />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search global resources..."
              className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm"
              style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} />
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 opacity-50" />
            <select value={targetSettlement} onChange={e => setTargetSettlement(e.target.value)}
              className="rounded-lg border px-3 py-2 text-sm"
              style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
              <option value="">Entire World</option>
              {settlements.map(s => (
                <option key={s.id} value={s.id}>{s.custom_category ? `[${s.custom_category}] ` : ''}{s.title}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b px-6 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
          {CATEGORIES.map(c => (
            <button key={c.key} onClick={() => setCategory(c.key)}
              className="rounded-lg px-2.5 py-1 text-xs font-medium transition-colors"
              style={category === c.key
                ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
              {c.icon} {c.label}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {filtered.filter(g => isAssigned(g)).length} assigned · {filtered.length} shown
            </span>
            {filtered.length > 0 && (
              <Button variant="outline" size="sm" onClick={handleAssignAll} className="gap-1.5">
                <Download className="h-3.5 w-3.5" /> Assign All
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'hsl(var(--muted-foreground))' }} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <Coins className="mb-3 h-10 w-10 opacity-20" />
              <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>No global resources available</p>
              <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Define trade goods in the Global Resource Manager first.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map(good => {
                const rarityColor = RARITY_COLORS[good.rarity] || RARITY_COLORS.common;
                const assigned = isAssigned(good);
                const isAssigning = assigning.has(good.id);
                return (
                  <div key={good.id}
                    className="overflow-hidden rounded-xl border transition-all"
                    style={{ borderColor: assigned ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--background))' }}>
                    <div className="p-3">
                      <div className="mb-1.5 flex items-center gap-2">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg text-xl"
                          style={{ background: 'hsl(var(--muted))' }}>
                          {good.icon || '📦'}
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-bold leading-tight" style={{ color: 'hsl(var(--foreground))' }}>{good.name}</h3>
                          {good.subcategory && (
                            <p className="truncate text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>{good.subcategory}</p>
                          )}
                        </div>
                      </div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-bold tabular-nums" style={{ color: 'hsl(var(--foreground))' }}>
                          {good.base_value}
                          <span className="ml-1 text-[10px] font-normal" style={{ color: 'hsl(var(--muted-foreground))' }}>per {good.unit || 'unit'}</span>
                        </span>
                        <span className="rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: `${rarityColor}22`, color: rarityColor }}>
                          {good.rarity}
                        </span>
                      </div>
                      <button
                        onClick={() => handleToggle(good)}
                        disabled={isAssigning}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50"
                        style={assigned
                          ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                          : { background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
                        {isAssigning ? 'Working...' : assigned ? <><Check className="h-3 w-3" /> Assigned</> : <><Plus className="h-3 w-3" /> Assign</>}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button onClick={() => { onAssigned(); onClose(); }}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}