// Docks, piers and harbours: decks above the water, with berths between them for boats.
// A berth is a room open to the sky whose floor is water; the sea itself lies in it, DECK metres below the boards.
export const DECK = 1.15;
export const isDock = (type) => type === 'dock';
export const isBerth = (type, room) => type === 'dock' && !!room?.open && room?.floor === 'water';
// Decks of these are carried by posts; anything else is solid, like a quay of stone.
export const onPiles = (room) => ['wood', 'barn', 'plate', 'tatami', 'carpet', undefined, null, ''].includes(room?.floor);
// a deck of plain boards, that nobody gave a colour: it goes with the rest of the dock's woodwork
export const ownBoards = (type, room) => type === 'dock' && !!room?.open && !room.floor_color && ['wood', 'barn', undefined, null, ''].includes(room.floor);
// …and a quay of plain stone, with the rest of its stonework
export const ownStone = (type, room) => type === 'dock' && !!room?.open && !room.floor_color && ['stone', 'cobble'].includes(room.floor);
// The rooms of a dock are measured from its boards; the sea lies this much lower in a berth.
export const berthUp = (type, room) => (isBerth(type, room) ? -DECK : 0);

// The edges of its decks: a low beam with mooring posts, or the lip of a quay. Nobody has to choose them, they follow the
// rooms on both sides (`auto` keeps what was given, so an edge that has been changed by hand stays as it is).
export const QUAYS = ['quay', 'quaystone'];
const given = (s) => (s?.dash === 'fence' ? s.fence || '' : s?.dash || 'solid'), LINES = ['solid', 'dashed', 'dotted', 'double'];
const follows = (s) => (s?.auto ? given(s) === s.auto : LINES.includes(given(s)) && !s?.outer && !s?.finish);
export const plainEdge = (type, wall, rooms) => type === 'dock' && rooms.length > 0 && rooms.every((r) => r?.open) && (follows(wall.style) || QUAYS.includes(given(wall.style)));
export function settleDock(floor) {
  const beside = new Map(), byId = new Map(floor.rooms.map((r) => [r.id, r]));
  for (const f of floor._faces?.rooms || []) for (const he of [...f.hes, ...(f.holes || []).flatMap((h) => h.hes)]) { const r = byId.get(f.roomId); if (r) beside.set(he.wall.id, [...(beside.get(he.wall.id) || []), r]); }
  for (const w of floor.walls) {
    const rooms = beside.get(w.id), s = w.style || {}; if (!rooms || !follows(s)) continue;
    if (!rooms.every((r) => r.open)) { if (s.auto) { const { auto: _a, fence: _f, fh: _h, ...rest } = s; w.style = { ...rest, dash: 'solid' }; } continue; } // (a shed has walls)
    const dry = rooms.filter((r) => r.floor !== 'water'), to = !dry.length || (rooms.length > 1 && dry.length === rooms.length && rooms[0] !== rooms[1]) ? 'none' : dry.some((r) => !onPiles(r)) ? 'quaystone' : 'quay'; if (s.auto === to) continue;
    const { fence: _f, fh: _h, ...rest } = s; w.style = to === 'none' ? { ...rest, dash: 'none', auto: to } : { ...rest, dash: 'fence', fence: to, fh: 0, auto: to };
  }
  return floor;
}
