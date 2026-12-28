import React from 'react';
import NumberBox from '@/components/NumberBox';

const box = { borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' };

// A date in a place's own calendar and eras. value: a moment (see lib/worldTime.js) · onChange(moment)
export default function MomentInput({ times, id, value, onChange, label }) {
  const place = times.get(id), d = times.date(id, value), months = place.year.months, eras = [...place.eras].sort((a, b) => times.secondsBetween(id, times.eraStart(id, a), times.eraStart(id, b)));
  const most = (month) => (months.length ? months[month - 1].days : place.year.days);
  const set = (patch) => { const next = { ...d, ...patch }; next.day = Math.min(next.day, most(next.month || 1)); onChange(times.fromDate(id, next)); };
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={label}>
      <NumberBox aria-label={`${label}: day`} title="Day" value={d.day} min={1} max={most(d.month || 1)} step={1} onChange={(day) => set({ day: Math.round(day) })} className="h-9 w-20" />
      {months.length > 0 && (
        <select aria-label={`${label}: month`} value={d.month} onChange={(e) => set({ month: Number(e.target.value) })} className="h-9 max-w-40 rounded-md border px-2 text-sm" style={box}>
          {months.map((m, i) => <option key={i} value={i + 1}>{m.name}</option>)}
        </select>
      )}
      <NumberBox aria-label={`${label}: year`} title="Year" value={d.year} step={1} onChange={(year) => set({ year: Math.round(year) })} className="h-9 w-36" />
      {eras.length > 0 && (
        // another era: the same year number, counted from there
        <select aria-label={`${label}: era`} value={d.era?.id || ''} onChange={(e) => set({ era: eras.find((x) => x.id === e.target.value) || null })} className="h-9 max-w-44 rounded-md border px-2 text-sm" style={box}>
          {!d.era && <option value="">Before every era</option>}
          {eras.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
      )}
    </div>
  );
}
