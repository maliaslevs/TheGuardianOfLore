import React, { useEffect, useRef, useState } from 'react';
import { PenLine, Trash2, MapPlus, ChevronDown, ChevronRight, Eye, EyeOff, Type } from 'lucide-react';
import { polygonAreaKm2, formatArea } from '@/lib/mapScale';
import { parsePoints } from '@/lib/territoryTexture';
import { DEFAULT_BORDER_STYLE } from '@/components/map/TerritoryLayer';
import BorderDisplayControls from '@/components/map/BorderDisplayControls';

const muted = { color: 'hsl(var(--muted-foreground))' };


// A colour that is saved once you settle on it, not at every step of the picker.
function ColourDot({ value, onChange, ...rest }) {
  const [v, setV] = useState(value), wait = useRef(null), cb = useRef(onChange); cb.current = onChange;
  const send = () => { const q = wait.current; if (!q) return; clearTimeout(q.t); wait.current = null; q.cb(q.v); }, sendRef = useRef(send); sendRef.current = send;
  useEffect(() => { if (!wait.current) setV(value); }, [value]);
  useEffect(() => () => sendRef.current(), []);
  return <input type="color" value={v} {...rest} onBlur={send} onChange={(e) => { const n = e.target.value; setV(n); clearTimeout(wait.current?.t); wait.current = { v: n, cb: cb.current, t: setTimeout(() => sendRef.current(), 350) }; }} />;
}

// Sidebar list of this landmass's kingdom borders for the selected era, with
// how borders and names are shown on this map.
export default function TerritoryPanel({ eraName, inheritedFrom = null, kmPerUnit = null, units = 'mi', territories, drawing, onDraw, onUpdate, onDelete, copySources, onCopy, selectedId = null, onSelect, onSubMap, display = DEFAULT_BORDER_STYLE, onDisplayChange, toolsOnTop = false }) {
  const [showDisplay, setShowDisplay] = useState(true);
  const d = { ...DEFAULT_BORDER_STYLE, ...display };
  return (
    <div className="border-t p-3" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider" style={muted}>Kingdom Borders</h3>
        {!toolsOnTop && <div className="flex items-center">
          {onDisplayChange && (
            <>
              <button onClick={() => onDisplayChange({ showBorders: !d.showBorders })} className="rounded p-1 hover:bg-[hsl(var(--muted))]"
                title={d.showBorders ? 'Hide borders on this map' : 'Show borders on this map'}>
                {d.showBorders ? <Eye className="h-3 w-3" style={muted} /> : <EyeOff className="h-3 w-3" style={muted} />}
              </button>
              <button onClick={() => onDisplayChange({ showLabels: !d.showLabels })} className="rounded p-1 hover:bg-[hsl(var(--muted))]"
                title={d.showLabels ? 'Hide kingdom names' : 'Show kingdom names'}>
                <Type className="h-3 w-3" style={d.showLabels ? muted : { ...muted, opacity: 0.35 }} />
              </button>
            </>
          )}
          <button onClick={onDraw} className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="Draw a new border outline">
            <PenLine className="h-3 w-3" style={{ color: drawing ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))' }} />
          </button>
        </div>}
      </div>
      <p className="mb-2 text-[11px]" style={muted}>{eraName}</p>
      {inheritedFrom && territories.length > 0 && (
        <p className="mb-2 rounded px-2 py-1 text-[11px]" style={{ background: 'hsl(var(--muted))', ...muted }}>
          Carried over from {inheritedFrom}. Any change here gives this era its own copy; earlier eras stay as they are.
        </p>
      )}
      {territories.length === 0 && <p className="px-1 py-2 text-xs" style={muted}>No borders in this era yet</p>}
      <div className="space-y-1">
        {territories.map((t, i) => (
          <div key={i} /* by place, not id: borders carried over get new ids at their first change, and an open colour picker must survive that */ className="flex items-center gap-1 rounded"
            style={selectedId === t.id ? { background: 'hsl(var(--muted))', boxShadow: 'inset 2px 0 0 hsl(var(--primary))' } : {}}>
            <ColourDot value={t.color || '#f97316'} title="Border color" onChange={(color) => onUpdate(t.id, { color })}
              className="h-5 w-5 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0" />
            <input key={`${t.id}:${t.name}`} defaultValue={t.name} title="Rename (click to edit its points on the map)"
              onFocus={() => onSelect?.(t.id)}
              onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.name) onUpdate(t.id, { name: v }); }}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
              className="min-w-0 flex-1 rounded bg-transparent px-1 py-0.5 text-sm outline-none focus:bg-[hsl(var(--background))]"
              style={{ color: 'hsl(var(--sidebar-foreground))' }} />
            {kmPerUnit > 0 && (
              <span className="shrink-0 text-[10px] tabular-nums" style={muted} title="Area inside this border">
                {formatArea(polygonAreaKm2(parsePoints(t.points), kmPerUnit), units)}
              </span>
            )}
            {onSubMap && (
              <button onClick={() => onSubMap(t)} className="rounded p-1 hover:bg-[hsl(var(--background))]"
                title="Create a sub-map of this territory (terrain, biomes, rivers and places come along)">
                <MapPlus className="h-3 w-3" style={muted} />
              </button>
            )}
            <button onClick={() => onDelete(t.id)} className="rounded p-1 hover:bg-[hsl(var(--background))]" title="Delete border">
              <Trash2 className="h-3 w-3" style={muted} />
            </button>
          </div>
        ))}
      </div>
      {copySources.length > 0 && (
        <select value="" onChange={(e) => e.target.value && onCopy(e.target.value === '__base' ? '' : e.target.value)}
          className="mt-2 w-full rounded border bg-transparent px-1 py-1 text-xs" style={{ borderColor: 'hsl(var(--sidebar-border))', ...muted }}>
          <option value="">Copy borders from…</option>
          {copySources.map((s) => <option key={s.id || '__base'} value={s.id || '__base'}>{s.name}</option>)}
        </select>
      )}
      {onDisplayChange && (
        <div className="mt-2">
          <button onClick={() => setShowDisplay((v) => !v)} className="flex items-center gap-1 text-[11px] font-medium" style={muted}>
            {showDisplay ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />} Names & borders
          </button>
          {showDisplay && (
            <div className="mt-2">
              <BorderDisplayControls value={d} onChange={onDisplayChange} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
