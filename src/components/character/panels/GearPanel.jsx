import React from 'react';
import { HELD, BACK, TAIL } from '@/lib/character/catalog';
import PictureTiles from '../controls/PictureTiles';

const held = (o) => ({ rightHand: o.id }), back = (o) => ({ hair: 'short', back: o.id }), tail = (o) => ({ hair: 'short', tail: o.id });
export default function GearPanel({ a, set }) {
  return (
    <div className="space-y-5">
      <PictureTiles label="Right hand" part="held" near="hand" a={a} options={HELD} value={a.rightHand} look={held} onChange={(v) => set({ rightHand: v })} />
      <PictureTiles label="Left hand" part="held" near="hand" a={a} options={HELD} value={a.leftHand} look={held} onChange={(v) => set({ leftHand: v })} />
      <PictureTiles label="Back" part="back" near="" behind a={a} options={BACK} value={a.back} look={back} onChange={(v) => set({ back: v })} />
      <PictureTiles label="Tail" part="tail" near="" behind a={a} options={TAIL} value={a.tail} look={tail} onChange={(v) => set({ tail: v })} />
    </div>
  );
}
