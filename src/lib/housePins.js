// A pin that only stands for a ready-made house on the map (see landscape/houseShells.js): it has
// no name, no map of its own and no lore card, so lists of places leave it out.
export const isHousePin = (pin) => !!pin && !pin.linked_map_id && !!pin.building_look && pin.building_look.includes('"shell"');

// …and one that stands for the things put down while walking about on the 3D map (see landscape/outdoorDecor.js):
// building_look { shell: 'decor', decor: [pieces, in metres from the pin], skin: their paint }. It counts as a house pin too,
// so whatever leaves those out leaves these out.
export const isDecorPin = (pin) => isHousePin(pin) && pin.building_look.startsWith('{"shell":"decor"');
