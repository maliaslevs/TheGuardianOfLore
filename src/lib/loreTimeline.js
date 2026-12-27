import { base44 } from '@/api/base44Client';
import { parseLoreDate } from '@/lib/loreDates';
import { formatDate, parseMonths } from '@/lib/planetaryCalendar';
import { dateToEraStardate } from '@/lib/eraStardate';
import { getWorldCalendar } from '@/lib/calendars';
import { fillLocationContinent } from '@/lib/locationContinent';
import { stretchErasForEvent } from '@/lib/eraStretch';
import { deleteEventSnapshots } from '@/lib/cosmicDates';

const linksTo = (ev, id) => { try { return JSON.parse(ev.linked_entry_ids || '[]').includes(id); } catch { return false; } };

// A date stored before a month's length changed can point past the end of its month,
// which would silently roll it into the next year. Keep it inside the calendar.
const fitToCalendar = (d, calendar) => {
  const months = parseMonths(calendar?.months);
  if (months.length === 0) return d;
  const month = Math.min(Math.max(1, d.month), months.length);
  const day = Math.min(Math.max(1, d.day), months[month - 1]?.days || 30);
  return { ...d, month, day };
};

// Keeps one timeline event in step with a lore entry's date: a character's birth or a history/event entry's date.
export async function syncLoreTimelineEvent({ entryId, title, dateStr, kind, calendar, universeId, worldId }) {
  if (!universeId) return;
  const events = await base44.entities.TimelineEvent.filter({ universe_id: universeId });
  // A card linked across planets shares one event, so match every copy in its family.
  const entry = await base44.entities.LoreEntry.get(entryId).catch(() => null);
  const family = new Set([entryId, entry?.source_record_id].filter(Boolean));
  const matches = events.filter(ev => family.has(ev.source_lore_entry_id)
    || (kind === 'birth' && !ev.cross_link_id && linksTo(ev, entryId) && ev.title?.startsWith('Birth of ')));
  const d = parseLoreDate(dateStr);
  if (!d) {
    for (const ev of matches) { await base44.entities.TimelineEvent.delete(ev.id); await deleteEventSnapshots(ev.id); }
    return;
  }
  // The event belongs to the planet the date was recorded on (or whose era it names),
  // never to whichever planet happens to be open.
  const eraList = d.era ? await base44.entities.Era.filter({ universe_id: universeId, name: d.era }) : [];
  const planetId = d.planetId || eraList.find(e => e.world_id)?.world_id || worldId || '';
  const era = eraList.find(e => e.world_id === planetId) || eraList[0] || null;
  const cal = (planetId && planetId !== worldId ? await getWorldCalendar(planetId) : null) || calendar;
  const existing = matches.find(ev => ev.world_id === planetId) || matches[0];
  // One event per entry family: drop copies that drifted onto another planet.
  for (const ev of matches) {
    if (ev !== existing && !ev.cross_link_id) { await base44.entities.TimelineEvent.delete(ev.id); await deleteEventSnapshots(ev.id); }
  }
  const date = fitToCalendar(d, cal);
  const when = formatDate(date.year, date.month, date.day, cal) + (d.era ? `, ${d.era}` : '');
  const data = {
    universe_id: universeId,
    world_id: planetId,
    source_lore_entry_id: entryId,
    title: kind === 'birth' ? `Birth of ${title}` : title,
    description: kind === 'birth' ? `${title} was born on ${when}.` : `${title} took place on ${when}.`,
    linked_entry_ids: JSON.stringify([...new Set([entryId, ...(existing ? JSON.parse(existing.linked_entry_ids || '[]') : [])])]),
    year: date.year, month: date.month, day: date.day, era_id: era?.id || '',
    // A lore date's year counts from the start of the era it names, so the stardate
    // must be measured from that era's start (Manage Eras) rather than the calendar epoch.
    ...(cal ? { universal_stardate: dateToEraStardate(date.year, date.month, date.day, era, cal) } : {}),
  };
  // Keep a description the writer (or the Oracle) wrote; only the automatic
  // "took place on…" / "was born on…" line follows the date.
  const prev = (existing?.description || '').trim();
  const auto = !prev || ((prev.startsWith(`${title} took place on `) || prev.startsWith(`${title} was born on `)) && !prev.includes('\n') && prev.split('. ').length === 1);
  if (!auto) delete data.description;
  // Copies of the same card on other planets stay pinned to this one event.
  if (existing?.source_lore_entry_id) data.source_lore_entry_id = existing.source_lore_entry_id;
  if (existing) await base44.entities.TimelineEvent.update(existing.id, data);
  else await base44.entities.TimelineEvent.create(data);
  await stretchErasForEvent({ universeId, eraId: data.era_id, stardate: data.universal_stardate });
}

// Links the chosen map pins to a location entry and unlinks pins that were deselected.
export async function syncLocationPins(worldId, entryId, title, pinIds) {
  const maps = await base44.entities.WorldMap.filter({ world_id: worldId });
  if (!maps.length) return;
  const pins = await base44.entities.MapPin.filter({ map_id: { $in: maps.map(m => m.id) } });
  const want = new Set(pinIds);
  const updates = pins.flatMap(p => {
    const has = p.lore_entry_id === entryId;
    if (want.has(p.id) && !has) return [{ id: p.id, lore_entry_id: entryId, label: title }];
    if (!want.has(p.id) && has) return [{ id: p.id, lore_entry_id: '' }];
    return [];
  });
  if (updates.length) await base44.entities.MapPin.bulkUpdate(updates);
  const firstPin = pins.find(p => want.has(p.id));
  if (firstPin) await fillLocationContinent(entryId, firstPin.map_id, worldId);
}