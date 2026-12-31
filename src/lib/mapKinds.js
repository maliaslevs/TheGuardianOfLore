// What kind of place a map is, for grouping the Map Studio's list of maps.
// Top-level maps (on the globe): landmasses, islands and floating islands
// (pocket universes come later). Sub-maps cut from a landmass: kingdoms,
// cities, towns and hamlets; floorplans (buildings) belong to any of them. Older maps have no map_kind: it is worked out
// from their scale.
import { Mountain, TreePalm, Castle, Building2, Home, Tent, Cloud, DoorOpen } from 'lucide-react';

const FROM_SCALE = { world: 'landmass', continent: 'landmass', region: 'kingdom', town: 'town', interior: 'town' };

export const mapKind = (m) => m?.map_kind || FROM_SCALE[m?.scale_type] || 'landmass';

export const KIND_INFO = {
  landmass: { label: 'Landmass', icon: Mountain },
  island: { label: 'Island', icon: TreePalm },
  floating_island: { label: 'Floating island', icon: Cloud },
  kingdom: { label: 'Kingdom / region', icon: Castle },
  city: { label: 'City', icon: Building2 },
  town: { label: 'Town', icon: Home },
  hamlet: { label: 'Hamlet / village', icon: Tent },
  floorplan: { label: 'Floorplan', icon: DoorOpen },
};

// Folding groups in the sidebar, in order. `kinds`: the map kinds each holds.
export const TOP_GROUPS = [
  { key: 'landmass', label: 'Landmasses', kinds: ['landmass'], icon: Mountain, newLabel: 'New landmass' },
  { key: 'island', label: 'Islands', kinds: ['island'], icon: TreePalm, newLabel: 'New island' },
  { key: 'floating_island', label: 'Floating islands', kinds: ['floating_island'], icon: Cloud, newLabel: 'New floating island' },
];
// Sub-maps left without a landmass (it was deleted and they were kept).
export const LOOSE_GROUP = { key: 'loose', label: 'Not on a landmass', kinds: [], icon: Castle };
export const SUB_GROUPS = [
  { key: 'kingdom', label: 'Kingdoms & regions', kinds: ['kingdom'], icon: Castle },
  { key: 'city', label: 'Cities', kinds: ['city'], icon: Building2 },
  { key: 'town', label: 'Towns & villages', kinds: ['town', 'hamlet'], icon: Home },
  { key: 'floorplan', label: 'Buildings & floorplans', kinds: ['floorplan'], icon: DoorOpen },
];

// The kinds a map can be switched to without changing what sort of map it is
// (a terrain landmass, a kingdom's terrain map, or a settlement map).
export function switchableKinds(m) {
  const k = mapKind(m);
  if (k === 'landmass' || k === 'island' || k === 'floating_island') return ['landmass', 'island', 'floating_island'];
  if (k === 'city' || k === 'town' || k === 'hamlet') return ['city', 'town', 'hamlet'];
  return [];
}

// A place with streets and houses, whose buildings belong to it
export const isSettlement = (m) => ['city', 'town', 'hamlet'].includes(mapKind(m));

// map_kind for a new sub-map made with a sub-map "kind" (region / city / town / hamlet).
export const subMapKind = (kind) => ({ region: 'kingdom', city: 'city', town: 'town', hamlet: 'hamlet' }[kind] || 'town');
