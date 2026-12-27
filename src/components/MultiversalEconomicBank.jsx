import LoadingTale from '@/components/LoadingTale';
import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Search, Coins, Sparkles, ChevronDown, ChevronRight, Copy, Plus, Trash2, CheckSquare, Square, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import SyncTradeGoodModal from '@/components/SyncTradeGoodModal';
import BulkSyncTradeGoodModal from '@/components/BulkSyncTradeGoodModal';
import CreateTradeGoodModal from '@/components/CreateTradeGoodModal';
import TradeGoodEditor from '@/components/TradeGoodEditor';
import { matchesResourceCategory } from '@/lib/resourceCategories';
import ResourceCategoryChips from '@/components/ResourceCategoryChips';
import MultiversalGoodCard from '@/components/MultiversalGoodCard';
import MultiversalRemoveDialog from '@/components/MultiversalRemoveDialog';


export default function MultiversalEconomicBank({ universes, worlds, theme, universeId = '' }) {
  const [goods, setGoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [collapsedUniverses, setCollapsedUniverses] = useState({});
  const [syncGood, setSyncGood] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [showBulkSync, setShowBulkSync] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [removing, setRemoving] = useState(null);

  useEffect(() => {
    loadGoods();
  }, []);

  const loadGoods = async () => {
    try {
      const all = await base44.entities.TradeGood.list('-updated_date', 500);
      setGoods(all);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const worldName = (wid) => worlds.find(w => w.id === wid)?.name || '';

  const filtered = useMemo(() => {
    let result = universeId ? goods.filter(g => g.universe_id === universeId) : goods;
    result = result.filter(g => matchesResourceCategory(g, activeCategory));
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(g =>
        g.name?.toLowerCase().includes(q) ||
        (g.subcategory || '').toLowerCase().includes(q) ||
        (g.description || '').toLowerCase().includes(q)
      );
    }
    return result;
  }, [goods, search, activeCategory, universeId]);

  const grouped = useMemo(() => {
    if (!filtered.length) return [];
    const map = {};
    filtered.forEach(g => {
      const uid = g.universe_id || '__unknown__';
      if (!map[uid]) map[uid] = { universe: universes.find(u => u.id === uid), byName: {} };
      // Same resource on several planets of one universe becomes a single card.
      const key = (g.name || '').trim().toLowerCase();
      const item = map[uid].byName[key] ||= { key: `${uid}:${key}`, good: g, ids: [], worldIds: [] };
      item.ids.push(g.id);
      if (g.world_id && !item.worldIds.includes(g.world_id)) item.worldIds.push(g.world_id);
    });
    return Object.values(map).map(gr => ({
      universe: gr.universe,
      items: Object.values(gr.byName).sort((a, b) => a.good.name.localeCompare(b.good.name)),
    }));
  }, [filtered, universes]);

  const toggleItem = (item) => setSelectedIds(prev => {
    const next = new Set(prev);
    const all = item.ids.every(i => next.has(i));
    item.ids.forEach(i => all ? next.delete(i) : next.add(i));
    return next;
  });

  const toggleUniverse = (uid) => setCollapsedUniverses(prev => ({ ...prev, [uid]: !prev[uid] }));

  const toggleSelect = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  // Every record sharing a universe + name with a selected resource (all planets, settlements and the global entry).
  const universeKey = (g) => `${g.universe_id}:${(g.name || '').trim().toLowerCase()}`;
  const removalIds = useMemo(() => {
    const keys = new Set(goods.filter(g => selectedIds.has(g.id)).map(universeKey));
    return goods.filter(g => keys.has(universeKey(g))).map(g => g.id);
  }, [goods, selectedIds]);
  const selectedResourceCount = useMemo(() => new Set(goods.filter(g => selectedIds.has(g.id)).map(universeKey)).size, [goods, selectedIds]);

  const handleBulkDelete = async () => {
    try {
      await base44.entities.TradeGood.deleteMany({ id: { $in: removalIds } });
      setShowDeleteConfirm(false);
      setSelectedIds(new Set());
      loadGoods();
    } catch (err) { console.error(err); }
  };

  return (
    <div>
      {/* Top action bar */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Browse, create, and duplicate trade goods across all your universes.
        </p>
        <Button onClick={() => setShowCreate(true)} className="gap-2 shrink-0">
          <Plus className="h-4 w-4" /> Create Trade Product
        </Button>
      </div>

      {/* Search + categories */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:min-w-[260px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" style={{ color: 'hsl(var(--foreground))' }} />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search all trade goods across all universes..."
            className="pl-9"
          />
        </div>
        <ResourceCategoryChips goods={goods} active={activeCategory} onChange={setActiveCategory} />
      </div>

      {/* Bulk selection bar */}
      {selectedIds.size > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
          <div className="flex items-center gap-3">
            <button onClick={clearSelection} className="text-sm hover:underline" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Clear
            </button>
            <span className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{selectedIds.size} selected</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowBulkSync(true)} className="gap-1.5">
              <Copy className="h-3.5 w-3.5" /> Copy to Universe
            </Button>
            <Button variant="destructive" size="sm" onClick={() => setShowDeleteConfirm(true)} className="gap-1.5">
              <Trash2 className="h-3.5 w-3.5" /> Remove from Universe
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-32">
          <LoadingTale />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-32" style={{ borderColor: 'hsl(var(--border))' }}>
          <Coins className="mb-4 h-16 w-16 opacity-20" />
          <h2 className="text-xl font-semibold" style={{ color: 'hsl(var(--muted-foreground))' }}>No trade goods found</h2>
          <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Create trade goods in any universe to populate the multiversal resource bank.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(group => {
            const uid = group.universe?.id || '__unknown__';
            const isCollapsed = collapsedUniverses[uid];
            const groupIds = group.items.flatMap(i => i.ids);
            const groupSelected = groupIds.length > 0 && groupIds.every(i => selectedIds.has(i));
            const toggleGroup = (e) => {
              e.stopPropagation();
              setSelectedIds(prev => {
                const next = new Set(prev);
                groupIds.forEach(i => groupSelected ? next.delete(i) : next.add(i));
                return next;
              });
            };
            return (
              <section key={uid} className="rounded-xl border" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', overflow: 'hidden' }}>
                <button
                  onClick={() => toggleUniverse(uid)}
                  className="flex w-full items-center gap-2 px-5 py-3 text-left transition-colors hover:bg-[hsl(var(--muted))]"
                >
                  {isCollapsed ? <ChevronRight className="h-4 w-4" style={{ color: theme.accent }} /> : <ChevronDown className="h-4 w-4" style={{ color: theme.accent }} />}
                  <Sparkles className="h-4 w-4 opacity-50" style={{ color: theme.accent }} />
                  <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>
                    {group.universe?.name || 'Multiversal Archive'}
                  </h2>
                  <span className="rounded-full px-2 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
                    {group.items.length}
                  </span>
                </button>
                <div className="flex items-center justify-between gap-2 px-5 pb-3">
                  <button type="button" role="checkbox" aria-checked={groupSelected} onClick={toggleGroup}
                    className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium hover:bg-[hsl(var(--muted))]"
                    style={{ color: 'hsl(var(--foreground))' }}>
                    {groupSelected ? <CheckSquare className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} /> : <Square className="h-4 w-4 opacity-60" />}
                    Select all in {group.universe?.name || 'this universe'}
                  </button>
                  {group.universe && (
                    <Link to={`/universe/${group.universe.id}`} className="text-xs hover:underline" style={{ color: theme.accent }}>
                      Open universe →
                    </Link>
                  )}
                </div>
                {!isCollapsed && (
                  <div className="grid grid-cols-1 gap-4 border-t p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" style={{ borderColor: 'hsl(var(--border))' }}>
                    {group.items.map(item => (
                      <MultiversalGoodCard key={item.key} item={item} accent={theme.accent}
                        planets={item.worldIds.map(worldName).filter(Boolean)}
                        selected={item.ids.every(i => selectedIds.has(i))}
                        onToggle={() => toggleItem(item)}
                        onEdit={() => setEditingItem(item)}
                        onRemove={() => setRemoving({ records: goods.filter(g => item.ids.includes(g.id)), universeName: group.universe?.name })}
                        onOpen={() => { if (selectedIds.size > 0) toggleItem(item); else setSyncGood(item.good); }} />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Delete confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowDeleteConfirm(false)} />
          <div className="relative z-10 w-full max-w-sm rounded-2xl border p-6 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: 'hsl(var(--destructive))' }}>
                <Trash2 className="h-5 w-5" style={{ color: 'hsl(var(--destructive-foreground))' }} />
              </div>
              <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Remove {selectedResourceCount} resource{selectedResourceCount !== 1 ? 's' : ''} from their universe?</h2>
            </div>
            <p className="mb-6 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              This removes them from every planet, settlement and kingdom in their universe ({removalIds.length} record{removalIds.length !== 1 ? 's' : ''}). This cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>Cancel</Button>
              <Button variant="destructive" onClick={handleBulkDelete} className="gap-2">
                <Trash2 className="h-4 w-4" /> Remove
              </Button>
            </div>
          </div>
        </div>
      )}

      {removing && (
        <MultiversalRemoveDialog
          records={removing.records}
          universeName={removing.universeName}
          worlds={worlds}
          onClose={() => setRemoving(null)}
          onChanged={loadGoods}
        />
      )}

      {showCreate && (
        <CreateTradeGoodModal
          universes={universes}
          worlds={worlds}
          onClose={() => setShowCreate(false)}
          onCreated={() => { setShowCreate(false); loadGoods(); }}
        />
      )}

      {editingItem && (
        <TradeGoodEditor
          good={editingItem.good}
          universeId={editingItem.good.universe_id}
          worldId={editingItem.good.world_id}
          onClose={() => setEditingItem(null)}
          onSaved={async (data) => {
            // the same resource on its other planets and settlements changes too (each keeps its own place)
            const shared = { ...data };
            ['universe_id', 'world_id', 'settlement_id', 'is_custom'].forEach((k) => delete shared[k]);
            const others = editingItem.ids.filter((i) => i !== editingItem.good.id);
            if (others.length) await base44.entities.TradeGood.bulkUpdate(others.map((id) => ({ id, ...shared }))).catch((err) => console.error(err));
            loadGoods();
          }}
        />
      )}

      {syncGood && (
        <SyncTradeGoodModal
          good={syncGood}
          universes={universes}
          worlds={worlds}
          onClose={() => setSyncGood(null)}
          onSynced={() => { setSyncGood(null); loadGoods(); }}
        />
      )}

      {showBulkSync && (
        <BulkSyncTradeGoodModal
          goods={filtered.filter(g => selectedIds.has(g.id))}
          universes={universes}
          worlds={worlds}
          onClose={() => setShowBulkSync(false)}
          onSynced={() => { setShowBulkSync(false); setSelectedIds(new Set()); loadGoods(); }}
        />
      )}
    </div>
  );
}