import React, { useEffect, useRef } from 'react';
import { FENCES, FENCE_MAX, FENCE_MIN, OUTER_WALLS, drawFence, fenceColour, fenceHigh, fenceOf, fenceOwn, fenceUsual } from '@/lib/fences';

const NOWHERE = {};

// A kind of fence drawn small from the front, in its own colour.
export function FenceIcon({ style, w = 76, h = 34, home = '' }) {
  const ref = useRef(null), kind = style.fence, color = style.color, outer = style.outer;
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = h * dpr;
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#c9d6c4'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#8fa676'; ctx.fillRect(0, h - 3, w, 3);
    const s = { fence: kind, color, outer }, at = { home }, high = fenceHigh(s, at), k = Math.min(17, (h - 7) / (high + 0.12)), len = w / k; drawFence(ctx, s, len, high, (u) => u * k, (y) => h - 2.5 - y * k, k, at);
  }, [kind, color, outer, w, h, home]);
  return <canvas ref={ref} style={{ width: w, height: h }} className="max-w-full rounded-sm" aria-hidden="true" />;
}

// Which fence, how high and what colour.
//   at: where it stands (see lib/fences.js) · value: the wall's style · onLive(patch): as it changes · onCommit(): when it is done · colour: also choose the colour here · dark: in a 3D room
export default function FencePicker({ value, onLive, onCommit = () => {}, disabled, colour = false, dark = false, at = NOWHERE, unset = false }) { // unset: none of them is chosen yet
  const f = fenceOf(value), high = fenceHigh(value, at), set = (patch) => { onLive(patch); onCommit(); }, quiet = dark ? { opacity: 0.75 } : { color: 'hsl(var(--muted-foreground))' };
  return (
    <div className="space-y-2 text-xs">
      <div role="group" aria-label="Kind of fence" className="grid grid-cols-3 gap-1">
        {FENCES.map((q) => (
          <button key={q.label} type="button" disabled={disabled} aria-pressed={!unset && f.key === q.key} onClick={() => set({ fence: q.key, fh: undefined })} title={q.label}
            className={`flex flex-col items-center gap-0.5 rounded-md p-1 text-[10px] leading-tight ${dark ? 'hover:bg-white/10' : 'hover:bg-[hsl(var(--muted))]'}`}
            style={!unset && f.key === q.key ? { outline: `2px solid ${dark ? '#fff' : 'hsl(var(--primary))'}` } : {}}>
            <FenceIcon style={{ fence: q.key, color: fenceOwn(value), outer: q.key ? '' : value?.outer }} home={at.home} />
            <span className="text-center">{q.label}</span>
          </button>
        ))}
      </div>
      {!unset && <>{!f.key && <label className="flex items-center gap-2" style={quiet}>
        Made of
        <select value={value?.outer || ''} disabled={disabled} onChange={(e) => set({ outer: e.target.value })} className={`h-7 min-w-0 flex-1 rounded-md border px-1 text-xs ${dark ? 'border-white/20 bg-slate-900 text-white' : ''}`} style={dark ? {} : { borderColor: 'hsl(var(--input))' }}>
          <option value="">As the building</option>
          {OUTER_WALLS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </label>}
      <label className="flex items-center gap-2" style={quiet}>
        Height
        <input type="range" min={FENCE_MIN} max={FENCE_MAX} step="0.1" value={high} disabled={disabled} aria-valuetext={`${high.toFixed(1)} metres`}
          onChange={(e) => onLive({ fh: Number(e.target.value) })} onPointerUp={onCommit} onKeyUp={onCommit} className="min-w-0 flex-1" />
        <span className="w-10 tabular-nums">{high.toFixed(1)} m</span>
      </label>
      <div className="flex items-center gap-2" style={quiet}>
        {colour && <label className="flex items-center gap-2">Colour<input type="color" value={fenceColour(value, at)} disabled={disabled} onChange={(e) => onLive({ color: e.target.value })} onBlur={onCommit} className="h-6 w-10 cursor-pointer rounded border bg-transparent" /></label>}
        {fenceOwn(value) && <button type="button" disabled={disabled} className="underline" onClick={() => set({ color: '#6b4a2b' })}>Its usual colour</button>}
        {value?.fh > 0 && Math.abs(value.fh - fenceUsual(value, at)) > 0.01 && <button type="button" disabled={disabled} className="underline" onClick={() => set({ fh: undefined })}>Its usual height</button>}
      </div></>}
    </div>
  );
}
