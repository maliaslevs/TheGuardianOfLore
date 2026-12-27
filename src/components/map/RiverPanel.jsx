import React, { useState } from 'react';
import { ChevronRight, GitBranch, Sparkles, Waves, X } from 'lucide-react';
import { parsePolylines } from '@/lib/rivers';
import EraRangeFields from '@/components/map/EraRangeFields';

const SWATCHES = ['#8fe0ff', '#5fb3e0', '#3a7ca5', '#2b6cb0', '#7fd4f5'];
const SIZES = [{ id: 'stream', label: 'Stream' }, { id: 'river', label: 'River' }, { id: 'great', label: 'Great river' }];
// Which size a river is, from its widest point.
const sizeOf = (r) => {
  const max = Math.max(0, ...parsePolylines(r.points).flat().map((p) => p.w ?? 0.5));
  return max <= 0.3 ? 'stream' : max <= 0.75 ? 'river' : 'great';
};

// The usual river colors, and any other.
function Swatches({ value, onPick, what }) {
  return (
    <div className="flex items-center gap-1">
      {SWATCHES.map((c) => (
        <button key={c} type="button" onClick={() => onPick(c)} title={`Use this color for ${what}`} aria-pressed={value === c}
          className="h-5 w-5 rounded-full border-2" style={{ background: c, borderColor: value === c ? 'hsl(var(--foreground))' : 'transparent' }} />
      ))}
      <input type="color" value={value || SWATCHES[0]} onChange={(e) => onPick(e.target.value)} title={`Any color for ${what}`} aria-label={`Any color for ${what}`}
        className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0" />
    </div>
  );
}

export default function RiverPanel({
  rivers = [], riverTool, onToolChange, onAuto, autoBusy, onDelete, riverColor, onColorChange,
  drawSize = 'river', onDrawSize, onResize,
  eras = [], eraId = '', inEra = null, onUpdate, onChangeCourse,
}) {
  const [openId, setOpenId] = useState(null);
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const eraName = eras.find((e) => e.id === eraId)?.name;
  return (
    <div className="space-y-3 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
      <div className="text-xs font-medium uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>
        Rivers
      </div>

      <div className="flex gap-2">
        {onAuto && <button
          onClick={onAuto}
          disabled={autoBusy}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium disabled:opacity-50"
          style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}
        >
          <Sparkles className="h-3.5 w-3.5" /> {autoBusy ? 'Tracing…' : 'Auto Rivers'}
        </button>}
        <button
          onClick={() => onToolChange(riverTool ? null : 'draw')}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium"
          style={riverTool
            ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'hsl(var(--primary))' }
            : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
        >
          <Waves className="h-3.5 w-3.5" /> {riverTool ? 'Drawing' : 'Draw River'}
        </button>
      </div>

      <div className="text-[11px] font-medium" style={muted}>New rivers</div>
      {onDrawSize && (
        <div className="flex items-center gap-2">
          <span className="w-8 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Size</span>
          <div className="flex flex-1 gap-1 rounded-md p-0.5" style={{ background: 'hsl(var(--muted))' }}>
            {SIZES.map((s) => (
              <button key={s.id} onClick={() => onDrawSize(s.id)} title={`Draw a ${s.label.toLowerCase()}`}
                className="flex-1 rounded px-1.5 py-1 text-[11px] font-medium"
                style={drawSize === s.id ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center gap-2">
        <span className="w-8 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Color</span>
        <Swatches value={riverColor} onPick={onColorChange} what="new rivers" />
      </div>

      {rivers.length > 0 ? (
        <div className="max-h-48 space-y-1 overflow-y-auto">
          {rivers.map((r) => {
            const here = !inEra || inEra(r);
            const open = openId === r.id;
            const span = [r.founded_era_id && `from ${eras.find((e) => e.id === r.founded_era_id)?.name || '…'}`, r.until_era_id && `gone from ${eras.find((e) => e.id === r.until_era_id)?.name || '…'}`].filter(Boolean).join(' · ');
            return (
              <div key={r.id} className="rounded-md text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))', opacity: here ? 1 : 0.55 }}>
                <div className="flex items-center gap-2 px-2 py-1">
                  {onUpdate && (
                    <button onClick={() => setOpenId(open ? null : r.id)} className="opacity-60 hover:opacity-100" title="Name, color and eras">
                      <ChevronRight className={`h-3 w-3 transition-transform ${open ? 'rotate-90' : ''}`} />
                    </button>
                  )}
                  <Waves className="h-3 w-3 shrink-0" style={{ color: r.color || '#8fe0ff' }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{r.name}</span>
                    {(span || !here) && <span className="block truncate text-[10px]" style={muted}>{!here ? `Not flowing in ${eraName || 'this era'}` : span}</span>}
                  </span>
                  {onResize ? (
                    <select value={sizeOf(r)} onChange={(e) => onResize(r, e.target.value)} title="Stream, river or great river"
                      className="rounded border bg-transparent px-1 py-0.5 text-[11px]" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
                      {SIZES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                  ) : <span className="opacity-50">{r.kind}</span>}
                  <button onClick={() => onDelete(r)} className="opacity-60 hover:opacity-100" title="Delete river">
                    <X className="h-3 w-3" />
                  </button>
                </div>
                {open && onUpdate && (
                  <div className="space-y-2 px-2 pb-2 pt-1">
                    <input defaultValue={r.name || ''} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== r.name) onUpdate(r, { name: v }); }}
                      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} placeholder="River name"
                      className="w-full rounded border bg-transparent px-1.5 py-1 text-xs" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }} />
                    <Swatches value={r.color || '#8fe0ff'} onPick={(color) => onUpdate(r, { color })} what={r.name || 'this river'} />
                    {eras.length > 0 ? (
                      <>
                        <EraRangeFields eras={eras} fromId={r.founded_era_id} untilId={r.until_era_id} fromLabel="Flows from" untilLabel="Dried up / gone"
                          onChange={({ from, until }) => onUpdate(r, { founded_era_id: from, until_era_id: until })} />
                        {onChangeCourse && eraId && here && (
                          <button onClick={() => onChangeCourse(r, sizeOf(r))} title="End this river in this era and draw where it flows from now on"
                            className="flex w-full items-center justify-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-medium" style={{ borderColor: 'hsl(var(--border))' }}>
                            <GitBranch className="h-3 w-3" /> Change course in {eraName || 'this era'}
                          </button>
                        )}
                        <p className="text-[10px]" style={muted}>
                          {eraId ? 'Change course ends this river here; then draw its new path and it carries on under the same name from this era.' : 'Pick an era at the top to change a river’s course in it.'}
                        </p>
                      </>
                    ) : (
                      <p className="text-[10px]" style={muted}>Add eras in the timeline to make rivers appear, change course or dry up over time.</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          No rivers yet. Auto-trace them from the terrain, or draw one by hand.
        </p>
      )}
    </div>
  );
}