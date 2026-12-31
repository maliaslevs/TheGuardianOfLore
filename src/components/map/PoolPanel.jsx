import React from 'react';
import { Trash2 } from 'lucide-react';
import RoadCurve from '@/components/map/RoadCurve';
import RoadSurface from '@/components/map/RoadSurface';
import { ROUNDED } from '@/lib/roadPath';
import { POOL_EDGES, POOL_KINDS, poolKind, poolName, poolSize } from '@/lib/pools';

const line = { borderColor: 'hsl(var(--border))' }, field = 'w-full rounded border bg-transparent px-2 py-1';
// The chosen pool: what it is, its shape, depth, tiles, edge and water. onChange(patch, live): live while a slider is moved, then onDone()
export default function PoolPanel({ pool, point, unit, unitLabel, editing, onChange, onDone, onDelete, onDropPoint }) {
  const at = point !== undefined ? pool.pts[point] : null, bend = at ? at[2] ?? ROUNDED : pool.pts.reduce((n, q) => n + (q[2] ?? ROUNDED), 0) / pool.pts.length, metric = unitLabel === 'm', deep = (d) => (metric ? `${d.toFixed(2)} m` : `${(d / 0.3048).toFixed(1)} ft`);
  const usual = poolKind(pool)[2], curved = (c) => ({ pts: pool.pts.map((q, i) => (at && i !== point ? q : [q[0], q[1], c])) });
  return (
    <div className="space-y-2.5 text-xs">
      <p style={{ color: 'hsl(var(--muted-foreground))' }}>{poolName(pool)} · {+(poolSize(pool) * unit * unit).toFixed(1)} sq {unitLabel} · {deep(pool.depth)} deep</p>
      {editing && <>
        <input key={`${pool.id}:${pool.name}`} defaultValue={pool.name || ''} placeholder={poolKind(pool)[1]} aria-label="Name of the pool" onBlur={(e) => e.target.value !== (pool.name || '') && onChange({ name: e.target.value })} className={field} style={line} />
        <label className="block">Kind<select value={pool.kind} onChange={(e) => onChange({ kind: e.target.value, ...POOL_KINDS.find(([k]) => k === e.target.value)[2] })} className={`mt-0.5 ${field}`} style={line}>{POOL_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <RoadCurve label={at ? 'Curve at this point' : 'Curve'} value={bend} onChange={(c) => onChange(curved(c), true)} onDone={onDone} />
        {at && pool.pts.length > 3 && <button type="button" className="underline" onClick={onDropPoint}>Take this point out</button>}
        <label className="block"><span className="flex justify-between"><span>Depth</span><span>{deep(pool.depth)}</span></span>
          <input type="range" min={0.15} max={3} step={0.05} value={pool.depth} aria-label="Depth" onChange={(e) => onChange({ depth: Number(e.target.value) }, true)} onPointerUp={onDone} onKeyUp={onDone} onBlur={onDone} className="w-full accent-[hsl(var(--primary))]" /></label>
        <label className="block">Edge<select value={pool.edge} onChange={(e) => onChange({ edge: e.target.value })} className={`mt-0.5 ${field}`} style={line}>{POOL_EDGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <RoadSurface label="Tiles" value={{ surface: pool.surface, color: pool.color }} onChange={onChange} columns={3} />
        <label className="flex items-center justify-between gap-2">Water<span className="flex items-center gap-1.5">{pool.water !== usual.water && <button type="button" className="underline opacity-80 hover:opacity-100" onClick={() => onChange({ water: usual.water })}>Usual colour</button>}
          <input type="color" value={pool.water} aria-label="Colour of the water" onChange={(e) => onChange({ water: e.target.value }, true)} onBlur={onDone} className="h-6 w-10 cursor-pointer rounded border bg-transparent" style={line} /></span></label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={!!pool.lit} onChange={(e) => onChange({ lit: e.target.checked || undefined })} /> Lights in the water</label>
        <button type="button" onClick={onDelete} className="flex items-center gap-1" style={{ color: 'hsl(var(--destructive))' }}><Trash2 className="h-3.5 w-3.5" /> Delete</button>
      </>}
    </div>
  );
}
