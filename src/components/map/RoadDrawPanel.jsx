import React from 'react';
import { Check, PenLine, Spline, Trash2, Undo2, X } from 'lucide-react';
import { roadCurve, ROAD_STYLES } from '@/lib/roadPath';
import RoadCurve from '@/components/map/RoadCurve';
import { dockStyle } from '@/components/map/MapDock';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-40', main = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' };
const field = 'h-8 w-full rounded-md border bg-transparent px-1';

// Roads on the 3D map: draw one point by point on the land, and change or remove those already there.
//   curve: how much the next road curves, onCurve(c) · way: the points of the open road, onBend(c, i, trying): curves all of it, or (i) one point
//   draft: points of the road being drawn, or null · further: it carries on one that is there already · open: the road whose points show, with so many `points`, and which of them is `chosen` · roads: this era's roads
export default function RoadDrawPanel({ draft, further, open, onOpen, way, onBend, curve, onCurve, points, chosen, onRemovePoint, onFurther, style, onStyle, onStart, onBack, onFinish, onCancel, roads, onUpdate, onDelete, onClose }) {
  const straight = !!ROAD_STYLES[roads.find((r) => r.id === open)?.style]?.straight, inner = chosen > 0 && chosen < points - 1;
  return (
    <div className="absolute right-4 top-16 z-20 max-h-[calc(100%-9rem)] w-64 space-y-2 overflow-y-auto rounded-xl p-3 text-xs" style={dockStyle}>
      <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Roads</h3><button onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button></div>
      <label className="block">Kind of road<select value={style} onChange={(e) => onStyle(e.target.value)} className={`${field} mt-1`} style={line}>{Object.entries(ROAD_STYLES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></label>
      {!open && <RoadCurve value={curve} onChange={onCurve} />}
      {!draft ? <><button onClick={onStart} className={`${btn} w-full`} style={main}><PenLine className="h-3.5 w-3.5" /> Draw a road</button>{!open && roads.length > 0 && <p style={muted}>Click a road on the map to see its points and move them.</p>}</> : (<>
        <p>{further ? 'Click on the land to carry on from the last point.' : 'Click on the land, point by point.'} Double-click or press Enter to finish. A point can be dragged.</p>
        <p role="status" style={muted}>{draft.length ? `${draft.length} point${draft.length === 1 ? '' : 's'}` : 'No points yet'}</p>
        <div className="flex gap-1.5 [&>*]:flex-1"><button onClick={onBack} disabled={!draft.length} className={btn} style={line}><Undo2 className="h-3.5 w-3.5" /> Last point</button><button onClick={onFinish} disabled={draft.length < 2} className={btn} style={main}><Check className="h-3.5 w-3.5" /> Finish</button></div>
        <button onClick={onCancel} className={`${btn} w-full`} style={line}>Cancel</button>
      </>)}
      {open && !draft && (
        <div className="space-y-1.5 rounded-lg border p-2" style={line}>
          <p><b>{roads.find((r) => r.id === open)?.name || 'This road'}</b> · {points} points</p>
          <p style={muted}>Drag a point to move it, or a small dot between two to curve the road there. It is saved when you let go.</p>
          {points > 2 && <RoadCurve label="Whole road" value={roadCurve(way, straight)} onChange={(c) => onBend(c, null, true)} onDone={(c) => onBend(c, null)} />}
          {inner && <RoadCurve label={`Point ${chosen + 1}`} value={roadCurve(way, straight, chosen)} onChange={(c) => onBend(c, chosen, true)} onDone={(c) => onBend(c, chosen)} />}
          <div className="flex gap-1.5 [&>*]:flex-1"><button onClick={onRemovePoint} disabled={chosen === null || points < 3} className={btn} style={line}>Remove point</button><button onClick={onFurther} className={btn} style={line}>Carry on</button></div>
          <button onClick={() => onOpen(null)} className={`${btn} w-full`} style={line}><Check className="h-3.5 w-3.5" /> Done</button>
        </div>
      )}
      <div className="space-y-1 border-t pt-2" style={line}>
        {roads.length === 0 && <p style={muted}>No roads in this era yet</p>}
        {roads.map((r) => (
          <div key={r.id} className="flex items-center gap-1 rounded" style={open === r.id ? { background: 'hsl(var(--muted))' } : undefined}>
            <input key={r.name} defaultValue={r.name || ''} placeholder={ROAD_STYLES[r.style]?.label || 'Road'} onBlur={(e) => { const v = e.target.value.trim(); if (v !== (r.name || '')) onUpdate(r.id, { name: v }); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} className="h-7 min-w-0 flex-1 rounded bg-transparent px-1 outline-none focus:bg-[hsl(var(--background))]" />
            <select value={r.style || 'dirt'} onChange={(e) => onUpdate(r.id, { style: e.target.value })} aria-label="Kind of road" className="h-7 w-20 rounded border bg-transparent px-0.5" style={line}>{Object.entries(ROAD_STYLES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select>
            <button onClick={() => onOpen(open === r.id ? null : r.id)} aria-pressed={open === r.id} title="Show and move its points" aria-label="Show and move its points" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><Spline className="h-3.5 w-3.5" style={muted} /></button>
            <button onClick={() => onDelete(r.id)} title="Delete road" aria-label="Delete road" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><Trash2 className="h-3.5 w-3.5" style={muted} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}