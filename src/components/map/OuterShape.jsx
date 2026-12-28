import React, { useEffect, useRef, useState } from 'react';
import { Box, Dices, Hand, Plus, Upload, X } from 'lucide-react';
import { isFacade, loadFacade } from '@/lib/landscape/facade';
import { GLASS_SETS, OUTERS, OUTER_MADE, OUTER_SLIDERS, PLAIN, SCULPTED, outerFull, outerOfKey } from '@/lib/landscape/outerShape';

const FacadeDialog = React.lazy(() => import('@/components/map/FacadeDialog'));
const OuterSculptor = React.lazy(() => import('@/components/map/OuterSculptor'));
const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' }, field = 'mt-1 h-8 w-full rounded-md border px-2', menu = { ...line, background: 'hsl(var(--popover))' };
const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))]';

// Pictures of this building in every shape, and in the one it has now
function usePictures(map, mapKey, value, own) { // own: a shape made by hand, in each of the looks
  const [shots, setShots] = useState({}), get = useRef(map), stop = useRef(null); get.current = map; const now = JSON.stringify(value || null);
  useEffect(() => {
    let on = true; const t = setTimeout(async () => { const { drawOutsides } = await import('@/lib/landscape/outerPicture'); if (on) stop.current = drawOutsides(get.current(), [{ key: '', outer: PLAIN }, ...OUTERS.map((o) => ({ key: o.key, outer: { k: o.key, ...own } }))], (k, url) => { if (on) setShots((s) => ({ ...s, [k]: url })); }); }, 250);
    return () => { on = false; clearTimeout(t); stop.current?.(); };
  }, [mapKey, own?.q]);
  useEffect(() => {
    if (now === 'null') return undefined; let on = true, end = null; const t = setTimeout(async () => { const { drawOutsides } = await import('@/lib/landscape/outerPicture'), v = JSON.parse(now); if (isFacade(v)) try { await loadFacade(v); } catch (err) { console.warn('The outside did not load', err); return; } if (on) end = drawOutsides(get.current(), [{ key: 'now', outer: JSON.parse(now) }], (k, url) => { if (on) setShots((s) => ({ ...s, now: url })); }, { wide: 460, high: 330 }); }, 200);
    return () => { on = false; clearTimeout(t); end?.(); };
  }, [mapKey, now]);
  return shots;
}

