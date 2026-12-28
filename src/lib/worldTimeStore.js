import { base44 } from '@/api/base44Client';
import { createTimes, parseTie } from '@/lib/worldTime';
import { getCurrentStardate, makeStardateAnchorUpdate } from '@/lib/universalStardate';

const E = base44.entities;
const recordsOf = (place) => (place.kind === 'universe' ? E.Universe : E.World);

/** The time of every planet and universe the writer has. */
export async function loadTimes(got = {}) {
  const [universes, worlds, calendars, eras] = await Promise.all([got.universes || E.Universe.list('-updated_date', 500), got.worlds || E.World.list('-updated_date', 5000), E.Calendar.list('-updated_date', 5000), E.Era.list('-updated_date', 5000)]);
  return createTimes({ universes, worlds, calendars, eras });
}

const nearly = (a, b, slack) => Math.abs(a - b) <= slack;
// Every tied place knows its own pace, so that its pages need not read all the others. It is worked out
// again whenever a tie, a calendar or a universe's star date changes. Only what differs is written.
export async function keepPaces(times) {
  for (const { place, pace } of times.paces()) {
    const u = place.kind === 'universe' ? place.universe : null, had = u ? { value: u.stardate_anchor_value ?? 0, time: u.stardate_anchor_time, speed: u.stardate_speed ?? 1 } : place.tie.pace;
    if (had && had.time != null && nearly(had.speed, pace.speed, Math.abs(pace.speed) * 1e-9) && nearly(had.value + (pace.time - had.time) * had.speed, pace.value, 1 + Math.abs(pace.value) * 1e-12 + Math.abs(pace.speed) * 2)) continue;
    await recordsOf(place).update(place.id, u ? { stardate_anchor_value: pace.value, stardate_anchor_time: pace.time, stardate_speed: pace.speed } : { time_flow: JSON.stringify({ ...place.tie, pace }) });
  }
}
/** After a calendar or a star date was changed: the places tied to it keep in step. Never stands in the way of that change. */
export async function refreshPaces() {
  try { const [universes, worlds] = await Promise.all([E.Universe.list('-updated_date', 500), E.World.list('-updated_date', 5000)]); if (![...universes, ...worlds].some((r) => parseTie(r.time_flow))) return; await keepPaces(await loadTimes({ universes, worlds })); } catch (err) { console.error('The time of tied planets was not brought up to date', err); }
}

const WHY = 'Ties between worlds can’t be kept yet. They need the new version of the app, which is there once it is published in Base44.';
const old = (place) => (place.kind === 'universe' ? { time_flow: place.universe.time_flow || '', stardate_anchor_value: place.universe.stardate_anchor_value ?? 0, stardate_anchor_time: place.universe.stardate_anchor_time ?? null, stardate_speed: place.universe.stardate_speed ?? 1 } : { time_flow: place.world.time_flow || '' });

async function write(place, patch, tie) {
  const was = old(place), back = await recordsOf(place).update(place.id, patch), now = back && 'time_flow' in back ? back : await recordsOf(place).get(place.id);
  if ((now.time_flow || '') !== patch.time_flow) throw new Error(WHY);
  await keepPaces(await loadTimes());
  return {
    // put back only while it still is as it was made here
    undo: async () => {
      const rec = await recordsOf(place).get(place.id), is = parseTie(rec.time_flow);
      if ((is?.set || '') !== (tie?.set || '')) throw new Error('Its time has been changed since, so nothing was undone.');
      await recordsOf(place).update(place.id, was); await keepPaces(await loadTimes());
    },
  };
}
/** Saves what planTie worked out. → { undo } */
export const saveTie = (plan) => write(plan.place, { time_flow: JSON.stringify(plan.tie) }, plan.tie);
/** A place goes back to its own time: a planet to its universe's, a universe to running by itself from today on. → { undo } */
export function dropTie(times, id) {
  const p = times.get(id); if (!p?.tie) throw new Error('It isn’t tied to another place.');
  return write(p, { time_flow: '', ...(p.kind === 'universe' ? { stardate_anchor_value: getCurrentStardate(p.universe), stardate_anchor_time: Date.now() / 1000, stardate_speed: p.tie.was ?? 1 } : {}) }, null);
}

/** Moves a universe's star date by hand. One that is tied keeps its pace: it is only lined up anew. → what changed on it */
export async function moveUniverse(universe, stardate, more = {}) {
  const tie = parseTie(universe.time_flow), patch = { ...makeStardateAnchorUpdate(stardate), ...more };
  if (tie) {
    const times = await loadTimes();
    if (times.get(tie.to)) patch.time_flow = JSON.stringify({ ...tie, here: times.fromStardate(universe.id, stardate), there: times.now(tie.to), set: new Date().toISOString() });
  }
  await E.Universe.update(universe.id, patch); await refreshPaces();
  return patch;
}
