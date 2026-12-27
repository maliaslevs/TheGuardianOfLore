import { base44 } from '@/api/base44Client';
import { withTemplate } from '@/lib/loreTemplates';

const parse = (s) => { try { return s ? JSON.parse(s) : {}; } catch { return {}; } };

// The top-level landmass a map belongs to (a sub-map's continent).
export function rootLandmass(maps, mapId) {
  const byId = new Map(maps.map((m) => [m.id, m]));
  let m = byId.get(mapId), guard = 0;
  while (m?.parent_map_id && byId.has(m.parent_map_id) && guard++ < 20) m = byId.get(m.parent_map_id);
  return m || null;
}

// A new location card, with the location template's fields.
export async function createLocationCard({ worldId, universeId, title, fields = {} }) {
  return base44.entities.LoreEntry.create({
    world_id: worldId, universe_id: universeId, title, category: 'location',
    structured_fields: JSON.stringify(withTemplate('location', fields)),
  });
}

// Sets fields on a location card, only writing when something changed.
// `ifEmpty` fields are only filled when the card has nothing there yet.
export async function setLocationFields(entryId, patch, ifEmpty = {}) {
  if (!entryId) return null;
  const entry = await base44.entities.LoreEntry.get(entryId);
  if (!entry || entry.category !== 'location') return null;
  const fields = parse(entry.structured_fields);
  for (const [k, v] of Object.entries(ifEmpty)) if (v && !fields[k]) patch = { ...patch, [k]: v };
  if (Object.entries(patch).every(([k, v]) => (fields[k] ?? '') === v)) return entry;
  const structured_fields = JSON.stringify(withTemplate('location', { ...fields, ...patch }));
  return base44.entities.LoreEntry.update(entryId, { structured_fields });
}

// Renames a card that still carries the old name (so a pin or border rename
// follows through, but a card the user renamed themselves is left alone).
export async function renameCardIfMatching(entryId, oldName, newName) {
  if (!entryId || !newName || oldName === newName) return;
  const entry = await base44.entities.LoreEntry.get(entryId);
  if (entry && entry.title === oldName) await base44.entities.LoreEntry.update(entryId, { title: newName });
}

// Territories in effect for each map in an era: a map with no borders of its
// own in the era shows the latest earlier era's (as the Map Studio does).
export function territoriesInEra(all, lookupIds) {
  const byMap = new Map();
  for (const t of all) {
    if (!byMap.has(t.map_id)) byMap.set(t.map_id, new Set());
    byMap.get(t.map_id).add(t.era_id || '');
  }
  const source = new Map();
  for (const [mapId, set] of byMap) {
    const from = lookupIds.find((e) => set.has(e));
    if (from !== undefined) source.set(mapId, from);
  }
  return all.filter((t) => source.get(t.map_id) === (t.era_id || ''));
}

// ── Keeping one card per place ──

const AUTO_FIELDS = new Set(['Type', 'Continent', 'Region', 'Biome']);
const norm = (s) => (s || '').trim().toLowerCase();

// A location card the app made automatically that nobody has written in yet
// (only the fields the map fills in, no text, pictures or relationships).
export function isUntouchedAutoCard(entry) {
  if (!entry || entry.category !== 'location') return false;
  const text = (entry.body || '').replace(/<[^>]+>/g, '').trim();
  if (text || entry.cover_image || (entry.gallery && entry.gallery !== '[]')) return false;
  if (entry.relationships && entry.relationships !== '[]') return false;
  const fields = parse(entry.structured_fields);
  return Object.entries(fields).every(([k, v]) => AUTO_FIELDS.has(k) || !String(v ?? '').trim());
}

// Another location card on this planet with exactly this name, if any.
export async function findLocationCardByName(worldId, name, exceptId = null) {
  if (!norm(name)) return null;
  const cards = await base44.entities.LoreEntry.filter({ world_id: worldId, category: 'location' }).catch(() => []);
  return cards.find((c) => c.id !== exceptId && norm(c.title) === norm(name)) || null;
}

// When a pin or border is renamed to the name of a place that already has a
// card (a city pinned again in a later era, a kingdom redrawn in a new era),
// it should use that card rather than keep its own new, empty one.
// Returns the card to link to (or null to keep the current one), and deletes
// the now-unused automatic card.
export async function adoptExistingCard({ worldId, currentId, newName }) {
  const existing = await findLocationCardByName(worldId, newName, currentId);
  if (!existing) return null;
  if (currentId) {
    const current = await base44.entities.LoreEntry.get(currentId).catch(() => null);
    if (current && !isUntouchedAutoCard(current)) return null; // a card with real writing is never thrown away
    if (current) {
      // Everything else that used the blank card (other pins, the same border
      // in other eras) moves to the existing card first, so nothing is orphaned.
      const [pins, borders] = await Promise.all([
        base44.entities.MapPin.filter({ lore_entry_id: currentId }).catch(() => []),
        base44.entities.Territory.filter({ lore_entry_id: currentId }).catch(() => []),
      ]);
      await Promise.all([
        ...pins.map((p) => base44.entities.MapPin.update(p.id, { lore_entry_id: existing.id }).catch(() => {})),
        ...borders.map((t) => base44.entities.Territory.update(t.id, { lore_entry_id: existing.id }).catch(() => {})),
      ]);
      await base44.entities.LoreEntry.delete(currentId).catch(() => {});
    }
  }
  return existing;
}
