import React from 'react';

// "Exists from … until …" era selectors, shared by pins and landmasses.
export default function EraRangeFields({ eras, fromId, untilId, onChange, fromLabel = 'From era', untilLabel = 'Until era', hint }) {
  const select = 'mt-1 w-full rounded-md border bg-transparent px-2 py-1.5 text-sm';
  const style = { borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))', background: 'hsl(var(--background))' };
  const label = 'text-xs font-medium uppercase tracking-wider';
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const index = (id) => eras.findIndex((e) => e.id === id);
  const badRange = fromId && untilId && index(untilId) <= index(fromId);
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={label} style={muted}>{fromLabel}</label>
          <select value={fromId || ''} onChange={(e) => onChange({ from: e.target.value, until: untilId || '' })} className={select} style={style}>
            <option value="">Always</option>
            {eras.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
        <div>
          <label className={label} style={muted}>{untilLabel}</label>
          <select value={untilId || ''} onChange={(e) => onChange({ from: fromId || '', until: e.target.value })} className={select} style={style}>
            <option value="">Still exists</option>
            {eras.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
      </div>
      {badRange && <p className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>"Until" must be a later era than "From".</p>}
      {hint && !badRange && <p className="text-xs" style={muted}>{hint}</p>}
    </div>
  );
}
