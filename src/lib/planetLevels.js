import { base44 } from '@/api/base44Client';

// Events that mark a planetary level change, oldest first
export const markedEvents = (events) =>
  (events || [])
    .filter((e) => e.level_id && e.universal_stardate != null)
    .sort((a, b) => a.universal_stardate - b.universal_stardate);

// The event that put the planet at its level for a given stardate.
// Events between two marked events inherit the earlier mark.
export const levelEventAt = (events, stardate) => {
  let current = null;
  markedEvents(events).forEach((e) => {
    if (e.universal_stardate <= (stardate ?? 0)) current = e;
  });
  return current;
};

export const latestLevelEvent = (events) => {
  const marked = markedEvents(events);
  return marked.length ? marked[marked.length - 1] : null;
};

// Keep the world's stored level in step with the marks on its events
export const syncWorldLevel = async (worldId, events) => {
  const latest = latestLevelEvent((events || []).filter((e) => e.world_id === worldId));
  await base44.entities.World.update(worldId, { evolution_level_id: latest?.level_id || '' });
};