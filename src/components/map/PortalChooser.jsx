import React, { useEffect, useState } from 'react';
import { Sparkles, Plus } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { isPocket } from '@/lib/pocketUniverses';

const muted = { color: 'hsl(var(--muted-foreground))' };

// Placing a portal pin: which pocket universe it leads to (one of this
// universe's, or a new one).
// onPlace({ world } | { newName })
export default function PortalChooser({ open, universeId, onPlace, onCancel }) {
  const [pockets, setPockets] = useState(null);
  const [picked, setPicked] = useState(null);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !universeId) return;
    setPicked(null); setNewName(''); setBusy(false);
    base44.entities.World.filter({ universe_id: universeId }, 'name')
      .then((list) => setPockets(list.filter(isPocket))).catch(() => setPockets([]));
  }, [open, universeId]);

  const ready = !!picked || !!newName.trim();
  const place = async () => {
    if (!ready || busy) return;
    setBusy(true);
    try { await onPlace(picked ? { world: picked } : { newName: newName.trim() }); }
    finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Place a portal</DialogTitle>
          <DialogDescription>A portal leads to a pocket universe. That pocket universe then shows in this planet&rsquo;s Lore Library.</DialogDescription>
        </DialogHeader>
        {pockets === null ? <p className="text-xs" style={muted}>Loading…</p> : pockets.length > 0 && (
          <div className="max-h-56 space-y-1 overflow-y-auto rounded-md border p-1" style={{ borderColor: 'hsl(var(--border))' }}>
            {pockets.map((w) => (
              <button key={w.id} onClick={() => { setPicked(w); setNewName(''); }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-[hsl(var(--muted))]"
                style={picked?.id === w.id ? { background: 'hsl(var(--muted))', outline: '1px solid hsl(var(--primary))' } : {}}>
                <Sparkles className="h-4 w-4 shrink-0" style={{ color: 'hsl(var(--primary))' }} /> {w.name}
              </button>
            ))}
          </div>
        )}
        <div>
          <label className="flex items-center gap-1 text-xs font-medium" style={muted}><Plus className="h-3 w-3" /> Or a new pocket universe</label>
          <Input value={newName} onChange={(e) => { setNewName(e.target.value); setPicked(null); }} placeholder="e.g. The Hollow Realm"
            onKeyDown={(e) => { if (e.key === 'Enter') place(); }} className="mt-1" autoFocus={pockets?.length === 0} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>Cancel</Button>
          <Button onClick={place} disabled={!ready || busy}>Place portal</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
