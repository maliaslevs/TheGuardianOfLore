import React from 'react';
import { toast } from '@/components/ui/use-toast';
import useMapSettings, { saveMapSettings } from '@/hooks/useMapSettings';
import { GLOVES, HANDS, SKINS } from '@/lib/room/use/hands';

const Pick = ({ value, options, onChange, label }) => <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">{options.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`rounded-md border px-2 py-1 hover:bg-white/10 ${value === k ? 'border-amber-300/80 bg-white/10' : 'border-white/20'}`}>{l}</button>)}</div>;
const Hue = ({ label, value, onChange }) => <label className="flex items-center justify-between gap-2">{label}<input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-7 w-12 cursor-pointer rounded border border-white/20 bg-transparent" /></label>;

// How your own hands look when you use things in a room. They are kept on your account, for every world.
let later = null;
export default function MyHands() {
  const mine = useMapSettings().kept?.hands, [now, setNow] = React.useState(null), h = { ...HANDS, ...mine, ...now };
  const save = (next) => saveMapSettings((s) => { const { hands: _, ...kept } = s.kept || {}; return { kept: next ? { ...kept, hands: next } : kept }; }).catch(() => toast({ title: 'Your hands could not be saved', description: 'Please check your connection and try again.', variant: 'destructive' }));
  const set = (patch) => { const next = { ...mine, ...now, ...patch }; for (const k of Object.keys(next)) if (next[k] === HANDS[k]) delete next[k]; setNow({ ...now, ...patch }); window.dispatchEvent(new CustomEvent('gol-hands', { detail: { ...HANDS, ...next } })); clearTimeout(later); later = setTimeout(() => save(Object.keys(next).length ? next : null), 500); }; // (a colour being dragged is shown at once, and saved when it rests)
  return (
    <div className="space-y-2.5">
      <h3 className="font-bold">Your hands</h3>
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Skin">
        {SKINS.map((c, i) => <button key={c} type="button" aria-label={`Skin ${i + 1}`} aria-pressed={h.skin === c} onClick={() => set({ skin: c })} className={`h-6 w-6 rounded-full border-2 ${h.skin === c ? 'border-amber-300' : 'border-white/25'}`} style={{ background: c }} />)}
        <input type="color" aria-label="Any skin colour" title="Any colour" value={h.skin} onChange={(e) => set({ skin: e.target.value })} className="h-6 w-8 cursor-pointer rounded border border-white/20 bg-transparent" />
      </div>
      <Pick label="Gloves" value={h.glove} options={GLOVES} onChange={(glove) => set({ glove })} />
      {h.glove !== 'none' ? <Hue label="Glove colour" value={h.hue} onChange={(hue) => set({ hue })} /> : <>
        <Pick label="Nails" value={h.nails} options={[['round', 'Nails'], ['claws', 'Claws']]} onChange={(nails) => set({ nails })} />
        <div className="flex items-center justify-between gap-2"><label className="flex items-center gap-2"><input type="checkbox" checked={!!h.nail} onChange={(e) => set({ nail: e.target.checked ? '#a3202e' : '' })} /> Painted nails</label>{h.nail && <input type="color" aria-label="Nail colour" value={h.nail} onChange={(e) => set({ nail: e.target.value })} className="h-7 w-12 cursor-pointer rounded border border-white/20 bg-transparent" />}</div>
      </>}
      <label className="flex items-center gap-2"><input type="checkbox" checked={!h.bare} onChange={(e) => set({ bare: !e.target.checked })} /> Sleeves</label>
      {!h.bare && <Hue label="Sleeve colour" value={h.sleeve} onChange={(sleeve) => set({ sleeve })} />}
      <Hue label="Trousers or skirt" value={h.legs} onChange={(legs) => set({ legs })} />
      <Hue label="Shoes" value={h.boots} onChange={(boots) => set({ boots })} />
      <label className="flex items-center gap-2"><input type="checkbox" checked={h.sound} onChange={(e) => set({ sound: e.target.checked })} /> Sounds when you use things</label>
      <p className="flex items-start justify-between gap-2 opacity-70"><span>Seen when you use the furniture, in every room.</span>{(mine || now) && <button type="button" className="shrink-0 underline hover:opacity-100" onClick={() => { clearTimeout(later); setNow({ ...HANDS }); window.dispatchEvent(new CustomEvent('gol-hands', { detail: HANDS })); save(null); }}>Start again</button>}</p>
    </div>
  );
}
