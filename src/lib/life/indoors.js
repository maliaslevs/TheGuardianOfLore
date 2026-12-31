import { ACTS } from './acts';

// Who is inside a building of a town, in which of its rooms, and at which piece of furniture. The town's own life (life.js) only
// says that somebody is in there and what they are at; this finds the place for it, always the same as long as they are at the same.
//   house: { rooms: [{ id, f: its floor, name, open, size (m²), to: [{ id: the next room, via }], out: via | null, pieces: [{ id, q, do, how, x, z, w, d }] }] }
//     do, how: what the piece is for (see room/use/uses.js) · via: the door or stairs one goes by
//   → a place: { room, piece: its id or '', n: which place on it, how: 'sit' | 'lie' | 'stand' }
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) - (Math.max(a.w, a.d) + Math.max(b.w, b.d)) / 2;
const TABLE = /table|desk|counter|^bar$|bureau/, NO_SEAT = new Set(['loo', 'row', 'ride', 'bike', 'drive']), NO_BED = new Set(['bath', 'scan']);
const isSeat = (q) => q.do === 'sit' && !NO_SEAT.has(q.how), isBed = (q) => q.do === 'lie' && !NO_BED.has(q.how), isTable = (q) => TABLE.test(q.q);
// how many can be at a piece at once
export const placesAt = (q, how) => (how === 'lie' ? (Math.min(q.w, q.d) >= 1.25 ? 2 : 1) : how === 'sit' ? Math.max(1, Math.min(4, Math.floor(Math.max(q.w, q.d) / 0.62))) : Math.max(1, Math.min(4, Math.floor(Math.max(q.w, q.d) / 0.75))));

// what somebody looks for, the best first: [how, whether a piece will do]
const by = (d, ...hows) => (q) => q.do === d && (!hows.length || hows.includes(q.how)), named = (re) => (q) => re.test(q.q);
const soft = (q) => isSeat(q) && /sofa|armchair|wing|cushion|egg_chair|settle|chaise|divan/.test(q.q), atTable = (q, room) => isSeat(q) && room.pieces.some((t) => isTable(t) && near(q, t) < 0.75), food = (q) => q.do === 'eat' || q.do === 'stir' || by('open', 'food')(q);
const TRADE = {
  innkeeper: [['stand', named(/^bar$|tap_bar|inn_desk|counter|barrel|ale_rack/)], ['stand', by('drink')], ['stand', food]],
  baker: [['stand', named(/oven|bakery|cake_counter|coffee_counter|kneading/)], ['stand', by('work', 'knead')], ['stand', food], ['stand', by('warm')], ['stand', isTable]],
  cheesemaker: [['stand', named(/dairy|churn|cheese/)], ['stand', by('work', 'churn')], ['stand', food], ['stand', isTable]],
  smith: [['stand', by('work', 'strike')], ['stand', named(/forge|anvil|workbench|carpenter_bench|cobbler_bench|jeweller_bench/)], ['stand', by('take', 'hammer', 'fork')], ['stand', isTable]],
  weaver: [['stand', by('work', 'weave')], ['stand', by('turn', 'x')], ['stand', named(/loom|spinning|sewing_machine|cloth/)], ['sit', atTable]],
  healer: [['stand', by('open', 'herbs', 'potions')], ['stand', by('stir')], ['stand', named(/herb|potion|lab|exam_couch|medicine/)], ['stand', isTable]],
  priest: [['stand', by('pray')], ['stand', named(/altar|lectern/)], ['stand', by('work', 'read')]],
  scholar: [['sit', (q, room) => isSeat(q) && room.pieces.some((t) => /desk|table/.test(t.q) && near(q, t) < 0.75)], ['stand', by('work', 'write', 'read')], ['stand', by('take', 'book', 'scroll')]],
  merchant: [['stand', named(/shop_counter|teller|counter|jewel_case|stall|cart/)], ['stand', by('open', 'coins', 'jars')], ['stand', isTable]],
  ruler: [['sit', (q) => isSeat(q) && q.how === 'grand'], ['sit', isSeat]],
};
const ANY = [['sit', isSeat], ['stand', isTable]];
export function wantsOf(p) {
  const k = p.act?.k; if (k === 'sleep') return [['lie', isBed], ['sit', soft], ['sit', isSeat], ['lie', null]];
  if (k === 'eat') return [['sit', atTable], ['sit', isSeat], ['stand', isTable], ['stand', food]]; if (k === 'tavern') return [['sit', atTable], ['sit', isSeat], ['stand', by('drink')], ...ANY];
  if (k === 'read') return [['sit', soft], ['sit', isSeat], ['stand', by('take', 'book')]]; if (k === 'pray') return [['sit', named(/pew/)], ['stand', by('pray')], ['sit', isSeat]];
  if (k === 'work') return [...(TRADE[p.act.craft || p.job] || []), ['stand', by('work')], ['stand', isTable], ...ANY]; return ANY;
}

