import { FARMING } from '@/lib/farming';
import { inUnits } from './goods';

// The fields of a town: ploughed, sown, watered, weeded and brought in by whoever works them.
//   a field: { id, x, y (its middle, metres on the town's map), w, d (metres), crop (what grows or grew here), plan (what to sow; '' = the farmers choose),
//     state: 'bare' | 'ploughed' | 'sown', grown 0–1, water 0–1, weeds 0–1, soil 0–1, job (the task being done), done 0–1 (of that task), over (days it has stood ripe) }
// Days are the planet's. `pace`: how many times faster than life things grow (see PACES in life.js).
export const FIELD = { w: 12, d: 9 };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const isTree = (crop) => /tree$/.test(crop || '');
export const newField = (id, x, y, plan = '') => ({ id, x, y, ...FIELD, crop: '', plan, state: 'bare', grown: 0, water: 0.5, weeds: 0, soil: 0.7, job: '', done: 0, over: 0 });
export const NAMES = { wheat: 'wheat', barley: 'barley', maize: 'maize', rice: 'rice', grapevine: 'grapes', hops: 'hops', cotton: 'cotton', cabbages: 'cabbages', pumpkins: 'pumpkins', tomatoes: 'tomatoes', carrots: 'carrots', strawberries: 'strawberries', beans: 'beans', tea: 'tea', sugarcane: 'sugar cane', flax: 'flax', mandrakes: 'mandrakes', moonwheat: 'moon wheat', beanstalk: 'giant beans', appletree: 'apples', orangetree: 'oranges', lemontree: 'lemons', cherrytree: 'cherries' };

// What is picked by the piece is counted in baskets once it is in the store: so many go into one.
const BASKET = { beans: 60, strawberries: 40, tomatoes: 12, carrots: 12, cobs: 6, apples: 15, oranges: 15, lemons: 15, cherries: 120 };
export const amount = (what, n) => { const v = n.toLocaleString('en-US'); return inUnits(what, n) || (what === 'eggs' ? `${v} egg${n === 1 ? '' : 's'}` : BASKET[what] ? `${v} basket${n === 1 ? '' : 's'} of ${what}` : what === 'milk' ? `${v} litre${n === 1 ? '' : 's'} of milk` : ['grain', 'straw', 'wool', 'cotton', 'hops', 'tea leaves', 'moon grain', 'grapes'].includes(what) ? `${v} kg of ${what}` : `${v} ${what}`); };
export const perM2 = (crop) => FARMING[crop].gives[1] / (BASKET[FARMING[crop].gives[0]] || 1);

// Which seasons of sowing a season of the planet's own counts as; null: a planet without seasons, where anything can be sown at any time
const SOWS = { spring: ['spring'], rains: ['spring'], summer: ['summer'], autumn: ['autumn'], winter: ['winter'], dry: [], ash: [], dark: [] };
export const canSow = (crop, season) => { const f = FARMING[crop], s = SOWS[season]; return !!f && (!s || f.sow.length > 3 || f.sow.some((q) => s.includes(q))); };
// how well things grow in a season
const GROWS = { spring: 1, rains: 1.1, summer: 1, autumn: 0.8, winter: 0.15, dry: 0.55, ash: 0.2, dark: 0.15 };
export const growsIn = (crop, season) => (FARMING[crop]?.sow.length > 3 ? 1 : GROWS[season] ?? 1);

// Left to themselves, farmers sow what the season allows and the store has least of.
const USUAL = ['wheat', 'cabbages', 'carrots', 'barley', 'beans', 'pumpkins', 'tomatoes', 'maize', 'flax'];
export function choose(fields, store, season) {
  const may = USUAL.filter((c) => canSow(c, season)); if (!may.length) return ''; const has = (c) => (store[FARMING[c].gives[0]] || 0) / (perM2(c) * 100) + fields.filter((f) => f.crop === c && f.state === 'sown').length * 0.8;
  return may.reduce((a, b) => (has(b) < has(a) - 1e-9 ? b : a));
}
const sowNext = (f, fields, store, season) => { const c = f.plan || choose(fields, store, season); return c && canSow(c, season) ? c : ''; };

