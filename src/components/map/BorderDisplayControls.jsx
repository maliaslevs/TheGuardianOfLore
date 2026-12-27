import React, { useState } from 'react';
import { Type } from 'lucide-react';
import { DEFAULT_BORDER_STYLE } from '@/components/map/TerritoryLayer';
import FontSelect from '@/components/map/FontSelect';

const muted = { color: 'hsl(var(--muted-foreground))' };
const pct = (v) => `${Math.round(v * 100)}%`;

function Slider({ label, value, min, max, step, onChange, format = pct }) {
  return (
    <label className="block text-[11px]" style={muted}>
      <span className="flex justify-between"><span>{label}</span><span className="tabular-nums">{format(value)}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[hsl(var(--primary))]" />
    </label>
  );
}

function Toggle({ label, hint, on, onChange }) {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-xs" style={{ color: 'hsl(var(--foreground))' }} title={hint}>
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 accent-[hsl(var(--primary))]" />
      <span>{label}</span>
    </label>
  );
}

function Choice({ label, value, options, onChange }) {
  return (
    <div>
      <p className="mb-1 text-[11px]" style={muted}>{label}</p>
      <div className="flex flex-wrap gap-1">
        {options.map(([id, text]) => (
          <button key={id} onClick={() => onChange(id)} className="rounded-md border px-2 py-0.5 text-[11px]"
            style={value === id
              ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' }
              : { borderColor: 'hsl(var(--border))', ...muted }}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

// How kingdom borders and names look on this map (saved per map).
export default function BorderDisplayControls({ value, onChange }) {
  const d = { ...DEFAULT_BORDER_STYLE, ...value };
  const set = (k) => (v) => onChange({ [k]: v });
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>Names</p>
        <Toggle label="Show kingdom names" on={d.showLabels} onChange={set('showLabels')} />
        {d.showLabels && (
          <>
            <Toggle label="Fit names inside their territory" hint="Shrinks a name that would spill past its borders" on={d.fitLabels} onChange={set('fitLabels')} />
            <Toggle label="Keep names the same size when zooming" hint="Names stay readable instead of growing as you zoom in" on={d.fixedLabelSize} onChange={set('fixedLabelSize')} />
            <Toggle label="Outline around names" on={d.labelHalo} onChange={set('labelHalo')} />
            <div>
              <p className="mb-1 text-[11px]" style={muted}>Name font</p>
              <FontSelect value={d.labelFont} onChange={set('labelFont')} allowDefault="Map style's font" className="text-xs" />
            </div>
            <Slider label="Name size" value={d.labelSize} min={0.4} max={2.5} step={0.05} onChange={set('labelSize')} />
            <Slider label="Name opacity" value={d.labelOpacity} min={0.2} max={1} step={0.05} onChange={set('labelOpacity')} />
            <Choice label="Name colour" value={d.labelColor} onChange={set('labelColor')}
              options={[['theme', 'Map style'], ['light', 'Light'], ['dark', 'Dark'], ['border', 'Border colour']]} />
            <Choice label="Lettering" value={d.labelCase} onChange={set('labelCase')}
              options={[['upper', 'CAPITALS'], ['title', 'Title Case'], ['asis', 'As written']]} />
          </>
        )}
      </div>
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>Borders</p>
        <Toggle label="Show borders" on={d.showBorders} onChange={set('showBorders')} />
        {d.showBorders && (
          <>
            <Slider label="Line thickness" value={d.lineWidth} min={0.25} max={3} step={0.05} onChange={set('lineWidth')} />
            <Slider label="Line opacity" value={d.lineOpacity} min={0.1} max={1} step={0.05} onChange={set('lineOpacity')} />
            <Slider label="Fill strength" value={d.fill} min={0} max={3} step={0.05} onChange={set('fill')} />
            <Choice label="Line style" value={d.lineStyle} onChange={set('lineStyle')}
              options={[['theme', 'Map style'], ['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']]} />
            <p className="text-[11px]" style={muted}>Fill and line style show on the flat map; the rest shows in 3D too.</p>
          </>
        )}
      </div>
      <button onClick={() => onChange({ ...DEFAULT_BORDER_STYLE })} className="text-[11px] underline" style={muted}>Reset to defaults</button>
    </div>
  );
}

// Floating button over the map that opens the controls.
export function BorderDisplayButton({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const panel = { background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', color: 'hsl(var(--popover-foreground))' };
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium shadow backdrop-blur-md" style={panel}
        title="How kingdom names and borders look on this map">
        <Type className="h-3.5 w-3.5" /> Names &amp; borders
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-20 mt-1 max-h-[70vh] w-72 overflow-y-auto rounded-lg p-3 shadow-xl" style={panel}>
            <BorderDisplayControls value={value} onChange={onChange} />
          </div>
        </>
      )}
    </div>
  );
}
