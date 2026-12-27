import { base44 } from '@/api/base44Client';
import { confirmDelete } from '@/lib/dialogs';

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

// A saved event changes the planet's level only when it changes which mark is the
// latest: a new mark, one moved past another, changed or taken off. Any other save
// leaves the level alone, so a level chosen by hand stays. others: the planet's
// other events; was / now: this event before (null for a new one) and after.
export const syncLevelToMark = async (worldId, others, was, now) => {
  const latest = (event) => latestLevelEvent([...(others || []), ...(event ? [event] : [])].filter((e) => e.world_id === worldId));
  const before = latest(was), after = latest(now);
  if (!was?.level_id && !now?.level_id) return;
  const level = (await base44.entities.World.get(worldId))?.evolution_level_id || '';
  if (level && before?.id === after?.id && before?.level_id === after?.level_id) return;
  // no marks left: only a level that came from this event goes with it
  const next = after ? after.level_id : level === before?.level_id ? '' : level;
  if (next !== level) await base44.entities.World.update(worldId, { evolution_level_id: next });
};

// Asks, then deletes a civilization level and takes it off every planet and
// event that uses it. Resolves true when it was deleted.
export const askDeleteLevel = async (level) => {
  const [worlds, events] = await Promise.all([
    base44.entities.World.filter({ universe_id: level.universe_id, evolution_level_id: level.id }),
    base44.entities.TimelineEvent.filter({ universe_id: level.universe_id, level_id: level.id }),
  ]);
  const names = worlds.map((w) => w.name).filter(Boolean);
  const on = names.length ? `${names.slice(0, 5).join(', ')}${names.length > 5 ? ` and ${names.length - 5} more` : ''} will have no level until you choose one.` : 'No planet uses it.';
  const marks = events.length ? ` ${events.length === 1 ? 'One timeline event marks' : `${events.length} timeline events mark`} it; ${events.length === 1 ? 'it stays' : 'they stay'}, without the mark.` : '';
  if (!(await confirmDelete(`Level ${level.level}: ${level.name}`, `This level is shared by the whole universe. ${on}${marks} This cannot be undone.`))) return false;
  if (worlds.length) await base44.entities.World.bulkUpdate(worlds.map((w) => ({ id: w.id, evolution_level_id: '' })));
  if (events.length) await base44.entities.TimelineEvent.bulkUpdate(events.map((e) => ({ id: e.id, level_id: '' })));
  await base44.entities.EvolutionLevel.delete(level.id);
  return true;
};
