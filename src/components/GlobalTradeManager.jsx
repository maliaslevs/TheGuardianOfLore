import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Plus, Pencil, Trash2, Search, Loader2, Coins, Download, Globe2, Boxes } from 'lucide-react';
import { Button } from '@/components/ui/button';
import TradeGoodEditor from '@/components/TradeGoodEditor';
import ImportGlobalTradeModal from '@/components/ImportGlobalTradeModal';
import PlanetExportsPanel from '@/components/PlanetExportsPanel';
import { FILTER_CATEGORIES as CATEGORIES } from '@/lib/resourceCategories';
import GoodIcon from '@/components/GoodIcon';
import { confirmDelete } from '@/lib/dialogs';

const RARITY_STYLES = {
  common: { bg: 'rgba(156,163,175,0.15)', text: '#9ca3af', label: 'Common' },
  uncommon: { bg: 'rgba(74,222,128,0.15)', text: '#4ade80', label: 'Uncommon' },
  rare: { bg: 'rgba(96,165,250,0.15)', text: '#60a5fa', label: 'Rare' },
  very_rare: { bg: 'rgba(167,139,250,0.15)', text: '#a78bfa', label: 'Very Rare' },
  legendary: { bg: 'rgba(251,191,36,0.15)', text: '#fbbf24', label: 'Legendary' },
};

export default function GlobalTradeManager({ universeId, universeName, onClose }) {
  const [goods, setGoods] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [showEditor, setShowEditor] = useState(false);
  const [editingGood, setEditingGood] = useState(null);
  const [activeTab, setActiveTab] = useState('resources');
  const [showImport, setShowImport] = useState(false);

  useEffect(() => {
    loadGoods();
  }, [universeId]);

  const loadGoods = async () => {
    setLoading(true);
    try {
      const all = await base44.entities.TradeGood.filter({ universe_id: universeId });
      const globalGoods = all.filter(g => !g.world_id);
      setGoods(globalGoods);
      setFiltered(globalGoods);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  useEffect(() => {
    let result = goods;
    if (activeCategory !== 'all') result = result.filter(g => g.category === activeCategory);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(g =>
        g.name?.toLowerCase().includes(q) ||
        (g.subcategory || '').toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q)
      );
    }
    setFiltered(result);
  }, [search, activeCategory, goods]);

  const handleDelete = async (good) => {
    if (!(await confirmDelete(`“${good.name}”`, 'It leaves the universe’s resources. Planets it was assigned to keep their own copies. This cannot be undone.'))) return;
    try {
      await base44.entities.TradeGood.delete(good.id);
      setGoods(prev => prev.filter(g => g.id !== good.id));
    } catch (err) { console.error(err); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
              <Coins className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} /> Universe Trade Manager
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Manage trade goods and planetary exports for <span className="font-medium">{universeName || 'this universe'}</span>.
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="flex items-center gap-2 border-b px-6 py-2" style={{ borderColor: 'hsl(var(--border))' }}>
          <button
            onClick={() => setActiveTab('resources')}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors"
            style={activeTab === 'resources'
              ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
              : { color: 'hsl(var(--muted-foreground))' }}
          >
            <Boxes className="h-4 w-4" /> Resources
          </button>
          <button
            onClick={() => setActiveTab('exports')}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors"
            style={activeTab === 'exports'
              ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
              : { color: 'hsl(var(--muted-foreground))' }}
          >
            <Globe2 className="h-4 w-4" /> Planetary Exports
          </button>
        </div>

        {activeTab === 'resources' && (
          <div className="flex items-center gap-3 border-b px-6 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" style={{ color: 'hsl(var(--foreground))' }} />
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search global resources..."
                className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm"
                style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} />
            </div>
            <button onClick={() => setShowImport(true)}
              className="flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors hover:opacity-80"
              style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
              <Download className="h-4 w-4" /> Import from Multiversal
            </button>
            <button onClick={() => { setEditingGood(null); setShowEditor(true); }}
              className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium"
              style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
              <Plus className="h-4 w-4" /> Add Resource
            </button>
          </div>
        )}

        {activeTab === 'resources' && (
        <div className="flex flex-wrap gap-1.5 border-b px-6 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
          {CATEGORIES.map(c => (
            <button key={c.key} onClick={() => setActiveCategory(c.key)}
              className="rounded-lg px-2.5 py-1 text-xs font-medium transition-colors"
              style={activeCategory === c.key
                ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
              {c.icon} {c.label}
            </button>
          ))}
          <span className="ml-auto text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {filtered.length} resource{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>
        )}

        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'exports' ? (
            <PlanetExportsPanel universeId={universeId} />
          ) : loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'hsl(var(--muted-foreground))' }} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <Coins className="mb-3 h-10 w-10 opacity-20" />
              <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>No global resources yet</p>
              <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Define trade goods here to make them available across all worlds.
              </p>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" onClick={() => setShowImport(true)} className="gap-2">
                  <Download className="h-4 w-4" /> Import from Multiversal
                </Button>
                <Button onClick={() => { setEditingGood(null); setShowEditor(true); }} className="gap-2">
                  <Plus className="h-4 w-4" /> Add First Resource
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map(good => {
                const rarity = RARITY_STYLES[good.rarity] || RARITY_STYLES.common;
                return (
                  <div key={good.id} className="group rounded-xl border p-4"
                    style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))' }}>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <GoodIcon good={good} className="h-12 w-12 rounded-lg text-2xl" style={{ background: 'hsl(var(--muted))' }} />
                        <div>
                          <h3 className="font-semibold" style={{ color: 'hsl(var(--foreground))' }}>{good.name}</h3>
                          {good.subcategory && (
                            <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{good.subcategory}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <button onClick={() => { setEditingGood(good); setShowEditor(true); }}
                          className="rounded-md p-1.5 hover:bg-[hsl(var(--muted))]" title="Edit">
                          <Pencil className="h-3.5 w-3.5" style={{ color: 'hsl(var(--muted-foreground))' }} />
                        </button>
                        <button onClick={() => handleDelete(good)}
                          className="rounded-md p-1.5 hover:bg-[hsl(var(--muted))]" title="Delete">
                          <Trash2 className="h-3.5 w-3.5" style={{ color: 'hsl(var(--destructive))' }} />
                        </button>
                      </div>
                    </div>
                    {good.description && (
                      <p className="mt-2 line-clamp-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{good.description}</p>
                    )}
                    <div className="mt-3 flex items-center justify-between border-t pt-3" style={{ borderColor: 'hsl(var(--border))' }}>
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-bold tabular-nums" style={{ color: 'hsl(var(--foreground))' }}>{good.base_value}</span>
                        <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>per {good.unit || 'unit'}</span>
                      </div>
                      <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: rarity.bg, color: rarity.text }}>
                        {rarity.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {showEditor && (
        <TradeGoodEditor
          good={editingGood}
          universeId={universeId}
          worldId=""
          onClose={() => setShowEditor(false)}
          onSaved={async () => {
            await loadGoods();
            setShowEditor(false);
          }}
        />
      )}

      {showImport && (
        <ImportGlobalTradeModal
          universeId={universeId}
          universeName={universeName}
          onClose={() => setShowImport(false)}
          onImported={async () => {
            await loadGoods();
            setShowImport(false);
          }}
        />
      )}
    </div>
  );
}