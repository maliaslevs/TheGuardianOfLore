import React from 'react';
import { FACIAL_HAIR, HAIR_STYLES, PALETTES } from '@/lib/character/catalog';
import OptionChips from '../controls/OptionChips';
import PictureTiles from '../controls/PictureTiles';
import ColorField from '../controls/ColorField';
import { choose } from '@/lib/character/wearKinds';
import OwnPieces from './OwnPieces';

const LOOKS = [{ id: 'locks', label: 'Thick locks' }, { id: 'fine', label: 'Fine strands' }], hairOf = (o) => ({ hair: o.id }), beardOf = (o) => ({ hair: 'short', facialHair: o.id });

export default function HairPanel({ a, set, assets, reloadAssets }) {
  return (
    <div className="space-y-5">
      <OwnPieces of="hair" a={a} set={set} assets={assets} reloadAssets={reloadAssets} />
      <ColorField label="Hair color" value={a.hairColor} swatches={PALETTES.hair} onChange={(v) => set({ hairColor: v })} />
      <PictureTiles label="Hair" part="hair" near="hair" a={a} options={HAIR_STYLES} value={a.hair} look={hairOf} onChange={(v) => set(choose(a, 'hair', v))} />
      <div>
        <ColorField label="Color at the tips" value={a.hairTip || a.hairColor} swatches={PALETTES.hair} onChange={(v) => set({ hairTip: v })} />
        {a.hairTip && <button type="button" onClick={() => set({ hairTip: null })} className="mt-1 text-[11px] text-muted-foreground underline-offset-2 hover:underline">One color all over again</button>}
      </div>
      <OptionChips label="Made of" options={LOOKS} value={a.hairLook} onChange={(v) => set({ hairLook: v })} />
      <PictureTiles label="Facial hair" part="beard" near="face" a={a} options={FACIAL_HAIR} value={a.facialHair} look={beardOf} onChange={(v) => set({ facialHair: v })} />
    </div>
  );
}
