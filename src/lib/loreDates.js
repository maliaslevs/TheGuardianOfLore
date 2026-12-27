import { formatDate } from '@/lib/planetaryCalendar';

// Lore date fields are stored as "year-month-day" in the planet's own calendar (e.g. "1203-4-12"),
// optionally followed by "@Era Name" to place the year within a specific age/era, and
// "#planetId" when the date belongs to another planet than the entry's own.
// A date field: one named like a date ("Founding Date"), or (when its value
// is given) one already holding a planet date, whatever it is called (a
// template's Date field).
export const isDateField = (key, value) => /date/i.test(key || '') || (value != null && value !== '' && !!parseLoreDate(value));

export function parseLoreDate(value) {
  const m = String(value || '').match(/^(-?\d+)-(\d+)-(\d+)(?:@([^#]*))?(?:#(.+))?$/);
  return m ? { year: +m[1], month: +m[2], day: +m[3], era: m[4] || '', planetId: m[5] || '' } : null;
}

export const makeLoreDate = (year, month, day, era, planetId) =>
  `${year}-${month}-${day}${era ? `@${era}` : ''}${planetId ? `#${planetId}` : ''}`;

// `resolve(planetId)` returns that planet's calendar and eras, so a date entered on
// another planet still reads on its own calendar and with its own era abbreviation.
export function formatLoreDate(value, calendar, eras, resolve) {
  const d = parseLoreDate(value);
  if (!d) return String(value || '');
  const ctx = d.planetId && resolve ? resolve(d.planetId) : null;
  const cal = ctx?.calendar || calendar;
  if (!d.era) return formatDate(d.year, d.month, d.day, cal);
  // An era replaces the calendar's epoch tag, so the two are never printed together.
  const base = formatDate(d.year, d.month, d.day, cal && { ...cal, epoch_name: '' });
  // Full era name, resolved from that planet's eras (older dates may hold an abbreviation).
  const era = (ctx?.eras || eras || []).find((e) => e.name === d.era || e.abbreviation === d.era);
  return `${base} — ${era?.name || d.era}`;
}