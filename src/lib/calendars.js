import { base44 } from '@/api/base44Client';

// A universe can hold more than one calendar record of a scope (older saves
// created duplicates). Always use the most recently edited one, so the
// calendar you last configured is the one every page shows.
export async function getStarCalendar(universeId) {
  const cals = await base44.entities.Calendar.filter({ universe_id: universeId, scope: 'universe' }, '-updated_date');
  return cals[0] || null;
}

export async function getWorldCalendar(worldId) {
  // A record with a world_id is that planet's calendar, whatever its scope says
  const cals = await base44.entities.Calendar.filter({ world_id: worldId }, '-updated_date');
  return cals[0] || null;
}

// world_id -> its most recently edited planetary calendar
export async function getWorldCalendarMap(universeId) {
  const cals = await base44.entities.Calendar.filter({ universe_id: universeId, scope: 'world' }, '-updated_date');
  const map = {};
  cals.forEach((c) => { if (c.world_id && !map[c.world_id]) map[c.world_id] = c; });
  return map;
}