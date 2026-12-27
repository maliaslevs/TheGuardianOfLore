import React, { useState } from 'react';
import { X, Copy } from 'lucide-react';
import { copyLanguage } from '@/lib/copyLanguage';
import { deleteLanguage } from '@/lib/deleteLanguage';
import { toast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

export default function SyncLanguageModal({ language, universes, worlds, onClose, onSynced }) {
  const [targetUniverseId, setTargetUniverseId] = useState('');
  const [targetWorldId, setTargetWorldId] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [step, setStep] = useState('');

  const filteredWorlds = worlds.filter(w => w.universe_id === targetUniverseId);

  const handleSubmit = async () => {
    if (!targetUniverseId) return;
    setSyncing(true);
    try {
      const { words } = await copyLanguage(language, { universeId: targetUniverseId, worldId: targetWorldId, onStep: setStep });
      toast({ title: `Copied ${language.name}`, description: `${words} word${words === 1 ? '' : 's'}, with its affixes, scripts, fonts and grammar.` });
      onSynced();
    } catch (err) {
      console.error(err);
      if (err.partial) await deleteLanguage(err.partial).catch((e) => console.error(e)); // not half a language
      toast({ title: 'Not copied', description: 'The language could not be copied. Nothing was left behind; please try again.', variant: 'destructive' });
    }
    setSyncing(false); setStep('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <h2 className="text-xl font-bold flex items-center gap-2" style={{ color: 'hsl(var(--card-foreground))' }}>
            <Copy className="h-5 w-5" /> Copy "{language.name}"
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>
        <div className="space-y-4 p-6">
          <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Makes a separate copy of the whole language in another universe or planet: words, roots, recordings, affixes, grammar, phrasebook, scripts and fonts. Later changes to one do not change the other.
          </p>
          <div>
            <Label>Target Universe</Label>
            <select value={targetUniverseId} onChange={e => { setTargetUniverseId(e.target.value); setTargetWorldId(''); }} className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
              <option value="">— Select —</option>
              {universes.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
          {filteredWorlds.length > 0 && (
            <div>
              <Label>Target World (optional)</Label>
              <select value={targetWorldId} onChange={e => setTargetWorldId(e.target.value)} className="mt-1 w-full rounded-md border bg-transparent px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
                <option value="">— Universe-level —</option>
                {filteredWorlds.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
          )}
        </div>
        <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={syncing || !targetUniverseId}>{syncing ? step || 'Copying…' : 'Copy language'}</Button>
        </div>
      </div>
    </div>
  );
}