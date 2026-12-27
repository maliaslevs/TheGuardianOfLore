// Pocket universes (Phase 1G): small worlds of their own that belong to the
// whole universe, reached through portals. Each is kept as a World record
// flagged `is_pocket_universe` (so it has its own Map Studio, lore library and
// timeline) and is left out of the universe's list of bodies. It has a lore
// card (a location card, Type "Pocket universe") that a planet's Lore Library
// shows once a portal pin to it is placed on one of that planet's maps.
//
// Its timeline is its own, or follows a chosen planet's
// (`pocket_timeline_world_id`): that planet's calendar and events.
import { base44 } from '@/api/base44Client';
import { withTemplate } from '@/lib/loreTemplates';

export const isPocket = (w) => !!w?.is_pocket_universe;
export const planetsOnly = (list) => (list || []).filter((w) => !isPocket(w));

// The world whose calendar and events a world's timeline uses.
export const timelineWorldId = (w) => (isPocket(w) && w.pocket_timeline_world_id) || w?.id;

// Makes a pocket universe: its world, its first map and its lore card.
export async function createPocketUniverse({ universeId, name }) {
  const world = await base44.entities.World.create({
    universe_id: universeId, name, is_pocket_universe: true,
    description: 'A pocket universe, reached through portals.',
    enable_map: true, enable_lore: true, enable_timeline: true,
  });
  const map = await base44.entities.WorldMap.create({
    world_id: world.id, name, scale_type: 'world', map_kind: 'landmass', width: 800, height: 600,
    seed: Math.random().toString(36).substring(7),
  });
  const card = await base44.entities.LoreEntry.create({
    world_id: world.id, universe_id: universeId, title: name, category: 'location',
    structured_fields: JSON.stringify(withTemplate('location', { Type: 'Pocket universe' })),
  });
  const saved = await base44.entities.World.update(world.id, { pocket_card_id: card.id });
  return { world: { ...world, ...saved, pocket_card_id: card.id }, map, card };
}

// A pocket universe's lore card (made now if it has none).
export async function pocketCard(world) {
  if (world.pocket_card_id) {
    const card = await base44.entities.LoreEntry.get(world.pocket_card_id).catch(() => null);
    if (card) return card;
  }
  const card = await base44.entities.LoreEntry.create({
    world_id: world.id, universe_id: world.universe_id, title: world.name, category: 'location',
    structured_fields: JSON.stringify(withTemplate('location', { Type: 'Pocket universe' })),
  });
  await base44.entities.World.update(world.id, { pocket_card_id: card.id });
  return card;
}

// The map that represents a pocket universe (its first top-level map).
export async function pocketMap(worldId) {
  const maps = await base44.entities.WorldMap.filter({ world_id: worldId }).catch(() => []);
  return maps.find((m) => !m.parent_map_id && (m.scale_type === 'world' || m.scale_type === 'continent')) || maps[0] || null;
}

// The pocket universes a planet has portals to: [{ world, card, map, portals }].
export async function portalsFrom(worldId) {
  const pins = await base44.entities.MapPin.filter({ world_id: worldId }).catch(() => []);
  const byPocket = new Map();
  for (const p of pins) if (p.portal_to) byPocket.set(p.portal_to, (byPocket.get(p.portal_to) || 0) + 1);
  if (!byPocket.size) return [];
  const out = [];
  for (const [pid, portals] of byPocket) {
    const world = await base44.entities.World.get(pid).catch(() => null);
    if (!world) continue;
    const [card, map] = await Promise.all([pocketCard(world).catch(() => null), pocketMap(pid)]);
    out.push({ world, card, map, portals });
  }
  return out.sort((a, b) => a.world.name.localeCompare(b.world.name));
}
