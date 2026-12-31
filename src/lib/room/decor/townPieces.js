import { CIVIC_PIECES } from './townCivic';
import { CRAFT_PIECES } from './townCraft';
import { FOOD_PIECES } from './townFood';

// Everything of lib/townItems.js in 3D: cafés, bars and food shops · jewellers, banks and workshops · the post, school, doctor, court and street
export const TOWN_PIECES = { ...FOOD_PIECES, ...CRAFT_PIECES, ...CIVIC_PIECES };
Object.values(TOWN_PIECES).forEach((P) => { P.deep = true; }); // in richer colours, as the other shops are
// what can be walked through or past: see FIRM in planPieces.js
export const TOWN_WALK = { maypole: 0.28, signpost: 0.12, town_clock: 0.3, clothes_line: 0, rope_posts: 0 };
