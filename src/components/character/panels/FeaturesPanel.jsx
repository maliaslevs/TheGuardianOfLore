import React from 'react';
import { EARS, FLUKES, HORNS, PALETTES, TAIL, TUSKS } from '@/lib/character/catalog';
import PictureTiles from '../controls/PictureTiles';
import ColorField from '../controls/ColorField';
import CharmFields from './CharmFields';
import { FIN_COLOR, TAIL_COLOR, hasTail } from '@/lib/character/merfolk';
import SkinTone from '../controls/SkinTone';
import Sliders from '../controls/Sliders';

const on = (k, more) => (o) => ({ hair: 'short', [k]: o.id, ...more }), fly = (o) => ({ hair: 'short', back: o.id });
const WINGS = [{ id: 'none', label: 'None' }, { id: 'wings_fairy', label: 'Fairy' }, { id: 'wings_feather', label: 'Feathered' }, { id: 'wings_bat', label: 'Bat' }];

// What comes with being of a kind: skin, ears, horns, tusks, wings and a tail, each as large as you like.
export default function FeaturesPanel({ a, set, range }) {
  const trait = (k, v) => set({ traits: { ...a.traits, [k]: v } }), wings = a.back?.startsWith('wings_') ? a.back : 'none';
  const rows = [['ears', 'Ear size'], ...(a.horns !== 'none' ? [['horns', 'Horn size']] : []), ...(wings !== 'none' ? [['wings', 'Wing size']] : []), ...(a.tail !== 'none' ? [['tail', 'Tail size']] : [])].map(([k, label]) => [k, label, ...range(k)]);
  return (
    <div className="space-y-5">
      <SkinTone value={a.skin} onChange={(v) => set({ skin: v })} />
      <PictureTiles label="Ears" part="ears" near="crown" a={a} look={on('ears')} options={EARS} value={a.ears} onChange={(v) => set({ ears: v })} />
      <PictureTiles label="Horns" part="horns" near="crown" a={a} look={on('horns')} options={HORNS} value={a.horns} onChange={(v) => set({ horns: v })} />
      {(a.horns !== 'none') && <ColorField label="Horn color" value={a.hornColor} swatches={PALETTES.horn} onChange={(v) => set({ hornColor: v })} />}
      <PictureTiles label="Tusks" part="tusks" near="face" a={a} look={on('tusks')} options={TUSKS} value={a.tusks} onChange={(v) => set({ tusks: v })} />
      <PictureTiles label="Wings" near="" behind a={a} look={fly} options={WINGS} value={wings} onChange={(v) => set({ back: v })} />
      <PictureTiles label="Tail" part="tail" near="" behind a={a} look={on('tail')} options={TAIL} value={a.tail} onChange={(v) => set({ tail: v })} />
      {hasTail(a) && <>
        <PictureTiles label="Tail fin" near="" behind a={a} look={on('fluke')} options={FLUKES} value={a.fluke} onChange={(v) => set({ fluke: v })} />
        <ColorField label="Scales" value={a.tailColor || TAIL_COLOR} swatches={PALETTES.scales} onChange={(v) => set({ tailColor: v })} />
        <ColorField label="Fins" value={a.finColor || FIN_COLOR} swatches={[FIN_COLOR, '#f6b26b', '#c7a6f0', '#f3a6c0', '#4fb0a5', '#e9e2b0', ...PALETTES.scales.slice(0, 5)]} onChange={(v) => set({ finColor: v })} />
        <CharmFields charm={a.charm} onChange={(v) => set({ charm: { ...a.charm, ...v } })} />
      </>}
      <div className="space-y-3"><Sliders rows={rows} values={a.traits} onChange={trait} /></div>
    </div>
  );
}
