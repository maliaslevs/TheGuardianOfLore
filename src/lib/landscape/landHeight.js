// How the height of the land (`up`: 1 the highest peak) is drawn: peaks a little sharper than they are, with their crags on top.
export const LIFT = 4.6; // how tall the highest peak stands on the table (see tableMap)
export const warpUp = (up, crags) => (up <= 0 ? up : up ** 1.12 + crags);
// the other way round: which `up` is drawn at this height
export const unwarpUp = (y, crags) => (y <= 0 ? y : Math.max(1e-5, y - crags) ** (1 / 1.12));
