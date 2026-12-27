import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { MapPin, Globe2, Orbit, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Removes a resource at a chosen scope: its settlement/kingdom, this planet, or the whole universe.
export default function RemoveResourceDialog({ good, settlementName, worldName, onClose, onRemoved }) {
  const [scope, setScope] = useState(good.settlement_id ? 'settlement' : 'world');
  const [working, setWorking] = useState(false);

  const options = [
    good.settlement_id && { key: 'settlement', icon: MapPin, label: `From ${settlementName || 'its settlement'}`, desc: 'Unassign it from this settlement or kingdom. It stays on the planet.' },
    { key: 'world', icon: Globe2, label: `From ${worldName || 'this planet'}`, desc: 'Delete this resource from the planet only.' },
    { key: 'universe', icon: Orbit, label: 'From the entire universe', desc: `Delete every “${good.name}” on all planets in this universe, plus its global entry.` },
  ].filter(Boolean);

  const handleRemove = async () => {
    setWorking(true);
    if (scope === 'settlement') {
      await base44.entities.TradeGood.update(good.id, { settlement_id: '' });
    } else if (scope === 'world') {
      await base44.entities.TradeGood.delete(good.id);
    } else {
      const all = await base44.entities.TradeGood.filter({ universe_id: good.universe_id });
      const name = (good.name || '').trim().toLowerCase();
      const matches = all.filter(g => (g.name || '').trim().toLowerCase() === name);
      await Promise.all(matches.map(g => base44.entities.TradeGood.delete(g.id)));
    }
    setWorking(false);
    onRemoved(scope);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border p-6 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <h2 className="mb-1 text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Remove “{good.name}”</h2>
        <p className="mb-4 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Choose where to remove it from.</p>
        <div className="space-y-2">
          {options.map(({ key, icon: Icon, label, desc }) => (
            <button key={key} onClick={() => setScope(key)}
              className="flex w-full items-start gap-3 rounded-lg border-2 p-3 text-left transition-colors"
              style={{ borderColor: scope === key ? 'hsl(var(--destructive))' : 'hsl(var(--border))', background: 'hsl(var(--background))' }}>
              <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'hsl(var(--foreground))' }} />
              <div>
                <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{label}</p>
                <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{desc}</p>
              </div>
            </button>
          ))}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={working}>Cancel</Button>
          <Button variant="destructive" onClick={handleRemove} disabled={working} className="gap-2">
            {working && <Loader2 className="h-4 w-4 animate-spin" />} Remove
          </Button>
        </div>
      </div>
    </div>
  );
}