// The shape a building has outside: as it is drawn, or wrapped in pods, facets or ripples, with every part of it to set.
//   map(): the floorplan, for the pictures · mapKey: changes when it does · big: show how it looks now (not needed where it stands on the map)
export default function OuterShape({ value, onChange, map, mapKey, big = true, metric = true }) {
  const o = outerFull(value), set = (patch) => onChange({ ...value, ...patch }), plain = o && Object.keys(value).every((k) => k === 'k' || k === 's');
  const [sculpting, setSculpting] = useState(false), [fitting, setFitting] = useState(null), mine = isFacade(value), kept = useRef(null); if (mine) kept.current = value; const  made = value?.q ? { q: value.q, h: o.h } : null, last = useRef(null); if (made) last.current = made; // (a shape made by hand keeps its form in another look, and comes back after "As drawn")
  const shots = usePictures(map, mapKey, big ? value : null, made), choose = (k) => { if (k !== (value?.k || '')) onChange(k ? { k, ...(value?.s ? { s: value.s } : {}), ...(value ? made : last.current) } : undefined); };
  return (
    <div className="space-y-2">
      <div role="group" aria-label="Outside shape">Outside shape
        <div className="mt-1 grid grid-cols-3 gap-1.5">
          {[{ key: '', label: 'As drawn' }, ...OUTERS].map((q) => { const on = (value?.k || '') === q.key; return (
            <button key={q.key} type="button" aria-pressed={on} onClick={() => choose(q.key)} className="overflow-hidden rounded-md border text-center leading-tight hover:bg-[hsl(var(--muted))]" style={on ? { borderColor: 'hsl(var(--primary))', boxShadow: '0 0 0 1px hsl(var(--primary))' } : line}>
              <span className="flex aspect-[4/3] items-center justify-center" style={{ background: 'linear-gradient(#9db8d2, #c9d6df 62%, #8a9a68 63%, #75875a)' }}>{shots[q.key] && <img src={shots[q.key]} alt="" className="h-full w-full object-cover" />}</span>
              <span className="block px-0.5 py-1 text-[10px]">{q.label}</span>
            </button>); })}
          <button type="button" aria-pressed={mine} onClick={() => setFitting({ of: map(), value: kept.current })} className="overflow-hidden rounded-md border text-center leading-tight hover:bg-[hsl(var(--muted))]" style={mine ? { borderColor: 'hsl(var(--primary))', boxShadow: '0 0 0 1px hsl(var(--primary))' } : line}>
            <span className="flex aspect-[4/3] items-center justify-center" style={{ background: 'hsl(var(--muted))' }}>{mine ? <Box className="h-5 w-5" /> : <Upload className="h-5 w-5" />}</span><span className="block px-0.5 py-1 text-[10px]">Your own model</span>
          </button>
        </div>
        {big && (o || mine) && shots.now && <img src={shots.now} alt="How the building looks now" className="mt-2 w-full rounded-md" style={{ background: 'linear-gradient(#9db8d2, #c9d6df 62%, #8a9a68 63%, #75875a)' }} />}
        {mine && <div className="mt-2 space-y-1.5"><p className="[overflow-wrap:anywhere]">Your model{value.n ? `: ${value.n}` : ''}. <span style={muted}>Your rooms and doors stay behind it, as you drew them.</span></p><button type="button" onClick={() => setFitting({ of: map(), value })} className={`${btn} w-full`} style={line}>Fit it, or use another model</button></div>}
        {fitting && <React.Suspense fallback={null}><FacadeDialog map={fitting.of} value={fitting.value} metric={metric} onCancel={() => setFitting(null)} onDone={(v) => { setFitting(null); onChange(v); }} /></React.Suspense>}
        {o && <span className="mt-1 block" style={muted}>Wrapped round the whole building. Its rooms and doors inside stay as you drew them.</span>}</div>
      {!mine && <button type="button" onClick={() => setSculpting(true)} className={`${btn} w-full`} style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'hsl(var(--primary))' }}><Hand className="h-3.5 w-3.5" /> {made ? 'Sculpt it further' : 'Sculpt it by hand'}</button>}
      {made && <button type="button" onClick={() => { last.current = null; const { q, ...rest } = value; onChange(rest); }} className="underline" style={muted}>Undo the sculpting: back to {outerOfKey(o.k).label.toLowerCase()} as it comes</button>}
      {sculpting && <React.Suspense fallback={null}><OuterSculptor map={map()} value={value} onCancel={() => setSculpting(false)} onDone={(v) => { setSculpting(false); onChange(v); }} /></React.Suspense>}
      {o && <details open className="rounded-lg border p-2" style={line}>
        <summary className="cursor-pointer font-medium">Shape it</summary>
        <div className="mt-2 space-y-2">
          {OUTER_SLIDERS.filter(([k]) => !made || SCULPTED.includes(k)).map(([k, label, lo, hi, step, say]) => <label key={k} className="block"><span className="flex justify-between">{label} <span style={muted}>{say(o[k])}</span></span><input type="range" min={lo} max={hi} step={step} value={o[k]} onChange={(e) => set({ [k]: Number(e.target.value) })} className="w-full" /></label>)}
          {!made && <button type="button" onClick={() => set({ s: 1 + Math.floor(Math.random() * 99990) })} className={`${btn} w-full`} style={line}><Dices className="h-3.5 w-3.5" /> Arrange the pods another way</button>}
        </div>
      </details>}
      {o && <details open className="rounded-lg border p-2" style={line}>
        <summary className="cursor-pointer font-medium">Colours and materials</summary>
        <div className="mt-2 space-y-2">
          <label className="block">Made of<select value={o.p} onChange={(e) => set({ p: e.target.value })} className={field} style={menu}>{OUTER_MADE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <div role="group" aria-label="Colours of the pods" className="flex flex-wrap items-center gap-1.5">
            {o.g.map((c, i) => <span key={i} className="relative"><input type="color" value={c} aria-label={`Colour ${i + 1}`} onChange={(e) => set({ g: o.g.map((q, k) => (k === i ? e.target.value : q)) })} className="h-7 w-9 cursor-pointer rounded border bg-transparent" style={line} />{o.g.length > 1 && <button type="button" aria-label={`Take out colour ${i + 1}`} onClick={() => set({ g: o.g.filter((_, k) => k !== i) })} className="absolute -right-1 -top-1 rounded-full border p-px" style={menu}><X className="h-2.5 w-2.5" /></button>}</span>)}
            {o.g.length < 8 && <button type="button" aria-label="Add a colour" title="Add a colour" onClick={() => set({ g: [...o.g, o.g[o.g.length - 1]] })} className="flex h-7 w-7 items-center justify-center rounded border" style={line}><Plus className="h-3.5 w-3.5" /></button>}
          </div>
          <div role="group" aria-label="Ready-made colours" className="flex flex-wrap gap-1">{GLASS_SETS.map(([l, g]) => <button key={l} type="button" onClick={() => set({ g })} className="flex items-center gap-1 rounded-full border px-2 py-0.5" style={line}><span aria-hidden="true" className="h-3 w-6 rounded-sm" style={{ background: `linear-gradient(90deg, ${g.join(', ')})` }} />{l}</button>)}</div>
          <label className="flex items-center justify-between">Frames<input type="color" value={o.f} onChange={(e) => set({ f: e.target.value })} className="h-7 w-10 cursor-pointer rounded border bg-transparent" style={line} /></label>
        </div>
      </details>}
      {o && !plain && !made && <button type="button" onClick={() => { last.current = null; onChange({ k: o.k }); }} className="underline" style={muted} title={`Back to ${outerOfKey(o.k).label.toLowerCase()} as it comes`}>Reset the outside shape</button>}
    </div>
  );
}
