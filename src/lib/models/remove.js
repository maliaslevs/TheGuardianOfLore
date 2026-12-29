import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { confirmDialog } from '@/lib/dialogs';
import { fetchAll } from '@/lib/fetchAll';
import { shellOn } from '@/lib/landscape/houseShells';
import { deleteHouse } from '@/lib/savedHouses';

/** The lore cards whose 3D look has one of these uploads in it. */
export const wearersOf = (entries, assets) => entries.filter((e) => !e.source_record_id && e.appearance && assets.some((a) => e.appearance.includes(a.id)));

/** Asks, and deletes uploaded models for good. entries: the lore cards, if they are at hand (else those that can wear one are read)
 *  → Set of the ids that are gone, or null when one thought better of it */
export async function removeModels(assets, entries = null) {
  const n = assets.length; if (!n) return null; let cards = entries, unsure = false;
  if (!cards) try { cards = (await Promise.all(['character', 'species'].map((category) => fetchAll(base44.entities.LoreEntry, { category }, 'title')))).flat(); } catch (err) { console.warn('Who wears it is not known', err); cards = []; unsure = true; }
  const on = wearersOf(cards, assets), it = n === 1 ? 'it' : 'them', They = n === 1 ? 'It' : 'They', bodies = assets.some((a) => a.area === 'character'), decor = assets.some((a) => a.area !== 'character');
  const message = [
    on.length > 0 && `${on.slice(0, 5).map((e) => `“${e.title}”`).join(', ')}${on.length > 5 ? ` and ${on.length - 5} more` : ''} ${on.length === 1 ? 'wears' : 'wear'} ${n === 1 ? 'it' : 'some of them'} and will lose ${it}.`,
    unsure && 'Your characters could not be checked: any that wear it will lose it.',
    bodies && `Where ${n === 1 ? 'it stands in a room as a character by itself, it disappears' : 'they stand in rooms as characters by themselves, they disappear'}.`,
    decor && `Rooms where you placed ${n === 1 ? 'it keep it' : 'them keep them'}, and so do buildings made of ${it}.`,
    `3D scenes on boards keep their picture, but ${n === 1 ? 'it' : 'they'} can’t be posed there any more.`,
    `This cannot be undone. ${They} can be archived instead, which only takes ${it} off your lists.`].filter(Boolean).join(' ');
  if (!(await confirmDialog({ title: n === 1 ? `Delete “${assets[0].name || 'Model'}”?` : `Delete ${n} models?`, message, confirmLabel: 'Delete', danger: true }))) return null;
  const gone = new Set();
  try { for (const a of assets) { await base44.entities.CharacterAsset.delete(a.id); gone.add(a.id); } } catch (err) { console.error(err); toast({ title: n === 1 ? 'It was not deleted' : 'Not all of them were deleted', description: 'Please check your connection and try again.', variant: 'destructive' }); }
  return gone;
}

const names = (l, most = 5) => `${l.slice(0, most).map((n) => `“${n}”`).join(', ')}${l.length > most ? ` and ${l.length - most} more` : ''}`;
const each = async (list, how) => { const gone = new Set(); try { for (const x of list) { await how(x); gone.add(x.id); } } catch (err) { console.error(err); toast({ title: list.length === 1 ? 'It was not deleted' : 'Not all of them were deleted', description: 'Please check your connection and try again.', variant: 'destructive' }); } return gone; };

/** Asks, and takes the 3D look off characters and species. Their lore cards stay. cards: lore cards · onCard(card): one is different now → Set of ids of cards, or null */
export async function removeLooks(cards, onCard) {
  const n = cards.length; if (!n) return null; const one = n === 1, kinds = cards.filter((c) => c.category === 'species');
  const message = [`The lore ${one ? 'card stays' : 'cards stay'} as ${one ? 'it is' : 'they are'}; only the 3D look goes. They no longer appear in 3D rooms, in towns and on new boards until ${one ? 'they get' : 'each gets'} a new look.`,
    kinds.length > 0 && `With ${kinds.length === 1 ? `the species ${names([kinds[0].title])}` : 'the species'} its typical models and size limits go too.`, 'This cannot be undone. You can download the model first, to keep a copy.'].filter(Boolean).join(' ');
  if (!(await confirmDialog({ title: one ? `Delete the 3D look of “${cards[0].title}”?` : `Delete the 3D looks of ${n} characters?`, message, confirmLabel: 'Delete', danger: true }))) return null;
  return each(cards, async (c) => { // (a species may be a creature as well, kept in the same field)
    const now = await base44.entities.LoreEntry.get(c.id); let creature = null; try { creature = JSON.parse(now?.appearance || '{}').creature; } catch { creature = null; }
    const appearance = creature ? JSON.stringify({ creature }) : ''; await base44.entities.LoreEntry.update(c.id, { appearance }); onCard?.({ ...c, appearance });
  });
}

/** Asks, and deletes saved buildings. Those that still stand on a map are left alone. houses: [{ id, key, label }] → Set of ids, or null */
export async function removeHouses(houses) {
  if (!houses.length) return null; const at = new Map();
  try {
    const keys = new Map(houses.map((h) => [h.key, h])), pins = await fetchAll(base44.entities.MapPin, null, '-created_date');
    for (const p of pins) { const h = keys.get(shellOn(p)); if (h) at.set(h.key, [...(at.get(h.key) || []), p.map_id]); }
  } catch (err) { console.error(err); toast({ title: 'It was not deleted', description: 'Your maps could not be checked for it. Please check your connection and try again.', variant: 'destructive' }); return null; }
  const used = houses.filter((h) => at.has(h.key)), free = houses.filter((h) => !at.has(h.key));
  if (used.length) {
    const maps = [...new Set(used.flatMap((h) => at.get(h.key)))], titles = (await Promise.all(maps.slice(0, 5).map((id) => base44.entities.WorldMap.get(id).then((m) => m?.name, () => '')))).filter(Boolean), one = used.length === 1;
    const why = `${names(used.map((h) => h.label))} still ${one ? 'stands' : 'stand'} on ${titles.length ? `the ${maps.length === 1 ? 'map' : 'maps'} ${names(titles)}` : 'your maps'}${maps.length > titles.length && titles.length ? ' and others' : ''}. Take ${one ? 'it' : 'them'} down there first, or archive ${one ? 'it' : 'them'} to clear your lists.`;
    if (!free.length) { toast({ title: one ? 'It is still in use' : 'They are still in use', description: why }); return null; } toast({ title: 'Some are still in use', description: why });
  }
  const n = free.length; if (!(await confirmDialog({ title: n === 1 ? `Delete “${free[0].label}”?` : `Delete ${n} buildings?`, message: `${n === 1 ? 'It stands' : 'They stand'} on none of your maps. ${n === 1 ? 'The floorplan it was saved from stays' : 'The floorplans they were saved from stay'}. This cannot be undone. You can download ${n === 1 ? 'the model' : 'the models'} first, to keep a copy.`, confirmLabel: 'Delete', danger: true }))) return null;
  return each(free, (h) => deleteHouse(h.key));
}
