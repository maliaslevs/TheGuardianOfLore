import { base44 } from '@/api/base44Client';
import { landformById } from '@/lib/landforms';

// One name for a place everywhere: its lore card, every pin and every border
// (on every map and in every era) linked to it, and the card's copies on other
// planets. Rename any of them and the rest follow.
//
// Place cards (locations) always share their name with their pins and
// borders. A pin linked to another kind of card (a character's birthplace, a
// battle) has a name of its own: renaming the pin never renames that card, and
// renaming the card only renames pins that were using the card's name.

const PLACE_CATEGORIES = new Set(['location']);
export const isPlaceCard = (entry) => PLACE_CATEGORIES.has(entry?.category);

// Labels a pin gets before anyone names it.
export const isDefaultLabel = (pin) => !pin.label || pin.label === 'New Pin' || pin.label === landformById(pin.landform)?.name;

// Does this pin or border take the card's name?
function follows(name, oldTitle, place, pin) {
  if (pin?.portal_to) return name === oldTitle; // a portal may be named for itself
  if (place) return true;
  if (name === oldTitle) return true;
  return pin ? isDefaultLabel(pin) : !name;
}

// Ids of a card and its linked copies (the same card on other planets).
async function cardFamily(entry) {
  const rootId = entry.source_record_id || entry.id;
  const copies = await base44.entities.LoreEntry.filter({ source_record_id: rootId }).catch(() => []);
  return [...new Set([entry.id, rootId, ...copies.map((c) => c.id)])];
}

// A card was renamed (or saved): give its pins and borders its name.
// `oldTitle` is the name it had before. Returns the changed records.
export async function syncPlacesToCard(entry, oldTitle = entry?.title) {
  if (!entry?.id || !entry.title) return { pins: [], borders: [] };
  const place = isPlaceCard(entry);
  const ids = await cardFamily(entry);
  const [pins, borders] = await Promise.all([
    base44.entities.MapPin.filter({ lore_entry_id: { $in: ids } }).catch(() => []),
    base44.entities.Territory.filter({ lore_entry_id: { $in: ids } }).catch(() => []),
  ]);
  const pinUpd = pins.filter((p) => p.label !== entry.title && follows(p.label, oldTitle, place, p))
    .map((p) => ({ id: p.id, label: entry.title }));
  const borderUpd = borders.filter((t) => t.name !== entry.title && follows(t.name, oldTitle, place))
    .map((t) => ({ id: t.id, name: entry.title }));
  if (pinUpd.length) await base44.entities.MapPin.bulkUpdate(pinUpd);
  await Promise.all(borderUpd.map((t) => base44.entities.Territory.update(t.id, { name: t.name }).catch(() => {})));
  return { pins: pinUpd, borders: borderUpd };
}

// A pin or border linked to a card was renamed from `oldName` to `newName`:
// rename a place card (and its copies), then every other pin and border of it.
// Other cards keep their name. Returns the changed records, with `card` set
// when the card was renamed.
export async function renamePlace(entryId, oldName, newName) {
  if (!entryId || !newName || oldName === newName) return { pins: [], borders: [], card: null };
  const entry = await base44.entities.LoreEntry.get(entryId).catch(() => null);
  if (!entry) return { pins: [], borders: [], card: null };
  if (entry.title === newName) return { ...(await syncPlacesToCard(entry, oldName)), card: null };
  if (!isPlaceCard(entry)) return { pins: [], borders: [], card: null };
  const ids = await cardFamily(entry);
  await Promise.all(ids.map((cid) => base44.entities.LoreEntry.update(cid, { title: newName }).catch(() => {})));
  const card = { ...entry, title: newName };
  return { ...(await syncPlacesToCard(card, entry.title)), card };
}
