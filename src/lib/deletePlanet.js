import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';
import { confirmDialog } from '@/lib/dialogs';
import { purge, purgeOf } from '@/lib/purge';

// Everything drawn on a planet's maps, floorplans included.
const ON_MAPS = ['MapPin', 'Territory', 'River', 'Road', 'MapLabel', 'MapEraLayer', 'GlobeEraLayout', 'Continent', 'TradeRoute'];
const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Asks before deleting a planet, saying what goes and what stays. */
export async function confirmDeletePlanet(planet) {
  const maps = await fetchAll(base44.entities.WorldMap, { world_id: planet.id });
  const plans = maps.filter((m) => m.map_kind === 'floorplan').length, land = maps.length - plans;
  const what = [land && count(land, 'map'), plans && count(plans, 'floorplan')].filter(Boolean).join(' and ');
  return confirmDialog({
    title: `Delete “${planet.name}”?`,
    message: `${what ? `This also deletes its ${what}, with every pin, border, road and river on them. ` : ''}Its lore entries are kept: you'll find them in the Library. This can't be undone.`,
    confirmLabel: 'Delete', danger: true,
  });
}

/**
 * Deletes a planet and its maps. Its lore entries (and anything else written
 * for it) stay. The planet goes last, so if this stops halfway it can be run again.
 */
export async function deletePlanet(id) {
  const mapIds = (await fetchAll(base44.entities.WorldMap, { world_id: id })).map((m) => m.id);
  await purgeOf('MapPin', 'map_id', mapIds); // (older pins don't name their planet)
  for (const entity of ON_MAPS) await purge(entity, { world_id: id });
  await purge('WorldMap', { world_id: id });
  await base44.entities.World.delete(id);
}
