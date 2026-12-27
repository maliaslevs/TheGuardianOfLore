// Landforms placed on a map as stamps (Phase 1C). A landform is a MapPin with
// a `landform` type: it moves, follows eras and links to a lore card like any
// pin, but is drawn as a picture of the feature in the map's own style.
//
//   card   true: placing one makes a location card (Type is filled in);
//          false: scenery, no card unless you make one from the pin editor
//   states optional era-by-era states (e.g. a volcano's activity)
export const LANDFORMS = [
  // Raised and carved land
  { id: 'volcano', name: 'Volcano', group: 'Raised & carved land', card: true,
    states: [{ id: 'dormant', name: 'Dormant' }, { id: 'active', name: 'Active (smoking)' }, { id: 'erupting', name: 'Erupting' }], defaultState: 'dormant' },
  { id: 'mesa', name: 'Mesa / plateau', group: 'Raised & carved land', card: true },
  { id: 'hill', name: 'Hill', group: 'Raised & carved land', card: false },
  { id: 'cave', name: 'Cave', group: 'Raised & carved land', card: true },
  { id: 'crater', name: 'Crater', group: 'Raised & carved land', card: true },
  { id: 'sinkhole', name: 'Sinkhole', group: 'Raised & carved land', card: true },
  { id: 'arch', name: 'Rock arch', group: 'Raised & carved land', card: true },
  { id: 'monolith', name: 'Monolith / standing stone', group: 'Raised & carved land', card: true },
  // Water
  { id: 'waterfall', name: 'Waterfall', group: 'Water', card: true },
  { id: 'geyser', name: 'Geyser', group: 'Water', card: true,
    states: [{ id: 'quiet', name: 'Quiet' }, { id: 'erupting', name: 'Erupting' }], defaultState: 'erupting' },
  { id: 'hotSpring', name: 'Hot spring', group: 'Water', card: true },
  { id: 'oasis', name: 'Oasis', group: 'Water', card: true },
  { id: 'pond', name: 'Pond', group: 'Water', card: false },
  { id: 'iceberg', name: 'Iceberg', group: 'Water', card: false },
  { id: 'seaStack', name: 'Sea stack', group: 'Water', card: false },
];

export const LANDFORM_GROUPS = ['Raised & carved land', 'Water'];
// How big a landform's picture can be (× its normal size); a volcano can tower.
export const LANDFORM_SIZE = { min: 0.4, max: 6, step: 0.1 };
export const landformById = (id) => LANDFORMS.find((l) => l.id === id) || null;

const parse = (s) => { try { return s ? JSON.parse(s) || {} : {}; } catch { return {}; } };

// The state a landform is in for an era: the latest set at or before it.
// `lookup`: era ids from this era back to '' (the base map).
export function landformState(pin, lookup = ['']) {
  const def = landformById(pin?.landform);
  if (!def?.states) return null;
  const states = parse(pin.landform_states);
  for (const e of lookup) if (states[e || ''] != null) return states[e || ''];
  return def.defaultState;
}

// The landform_states value with an era's state set ('' = base map).
export function withLandformState(pin, eraKey, state) {
  return JSON.stringify({ ...parse(pin?.landform_states), [eraKey || '']: state });
}
