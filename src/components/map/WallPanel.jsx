import React from 'react';
import { Check, PenLine, Spline, Trash2, Undo2, X } from 'lucide-react';
import { isRing, roadCurve } from '@/lib/roadPath';
import { TALL, WALL_KINDS, wallKind } from '@/lib/wallKinds';
import RoadCurve from '@/components/map/RoadCurve';
import UndoRoads from '@/components/map/UndoRoads';
import PatternSwatch from '@/components/room/PatternSwatch';
import { dockStyle } from '@/components/map/MapDock';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-40', main = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' };
const long = (m, units) => (units === 'km' ? `${m < 10 ? m.toFixed(1) : Math.round(m)} m` : `${Math.round(m * 3.28084)} ft`);

// What a wall is like: { surface: its kind, color, width: how high } · onChange(patch, trying): trying while a slider or the colour is still being moved
function WallLook({ value, onChange, units }) {
  const now = wallKind(value), last = React.useRef(null), done = () => { if (last.current === null) return; const width = last.current; last.current = null; onChange({ width }); };
  return (
    <div className="space-y-1.5">
      <div role="group" aria-label="Kind of wall" className="grid grid-cols-3 gap-1">
        {WALL_KINDS.map((k) => (
          <button key={k.key} type="button" aria-pressed={now.key === k.key} title={k.note} onClick={() => onChange({ surface: k.key, color: '' })} className="rounded-md border p-0.5 text-[10px] leading-tight hover:bg-[hsl(var(--muted))]" style={now.key === k.key ? { borderColor: 'hsl(var(--primary))', boxShadow: '0 0 0 1px hsl(var(--primary))' } : line}>
            <span className="relative mb-0.5 block h-7 w-full overflow-hidden rounded" style={{ background: now.key === k.key ? now.c : k.hue }}><PatternSwatch k={k.skin} className="absolute inset-0 h-full w-full object-cover mix-blend-multiply" /></span><span className="block truncate">{k.label}</span></button>
        ))}
      </div>
      <p style={muted}>{now.note}.</p>
      <label className="block"><span className="flex justify-between"><span>Height</span><span>{long(now.high, units)}</span></span><input type="range" min={TALL[0]} max={TALL[1]} step={0.1} value={now.by} aria-valuetext={long(now.high, units)} onChange={(e) => { last.current = Number(e.target.value); onChange({ width: last.current }, true); }} onPointerUp={done} onKeyUp={done} onBlur={done} className="w-full accent-[hsl(var(--primary))]" /></label>
      <div className="flex items-center justify-between gap-2">Colour<span className="flex items-center gap-1.5">{value?.color && <button type="button" className="underline opacity-80 hover:opacity-100" onClick={() => onChange({ color: '' })}>Usual colour</button>}<input type="color" value={now.c} aria-label="Colour of the wall" onChange={(e) => onChange({ color: e.target.value }, true)} onBlur={(e) => { if (e.target.value !== now.hue || value?.color) onChange({ color: e.target.value === now.hue ? '' : e.target.value }); }} className="h-6 w-10 cursor-pointer rounded border bg-transparent" style={line} /></span></div>
    </div>
  );
}

