import React from 'react';
import { HELD, BACK, TAIL } from '@/lib/character/catalog';
import PictureTiles from '../controls/PictureTiles';
import OwnPieces from './OwnPieces';
import HoldEditor from './HoldEditor';

const held = (o) => ({ rightHand: o.id }), back = (o) => ({ hair: 'short', back: o.id }), tail = (o) => ({ hair: 'short', tail: o.id });
export default function GearPanel({ a, set, assets, reloadAssets, body, grip, setGrip }) {
  // (one hand, one thing: gear of their own in it is put away)
  const take = (slot, v) => set({ [slot]: v, ...(v !== 'none' && a.customs.some((c) => c.slot === slot) && { customs: a.customs.filter((c) => c.slot !== slot) }) });
  return (
    <div className="space-y-5">
      <OwnPieces of="gear" a={a} set={set} assets={assets} reloadAssets={reloadAssets} />
      <HoldEditor a={a} set={set} assets={assets} reloadAssets={reloadAssets} body={body} grip={grip} setGrip={setGrip} />
      <PictureTiles label="Right hand" part="held" near="hand" a={a} options={HELD} value={a.rightHand} look={held} onChange={(v) => take('rightHand', v)} />
      <PictureTiles label="Left hand" part="held" near="hand" a={a} options={HELD} value={a.leftHand} look={held} onChange={(v) => take('leftHand', v)} />
      <PictureTiles label="Back" part="back" near="" behind a={a} options={BACK} value={a.back} look={back} onChange={(v) => set({ back: v })} />
      <PictureTiles label="Tail" part="tail" near="" behind a={a} options={TAIL} value={a.tail} look={tail} onChange={(v) => set({ tail: v })} />
    </div>
  );
}
