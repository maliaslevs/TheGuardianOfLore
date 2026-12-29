import { BLOOMS, FARMING, OWN } from '@/lib/farming';
import { BASKET, NAMES } from '@/lib/life/farm';
import { FOODS } from '@/lib/life/goods';

// What an uploaded 3D model grows and gives, as its owner set it up: kept on the model (CharacterAsset.grows, JSON).
//   { what: a key of WHATS, name: what one gets, when there are several, how: a key of HOWS, many: from one plant, days: until it is ripe, sow: [seasons], thirst 0–3, again: it goes on giving,
//     eat: a key of EATS ('' = not food), size: of one of them (cm), hue: its colour, tall: how high the plant stands (m), fruit: the id of another upload that is what falls or is picked ('' = a simple shape) }
// Once learned, such a crop is one like all the others: farming.js, life/farm.js and life/goods.js know it by its key.
export const WHATS = {
  tree: { name: 'Fruit tree', about: 'Stands for years and gives fruit again and again', how: 'drop', many: 60, days: 150, again: true, eat: 'fruit', size: 8, tall: 4, thirst: 1 },
  bush: { name: 'Bush', about: 'Berries, or anything else picked from a low plant', how: 'pick', many: 60, days: 75, again: true, eat: 'fruit', size: 2, tall: 1.2, thirst: 1 },
  vine: { name: 'Vine', about: 'Climbs, and is picked from', how: 'pick', many: 12, days: 100, again: true, eat: 'fruit', size: 6, tall: 1.7, thirst: 2 },
  root: { name: 'Root vegetable', about: 'Grows in the earth and is dug up', how: 'dig', many: 1, days: 75, again: false, eat: 'veg', size: 12, tall: 0.4, thirst: 1 },
  crop: { name: 'Vegetable or grain in rows', about: 'Stands above the ground and is cut', how: 'cut', many: 1, days: 90, again: false, eat: 'veg', size: 15, tall: 0.6, thirst: 1 },
  food: { name: 'A fruit or vegetable by itself', about: 'Something to take and eat, or what another plant of yours gives', how: 'pick', many: 1, days: 1, again: true, eat: 'fruit', size: 8, tall: 0.1, thirst: 0 },
};
export const HOWS = { drop: 'Falls to the ground when it is ripe', pick: 'Is picked from the plant', dig: 'Is pulled up out of the earth', cut: 'Is cut' };
export const DOING = { drop: 'gather', pick: 'pick', dig: 'dig up', cut: 'cut' };
export const EATS = { fruit: ['Fruit', 0.8], veg: ['Vegetable', 0.8], grain: ['Grain or flour', 0.6], herb: ['Herb or spice', 0.2], '': ['Not food', 0] };
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const PER_M2 = { bush: 0.6, vine: 0.9, root: 7, crop: 4, food: 1 }; // (how many plants stand on a square metre; trees are counted one by one)

const num = (v, a, b, d) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Math.max(a, Math.min(b, Number(v))) : d);
const words = (s) => { const t = String(s || '').replace(/[<>{}]/g, '').trim().slice(0, 40); return t in {} ? `${t} fruit` : t; };
export const several = (s) => { const t = words(s); return !t || /s$/i.test(t) ? t : /(x|ch|sh|z)$/i.test(t) ? `${t}es` : /[^aeiou]y$/i.test(t) ? `${t.slice(0, -1)}ies` : `${t}s`; };
// The usual for one kind of plant, and what was set, made sound
export function soundGrows(g, called = '') {
  if (!g || !Object.hasOwn(WHATS, g.what)) return null; const W = WHATS[g.what], sow = Array.isArray(g.sow) ? SEASONS.filter((s) => g.sow.includes(s)) : [];
  return { what: g.what, name: (words(g.name) || several(String(called || '').replace(/\s+(tree|bush|shrub|vine|plant)s?$/i, '')) || 'fruits').toLowerCase(), how: Object.hasOwn(HOWS, g.how) ? g.how : W.how, many: Math.round(num(g.many, 1, 2000, W.many)), days: Math.round(num(g.days, 1, 2000, W.days)), sow: sow.length ? sow : ['spring'], thirst: num(g.thirst, 0, 3, W.thirst), again: typeof g.again === 'boolean' ? g.again : W.again, eat: typeof g.eat === 'string' && Object.hasOwn(EATS, g.eat) ? g.eat : W.eat, size: num(g.size, 0.5, 100, W.size), hue: /^#[0-9a-f]{6}$/i.test(g.hue) ? g.hue : '#d9772b', tall: num(g.tall, 0.05, 40, W.tall), fruit: /^[\w-]{1,64}$/.test(g.fruit || '') ? g.fruit : '' };
}
export function growsOf(asset) { if (!asset?.grows) return null; try { return soundGrows(JSON.parse(asset.grows), asset.name); } catch { return null; } }
export const usualFor = (what, asset) => soundGrows({ what, tall: undefined }, asset?.name);

export const ownKey = (id) => `own:${id}`, isOwnCrop = (k) => typeof k === 'string' && k.startsWith('own:'), assetOf = (k) => k.slice(4);
const basket = (cm) => (cm <= 2.5 ? 120 : cm <= 4 ? 40 : cm <= 9 ? 15 : cm <= 14 ? 8 : 1);
const came = new Set(Object.keys(FOODS)), sizes = new Set(Object.keys(BASKET)), groups = new Map(); // (what comes with the app stays as it is, whatever somebody calls theirs)
export const groupOf = (good) => groups.get(good) || '';

// From here on the crop is known · sure: it comes from the model itself (what a town remembers of it doesn't count any more then)
export function learn(key, facts, sure = false) {
  const g = soundGrows(facts), had = OWN.get(key); if (!g || (had?.sure && !sure)) return had || null;
  const much = g.what === 'tree' ? g.many : g.many * PER_M2[g.what]; FARMING[key] = { days: g.days, sow: g.sow, gives: [g.name, much], thirst: g.thirst, again: g.again }; NAMES[key] = g.name; OWN.set(key, { ...g, sure }); if (g.eat === 'fruit' && g.what !== 'food') BLOOMS.add(key); else BLOOMS.delete(key);
  if (!came.has(g.name)) { if (g.eat) FOODS[g.name] = EATS[g.eat][1]; else delete FOODS[g.name]; if (g.eat) groups.set(g.name, g.eat); else groups.delete(g.name); }
  if (!sizes.has(g.name)) { const n = basket(g.size); if (n > 1) BASKET[g.name] = n; else delete BASKET[g.name]; } return OWN.get(key);
}
// all that somebody has uploaded and set up → [[key, facts, model]…] of what can be planted
export function learnAll(assets) { const out = []; for (const a of assets) { const g = growsOf(a); if (!g) continue; const k = ownKey(a.id); learn(k, g, true); if (g.what !== 'food' && !a.archived) out.push([k, g, a]); } return out; }
export const factsOf = (key) => { const o = OWN.get(key); if (!o) return null; const { sure: _, ...g } = o; return g; };
// what is to be sown in a field next: a town keeps the facts of a crop of somebody's own
export function planField(life, f, crop) { f.plan = crop; const g = isOwnCrop(crop) && factsOf(crop); if (g) life.kinds = { ...life.kinds, [crop]: g }; }
