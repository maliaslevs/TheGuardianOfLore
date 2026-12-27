import { base44 } from '@/api/base44Client';
import { makeLoreDate } from '@/lib/loreDates';
import { syncPlacesToCard } from '@/lib/placeSync';
import { deleteEventSnapshots } from '@/lib/cosmicDates';
import { confirmDelete } from '@/lib/dialogs';

const parseFields = (e) => { try { return JSON.parse(e.structured_fields || '{}'); } catch { return {}; } };

// Brings a planet's timeline events into its Lore Library as Event entries, and keeps
// already-linked Event entries' title, date and era in step with the timeline.
export async function syncTimelineToLore(world) {
  const [events, entries, eras] = await Promise.all([
    base44.entities.TimelineEvent.filter({ world_id: world.id }),
    base44.entities.LoreEntry.filter({ world_id: world.id }),
    base44.entities.Era.filter({ universe_id: world.universe_id }),
  ]);
  const byId = new Map(entries.map(e => [e.id, e]));
  const eraName = (id) => eras.find(er => er.id === id)?.name || '';

  for (const ev of events) {
    const date = makeLoreDate(ev.year ?? 0, ev.month ?? 1, ev.day ?? 1, eraName(ev.era_id));
    const linked = ev.source_lore_entry_id && byId.get(ev.source_lore_entry_id);
    if (ev.source_lore_entry_id && !linked) continue; // lore entry was removed on purpose
    if (linked) {
      if (linked.category !== 'event' && linked.category !== 'history') continue; // e.g. a character's birth
      const f = parseFields(linked);
      const era = eraName(ev.era_id) || f.Era || '';
      if (linked.title === ev.title && f.Date === date && (f.Era || '') === era) continue;
      await base44.entities.LoreEntry.update(linked.id, {
        title: ev.title, structured_fields: JSON.stringify({ ...f, Date: date, Era: era }),
      });
      // Pins and borders using the event card's old name take the new one.
      if (linked.title !== ev.title) await syncPlacesToCard({ ...linked, title: ev.title }, linked.title).catch(() => {});
      continue;
    }
    const created = await base44.entities.LoreEntry.create({
      world_id: world.id, universe_id: world.universe_id, title: ev.title, category: 'event',
      structured_fields: JSON.stringify({ Date: date, Period: '', Era: eraName(ev.era_id), Location: '', 'Key Figures': '', Outcome: '' }),
      body: ev.description ? `<p>${ev.description.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]))}</p>` : '',
    });
    await base44.entities.TimelineEvent.update(ev.id, { source_lore_entry_id: created.id });
  }
}

// Asks, then deletes a timeline event. Its lore card is kept unless the person
// ticks the box to delete that too. Resolves true when the event was deleted.
export async function askDeleteEvent(ev) {
  const card = ev.source_lore_entry_id ? await base44.entities.LoreEntry.get(ev.source_lore_entry_id).catch(() => null) : null;
  const own = card && (card.category === 'event' || card.category === 'history');
  const answer = await confirmDelete(`the event “${ev.title}”`, card
    ? `It is linked to the lore card “${card.title}”. The card stays, and its date puts the event back on the timeline the next time you save the card.`
    : 'It is taken off the timeline. This cannot be undone.', own ? { tick: { label: 'Delete its lore card too', hint: 'With everything written on it. This cannot be undone.' } } : {});
  if (!answer) return false;
  await base44.entities.TimelineEvent.delete(ev.id);
  await deleteEventSnapshots(ev.id);
  if (own && answer.ticked) await base44.entities.LoreEntry.delete(card.id);
  return true;
}
