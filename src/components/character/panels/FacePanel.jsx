import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { PALETTES } from '@/lib/character/catalog';
import { BROWS, DEFAULT_FACE, EXPRESSIONS, EYE_SHAPES, FACE_SHAPES, LIPS, MARKS, NOSES, PAINTS, PUPILS } from '@/lib/character/face/spec';
import OptionChips from '../controls/OptionChips';
import PictureTiles from '../controls/PictureTiles';
import FineTune from '../controls/FineTune';
import SkinTone from '../controls/SkinTone';
import ColorField from '../controls/ColorField';
import RangeField from '../controls/RangeField';
import Sliders from '../controls/Sliders';

const pct = (v) => `${Math.round(v * 100)}%`;
const PARTS = [{ id: 'shape', label: 'Shape' }, { id: 'eyes', label: 'Eyes' }, { id: 'brows', label: 'Brows' }, { id: 'nose', label: 'Nose' }, { id: 'lips', label: 'Mouth' }, { id: 'skin', label: 'Skin' }, { id: 'paint', label: 'Make-up' }, { id: 'mood', label: 'Expression' }];
const SLIDERS = {
  shape: [['forehead', 'Forehead width', 0.88, 1.12], ['cheeks', 'Cheek fullness', 0.4, 1.8], ['cheekHigh', 'Cheekbone height', -1, 1], ['jaw', 'Jaw width', 0.75, 1.35], ['jawCut', 'Jaw definition', -1, 1], ['chin', 'Chin length', -1, 1], ['chinWide', 'Chin width', 0.6, 1.5], ['long', 'Face length', -1, 1], ['uneven', 'Natural unevenness', 0, 1]],
  eyes: [['eyeSize', 'Eye size', 0.75, 1.3], ['eyeTilt', 'Tilt', -1, 1], ['eyeApart', 'Spacing', 0.88, 1.12], ['eyeHigh', 'Height', -1, 1], ['eyeDepth', 'Depth', -1, 1], ['iris', 'Iris size', 0.8, 1.2], ['pupilSize', 'Pupil size', 0.6, 1.45]],
  brows: [['browHigh', 'Height', -1, 1], ['browArch', 'Arch', -1, 1], ['brows', 'Thickness', 0.4, 1.8], ['browApart', 'Spacing', -1, 1]],
  nose: [['noseWidth', 'Width', 0.6, 1.6], ['bridge', 'Bridge height', 0, 2.2], ['noseTip', 'Tip size', 0.7, 1.4], ['nostrils', 'Nostrils', 0.7, 1.4], ['noseUp', 'Tip turned up', -1, 1], ['noseLong', 'Length', -1, 1]],
  lips: [['lipUp', 'Upper lip', 0.4, 1.7], ['lipLow', 'Lower lip', 0.4, 1.7], ['lipBow', 'Dip in the upper lip', -1, 1], ['mouth', 'Mouth width', 0.78, 1.28], ['corners', 'Corners', -1, 1]],
};
const SKIN_SLIDERS = [['freckles', 'Freckles'], ['blemishes', 'Spots and moles'], ['shine', 'Shine on forehead and nose'], ['pores', 'Pores']], ALSO = { shape: ['style'], eyes: ['lashes'], paint: ['blush', 'makeup'] };
const BARE = new Set(), NO_PAINT = new Set(['none']), clear = 'block text-[11px] text-muted-foreground underline-offset-2 hover:underline';

