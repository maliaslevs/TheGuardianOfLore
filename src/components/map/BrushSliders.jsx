import React from 'react';
import { fromCliffSlide, toCliffSlide } from '@/lib/cliffHeight';
import { PEAK_KM, formatHeight } from '@/lib/climb';

const muted = { color: 'hsl(var(--muted-foreground))' };

function Slider({ label, value, display, min, max, step, onChange, width = 'w-24', valueWidth = 'w-8' }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-medium" style={muted}>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} className={width} />
      <span className={`${valueWidth} text-xs tabular-nums`} style={muted}>{display}</span>
    </div>
  );
}

// `sizeOnly`: just the size (painting biomes has no strength or hardness);
// `cliff`: only how tall it is, { drop, onDrop, peakKm, units };
// `steps`: how tall the steps of a terrace are, in the same way;
// `steady`: no strength (the Beach brush always works to the same level).
export default function BrushSliders({ size, strength, hardness, onSize, onStrength, onHardness, sizeOnly = false, steady = false, cliff = null, steps = null }) {
  if (cliff) return <Slider label="Cliff height" value={toCliffSlide(cliff.drop)} display={formatHeight(cliff.drop * (cliff.peakKm || PEAK_KM), cliff.units)} min="0" max="1" step="0.01" onChange={(k) => cliff.onDrop(fromCliffSlide(k))} width="w-40" valueWidth="w-20" />;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Slider label="Size" value={size} display={`${size}px`} min="2" max="200" step="1" onChange={onSize} />
      {steps && <Slider label="Step height" value={toCliffSlide(steps.drop)} display={formatHeight(steps.drop * (steps.peakKm || PEAK_KM), steps.units)} min="0" max="1" step="0.01" onChange={(k) => steps.onDrop(fromCliffSlide(k))} valueWidth="w-16" />}
      {!sizeOnly && <>
      {/* Squared scale: most of the track covers the light end, down to 0.0005 */}
      {!steady && <Slider label="Strength" value={Math.sqrt(strength / 0.3)} display={strength < 0.01 ? strength.toFixed(4) : strength.toFixed(3)}
        min="0.04" max="1" step="0.005" onChange={p => onStrength(Math.round(0.3 * p * p * 10000) / 10000)} valueWidth="w-12" />}
      <Slider label="Hardness" value={hardness} display={`${Math.round(hardness * 100)}%`} min="0" max="1" step="0.05" onChange={onHardness} width="w-20" />
      </>}
    </div>
  );
}