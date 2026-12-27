import { dateToStardate, stardateToDate, getDaysPerYear } from '@/lib/planetaryCalendar';

// Eras restart their own year numbering at 0, but the universal stardate keeps
// counting. Each era therefore carries the stardate at which its Year 0 begins;
// eras saved before that existed fall back to the calendar's own epoch.
const zeroEpoch = (calendar) => ({ ...(calendar || {}), epoch_stardate: 0 });

export function eraStartStardate(era, calendar) {
  if (era && era.start_stardate != null && era.start_stardate !== '') return Number(era.start_stardate) || 0;
  return Number(calendar?.epoch_stardate) || 0;
}

export function yearLengthStardate(calendar) {
  if (!calendar) return 0;
  const days = Number(calendar.days_per_year) || getDaysPerYear(calendar.months) || 0;
  return days * (Number(calendar.solar_day_hours) || 24) * 3600;
}

// Era-relative date -> universal stardate
export function dateToEraStardate(year, month, day, era, calendar) {
  if (!calendar) return 0;
  const offset = dateToStardate(year, month, day, zeroEpoch(calendar));
  return Number((eraStartStardate(era, calendar) + offset).toFixed(2));
}

// Universal stardate -> era-relative date
export function eraStardateToDate(stardate, era, calendar) {
  if (!calendar) return { year: 0, month: 1, day: 1 };
  return stardateToDate(Number(stardate) - eraStartStardate(era, calendar), zeroEpoch(calendar));
}

// When an era runs: from its start to the start of the next era of the same
// timeline (a planet's own eras, or the universe-wide ones).
export function eraSpan(era, eras, calendar) {
  const start = eraStartStardate(era, calendar);
  const later = (eras || []).filter((e) => e.id !== era.id && (e.world_id || '') === (era.world_id || ''))
    .map((e) => eraStartStardate(e, calendar)).filter((s) => s > start);
  return { start, end: later.length ? Math.min(...later) : Infinity };
}

// The era a stardate falls in: one of the planet's own eras if it has begun,
// else a universe-wide one, else none.
export function eraAt(eras, stardate, calendar, worldId = null) {
  const begun = (list) => list.filter((e) => eraStartStardate(e, calendar) <= Number(stardate) + 0.005)
    .reduce((best, e) => (!best || eraStartStardate(e, calendar) >= eraStartStardate(best, calendar) ? e : best), null);
  const own = worldId ? begun((eras || []).filter((e) => e.world_id === worldId)) : null;
  return own || begun((eras || []).filter((e) => !e.world_id));
}

// A new era begins one year after the latest known event, so time visibly
// passes between the last year of one era and Year 0 of the next.
export function nextEraStartStardate(events, calendar, fallback = 0) {
  const latest = (events || []).reduce((max, ev) => {
    const sd = Number(ev.universal_stardate);
    return Number.isFinite(sd) && sd > max ? sd : max;
  }, 0);
  const base = latest || Number(fallback) || 0;
  return Number((base + yearLengthStardate(calendar)).toFixed(2));
}