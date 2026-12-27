import React, { useState, useMemo } from 'react';
import { X, Coins, Globe2, Rocket, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import TradeGoodEditor from '@/components/TradeGoodEditor';
import { bodyColor } from '@/lib/planetTextures';

export default function CreateTradeGoodModal({ universes, worlds, onClose, onCreated }) {
  const [selectedUniverse, setSelectedUniverse] = useState(null);
  const [selectedWorld, setSelectedWorld] = useState(null);

  const filteredWorlds = useMemo(() => {
    if (!selectedUniverse) return [];
    return worlds.filter(w => w.universe_id === selectedUniverse.id && (w.planet_type || 'habitable_planet') === 'habitable_planet');
  }, [selectedUniverse, worlds]);

  if (selectedUniverse && selectedWorld) {
    return (
      <TradeGoodEditor
        universeId={selectedUniverse.id}
        worldId={selectedWorld.id}
        onClose={onClose}
        onSaved={onCreated}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
              <Coins className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} /> Create Trade Product
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Choose a destination universe and world
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="space-y-5 p-6">
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>
              <Globe2 className="h-3.5 w-3.5" /> Select Universe
            </h3>
            <div className="max-h-44 space-y-1 overflow-y-auto">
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
                <Rocket className="h-3.5 w-3.5" /> Select World
              </h3>
              {filteredWorlds.length === 0 ? (
                <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No habitable worlds in this universe.</p>
              ) : (
                <div className="max-h-44 space-y-1 overflow-y-auto">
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
            <span>Destination</span>
            <ChevronRight className="h-3 w-3" />
            <span>{selectedUniverse?.name || '—'}</span>
            <ChevronRight className="h-3 w-3" />
            <span>{selectedWorld?.name || '—'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}