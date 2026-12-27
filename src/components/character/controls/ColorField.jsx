import React from 'react';
import { FieldLabel } from './OptionChips';

export default function ColorField({ label, value, swatches, onChange }) {
  return (
    <div>
      <FieldLabel>{label}</FieldLabel>
      <div className="flex flex-wrap items-center gap-1.5">
        {swatches.map((c) => (
          <button key={c} type="button" title={c} onClick={() => onChange(c)}
            className={`h-6 w-6 rounded-full border-2 ${value === c ? 'border-foreground' : 'border-transparent'}`} style={{ background: c }} />
        ))}
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} title="Custom color"
          className="h-6 w-8 cursor-pointer rounded border border-border bg-transparent" />
      </div>
    </div>
  );
}