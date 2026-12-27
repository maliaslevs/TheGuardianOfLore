import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Crosshair, Redo2, Undo2, X } from 'lucide-react';
import { dockStyle } from '@/components/map/MapDock';
import { SCULPT_3D, TOOLS, TOOL_NAMES as NAMES } from '@/components/map/TerrainToolBar';
import RangeBrushControls from '@/components/map/RangeBrushControls';
import PaintPalette from '@/components/map/PaintPalette';
import TreePalette from '@/components/map/TreePalette';
import { fromCliffSlide, toCliffSlide, USUAL_CLIFF, USUAL_STEP } from '@/lib/cliffHeight';
import { PEAK_KM, formatHeight } from '@/lib/climb';
import { SHAPE_BIOME, SHAPE_COVER } from '@/lib/shapeBrushes';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' }, on = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' };
const HELP = { cave: 'Hold on the side of a hill or cliff to dig into the rock. It goes deeper for as long as you hold; move to steer up, down and sideways. Start on a wall inside to branch off. Even ground gets a slanting shaft.', cliff: 'Drag along the edge you want. The low side is cut away, down into the water beside the sea. Where the land is too low for that height, the high side is lifted to reach it.', raise: 'Hold or drag to lift the land.', lower: 'Hold or drag to press the land down.', add: 'Drag over the sea to make new land.', remove: 'Drag over land to let the sea in.', mountain: 'Drag to raise a mountain range along your stroke.', ranges: 'Drag over mountains to make them higher, lower, denser or sparser.', smooth: 'Hold or drag to soften rough ground. Over a coast, cliffs come down to a slope that runs on into the sea.', weather: 'Hold or drag over hills: rain wears gullies into them.', terrace: 'Drag over slopes to cut them into steps that follow the hill. On low land the steps are made lower, and on steep ground taller, so that each one shows.', rugged: 'Hold or drag to break even ground up into crags.', level: 'Flattens to the height where you start.', beach: 'Drag along a coast: the land comes down to a low sandy shore that slopes into shallow water. The coastline stays where it is.' };
const LAKES = { dig: 'Drag to dig a lake. On high ground its water lies as high as the land, with a low bank where the ground falls away; by the sea it is dug down to that. Start in a lake to make it larger.', fill: 'Click in a hollow or a valley to fill it with water. The larger the brush, the larger the hollow it looks for. Click again to change how full it is.', drain: 'Click a lake to let its water out. The hollow stays.' };
const helpOf = (id) => HELP[id] || (TOOLS.find((t) => t.key === id)?.title.split(': ')[1] || '').replace(/^./, (c) => c.toUpperCase());

// Sizes run from a single little hill to a third of the map, finer at the small end.
export const SMALLEST = 0.004, LARGEST = 300;
const toSlide = (v) => Math.log(Math.max(SMALLEST, v) / SMALLEST) / Math.log(LARGEST / SMALLEST), fromSlide = (k) => Number((SMALLEST * (LARGEST / SMALLEST) ** k).toPrecision(3));
const LEAST_BORE = 0.0005, MOST_BORE = 60, toBore = (v) => Math.max(0, Math.min(1, Math.log(v / LEAST_BORE) / Math.log(MOST_BORE / LEAST_BORE))), fromBore = (k) => Number((LEAST_BORE * (MOST_BORE / LEAST_BORE) ** k).toPrecision(3)); // (a cave may be no wider than a passage)
const Slider = ({ label, show, ...rest }) => <label className="block"><span className="flex justify-between">{label} <span className="tabular-nums" style={muted}>{show}</span></span><input type="range" {...rest} className="mt-1 w-full" /></label>;

