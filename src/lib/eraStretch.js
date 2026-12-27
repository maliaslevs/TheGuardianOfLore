import { base44 } from '@/api/base44Client';
import { getWorldCalendar, getStarCalendar } from '@/lib/calendars';
import { eraStartStardate, yearLengthStardate } from '@/lib/eraStardate';
import { sortEras } from '@/lib/eraOrder';

// Keeping eras in step with their events.
//
// The rule: each era starts one year after the end of the era before it,
// where an era ends at its last event (or at its own start when it has none).
// Eras are taken in their order (order_index) within one scope: a planet's
// own eras, or the universe-wide eras. An era that starts too early slides
// later, and every era after it slides by the same amount, so the gaps
// between them are kept. Their events keep their era dates (Year 3 of an era
// stays Year 3), so their universal stardates slide with them. Eras are only
// ever pushed later, never pulled earlier.

const round = (n) => Number(Number(n).toFixed(2));
const sameScope = (a, b) => (a.world_id || '') === (b.world_id || '');

async function scopeCalendar(universeId, worldId) {
  try { return worldId ? await getWorldCalendar(worldId) : await getStarCalendar(universeId); } catch { return null; }
}
const yearOf = (cal) => yearLengthStardate(cal) || 365.25 * 86400;

// The latest event stardate in each era.
function lastEvents(events) {
  const last = new Map();
  for (const ev of events) {
    const sd = Number(ev.universal_stardate);
    if (!ev.era_id || ev.universal_stardate == null || ev.universal_stardate === '' || !Number.isFinite(sd)) continue;
    if (!last.has(ev.era_id) || sd > last.get(ev.era_id)) last.set(ev.era_id, sd);
  }
  return last;
}

// Pure planning step: for one scope's eras (any order), the new start of each
// era that must move, and how far each era's events slide.
export function planReflow(eras, events, calendar) {
  const year = yearOf(calendar);
  const last = lastEvents(events);
  const sorted = sortEras(eras);
  const starts = [], shifts = new Map(), moves = [];
  let carry = 0;
  sorted.forEach((era, i) => {
    const own = eraStartStardate(era, calendar);
    if (i > 0) {
      const prev = sorted[i - 1];
      const prevLast = last.has(prev.id) ? last.get(prev.id) + (shifts.get(prev.id) || 0) : -Infinity;
      const prevEnd = Math.max(starts[i - 1], prevLast);
      const min = prevEnd + year;
      if (own + carry < min - 0.005) carry += min - (own + carry);
    }
    starts.push(own + carry);
    if (carry > 0.005) { shifts.set(era.id, carry); moves.push({ id: era.id, start_stardate: round(own + carry) }); }
  });
  return { moves, shifts };
}

// Apply a plan: move the eras, then slide their events (and the copies of
// those events on other planets).
async function applyPlan(universeId, { moves, shifts }, events) {
  if (!moves.length) return 0;
  await base44.entities.Era.bulkUpdate(moves);
  const moved = events.filter((ev) => shifts.has(ev.era_id) && ev.universal_stardate != null && ev.universal_stardate !== '');
  const by = new Map(moved.map((ev) => [ev.id, shifts.get(ev.era_id)]));
  const copies = events.filter((ev) => ev.cross_link_id && by.has(ev.cross_link_id) && !by.has(ev.id) && ev.universal_stardate != null);
  const updates = [
    ...moved.map((ev) => ({ id: ev.id, universal_stardate: round(Number(ev.universal_stardate) + by.get(ev.id)) })),
    ...copies.map((ev) => ({ id: ev.id, universal_stardate: round(Number(ev.universal_stardate) + by.get(ev.cross_link_id)) })),
  ];
  for (let i = 0; i < updates.length; i += 500) await base44.entities.TimelineEvent.bulkUpdate(updates.slice(i, i + 500));
  return moves.length;
}

// Re-check one scope (a planet's eras, or with worldId empty the universe's).
// Returns how many eras moved.
export async function reflowEras({ universeId, worldId = null }) {
  if (!universeId) return 0;
  const [all, events, cal] = await Promise.all([
    base44.entities.Era.filter({ universe_id: universeId }),
    base44.entities.TimelineEvent.filter({ universe_id: universeId }),
    scopeCalendar(universeId, worldId),
  ]);
  const scope = all.filter((e) => sameScope(e, { world_id: worldId }));
  return applyPlan(universeId, planReflow(scope, events, cal), events);
}

// After an event is added or moved: re-check the eras of the event's era's scope.
// (Kept under its old name; it now also covers events added to any era, not
// just ones that run past the next era's start.)
export async function stretchErasForEvent({ universeId, eraId }) {
  if (!universeId || !eraId) return 0;
  const era = await base44.entities.Era.get(eraId).catch(() => null);
  if (!era) return 0;
  return reflowEras({ universeId, worldId: era.world_id || null });
}

// Where a new era would go in a scope's eras, and the stardate it would start
// at: a year after the end of the era before it (its last event, or its start).
export function newEraSlot(scopeEras, events, calendar, position = 'end', worldId = null) {
  const scope = sortEras(scopeEras);
  const after = scope.findIndex((e) => e.id === position);
  const at = position === 'start' ? 0 : after >= 0 ? after + 1 : scope.length;
  const year = yearOf(calendar);
  const last = lastEvents(events);
  let start;
  if (at > 0) {
    const prev = scope[at - 1];
    start = Math.max(eraStartStardate(prev, calendar), last.get(prev.id) ?? -Infinity) + year;
  } else if (scope.length) {
    start = eraStartStardate(scope[0], calendar) - year;
  } else {
    // the first era: a year after the latest event the scope already has
    const latest = events.filter((ev) => !worldId || ev.world_id === worldId).reduce((m, ev) => Math.max(m, Number(ev.universal_stardate) || 0), 0);
    start = latest ? latest + year : 0;
  }
  return { at, start: round(start), after: at > 0 ? scope[at - 1] : null };
}

// Where a new era goes: 'end' (the default), 'start', or after an era's id.
// It starts one year after the end of the era before it (the last event in
// that era), and the eras after it slide later as needed to make room.
export async function insertEra({ universeId, worldId = null, position = 'end', data }) {
  const [all, events, cal] = await Promise.all([
    base44.entities.Era.filter({ universe_id: universeId }),
    base44.entities.TimelineEvent.filter({ universe_id: universeId }),
    scopeCalendar(universeId, worldId),
  ]);
  const scope = sortEras(all.filter((e) => sameScope(e, { world_id: worldId })));
  const { at, start } = newEraSlot(scope, events, cal, position, worldId);
  const era = await base44.entities.Era.create({ ...data, universe_id: universeId, world_id: worldId || undefined, order_index: at, start_stardate: round(start) });
  // renumber the order so the new era sits where it was put
  const ordered = [...scope.slice(0, at), era, ...scope.slice(at)];
  const renumber = ordered.map((e, i) => ({ id: e.id, order_index: i })).filter((u, i) => ordered[i].order_index !== i);
  if (renumber.length) await base44.entities.Era.bulkUpdate(renumber);
  await reflowEras({ universeId, worldId });
  return { ...era, order_index: at };
}
