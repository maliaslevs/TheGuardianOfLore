// ============================================================================
// Planetary Calendar Calculation Library
// Based on sidereal-to-solar day conversion physics
// ============================================================================

/**
 * Calculate the solar day length (one day/night cycle) from orbital properties.
 *
 * Formula (prograde):  1/solar = 1/sidereal - 1/orbital
 *   → solar = (T × S) / (T - 1)
 *
 * Formula (retrograde): 1/solar = 1/sidereal + 1/orbital
 *   → solar = (T × S) / (T + 1)
 *
 * Where:
 *   S = sidereal day length (hours) — one full rotation relative to stars
 *   T = orbital period in sidereal days — number of sidereal rotations per orbit
 *
 * @param {number} siderealDayHours  - Sidereal rotation period in hours
 * @param {number} orbitalPeriodDays - Orbital period measured in sidereal days
 * @param {boolean} retrograde       - True if rotation is retrograde
 * @returns {number} Solar day length in hours
 */
export function calculateSolarDay(siderealDayHours, orbitalPeriodDays, retrograde = false) {
  if (!siderealDayHours || !orbitalPeriodDays || siderealDayHours <= 0 || orbitalPeriodDays <= 1) return 0;
  const T = orbitalPeriodDays;
  const S = siderealDayHours;
  return retrograde
    ? (T * S) / (T + 1)
    : (T * S) / (T - 1);
}

/**
 * Calculate the number of solar days per orbital period (year length).
 * Prograde: T - 1 solar days per orbit (planet loses one rotation to orbital motion)
 * Retrograde: T + 1 solar days per orbit
 *
 * @param {number} orbitalPeriodDays - Orbital period in sidereal days
 * @param {boolean} retrograde
 * @returns {number} Solar days per year
 */
export function calculateDaysPerYear(orbitalPeriodDays, retrograde = false) {
  if (!orbitalPeriodDays || orbitalPeriodDays <= 1) return 0;
  return retrograde ? orbitalPeriodDays + 1 : orbitalPeriodDays - 1;
}

// ============================================================================
// Month Generation
// ============================================================================

const STAR_PREFIXES = [
  'Star', 'Aether', 'Nova', 'Cosmo', 'Lumin', 'Void', 'Astro', 'Helio',
  'Quasar', 'Nebu', 'Pulsar', 'Stellar', 'Galax', 'Chrono', 'Orbit', 'Prism',
  'Zenith', 'Nadir', 'Apex', 'Sol', 'Luna', 'Terra',
];
const STAR_SUFFIXES = [
  'fall', 'tide', 'dawn', 'crest', 'borne', 'reach', 'march', 'veil',
  'glow', 'drift', 'span', 'arc', 'turn', 'ward', 'gale', 'shift',
];

const PLANET_PREFIXES = [
  'Frost', 'Sun', 'Moon', 'Wind', 'Storm', 'Bloom', 'Harvest', 'Leaf',
  'Snow', 'Rain', 'Dew', 'Mist', 'Ash', 'Ember', 'Tide', 'Earth',
  'Green', 'Gold', 'Silver', 'Iron', 'Oak', 'Wolf', 'Raven', 'Bear',
];
const PLANET_SUFFIXES = [
  'fall', 'tide', 'wind', 'dawn', 'crest', 'borne', 'reach', 'march',
  'veil', 'glow', 'month', 'tide', 'shade', 'break', 'song', 'ward',
];

/**
 * Generate procedural month names.
 * @param {number} count - Number of months
 * @param {'star'|'planetary'} style
 * @returns {string[]}
 */
export function generateMonthNames(count, style = 'planetary') {
  const prefixes = style === 'star' ? STAR_PREFIXES : PLANET_PREFIXES;
  const suffixes = style === 'star' ? STAR_SUFFIXES : PLANET_SUFFIXES;
  const names = [];
  const used = new Set();
  for (let i = 0; i < count; i++) {
    let attempts = 0;
    let name;
    do {
      const p = prefixes[(i + attempts) % prefixes.length];
      const s = suffixes[(Math.floor(i / prefixes.length) + attempts) % suffixes.length];
      name = p + s;
      attempts++;
    } while (used.has(name) && attempts < 10);
    used.add(name);
    names.push(name);
  }
  return names;
}