// the people who are in the building just now · site: its id among the town's places
export const insiders = (life, site) => (life?.people || []).filter((p) => p.act?.there && p.act.in && p.act.site === site && (ACTS[p.act.k].in || p.act.k === 'work'));
// what they are at, in letters: they keep their place as long as it stays the same
export const aimOf = (p) => `${p.act.k}|${p.act.craft || (p.act.k === 'work' ? p.job : '')}`;

// Everybody's place. was: Map(id → { aim, ...place }) from before · taken: [piece…] that nobody may use now → Map, the same way
export function placeAll(house, people, was = new Map(), taken = new Set()) {
  const out = new Map(), used = new Map(), key = (l) => `${l.room}|${l.piece}|${l.n}`, free = (l) => !l.piece || (!used.has(key(l)) && !taken.has(l.piece)), byRoom = new Map(house.rooms.map((r) => [r.id, r])), stands = (l) => { const r = byRoom.get(l.room); return !!r && (!l.piece || r.pieces.some((q) => q.id === l.piece)); };
  const put = (p, l) => { const at = { aim: aimOf(p), room: l.room, piece: l.piece, n: l.n, how: l.how }; out.set(p.id, at); if (at.piece) used.set(key(at), p.id); };
  if (!house.rooms.length) return out; for (const p of people) { const l = was.get(p.id); if (l && l.aim === aimOf(p) && stands(l) && free(l)) put(p, l); }
  const crowd = (id) => [...out.values()].filter((l) => l.room === id).length, wide = house.rooms.filter((r) => !r.open), all = wide.length ? wide : house.rooms, social = (p) => ['tavern', 'visit', 'eat', 'pray'].includes(p.act.k);
  for (const p of people) {
    if (out.has(p.id)) continue; let best = null; const before = was.get(p.id)?.room, wants = wantsOf(p);
    wants.some(([how, fits], rank) => {
      if (!fits) { const r = all.reduce((a, b) => (b.size > a.size ? b : a)); best = { room: r.id, piece: '', n: crowd(r.id), how }; return true; } let top = -Infinity;
      for (const r of house.rooms) for (const q of r.pieces) { if (taken.has(q.id) || !fits(q, r)) continue; const most = placesAt(q, how); for (let n = 0; n < most; n++) { const l = { room: r.id, piece: q.id, n, how }; if (used.has(key(l))) continue; const score = (r.id === before ? 1.5 : 0) + (r.open ? -2 : 0) - n * 0.1 + (social(p) ? Math.min(4, crowd(r.id)) : -crowd(r.id) * 0.4) - rank; if (score > top) { top = score; best = l; } break; } }
      return !!best;
    });
    // nothing for it stands anywhere: about the largest room, or with the others
    if (!best) { const r = all.reduce((a, b) => (b.size + (social(p) ? crowd(b.id) * 6 : 0) > a.size + (social(p) ? crowd(a.id) * 6 : 0) ? b : a)); best = { room: r.id, piece: '', n: crowd(r.id), how: 'stand' }; } put(p, best);
  } return out;
}

// By which door or stairs one goes from one room towards another ('' : out of the building) → the way itself, { via, x, z, nx, nz } in the room it is gone from, or null when there is none
export function wayTo(house, from, to) {
  const byRoom = new Map(house.rooms.map((r) => [r.id, r])), start = byRoom.get(from); if (!start || from === to) return null; if (to === '' && start.out) return start.out;
  const seen = new Set([from]), list = start.to.map((e) => [e.id, e]); for (const [id, via] of list) { if (seen.has(id)) continue; seen.add(id); const r = byRoom.get(id); if (!r) continue; if (to === '' ? r.out : id === to) return via; r.to.forEach((e) => { if (!seen.has(e.id)) list.push([e.id, via]); }); } return null;
}
