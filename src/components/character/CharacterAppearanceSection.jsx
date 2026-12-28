import React, { useMemo, useState } from 'react';
import { PersonStanding, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { parseAppearance } from '@/lib/character/catalog';
import { LIMITS, asTypical, metres, readSpecies } from '@/lib/character/species';
import useCharacterAssets from '@/hooks/useCharacterAssets';
import useSpecies from '@/hooks/useSpecies';
import CharacterViewport from './CharacterViewport';
import CharacterCreator from './CharacterCreator';

// 3D appearance on a character's lore page, or the typical models of a species on its own, with a button to open the creator.
export default function CharacterAppearanceSection({ entry, onSaved }) {
  const own = entry.category === 'species', [open, setOpen] = useState(false), [at, setAt] = useState('');
  const [assets, reloadAssets] = useCharacterAssets(), { mine } = useSpecies(entry, !own && !entry.appearance);
  const kind = useMemo(() => (own ? readSpecies(entry) : null), [own, entry]), one = kind && (kind.looks.find((l) => l.id === at) || kind.looks[0]), model = mine[0]?.looks[0];
  const look = useMemo(() => (own ? asTypical(one.look) : entry.appearance ? parseAppearance(entry.appearance) : model ? asTypical(model.look) : null), [own, one, entry.appearance, model]);
  const set = kind ? Object.keys(LIMITS).filter((k) => kind.limits[k]) : [];

  return (
    <div className="mb-8 overflow-hidden rounded-xl border border-border bg-card">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-foreground"><PersonStanding className="h-4 w-4" />{own ? 'Typical models and sizes' : 'Appearance'}</h2>
        <Button size="sm" onClick={() => setOpen(true)} className="gap-1">
          <Sparkles className="h-3.5 w-3.5" />{own ? (kind.given ? 'Change' : 'Create model') : entry.appearance ? 'Customize' : 'Create appearance'}
        </Button>
      </div>
      {look ? <CharacterViewport appearance={look} assets={assets} className="relative h-80 bg-gradient-to-b from-muted to-card" /> : (
        <p className="p-8 text-center text-sm text-muted-foreground">
          Design this character in 3D: body, face, hair, outfit and gear, or bring your own 3D characters, hair, clothes and gear.
        </p>
      )}
      {!own && !entry.appearance && look && <p className="border-t border-border px-4 py-3 text-sm text-muted-foreground">This is a typical {mine[0].title}. {entry.title} looks like this until you create their own appearance.</p>}
      {own && (
        <div className="space-y-2 border-t border-border px-4 py-3 text-sm text-muted-foreground">
          {kind.looks.length > 1 && <div className="flex flex-wrap gap-1.5">{kind.looks.map((l) => <button key={l.id} type="button" aria-pressed={l === one} onClick={() => setAt(l.id)} className={`rounded-md border px-2.5 py-1 text-xs ${l === one ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted'}`}>{l.name}</button>)}</div>}
          <p>{kind.given ? kind.looks.length > 1 ? 'Characters of this species begin as one of these.' : 'Characters of this species begin like this.' : 'A first guess from the name. Create the model to make it your own: characters of this species begin with it.'}</p>
          {set.length > 0 && <p>{set.slice(0, 4).map((k) => `${LIMITS[k].label} ${kind.limits[k].map((v) => (k === 'height' ? metres(v) : `${Math.round(v * 100)}%`)).join(' to ')}`).join(' · ')}{set.length > 4 ? ` · and ${set.length - 4} more limits` : ''}</p>}
        </div>
      )}
      {open && (
        <CharacterCreator entry={entry} onClose={() => setOpen(false)}
          onSaved={(updated) => { reloadAssets(); onSaved(updated); }} />
      )}
    </div>
  );
}
