import { NAMES, amount } from './farm';
import { KINDS } from './herd';
import { BUILDS, jobName } from './grow';
// What has happened, in words. name(id): whose name · l: a line of life.log
const many = (g) => amount(...g);
const goods = (l) => { const w = (l || []).map(([k, n]) => amount(k, n)); return w.length < 2 ? w[0] || 'nothing' : `${w.slice(0, -1).join(', ')} and ${w.at(-1)}`; }, a = (w) => (/^[aeiou]/i.test(w) ? `an ${w}` : `a ${w}`), whatOf = (l) => (BUILDS[l.h]?.name || 'house').toLowerCase();
const and = (l) => (l.length < 2 ? l[0] || '' : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`), fishes = (l) => and((l || []).map(([k, n]) => (n === 1 ? a(k) : `${n} ${k}`))) || 'nothing';
const LINES = {
  plan: (l) => `The town is going to build ${a(whatOf(l))}.`, built: (l, n) => `${n(l.p)} finished ${l.h === 'home' ? 'a new house' : `the ${whatOf(l)}`}.`, dug: () => 'A new field was marked out.', child: (l, n) => `${n(l.p)} was born to ${n(l.a)} and ${n(l.b)}.`, grew: (l, n) => `${n(l.p)} is grown up now, and works as ${a(jobName(l.j))}.`,
  back: (l, n) => `${l.p ? n(l.p) : 'The merchant'} came back from ${l.w} without a bargain.`, trade: (l, n) => `${l.p ? n(l.p) : 'A merchant'} came back from ${l.w}: sold ${goods(l.s)}, brought ${goods(l.b)}.`, pedlar: (l) => `A pedlar came by: bought ${goods(l.s)}, sold ${goods(l.b)}.`,
  sail: (l, n) => `${l.p ? `${n(l.p)} set sail` : 'The ship set sail'} for ${l.w} with ${l.s?.length ? goods(l.s) : 'coins to spend'}.`, ship: (l) => `The ship is back from ${l.w}: sold ${goods(l.s)}, brought ${goods(l.b)}.`, catch: (l, n) => `${l.p ? n(l.p) : 'The fishing boat'} came in with ${many(l.g)}${l.of?.length ? `: ${and(l.of)}` : ''}.`, angled: (l, n) => `${n(l.p)} went fishing and caught ${fishes(l.of)}.`, gift: (l, n) => `${l.p ? n(l.p) : 'You'} brought the town ${fishes(l.of)}.`,
  came: (l, n) => `${n(l.p)} came to live here.`, friends: (l, n) => `${n(l.p)} and ${n(l.q)} have become friends.`, close: (l, n) => `${n(l.p)} and ${n(l.q)} are now close friends.`, odds: (l, n) => `${n(l.p)} and ${n(l.q)} have fallen out.`,
  sow: (l, n) => `${n(l.p)} sowed a field of ${NAMES[l.c] || 'seeds'}.`, ripe: (l) => `The ${NAMES[l.c] || 'field'} ${/s$/.test(NAMES[l.c] || '') ? 'are' : 'is'} ripe.`, harvest: (l, n) => `${n(l.p)} brought in the ${NAMES[l.c] || 'harvest'}${l.g ? `: ${many(l.g)}` : ''}.`,
  milk: (l, n) => `${n(l.p)} did the milking: ${many(l.g)}.`, shear: (l, n) => `${n(l.p)} sheared the sheep: ${many(l.g)}.`, eggs: (l, n) => `${n(l.p)} gathered ${many(l.g)}.`,
  honey: (l, n) => `${n(l.p)} took the honey: ${many(l.g)}.`, comb: (l, n) => `${n(l.p)} combed the unicorns: ${many(l.g)}.`,
  born: (l) => `${l.n === 1 ? `A ${KINDS[l.k]?.young.toLowerCase()} was` : `${l.n} ${l.k === 'sheep' ? 'lambs' : `${KINDS[l.k]?.young.toLowerCase()}s`.replace('calfs', 'calves')} were`} born.`,
};
export const lineOf = (l, name) => LINES[l.k]?.(l, ['sow', 'harvest', 'milk', 'shear', 'eggs', 'honey', 'comb'].includes(l.k) ? (id) => (id ? name(id) : 'You') : name) || ''; // (without a name: done by whoever sits before the screen)
// the routine of a farm would drown out the rest
export const isNews = (l) => ['came', 'friends', 'close', 'odds', 'born', 'harvest', 'shear', 'honey', 'comb', 'plan', 'built', 'dug', 'child', 'grew', 'back', 'trade', 'pedlar', 'sail', 'ship', 'gift'].includes(l.k);

// The diary keeps to its size: half of it is for what changes the town, the rest for the newest of everything else.
const BIG = new Set(['came', 'born', 'plan', 'built', 'dug', 'child', 'grew', 'back', 'trade', 'pedlar', 'ship']);
export function trimLog(log, most) {
  let over = log.length - most; if (over <= 0) return log; let small = log.filter((l) => !BIG.has(l.k)).length - Math.floor(most / 2), big = log.length - small - Math.floor(most / 2) - Math.ceil(most / 2); small = Math.min(over, Math.max(0, small)); big = over - small;
  return log.filter((l) => { if (BIG.has(l.k) ? big > 0 : small > 0) { if (BIG.has(l.k)) big--; else small--; return false; } return true; });
}