// The face, one part at a time: choose among pictures, with their colour beside them, and sliders under Fine-tune to make it theirs.
export default function FacePanel({ a, set }) {
  const [part, setPart] = useState('shape'), f = a.face, put = (k, v) => set({ face: { ...a.face, [k]: v } });
  const reset = () => set({ face: { ...a.face, ...Object.fromEntries([...(SLIDERS[part] || []).map(([k]) => k), ...(ALSO[part] || [])].map((k) => [k, DEFAULT_FACE[k]])) } });
  const face = (k, more) => (o) => ({ hair: 'bun', face: { ...DEFAULT_FACE, [k]: o.id, ...more } }), tiles = (label, k, options, near, more, props = {}) => <PictureTiles key={k} label={label} a={a} options={options} value={f[k]} near={near} look={face(k, more)} empty={BARE} onChange={(v) => put(k, v)} {...props} />;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-1" role="tablist" aria-label="Part of the face">
        {PARTS.map((p) => <button key={p.id} type="button" role="tab" aria-selected={part === p.id} onClick={() => setPart(p.id)} className={`rounded-full px-1 py-1 text-xs font-medium ${part === p.id ? 'bg-secondary text-secondary-foreground ring-1 ring-border' : 'text-muted-foreground hover:bg-muted'}`}>{p.label}</button>)}
      </div>
      {part === 'shape' && tiles('Face shape', 'shape', FACE_SHAPES, 'face')}
      {part === 'eyes' && (<>
        <ColorField label="Eye color" value={a.eyes} swatches={PALETTES.eyes} onChange={(v) => set({ eyes: v })} />
        {tiles('Eye shape', 'eye', EYE_SHAPES, 'eyes')}
        {tiles('Pupils', 'pupil', PUPILS, 'eye')}
      </>)}
      {part === 'brows' && tiles('Eyebrows', 'brow', BROWS, 'brows')}
      {part === 'nose' && tiles('Nose', 'nose', NOSES, 'nose')}
      {part === 'lips' && (<>
        <ColorField label="Lip color" value={f.lipColor || '#c9766e'} swatches={PALETTES.lips} onChange={(v) => put('lipColor', v)} />
        {f.lipColor && <button type="button" onClick={() => put('lipColor', null)} className={`-mt-2 ${clear}`}>Natural lips again</button>}
        {tiles('Mouth', 'lip', LIPS, 'lips')}
      </>)}
      {part === 'mood' && tiles('Expression', 'mood', EXPRESSIONS, 'face')}
      {part === 'skin' && (<>
        <SkinTone value={a.skin} onChange={(v) => set({ skin: v })} />
        {tiles('Marks', 'mark', MARKS, 'face')}
        <OptionChips label="Freckles" options={FRECKLES} value={FRECKLES.find((o) => Math.abs(o.much - a.skinLook.freckles) < 0.02)?.id} onChange={(v) => set({ skinLook: { ...a.skinLook, freckles: FRECKLES.find((o) => o.id === v).much } })} />
      </>)}
      {part === 'paint' && (<>
        <OptionChips label="Blush" options={BLUSH} value={BLUSH.find((o) => Math.abs(o.much - f.blush) < 0.02)?.id} onChange={(v) => put('blush', BLUSH.find((o) => o.id === v).much)} />
        <div className="space-y-1.5">
          <ColorField label="Eye shadow" value={f.makeup > 0 ? f.shade : f.shade.toUpperCase()} swatches={PALETTES.lips} onChange={(v) => set({ face: { ...f, shade: v, makeup: f.makeup || 0.7 } })} />
          {f.makeup > 0 && <button type="button" onClick={() => put('makeup', 0)} className={clear}>No eye shadow</button>}
        </div>
        <ColorField label="Paint color" value={f.paintColor} swatches={PALETTES.paint} onChange={(v) => put('paintColor', v)} />
        {tiles('Face paint', 'paint', PAINTS, 'face', { paintColor: f.paintColor }, { empty: NO_PAINT })}
      </>)}
      {part !== 'mood' && (
        <FineTune>
          {part === 'shape' && (<>
            <RangeField label="Style" value={f.style} min={0} max={1} format={(v) => (v < 0.3 ? 'Natural' : v > 0.65 ? 'Storybook' : 'In between')} onChange={(v) => put('style', v)} />
            <RangeField label="Features" value={a.features} min={0} max={1} step={0.05} format={(v) => (v < 0.35 ? 'Soft' : v > 0.65 ? 'Strong' : 'In between')} onChange={(v) => set({ features: v })} />
          </>)}
          {SLIDERS[part] && <Sliders rows={SLIDERS[part]} values={f} onChange={put} />}
          {part === 'eyes' && <RangeField label="Eyelashes" value={f.lashes ?? Math.min(1, 0.8 - 1.2 * Math.max(0, a.features - 0.3))} min={0} max={1} format={pct} onChange={(v) => put('lashes', v)} />}
          {part === 'skin' && SKIN_SLIDERS.map(([k, label]) => <RangeField key={k} label={label} value={a.skinLook[k]} min={0} max={1} format={pct} onChange={(v) => set({ skinLook: { ...a.skinLook, [k]: v } })} />)}
          {part === 'paint' && (<>
            <RangeField label="Blush" value={f.blush} min={0} max={1} format={pct} onChange={(v) => put('blush', v)} />
            <RangeField label="Eye shadow" value={f.makeup} min={0} max={1} format={pct} onChange={(v) => put('makeup', v)} />
          </>)}
          {part !== 'skin' && <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs text-foreground hover:bg-muted"><RotateCcw className="h-3 w-3" /> Reset these sliders</button>}
        </FineTune>
      )}
    </div>
  );
}
const much = (l) => l.map(([id, label, n]) => ({ id, label, much: n }));
const FRECKLES = much([['none', 'None', 0], ['few', 'A few', 0.35], ['many', 'Many', 0.75], ['all', 'All over', 1]]), BLUSH = much([['none', 'None', 0], ['soft', 'Soft', 0.35], ['rosy', 'Rosy', 0.8], ['bright', 'Bright', 1]]);