export const OPPOSITE = { raise: 'lower', lower: 'raise', add: 'remove', remove: 'add' };
// The brushes for shaping, painting and planting the land on the 3D map.
//   tabs, onKind(id): sculpting, painting and planting are tabs of one tool
export default function LandBrushPanel({ kind, tabs = [], onKind, brush, onBrush, across, biomeSet, onRecolour, canUndo, canRedo, onUndo, onRedo, onMiddle, state, locked, onUnlock, onClose, units, peakKm, wild, onClearTrees, follow, onFollow, inEra, boreNow }) {
  const [small, setSmall] = useState(false), painting = kind === 'paint', planting = kind === 'trees', title = painting ? 'Paint biomes' : planting ? 'Trees' : 'Sculpt the land', tool = painting ? 'paint' : planting ? 'trees' : brush.tool, Fold = small ? ChevronUp : ChevronDown;
  const pouring = tool === 'lake' && !!brush.pour, caving = tool === 'cave', boreSlider = <Slider label={brush.bore ? 'Width' : 'Width (follows the zoom)'} show={across} min="0" max="1" step="0.005" value={toBore(brush.bore || boreNow || 1)} onChange={(e) => onBrush({ bore: fromBore(Number(e.target.value)) })} />;
  const sizeSlider = <Slider label={planting ? 'Brush size' : 'Size'} show={across} min="0" max="1" step="0.005" value={toSlide(brush.size)} onChange={(e) => onBrush({ size: fromSlide(Number(e.target.value)) })} />;
  return (
    <div role="dialog" aria-label={title} className={`absolute inset-x-2 bottom-24 z-20 max-h-[38vh] space-y-3 rounded-xl p-3 text-xs md:inset-x-auto md:bottom-auto md:left-4 md:top-16 md:w-80 ${planting ? 'md:max-h-[calc(100%-13rem)]' : 'md:max-h-[calc(100%-11rem)]'} ${painting ? 'overflow-visible' : 'overflow-y-auto'}`} style={dockStyle}>
      <div className="flex items-center gap-1">
        <h2 className="mr-auto text-sm font-bold">Shape the land</h2>
        <span aria-live="polite" className="mr-1" style={state === 'failed' ? { color: 'hsl(var(--destructive))' } : muted}>{{ saved: 'Saved', waiting: 'Saving…', failed: 'Not saved' }[state]}</span>
        <button onClick={onUndo} disabled={!canUndo} title="Undo" aria-label="Undo" className="rounded p-1.5 hover:bg-[hsl(var(--muted))] disabled:opacity-30"><Undo2 className="h-4 w-4" /></button>
        <button onClick={onRedo} disabled={!canRedo} title="Redo" aria-label="Redo" className="rounded p-1.5 hover:bg-[hsl(var(--muted))] disabled:opacity-30"><Redo2 className="h-4 w-4" /></button>
        <button onClick={() => setSmall(!small)} title={small ? 'Show the brushes' : 'Fold away'} aria-label={small ? 'Show the brushes' : 'Fold away'} aria-expanded={!small} className="rounded p-1.5 hover:bg-[hsl(var(--muted))]"><Fold className="h-4 w-4" /></button>
        <button onClick={onClose} aria-label="Close" className="rounded p-1.5 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button>
      </div>
      {tabs.length > 1 && <div role="group" aria-label="What to do to the land" className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>{tabs.map(({ id, label, icon: Icon }) => <button key={id} aria-pressed={kind === id} onClick={() => { setSmall(false); onKind(id); }} className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md font-medium" style={kind === id ? on : muted}><Icon className="h-4 w-4" /> {label}</button>)}</div>}
      {!small && (locked ? (
        <div className="space-y-2"><p style={muted}>{planting ? 'The trees you plant are the same in every era, so they are planted on the Base map. Biomes can be painted for each era, and bring their own trees.' : 'The shape of the land is the same in every era, so it is sculpted on the Base map. Biomes can be painted for each era.'}</p><button onClick={onUnlock} className="h-8 w-full rounded-md font-medium" style={on}>Go to the Base map</button></div>
      ) : (
        <>
          {planting ? <TreePalette brush={brush} onBrush={onBrush} units={units} wild={wild} onClear={onClearTrees} sizeSlider={sizeSlider} /> : painting ? (
            <PaintPalette paintColor={brush.colour} isErasing={brush.mode === 'erase'} biomeSet={biomeSet} onRecolour={onRecolour} follow={follow} onFollow={onFollow} inEra={inEra} mode={brush.mode} onMode={(mode) => onBrush({ mode })} amount={brush.amount ?? 0.8} onAmount={(amount) => onBrush({ amount })}
              onColor={(colour) => onBrush({ colour, ...(brush.mode === 'erase' ? { mode: 'brush' } : {}) })} onToggleErase={() => onBrush({ mode: brush.mode === 'erase' ? 'brush' : 'erase' })} />
          ) : (
            <>
              <div role="group" aria-label="Brushes" className="grid grid-cols-[repeat(auto-fill,minmax(4.2rem,1fr))] gap-1">
                {TOOLS.filter((t) => SCULPT_3D.includes(t.key) && t.key !== 'pan').map(({ key, title, icon: Icon }) => (
                  <button key={key} onClick={() => onBrush({ tool: key })} title={title} aria-pressed={tool === key} className="flex h-12 flex-col items-center justify-center gap-1 rounded-lg text-[11px] hover:bg-[hsl(var(--muted))]" style={tool === key ? on : undefined}><Icon className="h-4 w-4" />{NAMES[key]}</button>
                ))}
              </div>
              {tool === 'lake' && <div role="group" aria-label="Dig, fill or drain" className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>{[[null, 'Dig'], ['fill', 'Fill'], ['drain', 'Drain']].map(([v, label]) => <button key={label} aria-pressed={(brush.pour || null) === v} onClick={() => onBrush({ pour: v })} className="h-7 flex-1 rounded-md font-medium" style={(brush.pour || null) === v ? on : muted}>{label}</button>)}</div>}
              <p style={muted}>{tool === 'lake' ? LAKES[brush.pour || 'dig'] : helpOf(tool)}{!caving && !pouring && (tool === 'cliff' ? ' Zoom in for a small bank or quarry.' : ' Zoom in and make the brush small to shape a single village, lane or garden.')}</p>
              {caving && <div role="group" aria-label="Dig or fill in" className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>{[[false, 'Dig'], [true, 'Fill in']].map(([v, label]) => <button key={label} aria-pressed={!!brush.fill === v} onClick={() => onBrush({ fill: v })} className="h-7 flex-1 rounded-md font-medium" style={!!brush.fill === v ? on : muted}>{label}</button>)}</div>}
              {caving ? <p style={muted}>Hold Alt to {brush.fill ? 'dig' : 'fill in'} instead. Use Walk to go inside.</p> : pouring ? null : <p style={muted}>Hold Shift to smooth with any brush{tool === 'lake' ? ', Alt to drain a lake' : OPPOSITE[tool] ? `, Alt to ${NAMES[OPPOSITE[tool]].toLowerCase()} instead` : ''}.{tool !== 'cliff' && ' A pen presses harder or lighter.'}</p>}
            </>
          )}
          {tool === 'cliff' ? <Slider label="Height" show={formatHeight((brush.drop ?? USUAL_CLIFF) * (peakKm || PEAK_KM), units)} min="0" max="1" step="0.01" value={toCliffSlide(brush.drop ?? USUAL_CLIFF)} onChange={(e) => onBrush({ drop: fromCliffSlide(Number(e.target.value)) })} /> : caving ? <>{boreSlider}{brush.bore && <button onClick={() => onBrush({ bore: null })} className="underline" style={muted}>Follow the zoom again</button>}</> : !planting && !(pouring && brush.pour === 'drain') && sizeSlider}
          {pouring && brush.pour === 'fill' && <Slider label="How full" show={`${Math.round((brush.full ?? 1) * 100)}%`} min="0.1" max="1" step="0.05" value={brush.full ?? 1} onChange={(e) => onBrush({ full: Number(e.target.value) })} />}
          {tool === 'terrace' && <Slider label="Step height" show={formatHeight((brush.step ?? USUAL_STEP) * (peakKm || PEAK_KM), units)} min="0" max="1" step="0.01" value={toCliffSlide(brush.step ?? USUAL_STEP)} onChange={(e) => onBrush({ step: fromCliffSlide(Number(e.target.value)) })} />}
          {!painting && !planting && !['add', 'remove', 'beach', 'cliff'].includes(tool) && !(caving && brush.fill) && !pouring && <Slider label={caving ? 'Digging speed' : 'Strength'} show={`${Math.round(Math.sqrt(brush.strength / 0.3) * 100)}%`} min="0.05" max="1" step="0.01" value={Math.sqrt(brush.strength / 0.3)} onChange={(e) => onBrush({ strength: 0.3 * Number(e.target.value) ** 2 })} />}
          {['raise', 'lower', 'smooth', 'level', 'weather', 'terrace', 'rugged', 'mountain', 'ranges', 'beach'].includes(tool) && <Slider label="Edge" show={(tool === 'beach' ? ['gentle', 'medium', 'steep'] : ['broad', 'medium', 'pointed'])[brush.hardness < 0.34 ? 0 : brush.hardness > 0.66 ? 2 : 1]} min="0" max="1" step="0.05" value={brush.hardness} onChange={(e) => onBrush({ hardness: Number(e.target.value) })} />}
          {tool === 'ranges' && <RangeBrushControls height={brush.peaks} density={brush.density} onHeightChange={(peaks) => onBrush({ peaks })} onDensityChange={(density) => onBrush({ density })} />}
          {SHAPE_BIOME[tool] && <label className="flex items-center gap-2"><input type="checkbox" checked={brush.cover} onChange={(e) => onBrush({ cover: e.target.checked })} /> {SHAPE_COVER[tool].label}</label>}
          {!(planting && brush.mode === 'wild') && <button onClick={onMiddle} title="Use the brush once at the middle of the view, without a mouse" className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md border font-medium hover:bg-[hsl(var(--muted))]" style={line}><Crosshair className="h-3.5 w-3.5" /> {planting && brush.mode === 'one' ? 'Place it in the middle of the view' : 'Use it in the middle of the view'}</button>}
        </>
      ))}
    </div>
  );
}