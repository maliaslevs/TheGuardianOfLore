import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { X, Globe2, Rocket, Copy, ArrowRight, Check, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { linkCardToWorld } from '@/lib/linkedLore';
import { bodyColor } from '@/lib/planetTextures';

export default function BulkMigrateModal({ entries, universes, worlds, onClose, onCompleted }) {
  const [mode, setMode] = useState('copy');
  const [selectedUniverse, setSelectedUniverse] = useState(null);
  const [selectedWorld, setSelectedWorld] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [done, setDone] = useState(false);

  const filteredWorlds = useMemo(() => {
    if (!selectedUniverse) return [];
    return worlds.filter(w => w.universe_id === selectedUniverse.id && (w.planet_type || 'habitable_planet') === 'habitable_planet');
  }, [selectedUniverse, worlds]);

  const handleExecute = async () => {
    setProcessing(true);
    try {
      const newRecords = entries.map(e => ({
        world_id: selectedWorld.id,
        universe_id: selectedUniverse.id,
        title: e.title,
        category: e.category,
        species_subtype: e.species_subtype || '',
        custom_category: e.custom_category || '',
        cover_image: e.cover_image || '',
        structured_fields: e.structured_fields || '{}',
        body: e.body || '',
        relationships: e.relationships || '[]',
        order: e.order || 0,
      }));

      if (mode === 'copy') {
        // Linked copies: one per world, refreshed instead of duplicated.
        for (const e of entries) {
          await linkCardToWorld(e, selectedWorld);
        }
      } else {
        await base44.entities.LoreEntry.bulkCreate(newRecords);
        await base44.entities.LoreEntry.deleteMany({ id: { $in: entries.map(e => e.id) } });
      }
      setDone(true);
      setTimeout(() => { onCompleted(); }, 1500);
    } catch (err) {
      console.error(err);
    }
    setProcessing(false);
  };

  const canProceed = selectedUniverse && selectedWorld;

  if (done) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60" />
        <div className="relative z-10 flex max-w-md flex-col items-center rounded-2xl border p-10 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
          <div className="flex h-16 w-16 items-center justify-center rounded-full" style={{ background: 'hsl(var(--primary))' }}>
            <Check className="h-8 w-8" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <p className="mt-4 text-lg font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>
            {mode === 'copy' ? 'Copied' : 'Moved'} {entries.length} {entries.length === 1 ? 'entry' : 'entries'}!
          </p>
          <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            {selectedWorld.name} now has the lore.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
              Bulk {mode === 'copy' ? 'Copy' : 'Move'} Lore
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {entries.length} {entries.length === 1 ? 'entry' : 'entries'} selected
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        {showConfirm ? (
          <div className="space-y-5 p-6">
            <div className="flex items-start gap-3 rounded-lg border p-4" style={{ borderColor: mode === 'move' ? 'hsl(var(--destructive))' : 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
              <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" style={{ color: mode === 'move' ? 'hsl(var(--destructive))' : 'hsl(var(--muted-foreground))' }} />
              <div>
                <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>
                  {mode === 'copy' ? 'Copy' : 'Move'} {entries.length} {entries.length === 1 ? 'entry' : 'entries'} to {selectedWorld.name}?
                </p>
                <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  {mode === 'copy'
                    ? 'Cards are linked into the destination world and keep sharing the original\'s details. Originals stay in place.'
                    : 'Entries will be deleted from their current worlds and recreated in the destination. This cannot be undone.'}
                </p>
              </div>
            </div>

            <div className="space-y-1 max-h-32 overflow-y-auto rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
              {entries.map(e => (
                <div key={e.id} className="flex items-center gap-2 text-sm">
                  <span className="h-2 w-2 rounded-full shrink-0" style={{ background: 'hsl(var(--primary))' }} />
                  <span className="truncate" style={{ color: 'hsl(var(--foreground))' }}>{e.title}</span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-center gap-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {mode === 'move' && <span>Current worlds</span>}
              {mode === 'move' && <ArrowRight className="h-4 w-4" />}
              <span className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>{selectedWorld.name}</span>
            </div>
          </div>
        ) : (
          <div className="space-y-5 overflow-y-auto p-6">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>Action</h3>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setMode('copy')}
                  className="flex flex-col items-center gap-1 rounded-lg border p-3 text-sm transition-colors"
                  style={mode === 'copy'
                    ? { borderColor: 'hsl(var(--primary))', background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                    : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
                  <Copy className="h-5 w-5" />
                  <span className="font-medium">Copy</span>
                  <span className="text-xs opacity-70">Keep originals</span>
                </button>
                <button onClick={() => setMode('move')}
                  className="flex flex-col items-center gap-1 rounded-lg border p-3 text-sm transition-colors"
                  style={mode === 'move'
                    ? { borderColor: 'hsl(var(--primary))', background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                    : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
                  <ArrowRight className="h-5 w-5" />
                  <span className="font-medium">Move</span>
                  <span className="text-xs opacity-70">Delete originals</span>
                </button>
              </div>
            </div>

            <div>
              <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>
                <Globe2 className="h-3.5 w-3.5" /> Select Universe
              </h3>
              <div className="max-h-32 space-y-1 overflow-y-auto">
                {universes.map(u => (
                  <button key={u.id}
                    onClick={() => { setSelectedUniverse(u); setSelectedWorld(null); }}
                    className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors"
                    style={selectedUniverse?.id === u.id
                      ? { borderColor: 'hsl(var(--primary))', background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                      : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
                    {u.cover_image ? <img src={u.cover_image} alt="" className="h-6 w-6 rounded object-cover" /> : <Globe2 className="h-4 w-4" />}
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
                  <div className="max-h-32 space-y-1 overflow-y-auto">
                    {filteredWorlds.map(w => (
                      <button key={w.id}
                        onClick={() => setSelectedWorld(w)}
                        className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors"
                        style={selectedWorld?.id === w.id
                          ? { borderColor: 'hsl(var(--primary))', background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                          : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
                        <div className="h-3 w-3 rounded-full" style={{ background: bodyColor(w) }} />
                        <span className="font-medium">{w.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          {showConfirm ? (
            <>
              <Button variant="outline" onClick={() => setShowConfirm(false)}>Back</Button>
              <Button variant={mode === 'move' ? 'destructive' : 'default'} onClick={handleExecute} disabled={processing}>
                {processing ? 'Processing...' : `Confirm ${mode === 'copy' ? 'Copy' : 'Move'}`}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button onClick={() => setShowConfirm(true)} disabled={!canProceed} className="gap-2">
                {mode === 'copy' ? <Copy className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                Continue
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}