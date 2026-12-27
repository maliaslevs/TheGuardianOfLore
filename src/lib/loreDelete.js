import { base44 } from '@/api/base44Client';
import { withAllReligionCopies } from '@/lib/universeReligions';
import { deleteEventSnapshots } from '@/lib/cosmicDates';

// Deletes lore cards and everything on the maps and boards that stands for
// them: their pins and kingdom borders on every map and in every era, their
// cards on boards, their links from documents, and (for event cards) the
// timeline events made from them. Returns the ids that were deleted.
export async function deleteLoreCards(entries) {
  // A religion is one card across the universe: delete it on every planet.
  const list = await withAllReligionCopies(entries.filter(Boolean));
  if (!list.length) return [];
  const done = [];
  for (const e of list) {
    try {
      await base44.entities.LoreEntry.delete(e.id);
      done.push(e.id);
      if (e.category === 'event' || e.category === 'history') {
        const synced = await base44.entities.TimelineEvent.filter({ source_lore_entry_id: e.id }).catch(() => []);
        await Promise.all(synced.map((ev) => base44.entities.TimelineEvent.delete(ev.id).then(() => deleteEventSnapshots(ev.id)).catch(() => {})));
      }
    } catch (err) { console.error(err); }
  }
  if (!done.length) return done;
  const gone = { $in: done };
  const [pins, borders, cards, links] = await Promise.all([
    base44.entities.MapPin.filter({ lore_entry_id: gone }).catch(() => []),
    base44.entities.Territory.filter({ lore_entry_id: gone }).catch(() => []),
    base44.entities.TimelineBoardCard.filter({ lore_entry_id: gone }).catch(() => []),
    base44.entities.DocumentLink.filter({ target_id: gone }).catch(() => []),
  ]);
  await Promise.all([
    ...pins.map((p) => base44.entities.MapPin.delete(p.id).catch(() => {})),
    ...borders.map((t) => base44.entities.Territory.delete(t.id).catch(() => {})),
    ...cards.map((c) => base44.entities.TimelineBoardCard.delete(c.id).catch(() => {})),
    ...links.map((l) => base44.entities.DocumentLink.delete(l.id).catch(() => {})),
  ]);
  return done;
}

// How many pins and borders stand for these cards (for the confirmation message).
export async function mapPresence(ids) {
  if (!ids.length) return { pins: 0, borders: 0 };
  const q = { lore_entry_id: { $in: ids } };
  const [pins, borders] = await Promise.all([
    base44.entities.MapPin.filter(q).catch(() => []),
    base44.entities.Territory.filter(q).catch(() => []),
  ]);
  return { pins: pins.length, borders: borders.length };
}
