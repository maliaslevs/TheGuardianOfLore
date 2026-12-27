import { base44 } from '@/api/base44Client';

// When a location card is pinned to a map, record which continent (top-level landmass) it sits on.
export async function fillLocationContinent(entryId, mapId, worldId) {
  if (!entryId || !mapId) return;
  const [entry, maps] = await Promise.all([
    base44.entities.LoreEntry.get(entryId),
    base44.entities.WorldMap.filter({ world_id: worldId }),
  ]);
  if (entry?.category !== 'location') return;
  const byId = Object.fromEntries(maps.map(m => [m.id, m]));
  let map = byId[mapId];
  while (map?.parent_map_id && byId[map.parent_map_id]) map = byId[map.parent_map_id];
  if (!map?.name) return;
  let fields = {};
  try { fields = JSON.parse(entry.structured_fields || '{}'); } catch { /* ignore */ }
  if (fields.Continent === map.name) return;
  await base44.entities.LoreEntry.update(entryId, { structured_fields: JSON.stringify({ ...fields, Continent: map.name }) });
}