import React from 'react';
import { Check, PenLine, Trash2, Undo2, X } from 'lucide-react';
import { ROAD_STYLES } from '@/lib/roadPath';
import { dockStyle } from '@/components/map/MapDock';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-40', main = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' };
const field = 'h-8 w-full rounded-md border bg-transparent px-1';

// Roads on the 3D map: draw one point by point on the land, and change or remove those already there.
//   draft: points of the road being drawn, or null · roads: this era's roads
export default function RoadDrawPanel({ draft, style, onStyle, onStart, onBack, onFinish, onCancel, roads, onUpdate, onDelete, onClose }) {
  return (
    <div className="absolute right-4 top-16 z-20 max-h-[calc(100%-9rem)] w-64 space-y-2 overflow-y-auto rounded-xl p-3 text-xs" style={dockStyle}>
      <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Roads</h3><button onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button></div>
      <label className="block">Kind of road<select value={style} onChange={(e) => onStyle(e.target.value)} className={`${field} mt-1`} style={line}>{Object.entries(ROAD_STYLES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select></label>
      {!draft ? <button onClick={onStart} className={`${btn} w-full`} style={main}><PenLine className="h-3.5 w-3.5" /> Draw a road</button> : (<>
        <p>Click on the land, point by point. Double-click or press Enter to finish.</p>
        <p role="status" style={muted}>{draft.length ? `${draft.length} point${draft.length === 1 ? '' : 's'}` : 'No points yet'}</p>
        <div className="flex gap-1.5 [&>*]:flex-1"><button onClick={onBack} disabled={!draft.length} className={btn} style={line}><Undo2 className="h-3.5 w-3.5" /> Last point</button><button onClick={onFinish} disabled={draft.length < 2} className={btn} style={main}><Check className="h-3.5 w-3.5" /> Finish</button></div>
        <button onClick={onCancel} className={`${btn} w-full`} style={line}>Cancel</button>
      </>)}
      <div className="space-y-1 border-t pt-2" style={line}>
        {roads.length === 0 && <p style={muted}>No roads in this era yet</p>}
        {roads.map((r) => (
          <div key={r.id} className="flex items-center gap-1">
            <input key={r.name} defaultValue={r.name || ''} placeholder={ROAD_STYLES[r.style]?.label || 'Road'} onBlur={(e) => { const v = e.target.value.trim(); if (v !== (r.name || '')) onUpdate(r.id, { name: v }); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} className="h-7 min-w-0 flex-1 rounded bg-transparent px-1 outline-none focus:bg-[hsl(var(--background))]" />
            <select value={r.style || 'dirt'} onChange={(e) => onUpdate(r.id, { style: e.target.value })} aria-label="Kind of road" className="h-7 w-20 rounded border bg-transparent px-0.5" style={line}>{Object.entries(ROAD_STYLES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</select>
            <button onClick={() => onDelete(r.id)} title="Delete road" aria-label="Delete road" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><Trash2 className="h-3.5 w-3.5" style={muted} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}