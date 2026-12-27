import React from 'react';
import { HAIR_STYLES, FACIAL_HAIR, EARS, HORNS, PALETTES } from '@/lib/character/catalog';
import OptionChips from '../controls/OptionChips';
import ColorField from '../controls/ColorField';

export default function HeadPanel({ a, set }) {
  return (
    <div className="space-y-5">
      <OptionChips label="Hair" options={HAIR_STYLES} value={a.hair} onChange={(v) => set({ hair: v })} />
      <ColorField label="Hair color" value={a.hairColor} swatches={PALETTES.hair} onChange={(v) => set({ hairColor: v })} />
      <OptionChips label="Facial hair" options={FACIAL_HAIR} value={a.facialHair} onChange={(v) => set({ facialHair: v })} />
      <ColorField label="Eyes" value={a.eyes} swatches={PALETTES.eyes} onChange={(v) => set({ eyes: v })} />
      <OptionChips label="Ears" options={EARS} value={a.ears} onChange={(v) => set({ ears: v })} />
      <OptionChips label="Horns" options={HORNS} value={a.horns} onChange={(v) => set({ horns: v })} />
      {a.horns !== 'none' && (
        <ColorField label="Horn color" value={a.hornColor} swatches={PALETTES.horn} onChange={(v) => set({ hornColor: v })} />
      )}
    </div>
  );
}