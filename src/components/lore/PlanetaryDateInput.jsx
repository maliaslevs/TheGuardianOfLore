import React from 'react';
import { Link } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { parseMonths } from '@/lib/planetaryCalendar';
import { parseLoreDate, makeLoreDate, formatLoreDate } from '@/lib/loreDates';
import PlanetSelect from '@/components/lore/PlanetSelect';

const selectCls = 'h-9 rounded-md border bg-transparent px-2 text-sm';
const selectStyle = { borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' };

// Date picker that uses the planet's calendar (its months and their day counts) instead of Earth's.
// An optional planet picks which planet's calendar and eras the date belongs to.
export default function PlanetaryDateInput({ value, onChange, calendar, worldId, eras = [], planets = [], resolve }) {
  const d = parseLoreDate(value);
  // The entry's own planet is the default; another planet is stored on the date itself.
  const planetId = d?.planetId || worldId;
  const ctx = resolve ? resolve(planetId) : null;
  const cal = ctx?.calendar || calendar;
  const eraList = ctx?.eras || eras;
  const months = parseMonths(cal?.months);
  const daysInMonth = d ? (months[d.month - 1]?.days || 30) : 0;

  const update = (patch) => {
    const next = { year: d?.year ?? 0, month: d?.month ?? 1, day: d?.day ?? 1, era: d?.era ?? '', planetId: d?.planetId ?? '', ...patch };
    const max = months[next.month - 1]?.days || 30;
    onChange(makeLoreDate(next.year, next.month, Math.min(next.day, max), next.era, next.planetId));
  };

  // Moving the date to another planet keeps the day where possible and drops an era that planet doesn't have.
  const changePlanet = (id) => {
    const pid = id === worldId ? '' : id;
    const nextCtx = resolve ? resolve(pid || worldId) : null;
    const nextMonths = parseMonths((nextCtx?.calendar || calendar)?.months);
    const nextEras = nextCtx?.eras || eras;
    const era = d?.era && nextEras.some((e) => e.name === d.era) ? d.era : '';
    const max = nextMonths[(d?.month || 1) - 1]?.days || 30;
    onChange(makeLoreDate(d?.year ?? 0, d?.month ?? 1, Math.min(d?.day ?? 1, max), era, pid));
  };

  if (!cal || months.length === 0) {
    return (
      <p className="flex-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
        This planet and its universe have no calendar yet.{' '}
        <Link to={`/world/${worldId}/settings`} className="underline">Set one up in World Settings</Link>
      </p>
    );
  }

  return (
    <div className="flex-1 space-y-1">
      {planets.length > 1 && (
        <PlanetSelect value={planetId} planets={planets} currentWorldId={worldId} onChange={changePlanet} />
      )}
      <div className="flex gap-1.5">
        <select className={`${selectCls} w-16`} style={selectStyle} value={d?.day ?? ''} onChange={e => update({ day: +e.target.value })}>
          <option value="" disabled>Day</option>
          {Array.from({ length: daysInMonth || months[0].days || 30 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
        </select>
        <select className={`${selectCls} min-w-0 flex-1`} style={selectStyle} value={d?.month ?? ''} onChange={e => update({ month: +e.target.value })}>
          <option value="" disabled>Month</option>
          {months.map((m, i) => <option key={i} value={i + 1}>{m.name || `Month ${i + 1}`}</option>)}
        </select>
        <Input type="number" placeholder="Year" className="w-20" value={d?.year ?? ''} onChange={e => update({ year: parseInt(e.target.value, 10) || 0 })} />
      </div>
      <select className={`${selectCls} w-full`} style={selectStyle} value={d?.era ?? ''} onChange={e => update({ era: e.target.value })}>
        <option value="">{eraList.length ? 'Age / Era (none)' : 'No eras yet — add them in the Timeline'}</option>
        {eraList.map(er => <option key={er.id} value={er.name}>{er.name}</option>)}
      </select>
      {d && (
        <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          {formatLoreDate(value, calendar, eras, resolve)} · {ctx?.planet?.name ? `${ctx.planet.name} · ` : ''}{cal.name}
          <button type="button" className="ml-2 underline" onClick={() => onChange('')}>clear</button>
        </p>
      )}
    </div>
  );
}