// ── the work ── hours: how long one person needs for a field of 100 m²
export const TASKS = {
  harvest: { name: 'Bringing in the harvest', hours: 4, icon: '🌾', pose: 'reap' }, sow: { name: 'Sowing', hours: 2.5, icon: '🌱', pose: 'sow' }, water: { name: 'Watering', hours: 1.4, icon: '💧', pose: 'pour' },
  plough: { name: 'Ploughing', hours: 3.5, icon: '🟫', pose: 'hoe' }, weed: { name: 'Weeding', hours: 1.8, icon: '🌿', pose: 'hoe' },
};
const taskOf = (f, fields, store, season) => {
  if (f.state === 'sown') { if (f.grown >= 1) return ['harvest', 1]; if (f.water < 0.4) return ['water', 0.8 + (0.4 - f.water)]; if (f.weeds > 0.45) return ['weed', 0.4 + f.weeds * 0.4]; return null; }
  if (!sowNext(f, fields, store, season)) return null; return f.state === 'ploughed' ? ['sow', 0.85] : ['plough', 0.7];
};
// → [{ kind, id, want }] the most pressing first
export const farmTasks = (life, env) => life.fields.map((f) => { const t = taskOf(f, life.fields, life.store, env.season); return t && { kind: t[0], id: f.id, want: t[1] }; }).filter(Boolean).sort((a, b) => b.want - a.want);
// Somebody works for some hours. → { finished: the task, crop, got: [what, how much] } once it is done, or null
export function workField(life, id, kind, hours, env) {
  const f = life.fields.find((q) => q.id === id); if (!f) return null; const now = taskOf(f, life.fields, life.store, env.season); if (now?.[0] !== kind) return { finished: null, over: true };
  if (f.job !== kind) { f.job = kind; f.done = 0; } const horse = kind === 'plough' && life.beasts.some((b) => b.k === 'horse' && b.well > 0.4) ? 1.7 : 1;
  f.done += (hours * horse) / (TASKS[kind].hours * ((f.w * f.d) / 100)); if (f.done < 1) return null; f.job = ''; f.done = 0; const out = { finished: kind, crop: f.crop };
  if (kind === 'plough') { f.state = 'ploughed'; f.weeds = 0; }
  else if (kind === 'sow') { f.crop = out.crop = sowNext(f, life.fields, life.store, env.season); f.state = 'sown'; f.grown = 0; f.over = 0; f.weeds = 0; f.water = Math.max(f.water, 0.5); }
  else if (kind === 'water') f.water = 1; else if (kind === 'weed') f.weeds = 0;
  else {
    const F = FARMING[f.crop], m2 = f.w * f.d, trees = isTree(f.crop), much = perM2(f.crop) * (trees ? Math.max(1, Math.floor(f.w / 4) * Math.floor(f.d / 4)) : m2) * (0.5 + 0.5 * f.soil) * clamp(1 - f.over * 0.04, 0.35), got = Math.max(1, Math.round(much));
    out.got = [F.gives[0], got]; life.store[F.gives[0]] = (life.store[F.gives[0]] || 0) + got; if (F.gives[0] === 'grain') life.store.straw = (life.store.straw || 0) + Math.round(m2 / 4);
    f.soil = clamp(f.soil - 0.08, 0.2); f.over = 0; if (F.again) f.grown = 0.45; else { f.state = 'bare'; f.grown = 0; }
  }
  return out;
}
// What a field does by itself in some days. year: how long the planet's year is
export function growField(f, days, env, pace = 1) {
  const F = FARMING[f.crop], sown = f.state === 'sown' && F; f.soil = clamp(f.soil + days * 0.002 * pace * (sown ? 0 : 1)); if (!sown) return;
  f.water = clamp(f.water + days * ((env.rain || 0) * 0.9 - 0.13 - 0.05 * F.thirst)); if (f.grown >= 1) { f.over += days * Math.min(pace, 3); return; }
  f.weeds = clamp(f.weeds + days * 0.09); const care = clamp(0.65 * Math.min(1, f.water / 0.35) + 0.35 * (1 - f.weeds)), long = Math.max(1, (F.days * (env.year || 365)) / 365);
  f.grown = clamp(f.grown + ((days * pace) / long) * (0.4 + 0.6 * care) * growsIn(f.crop, env.season));
}
export const fieldWords = (f) => (f.state === 'bare' ? 'Bare earth' : f.state === 'ploughed' ? 'Ploughed, ready to sow' : f.grown >= 1 ? `Ripe ${NAMES[f.crop]}` : `${NAMES[f.crop][0].toUpperCase()}${NAMES[f.crop].slice(1)}, ${Math.round(f.grown * 100)}% grown`);
