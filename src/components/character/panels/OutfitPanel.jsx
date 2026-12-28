import React from 'react';
import { HEADGEAR, TORSO, LEGS, FEET, PALETTES } from '@/lib/character/catalog';
import PictureTiles from '../controls/PictureTiles';
import ColorField from '../controls/ColorField';
import { choose } from '@/lib/character/wearKinds';
import Wardrobe from '@/components/fashion/Wardrobe';
import OwnPieces from './OwnPieces';

const on = (k) => (o) => ({ hair: 'short', [k]: o.id });
export default function OutfitPanel({ a, set, assets, reloadAssets, name }) {
  const tiles = (label, k, options, near) => <PictureTiles label={label} part={k} near={near} a={a} options={options} value={a[k]} look={on(k)} onChange={(v) => set(choose(a, k, v))} />;
  return (
    <div className="space-y-5">
      <Wardrobe a={a} set={set} assets={assets} reloadAssets={reloadAssets} name={name} />
      <OwnPieces of="clothes" a={a} set={set} assets={assets} reloadAssets={reloadAssets} />
      <ColorField label="Main cloth" value={a.primary} swatches={PALETTES.cloth} onChange={(v) => set({ primary: v })} />
      <ColorField label="Accent cloth" value={a.secondary} swatches={PALETTES.cloth} onChange={(v) => set({ secondary: v })} />
      <ColorField label="Metal" value={a.metal} swatches={PALETTES.metal} onChange={(v) => set({ metal: v })} />
      {tiles('Torso', 'torso', TORSO, 'torso')}
      {tiles('Legs', 'legs', LEGS, 'legs')}
      {tiles('Feet', 'feet', FEET, 'feet')}
      {tiles('Headwear', 'headgear', HEADGEAR, 'crown')}
    </div>
  );
}
