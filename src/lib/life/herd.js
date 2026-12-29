// The animals of a town, each one by itself, and the paddocks they live in.
//   a pen: { id, x, y (its middle, metres on the town's map), w, d, feed 0–1, clean 0–1, young: they may have young }
//   an animal: { id, k (its kind), pen, n (its name), s: 'f' | 'm', age (days), well 0–1, ready 0–1 (how much it has to give), due (days until it has young, or null) }
// Nothing dies here: an animal that is badly kept grows poorly and gives nothing until it is looked after again.
//   grown: days until it is grown · gives: [what, how much, days between] · carries: days · litter · eats: how fast it empties a pen that is full for 100 m² · room: m² each wants
export const KINDS = {
  cow: { name: 'Cow', many: 'Cows', young: 'Calf', icon: '🐄', grown: 420, gives: ['milk', 12, 1], from: 'f', carries: 283, litter: 1, eats: 0.1, room: 18, long: 2.3 },
  sheep: { name: 'Sheep', many: 'Sheep', young: 'Lamb', icon: '🐑', grown: 240, gives: ['wool', 3, 180], carries: 150, litter: 2, eats: 0.035, room: 7, long: 1.25 },
  goat: { name: 'Goat', many: 'Goats', young: 'Kid', icon: '🐐', grown: 240, gives: ['milk', 3, 1], from: 'f', carries: 150, litter: 2, eats: 0.03, room: 6, long: 1.2 },
  pig: { name: 'Pig', many: 'Pigs', young: 'Piglet', icon: '🐖', grown: 210, gives: ['manure', 4, 2], carries: 114, litter: 6, eats: 0.05, room: 7, long: 1.35 },
  hen: { name: 'Hen', many: 'Hens', young: 'Chick', icon: '🐔', grown: 130, gives: ['eggs', 1, 1.2], from: 'f', carries: 21, litter: 5, eats: 0.006, room: 1.5, long: 0.42 },
  horse: { name: 'Horse', many: 'Horses', young: 'Foal', icon: '🐎', grown: 900, gives: null, carries: 340, litter: 1, eats: 0.1, room: 20, long: 2.4 },
  donkey: { name: 'Donkey', many: 'Donkeys', young: 'Foal', icon: '🫏', grown: 800, gives: null, carries: 370, litter: 1, eats: 0.06, room: 14, long: 1.75 },
  duck: { name: 'Duck', many: 'Ducks', young: 'Duckling', icon: '🦆', grown: 120, gives: ['eggs', 1, 1.6], from: 'f', carries: 28, litter: 6, eats: 0.006, room: 1.5, long: 0.5 },
  goose: { name: 'Goose', many: 'Geese', young: 'Gosling', icon: '🪿', grown: 180, gives: ['eggs', 1, 4], from: 'f', carries: 30, litter: 4, eats: 0.012, room: 3, long: 0.78 },
  bees: { name: 'Beehive', many: 'Beehives', young: 'Beehive', icon: '🐝', grown: 0, gives: ['honey', 3, 45], litter: 0, eats: 0, room: 3, long: 0.6, still: true },
  unicorn: { name: 'Unicorn', many: 'Unicorns', young: 'Unicorn foal', icon: '🦄', grown: 1200, gives: ['unicorn hair', 1, 60], carries: 400, litter: 1, eats: 0.08, room: 22, long: 2.4 },
};
// Bees find their own food as long as something is in flower, and are neither fed nor mucked out.
const WILD = (b) => !KINDS[b.k].eats;
export const PEN = { w: 14, d: 11 }, MOST_BEASTS = 60;
export const PEN_SIZES = [['Yard', 8, 7], ['Paddock', 14, 11], ['Meadow', 22, 17]];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const newPen = (id, x, y) => ({ id, x, y, ...PEN, feed: 0.8, clean: 1, young: true });
export const isGrown = (b) => b.age >= KINDS[b.k].grown;
export const wordOf = (b) => (isGrown(b) ? KINDS[b.k].name : KINDS[b.k].young);
// they stop having young when this many of a kind share a paddock, so that no kind crowds out the rest
const FLOCK = { cow: 5, sheep: 8, goat: 8, pig: 7, hen: 12, horse: 4, donkey: 4, duck: 10, goose: 8, unicorn: 3 }, alike = (life, b) => life.beasts.reduce((n, q) => n + (q.pen === b.pen && q.k === b.k ? 1 : 0), 0);
export const roomIn = (life, pen) => pen.w * pen.d - life.beasts.reduce((n, b) => n + (b.pen === pen.id ? KINDS[b.k].room * (isGrown(b) ? 1 : 0.5) : 0), 0);