// Great walls and fences on the 3D map, drawn anywhere point by point like the roads (the names of its settings: see RoadDrawPanel).
//   look: how the next one is built, onLook(patch) · walls: this era's
export default function WallPanel({ draft, further, open, onOpen, way, onBend, curve, onCurve, points, chosen, onRemovePoint, onFurther, look, onLook, onStart, onBack, onFinish, onCancel, walls, onUpdate, onDelete, onClose, units, history = null }) {
  const here = walls.find((r) => r.id === open), ring = isRing(way), inner = chosen !== null && (ring || (chosen > 0 && chosen < points - 1));
  return (
    <div className="absolute right-4 top-16 z-20 max-h-[calc(100%-9rem)] w-64 space-y-2 overflow-y-auto rounded-xl p-3 text-xs" style={dockStyle}>
      <div className="flex items-center justify-between"><h3 className="flex-1 text-sm font-semibold">Walls and fences</h3><UndoRoads history={history} what="walls and roads" /><button onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button></div>
      {!open && !(further && draft) && <WallLook value={look} onChange={onLook} units={units} />}
      {!open && <RoadCurve value={curve} onChange={onCurve} />}
      {!draft ? <><button onClick={onStart} className={`${btn} w-full`} style={main}><PenLine className="h-3.5 w-3.5" /> Draw a wall or fence</button>
        {!open && walls.length > 0 && <p style={muted}>Click a wall on the map to change it or move its points.</p>}
        {!open && !walls.length && <p style={muted}>It opens by itself where a road goes through, and where there is water.</p>}</> : (<>
        <p>{further ? 'Click on the land to carry on from the last point.' : 'Click on the land, point by point.'} To close it all round, click its first point. Double-click or press Enter to finish.</p>
        <p role="status" style={muted}>{draft.length ? `${draft.length} point${draft.length === 1 ? '' : 's'}` : 'No points yet'}</p>
        <div className="flex gap-1.5 [&>*]:flex-1"><button onClick={onBack} disabled={!draft.length} className={btn} style={line}><Undo2 className="h-3.5 w-3.5" /> Last point</button><button onClick={onFinish} disabled={draft.length < 2} className={btn} style={main}><Check className="h-3.5 w-3.5" /> Finish</button></div>
        <button onClick={onCancel} className={`${btn} w-full`} style={line}>Cancel</button>
      </>)}
      {here && !draft && (
        <div className="space-y-1.5 rounded-lg border p-2" style={line}>
          <p><b>{here.name || wallKind(here).label}</b> · {points - (ring ? 1 : 0)} points</p>
          <WallLook value={here} onChange={(patch, trying) => onUpdate(here.id, patch, trying)} units={units} />
          <p style={muted}>Drag a point to move it, or a small dot between two to bend the wall there. It is saved when you let go.</p>
          {points > 2 && <RoadCurve label="Whole wall" value={roadCurve(way)} onChange={(c) => onBend(c, null, true)} onDone={(c) => onBend(c, null)} />}
          {inner && <RoadCurve label={`Point ${chosen + 1}`} value={roadCurve(way, false, chosen)} onChange={(c) => onBend(c, chosen, true)} onDone={(c) => onBend(c, chosen)} />}
          <div className="flex gap-1.5 [&>*]:flex-1"><button onClick={onRemovePoint} disabled={chosen === null || points < (ring ? 5 : 3)} className={btn} style={line}>Remove point</button><button onClick={onFurther} disabled={ring} className={btn} style={line}>Carry on</button></div>
          <button onClick={() => onOpen(null)} className={`${btn} w-full`} style={line}><Check className="h-3.5 w-3.5" /> Done</button>
        </div>
      )}
      <div className="space-y-1 border-t pt-2" style={line}>
        {walls.length === 0 && <p style={muted}>No walls or fences in this era yet</p>}
        {walls.map((r) => (
          <div key={r.id} className="flex items-center gap-1 rounded" style={open === r.id ? { background: 'hsl(var(--muted))' } : undefined}>
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: wallKind(r).c }} /><input key={r.name} defaultValue={r.name || ''} placeholder={wallKind(r).label} aria-label="Name of the wall" onBlur={(e) => { const v = e.target.value.trim(); if (v !== (r.name || '')) onUpdate(r.id, { name: v }); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} className="h-7 min-w-0 flex-1 rounded bg-transparent px-1 outline-none focus:bg-[hsl(var(--background))]" />
            <button onClick={() => onOpen(open === r.id ? null : r.id)} aria-pressed={open === r.id} title="Change it, and move its points" aria-label="Change it, and move its points" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><Spline className="h-3.5 w-3.5" style={muted} /></button>
            <button onClick={() => onDelete(r.id)} title="Delete (Undo brings it back)" aria-label="Delete wall" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><Trash2 className="h-3.5 w-3.5" style={muted} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
