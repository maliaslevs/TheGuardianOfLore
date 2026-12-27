import React from 'react';
import { EARS, HORNS, PALETTES, TAIL, TUSKS } from '@/lib/character/catalog';
import { RACE_PRESETS, becomes } from '@/lib/character/racePresets';
import useModelShelf from '@/hooks/useModelShelf';
import { raceId } from '@/lib/models/shelf';
import OptionChips, { FieldLabel } from '../controls/OptionChips';
import ColorField from '../controls/ColorField';
import Sliders from '../controls/Sliders';

const WINGS = [{ id: 'none', label: 'None' }, { id: 'wings_fairy', label: 'Fairy' }, { id: 'wings_feather', label: 'Feathered' }, { id: 'wings_bat', label: 'Bat' }];

// What someone is, and what comes with that: skin, ears, horns, tusks, wings and a tail, each as large as you like.
export default function SpeciesPanel({ a, set }) {
  const { shelf } = useModelShelf(), trait = (k, v) => set({ traits: { ...a.traits, [k]: v } }), wings = a.back?.startsWith('wings_') ? a.back : 'none';
  const rows = [['ears', 'Ear size', 0.6, 1.8], ...(a.horns !== 'none' ? [['horns', 'Horn size', 0.4, 1.8]] : []), ...(wings !== 'none' ? [['wings', 'Wing size', 0.5, 1.7]] : []), ...(a.tail !== 'none' ? [['tail', 'Tail size', 0.5, 1.6]] : [])];
  return (
    <div className="space-y-5">
      <div>
        <FieldLabel>Species</FieldLabel>
        <div className="grid grid-cols-3 gap-1.5">
          {RACE_PRESETS.filter((p) => a.race === p.id || !shelf.off.has(raceId(p.id))).map((p) => (
            <button key={p.id} type="button" onClick={() => set(becomes(a, p))}
              className={`rounded-md border px-2 py-2 text-xs font-medium ${a.race === p.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted'}`}>
              {p.label}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[11px] text-muted-foreground">Sets the body, face and features of a species. Hair and clothes stay as they are.</p>
      </div>
      <ColorField label="Skin" value={a.skin} swatches={PALETTES.skin} onChange={(v) => set({ skin: v })} />
      <OptionChips label="Ears" part="ears" options={EARS} value={a.ears} onChange={(v) => set({ ears: v })} />
      <OptionChips label="Horns" part="horns" options={HORNS} value={a.horns} onChange={(v) => set({ horns: v })} />
      {(a.horns !== 'none') && <ColorField label="Horn color" value={a.hornColor} swatches={PALETTES.horn} onChange={(v) => set({ hornColor: v })} />}
      <OptionChips label="Tusks" part="tusks" options={TUSKS} value={a.tusks} onChange={(v) => set({ tusks: v })} />
      <OptionChips label="Wings" options={WINGS} value={wings} onChange={(v) => set({ back: v })} />
      <OptionChips label="Tail" part="tail" options={TAIL} value={a.tail} onChange={(v) => set({ tail: v })} />
      <div className="space-y-3"><Sliders rows={rows} values={a.traits} onChange={trait} /></div>
    </div>
  );
}
