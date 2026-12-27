import React from 'react';
import RangeField from './RangeField';

const pct = (v) => `${Math.round(v * 100)}%`, both = (v) => (Math.abs(v) < 0.005 ? 'Usual' : `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}`);
// Several sliders at once. rows: [key, label, min, max] · values below 0 go both ways from the middle
export default function Sliders({ rows, values, onChange }) {
  return rows.map(([k, label, min, max]) => <RangeField key={k} label={label} value={values[k] ?? (min < 0 ? 0 : 1)} min={min} max={max} format={min < 0 ? both : pct} onChange={(v) => onChange(k, v)} />);
}
