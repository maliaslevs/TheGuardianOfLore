import React from 'react';
import { Check, CircleDot, PaintBucket, PenLine, Spline, Trash2, Undo2, X } from 'lucide-react';
import { isArea, isRing, onlyWays, roadCurve, ROAD_STYLES } from '@/lib/roadPath';
import { canPave } from '@/lib/roadSurface';
import RoadSurface from '@/components/map/RoadSurface';
import RoadCurve from '@/components/map/RoadCurve';
import UndoRoads from '@/components/map/UndoRoads';
import { dockStyle } from '@/components/map/MapDock';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-40', main = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' };
const field = 'h-8 w-full rounded-md border bg-transparent px-1';

// Roads on the 3D map: draw one point by point on the land, and change or remove those already there.
//   curve: how much the next road curves, onCurve(c) · way: the points of the open road, onBend(c, i, trying): curves all of it, or (i) one point
//   act: 'ring' a click makes a roundabout, 'fill' it paves what roads enclose, onAct(kind) · ringDots, ringWide: how large a roundabout · square: the paved square chosen · habits: see useRoadHabits · joined: how many other roads meet at the chosen point · history: see UndoRoads
//   draft: points of the road being drawn, or null · further: it carries on one that is there already · open: the road whose points show, with so many `points`, and which of them is `chosen` · roads: this era's roads
export default function RoadDrawPanel({ draft, further, open, onOpen, way, onBend, curve, onCurve, points, chosen, onRemovePoint, onFurther, style, onStyle, onStart, onBack, onFinish, onCancel, roads, onUpdate, onDelete, onClose, act = null, onAct = null, ringDots, onRingDots, ringWide = '', square = null, habits = null, joined = 0, history = null }) {
  const here = roads.find((r) => r.id === open), straight = !!ROAD_STYLES[here?.style]?.straight, ring = isRing(way), inner = chosen !== null && (ring || (chosen > 0 && chosen < points - 1)), spot = roads.find((r) => r.id === square), ways = onlyWays(roads), squares = roads.filter(isArea);
  const skinOf = (r) => ({ surface: r.surface, color: r.color }), dress = (r) => (patch, trying) => onUpdate(r.id, patch, trying);
  return (
    <div className="absolute right-4 top-16 z-20 max-h-[calc(100%-9rem)] w-64 space-y-2 overflow-y-auto rounded-xl p-3 text-xs" style={dockStyle}>
      <div className="flex items-center justify-between"><h3 className="flex-1 text-sm font-semibold">Roads</h3><UndoRoads history={history} /><button onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button></div>
      <label className="block">Kind of road<select value={style} onChange={(e) => onStyle(e.target.value)} className={`${field} mt-1`} style={line}>{Object.entries(ROAD_STYLES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></label>
      {!open && !square && canPave(style) && habits && <RoadSurface label="Paved with" value={habits.skin} onChange={habits.setSkin} compact />}
      {!open && !square && <RoadCurve value={curve} onChange={onCurve} />}
      {!draft ? <><button onClick={onStart} className={`${btn} w-full`} style={main}><PenLine className="h-3.5 w-3.5" /> Draw a road</button>
        {onAct && <div className="flex gap-1.5 [&>*]:flex-1"><button aria-pressed={act === 'ring'} onClick={() => onAct('ring')} className={btn} style={act === 'ring' ? main : line} title="Turns a crossing into a roundabout, or makes a round road anywhere"><CircleDot className="h-3.5 w-3.5" /> Roundabout</button><button aria-pressed={act === 'fill'} onClick={() => onAct('fill')} className={btn} style={act === 'fill' ? main : line} title="Paves the ground between roads that go all the way round it: a market square, or the middle of a roundabout"><PaintBucket className="h-3.5 w-3.5" /> Pave between</button></div>}
        {act === 'ring' && <div className="space-y-1 rounded-lg border p-2" style={line}><p>Click a crossing, or the spot for its middle. The roads that meet there will end on it.</p><label className="block"><span className="flex justify-between"><span>Size</span><span>{ringWide && `${ringWide} across`}</span></span><input type="range" min={10} max={160} value={ringDots} onChange={(e) => onRingDots(Number(e.target.value))} className="w-full accent-[hsl(var(--primary))]" /></label><p style={muted}>Zoom in for a smaller one.</p></div>}
        {act === 'fill' && <div className="space-y-1.5 rounded-lg border p-2" style={line}><p>Click between roads that go all the way round a place, to pave it.</p>{habits && <RoadSurface label="Pave with" value={habits.skin} onChange={habits.setSkin} />}</div>}
        {!open && !act && !square && ways.length > 0 && <p style={muted}>Click a road on the map to see its points and move them. Start or end a road on another to join them.</p>}</> : (<>
        <p>{further ? 'Click on the land to carry on from the last point.' : 'Click on the land, point by point.'} Near another road it joins on. Double-click or press Enter to finish. A point can be dragged.</p>
        <p role="status" style={muted}>{draft.length ? `${draft.length} point${draft.length === 1 ? '' : 's'}` : 'No points yet'}</p>
        <div className="flex gap-1.5 [&>*]:flex-1"><button onClick={onBack} disabled={!draft.length} className={btn} style={line}><Undo2 className="h-3.5 w-3.5" /> Last point</button><button onClick={onFinish} disabled={draft.length < 2} className={btn} style={main}><Check className="h-3.5 w-3.5" /> Finish</button></div>
        <button onClick={onCancel} className={`${btn} w-full`} style={line}>Cancel</button>
      </>)}
      {open && !draft && (
        <div className="space-y-1.5 rounded-lg border p-2" style={line}>
          <p><b>{here?.name || (ring ? 'This ring road' : 'This road')}</b> · {points - (ring ? 1 : 0)} points</p>
          {canPave(here?.style) && <RoadSurface label="Paved with" value={skinOf(here)} onChange={dress(here)} compact />}
          <p style={muted}>Drag a point to move it, or a small dot between two to curve the road there. Onto another road, it joins on. It is saved when you let go.</p>
          {joined > 0 && <p style={muted}>{joined === 1 ? 'Another road meets' : `${joined} other roads meet`} it at this point.</p>}
          {habits && <label className="flex items-center gap-1.5"><input type="checkbox" checked={habits.together} onChange={(e) => habits.setTogether(e.target.checked)} /> Joined roads move together</label>}
          {points > 2 && <RoadCurve label="Whole road" value={roadCurve(way, straight)} onChange={(c) => onBend(c, null, true)} onDone={(c) => onBend(c, null)} />}
          {inner && <RoadCurve label={`Point ${chosen + 1}`} value={roadCurve(way, straight, chosen)} onChange={(c) => onBend(c, chosen, true)} onDone={(c) => onBend(c, chosen)} />}
          <div className="flex gap-1.5 [&>*]:flex-1"><button onClick={onRemovePoint} disabled={chosen === null || points < (ring ? 5 : 3)} className={btn} style={line}>Remove point</button><button onClick={onFurther} disabled={ring} className={btn} style={line}>Carry on</button></div>
          <button onClick={() => onOpen(null)} className={`${btn} w-full`} style={line}><Check className="h-3.5 w-3.5" /> Done</button>
        </div>
      )}
      {spot && !draft && (
        <div className="space-y-1.5 rounded-lg border p-2" style={line}>
          <p><b>{spot.name || 'This square'}</b></p>
          <RoadSurface label="Paved with" value={skinOf(spot)} onChange={dress(spot)} />
          <p style={muted}>It keeps to the roads round it when those are moved.</p>
          <button onClick={() => onOpen(null)} className={`${btn} w-full`} style={line}><Check className="h-3.5 w-3.5" /> Done</button>
        </div>
      )}
      <div className="space-y-1 border-t pt-2" style={line}>
        {squares.map((r) => (
          <div key={r.id} className="flex items-center gap-1 rounded" style={square === r.id ? { background: 'hsl(var(--muted))' } : undefined}>
            <PaintBucket className="h-3 w-3 shrink-0" style={muted} /><input key={r.name} defaultValue={r.name || ''} placeholder="Paved square" onBlur={(e) => { const v = e.target.value.trim(); if (v !== (r.name || '')) onUpdate(r.id, { name: v }); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} className="h-7 min-w-0 flex-1 rounded bg-transparent px-1 outline-none focus:bg-[hsl(var(--background))]" />
            <button onClick={() => onOpen(square === r.id ? null : r.id)} aria-pressed={square === r.id} title="Choose what it is paved with" aria-label="Choose what it is paved with" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><Spline className="h-3.5 w-3.5" style={muted} /></button>
            <button onClick={() => onDelete(r.id)} title="Delete square" aria-label="Delete square" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><Trash2 className="h-3.5 w-3.5" style={muted} /></button>
          </div>
        ))}
        {ways.length === 0 && <p style={muted}>No roads in this era yet</p>}
        {ways.map((r) => (
          <div key={r.id} className="flex items-center gap-1 rounded" style={open === r.id ? { background: 'hsl(var(--muted))' } : undefined}>
            <input key={r.name} defaultValue={r.name || ''} placeholder={ROAD_STYLES[r.style]?.label || 'Road'} onBlur={(e) => { const v = e.target.value.trim(); if (v !== (r.name || '')) onUpdate(r.id, { name: v }); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} className="h-7 min-w-0 flex-1 rounded bg-transparent px-1 outline-none focus:bg-[hsl(var(--background))]" />
            <select value={r.style || 'dirt'} onChange={(e) => onUpdate(r.id, { style: e.target.value })} aria-label="Kind of road" className="h-7 w-24 rounded border bg-transparent px-0.5" style={line}>{Object.entries(ROAD_STYLES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select>
            <button onClick={() => onOpen(open === r.id ? null : r.id)} aria-pressed={open === r.id} title="Show and move its points" aria-label="Show and move its points" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><Spline className="h-3.5 w-3.5" style={muted} /></button>
            <button onClick={() => onDelete(r.id)} title="Delete road" aria-label="Delete road" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><Trash2 className="h-3.5 w-3.5" style={muted} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}