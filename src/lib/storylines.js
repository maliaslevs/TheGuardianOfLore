import { base44 } from '@/api/base44Client';
import { parseLoreDate, makeLoreDate } from '@/lib/loreDates';
import { dateToEraStardate, eraStardateToDate, eraStartStardate, yearLengthStardate } from '@/lib/eraStardate';
import { formatDate } from '@/lib/planetaryCalendar';
import { stretchErasForEvent } from '@/lib/eraStretch';

// ── Storylines ──
// A storyline is anything that naturally belongs together on the timeline:
// every event linked to one character, kingdom, place, faction or other lore
// card (found automatically), or a storyline the writer names and fills.

const parseIds = (raw) => { try { const v = JSON.parse(raw || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const fieldsOf = (e) => { try { return JSON.parse(e?.structured_fields || '{}') || {}; } catch { return {}; } };

export const GROUPS = [
  ['character', 'Characters'],
  ['location', 'Kingdoms & places'],
  ['faction', 'Factions'],
  ['other', 'Other'],
];
const groupOf = (category) => (['character', 'location', 'faction'].includes(category) ? category : 'other');

// The events a lore card appears in: linked to it, or made from it (a birth).
const eventsOfCard = (cardId, events) => events.filter((ev) => ev.source_lore_entry_id === cardId || parseIds(ev.linked_entry_ids).includes(cardId));

/** Automatic storylines from lore cards with two or more events, plus the writer's own. */
export function deriveStorylines({ events, entries, custom = [] }) {
  const out = custom.map((s) => ({
    key: `custom:${s.id}`, id: s.id, custom: true, name: s.name, color: s.color || '',
    eventIds: parseIds(s.event_ids).filter((id) => events.some((ev) => ev.id === id)),
  }));
  const counted = new Map();
  for (const ev of events) {
    for (const id of new Set([ev.source_lore_entry_id, ...parseIds(ev.linked_entry_ids)].filter(Boolean))) counted.set(id, (counted.get(id) || 0) + 1);
  }
  for (const [cardId, n] of counted) {
    if (n < 2) continue;
    const card = entries.find((e) => e.id === cardId);
    if (!card || card.category === 'event' || card.category === 'history') continue; // an event card is one event, not a story
    out.push({
      key: `card:${cardId}`, cardId, custom: false, name: card.title, category: card.category, group: groupOf(card.category),
      eventIds: eventsOfCard(cardId, events).map((ev) => ev.id),
    });
  }
  return out;
}

// ── Dates ──

const sorted = (eras) => [...eras].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));

/** The era a stardate falls in: the latest era that has started by then. */
export function eraForStardate(sd, eras, calendar) {
  let found = null;
  for (const era of sorted(eras)) if (eraStartStardate(era, calendar) <= sd) found = era;
  return found || sorted(eras)[0] || null;
}

export const eventStardate = (ev, eras, calendar) => {
  if (ev.universal_stardate != null && ev.universal_stardate !== '') return Number(ev.universal_stardate);
  return dateToEraStardate(ev.year ?? 0, ev.month ?? 1, ev.day ?? 1, eras.find((e) => e.id === ev.era_id), calendar);
};

/** A lore card date ("12-2-4@First Age") as a stardate, or null. */
export function loreDateStardate(value, eras, calendar) {
  const d = parseLoreDate(value);
  if (!d || !calendar) return null;
  const era = eras.find((e) => e.name === d.era || e.abbreviation === d.era) || null;
  return dateToEraStardate(d.year, d.month, d.day, era, calendar);
}

/** An event's own date as shown on the timeline (its stored era and date). */
export function eventLabel(ev, eras, calendar) {
  const era = eras.find((e) => e.id === ev.era_id);
  return `${formatDate(ev.year ?? 0, ev.month ?? 1, ev.day ?? 1, calendar)}${era ? `, ${era.name}` : ''}`;
}

/**
 * What an event would become at a new stardate (its era, era date and label).
 * It stays in `keepEra` (its current era) unless it moves before that era
 * starts; eras stretch to take in later events, as they do elsewhere.
 */
export function placeAt(sd, eras, calendar, keepEra = null) {
  const own = keepEra && eras.find((e) => e.id === keepEra);
  const era = own && eraStartStardate(own, calendar) <= sd ? own : eraForStardate(sd, eras, calendar);
  const date = eraStardateToDate(sd, era, calendar);
  return { universal_stardate: Number(sd.toFixed(2)), era_id: era?.id || '', ...date, label: `${formatDate(date.year, date.month, date.day, calendar)}${era ? `, ${era.name}` : ''}` };
}

export const unitLength = (unit, calendar) => {
  const year = yearLengthStardate(calendar);
  if (unit === 'years') return year;
  const daySecs = (Number(calendar?.solar_day_hours) || 24) * 3600;
  if (unit === 'days') return daySecs;
  let months = []; try { months = JSON.parse(calendar?.months || '[]'); } catch { months = []; }
  return months.length ? year / months.length : daySecs * 30; // months: an average month
};

/** Moving a whole storyline: every event shifts by the same amount, so the gaps stay. */
export function proposeShift(storyEvents, delta, eras, calendar) {
  return storyEvents.map((ev) => ({ ev, ...placeAt(eventStardate(ev, eras, calendar) + delta, eras, calendar, ev.era_id) }));
}

/**
 * Reordering a storyline: `order` is the events in their new order and `moved`
 * the ids the writer dragged. Events that weren't dragged keep their dates; the
 * dragged ones get dates spaced evenly between their new neighbours.
 */
export function proposeReorder(order, moved, eras, calendar) {
  const sd = order.map((ev) => eventStardate(ev, eras, calendar));
  const step = yearLengthStardate(calendar) || 1;
  const out = [];
  let i = 0;
  while (i < order.length) {
    if (!moved.has(order[i].id)) { i++; continue; }
    let j = i;
    while (j < order.length && moved.has(order[j].id)) j++;
    const a = i > 0 ? sd[i - 1] : null;
    const b = j < order.length ? sd[j] : null;
    const n = j - i;
    for (let k = 0; k < n; k++) {
      let next;
      if (a != null && b != null && b > a) next = a + ((b - a) * (k + 1)) / (n + 1);
      else if (a != null) next = a + step * (k + 1);
      else if (b != null) next = b - step * (n - k);
      else next = sd[i + k]; // everything moved: nothing to fit between
      sd[i + k] = next;
      if (Math.abs(next - eventStardate(order[i + k], eras, calendar)) > 0.01) out.push({ ev: order[i + k], ...placeAt(next, eras, calendar, order[i + k].era_id) });
    }
    i = j;
  }
  return out;
}

/** Saves new dates for events, and keeps their lore cards' dates in step. */
export async function applyMoves(changes, { eras, calendar, universeId }) {
  for (const c of changes) {
    const { ev } = c;
    await base44.entities.TimelineEvent.update(ev.id, { universal_stardate: c.universal_stardate, era_id: c.era_id, year: c.year, month: c.month, day: c.day });
    const snap = await base44.entities.CelestialSnapshot.filter({ event_id: ev.id }).catch(() => []);
    if (snap[0]) await base44.entities.CelestialSnapshot.update(snap[0].id, { timestamp: c.universal_stardate, universal_stardate: c.universal_stardate }).catch(() => {});
    await stretchErasForEvent({ universeId, eraId: c.era_id, stardate: c.universal_stardate }).catch(() => {});
    if (!ev.source_lore_entry_id) continue;
    const card = await base44.entities.LoreEntry.get(ev.source_lore_entry_id).catch(() => null);
    if (!card) continue;
    const key = card.category === 'character' ? 'Birth Date' : (card.category === 'event' || card.category === 'history') ? 'Date' : null;
    if (!key) continue;
    const f = fieldsOf(card);
    const planetId = parseLoreDate(f[key])?.planetId || '';
    const eraName = eras.find((e) => e.id === c.era_id)?.name || '';
    await base44.entities.LoreEntry.update(card.id, {
      structured_fields: JSON.stringify({ ...f, [key]: makeLoreDate(c.year, c.month, c.day, eraName, planetId), ...(key === 'Date' ? { Era: eraName } : {}) }),
    });
  }
}

// ── Plot holes the app can see for itself ──

const START = /^(birth|founding|founded|established|built|formed|start)/i;
const END = /(death|died|fall|fell|destr|abandon|end)/i;

/**
 * Timeline problems found from the cards' own dates: people in events before
 * they're born or after they die, places used before they're founded or after
 * they fall. `stardateOf(ev)` can give proposed dates (for a reorder preview).
 */
export function findDateConflicts({ events, entries, eras, calendar, stardateOf, chrono = null }) {
  // With the universe chronology, every event and card date is read on its own
  // planet's calendar and eras, so people and places can be checked across planets.
  const calFor = (wid) => (chrono ? chrono.calendarFor(wid) : calendar);
  const erasFor = (wid) => (chrono ? chrono.erasFor(wid) : eras);
  const sdOf = stardateOf || ((ev) => eventStardate(ev, erasFor(ev.world_id), calFor(ev.world_id)));
  const holes = [];
  for (const ev of events) {
    const sd = sdOf(ev);
    for (const id of parseIds(ev.linked_entry_ids)) {
      if (id === ev.source_lore_entry_id) continue; // a birth event is the start itself
      const card = entries.find((e) => e.id === id);
      if (!card) continue;
      for (const [k, v] of Object.entries(fieldsOf(card))) {
        if (!/date/i.test(k) || !v) continue;
        const home = parseLoreDate(v)?.planetId || card.world_id;
        const at = loreDateStardate(v, erasFor(home), calFor(home));
        if (at == null) continue;
        const what = card.category === 'character' ? (START.test(k) ? 'born' : 'dead') : (START.test(k) ? 'founded' : 'fallen');
        if (START.test(k) && sd < at) {
          holes.push({ key: `date:${ev.id}:${id}:${k}`, kind: 'Out of order', eventIds: [ev.id], cardId: id,
            title: `${card.title} appears before being ${what}`,
            explanation: `“${ev.title}”${chrono && ev.world_id ? ` (${chrono.planetName(ev.world_id)})` : ''} involves ${card.title}, but its ${k} comes after this event.`,
            questions: [`Should “${ev.title}” happen later, or is ${card.title}’s ${k} wrong?`, `If it stays here, how is ${card.title} part of it before being ${what}?`] });
        } else if (END.test(k) && sd > at) {
          holes.push({ key: `date:${ev.id}:${id}:${k}`, kind: 'Out of order', eventIds: [ev.id], cardId: id,
            title: `${card.title} appears after ${card.category === 'character' ? 'their death' : 'its fall'}`,
            explanation: `“${ev.title}”${chrono && ev.world_id ? ` (${chrono.planetName(ev.world_id)})` : ''} involves ${card.title}, but its ${k} comes before this event.`,
            questions: [`Should “${ev.title}” happen earlier, or is ${card.title}’s ${k} wrong?`, `If it stays here, how is ${card.title} still part of it?`] });
        }
      }
    }
  }
  return holes;
}

// ── The whole universe's timeline ──

/**
 * Every event in the universe (all planets and universe-wide events) in true
 * time order, each dated on its own planet's calendar, as text for the Oracle.
 * Also returns the events and helpers for reading dates planet by planet.
 */
// The server returns at most 5,000 records a request, so read in pages.
async function allPages(fetchPage) {
  const out = [];
  for (let skip = 0; skip < 100000; skip += 5000) {
    const page = await fetchPage(skip).catch(() => []);
    out.push(...page);
    if (page.length < 5000) break;
  }
  return out;
}

export async function loadUniverseChronology(universeId, homeWorldId) {
  const E = base44.entities;
  const [events, worlds, eras, calendars] = await Promise.all([
    allPages((skip) => E.TimelineEvent.filter({ universe_id: universeId }, 'universal_stardate', 5000, skip)),
    E.World.filter({ universe_id: universeId }).catch(() => []),
    E.Era.filter({ universe_id: universeId }).catch(() => []),
    E.Calendar.filter({ universe_id: universeId }, '-updated_date').catch(() => []),
  ]);
  const star = calendars.find((c) => !c.world_id) || null;
  const byWorld = {};
  for (const c of calendars) if (c.world_id && !byWorld[c.world_id]) byWorld[c.world_id] = c;
  const worldOf = (id) => worlds.find((w) => w.id === id);
  // A pocket universe that follows a planet's timeline uses that planet's calendar.
  const calendarFor = (wid) => byWorld[wid] || byWorld[worldOf(wid)?.pocket_timeline_world_id] || byWorld[homeWorldId] || star;
  const erasFor = (wid) => eras.filter((e) => !e.world_id || e.world_id === wid);
  const planetName = (wid) => (wid ? worldOf(wid)?.name || 'another planet' : 'universe-wide');
  const sdOf = (ev) => eventStardate(ev, erasFor(ev.world_id), calendarFor(ev.world_id));
  const ordered = [...events].sort((a, b) => sdOf(a) - sdOf(b));
  const lines = ordered.map((ev) => {
    const cal = calendarFor(ev.world_id);
    const era = eras.find((e) => e.id === ev.era_id);
    const when = `${formatDate(ev.year ?? 0, ev.month ?? 1, ev.day ?? 1, cal)}${era ? `, ${era.name}` : ''}`;
    const here = ev.world_id === homeWorldId ? '★ ' : '';
    const desc = ev.description ? `: ${String(ev.description).replace(/\s+/g, ' ').slice(0, 220)}` : '';
    return `- ${here}[${planetName(ev.world_id)}] ${ev.title} (${when}; stardate ${Math.round(sdOf(ev))})${desc}`;
  });
  const text = `The whole universe's timeline, in true time order (stardates are universal; each date is on its own planet's calendar; ★ = on ${worldOf(homeWorldId)?.name || 'this planet'}):\n${lines.join('\n') || '(no events)'}`;
  return { events: ordered, text, calendarFor, erasFor, planetName, stardateOf: sdOf };
}
