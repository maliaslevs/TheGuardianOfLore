import { base44 } from '@/api/base44Client';
import { getWorldCalendar } from '@/lib/calendars';
import { refreshPaces } from '@/lib/worldTimeStore';
import {
  calculateSolarDay,
  calculateDaysPerYear,
  parseMonths,
  redistributeMonths,
  generateMonths,
} from '@/lib/planetaryCalendar';

/**
 * Sync a world's planetary calendar to match its current orbital physics.
 * Recalculates solar day, days per year, and fits the months to a new
 * year length, only when the year length changed (names and month lengths the
 * user set are kept).
 *
 * Does nothing if the world has no orbital data or no existing calendar.
 *
 * @param {string} worldId
 * @returns {Promise<object|null>} The updated calendar, or null if nothing synced.
 */
export async function syncPlanetaryCalendarFromWorld(worldId) {
  if (!worldId) return null;

  const world = await base44.entities.World.get(worldId);
  const siderealDay = world.sidereal_day_hours;
  const orbitalPeriod = world.orbital_period_days;
  if (!siderealDay || !orbitalPeriod) return null;

  const retrograde = world.retrograde_rotation || false;
  const solarDay = calculateSolarDay(siderealDay, orbitalPeriod, retrograde);
  const daysPerYear = calculateDaysPerYear(orbitalPeriod, retrograde);

  const cal = await getWorldCalendar(worldId);
  if (!cal) return null;
  const existingMonths = parseMonths(cal.months);
  // The year is as long as before (or the calendar never followed the orbit): its months are the user's own
  const sameYear = cal.orbital_period_days == null || (Number(cal.orbital_period_days) === Number(orbitalPeriod) && !!cal.retrograde === retrograde);
  const months = existingMonths.length === 0
    ? generateMonths(daysPerYear, 8, 'planetary')
    : sameYear ? existingMonths : redistributeMonths(existingMonths, daysPerYear);

  const totalDays = months.reduce((s, m) => s + m.days, 0);

  const saved = await base44.entities.Calendar.update(cal.id, {
    sidereal_day_hours: siderealDay,
    orbital_period_days: orbitalPeriod,
    axial_tilt_degrees: world.axial_tilt_degrees || 0,
    planet_radius_km: world.planet_radius_km,
    retrograde,
    solar_day_hours: solarDay,
    days_per_year: totalDays,
    months: JSON.stringify(months),
  });
  await refreshPaces();
  return saved;
}