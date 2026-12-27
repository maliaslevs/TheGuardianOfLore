import React from 'react';
import useSwatch from '@/hooks/useSwatch';
import { LETTERING, MATERIALS, SHAPES, SIZE, labelColour, letterColour } from '@/lib/room/decor/labels';

// a material: its pattern in its colour
function Patch({ colour, pattern }) {
  const src = useSwatch(pattern || '');
  return <span className="mx-auto mb-0.5 block h-7 w-full rounded" style={{ backgroundColor: colour, backgroundImage: src ? `url(${src})` : 'linear-gradient(135deg, rgba(255,255,255,.45), rgba(255,255,255,0) 45%, rgba(0,0,0,.18))', backgroundBlendMode: src ? 'multiply' : 'normal' }} />;
}

// What a wall label is made of, its shape and size, and how its words are written.
export default function LabelFields({ it, tones, edit, className }) {
  const mt = it.mt || 'wood';
  const colour = (k, label, base, word) => (
    <label className="flex items-center justify-between gap-2">{label}
      <span className="flex items-center gap-1.5">{it[k] ? <button type="button" className="underline opacity-80 hover:opacity-100" onClick={() => edit({ [k]: undefined })}>Usual</button> : <span className="opacity-60">{word}</span>}
        <input type="color" value={it[k] || base} onChange={(e) => edit({ [k]: e.target.value })} className="h-7 w-12 cursor-pointer rounded border border-white/20 bg-transparent" /></span>
    </label>);
  const slide = (k, label, usual, min, max) => { const v = it[k] || usual; return <label className="block"><span className="flex justify-between"><span>{label}</span><span className="opacity-70">{Math.round(v * (it.s || 1) * 100)} cm</span></span><input type="range" min={min} max={max} step={0.01} value={v} onChange={(e) => edit({ [k]: Number(e.target.value) })} className="mt-0.5 w-full" /></label>; };
  return (
    <>
      <div role="group" aria-label="Material"><span className="mb-1 block">Material</span>
        <div className="grid max-h-44 grid-cols-4 gap-1 overflow-y-auto pr-1">{MATERIALS.map(([k, name, pattern]) => (
          <button key={k} type="button" aria-pressed={mt === k} onClick={() => edit({ mt: k === 'wood' ? undefined : k, c: undefined })} className={`rounded-md border p-1 text-center text-[10px] leading-tight ${mt === k ? 'border-amber-300 bg-white/20' : 'border-white/10 hover:border-white/50'}`}>
            <Patch colour={labelColour({ mt: k }, tones)} pattern={pattern} />{name}
          </button>))}</div>
      </div>
      {colour('c', 'Material colour', labelColour(it, tones), 'as it comes')}
      <label className="block">Shape<select value={it.sh || 'plate'} onChange={(e) => edit({ sh: e.target.value === 'plate' ? undefined : e.target.value })} className={`${className} mt-1`}>{SHAPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      {slide('w', 'Width', SIZE[0], 0.1, 4)}{slide('ht', 'Height', SIZE[1], 0.06, 2)}
      <label className="block">Lettering<select value={it.ls || 'paint'} onChange={(e) => edit({ ls: e.target.value === 'paint' ? undefined : e.target.value })} className={`${className} mt-1`}>{LETTERING.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      {colour('d', 'Letter colour', letterColour(it, tones), 'to match')}
      <label className="flex items-center gap-2"><input type="checkbox" checked={!it.nb} onChange={(e) => edit({ nb: e.target.checked ? undefined : 1 })} /> Line round the edge</label>
    </>
  );
}
