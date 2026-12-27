import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { Calendar, ChevronDown, ChevronUp, Save, Trash2, Play, AlertTriangle, X, Star, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { getCurrentStardate, formatUniversalStardate } from '@/lib/universalStardate';
import { computeCelestialState } from '@/lib/celestialSimulation';

export default function CelestialDateSaver({ universeId, universe, frozenSnapshot, simTimeRef, simElapsedRef, snapshotRef, worlds = [], solarSystems = [], galaxies = [], onLoadSnapshot, onClearSnapshot }) {
  const [snapshots, setSnapshots] = useState([]);
  const [open, setOpen] = useState(false);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [liveStardate, setLiveStardate] = useState(0);
  const dropdownRef = useRef(null);

  useEffect(() => { loadSnapshots(); }, [universeId]);

  useEffect(() => {
    const interval = setInterval(() => setLiveStardate(getCurrentStardate(universe)), 500);
    return () => clearInterval(interval);
  }, [universe]);

  useEffect(() => {
    const onClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
        setShowSaveForm(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const loadSnapshots = async () => {
    try {
      const list = await base44.entities.CelestialSnapshot.filter({ universe_id: universeId });
      setSnapshots(list.sort((a, b) => (b.universal_stardate ?? b.timestamp ?? 0) - (a.universal_stardate ?? a.timestamp ?? 0)));
    } catch (err) { console.error(err); }
  };

  const captureCelestialState = () => {
    const stardate = getCurrentStardate(universe);
    // Prefer live scene positions if available; fall back to deterministic computation
    if (snapshotRef?.current) {
      const liveState = snapshotRef.current();
      if (liveState) return JSON.stringify({ stardate, ...liveState });
    }
    return JSON.stringify(computeCelestialState(stardate, worlds, solarSystems, galaxies));
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const stardate = getCurrentStardate(universe);
      const ts = simTimeRef?.current ?? stardate;
      const starDateLabel = formatUniversalStardate(stardate, universe);
      const celestialState = captureCelestialState();
      await base44.entities.CelestialSnapshot.create({
        universe_id: universeId,
        name: name.trim(),
        description: description.trim(),
        timestamp: ts,
        star_date: starDateLabel,
        universal_stardate: stardate,
        celestial_state: celestialState,
        is_permanent: true,
      });
      setName('');
      setDescription('');
      setShowSaveForm(false);
      await loadSnapshots();
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  const handleDelete = async (id) => {
    try {
      if (frozenSnapshot?.id === id) onClearSnapshot();
      await base44.entities.CelestialSnapshot.delete(id);
      setConfirmDeleteId(null);
      loadSnapshots();
    } catch (err) { console.error(err); }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors"
        style={frozenSnapshot
          ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
          : { color: 'hsl(var(--muted-foreground))' }}
      >
        <Calendar className="h-3 w-3" />
        {frozenSnapshot ? frozenSnapshot.name : 'Stardate'}
        {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-1 w-72 rounded-xl border shadow-2xl"
          style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))' }}>
          {!showSaveForm ? (
            <div className="p-3">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold" style={{ color: 'hsl(var(--popover-foreground))' }}>Celestial Snapshots</h3>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setOpen(false)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>

              {frozenSnapshot && (
                <button
                  onClick={() => { onClearSnapshot(); setOpen(false); }}
                  className="mb-2 flex w-full items-center gap-2 rounded-lg border p-2 text-left text-sm transition-colors hover:bg-[hsl(var(--muted))]"
                  style={{ borderColor: 'hsl(var(--border))' }}
                >
                  <Play className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} />
                  <span style={{ color: 'hsl(var(--popover-foreground))' }}>Return to Live</span>
                </button>
              )}

              <div className="mb-3 flex items-center gap-1.5 rounded-lg border p-2 text-xs"
                style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
                <Star className="h-3 w-3 shrink-0" style={{ color: 'hsl(var(--primary))' }} />
                <span style={{ color: 'hsl(var(--muted-foreground))' }}>Current Stardate:</span>
                <span className="font-medium tabular-nums" style={{ color: 'hsl(var(--foreground))' }}>{formatUniversalStardate(liveStardate, universe)}</span>
              </div>

              <Button
                size="sm"
                className="mb-3 w-full gap-1"
                onClick={() => setShowSaveForm(true)}
              >
                <Save className="h-3.5 w-3.5" /> Save Current Alignment
              </Button>

              {snapshots.length === 0 ? (
                <p className="py-4 text-center text-xs opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  No saved celestial snapshots yet.
                </p>
              ) : (
                <div className="max-h-64 space-y-1 overflow-y-auto">
                  {snapshots.map((snap) => {
                    const isActive = frozenSnapshot?.id === snap.id;
                    const isConfirming = confirmDeleteId === snap.id;
                    return (
                      <div key={snap.id}
                        className="rounded-lg border transition-colors"
                        style={{ borderColor: isActive ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: isActive ? 'hsl(var(--muted))' : 'transparent' }}
                      >
                        {isConfirming ? (
                          <div className="p-2">
                            <div className="flex items-center gap-1.5 text-xs" style={{ color: 'hsl(var(--destructive))' }}>
                              <AlertTriangle className="h-3 w-3" />
                              <span>Delete "{snap.name}"?</span>
                            </div>
                            <div className="mt-2 flex gap-1">
                              <Button variant="ghost" size="sm" className="h-6 flex-1 text-xs" onClick={() => setConfirmDeleteId(null)}>Cancel</Button>
                              <Button variant="destructive" size="sm" className="h-6 flex-1 text-xs" onClick={() => handleDelete(snap.id)}>Delete</Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 p-2">
                            <button
                              onClick={() => { onLoadSnapshot(snap); setOpen(false); }}
                              className="flex-1 min-w-0 text-left"
                            >
                              <div className="truncate text-sm font-medium" style={{ color: 'hsl(var(--popover-foreground))' }}>
                                {snap.name}
                              </div>
                              <div className="flex items-center gap-1 text-xs tabular-nums" style={{ color: 'hsl(var(--muted-foreground))' }}>
                                {snap.is_permanent && <Lock className="h-2.5 w-2.5" />}
                                {snap.star_date || formatUniversalStardate(snap.universal_stardate, universe)}
                              </div>
                            </button>
                            <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0"
                              onClick={() => setConfirmDeleteId(snap.id)}
                            >
                              <Trash2 className="h-3 w-3" style={{ color: 'hsl(var(--destructive))' }} />
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="p-3">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-bold" style={{ color: 'hsl(var(--popover-foreground))' }}>Save Alignment</h3>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowSaveForm(false)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="space-y-3">
                <div>
                  <Label>Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. The Great Conjunction"
                    className="mt-1" autoFocus />
                </div>
                <div className="flex items-center gap-1.5 rounded-lg border p-2 text-xs"
                  style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
                  <Star className="h-3 w-3 shrink-0" style={{ color: 'hsl(var(--primary))' }} />
                  <span style={{ color: 'hsl(var(--muted-foreground))' }}>Stardate:</span>
                  <span className="font-medium tabular-nums" style={{ color: 'hsl(var(--foreground))' }}>{formatUniversalStardate(liveStardate, universe)}</span>
                </div>
                <div>
                  <Label>Description (optional)</Label>
                  <Textarea value={description} onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe this celestial alignment..."
                    className="mt-1" rows={2} />
                </div>
                <p className="text-xs opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  Captures the complete state of all celestial bodies at this Stardate — a permanent historical record.
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => setShowSaveForm(false)}>Cancel</Button>
                  <Button size="sm" className="flex-1 gap-1" onClick={handleSave} disabled={saving || !name.trim()}>
                    <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save'}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}