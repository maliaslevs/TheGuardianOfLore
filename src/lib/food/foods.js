import { FARMING, OWN } from '@/lib/farming';
import { BASKET, NAMES, isTree, perM2 } from '@/lib/life/farm';
import { FOODS } from '@/lib/life/goods';
import { groupOf } from './ownCrops';

// Food as a cook sees it: what each is, and which of it is meant by the words of a recipe.
const GROUP = { fruit: ['apples', 'oranges', 'lemons', 'cherries', 'grapes', 'strawberries'], veg: ['cabbages', 'carrots', 'tomatoes', 'beans', 'pumpkins', 'cobs', 'giant beans', 'potatoes'], grain: ['grain', 'moon grain'] };
const ICON = { apples: '🍎', oranges: '🍊', lemons: '🍋', cherries: '🍒', grapes: '🍇', strawberries: '🍓', cabbages: '🥬', carrots: '🥕', tomatoes: '🍅', beans: '🫘', 'giant beans': '🫘', pumpkins: '🎃', cobs: '🌽', grain: '🌾', 'moon grain': '🌾', eggs: '🥚', milk: '🥛', fish: '🐟', bread: '🍞', 'tea leaves': '🍃', ale: '🍺', canes: '🎋', hops: '🌿', 'mandrake roots': '🌱', meals: '🍲', potatoes: '🥔', cheese: '🧀', honey: '🍯', wine: '🍷', cider: '🍏' };
export const kindOf = (good) => Object.keys(GROUP).find((k) => GROUP[k].includes(good)) || groupOf(good);
export const iconOf = (good) => (Object.hasOwn(ICON, good) ? ICON[good] : { fruit: '🍈', veg: '🥬', grain: '🌾', herb: '🌿' }[groupOf(good)] || '🧺');
// (what can be cooked with, though nobody would eat it as it is)
const ALSO = new Set(['tea leaves', 'canes', 'lemons', 'mandrake roots', 'hops', 'wine', 'cider']);
export const isFood = (good) => (Object.hasOwn(FOODS, good) && FOODS[good] > 0) || ALSO.has(good);
export const edible = (good) => Object.hasOwn(FOODS, good) && FOODS[good] > 0;
export const goodness = (good) => (Object.hasOwn(FOODS, good) ? FOODS[good] : 0.3);

// ── words ──
const one = (w) => (w.length < 4 || /ss$/.test(w) ? w : /ies$/.test(w) ? `${w.slice(0, -3)}y` : /oes$/.test(w) ? w.slice(0, -2) : /(ch|sh|x|z)es$/.test(w) ? w.slice(0, -2) : w.replace(/s$/, ''));
const split = (s) => String(s || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(one);
const MEANS = { flour: 'grain', wheat: 'grain', barley: 'grain', rice: 'grain', oat: 'grain', corn: 'cobs', maize: 'cobs', sweetcorn: 'cobs', sugar: 'canes', butter: 'milk', cream: 'milk', yogurt: 'milk', yoghurt: 'milk', cod: 'fish', salmon: 'fish', herring: 'fish', trout: 'fish', beer: 'ale', mandrake: 'mandrake roots', tea: 'tea leaves' };
const NOT = [/\bcoconut milk\b/i, /\brice wine\b/i, /\bpeanut butter\b/i, /\beggplants?\b/i, /\bfish sauce\b/i];
export const singular = (good) => ({ cobs: 'corn', canes: 'sugar cane', 'tea leaves': 'tea', beans: 'bean', grain: 'grain' })[good] || split(good).join(' ');
export const goods = () => [...new Set([...Object.values(FARMING).map((f) => f.gives[0]), 'eggs', 'milk', 'fish', 'bread', 'ale', 'cheese', 'honey', 'wine', 'cider'])].filter(isFood);
// what a line of a recipe asks for → the name of a good, or '' for what every kitchen has in its cupboard (salt, water, oil…)
export function goodIn(text) {
  if (NOT.some((r) => r.test(text))) return ''; const w = split(text), has = new Set(w); let best = '', most = 0;
  for (const g of goods()) { const q = split(g); if (q.length > most && q.every((x) => has.has(x))) { best = g; most = q.length; } } if (best) return best;
  const m = w.find((x) => Object.hasOwn(MEANS, x)); return m ? MEANS[m] : '';
}
// how much of it: "2 baskets", "500 g", "3" → in the units things are stored in
export function howMuch(quantity, good) {
  const q = String(quantity ?? '').trim().toLowerCase(), m = /^(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(q); if (!m) return 1; const n = parseFloat(m[1].replace(',', '.')), unit = m[2];
  if (/^(baskets?|loaf|loaves|jugs?|lit(re|er)s?|kg|kilos?)\b/.test(unit)) return Math.max(1, Math.min(99, Math.ceil(n))); if (unit && split(unit).join(' ') !== split(good).join(' ')) return 1; return Math.max(1, Math.min(99, Math.ceil(n / (BASKET[good] || 1))));
}

// ── plants in a room ── what can be gathered from one, in the units of the pantry
const PLANTS = { fruit_tree: 'appletree', veg_patch: 'carrots' };
export const cropOf = (it) => { if (it?.k === 'model') { const k = `own:${it.m}`; return OWN.has(k) ? k : ''; } if (it?.k !== 'plan') return ''; const q = Object.hasOwn(PLANTS, it.q) ? PLANTS[it.q] : /^t_/.test(it.q) ? it.q.slice(2) : ''; return Object.hasOwn(FARMING, q) ? q : ''; };
export const PACE = 10; // plants in rooms grow as fast as a town's fields do, unless somebody changed those
export function yieldOf(crop) { const F = FARMING[crop], own = OWN.get(crop), [good] = F.gives; if (own) return [good, Math.max(1, Math.round(own.many / (BASKET[good] || 1)))]; return [good, Math.max(1, Math.min(6, Math.round(perM2(crop) * (isTree(crop) ? 1 : 3))))]; }
export const regrows = (crop) => { const F = FARMING[crop], own = OWN.get(crop); return own?.what === 'food' ? 1 : Math.max(1, Math.round((F.days * (F.again ? 0.55 : 1)) / PACE)); };
export const HOW = (crop) => OWN.get(crop)?.how || (isTree(crop) ? 'pick' : ['carrots', 'mandrakes', 'potatoes'].includes(crop) ? 'dig' : ['wheat', 'barley', 'rice', 'moonwheat', 'cabbages', 'pumpkins', 'sugarcane', 'flax', 'clover'].includes(crop) ? 'cut' : 'pick');
export const cropName = (crop) => NAMES[crop] || FARMING[crop]?.gives[0] || 'it';