/**
 * Generate a full month configuration by dividing daysPerYear into count months.
 * @param {number} daysPerYear
 * @param {number} count
 * @param {'star'|'planetary'} style
 * @returns {{name: string, days: number}[]}
 */
export function generateMonths(daysPerYear, count, style = 'planetary', seasonNames = null) {
  const names = generateMonthNames(count, style);
  const total = Math.round(daysPerYear || 365);
  const base = Math.floor(total / count);
  const remainder = total - base * count;
  return names.map((name, i) => ({
    name,
    days: base + (i < remainder ? 1 : 0),
    ...(seasonNames && seasonNames.length ? { season: seasonAt(seasonNames, i, count) } : {}),
  }));
}

/**
 * Fit existing months to a new days-per-year total, keeping their names and
 * how long they are beside each other: a month twice as long stays twice as long.
 * @param {{name: string, days: number}[]} months
 * @param {number} daysPerYear
 * @returns {{name: string, days: number}[]}
 */
export function redistributeMonths(months, daysPerYear) {
  if (!months || months.length === 0) return months;
  const total = Math.max(months.length, Math.round(daysPerYear || 365));
  const was = months.map((m) => Math.max(0, Number(m.days) || 0));
  const sum = was.reduce((s, d) => s + d, 0);
  // every month keeps at least a day; the rest is shared out in proportion
  const spare = total - months.length;
  const share = was.map((d) => (sum > 0 ? Math.max(0, (d / sum) * total - 1) : spare / months.length));
  const shares = share.reduce((s, d) => s + d, 0) || 1;
  const exact = share.map((d) => (d / shares) * spare);
  const days = exact.map((d) => Math.floor(d + 1e-9));
  const left = spare - days.reduce((s, d) => s + d, 0);
  exact.map((d, i) => [d - days[i], i]).sort((x, y) => (Math.abs(y[0] - x[0]) > 1e-6 ? y[0] - x[0] : x[1] - y[1])).slice(0, left).forEach(([, i]) => { days[i] += 1; });
  return months.map((m, i) => ({ name: m.name, days: days[i] + 1, ...(m.season ? { season: m.season } : {}) }));
}

// The seasons once round the year, each a run of months side by side.
const seasonAt = (seasonNames, i, count) => seasonNames[Math.min(seasonNames.length - 1, Math.floor((i * seasonNames.length) / count))];

/**
 * Change how many months a year has. The months that stay keep their names and
 * seasons; new ones get a name nobody uses yet. The days are shared out again.
 * `spare`: months taken off earlier, which come back first.
 */
export function resizeMonths(months, count, daysPerYear, style = 'planetary', seasonNames = null, spare = []) {
  const kept = (months || []).slice(0, count);
  const used = new Set(kept.map((m) => m.name));
  const back = spare.slice(kept.length, count).filter((m) => m?.name && !used.has(m.name));
  back.forEach((m) => used.add(m.name));
  const fresh = generateMonthNames(count + 60, style).filter((n) => !used.has(n));
  const out = [...kept, ...back];
  while (out.length < count) {
    const season = seasonNames?.length ? seasonAt(seasonNames, out.length, count) : '';
    out.push({ name: fresh.shift() || `Month ${out.length + 1}`, days: 1, ...(season ? { season } : {}) });
  }
  const total = Math.max(count, Math.round(daysPerYear || 365)), base = Math.floor(total / count), extra = total - base * count;
  return out.map((m, i) => ({ ...m, days: base + (i < extra ? 1 : 0) }));
}

// How far a planet leans, whichever way it is written (170° leans like 10°).
export const leanOf = (tilt) => { const t = Math.abs(Number(tilt) || 0) % 360, u = t > 180 ? 360 - t : t; return u > 90 ? 180 - u : u; };
// With hardly any lean the sun stands the same all year: there are no seasons.
export const hasSeasons = (tilt) => leanOf(tilt) >= 3;
/** What a tilt means for the planet, in words. */
export function describeTilt(tilt) {
  const lean = Math.round(leanOf(tilt) * 10) / 10;
  if (!hasSeasons(tilt)) return 'Hardly any lean: the weather is the same all year, so new months get no season.';
  if (lean > 54) return `Lies almost on its side: extreme seasons, and the midnight sun reaches ${Math.round((90 - lean) * 10) / 10}° from the equator.`;
  return `${lean < 15 ? 'Mild' : lean < 30 ? 'Clear' : 'Strong'} seasons. The sun can stand overhead up to ${lean}° from the equator, and there is midnight sun beyond ${Math.round((90 - lean) * 10) / 10}°.`;
}