export const CARE = {
  feed: { name: 'Feeding the animals', hours: 0.7, icon: '🌾', pose: 'sow' }, clean: { name: 'Mucking out', hours: 1.2, icon: '🧹', pose: 'hoe' },
  honey: { name: 'Taking the honey', hours: 0.6, icon: '🍯', pose: 'kneel' }, comb: { name: 'Combing the unicorns', hours: 1, icon: '🦄', pose: 'kneel' },
  milk: { name: 'Milking', hours: 1, icon: '🥛', pose: 'kneel' }, shear: { name: 'Shearing', hours: 1.4, icon: '✂️', pose: 'kneel' }, eggs: { name: 'Gathering eggs', hours: 0.5, icon: '🥚', pose: 'reap' },
};
const PICKS = { milk: 'milk', wool: 'shear', eggs: 'eggs', honey: 'honey', 'unicorn hair': 'comb' }, PRODUCT = Object.fromEntries(Object.entries(PICKS).map(([k, v]) => [v, k]));
const gives = (b) => { const K = KINDS[b.k]; return K.gives && isGrown(b) && (!K.from || K.from === b.s) ? K.gives : null; };
export function herdTasks(life) {
  const out = []; for (const p of life.pens) {
    const all = life.beasts.filter((b) => b.pen === p.id); if (!all.length) continue; const tame = !all.every(WILD); if (tame && p.feed < 0.45) out.push({ kind: 'feed', id: p.id, want: 0.75 + (0.45 - p.feed) }); if (tame && p.clean < 0.4) out.push({ kind: 'clean', id: p.id, want: 0.5 + (0.4 - p.clean) });
    for (const what of Object.keys(PICKS)) if (all.some((b) => b.ready >= 1 && gives(b)?.[0] === what)) out.push({ kind: PICKS[what], id: p.id, want: 0.7 });
  } return out.sort((a, b) => b.want - a.want);
}
// everything that could be done there just now, the most pressing first (see choresOf in farm.js)
export function penChores(life, p) {
  const all = life.beasts.filter((b) => b.pen === p.id); if (!all.length) return []; const first = herdTasks({ ...life, pens: [p] }).map((t) => t.kind), tame = !all.every(WILD); return [...new Set([...first, ...(tame && p.feed < 0.85 ? ['feed'] : []), ...(tame && p.clean < 0.8 ? ['clean'] : [])])];
}
export function tendPen(life, id, kind, hours, free = false) {
  const p = life.pens.find((q) => q.id === id); if (!p) return null; if (!(free ? penChores(life, p).includes(kind) : herdTasks(life).some((t) => t.id === id && t.kind === kind))) return { finished: null, over: true };
  if (p.job !== kind) { p.job = kind; p.done = 0; } p.done += hours / CARE[kind].hours; if (p.done < 1) return null; p.job = ''; p.done = 0; const out = { finished: kind };
  if (kind === 'feed') { p.feed = 1; p.rich = false; for (const k of ['hay', 'straw', 'grain']) if (life.store[k] >= 4) { life.store[k] -= 4; p.rich = k === 'hay'; break; } } // (hay keeps them going longer)
  else if (kind === 'clean') { p.clean = 1; const poor = life.fields.reduce((a, b) => (!a || b.soil < a.soil ? b : a), null); if (poor) poor.soil = clamp(poor.soil + 0.12); } // (it goes on the poorest field)
  else { let n = 0; for (const b of life.beasts) { const g = b.pen === id && b.ready >= 1 && gives(b); if (g && g[0] === PRODUCT[kind]) { n += g[1] * (0.5 + 0.5 * b.well); b.ready = 0; } } n = Math.max(1, Math.round(n)); life.store[PRODUCT[kind]] = (life.store[PRODUCT[kind]] || 0) + n; out.got = [PRODUCT[kind], n]; }
  return out;
}
// What happens in some days by itself. say(kind, facts): something worth telling · rnd(): 0–1
export function keepHerd(life, days, env, pace, rnd, say, newId) {
  const grass = { winter: 0.1, dry: 0.35, ash: 0, dark: 0.1 }[env.season] ?? 0.55;
  for (const p of life.pens) { const all = life.beasts.filter((b) => b.pen === p.id); if (!all.length) continue; const eat = all.reduce((n, b) => n + KINDS[b.k].eats * (isGrown(b) ? 1 : 0.5), 0) * (100 / (p.w * p.d)); p.feed = clamp(p.feed - days * (0.12 + eat) * (1 - grass * 0.6) * (p.rich ? 0.65 : 1)); p.clean = clamp(p.clean - days * (0.05 + eat * 0.35)); }
  const born = []; for (const b of life.beasts) {
    const K = KINDS[b.k], p = life.pens.find((q) => q.id === b.pen); if (!p) continue; b.age += days * pace; const flowers = { winter: 0.45, dark: 0.4, ash: 0.35, dry: 0.6 }[env.season], kept = WILD(b) ? flowers ?? 0.95 : p.feed > 0.12 ? 0.55 + 0.45 * p.clean : 0; b.well = clamp(b.well + (kept - b.well) * Math.min(1, days * 0.45), 0.1);
    const g = gives(b); if (g && b.well > 0.3 && !(WILD(b) && flowers)) b.ready = clamp(b.ready + (days * (g[2] > 3 ? pace : 1) * (0.4 + 0.6 * b.well)) / g[2]);
    if (g?.[0] === 'manure' && b.ready >= 1) { b.ready = 0; const f = life.fields.length && life.fields[Math.floor(rnd() * life.fields.length)]; if (f) f.soil = clamp(f.soil + 0.02); }
    if (b.due !== null) { b.due -= days * pace; if (b.due <= 0) { b.due = null; const n = Math.max(1, Math.round(K.litter * (0.5 + rnd() * 0.6))); let made = 0; for (let i = 0; i < n && life.beasts.length + born.length < MOST_BEASTS && alike(life, b) + born.filter((q) => q.pen === b.pen && q.k === b.k).length < FLOCK[b.k] && roomIn(life, p) > K.room * 0.5 * (made + 1); i++) { made++; born.push({ id: newId(), k: b.k, pen: b.pen, n: '', s: rnd() < 0.5 ? 'f' : 'm', age: 0, well: 0.8, ready: 0, due: null }); } if (made) say('born', { b: b.id, k: b.k, n: made }); } }
    else if (p.young && K.litter && b.s === 'f' && isGrown(b) && b.well > 0.55 && life.beasts.length < MOST_BEASTS && alike(life, b) < FLOCK[b.k] && roomIn(life, p) > K.room + p.w * p.d * 0.15 && life.beasts.some((q) => q.pen === b.pen && q.k === b.k && q.s === 'm' && isGrown(q)) && rnd() < 1 - Math.exp((-days * pace) / 60)) b.due = K.carries;
  } life.beasts.push(...born);
}
