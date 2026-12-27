import React from 'react';
import { FACIAL_HAIR, HAIR_STYLES, PALETTES } from '@/lib/character/catalog';
import OptionChips from '../controls/OptionChips';
import ColorField from '../controls/ColorField';

const LOOKS = [{ id: 'locks', label: 'Thick locks' }, { id: 'fine', label: 'Fine strands' }];

export default function HairPanel({ a, set }) {
  return (
    <div className="space-y-5">
      <OptionChips label="Hair" part="hair" options={HAIR_STYLES} value={a.hair} onChange={(v) => set({ hair: v })} />
      <ColorField label="Hair color" value={a.hairColor} swatches={PALETTES.hair} onChange={(v) => set({ hairColor: v })} />
      <div>
        <ColorField label="Color at the tips" value={a.hairTip || a.hairColor} swatches={PALETTES.hair} onChange={(v) => set({ hairTip: v })} />
        {a.hairTip && <button type="button" onClick={() => set({ hairTip: null })} className="mt-1 text-[11px] text-muted-foreground underline-offset-2 hover:underline">One color all over again</button>}
      </div>
      <OptionChips label="Made of" options={LOOKS} value={a.hairLook} onChange={(v) => set({ hairLook: v })} />
      <OptionChips label="Facial hair" part="beard" options={FACIAL_HAIR} value={a.facialHair} onChange={(v) => set({ facialHair: v })} />
    </div>
  );
}
