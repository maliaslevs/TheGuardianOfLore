import { amount } from '@/lib/life/farm';
import { kindInfo, parseIngredients } from '@/lib/recipeKinds';
import { goodIn, goodness, howMuch, iconOf, isFood, kindOf, singular } from './foods';

// Cooking: what can be made out of what is in the pantry (and in the town's stores).
//   a dish to make: { id, name, icon, way, serves, needs: [{ good, n } or { any: 'fruit' | 'veg' | 'grain', n }], cupboard: [what else is in it], own: written by the user, text }
export const WAYS = { boil: ['Boil', 'Simmering in the pot'], bake: ['Bake', 'Baking in the oven'], fry: ['Fry', 'Sizzling in the pan'], roast: ['Roast', 'Roasting over the fire'], raw: ['Leave raw', 'Mixing it in a bowl'] };
const G = (good, n = 1) => ({ good, n }), ANY = (any, n = 1) => ({ any, n });
export const SIMPLE = [
  { id: 'bread', name: 'Bread', icon: '🍞', way: 'bake', serves: 6, needs: [ANY('grain', 3)] }, { id: 'porridge', name: 'Porridge', icon: '🥣', way: 'boil', serves: 2, needs: [ANY('grain'), G('milk')] },
  { id: 'pie', name: '{} pie', icon: '🥧', way: 'bake', serves: 6, needs: [ANY('fruit'), ANY('grain')] }, { id: 'jam', name: '{} jam', icon: '🫙', way: 'boil', serves: 8, needs: [ANY('fruit', 2)] },
  { id: 'fruitsalad', name: 'Fruit salad', icon: '🍇', way: 'raw', serves: 4, needs: [ANY('fruit'), ANY('fruit')] }, { id: 'juice', name: '{} juice', icon: '🧃', way: 'raw', serves: 4, needs: [ANY('fruit')] },
  { id: 'soup', name: 'Vegetable soup', icon: '🍲', way: 'boil', serves: 4, needs: [ANY('veg'), ANY('veg')] }, { id: 'roast', name: 'Roast {}', icon: '🍠', way: 'roast', serves: 2, needs: [ANY('veg')] },
  { id: 'fishstew', name: 'Fish stew', icon: '🍲', way: 'boil', serves: 4, needs: [G('fish', 2), ANY('veg')] }, { id: 'grilledfish', name: 'Grilled fish', icon: '🐟', way: 'fry', serves: 1, needs: [G('fish')] },
  { id: 'omelette', name: 'Omelette', icon: '🍳', way: 'fry', serves: 2, needs: [G('eggs', 3)] }, { id: 'cheesypotatoes', name: 'Potatoes with cheese', icon: '🥔', way: 'bake', serves: 4, needs: [G('potatoes'), G('cheese')] }, { id: 'pancakes', name: 'Pancakes', icon: '🥞', way: 'fry', serves: 4, needs: [ANY('grain'), G('eggs', 2), G('milk')] }, { id: 'tea', name: 'A pot of tea', icon: '🫖', way: 'boil', serves: 4, needs: [G('tea leaves')] },
];
const wayIn = (text) => (/\b(bake|baked|oven)\b/i.test(text) ? 'bake' : /\b(fry|fried|pan)\b/i.test(text) ? 'fry' : /\b(roast|grill|spit|embers)/i.test(text) ? 'roast' : /\b(boil|simmer|stew|soup|brew|pot|cook)/i.test(text) ? 'boil' : 'raw');
const servesIn = (s) => { const m = /\d+/.exec(String(s || '')); return m ? Math.max(1, Math.min(40, +m[0])) : 4; };
// a recipe the user wrote: a record of Recipe, or a lore card of the kind "Food recipe"
export function written(r) {
  const card = !!r.category, rows = parseIngredients(r.ingredients), needs = new Map(), cupboard = []; for (const q of rows) { const name = String(q?.name || '').trim(); if (!name) continue; const good = goodIn(name); if (good) needs.set(good, (needs.get(good) || 0) + howMuch(q.quantity, good)); else cupboard.push(name); }
  const text = String(r.instructions || r.preparation || r.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return { id: `r:${r.id}`, name: r.name || r.title || 'A dish', icon: r.icon || (card ? '🍽️' : kindInfo(r.kind).icon), way: wayIn(`${text} ${r.name || r.title}`), serves: servesIn(r.yield_amount || r.serves), needs: [...needs].map(([good, n]) => ({ good, n })), cupboard, own: true, text };
}

// have: { good: how much there is } · chosen: { index of the need: a good } what was picked for "any fruit"
//   → { slots: [{ need, good, n, ok, from: [goods to choose from] }], ready }
export function lay(dish, have, chosen = {}) {
  const left = { ...have }, slots = dish.needs.map((need) => (need.good ? { need, good: need.good, n: need.n, from: [] } : { need, good: '', n: need.n, from: [] })); for (const s of slots) if (s.good) { s.ok = (left[s.good] || 0) >= s.n; left[s.good] = (left[s.good] || 0) - s.n; }
  const taken = new Set(); slots.forEach((s, i) => { if (!s.need.any) return; s.from = Object.keys(have).filter((g) => kindOf(g) === s.need.any && (left[g] || 0) >= s.n).sort((a, b) => left[b] - left[a]); const fresh = s.from.filter((g) => !taken.has(g)), pick = s.from.includes(chosen[i]) ? chosen[i] : fresh[0] || ''; s.good = pick; s.ok = !!pick; if (pick) { left[pick] -= s.n; taken.add(pick); } });
  return { slots, ready: slots.every((s) => s.ok) };
}
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const titled = (dish, slots) => { const main = slots.find((s) => s.need.any && s.need.any !== 'grain')?.good; return cap(dish.name.replace('{}', main ? singular(main) : { pie: 'fruit', jam: 'fruit', juice: 'fruit', roast: 'vegetables' }[dish.id] || 'fruit')); };
const fills = (list, dish) => { const v = list.reduce((n, g) => n + goodness(g), 0) / Math.max(1, list.length); return Math.round(Math.min(1.5, (list.length ? v : 0.6) + 0.25 + 0.08 * Math.min(4, list.length + (dish.cupboard?.length || 0))) * 100) / 100; };
// → { uses: { good: how much }, plate: { n: name, i: icon, left: servings, f: how filling, of } } · there has to be enough of everything (see lay)
export function cook(dish, slots) { const uses = {}; for (const s of slots) uses[s.good] = (uses[s.good] || 0) + s.n; const of = Object.keys(uses); return { uses, plate: { n: titled(dish, slots), i: dish.icon, left: dish.serves, f: fills(of, dish), of } }; }

// Something of one's own: up to five things, and a way to cook them
const LIKE = { boil: (s) => `${s} soup`, bake: (s) => `Baked ${s}`, fry: (s) => `Fried ${s}`, roast: (s) => `Roast ${s}`, raw: (s) => `${s} salad` }, PLATE = { boil: '🍲', bake: '🥧', fry: '🍳', roast: '🍢', raw: '🥗' };
export const nameFor = (list, way) => { const l = list.map(singular), s = l.length > 2 ? `${l[0]}, ${l[1]} and ${l.length > 3 ? 'more' : l[2]}` : l.join(' and '); return s ? cap(LIKE[way](s)) : ''; };
export const invented = (list, way, name) => ({ id: 'own', name: name.trim() || nameFor(list, way), icon: PLATE[way], way, serves: Math.min(8, list.length * 2), needs: list.filter(isFood).map((good) => ({ good, n: 1 })), cupboard: [] });
// the same, as a recipe to keep among the planet's own
export const asRecipe = (dish) => ({ name: dish.name, kind: 'meal', icon: dish.icon, difficulty: 'easy', yield_amount: `Serves ${dish.serves}`, ingredients: JSON.stringify(dish.needs.map(({ good, n }) => { const t = amount(good, n), m = /^([\d,]+(?: (?:baskets?|kg|lit(?:re|er)s?|loaf|loaves|jugs?))?)(?: of)? /.exec(t); return { name: good, quantity: m ? m[1] : String(n), trade_good_id: '' }; })), instructions: { boil: 'Cut everything up, cover it with water and simmer until it is soft.', bake: 'Mix everything and bake it in a hot oven until it is golden.', fry: 'Cut everything up and fry it in a hot pan.', roast: 'Roast it slowly over the fire, turning it now and then.', raw: 'Cut everything up and mix it in a bowl.' }[dish.way] });
export { iconOf };
