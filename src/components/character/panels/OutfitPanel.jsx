import React from 'react';
import { HEADGEAR, TORSO, LEGS, FEET, PALETTES } from '@/lib/character/catalog';
import OptionChips from '../controls/OptionChips';
import ColorField from '../controls/ColorField';

export default function OutfitPanel({ a, set }) {
  return (
    <div className="space-y-5">
      <OptionChips label="Headwear" part="headgear" options={HEADGEAR} value={a.headgear} onChange={(v) => set({ headgear: v })} />
      <OptionChips label="Torso" part="torso" options={TORSO} value={a.torso} onChange={(v) => set({ torso: v })} />
      <OptionChips label="Legs" part="legs" options={LEGS} value={a.legs} onChange={(v) => set({ legs: v })} />
      <OptionChips label="Feet" part="feet" options={FEET} value={a.feet} onChange={(v) => set({ feet: v })} />
      <ColorField label="Main cloth" value={a.primary} swatches={PALETTES.cloth} onChange={(v) => set({ primary: v })} />
      <ColorField label="Accent cloth" value={a.secondary} swatches={PALETTES.cloth} onChange={(v) => set({ secondary: v })} />
      <ColorField label="Metal" value={a.metal} swatches={PALETTES.metal} onChange={(v) => set({ metal: v })} />
    </div>
  );
}