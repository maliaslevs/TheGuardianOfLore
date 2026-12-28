// Where in the water each creature is likely to be. (No 3D in here: the living waters, the fishing line and the towns all ask it.)
const { min, max } = Math;
export const bulky = (c) => c.bulk ?? c.thick; // how much room it takes up, high and wide (thick only says how a built-in body is drawn)
// how likely each is where the water is so deep: reefs lie where there is light, the great swimmers want room
const LIKES = { river: (d, fresh) => (fresh ? 1 : 0), reef: (d, f) => (f ? 0 : d < 1 ? 0 : d < 26 ? 1 : max(0, 1 - (d - 26) / 34)), open: (d, f) => (f || d < 7 ? 0 : min(1, (d - 7) / 14) * 0.8), floor: (d, f) => (f || d < 0.8 ? 0 : 0.55), deep: (d, f) => (f || d < 55 ? 0 : min(1.4, (d - 55) / 40)) };
const RARE = { shark: 0.3, squid: 0.6, eel: 0.5, octopus: 0.5, angler: 1, snail: 0.7, turtle: 0.5, whale: 0.55, jelly: 0.6, seahorse: 0.5, star: 0.8, serpent: 0.8 };
export const likely = (c, deep, fresh) => { if (deep < c.long * bulky(c) * 0.7 + 0.5 || (c.long > 5 && deep < c.long * 1.1)) return 0; let v = 0; for (const h of c.homes) v = max(v, LIKES[h]?.(deep, fresh) || 0); return v * (RARE[c.move] ?? 1) * (c.long > 3 ? 0.5 : 1) * (c.often ?? 1); };
