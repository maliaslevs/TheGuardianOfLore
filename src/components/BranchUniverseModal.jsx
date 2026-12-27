import React, { useState } from 'react';
import { X, GitBranch, Loader2, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { duplicateUniverse } from '@/lib/duplicateUniverse';
import { getCurrentStardate, formatUniversalStardate } from '@/lib/universalStardate';

export default function BranchUniverseModal({ sourceUniverse, universe, onClose, onBranched }) {
  const [name, setName] = useState(`${sourceUniverse.name} — Branch`);
  const [branchStardate, setBranchStardate] = useState(() => {
    const sd = getCurrentStardate(universe || sourceUniverse);
    return Number(sd.toFixed(2));
  });
  const [note, setNote] = useState('');
  const [branching, setBranching] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!name.trim() || branching) return;
    setBranching(true); setError('');
    try {
      const created = await duplicateUniverse(sourceUniverse, name.trim(), {
        parent_universe_id: sourceUniverse.id,
        branch_stardate: Number(branchStardate) || 0,
        branch_note: note.trim(),
      });
      if (onBranched) onBranched(created);
    } catch (e) {
      console.error(e);
      setError(e?.message || 'Branching failed. Please try again.');
    }
    setBranching(false);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border p-6 shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: 'hsl(var(--primary))' }}>
            <GitBranch className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <div>
            <h2 className="text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Branch Universe</h2>
            <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Create a new universe linked as a branch of <span className="font-medium">{sourceUniverse.name}</span>, copying all of its content.
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <Label>Branch Name</Label>
            <Input value={name} onChange={e => setName(e.target.value)} className="mt-1" autoFocus />
          </div>
          <div>
            <Label>Branch Stardate</Label>
            <Input type="number" step="0.01" value={branchStardate} onChange={e => setBranchStardate(e.target.value)} className="mt-1 tabular-nums" />
            <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              The point in the parent timeline where this branch diverges. {formatUniversalStardate(Number(branchStardate) || 0, universe || sourceUniverse)}
            </p>
          </div>
          <div>
            <Label>Branch Note</Label>
            <Textarea value={note} onChange={e => setNote(e.target.value)} rows={2} placeholder="What changed in this timeline branch?" className="mt-1" />
          </div>
          {error && (
            <div className="flex items-center gap-2 rounded-lg border p-3 text-sm" style={{ borderColor: 'hsl(var(--destructive) / 0.4)', background: 'hsl(var(--destructive) / 0.08)', color: 'hsl(var(--destructive))' }}>
              <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={branching || !name.trim()} className="gap-2">
            {branching ? <Loader2 className="h-4 w-4 animate-spin" /> : <GitBranch className="h-4 w-4" />}
            {branching ? 'Branching...' : 'Create Branch'}
          </Button>
        </div>
      </div>
    </div>
  );
}