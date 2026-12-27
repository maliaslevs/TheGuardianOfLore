import React, { useRef, useState } from 'react';
import { ROAD_STYLES, ROUNDED } from '@/lib/roadPath';

// How much a road curves: from straight with sharp corners, over rounded corners, to one sweeping curve.
//   onChange(curve): while it is moved, to show it · onDone(curve): once it is let go, to save it
export const curveName = (c) => (c < 0.03 ? 'Straight, sharp corners' : c < 0.3 ? 'Tight corners' : c < 0.55 ? 'Rounded corners' : c < 0.85 ? 'Gentle curve' : 'Full curve');
export default function RoadCurve({ value, onChange, onDone, label = 'Curve', disabled = false, compact = false, className = '' }) {
  const last = useRef(null), done = () => { if (last.current === null) return; const v = last.current; last.current = null; onDone?.(v); };
  return (
    <label className={`${compact ? 'flex items-center gap-1.5' : 'block'} ${disabled ? 'opacity-50' : ''} ${className}`} title={`${label}: ${curveName(value)}`}>
      <span className={compact ? 'whitespace-nowrap' : 'flex justify-between gap-2'}><span>{label}</span>{!compact && <span>{curveName(value)}</span>}</span>
      <input type="range" min={0} max={1} step={0.05} value={value} disabled={disabled} aria-label={label} aria-valuetext={curveName(value)}
        onChange={(e) => { last.current = Number(e.target.value); onChange?.(last.current); }} onPointerUp={done} onKeyUp={done} onBlur={done}
        className={`${compact ? 'w-20' : 'w-full'} accent-[hsl(var(--primary))]`} />
    </label>
  );
}

// how much the next road curves, remembered on this device: for canals, and for all others · null: as is usual for its kind
export function useNextCurve(style) {
  const kind = ROAD_STYLES[style]?.straight ? 'canal' : 'road', [all, setAll] = useState(() => { try { return JSON.parse(localStorage.getItem('gol-road-curve')) || {}; } catch { return {}; } });
  const own = Number.isFinite(all[kind]) ? all[kind] : null, set = (v) => setAll((a) => { const n = { ...a, [kind]: v }; try { localStorage.setItem('gol-road-curve', JSON.stringify(n)); } catch { /* only for now, then */ } return n; });
  return { own, shown: own ?? (kind === 'canal' ? 0 : ROUNDED), set };
}
