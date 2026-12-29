import React, { useEffect, useState } from 'react';
import { Check, Dices, RotateCcw } from 'lucide-react';
import { AIRS, LIGHTS, PLACE } from '@/lib/multiverse/portalView';
import { PLACE_LIST, placePicture } from '@/lib/multiverse/visions';

const pictures = new Map(), keyOf = (p, seed) => `${p}:${seed}`; // painted once, small, for as long as the app is open
const choice = (on) => ({ borderColor: on ? '#ffd24a' : 'rgba(255,255,255,.2)' });

// The painted scenes for behind a door, to choose from and to change.
//   on: one of them is what is behind the door now · place: see portalView.js · usual: { place, seed }, what the theme gives · onChange(place)
export default function PlaceChooser({ on, place, usual, onChange }) {
  const [, setDone] = useState(0), seed = usual?.seed || 7, now = place || {}, changed = ['s', 'light', 'air', ...Object.keys(PLACE)].some((k) => now[k] !== undefined);
  useEffect(() => { // one after another, so that the hall goes on moving
    let t; const next = () => { const p = PLACE_LIST.find(([k]) => !pictures.has(keyOf(k, seed))); if (!p) return; pictures.set(keyOf(p[0], seed), placePicture(p[0], seed)); setDone((n) => n + 1); t = setTimeout(next, 30); }; t = setTimeout(next, 60); return () => clearTimeout(t);
  }, [seed]);
  const set = (patch) => onChange({ ...now, ...patch }), pick = (p) => onChange({ p, light: now.light, air: now.air }); // (its version and colours are those of the scene before)
  const tile = (p, label, of) => { const it = on && (now.p || '') === p, src = pictures.get(keyOf(of, seed)); return (
    <button key={p || 'theme'} type="button" aria-pressed={it} title={label} onClick={() => pick(p)} className="relative overflow-hidden rounded-md border text-left hover:brightness-125" style={choice(it)}>
      <span className="block aspect-[3/4] bg-white/10">{src && <img src={src} alt="" className="h-full w-full object-cover" />}</span>
      <span className="block px-1 py-0.5 text-[11px] leading-tight">{label}</span>{it && <Check className="absolute right-1 top-1 h-4 w-4 rounded-full bg-black/60 p-0.5" />}
    </button>); };
  const chips = (label, list, k) => <div role="group" aria-label={label}><p className="mb-1">{label}</p><div className="flex flex-wrap gap-1">{list.map(([v, name]) => <button key={v || 'none'} type="button" aria-pressed={(now[k] || '') === v} onClick={() => set({ [k]: v })} className="rounded-full border px-2 py-0.5 hover:bg-white/10" style={choice((now[k] || '') === v)}>{name}</button>)}</div></div>;
  const slider = (k, label, words) => { const [lo, hi, usually] = PLACE[k], v = now[k] ?? usually; return <label key={k} className="block"><span className="flex justify-between"><span>{label}</span><span className="opacity-70">{words(v)}</span></span><input type="range" min={lo} max={hi} step={k === 'hue' ? 5 : 0.05} value={v} onChange={(e) => set({ [k]: Number(e.target.value) })} className="w-full" /></label>; }, percent = (v) => `${Math.round(v * 100)}%`;
  return (
    <div className="space-y-2">
      <div role="group" aria-label="Scenes" className="grid grid-cols-3 gap-1.5">{tile('', 'As its theme', usual?.place || 'cosmic')}{PLACE_LIST.map(([p, name]) => tile(p, name, p))}</div>
      {on && (
        <div role="group" aria-label="Change this scene" className="space-y-2 rounded-md border border-white/20 p-2">
          <div className="flex gap-1.5">
            <button type="button" className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-white/30 p-1.5 hover:bg-white/10" title="The same place, laid out in another way" onClick={() => set({ s: 1 + Math.floor(Math.random() * 9998) })}><Dices className="h-3.5 w-3.5" /> Another version</button>
            {changed && <button type="button" className="flex items-center gap-1.5 rounded-md border border-white/30 px-2 hover:bg-white/10" onClick={() => onChange({ p: now.p })}><RotateCcw className="h-3.5 w-3.5" /> Undo</button>}
          </div>
          {chips('Light', LIGHTS, 'light')}{chips('In the air', AIRS, 'air')}
          {slider('hue', 'Colours turned', (v) => `${v}°`)}{slider('sat', 'Strength of the colours', percent)}{slider('lum', 'Brightness', percent)}
        </div>
      )}
    </div>
  );
}
