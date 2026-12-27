// A pin that only stands for a ready-made house on the map (see landscape/houseShells.js): it has
// no name, no map of its own and no lore card, so lists of places leave it out.
export const isHousePin = (pin) => !!pin && !pin.linked_map_id && !!pin.building_look && pin.building_look.includes('"shell"');
