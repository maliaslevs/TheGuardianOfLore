import React, { useState } from 'react';
import { FINGERS } from '@/lib/character/rig/pose';
import RangeField from './RangeField';

const curled = (f, i) => Math.min(1, Math.max(0, i === 4 ? (f[1] + 0.1) / 0.95 : f[1] / 1.7)), pct = (k) => `${Math.round(k * 100)}%`;
// Every finger by itself. shape: five fingers, as in rig/pose.js · put(shape)
export default function FingerSliders({ shape, put }) {
  const [open, setOpen] = useState(false), curl = (i, k) => put(shape.map((f, n) => (n === i ? (i === 4 ? [k * 1.1 - 0.3, k * 0.95 - 0.1, k * 0.85 - 0.1, f[3]] : [k * 1.54 - 0.1, k * 1.7, k, f[3]]) : [...f])));
  return (
    <>
      <button type="button" className="text-[11px] text-muted-foreground underline-offset-2 hover:underline" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide the fingers' : 'Bend each finger'}</button>
      {open && FINGERS.map((label, i) => <RangeField key={label} label={label} value={curled(shape[i], i)} min={0} max={1} format={pct} onChange={(k) => curl(i, k)} />)}
      {open && <RangeField label="Spread" value={shape[0][3]} min={-0.1} max={0.3} format={(k) => pct((k + 0.1) / 0.4)} onChange={(k) => put(shape.map((f, i) => [f[0], f[1], f[2], i === 4 ? f[3] : [1, 0.2, -0.55, -1.4][i] * k]))} />}
    </>
  );
}
