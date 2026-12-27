import React, { useState } from 'react';
import { PALETTES } from '@/lib/character/catalog';
import { UNDERTONES, toneNear, toneOf } from '@/lib/character/skinTones';
import OptionChips, { FieldLabel } from './OptionChips';
import ColorField from './ColorField';

const STEPS = Array.from({ length: 10 }, (_, i) => i / 9), LINE = Array.from({ length: 12 }, (_, i) => i / 11);

// The colour of skin: an undertone, and anywhere from the lightest to the deepest; below it the colours of other species
export default function SkinTone({ value, onChange }) {
  const [asked, setAsked] = useState('neutral'), { depth, under, off } = toneNear(value, asked), real = off < 14, tone = real ? under : asked, go = (d, u) => { setAsked(u); onChange(toneOf(d, u)); };
  return (
    <div className="space-y-3">
      <OptionChips label="Undertone" options={UNDERTONES} value={real ? tone : null} onChange={(u) => go(real ? depth : 0.35, u)} />
      <div>
        <FieldLabel>Skin tone</FieldLabel>
        <div className="flex gap-1">
          {STEPS.map((d) => { const c = toneOf(d, tone), on = real && Math.abs(depth - d) < 0.03; return <button key={d} type="button" aria-pressed={on} aria-label={`Skin tone ${Math.round(d * 9) + 1} of 10`} onClick={() => go(d, tone)} className={`h-7 min-w-0 flex-1 rounded-md border-2 ${on ? 'border-foreground' : 'border-transparent'}`} style={{ background: c }} />; })}
        </div>
        <input type="range" min={0} max={1} step={0.01} value={real ? depth : 0.35} aria-label="Skin tone, lightest to deepest" onChange={(e) => go(Number(e.target.value), tone)}
          className="mt-2 h-3 w-full cursor-pointer appearance-none rounded-full accent-primary" style={{ background: `linear-gradient(to right, ${LINE.map((d) => toneOf(d, tone)).join(', ')})` }} />
      </div>
      <ColorField label="Other skin colors" value={value} swatches={PALETTES.skin.slice(5)} onChange={onChange} />
    </div>
  );
}
