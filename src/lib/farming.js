// What the crops of lib/landscape/crops.js need and give: the facts a farm runs on, for fields on a map now and for days that pass in a world later.
//   days: from sowing (or from winter, for trees and vines) to ripe · sow: the seasons it can be sown in · gives: [what is picked, how much from a square metre or from one tree]
//   thirst: how much water it wants, 0–3 · again: it goes on giving once it is ripe, and need not be sown anew
const C = (days, sow, what, much, thirst = 1, again = false) => ({ days, sow, gives: [what, much], thirst, again }), SPRING = ['spring'], WARM = ['spring', 'summer'], COOL = ['spring', 'autumn'];
export const FARMING = {
  wheat: C(120, COOL, 'grain', 0.5), barley: C(90, SPRING, 'grain', 0.45), maize: C(95, SPRING, 'cobs', 8, 2), rice: C(130, SPRING, 'grain', 0.6, 3), grapevine: C(170, SPRING, 'grapes', 1.2, 1, true), hops: C(120, SPRING, 'hops', 0.3, 2, true),
  cotton: C(160, SPRING, 'cotton', 0.2, 1), cabbages: C(80, COOL, 'cabbages', 3, 2), pumpkins: C(110, SPRING, 'pumpkins', 1.5, 2), tomatoes: C(75, WARM, 'tomatoes', 25, 2, true), carrots: C(70, WARM, 'carrots', 30), strawberries: C(60, SPRING, 'strawberries', 60, 2, true),
  beans: C(60, WARM, 'beans', 90, 2, true), tea: C(50, SPRING, 'tea leaves', 0.3, 2, true), sugarcane: C(300, SPRING, 'canes', 9, 3, true), flax: C(100, SPRING, 'stalks for linen', 1.2), mandrakes: C(210, ['autumn'], 'mandrake roots', 3), moonwheat: C(28, ['spring', 'summer', 'autumn', 'winter'], 'moon grain', 0.4), beanstalk: C(1, ['spring', 'summer', 'autumn', 'winter'], 'giant beans', 12, 3, true),
  potatoes: C(100, SPRING, 'potatoes', 14, 1), clover: C(55, WARM, 'hay', 0.6, 1, true),
  appletree: C(150, SPRING, 'apples', 200, 1, true), orangetree: C(240, SPRING, 'oranges', 180, 2, true), lemontree: C(210, SPRING, 'lemons', 160, 2, true), cherrytree: C(80, SPRING, 'cherries', 900, 1, true),
};
// Which crops are of a kind, and what a harvest does to the soil. Growing the same kind again and again tires the earth;
// beans and clover feed it.
export const FAMILIES = {
  grain: { name: 'grain', of: ['wheat', 'barley', 'maize', 'rice', 'sugarcane', 'moonwheat'], soil: -0.1 }, root: { name: 'root crops', of: ['carrots', 'potatoes', 'mandrakes'], soil: -0.07 }, leaf: { name: 'leafy crops', of: ['cabbages', 'cotton', 'flax'], soil: -0.08 },
  fruit: { name: 'fruiting crops', of: ['pumpkins', 'tomatoes'], soil: -0.08 }, pulse: { name: 'beans', of: ['beans', 'beanstalk'], soil: 0.08 }, meadow: { name: 'clover', of: ['clover'], soil: 0.05 },
};
// crops somebody made of their own 3D models: key → what they are (see food/ownCrops.js, which adds them to FARMING too)
export const OWN = new Map(); const KIND_OF = { root: 'root', crop: 'leaf' };
const KIN = Object.fromEntries(Object.entries(FAMILIES).flatMap(([k, f]) => f.of.map((c) => [c, k])));
export const familyOf = (crop) => KIN[crop] || KIND_OF[OWN.get(crop)?.what] || ''; // ('' for what stands for years: trees, vines, tea, strawberries)
export const soilOf = (crop) => FAMILIES[familyOf(crop)]?.soil ?? -0.03;
// what bears more when there are bees about
export const BLOOMS = new Set(['appletree', 'orangetree', 'lemontree', 'cherrytree', 'strawberries', 'beans', 'pumpkins', 'tomatoes', 'cotton', 'clover']);
// How far a field has grown, 0 (bare earth) to 1 (ripe).
export const STAGES = [[0, 'ploughed, nothing sown'], [0.2, 'sprouting'], [0.5, 'half grown'], [0.8, 'nearly ripe'], [1, 'ripe']];
export const stageOf = (grown = 1) => STAGES.reduce((a, b) => (Math.abs(b[0] - grown) < Math.abs(a[0] - grown) ? b : a))[1];
// How far what was sown on day `sown` has grown by day `now` · care: how well it is watered and weeded, 0–1
export const grownAt = (kind, sown, now, care = 1) => { const f = FARMING[kind]; return !f || now <= sown ? 0 : Math.min(1, ((now - sown) / f.days) * (0.4 + 0.6 * Math.max(0, Math.min(1, care)))); };
// How far a field stands on a day of a planet's year, when it is sown and brought in by the season: 0 is bare earth.
//   year: from yearOf (seasons.js) · day: how far into that year. A crop's days are those of a year of 365, so they are stretched or shrunk to this one.
// What lives on from year to year (tea, strawberries) is cut back instead of taken away. Vines and fruit trees always stand as they are (null): the season turns and bares their leaves instead.
const STANDS = new Set(['grapevine', 'hops', 'appletree', 'orangetree', 'lemontree', 'cherrytree']);
const SOWN_IN = { spring: ['spring', 'rains'], summer: ['summer'], autumn: ['autumn'], winter: ['winter'] };
export function seasonGrowth(kind, year, day) {
  const f = FARMING[kind]; if (!f || STANDS.has(kind)) return null; const Y = year.days, long = Math.min(0.84 * Y, Math.max(0.5, (f.days * Y) / 365)), step = (v) => Math.round(v * 10) / 10;
  if (f.sow.length > 3) return Math.max(0.1, step(Math.min(1, (day % (long * 1.4)) / long)));
  const run = f.sow.flatMap((s) => SOWN_IN[s]).map((l) => year.runs.find((r) => r.season?.look === l)).find(Boolean), age = (((day - (run?.start || 0)) % Y) + Y) % Y, least = f.again ? 0.4 : 0;
  return age > long + Y * 0.12 ? least : Math.max(least, 0.1, step(Math.min(1, age / long)));
}
export const needsOf = (kind) => { const f = FARMING[kind]; if (!f) return ''; const s = f.sow.length > 3 ? 'at any time' : `in ${f.sow.join(' or ')}`; return `${f.again ? 'Planted' : 'Sown'} ${s}, ripe after ${f.days === 1 ? 'a single day' : `about ${f.days} days`}.`; };
