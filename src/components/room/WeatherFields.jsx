import React from 'react';
import MetreSlider from '@/components/room/MetreSlider';
import { hasFall, weatherOf, weathersFor } from '@/lib/room/weather';

// The weather outside a room's windows, and how strong it is.
//   out: what the windows look onto · clocked: the room goes by the planet's clock
export default function WeatherFields({ design, onChange, out, clocked, className }) {
  const now = weatherOf(design, out), list = weathersFor(out, clocked), at = list.some(([k]) => k === now) ? now : '', much = design.weather_much ?? 1;
  return (<>
    <label className="block">Weather outside
      <select value={at} onChange={(e) => onChange({ weather: e.target.value || undefined })} className={className}>{list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
    {hasFall(out, at) && <MetreSlider label="How strong" value={much} min={0.3} max={1.5} step={0.1} say={(v) => (v < 0.65 ? 'light' : v < 1.15 ? 'usual' : 'heavy')} onChange={(v) => onChange({ weather_much: Math.abs(v - 1) < 0.05 ? undefined : v })} />}
  </>);
}
