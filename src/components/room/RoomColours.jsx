import React from 'react';
import { Paintbrush } from 'lucide-react';
import EditHead, { EDIT_DOCK } from '@/components/room/EditHead';
import MyHeight from '@/components/room/MyHeight';
import MyHands from '@/components/room/MyHands';
import DetailSetting from '@/components/DetailSetting';
import RayTracing from '@/components/room/RayTracing';
import { LessMovement, RoomSound } from '@/components/SoundSettings';
import { PLACES } from '@/lib/room/ambience';
import { WEAR, wearOf } from '@/lib/grain/wear';
import InsideSettings from '@/components/room/InsideSettings';
import { WalkAsSetting } from '@/components/room/WalkAs';
import FontSelect from '@/components/map/FontSelect';
import { PANES, paneOf } from '@/lib/grain/glass';

// The Room tab of "Edit room": colours, fonts and brightness; `first` and `children` are its own.
// A ready-made set changes only the colours in `palette`: never the style, writing, time of day, light or decor.
// Changes show at once and save themselves.
export default function RoomColours({ title, what = 'screens', design, onChange, onClose, style, defaults, colours, presets, swatches, palette, first, onPaint, onLamps, children }) {
  return (
    <section aria-label={title} className={EDIT_DOCK} style={style}>
      <EditHead onClose={onClose} />
      <div data-room-settings className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 pb-3">
      {first}
      {onPaint && <button onClick={onPaint} className="flex w-full items-center gap-2 rounded-md border border-white/20 p-2 text-left hover:bg-white/10"><Paintbrush className="h-4 w-4 shrink-0" /><span><b className="block">Paint any surface</b>Click a wall, the floor or a piece of furniture to change it</span></button>}
      {first && <h3 className="!mb-1.5 border-t border-white/15 pt-3 font-bold">Colours</h3>}
      <div className="grid grid-cols-2 gap-1.5">
        {presets.map((p) => {
          const d = { ...defaults, ...p.d };
          return (
            <button key={p.id} onClick={() => onChange(Object.fromEntries(palette.map(([k]) => [k, d[k]])))} className="rounded-md border border-white/15 p-1.5 text-left hover:border-white/50">
              <span className="mb-1 flex h-4 overflow-hidden rounded">{swatches.map((k) => <span key={k} className="flex-1" style={{ background: d[k] }} />)}</span>{p.label}
            </button>
          );
        })}
      </div>
      <div className="space-y-1.5">
        {colours.map(([k, label]) => (
          <label key={k} className="flex items-center justify-between gap-2">{label}
            <input type="color" value={design[k] || defaults[k]} onChange={(e) => onChange({ [k]: e.target.value })} className="h-7 w-12 cursor-pointer rounded border border-white/20 bg-transparent" />
          </label>
        ))}
      </div>
      <div className="space-y-2 border-t border-white/15 pt-3">
        <h3 className="font-bold">Writing on the {what}</h3>
        <label className="block">Titles<FontSelect value={design.font_title} onChange={(v) => onChange({ font_title: v })} className="mt-1" /></label>
        <label className="block">Text<FontSelect value={design.font_text} onChange={(v) => onChange({ font_text: v })} className="mt-1" /></label>
        <label className="block">Size
          <input type="range" min="0.8" max="1.6" step="0.05" value={design.font_size} onChange={(e) => onChange({ font_size: Number(e.target.value) })} className="mt-1 w-full" />
        </label>
        <button onClick={() => onChange({ font_title: defaults.font_title, font_text: defaults.font_text, font_size: 1 })} className="rounded-md border border-white/20 px-2 py-1 hover:bg-white/10">Reset fonts</button>
      </div>
      <InsideSettings design={design} onChange={onChange} />
      {onLamps && <div className="flex items-center justify-between gap-2"><span>Every lamp, candle and fire</span><span className="flex gap-1.5">{[[true, 'All on'], [false, 'All off']].map(([on, l]) => <button key={l} type="button" onClick={() => onLamps(on)} aria-pressed={on === !design.lamps_off} className={`rounded-md border px-2 py-1 hover:bg-white/10 ${on === !design.lamps_off ? 'border-amber-300/70' : 'border-white/20'}`}>{l}</button>)}</span></div>}
      <label className="block">Lamps
        <input type="range" min="0.3" max="1.6" step="0.05" value={design.bright} onChange={(e) => onChange({ bright: Number(e.target.value) })} className="mt-1 w-full" />
      </label>
      <label className="block">Daylight
        <input type="range" min="0.2" max="2" step="0.05" value={design.daylight || 1} onChange={(e) => onChange({ daylight: Number(e.target.value) })} className="mt-1 w-full" />
      </label>
      <WalkAsSetting />
      <DetailSetting />
      <div className="space-y-3 border-t border-white/15 pt-3"><h3 className="font-bold">Materials up close</h3>
      <label className="block"><span className="flex justify-between"><span>Wood grain, threads and stone</span><span className="opacity-70">{Math.round((design.grain ?? 1) * 100)}%</span></span>
        <input type="range" min="0" max="2" step="0.05" value={design.grain ?? 1} onChange={(e) => onChange({ grain: Number(e.target.value) })} className="mt-1 w-full" />
        <span className="mt-1 block text-white/60">How much you see of what things are made of, up close: the grain of wood, the threads of cloth, pits in stone.</span>
      </label>
      {WEAR.map(([k, label, say]) => <label key={k} className="block"><span className="flex justify-between"><span>{label}</span><span className="opacity-70">{Math.round(wearOf(design, k) * 100)}%</span></span>
        <input type="range" min="0" max="2" step="0.05" value={wearOf(design, k)} onChange={(e) => onChange({ [k]: Number(e.target.value) })} className="mt-1 w-full" />
        <span className="mt-1 block text-white/60">{say}</span></label>)}
      <div className="flex flex-wrap gap-1.5"><button type="button" onClick={() => onChange(Object.fromEntries(WEAR.map(([k]) => [k, k === 'gloss' ? wearOf(design, k) : 0])))} className="rounded-md border border-white/20 px-2 py-1 hover:bg-white/10">Like new</button><button type="button" onClick={() => onChange(Object.fromEntries(WEAR.map(([k]) => [k, 1])))} className="rounded-md border border-white/20 px-2 py-1 hover:bg-white/10">A little worn</button><button type="button" onClick={() => onChange({ fine: 1.8, prints: 1.4, dust: 2, edges: 2, grime: 1.8 })} className="rounded-md border border-white/20 px-2 py-1 hover:bg-white/10">Old and dusty</button></div>
      <h4 className="pt-1 font-bold">Window glass</h4>
      {PANES.map(([k, label, say]) => <label key={k} className="block"><span className="flex justify-between"><span>{label}</span><span className="opacity-70">{Math.round(paneOf(design, k) * 100)}%</span></span>
        <input type="range" min="0" max="2" step="0.05" value={paneOf(design, k)} onChange={(e) => onChange({ [k]: Number(e.target.value) })} className="mt-1 w-full" />
        <span className="mt-1 block text-white/60">{say}</span></label>)}
      <p className="text-white/60">Any one surface can have dust, prints and wear of its own, under Paint.</p></div>
      <RayTracing />
      {children}
      <div className="space-y-3 border-t border-white/15 pt-3"><h3 className="font-bold">Sound and movement</h3>
        <RoomSound><label className="block">What this room sounds like
          <select value={design.hear || ''} onChange={(e) => onChange({ hear: e.target.value || undefined })} className="mt-1 w-full rounded-md border border-white/20 bg-slate-900 px-2 py-1.5 text-white">{PLACES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label></RoomSound>
        <LessMovement /></div>
      <div className="border-t border-white/15 pt-3"><MyHeight /></div>
      <div className="border-t border-white/15 pt-3"><MyHands /></div>
      </div>
    </section>
  );
}
