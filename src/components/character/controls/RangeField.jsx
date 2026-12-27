import React from 'react';
import { Slider } from '@/components/ui/slider';

export default function RangeField({ label, value, min, max, step = 0.01, onChange, format }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs">
        <span className="font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
        <span className="tabular-nums text-foreground">{format ? format(value) : value}</span>
      </div>
      <Slider aria-label={label} value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v)} />
    </div>
  );
}