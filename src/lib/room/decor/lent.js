import { ROOM_PIECES } from './roomPieces';

// The furniture every kind of room can lend to the others: what it is called,
// how it stands, what it opens at home and about how big it is.
const index = new Map();
for (const [from, list] of Object.entries(ROOM_PIECES)) for (const [q, name, put, back, opens, size, again] of list) index.set(`${from} ${q}`, { from, q, name, put, back: !!back, opens, size, again: !!again });
export const lentPiece = (from, q) => index.get(`${from} ${q}`) || null;
// its picture, in the colours it has at home (public/lent, made by .maptest/bakelent.js; a piece without one is drawn when it is looked at)
export const lentPicture = (x) => `/lent/${x.from.replace('/', '-')}/${x.q}.webp`;
// one of each kind of piece (again: there is another just like it)
export const lentBy = (theme) => [...index.values()].filter((x) => x.from.startsWith(`${theme}/`) && !x.again);
