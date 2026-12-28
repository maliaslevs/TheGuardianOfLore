import { CREATURES, MOVES, readSea } from './creatures';
import { factsOf } from './facts';
import { likely } from './likes';

// Catching and eating what lives in the water: what bites, what can be taken by hand, what is good to eat, and what somebody has in their bag.
// Only facts and chance, nothing drawn: the map (see useFishing.js) and the towns (see lib/life/seafood.js) both go by this.
const { min, max, round } = Math, DANGERS = ['Harmless', 'Low', 'Moderate', 'High', 'Deadly'];
// 0 not good to eat · 1 yes · 2 only when prepared with care; a species card can say so itself (c.food)
export const foodOf = (c) => (Number.isFinite(c?.food) ? c.food : factsOf(c?.id)?.food ?? 1);
export const dangerOf = (c) => max(0, DANGERS.indexOf(factsOf(c?.id)?.danger || 'Harmless'));

// ── on a line ──
const BITES = { fish: 1, tuna: 0.8, eel: 0.6, puff: 0.5, angler: 0.5, ray: 0.3, shark: 0.3, squid: 0.5, octopus: 0.25, crab: 0.25, lobster: 0.2, hermit: 0.04, snail: 0.02, turtle: 0, whale: 0, jelly: 0.03, seahorse: 0, star: 0.03 }, LONGEST = 2.4; // (what is larger breaks the line)
// → who might bite where the water is so deep, and how readily: [[creature, weight]…] · care: how much more readily what is good to eat takes the bait
export function biters(kinds = CREATURES, sea = null, deep = 6, fresh = false, care = 3) {
  const { off } = readSea(sea), l = []; for (const c of kinds) { if (off.includes(c.id) || c.long > LONGEST) continue; const v = likely(c, max(deep, c.homes.includes('open') ? 12 : 2), fresh) * (BITES[c.move] ?? 0.5) * (foodOf(c) ? care : 1) * min(1, c.long * 5 + 0.2) * (c.long > 1 ? 0.35 : 1); if (v > 0) l.push([c, v]); } return l;
}
export const oneOf = (list, r) => { const sum = list.reduce((n, q) => n + q[1], 0); let v = r * sum; for (const q of list) { v -= q[1]; if (v <= 0) return q[0]; } return list.at(-1)?.[0] || null; };
export const lengthOf = (c, r, size = 1) => c.long * size * (0.72 + r * 0.56);
export const waitOf = (r) => 3.5 + r * 8; // seconds until a bite
export const BITE = 2.6; // and how long it holds on

// ── by hand ── → '' when it can be tried, or why not
export function byHand(c, long) { if (c.move === 'whale' || c.move === 'turtle') return 'It would rather swim beside you'; if (dangerOf(c) >= 3) return dangerOf(c) > 3 ? 'Deadly. Keep your hands away' : 'It can hurt you badly. Keep your hands away'; return long > 1.15 ? 'Too large to catch with your hands' : ''; }
export const luckOf = (c, long, frightened) => max(0.15, (MOVES[c.move].walks || ['puff', 'angler', 'snail', 'jelly', 'seahorse'].includes(c.move) ? 0.9 : 0.66) - long * 0.22 - (frightened ? 0.16 : 0));

// ── eating it ── → { ok, words }
export function eatWords(c, name = c?.name || 'it') {
  const f = foodOf(c), d = dangerOf(c); if (f === 1) return { ok: true, words: `You eat the ${name}. ${c?.long > 0.9 ? 'There is enough of it for a feast.' : c?.long < 0.15 ? 'Hardly a mouthful, but a good one.' : 'A good meal.'}` };
  if (f === 2) return { ok: true, words: `You prepare the ${name} with great care, as it must be, and eat it.` }; return { ok: false, words: d >= 3 ? `The ${name} is deadly poisonous. You leave it alone.` : `The ${name} is not good to eat. You put it back in your bag.` };
}

// ── the bag ── what somebody has caught on each planet, and what they have ever caught there
//   { [world id]: { [creature id]: { n: in the bag now, all: ever, big: the longest, metres, name } } }
const own = (bag, w) => (bag && typeof bag === 'object' && bag[w] && typeof bag[w] === 'object' ? bag[w] : {});
export const bagOf = (bag, w) => Object.entries(own(bag, w)).map(([id, q]) => ({ id, n: max(0, q.n || 0), all: max(q.n || 0, q.all || 0), big: q.big || 0, name: q.name || 'Fish' })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
export const inBag = (bag, w) => bagOf(bag, w).reduce((n, q) => n + q.n, 0);
export function bagged(bag, w, { id, name, long }, n = 1) { const all = own(bag, w), q = all[id] || {}; return { ...(bag || {}), [w]: { ...all, [id]: { n: max(0, q.n || 0) + n, all: (q.all || 0) + n, big: round(max(q.big || 0, long || 0) * 1000) / 1000, name } } }; }
export function unbagged(bag, w, id, n = 1) { const all = own(bag, w), q = all[id]; return q ? { ...bag, [w]: { ...all, [id]: { ...q, n: max(0, (q.n || 0) - n) } } } : bag; }

// ── for the towns ── what their fishers bring home: { sea: [[name, weight]…], river: […] }, only what is eaten
export const landings = (kinds, sea) => Object.fromEntries([['sea', false], ['river', true]].map(([k, fresh]) => [k, biters(kinds, sea, 18, fresh).filter(([c]) => foodOf(c) === 1).map(([c, v]) => [c.name, round(v * (c.most > 8 ? 2 : 1) * 1000) / 1000])]));
