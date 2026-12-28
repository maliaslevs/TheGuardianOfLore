import React, { useState } from 'react';
import CharacterAppearanceSection from '@/components/character/CharacterAppearanceSection';
import { hasLook } from '@/lib/character/species';
import { lookOf } from '@/lib/sea/cards';
import SpeciesLookSection from './SpeciesLookSection';

// How a species looks in 3D, on its lore card. Shaped like a person: its typical models, and the sizes its characters keep to.
// Shaped like a creature: a body, colours and a size, and how it moves. A card may hold both; what it is by its fields comes first.
const KINDS = [['person', 'A person'], ['creature', 'A creature']];
const first = (card) => { const person = hasLook(card), creature = !!lookOf(card)?.look; return person !== creature ? (person ? 'person' : 'creature') : card.is_sentient ? 'person' : 'creature'; };
export default function SpeciesBody({ entry, planet, onSaved }) {
  const plant = entry.species_subtype === 'plant', [picked, setPicked] = useState(''), kind = plant ? 'creature' : picked || first(entry);
  return (
    <div>
      {!plant && <div className="mb-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground" role="group" aria-label="What this species is shaped like">Shaped like
        <span className="flex gap-1 rounded-lg bg-muted p-1">{KINDS.map(([k, label]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setPicked(k)} className={`rounded-md px-3 py-1 text-xs font-medium ${kind === k ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-card'}`}>{label}</button>)}</span></div>}
      {kind === 'person' ? <CharacterAppearanceSection key={`look:${entry.id}`} entry={entry} onSaved={onSaved} /> : <SpeciesLookSection key={`creature:${entry.id}`} entry={entry} planet={planet} onSaved={onSaved} />}
    </div>
  );
}