// ============================================================================
// Date Conversion
// ============================================================================

/**
 * Parse months config (string or array) into array of {name, days}.
 */
export function parseMonths(monthsConfig) {
  if (!monthsConfig) return [];
  if (Array.isArray(monthsConfig)) return monthsConfig;
  try {
    const parsed = JSON.parse(monthsConfig);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Get total days per year from a months config.
 */
export function getDaysPerYear(monthsConfig) {
  return parseMonths(monthsConfig).reduce((sum, m) => sum + (m.days || 0), 0);
}

/**
 * Convert a calendar date (year, month, day) to an absolute day count.
 * Month and day are 1-indexed.
 *
 * @param {number} year
 * @param {number} month - 1-indexed
 * @param {number} day   - 1-indexed
 * @param {string|Array} monthsConfig
 * @returns {number} Absolute day number from epoch
 */
export function dateToAbsoluteDay(year, month, day, monthsConfig) {
  const months = parseMonths(monthsConfig);
  if (months.length === 0) return year * 365 + (month - 1) * 30 + (day - 1);
  const dpy = getDaysPerYear(monthsConfig);
  let dayOfYear = 0;
  for (let i = 0; i < month - 1 && i < months.length; i++) {
    dayOfYear += months[i].days || 0;
  }
  dayOfYear += (day - 1);
  return year * dpy + dayOfYear;
}

/**
 * Convert an absolute day count to a calendar date (year, month, day).
 *
 * @param {number} absDay
 * @param {string|Array} monthsConfig
 * @param {number} epochYear - offset to add to the computed year
 * @returns {{year: number, month: number, day: number}}
 */
export function absoluteDayToDate(absDay, monthsConfig, epochYear = 0) {
  const months = parseMonths(monthsConfig);
  if (months.length === 0) return { year: absDay + epochYear, month: 1, day: 1 };
  const dpy = getDaysPerYear(monthsConfig);
  // floor() already lands on the year that contains a negative day count, so the
  // day-of-year is measured from that year's first day (a "%" remainder would stay
  // negative and push dates before Year 0 back one year).
  const year = Math.floor(absDay / dpy);
  const dayOfYear = absDay - year * dpy;
  let month = 0;
  let remaining = dayOfYear;
  for (let i = 0; i < months.length; i++) {
    if (remaining < (months[i].days || 0)) {
      month = i;
      break;
    }
    remaining -= months[i].days || 0;
    month = i; // last month if we run out
  }
  return { year: year + (epochYear || 0), month: month + 1, day: remaining + 1 };
}

/**
 * Convert a date from one calendar system to another.
 * Both calendars share the same absolute day 0 reference.
 *
 * @param {number} fromYear
 * @param {number} fromMonth
 * @param {number} fromDay
 * @param {object} fromCalendar - { months, epoch_year }
 * @param {object} toCalendar   - { months, epoch_year }
 * @returns {{year: number, month: number, day: number}}
 */
export function convertDate(fromYear, fromMonth, fromDay, fromCalendar, toCalendar) {
  if (!fromCalendar || !toCalendar) return { year: fromYear, month: fromMonth, day: fromDay };
  const absDay = dateToAbsoluteDay(fromYear, fromMonth, fromDay, fromCalendar.months);
  return absoluteDayToDate(absDay, toCalendar.months, toCalendar.epoch_year || 0);
}

// ============================================================================
// Formatting
// ============================================================================

function getDaySuffix(day) {
  if (day >= 11 && day <= 13) return 'th';
  switch (day % 10) {
    case 1: return 'st';
    case 2: return 'nd';
    case 3: return 'rd';
    default: return 'th';
  }
}

/**
 * Format a date using a calendar configuration.
 * @param {number} year
 * @param {number} month - 1-indexed
 * @param {number} day   - 1-indexed
 * @param {object|null} calendar - { name, months, epoch_name, epoch_year }
 * @returns {string} Formatted date string
 */
export function formatDate(year, month, day, calendar) {
  const yearStr = Number(year).toLocaleString('en-US');
  if (!calendar) return `Year ${yearStr}, M${month}, D${day}`;
  const months = parseMonths(calendar.months);
  const monthName = months[month - 1]?.name || `Month ${month}`;
  const suffix = getDaySuffix(day);
  const epoch = calendar.epoch_name ? ` ${calendar.epoch_name}` : '';
  return `${day}${suffix} of ${monthName}, Year ${yearStr}${epoch}`;
}

/**
 * Format a date with calendar name prefix.
 * @param {number} year
 * @param {number} month
 * @param {number} day
 * @param {object|null} calendar
 * @returns {string} e.g. "★ 15th of Stardrift, Year 247 AE"
 */
export function formatStarDate(year, month, day, calendar) {
  if (!calendar) return `★ Y${year} M${month} D${day}`;
  return `★ ${formatDate(year, month, day, calendar)}`;
}

/**
 * Format a planetary date.
 * @param {number} year
 * @param {number} month
 * @param {number} day
 * @param {object|null} calendar
 * @param {string} worldName
 * @returns {string} e.g. "🌍 3rd of Frostfall, Year 42 (Aetheris)"
 */
export function formatPlanetaryDate(year, month, day, calendar, worldName) {
  if (!calendar) return `Y${year} M${month} D${day}`;
  return `${formatDate(year, month, day, calendar)}${worldName ? ` (${worldName})` : ''}`;
}

/**
 * Compute a simulation timestamp and star-date label from a timeline event's date.
 * The timestamp is derived from the event's star-calendar date (absolute day × solar day seconds),
 * ensuring consistency across all worlds in the same universe.
 *
 * @param {number} year
 * @param {number} month - 1-indexed
 * @param {number} day   - 1-indexed
 * @param {object|null} starCalendar - universe-level calendar { months, solar_day_hours, epoch_name, epoch_year }
 * @returns {{timestamp: number, star_date: string}}
 */
export function computeSnapshotFromEvent(year, month, day, starCalendar) {
  if (!starCalendar) {
    return { timestamp: 0, star_date: `★ Y${year} M${month} D${day}` };
  }
  const absDay = dateToAbsoluteDay(year, month, day, starCalendar.months);
  const solarDayHours = starCalendar.solar_day_hours || 24;
  const timestamp = absDay * solarDayHours * 3600;
  const star_date = formatStarDate(year, month, day, starCalendar);
  return { timestamp, star_date };
}

// ============================================================================
// Stardate ↔ Calendar Date Conversion
// ============================================================================

/**
 * Convert a calendar date (year, month, day) to a universal stardate value.
 * stardate = epoch_stardate + absoluteDay × (solarDayHours × 3600)
 *
 * @param {number} year
 * @param {number} month - 1-indexed
 * @param {number} day   - 1-indexed
 * @param {object} calendar - { months, solar_day_hours, epoch_stardate }
 * @returns {number} universal stardate
 */
export function dateToStardate(year, month, day, calendar) {
  if (!calendar) return 0;
  const absDay = dateToAbsoluteDay(year, month, day, calendar.months);
  const solarDayHours = calendar.solar_day_hours || 24;
  const epochStardate = calendar.epoch_stardate || 0;
  return epochStardate + absDay * solarDayHours * 3600;
}

/**
 * Convert a universal stardate to a calendar date (year, month, day).
 * Reverses dateToStardate: delta = stardate - epoch_stardate, then
 * deltaDays = delta / (solarDayHours × 3600), then absoluteDayToDate.
 *
 * @param {number} stardate - universal stardate
 * @param {object} calendar - { months, solar_day_hours, epoch_stardate }
 * @returns {{year: number, month: number, day: number}}
 */
export function stardateToDate(stardate, calendar) {
  if (!calendar) return { year: 0, month: 1, day: 1 };
  const solarDayHours = calendar.solar_day_hours || 24;
  const epochStardate = calendar.epoch_stardate || 0;
  const delta = Number(stardate) - epochStardate;
  const deltaDays = delta / (solarDayHours * 3600);
  return absoluteDayToDate(Math.round(deltaDays), calendar.months, 0);
}