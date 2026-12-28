import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { RACE_PRESETS, becomes } from '@/lib/character/racePresets';
import { READY_MADE } from '@/lib/character/readyMade';
import { MOST_MODELS, addModel, dressedAs, dropModel, isPlainPerson, nameModel, showModel } from '@/lib/character/species';
import { raceId } from '@/lib/models/shelf';
import PictureTiles from '../controls/PictureTiles';
import { FieldLabel } from '../controls/OptionChips';

const kind = (p) => ({ hair: 'short', ...p.patch, back: 'none' }), away = (p, shelf) => shelf.off.has(raceId(p.id)), lookOf = (o) => o.look;
// The typical models of a species: what its characters begin as.
export default function TypicalPanel({ a, set }) {
  const { looks, at } = a.species;
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <FieldLabel>Typical models</FieldLabel>
        <p className="text-xs text-muted-foreground">Characters of this species begin as one of these. Make one for each kind you often need, such as women, men, elders or a clan.</p>
        {looks.map((l) => (
          <div key={l.id} className={`flex items-center gap-2 rounded-md border px-2 py-1.5 ${l.id === at ? 'border-primary bg-primary/10' : 'border-border bg-card'}`}>
            <input type="radio" name="typical" checked={l.id === at} onChange={() => set((now) => showModel(now, l.id))} aria-label={`Show ${l.name}`} className="accent-[hsl(var(--primary))]" />
            <Input value={l.name} onChange={(e) => { const v = e.target.value.slice(0, 40); set((now) => nameModel(now, l.id, v), `name:${l.id}`); }} aria-label="Name of this model" className="h-7 flex-1 border-0 bg-transparent px-1 text-sm shadow-none" />
            {looks.length > 1 && <button type="button" onClick={() => set((now) => dropModel(now, l.id))} aria-label={`Remove ${l.name}`} title="Remove (Undo brings it back)" className="p-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>}
          </div>
        ))}
        {looks.length < MOST_MODELS && <button type="button" onClick={() => set((now) => addModel(now))} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-foreground hover:bg-muted"><Plus className="h-3 w-3" /> Add another, from the one on show</button>}
      </div>
      <div>
        <PictureTiles label="Start this model from" a={a} options={RACE_PRESETS} value={a.race} near="crown" look={kind} off={away} empty={null} onChange={(_, p) => set(becomes(a, p))} />
        <p className="mt-1.5 text-[11px] text-muted-foreground">Sets the body, face and features. For something else entirely, build it in the Parts tab or bring a whole model in the Models tab.</p>
      </div>
      <PictureTiles label={isPlainPerson(a) ? 'Or from a person' : 'Hair and clothes of'} cols={3} near="bust" a={a} options={READY_MADE} value={null} look={lookOf} empty={null} onChange={(_, o) => set((now) => ({ ...dressedAs(now, o, now), species: now.species }))} />
    </div>
  );
}
