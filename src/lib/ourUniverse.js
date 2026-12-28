import { base44 } from '@/api/base44Client';
import { AGES, EVENTS, MONTHS, SEASONS } from '@/lib/earthHistory';
import { builtinTemplates } from '@/lib/builtinSpaceTemplates';
import { DEFAULT_EVOLUTION_LEVELS } from '@/lib/evolutionDefaults';
import { instantiateGalaxyTemplate } from '@/lib/galaxyTemplate';
import { dateToStardate } from '@/lib/planetaryCalendar';

// A universe to start from that everybody knows: ours. The known universe with the Milky Way and
// the Solar System, Earth with its own calendar, ages and history, and a star date that says what day it is today.

const DAYS = MONTHS.reduce((n, m) => n + m.days, 0);
// Earth turns once more in a year than it has days. With these two, its calendar comes to exactly
// 365 days of 24 hours, also when it is worked out again from the planet's settings (calendarSync.js).
export const EARTH_SPIN = { orbital_period_days: DAYS + 1, sidereal_day_hours: (24 * DAYS) / (DAYS + 1) };

export const calendarFields = () => ({
  name: 'Common Era Calendar', epoch_name: 'CE', epoch_year: 0, epoch_stardate: 0, months: JSON.stringify(MONTHS), seasons: JSON.stringify(SEASONS), days_per_year: DAYS, solar_day_hours: 24,
});
const at = (year, month, day) => dateToStardate(year, month, day, { months: MONTHS, solar_day_hours: 24, epoch_stardate: 0 });

/** The star date of a day and time in our own calendar (local time; 29 February counts as the 28th). */
export function stardateOfDay(d = new Date()) {
  const month = d.getMonth() + 1, day = Math.min(d.getDate(), MONTHS[month - 1].days);
  return at(d.getFullYear(), month, day) + d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
}

// The ages hold for the whole universe, so that the first visits to other planets have theirs too
export const eraFields = () => AGES.map((a, i) => ({ name: a.name, abbreviation: a.abbreviation, start_stardate: at(a.start, 1, 1), order_index: i, color: a.color }));

// bodies: name → id of the planets and moons · eras: age → id · levels: civilization level → id
export function eventFields({ bodies = {}, eras = {}, levels = {} } = {}) {
  return EVENTS.map(([age, year, month, day, title, description, { level, on = 'Earth' } = {}]) => ({
    title, description, world_id: on ? bodies[on] || '' : '', era_id: eras[age] || '', year: year - AGES.find((a) => a.key === age).start, month, day,
    universal_stardate: at(year, month, day), ...(level && levels[level] ? { level_id: levels[level] } : {}),
  }));
}

/** Fills a universe that was just made (and is still empty). onProgress(words) */
export async function fillOurUniverse(universeId, onProgress = () => {}) {
  const E = base44.entities, all = { universe_id: universeId };
  onProgress('Placing the galaxies…');
  const { data } = builtinTemplates().find((t) => t.id === 'builtin-galaxy-known-universe');
  await instantiateGalaxyTemplate({ template_data: { ...data, worlds: data.worlds.map((w) => (w._orig_id === 'earth' ? { ...w, ...EARTH_SPIN } : w)) } }, universeId);
  const worlds = await E.World.filter(all), bodies = Object.fromEntries(worlds.map((w) => [w.name, w.id])), earth = worlds.find((w) => w.name === 'Earth');

  onProgress('Setting the calendar…');
  const [, , madeEras, madeLevels] = await Promise.all([
    E.Calendar.create({ ...all, scope: 'universe', ...calendarFields() }),
    E.Calendar.create({ ...all, scope: 'world', world_id: earth.id, ...calendarFields(), ...EARTH_SPIN, axial_tilt_degrees: earth.axial_tilt_degrees, planet_radius_km: earth.planet_radius_km }),
    E.Era.bulkCreate(eraFields().map((e) => ({ ...all, ...e }))),
    E.EvolutionLevel.bulkCreate(DEFAULT_EVOLUTION_LEVELS.map((l) => ({ ...all, ...l }))),
  ]);
  const eras = Object.fromEntries(AGES.map((a) => [a.key, madeEras.find((e) => e.name === a.name)?.id])), levels = Object.fromEntries(madeLevels.map((l) => [l.level, l.id]));

  onProgress('Writing down history…');
  await E.TimelineEvent.bulkCreate(eventFields({ bodies, eras, levels }).map((e) => ({ ...all, ...e })));
  await E.World.update(earth.id, { evolution_level_id: levels['5'] });
  return { earthId: earth.id };
}

export const OUR_UNIVERSE = {
  name: 'Our Universe',
  description: 'The real one: the Milky Way and its neighbours, the Solar System, and Earth with its history. Change anything you like, or tie the time of your own worlds to Earth’s.',
  cover_image: 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=1200&q=80',
};
/** The star date of a universe that begins as ours: today. */
export const startToday = () => ({ stardate_anchor_value: stardateOfDay(), stardate_anchor_time: Date.now() / 1000, stardate_speed: 1, stardate_epoch_name: 'SD' });
