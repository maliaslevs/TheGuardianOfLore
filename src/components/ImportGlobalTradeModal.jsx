import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Search, Sparkles, Download, Check, Filter, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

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

export default function ImportGlobalTradeModal({ universeId, universeName, onClose, onImported }) {
  const [allGoods, setAllGoods] = useState([]);
  const [existingGlobal, setExistingGlobal] = useState([]);
  const [universes, setUniverses] = useState([]);
  const [worlds, setWorlds] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [universeFilter, setUniverseFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(new Set());
  const [imported, setImported] = useState(new Set());

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [us, ws, goods, myGoods] = await Promise.all([
        base44.entities.Universe.list('-created_date'),
        base44.entities.World.list(),
        base44.entities.TradeGood.list('-updated_date', 500),
        base44.entities.TradeGood.filter({ universe_id: universeId }),
      ]);
      setUniverses(us);
      setWorlds(ws);
      setAllGoods(goods.filter(g => g.universe_id !== universeId));
      setExistingGlobal(myGoods.filter(g => !g.world_id));
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const universeNameOf = (uid) => universes.find(u => u.id === uid)?.name || 'Unknown';
  const worldName = (wid) => worlds.find(w => w.id === wid)?.name || '';

  const alreadyExists = (good) =>
    existingGlobal.some(g => g.name === good.name && g.category === good.category);

  const filtered = useMemo(() => {
    let result = allGoods;
    if (category !== 'all') result = result.filter(g => g.category === category);
    if (universeFilter !== 'all') result = result.filter(g => g.universe_id === universeFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(g =>
        g.name?.toLowerCase().includes(q) ||
        (g.subcategory || '').toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q)
      );
    }
    return result;
  }, [allGoods, search, category, universeFilter]);

  const handleImport = async (good) => {
    if (importing.has(good.id) || imported.has(good.id) || alreadyExists(good)) return;
    setImporting(prev => new Set(prev).add(good.id));
    try {
      await base44.entities.TradeGood.create({
        universe_id: universeId,
        world_id: '',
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
      setImported(prev => new Set(prev).add(good.id));
      setExistingGlobal(prev => [...prev, { name: good.name, category: good.category }]);
    } catch (err) { console.error(err); }
    setImporting(prev => { const s = new Set(prev); s.delete(good.id); return s; });
  };

  const handleImportAll = async () => {
    for (const good of filtered) {
      if (!imported.has(good.id) && !alreadyExists(good)) await handleImport(good);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative z-10 flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
              <Sparkles className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} /> Import from Multiversal Library
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Browse trade goods from all universes and import them into <span className="font-medium">{universeName || 'this universe'}</span>'s global resource pool
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="flex items-center gap-3 border-b px-6 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" style={{ color: 'hsl(var(--foreground))' }} />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search trade goods across all universes..." className="pl-9" />
          </div>
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 opacity-50" />
            <select
              value={universeFilter}
              onChange={e => setUniverseFilter(e.target.value)}
              className="rounded-lg border px-3 py-2 text-sm"
              style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
            >
              <option value="all">All Universes</option>
              {universes.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b px-6 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
          {CATEGORIES.map(c => (
            <button
              key={c.key}
              onClick={() => setCategory(c.key)}
              className="rounded-lg px-2.5 py-1 text-xs font-medium transition-colors"
              style={category === c.key
                ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}
            >
              {c.icon} {c.label}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {imported.size} imported · {filtered.length} shown
            </span>
            {filtered.length > 0 && (
              <Button variant="outline" size="sm" onClick={handleImportAll} className="gap-1.5">
                <Download className="h-3.5 w-3.5" /> Import All
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-32">
              <Loader2 className="h-8 w-8 animate-spin opacity-30" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <Sparkles className="mb-3 h-10 w-10 opacity-20" />
              <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No trade goods to import from other universes.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map(good => {
                const rarityColor = RARITY_COLORS[good.rarity] || RARITY_COLORS.common;
                const isImported = imported.has(good.id);
                const isImporting = importing.has(good.id);
                const exists = alreadyExists(good);
                const done = isImported || exists;
                return (
                  <div key={good.id}
                    className="overflow-hidden rounded-xl border transition-all"
                    style={{ borderColor: done ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--background))' }}>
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
                      <p className="mb-2 text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
                        {universeNameOf(good.universe_id)}
                        {worldName(good.world_id) && ` · ${worldName(good.world_id)}`}
                      </p>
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
                        onClick={() => handleImport(good)}
                        disabled={done || isImporting}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50"
                        style={done
                          ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                          : { background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}
                      >
                        {done ? <><Check className="h-3 w-3" /> {exists ? 'In Pool' : 'Imported'}</> : isImporting ? 'Importing...' : <><Download className="h-3 w-3" /> Import</>}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" onClick={onClose}>Done</Button>
          {imported.size > 0 && (
            <Button onClick={onImported} className="gap-2">
              <Check className="h-4 w-4" /> Finish ({imported.size} imported)
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}