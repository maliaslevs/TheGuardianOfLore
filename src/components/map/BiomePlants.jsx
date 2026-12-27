import React, { useMemo, useRef } from 'react';
import { savedWoods } from '@/components/map/SavedTreeBrushes';
import { Colours, Slider, TreeColours, TreeGrid, tall, thickly, useTreePictures } from '@/components/map/TreePicker';
import useMapSettings from '@/hooks/useMapSettings';
import { TREES } from '@/lib/landscape/trees';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' }, on = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }, off = { background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' };
const usual = (k) => [k, TREES[k].bark, TREES[k].leaf], START = { mix: ['oak', 'birch', 'bush'].map(usual), thick: 0.6, size: 1, vary: 0.5 };

// What grows by itself wherever a biome is: value null (as usual), { mix: [] } (nothing), or { mix, thick, size, vary }.
//   builtin: one of the app's own biomes, which already have trees that are usual for them
export default function BiomePlants({ value, onChange, builtin = false }) {
  const { units, tree_brushes: saved } = useMapSettings(), last = useRef(value?.mix.length ? value : START), some = value?.mix.length > 0, now = some ? value : last.current;
  const set = (patch) => { const next = { ...now, ...patch }; last.current = next; onChange(next); };
  const mix = now.mix.filter((l) => TREES[l[0]]), lookOf = (k) => mix.find((l) => l[0] === k) || usual(k);
  const looks = useMemo(() => (some ? [...mix, ...Object.keys(TREES).filter((k) => !mix.some((l) => l[0] === k)).map(usual)] : []), [some, now.mix]); // eslint-disable-line react-hooks/exhaustive-deps
  const shot = useTreePictures(looks), woods = savedWoods(saved);
  const pick = (k) => { const next = mix.some((l) => l[0] === k) ? mix.filter((l) => l[0] !== k) : [...mix, usual(k)]; if (next.length) set({ mix: next }); };
  const kind = some ? 'some' : value || !builtin ? 'none' : 'usual';
  const choices = [...(builtin ? [['usual', 'As usual', null]] : []), ['none', 'Nothing', builtin ? { ...START, mix: [] } : null], ['some', 'Trees and bushes I choose', last.current]];
  return (
    <div className="space-y-2 text-xs">
      <div role="group" aria-label="What grows here" className="flex flex-wrap gap-1">
        {choices.map(([id, label, v]) => <button key={id} type="button" aria-pressed={kind === id} onClick={() => kind !== id && onChange(v)} className="rounded-md px-2.5 py-1 font-medium" style={kind === id ? on : off}>{label}</button>)}
      </div>
      {some && (
        <>
          <TreeColours />
          {woods.length > 0 && (
            <select value="" aria-label="Use one of my brushes" onChange={(e) => { const w = woods.find((q) => q.id === e.target.value); if (w) set(w.plants); }} className="h-8 w-full rounded-md border px-1.5" style={{ ...line, background: 'hsl(var(--background))' }}>
              <option value="">Use one of my saved brushes…</option>{woods.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          )}
          <TreeGrid picked={mix.map((l) => l[0])} onPick={pick} lookOf={lookOf} shot={shot} scale={now.size} units={units} />
          <div className="space-y-1">
            {mix.map((l) => { const k = l[0], own = l[1] !== TREES[k].bark || l[2] !== TREES[k].leaf, put = (next) => set({ mix: mix.map((q) => (q[0] === k ? next : q)) }); return <Colours key={k} name={TREES[k].name} look={l} picture={shot(l)} onLook={put} onReset={own ? () => put(usual(k)) : null} />; })}
          </div>
          <Slider label="How thickly" show={thickly(now.thick)} min="0.05" max="1" step="0.05" value={now.thick} onChange={(e) => set({ thick: Number(e.target.value) })} />
          <Slider label="Tree size" show={`${Math.round(now.size * 100)}% · ${TREES[mix[0][0]].name.toLowerCase()} about ${tall(mix[0][0], now.size, units)}`} min="0.4" max="2.5" step="0.05" value={now.size} onChange={(e) => set({ size: Number(e.target.value) })} />
          <Slider label="Natural variation" show={now.vary < 0.05 ? 'all alike' : `${Math.round(now.vary * 100)}%`} min="0" max="1" step="0.05" value={now.vary} onChange={(e) => set({ vary: Number(e.target.value) })} />
        </>
      )}
      <p style={muted}>{some ? 'They grow by themselves wherever this biome is, on the 3D map and outside your rooms. Trees you plant with the tree brush go on top, until you paint a biome over them.' : kind === 'usual' ? 'The trees that always grow here.' : 'No trees grow here by themselves. You can still plant some with the tree brush.'}</p>
    </div>
  );
}
