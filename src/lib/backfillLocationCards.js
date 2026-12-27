import { isHousePin } from '@/lib/housePins';
import { base44 } from '@/api/base44Client';
import { rootLandmass, createLocationCard } from '@/lib/locationCards';

const key = (s) => (s || '').trim().toLowerCase();

// Gives every existing kingdom border and map pin on a planet its own location
// card. A location card that already has the same name is linked instead of
// making a duplicate. Borders go first, so a kingdom's sub-map pin (which
// carries the kingdom's name) links to the kingdom's card.
// Returns what it would do (dryRun) or did: { borders, pins, created, linked }.
export async function backfillLocationCards(worldId, universeId, { dryRun = false } = {}) {
  const [maps, territories, entries] = await Promise.all([
    base44.entities.WorldMap.filter({ world_id: worldId }),
    base44.entities.Territory.filter({ world_id: worldId }),
    base44.entities.LoreEntry.filter({ world_id: worldId, category: 'location' }),
  ]);
  const pins = maps.length ? await base44.entities.MapPin.filter({ map_id: { $in: maps.map((m) => m.id) } }) : [];
  const mapById = new Map(maps.map((m) => [m.id, m]));
  const cardByName = new Map(entries.map((e) => [key(e.title), e]));
  const out = { borders: 0, pins: 0, created: 0, linked: 0 };

  // Placeholder names ("New Pin") never merge: each such pin gets its own card.
  const GENERIC = new Set(['', 'new pin', 'unnamed place', 'pin']);
  const cardFor = async (name, fields) => {
    const generic = GENERIC.has(key(name));
    const hit = generic ? null : cardByName.get(key(name));
    if (hit) { out.linked++; return hit.id; }
    out.created++;
    if (dryRun) { if (!generic) cardByName.set(key(name), { id: `dry-${out.created}` }); return null; }
    const rec = await createLocationCard({ worldId, universeId, title: name, fields });
    if (!generic) cardByName.set(key(name), rec);
    return rec.id;
  };

  // Borders: one card per kingdom name on a map, shared by every era's copy.
  const groups = new Map();
  for (const t of territories) {
    if (t.lore_entry_id) continue;
    const k = `${t.map_id}|${key(t.name)}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  for (const list of groups.values()) {
    // a copy in another era may already have a card
    const linkedCopy = territories.find((t) => t.lore_entry_id && t.map_id === list[0].map_id && key(t.name) === key(list[0].name));
    const name = list[0].name || 'Kingdom';
    const id = linkedCopy?.lore_entry_id
      || await cardFor(name, { Type: 'Kingdom', Continent: rootLandmass(maps, list[0].map_id)?.name || '' });
    out.borders += list.length;
    if (!dryRun && id) for (const t of list) await base44.entities.Territory.update(t.id, { lore_entry_id: id });
  }

  // Pins: a pin linked to a sub-map is that town or kingdom.
  const updates = [];
  for (const p of pins) {
    if (p.lore_entry_id || isHousePin(p)) continue;
    const name = (p.label || '').trim() || 'Unnamed place';
    const linked = p.linked_map_id ? mapById.get(p.linked_map_id) : null;
    const type = linked?.scale_type === 'region' ? 'Kingdom' : linked?.scale_type === 'town' ? 'Town' : '';
    const id = await cardFor(name, { ...(type ? { Type: type } : {}), Continent: rootLandmass(maps, p.map_id)?.name || '' });
    out.pins++;
    if (id) updates.push({ id: p.id, lore_entry_id: id });
  }
  if (!dryRun && updates.length) await base44.entities.MapPin.bulkUpdate(updates);
  return out;
}
