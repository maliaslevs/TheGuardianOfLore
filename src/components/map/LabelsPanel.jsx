import React from 'react';
import { Plus, Trash2, Spline, X } from 'lucide-react';
import FontSelect from '@/components/map/FontSelect';
import EraRangeFields from '@/components/map/EraRangeFields';

const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--sidebar-foreground))' };
const border = { borderColor: 'hsl(var(--sidebar-border))' };

function Slider({ label, value, min, max, step, onChange, format, disabled }) {
  return (
    <label className="block text-[11px]" style={{ ...muted, opacity: disabled ? 0.45 : 1 }}>
      <span className="flex justify-between"><span>{label}</span><span className="tabular-nums">{format(value)}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[hsl(var(--primary))]" />
    </label>
  );
}

// Sidebar for map text labels (seas, coasts, mountain ranges, anything).
// Every label's line can be shaped with points on the map or globe; `canDrawPath`
// (flat maps) also allows drawing a new line from scratch.
export default function LabelsPanel({
  title = 'Labels', hint, labels, selectedId, onSelect, adding, onAdd, onUpdate, onDelete, eras = [],
  canDrawPath = false, drawingPath = false, onDrawPath, sizeMax = 80,
}) {
  const sel = labels.find((l) => l.id === selectedId);
  const set = (k) => (v) => sel && onUpdate(sel.id, { [k]: v });
  const hasPath = !!sel?.path && sel.path !== '[]';
  return (
    <div className="border-t p-3" style={border}>
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wider" style={muted}>{title}</h3>
      </div>
      {hint && <p className="mb-2 text-[11px]" style={muted}>{hint}</p>}
      {onAdd && <button onClick={onAdd} className="mb-2 flex w-full items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-medium"
        style={adding ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'hsl(var(--muted))', ...fg }}>
        <Plus className="h-3 w-3" /> {adding ? 'Click the map to place it…' : 'Add a label'}
      </button>}
      {labels.length === 0 && <p className="px-1 py-1 text-xs" style={muted}>No labels in this era yet.</p>}
      <div className="space-y-0.5">
        {labels.map((l) => (
          <div key={l.id} className="flex items-center gap-1 rounded"
            style={l.id === selectedId ? { background: 'hsl(var(--muted))', boxShadow: 'inset 2px 0 0 hsl(var(--primary))' } : {}}>
            <button onClick={() => onSelect(l.id === selectedId ? null : l.id)} className="min-w-0 flex-1 truncate px-1.5 py-1 text-left text-sm"
              style={{ ...fg, fontFamily: l.font || undefined }}>
              {l.text || 'Label'}
            </button>
            <button onClick={() => onDelete(l.id)} className="rounded p-1 hover:bg-[hsl(var(--background))]" title="Delete label">
              <Trash2 className="h-3 w-3" style={muted} />
            </button>
          </div>
        ))}
      </div>

      {sel && (
        <div className="mt-3 space-y-2 rounded-md border p-2" style={border}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>Edit label</span>
            <button onClick={() => onSelect(null)} className="rounded p-0.5" title="Done"><X className="h-3 w-3" style={muted} /></button>
          </div>
          <input key={`${sel.id}:${sel.text}`} defaultValue={sel.text} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== sel.text) onUpdate(sel.id, { text: v }); }}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
            className="w-full rounded border bg-transparent px-2 py-1 text-sm" style={{ ...border, ...fg }} placeholder="Label text" />
          <FontSelect value={sel.font} onChange={set('font')} allowDefault="Default (serif)" className="text-xs" />
          <Slider label="Size" value={sel.size || 16} min={4} max={sizeMax} step={1} onChange={set('size')} format={(v) => v} />
          <Slider label="Letter spacing" value={sel.spacing ?? 0.1} min={0} max={1.2} step={0.02} onChange={set('spacing')} format={(v) => `${v.toFixed(2)} em`} />
          <div className="flex gap-1">
            {canDrawPath && (
              <button onClick={onDrawPath} className="flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1 text-xs"
                style={drawingPath ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'hsl(var(--muted))', ...fg }}
                title="Draw a new line for the text to follow, e.g. along a coastline (points snap to coasts, rivers and borders)">
                <Spline className="h-3 w-3" /> {hasPath ? 'Redraw line' : 'Draw a line'}
              </button>
            )}
            {hasPath && (
              <button onClick={() => onUpdate(sel.id, { path: '' })} className="flex-1 rounded-md px-2 py-1 text-xs" style={{ background: 'hsl(var(--muted))', ...fg }}
                title="Forget the shaped line and go back to the curve and rotation sliders">
                Reset line
              </button>
            )}
          </div>
          <p className="text-[11px]" style={muted}>
            {hasPath ? `This label follows its own line. Drag the purple points on the ${canDrawPath ? 'map' : 'globe'} to shape it, drag a + to add a bend, right-click a point to remove it.`
              : `Drag the purple points on the ${canDrawPath ? 'map' : 'globe'} to shape the line freely, or use the curve and rotation below.`}
          </p>
          <Slider label="Curve" value={sel.curve || 0} min={-1} max={1} step={0.02} onChange={set('curve')} format={(v) => (v === 0 ? 'none' : v.toFixed(2))} disabled={hasPath} />
          <Slider label="Rotation" value={sel.rotation || 0} min={-180} max={180} step={1} onChange={set('rotation')} format={(v) => `${v}°`} disabled={hasPath} />
          <div className="grid grid-cols-2 gap-2 text-[11px]" style={muted}>
            <label className="flex items-center gap-1.5">Colour
              <input type="color" value={sel.color || '#1f2937'} onChange={(e) => set('color')(e.target.value)} className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0" />
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={sel.halo !== false} onChange={(e) => set('halo')(e.target.checked)} className="accent-[hsl(var(--primary))]" /> Outline
              <input type="color" value={sel.halo_color || '#ffffff'} onChange={(e) => set('halo_color')(e.target.value)} className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0" />
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={!!sel.italic} onChange={(e) => set('italic')(e.target.checked)} className="accent-[hsl(var(--primary))]" /> Italic
            </label>
            <select value={sel.text_case || 'asis'} onChange={(e) => set('text_case')(e.target.value)}
              className="rounded border bg-transparent px-1 py-0.5" style={{ ...border, ...fg }}>
              <option value="asis">As written</option>
              <option value="upper">CAPITALS</option>
              <option value="title">Title Case</option>
            </select>
          </div>
          <Slider label="Opacity" value={sel.opacity ?? 1} min={0.1} max={1} step={0.05} onChange={set('opacity')} format={(v) => `${Math.round(v * 100)}%`} />
          {eras.length > 0 && (
            <EraRangeFields eras={eras} fromId={sel.founded_era_id} untilId={sel.until_era_id} fromLabel="Shown from" untilLabel="Until"
              onChange={({ from, until }) => onUpdate(sel.id, { founded_era_id: from, until_era_id: until })} />
          )}
        </div>
      )}
    </div>
  );
}
