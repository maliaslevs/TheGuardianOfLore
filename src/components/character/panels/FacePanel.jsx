import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { PALETTES } from '@/lib/character/catalog';
import { BROWS, DEFAULT_FACE, EXPRESSIONS, EYE_SHAPES, FACE_SHAPES, LIPS, NOSES, PUPILS } from '@/lib/character/face/spec';
import OptionChips from '../controls/OptionChips';
import ColorField from '../controls/ColorField';
import RangeField from '../controls/RangeField';
import Sliders from '../controls/Sliders';

const pct = (v) => `${Math.round(v * 100)}%`;
const PARTS = [{ id: 'shape', label: 'Shape' }, { id: 'eyes', label: 'Eyes' }, { id: 'brows', label: 'Brows' }, { id: 'nose', label: 'Nose' }, { id: 'lips', label: 'Lips' }, { id: 'skin', label: 'Skin and make-up' }];
const SLIDERS = {
  shape: [['jaw', 'Jaw width', 0.75, 1.35], ['chin', 'Chin length', -1, 1], ['cheeks', 'Cheek fullness', 0.4, 1.8], ['long', 'Face length', -1, 1]],
  eyes: [['eyeSize', 'Eye size', 0.75, 1.3], ['eyeTilt', 'Tilt', -1, 1], ['eyeApart', 'Spacing', 0.88, 1.12], ['eyeDepth', 'Depth', -1, 1]],
  brows: [['browHigh', 'Height', -1, 1], ['browArch', 'Arch', -1, 1], ['brows', 'Thickness', 0.4, 1.8]],
  nose: [['noseWidth', 'Width', 0.6, 1.6], ['bridge', 'Bridge height', 0, 2.2], ['noseUp', 'Tip turned up', -1, 1], ['noseLong', 'Length', -1, 1]],
  lips: [['lipUp', 'Upper lip', 0.4, 1.7], ['lipLow', 'Lower lip', 0.4, 1.7], ['mouth', 'Mouth width', 0.78, 1.28], ['corners', 'Corners', -1, 1]],
};
const SKIN_SLIDERS = [['freckles', 'Freckles'], ['blemishes', 'Spots and moles'], ['shine', 'Shine on forehead and nose'], ['pores', 'Pores']];

// The face, one part at a time: a ready-made kind to begin with, and sliders to make it theirs.
export default function FacePanel({ a, set }) {
  const [part, setPart] = useState('shape'), f = a.face, put = (k, v) => set({ face: { ...a.face, [k]: v } });
  const reset = () => { const own = (part === 'skin' ? ['blush', 'makeup', 'shade', 'lipColor'] : SLIDERS[part].map(([k]) => k)).concat(part === 'eyes' ? ['lashes'] : []); set({ face: { ...a.face, ...Object.fromEntries(own.map((k) => [k, DEFAULT_FACE[k]])) } }); };
  return (
    <div className="space-y-5">
      <OptionChips label="Expression" options={EXPRESSIONS} value={f.mood} onChange={(v) => put('mood', v)} />
      <RangeField label="Style" value={f.style} min={0} max={1} format={(v) => (v < 0.3 ? 'Natural' : v > 0.65 ? 'Storybook' : 'In between')} onChange={(v) => put('style', v)} />
      <RangeField label="Features" value={a.features} min={0} max={1} step={0.05} format={(v) => (v < 0.35 ? 'Soft' : v > 0.65 ? 'Strong' : 'In between')} onChange={(v) => set({ features: v })} />
      <div className="flex flex-wrap gap-0.5 border-y border-border py-2" role="tablist" aria-label="Part of the face">
        {PARTS.map((p) => <button key={p.id} type="button" role="tab" aria-selected={part === p.id} onClick={() => setPart(p.id)} className={`rounded-md px-2 py-1 text-xs font-medium ${part === p.id ? 'bg-secondary text-secondary-foreground' : 'text-muted-foreground hover:bg-muted'}`}>{p.label}</button>)}
      </div>
      <div className="space-y-4">
        {part === 'shape' && <OptionChips label="Face shape" options={FACE_SHAPES} value={f.shape} onChange={(v) => put('shape', v)} />}
        {part === 'eyes' && (<>
          <OptionChips label="Eye shape" options={EYE_SHAPES} value={f.eye} onChange={(v) => put('eye', v)} />
          <ColorField label="Eye color" value={a.eyes} swatches={PALETTES.eyes} onChange={(v) => set({ eyes: v })} />
          <OptionChips label="Pupils" options={PUPILS} value={f.pupil} onChange={(v) => put('pupil', v)} />
        </>)}
        {part === 'brows' && <OptionChips label="Eyebrows" options={BROWS} value={f.brow} onChange={(v) => put('brow', v)} />}
        {part === 'nose' && <OptionChips label="Nose" options={NOSES} value={f.nose} onChange={(v) => put('nose', v)} />}
        {part === 'lips' && <OptionChips label="Lips" options={LIPS} value={f.lip} onChange={(v) => put('lip', v)} />}
        {SLIDERS[part] && <Sliders rows={SLIDERS[part]} values={f} onChange={put} />}
        {part === 'eyes' && <RangeField label="Eyelashes" value={f.lashes ?? Math.min(1, 1 - 1.5 * Math.max(0, a.features - 0.3))} min={0} max={1} format={pct} onChange={(v) => put('lashes', v)} />}
        {part === 'skin' && (<>
          <ColorField label="Skin" value={a.skin} swatches={PALETTES.skin} onChange={(v) => set({ skin: v })} />
          <RangeField label="Blush" value={f.blush} min={0} max={1} format={pct} onChange={(v) => put('blush', v)} />
          <ColorField label="Lip color" value={f.lipColor || '#c9766e'} swatches={PALETTES.lips} onChange={(v) => put('lipColor', v)} />
          {f.lipColor && <button type="button" onClick={() => put('lipColor', null)} className="-mt-2 block text-[11px] text-muted-foreground underline-offset-2 hover:underline">Natural lips again</button>}
          <RangeField label="Eye shadow" value={f.makeup} min={0} max={1} format={pct} onChange={(v) => put('makeup', v)} />
          {f.makeup > 0 && <ColorField label="Eye shadow color" value={f.shade} swatches={PALETTES.lips} onChange={(v) => put('shade', v)} />}
          {SKIN_SLIDERS.map(([k, label]) => <RangeField key={k} label={label} value={a.skinLook[k]} min={0} max={1} format={pct} onChange={(v) => set({ skinLook: { ...a.skinLook, [k]: v } })} />)}
        </>)}
        <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-foreground hover:bg-muted"><RotateCcw className="h-3 w-3" /> Reset these sliders</button>
      </div>
    </div>
  );
}
