import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { MapPin, Globe2, Orbit, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Remove a merged multiversal resource from a settlement/kingdom, a planet, or its whole universe.
export default function MultiversalRemoveDialog({ records, universeName, worlds, onClose, onChanged }) {
  const [rows, setRows] = useState(records);
  const [settlements, setSettlements] = useState({});
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    const ids = [...new Set(records.map(r => r.settlement_id).filter(Boolean))];
    if (!ids.length) return;
    base44.entities.LoreEntry.filter({ id: { $in: ids } }).then(list =>
      setSettlements(Object.fromEntries(list.map(s => [s.id, s.title]))));
  }, [records]);

  const worldName = (wid) => worlds.find(w => w.id === wid)?.name || 'Universe-wide (global)';

  const run = async (key, fn) => { setBusy(key); await fn(); setBusy(null); onChanged(); };

  const clearSettlement = (r) => run(`s:${r.id}`, async () => {
    await base44.entities.TradeGood.update(r.id, { settlement_id: '' });
    setRows(prev => prev.map(x => x.id === r.id ? { ...x, settlement_id: '' } : x));
  });
  const removeRecord = (r) => run(`w:${r.id}`, async () => {
    await base44.entities.TradeGood.delete(r.id);
    setRows(prev => prev.filter(x => x.id !== r.id));
  });
  const removeAll = () => run('all', async () => {
    await Promise.all(rows.map(r => base44.entities.TradeGood.delete(r.id)));
    setRows([]);
  });

  useEffect(() => { if (rows.length === 0) onClose(); }, [rows.length]);

  const name = records[0]?.name;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border p-6 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Remove “{name}”</h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-4 w-4" /></Button>
        </div>
        <p className="mb-4 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Pick where to remove it from in {universeName || 'this universe'}.</p>
        <div className="max-h-80 space-y-2 overflow-y-auto">
          {rows.map(r => (
            <div key={r.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))' }}>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}><Globe2 className="h-3.5 w-3.5" /> {worldName(r.world_id)}</p>
                {r.settlement_id && (
                  <p className="flex items-center gap-1.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}><MapPin className="h-3 w-3" /> {settlements[r.settlement_id] || 'Settlement'}</p>
                )}
              </div>
              {r.settlement_id && (
                <Button variant="outline" size="sm" disabled={!!busy} onClick={() => clearSettlement(r)}>
                  {busy === `s:${r.id}` && <Loader2 className="h-3 w-3 animate-spin" />} From settlement
                </Button>
              )}
              <Button variant="outline" size="sm" disabled={!!busy} onClick={() => removeRecord(r)} style={{ color: 'hsl(var(--destructive))' }}>
                {busy === `w:${r.id}` && <Loader2 className="h-3 w-3 animate-spin" />} {r.world_id ? 'From planet' : 'Remove'}
              </Button>
            </div>
          ))}
        </div>
        <div className="mt-5 flex justify-between gap-2 border-t pt-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button variant="destructive" disabled={!!busy} onClick={removeAll} className="gap-2">
            {busy === 'all' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Orbit className="h-4 w-4" />} From entire universe
          </Button>
          <Button variant="outline" onClick={onClose}>Done</Button>
        </div>
      </div>
    </div>
  );
}