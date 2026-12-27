import React from 'react';
import { READY_MADE, startFrom } from '@/lib/character/readyMade';
import PictureTiles from '../controls/PictureTiles';

const same = (a, { look }) => ['skin', 'eyes', 'hair', 'hairColor'].every((k) => a[k] === look[k]);
const lookOf = (o) => o.look;
// Someone to begin with.
export default function StartPanel({ a, set }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Start from whoever is closest to the person you have in mind, then change anything you like.</p>
      <PictureTiles label="Ready-made people" cols={3} near="bust" a={a} options={READY_MADE} value={READY_MADE.find((p) => same(a, p))?.id} look={lookOf} empty={null} onChange={(_, o) => set((now) => startFrom(now, o))} />
      <p className="text-[11px] text-muted-foreground">This replaces their looks and clothes. Undo brings back who was there.</p>
    </div>
  );
}
