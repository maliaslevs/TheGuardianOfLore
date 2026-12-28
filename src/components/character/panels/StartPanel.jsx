import React from 'react';
import { READY_MADE } from '@/lib/character/readyMade';
import { asTypical, dressedAs, isPlainPerson } from '@/lib/character/species';
import PictureTiles from '../controls/PictureTiles';

const same = (a, { look }) => ['skin', 'eyes', 'hair', 'hairColor'].every((k) => a[k] === look[k]);
const lookOf = (o) => o.look;
// Someone to begin with: a typical one of their species, or a ready-made person.
export default function StartPanel({ a, set, species = [] }) {
  const model = species[0]?.looks[0].look, all = species.flatMap((s) => s.looks.map((l) => ({ id: `${s.id}:${l.id}`, label: species.length > 1 ? `${s.title}: ${l.name}` : l.name, look: l.look, from: `${s.id}:${l.id}` }))), plain = !model || isPlainPerson(model);
  return (
    <div className="space-y-5">
      {all.length > 0 && (
        <div>
          <PictureTiles label={species.length > 1 ? 'Typical of their species' : `Typical ${species[0].title}`} cols={3} near="" a={a} options={all} value={null} look={lookOf} empty={null} onChange={(_, o) => set((now) => asTypical(o.look, now, o.from))} />
          <p className="mt-1.5 text-[11px] text-muted-foreground">Starts again from the species’ own model. You change these models on the species’ card.</p>
        </div>
      )}
      <div>
        <PictureTiles label={plain ? 'Ready-made people' : 'Hair and clothes of'} cols={3} near="bust" a={a} options={READY_MADE} value={plain ? READY_MADE.find((p) => same(a, p))?.id : null} look={lookOf} empty={null} onChange={(_, o) => set((now) => dressedAs(now, o, model || now))} />
        <p className="mt-1.5 text-[11px] text-muted-foreground">{plain ? 'This replaces their looks and clothes.' : 'Their body, face and skin stay those of their species.'} Undo brings back who was there.</p>
      </div>
    </div>
  );
}
