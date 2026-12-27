import React, { useMemo, useState } from 'react';
import { Blend, Eraser, Paintbrush, Sprout, TreeDeciduous } from 'lucide-react';
import SavedTreeBrushes, { savedLooks } from '@/components/map/SavedTreeBrushes';
import { Colours, Slider, TreeColours, TreeGrid, tall, thickly, useTreePictures } from '@/components/map/TreePicker';
import useMapSettings from '@/hooks/useMapSettings';
import { needsOf, stageOf } from '@/lib/farming';
import { TREES, TREE_GROUPS, WILD } from '@/lib/landscape/trees';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' }, on = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' };
const MODES = [
  { id: 'paint', label: 'Brush', icon: Paintbrush, help: 'Drag over the land to plant a wood. Choose several kinds to mix them.' },
  { id: 'blend', label: 'Blend', icon: Blend, help: 'Drag along the edge of a wood: its trees thin out and mix with whatever grows next to them. Works between two woods, at open land and with wild trees.' },
  { id: 'one', label: 'Place one', icon: TreeDeciduous, help: 'Click where a single tree should stand. Hold to slide it into place.' },
  { id: 'erase', label: 'Eraser', icon: Eraser, help: 'Drag over trees to take them out.' },
  { id: 'wild', label: 'Wild trees', icon: Sprout, help: 'Change the kind or colours of trees that grow here by themselves, all over this map.' },
];
const WAYS = ['east to west', 'north-west to south-east', 'north to south', 'north-east to south-west'];
export const TREE_BRUSH = { mode: 'paint', size: 40, kinds: ['oak', 'birch', 'maple'], one: 'oak', colours: {}, thick: 0.7, scale: 1, vary: 0.5, rows: false, way: 0, grown: 1, soft: 0.6, all: true, recent: [] };
export const lookOf = (brush, kind) => [kind, ...(brush.colours[kind] || [TREES[kind].bark, TREES[kind].leaf])];
// The tree brushes: what to plant, in which colours, how thickly and how big.
//   wild: { kinds: the natural kinds met on this map, looks, onLook(kind, look | null) }
export default function TreePalette({ brush, onBrush, units, wild, sizeSlider, onClear }) {
  const [sure, setSure] = useState(false), { mode } = brush, single = mode === 'one', picked = single ? [brush.one] : brush.kinds;
  const { tree_brushes: saved } = useMapSettings();
  const looks = useMemo(() => [...Object.keys(TREES).map((k) => lookOf(brush, k)), ...wild.kinds.map((k) => wild.looks[k]).filter(Boolean), ...savedLooks(saved)], [brush.colours, wild.kinds, wild.looks, saved]);
  const shot = useTreePictures(looks);

  const pick = (k) => { if (single) { onBrush({ one: k }); return; } const n = brush.kinds.includes(k) ? brush.kinds.filter((x) => x !== k) : [...brush.kinds, k]; if (n.length) onBrush({ kinds: n }); };
  const recall = (c) => onBrush({ recent: [c, ...brush.recent.filter((x) => x !== c)].slice(0, 10) });
  return (
    <>
      <div role="group" aria-label="What to do" className="grid grid-cols-5 gap-1">
        {MODES.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => onBrush({ mode: id })} aria-pressed={mode === id} className="flex h-12 flex-col items-center justify-center gap-1 rounded-lg text-[10px] leading-none hover:bg-[hsl(var(--muted))]" style={mode === id ? on : undefined}><Icon className="h-4 w-4" />{label}</button>)}
      </div>
      <p style={muted}>{MODES.find((m) => m.id === mode)?.help}</p>
      <TreeColours recent={brush.recent} />
      {mode !== 'erase' && mode !== 'wild' && <SavedTreeBrushes brush={brush} onBrush={onBrush} shot={shot} />}
      {mode === 'blend' && (
        <>
          {sizeSlider}
          <Slider label="How softly" show={brush.soft < 0.3 ? 'just the edge' : brush.soft < 0.75 ? 'soft' : 'far into both'} min="0" max="1" step="0.05" value={brush.soft} onChange={(e) => onBrush({ soft: Number(e.target.value) })} />
          <p style={muted}>Go over it again to soften it more.</p>
        </>
      )}
      {(mode === 'paint' || single) && (
        <>
          <TreeGrid picked={picked} onPick={pick} lookOf={(k) => lookOf(brush, k)} shot={shot} scale={brush.scale} units={units} />
          <div className="space-y-1">
            {picked.map((k) => <Colours key={k} name={TREES[k].name} look={lookOf(brush, k)} picture={shot(lookOf(brush, k))} onPicked={recall} onLook={(l) => onBrush({ colours: { ...brush.colours, [k]: l.slice(1) } })} onReset={brush.colours[k] ? () => { const n = { ...brush.colours }; delete n[k]; onBrush({ colours: n }); } : null} />)}
          </div>
          {!single && sizeSlider}
          {!single && <Slider label="How thickly" show={thickly(brush.thick)} min="0.05" max="1" step="0.05" value={brush.thick} onChange={(e) => onBrush({ thick: Number(e.target.value) })} />}
          <Slider label="Size" show={`${Math.round(brush.scale * 100)}% · ${TREES[picked[0]].name.toLowerCase()} about ${tall(picked[0], brush.scale, units)}`} min="0.4" max="2.5" step="0.05" value={brush.scale} onChange={(e) => onBrush({ scale: Number(e.target.value) })} />
          <Slider label="Natural variation" show={brush.vary < 0.05 ? 'all alike' : `${Math.round(brush.vary * 100)}%`} min="0" max="1" step="0.05" value={brush.vary} onChange={(e) => onBrush({ vary: Number(e.target.value) })} />
          {!single && (
            <div className="space-y-1 rounded-lg border p-1.5" style={line}>
              <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={!!brush.rows} onChange={(e) => onBrush({ rows: e.target.checked })} className="h-4 w-4" /><span className="min-w-0 flex-1">Plant in rows<span className="block" style={muted}>Ploughs the land into a field, for crops, vineyards and orchards. Each row gets one of the plants you picked.</span></span></label>
              {brush.rows && <Slider label="Rows run" show={WAYS[Math.round((brush.way || 0) / 45) % 4]} min="0" max="165" step="15" value={brush.way || 0} onChange={(e) => onBrush({ way: Number(e.target.value) })} />}
              {brush.rows && <Slider label="Growth" show={stageOf(brush.grown)} min="0" max="1" step="0.1" value={brush.grown ?? 1} onChange={(e) => onBrush({ grown: Number(e.target.value) })} />}
              {brush.rows && picked.length === 1 && needsOf(picked[0]) && <p style={muted}>{needsOf(picked[0])}</p>}
            </div>
          )}
        </>
      )}
      {mode === 'erase' && (
        <>
          <fieldset className="space-y-1.5"><legend className="sr-only">What to take out</legend>
            {[[true, 'Every tree, also wild ones'], [false, 'Only what I planted (wild trees come back)']].map(([v, label]) => <label key={label} className="flex cursor-pointer items-center gap-2"><input type="radio" name="tree-eraser" checked={brush.all === v} onChange={() => onBrush({ all: v })} /> {label}</label>)}
          </fieldset>
          {sizeSlider}
          <button onClick={() => { if (sure) onClear(); setSure(!sure); }} onBlur={() => setSure(false)} className="h-8 w-full rounded-md border font-medium hover:bg-[hsl(var(--muted))]" style={sure ? { ...line, color: 'hsl(var(--destructive))' } : line}>{sure ? 'Click again to remove everything you planted' : 'Put the whole map back as nature had it'}</button>
        </>
      )}
      {mode === 'wild' && (
        <div className="space-y-1">
          {!wild.kinds.length && <p style={muted}>No trees grow here by themselves yet. Paint a forest biome, or plant some with the brush.</p>}
          {wild.kinds.map((k) => { const [name, near] = WILD[k], set = wild.looks[k], look = set || [near, TREES[near].bark, TREES[near].leaf]; return (
            <Colours key={k} name={name} look={look} picture={shot(look)} onPicked={recall} onLook={(l) => wild.onLook(k, l)} onReset={set ? () => wild.onLook(k, null) : null}>
              <label className="block"><span className="block truncate font-medium">{name}</span>
                <select value={look[0]} aria-label={`Show ${name.toLowerCase()} as`} onChange={(e) => wild.onLook(k, [e.target.value, TREES[e.target.value].bark, TREES[e.target.value].leaf])} className="mt-0.5 h-6 w-full rounded border bg-transparent text-[11px]" style={{ ...line, background: 'hsl(var(--popover))' }}>
                  {TREE_GROUPS.map((g, i) => <optgroup key={g} label={g}>{Object.keys(TREES).filter((t) => TREES[t].group === i).map((t) => <option key={t} value={t}>{TREES[t].name}</option>)}</optgroup>)}
                </select></label>
            </Colours>
          ); })}
        </div>
      )}
    </>
  );
}
