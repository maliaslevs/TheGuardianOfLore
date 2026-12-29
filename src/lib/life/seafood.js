import { has, put } from './goods';

// Fish by name: which ones the fish in a town's stores are, and who may go fishing where. What lives in the water round about is
// told by whoever shows the town (keeper.waters, see lib/sea/fishing.js); a town that was never told has simply "fish".
//   life.catch: { 'Atlantic cod': 7, … }, never more than there are fish in store · life.shore: { water: 'sea' | 'river', spots: [[x, y, face]…] }, where one can stand to fish without a dock (see shore.js)
const MOST_KINDS = 30, { max, min, floor, ceil } = Math, all = (life) => Object.values(life.catch || {}).reduce((n, v) => n + v, 0);
export const waterBy = (life) => (life.port ? (life.port.sea === 'sea' ? 'sea' : 'river') : life.shore?.water || 'sea');
// fish were sold or eaten elsewhere: what is named goes down with them, the commonest first
export function squareUp(life) { const l = (life.catch ||= {}); let over = all(life) - floor(has(life, 'fish')); while (over > 0) { const [k, n] = Object.entries(l).sort((a, b) => b[1] - a[1])[0], off = min(over, max(1, ceil(n / 2))); if (n > off) l[k] = n - off; else delete l[k]; over -= off; } return l; }
// n fish have just been put in store: which are they? → [[name, how many]…], or [] when nobody knows
export function named(life, town, n, rnd, water = waterBy(life)) {
  const list = town?.fishes?.()?.[water] || [], got = {}; if (!list.length || n < 1) return []; const sum = list.reduce((q, [, v]) => q + v, 0), kinds = Array.from({ length: min(3, ceil(n / 4)) }, () => { let v = rnd() * sum; return (list.find(([, w]) => (v -= w) <= 0) || list[0])[0]; });
  for (let i = 0; i < n; i++) { const k = kinds[floor(rnd() * kinds.length)]; got[k] = (got[k] || 0) + 1; } const l = (life.catch ||= {}); for (const [k, v] of Object.entries(got)) if (l[k] || Object.keys(l).length < MOST_KINDS) l[k] = (l[k] || 0) + v; squareUp(life); return Object.entries(got).sort((a, b) => b[1] - a[1]);
}
// somebody is about to eat one of the fish: which → its name, or 'fish'
export function dish(life, rnd) { const l = squareUp(life), n = all(life); if (!n || rnd() * max(n, floor(has(life, 'fish'))) > n) return 'fish'; let v = rnd() * n; for (const [k, q] of Object.entries(l)) { v -= q; if (v <= 0) { if (q > 1) l[k] = q - 1; else delete l[k]; return k; } } return 'fish'; }
// somebody brings the town fish of theirs
export function giveFish(life, name, n = 1) { put(life, 'fish', n); const l = (life.catch ||= {}); if (l[name] || Object.keys(l).length < MOST_KINDS) l[name] = (l[name] || 0) + n; }

// ── where to fish from ── a free spot on the dock or on the shore → { at, quay: which one, from 1, face } or null
const spotsOf = (life) => (life.port?.fish?.length ? life.port.fish : life.shore?.spots || []);
export function fishingSpot(p, life, rnd, first = 0) { const all2 = spotsOf(life), taken = life.people.filter((q) => q !== p && q.act?.quay).map((q) => q.act.quay - 1), free = all2.map((_, k) => k).filter((k) => !taken.includes(k)); if (!free.length) return null; const k = free[(first * 3 + floor(rnd() * 2)) % free.length], [x, y, face] = all2[k]; return { at: [x, y], quay: k + 1, face }; }
export const canFish = (life) => spotsOf(life).length > 0;
// the shore is this now: whoever stood where it was looks for something to do anew
export function setShore(life, shore) { const was = JSON.stringify(life.shore || null); life.shore = shore || null; if (life.port?.fish?.length || JSON.stringify(life.shore) === was) return; for (const p of life.people) if (p.act?.quay) { p.act = null; p.path = null; } }
