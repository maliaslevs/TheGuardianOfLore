// Which bodies can carry a civilization: anything there is somewhere to live on
// or in. One rule for the editor, the registry and the planet's own settings.
const NOWHERE_TO_LIVE = ['black_hole', 'quasar', 'nebula', 'pulsar', 'wormhole'];
export const canHoldCivilization = (type) => !NOWHERE_TO_LIVE.includes(type || 'habitable_planet');
// Whether to offer a level for this body. One that already has a level always shows it.
export const canHaveLevel = (world) => !!world && (!!world.evolution_level_id || canHoldCivilization(world.planet_type));

// A star is never drawn with a ring.
export const canHaveRing = (type) => type !== 'sun';
// These are drawn from their kind alone, so a surface colour would change nothing.
export const canHaveColour = (type) => !['black_hole', 'nebula'].includes(type);
