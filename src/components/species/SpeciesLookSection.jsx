import React, { useMemo, useState } from 'react';
import { Fish, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import useCharacterAssets from '@/hooks/useCharacterAssets';
import { lookOf } from '@/lib/sea/cards';
import SpeciesLookEditor, { shownLook } from './SpeciesLookEditor';
import SpeciesView from './SpeciesView';

// A species in 3D on its lore card, with a button to give it a body, colours and a size of its own.
export default function SpeciesLookSection({ entry, planet, onSaved }) {
  const [open, setOpen] = useState(false), [assets, reload, ready] = useCharacterAssets(), look = useMemo(() => lookOf(entry), [entry.appearance, entry.category]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mb-6 overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-foreground"><Fish className="h-4 w-4" />3D look</h2>
        <Button size="sm" onClick={() => setOpen(true)} className="gap-1"><Sparkles className="h-3.5 w-3.5" />{look?.look ? 'Customize' : 'Give it a 3D look'}</Button>
      </div>
      {look?.look ? <SpeciesView look={shownLook(look)} assets={ready ? assets : null} label={entry.title} className="relative h-72 bg-gradient-to-b from-sky-700 to-slate-900" /> : <p className="p-6 text-center text-sm text-muted-foreground">Upload a 3D model of this species, or start from one of the built-in sea creatures, and change its colours and size.</p>}
      {open && <SpeciesLookEditor entry={entry} planet={planet} onClose={() => setOpen(false)} onSaved={(kept) => { reload(); onSaved(kept); }} />}
    </div>
  );
}
