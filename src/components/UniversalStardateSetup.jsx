import React, { useState, useEffect } from 'react';
import { Star, X, Gauge, Anchor, Info, Flag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { base44 } from '@/api/base44Client';
import { getCurrentStardate, formatUniversalStardate, makeStardateAnchorUpdate } from '@/lib/universalStardate';
import { parseTie } from '@/lib/worldTime';
import { moveUniverse, refreshPaces } from '@/lib/worldTimeStore';

export default function UniversalStardateSetup({ universe, onClose, onSaved }) {
  const [epochName, setEpochName] = useState(universe?.stardate_epoch_name || 'SD');
  const [speed, setSpeed] = useState(universe?.stardate_speed ?? 1);
  const [manualStardate, setManualStardate] = useState('');
  const [defaultEventStardate, setDefaultEventStardate] = useState(universe?.default_event_stardate ?? '');
  const [liveStardate, setLiveStardate] = useState(getCurrentStardate(universe));
  const [saving, setSaving] = useState(false);
  const tied = !!parseTie(universe?.time_flow); // its pace follows from the world it is tied to

  useEffect(() => {
    const interval = setInterval(() => setLiveStardate(getCurrentStardate(universe)), 500);
    return () => clearInterval(interval);
  }, [universe]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updates = {
        stardate_epoch_name: epochName.trim() || 'SD',
        ...(!tied && { stardate_speed: speed }),
      };
      const byHand = manualStardate !== '' && !isNaN(Number(manualStardate));
      if (byHand) {
        // set below: a tied universe has to be lined up again as well
      } else if (universe?.stardate_anchor_time == null) {
        Object.assign(updates, makeStardateAnchorUpdate(0));
      } else if (!tied && speed !== (universe.stardate_speed ?? 1)) {
        // a new speed carries on from now; it doesn't rewrite the time already passed
        Object.assign(updates, makeStardateAnchorUpdate(getCurrentStardate(universe)));
      }
      updates.default_event_stardate = defaultEventStardate === '' ? null : Number(defaultEventStardate);
      if (byHand) await moveUniverse(universe, Number(manualStardate), updates);
      else { await base44.entities.Universe.update(universe.id, updates); await refreshPaces(); }
      if (onSaved) onSaved();
      if (onClose) onClose();
    } catch (err) {
      console.error(err);
    }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'hsl(var(--border))', background: 'linear-gradient(135deg, hsl(263 70% 15%), hsl(220 70% 10%))' }}>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: 'hsl(var(--primary))' }}>
              <Star className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Universal Stardate</h2>
              <p className="text-xs text-white/60">The authoritative time standard for this universe</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} className="text-white/60 hover:text-white">
            <X className="h-5 w-5" />
          </Button>
        </div>

        <div className="space-y-5 p-6">
          {/* Live Stardate Display */}
          <div className="rounded-xl border p-4 text-center" style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--muted))' }}>
            <p className="text-xs uppercase tracking-wider mb-1" style={{ color: 'hsl(var(--muted-foreground))' }}>Current Stardate</p>
            <p className="text-2xl font-bold tabular-nums" style={{ color: 'hsl(var(--primary))' }}>
              {formatUniversalStardate(liveStardate, { stardate_epoch_name: epochName })}
            </p>
          </div>

          {/* Epoch Name */}
          <div>
            <Label>Epoch Name</Label>
            <Input value={epochName} onChange={(e) => setEpochName(e.target.value)} className="mt-1" placeholder="SD, AE, BFC..." />
            <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Displayed before the Stardate value.</p>
          </div>

          {/* Speed */}
          {tied && <p data-tied className="rounded-lg border p-3 text-sm" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>This universe’s time is tied to another world, so its speed follows from that. <a href={`/multiverse/time?place=${universe.id}`} className="underline">Change it in Time across worlds</a></p>}
          <div hidden={tied}>
            <Label className="flex items-center gap-1.5"><Gauge className="h-3.5 w-3.5" /> Advancement Speed</Label>
            <div className="mt-1 flex items-center gap-3">
              <input type="range" min="0" max="10" step="0.1" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} className="flex-1 accent-[hsl(var(--primary))]" />
              <span className="w-12 text-right text-sm tabular-nums" style={{ color: 'hsl(var(--foreground))' }}>{speed.toFixed(1)}×</span>
            </div>
            <div className="mt-1 flex gap-2">
              {[0, 1, 5, 10].map((s) => (
                <button key={s} onClick={() => setSpeed(s)} className="text-xs px-2 py-0.5 rounded border hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>{s}×</button>
              ))}
            </div>
            <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>How many Stardate units pass per real second. 0 = frozen. A new speed carries on from the current Stardate.</p>
          </div>

          {/* Manual Set */}
          <div>
            <Label className="flex items-center gap-1.5"><Anchor className="h-3.5 w-3.5" /> Set Stardate Value (optional)</Label>
            <Input type="number" value={manualStardate} onChange={(e) => setManualStardate(e.target.value)} className="mt-1" placeholder={`Current: ${liveStardate.toFixed(2)}`} />
            <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Manually set the Stardate. It will continue advancing from here.</p>
          </div>

          {/* Default Event Stardate */}
          <div>
            <Label className="flex items-center gap-1.5"><Flag className="h-3.5 w-3.5" /> Default Stardate for New Events</Label>
            <Input type="number" step="0.01" value={defaultEventStardate} onChange={(e) => setDefaultEventStardate(e.target.value)} className="mt-1" placeholder={`Current: ${liveStardate.toFixed(2)}`} />
            <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>New timeline events will default to this Stardate. Leave blank to use the live Stardate.</p>
          </div>

          {/* Info */}
          <div className="rounded-lg border p-3 text-xs flex gap-2" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium mb-1" style={{ color: 'hsl(var(--foreground))' }}>How it works</p>
              <p>The Universal Stardate is persistent — it never resets between sessions and continuously increments. Every timeline event is stamped with the current Stardate. Planetary calendars map to this same Stardate for local dates.</p>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            <Star className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Configuration'}
          </Button>
        </div>
      </div>
    </div>
  );
}