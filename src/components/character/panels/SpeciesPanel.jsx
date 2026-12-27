import React from 'react';
import { EARS, HORNS, PALETTES, TAIL, TUSKS } from '@/lib/character/catalog';
import { RACE_PRESETS, becomes } from '@/lib/character/racePresets';
import { raceId } from '@/lib/models/shelf';
import PictureTiles from '../controls/PictureTiles';
import ColorField from '../controls/ColorField';
import SkinTone from '../controls/SkinTone';
import Sliders from '../controls/Sliders';

const kind = (p) => ({ hair: 'short', ...p.patch, back: 'none' }), away = (p, shelf) => shelf.off.has(raceId(p.id)), on = (k, more) => (o) => ({ hair: 'short', [k]: o.id, ...more }), fly = (o) => ({ hair: 'short', back: o.id });
const WINGS = [{ id: 'none', label: 'None' }, { id: 'wings_fairy', label: 'Fairy' }, { id: 'wings_feather', label: 'Feathered' }, { id: 'wings_bat', label: 'Bat' }];

// What someone is, and what comes with that: skin, ears, horns, tusks, wings and a tail, each as large as you like.
export default function SpeciesPanel({ a, set }) {
  const trait = (k, v) => set({ traits: { ...a.traits, [k]: v } }), wings = a.back?.startsWith('wings_') ? a.back : 'none';
  const rows = [['ears', 'Ear size', 0.6, 1.8], ...(a.horns !== 'none' ? [['horns', 'Horn size', 0.4, 1.8]] : []), ...(wings !== 'none' ? [['wings', 'Wing size', 0.5, 1.7]] : []), ...(a.tail !== 'none' ? [['tail', 'Tail size', 0.5, 1.6]] : [])];
  return (
    <div className="space-y-5">
      <div>
        <PictureTiles label="Species" a={a} options={RACE_PRESETS} value={a.race} near="crown" look={kind} off={away} empty={null} onChange={(_, p) => set(becomes(a, p))} />
        <p className="mt-1.5 text-[11px] text-muted-foreground">Sets the body, face and features of a species. Hair and clothes stay as they are.</p>
      </div>
      <SkinTone value={a.skin} onChange={(v) => set({ skin: v })} />
      <PictureTiles label="Ears" part="ears" near="crown" a={a} look={on('ears')} options={EARS} value={a.ears} onChange={(v) => set({ ears: v })} />
      <PictureTiles label="Horns" part="horns" near="crown" a={a} look={on('horns')} options={HORNS} value={a.horns} onChange={(v) => set({ horns: v })} />
      {(a.horns !== 'none') && <ColorField label="Horn color" value={a.hornColor} swatches={PALETTES.horn} onChange={(v) => set({ hornColor: v })} />}
      <PictureTiles label="Tusks" part="tusks" near="face" a={a} look={on('tusks')} options={TUSKS} value={a.tusks} onChange={(v) => set({ tusks: v })} />
      <PictureTiles label="Wings" near="" behind a={a} look={fly} options={WINGS} value={wings} onChange={(v) => set({ back: v })} />
      <PictureTiles label="Tail" part="tail" near="" behind a={a} look={on('tail')} options={TAIL} value={a.tail} onChange={(v) => set({ tail: v })} />
      <div className="space-y-3"><Sliders rows={rows} values={a.traits} onChange={trait} /></div>
    </div>
  );
}
