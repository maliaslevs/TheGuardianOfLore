import React, { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// What is typed in the number box counts on Enter or on leaving the box, so a
// number can be typed digit by digit without being pulled to the limits.
export default function SliderInput({ label, value, min, max, step = 1, onChange, decimals }) {
  const [typed, setTyped] = useState(null); // null = not typing
  const clamp = (v) => Math.min(max, Math.max(min, v));
  const displayValue = decimals != null ? Number(value).toFixed(decimals) : value;
  const apply = () => {
    if (typed === null) return;
    const n = Number(typed);
    if (typed.trim() !== '' && !Number.isNaN(n) && typed !== String(displayValue)) onChange(clamp(n));
    setTyped(null);
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <Label>{label}</Label>
        <Input
          type="number"
          aria-label={typeof label === 'string' ? label : undefined}
          min={min}
          max={max}
          step={step}
          value={typed ?? displayValue}
          onChange={(e) => {
            const v = e.target.value;
            // the little arrows change the value at once; typing waits
            if (e.nativeEvent?.inputType || v === '') setTyped(v); else { setTyped(null); if (!Number.isNaN(Number(v))) onChange(clamp(Number(v))); }
          }}
          onBlur={apply}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } else if (e.key === 'Escape' && typed !== null) { e.stopPropagation(); setTyped(null); } }}
          className="h-7 w-20 px-2 text-xs"
        />
      </div>
      <input
        type="range"
        aria-label={typeof label === 'string' ? label : undefined}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full"
      />
    </div>
  );
}
