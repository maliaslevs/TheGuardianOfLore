import React from 'react';
import { Slider } from '@/components/ui/slider';
import { LIMIT_GROUPS, around, metres, outside, valueOf } from '@/lib/character/species';
import { FieldLabel } from '../controls/OptionChips';

const pct = (v) => `${Math.round(v * 100)}%`, chip = 'rounded-md border border-border bg-card px-2.5 py-1 text-xs text-foreground hover:bg-muted';

// Between which sizes everyone of a species is. Characters start from its model and their sliders end here.
export default function LimitsPanel({ a, set }) {
  const { limits } = a.species, put = (next, tag) => set((now) => ({ ...now, species: { ...now.species, limits: next } }), tag), drop = (key) => { const { [key]: _, ...rest } = limits; put(rest); }; // eslint-disable-line no-unused-vars
  const begin = (r) => { const v = valueOf(a, r.key), [lo, hi] = r.usual || [v * 0.85, v * 1.15]; put({ ...limits, [r.key]: [Math.max(r.lo, Math.min(lo, v)), Math.min(r.hi, Math.max(hi, v))].map((x) => Math.round(x * 100) / 100) }); };
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">How small and how large anyone of this species can be. The sliders of every character of this species stop here. Characters that already exist keep their size until you change it.</p>
      <div>
        <FieldLabel>Set them all from the typical models</FieldLabel>
        <div className="flex flex-wrap gap-1.5">
          {[['Nearly alike', 0.05], ['Some variety', 0.15], ['Very varied', 0.35]].map(([label, by]) => <button key={label} type="button" className={chip} onClick={() => put(around(a, by))}>{label}</button>)}
          <button type="button" className={chip} disabled={!Object.keys(limits).length} onClick={() => put({})}>No limits</button>
        </div>
      </div>
      {LIMIT_GROUPS.map(([title, rows]) => (
        <div key={title} className="space-y-3">
          <FieldLabel>{title}</FieldLabel>
          {rows.map((r) => {
            const on = limits[r.key], show = r.key === 'height' ? metres : pct, v = valueOf(a, r.key);
            return (
              <div key={r.key}>
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold uppercase tracking-wider text-muted-foreground">{r.label}</span>
                  {on ? <span className="flex items-center gap-2 tabular-nums text-foreground">{show(on[0])} – {show(on[1])}<button type="button" onClick={() => drop(r.key)} aria-label={`No limit for ${r.label.toLowerCase()}`} className="text-muted-foreground underline-offset-2 hover:underline">Clear</button></span>
                    : <button type="button" onClick={() => begin(r)} aria-label={`Set a limit for ${r.label.toLowerCase()}`} className="text-muted-foreground underline-offset-2 hover:underline">Set a limit</button>}
                </div>
                {on && <Slider aria-label={r.label} value={on} min={r.lo} max={r.hi} step={0.01} minStepsBetweenThumbs={1} onValueChange={(n) => put({ ...limits, [r.key]: n }, `limit:${r.key}`)} />}
                {outside(a, r.key, on) && <p className="mt-1 text-[11px] text-amber-600 dark:text-amber-400">{r.key === 'parts' ? 'A part of the model on show is outside this limit.' : `The model on show is ${show(v)}, outside this limit.`}</p>}
              </div>);
          })}
        </div>
      ))}
    </div>
  );
}
