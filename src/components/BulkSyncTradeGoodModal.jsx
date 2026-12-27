import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Coins, Check, ChevronRight, Globe2, Rocket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { bodyColor } from '@/lib/planetTextures';

export default function BulkSyncTradeGoodModal({ goods, universes, worlds, onClose, onSynced }) {
  const [selectedUniverse, setSelectedUniverse] = useState(null);
  const [selectedWorld, setSelectedWorld] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [synced, setSynced] = useState(false);

  const filteredWorlds = useMemo(() => {
    if (!selectedUniverse) return [];
    return worlds.filter(w => w.universe_id === selectedUniverse.id && (w.planet_type || 'habitable_planet') === 'habitable_planet');
  }, [selectedUniverse, worlds]);

  const handleSync = async () => {
    if (!selectedUniverse || !selectedWorld) return;
    setSyncing(true);
    try {
      const copies = goods.map(g => ({
        universe_id: selectedUniverse.id,
        world_id: selectedWorld.id,
        settlement_id: '',
        name: g.name,
        category: g.category,
        subcategory: g.subcategory || '',
        description: g.description || '',
        base_value: g.base_value ?? 1,
        unit: g.unit || 'unit',
        rarity: g.rarity || 'common',
        icon: g.icon || '',
        image_url: g.image_url || '',
        is_custom: true,
        is_multiversal_copy: true,
        source_record_id: g.id,
      }));
      await base44.entities.TradeGood.bulkCreate(copies);
      setSynced(true);
      setTimeout(() => { onSynced(); }, 1200);
    } catch (err) {
      console.error(err);
    }
    setSyncing(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
              <Coins className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} /> Duplicate {goods.length} Trade Good{goods.length !== 1 ? 's' : ''}
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Copy selected goods into another universe
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        {synced ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="flex h-16 w-16 items-center justify-center rounded-full" style={{ background: 'hsl(var(--primary))' }}>
              <Check className="h-8 w-8" style={{ color: 'hsl(var(--primary-foreground))' }} />
            </div>
            <p className="mt-4 text-lg font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>Duplicated successfully!</p>
            <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {goods.length} good{goods.length !== 1 ? 's' : ''} copied to {selectedWorld.name}
            </p>
          </div>
        ) : (
          <div className="space-y-5 p-6">
            <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border p-2" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
              {goods.map(g => (
                <div key={g.id} className="flex items-center gap-2 text-sm" style={{ color: 'hsl(var(--foreground))' }}>
                  <span className="text-lg">{g.icon || '📦'}</span>
                  <span className="truncate font-medium">{g.name}</span>
                  <span className="ml-auto text-xs capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>{g.category}</span>
                </div>
              ))}
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>
                <Globe2 className="h-3.5 w-3.5" /> Select Universe
              </h3>
              <div className="max-h-40 space-y-1 overflow-y-auto">
                {universes.map(u => (
                  <button
                    key={u.id}
                    onClick={() => { setSelectedUniverse(u); setSelectedWorld(null); }}
                    className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors"
                    style={selectedUniverse?.id === u.id
                      ? { borderColor: 'hsl(var(--primary))', background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                      : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
                  >
                    {u.cover_image ? (
                      <img src={u.cover_image} alt="" className="h-6 w-6 rounded object-cover" />
                    ) : (
                      <Globe2 className="h-4 w-4" />
                    )}
                    <span className="font-medium">{u.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {selectedUniverse && (
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  <Rocket className="h-3.5 w-3.5" /> Select Destination World
                </h3>
                {filteredWorlds.length === 0 ? (
                  <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No habitable worlds in this universe.</p>
                ) : (
                  <div className="max-h-40 space-y-1 overflow-y-auto">
                    {filteredWorlds.map(w => (
                      <button
                        key={w.id}
                        onClick={() => setSelectedWorld(w)}
                        className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors"
                        style={selectedWorld?.id === w.id
                          ? { borderColor: 'hsl(var(--primary))', background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                          : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
                      >
                        <div className="h-3 w-3 rounded-full" style={{ background: bodyColor(w) }} />
                        <span className="font-medium">{w.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center gap-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              <span>Source</span>
              <ChevronRight className="h-3 w-3" />
              <span>{selectedUniverse?.name || '—'}</span>
              <ChevronRight className="h-3 w-3" />
              <span>{selectedWorld?.name || '—'}</span>
            </div>
          </div>
        )}

        {!synced && (
          <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button onClick={handleSync} disabled={!selectedUniverse || !selectedWorld || syncing} className="gap-2">
              <Coins className="h-4 w-4" />
              {syncing ? 'Duplicating...' : `Duplicate ${goods.length} Good${goods.length !== 1 ? 's' : ''}`}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}