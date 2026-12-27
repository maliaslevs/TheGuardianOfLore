import React from 'react';
import { setRays, useRays } from '@/lib/ray/setting';

const LEVELS = [[0, 'Off'], [1, 'On'], [2, 'Finest']];
// Ray tracing on or off, on this device.
export default function RayTracing() {
  const { level, slow } = useRays();
  return (
    <div>
      <div className="flex items-center justify-between gap-2"><span id="rays-label">Ray tracing</span>
        <span className="flex gap-1.5" role="group" aria-labelledby="rays-label">{LEVELS.map(([k, l]) => <button key={k} type="button" aria-pressed={k === level} onClick={() => setRays(k)} className={`rounded-md border px-2 py-1 hover:bg-white/10 ${k === level ? 'border-amber-300/70' : 'border-white/20'}`}>{l}</button>)}</span></div>
      <p className="mt-1 text-white/60">{slow ? 'It was too much for this computer, so it has been turned off. You can try it again.' : 'Real shadows from every lamp and window, light that bounces off the walls, and true reflections. Only on this device.'}</p>
    </div>
  );
}
