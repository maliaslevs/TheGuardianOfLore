import React from 'react';
import { HELD, BACK, TAIL } from '@/lib/character/catalog';
import OptionChips from '../controls/OptionChips';

export default function GearPanel({ a, set }) {
  return (
    <div className="space-y-5">
      <OptionChips label="Right hand" options={HELD} value={a.rightHand} onChange={(v) => set({ rightHand: v })} />
      <OptionChips label="Left hand" options={HELD} value={a.leftHand} onChange={(v) => set({ leftHand: v })} />
      <OptionChips label="Back" options={BACK} value={a.back} onChange={(v) => set({ back: v })} />
      <OptionChips label="Tail" options={TAIL} value={a.tail} onChange={(v) => set({ tail: v })} />
    </div>
  );
}