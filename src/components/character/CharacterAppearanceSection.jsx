import React, { useMemo, useState } from 'react';
import { PersonStanding, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { parseAppearance } from '@/lib/character/catalog';
import useCharacterAssets from '@/hooks/useCharacterAssets';
import CharacterViewport from './CharacterViewport';
import CharacterCreator from './CharacterCreator';

// 3D appearance preview on a character's lore page, with a button to open the creator.
export default function CharacterAppearanceSection({ entry, onSaved }) {
  const [open, setOpen] = useState(false);
  const [assets, reloadAssets] = useCharacterAssets();
  const appearance = useMemo(() => parseAppearance(entry.appearance), [entry.appearance]);

  return (
    <div className="mb-8 overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-foreground"><PersonStanding className="h-4 w-4" />Appearance</h2>
        <Button size="sm" onClick={() => setOpen(true)} className="gap-1">
          <Sparkles className="h-3.5 w-3.5" />{entry.appearance ? 'Customize' : 'Create appearance'}
        </Button>
      </div>
      {entry.appearance ? (
        <CharacterViewport appearance={appearance} assets={assets} className="relative h-80 bg-gradient-to-b from-muted to-card" />
      ) : (
        <p className="p-8 text-center text-sm text-muted-foreground">
          Design this character in 3D: body, face, hair, outfit and gear, or bring your own 3D models.
        </p>
      )}
      {open && (
        <CharacterCreator entry={entry} onClose={() => setOpen(false)}
          onSaved={(updated) => { reloadAssets(); onSaved(updated); }} />
      )}
    </div>
  );
}