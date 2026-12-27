import { base44 } from '@/api/base44Client';
import { getWorldCalendar } from '@/lib/calendars';
import {
  calculateSolarDay,
  calculateDaysPerYear,
  parseMonths,
  redistributeMonths,
  generateMonths,
} from '@/lib/planetaryCalendar';

/**
 * Sync a world's planetary calendar to match its current orbital physics.
 * Recalculates solar day, days per year, and redistributes month days
 * (preserving any custom month names the user set).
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
  const months = existingMonths.length > 0
    ? redistributeMonths(existingMonths, daysPerYear)
    : generateMonths(daysPerYear, 8, 'planetary');

  const totalDays = months.reduce((s, m) => s + m.days, 0);

  return base44.entities.Calendar.update(cal.id, {
    sidereal_day_hours: siderealDay,
    orbital_period_days: orbitalPeriod,
    axial_tilt_degrees: world.axial_tilt_degrees || 0,
    planet_radius_km: world.planet_radius_km,
    retrograde,
    solar_day_hours: solarDay,
    days_per_year: totalDays,
    months: JSON.stringify(months),
  });
}