import React from 'react';
import { HEADGEAR, TORSO, LEGS, FEET, PALETTES } from '@/lib/character/catalog';
import PictureTiles from '../controls/PictureTiles';
import ColorField from '../controls/ColorField';
import { choose } from '@/lib/character/wearKinds';
import Wardrobe from '@/components/fashion/Wardrobe';
import { canLand, hasTail, onLand } from '@/lib/character/merfolk';
import OwnPieces from './OwnPieces';

const on = (k) => (o) => ({ hair: 'short', [k]: o.id });
export default function OutfitPanel({ a: given, set, assets, reloadAssets, name }) {
  const mer = hasTail(given), ashore = canLand(given), a = onLand(given);
  const tiles = (label, k, options, near) => <PictureTiles label={label} part={k} near={near} a={a} options={options} value={a[k]} look={on(k)} onChange={(v) => set(choose(a, k, v))} />;
  return (
    <div className="space-y-5">
      <Wardrobe a={given} set={set} assets={assets} reloadAssets={reloadAssets} name={name} />
      {mer && <p className="rounded-md border border-border bg-muted/40 p-2 text-xs text-foreground">{ashore ? 'Shown with legs, as they are on land. In the water they have their tail.' : 'They have a tail, so nothing is worn on legs or feet. Turn on Legs on land under Features to dress them for the shore.'}</p>}
      <OwnPieces of="clothes" a={a} set={set} assets={assets} reloadAssets={reloadAssets} />
      <ColorField label="Main cloth" value={a.primary} swatches={PALETTES.cloth} onChange={(v) => set({ primary: v })} />
      <ColorField label="Accent cloth" value={a.secondary} swatches={PALETTES.cloth} onChange={(v) => set({ secondary: v })} />
      <ColorField label="Metal" value={a.metal} swatches={PALETTES.metal} onChange={(v) => set({ metal: v })} />
      {tiles('Torso', 'torso', TORSO, 'torso')}
      {(!mer || ashore) && tiles('Legs', 'legs', LEGS, 'legs')}
      {(!mer || ashore) && tiles('Feet', 'feet', FEET, 'feet')}
      {tiles('Headwear', 'headgear', HEADGEAR, 'crown')}
    </div>
  );
}
