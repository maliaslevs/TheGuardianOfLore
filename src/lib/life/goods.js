// What a town makes, uses and trades, what it is worth in coins, and who makes what out of what.
export const GOODS = {
  wood: { price: 1, unit: ['load', 'loads'], icon: '🪵' }, stone: { price: 1.2, unit: ['block', 'blocks'], icon: '🪨' }, iron: { price: 4, unit: ['bar', 'bars'], icon: '⛓️' }, tools: { price: 12, icon: '🛠️' }, cloth: { price: 8, unit: ['roll', 'rolls'], icon: '🧵' }, bread: { price: 0.8, unit: ['loaf', 'loaves'], icon: '🍞' }, ale: { price: 0.6, unit: ['jug', 'jugs'], icon: '🍺' }, fish: { price: 0.5, icon: '🐟' },
  cheese: { price: 4, unit: ['wheel', 'wheels'], icon: '🧀' }, wine: { price: 1.2, unit: ['jug', 'jugs'], icon: '🍷' }, cider: { price: 0.9, unit: ['jug', 'jugs'], icon: '🍏' }, honey: { price: 2.5, unit: ['jar', 'jars'], icon: '🍯' }, 'unicorn hair': { price: 25, unit: ['lock', 'locks'] }, hay: { price: 0.05 }, meals: { price: 2 },
  grain: { price: 0.15 }, 'moon grain': { price: 0.6 }, straw: { price: 0.02 }, eggs: { price: 0.15 }, milk: { price: 0.3 }, wool: { price: 1.4 }, cotton: { price: 0.9 }, hops: { price: 0.6 }, 'tea leaves': { price: 2 }, grapes: { price: 0.3 }, 'stalks for linen': { price: 0.08 }, manure: { price: 0.05 },
};
export const priceOf = (k) => GOODS[k]?.price ?? 1.4; // (a basket of something)
export const inUnits = (what, n) => { const u = GOODS[what]?.unit; return u ? `${n.toLocaleString('en-US')} ${u[n === 1 ? 0 : 1]} of ${what}` : null; };
export const FOODS = { meals: 1.2, bread: 1, cheese: 1, honey: 0.9, potatoes: 0.85, fish: 0.95, eggs: 0.9, milk: 0.9, cabbages: 0.8, carrots: 0.7, tomatoes: 0.7, beans: 0.7, pumpkins: 0.9, cobs: 0.8, grapes: 0.7, strawberries: 0.8, apples: 0.7, oranges: 0.7, cherries: 0.7, grain: 0.6, 'moon grain': 1, 'giant beans': 1 };
export const has = (life, k) => life.store[k] || 0;
export const put = (life, k, n) => { const v = has(life, k) + n; if (v > 1e-4) life.store[k] = v; else delete life.store[k]; };
// how many days the town could eat from its stores
export const foodDays = (life) => Object.entries(life.store).reduce((n, [k, v]) => n + (FOODS[k] ? v : 0), 0) / Math.max(1, life.people.length * 2.6);

// How much of a thing a town likes to have by it; more than twice that is to spare.
const PER = { wine: [2, 0.4], cider: [2, 0.4], hay: [20, 1], 'unicorn hair': [0, 0], wood: [16, 1], stone: [10, 0.5], iron: [3, 0.15], tools: [2, 0.2], cloth: [2, 0.25], bread: [4, 2], ale: [4, 0.8], grain: [20, 8], wool: [2, 0.3], fish: [4, 1], straw: [10, 1] };
export const wantOf = (life, k) => { const [a, b] = PER[k] || (FOODS[k] ? [2, 1] : [0, 0]); let n = a + b * life.people.length; for (const w of life.works || []) if (w.done < 1) n += (w.cost?.[k] || 0) * (1 - w.done); return n; };

// The crafts: each round of work takes some hours, uses up `takes` and gives `gives`. wild: out beyond the last houses
export const CRAFTS = {
  woodcutter: [{ name: 'Felling trees', hours: 1.4, gives: ['wood', 3] }],
  miner: [{ name: 'Breaking stone', hours: 1.4, gives: ['stone', 2] }, { name: 'Digging for iron', hours: 2.2, gives: ['iron', 1] }],
  baker: [{ name: 'Baking bread', hours: 0.8, takes: { grain: 3 }, gives: ['bread', 6] }],
  weaver: [{ name: 'Weaving cloth', hours: 2.6, takes: { wool: 2 }, gives: ['cloth', 1] }, { name: 'Weaving cloth', hours: 2.6, takes: { cotton: 3 }, gives: ['cloth', 1] }, { name: 'Weaving cloth', hours: 3, takes: { 'stalks for linen': 40 }, gives: ['cloth', 1] }],
  smith: [{ name: 'Making tools', hours: 3, takes: { iron: 1, wood: 1 }, gives: ['tools', 1] }],
  fisher: [{ name: 'Fishing', hours: 1.3, gives: ['fish', 2], port: true, top: 4 }], // (only by the water; more than the town eats, to send elsewhere)
  innkeeper: [{ name: 'Brewing ale', hours: 1.6, takes: { grain: 4 }, gives: ['ale', 6] }, { name: 'Pressing wine', hours: 1.8, takes: { grapes: 8 }, gives: ['wine', 5] }, { name: 'Pressing cider', hours: 1.6, takes: { apples: 2 }, gives: ['cider', 6] }],
  cheesemaker: [{ name: 'Making cheese', hours: 1.8, takes: { milk: 10 }, gives: ['cheese', 1] }],
};
for (const l of Object.values(CRAFTS)) for (const c of l) c.uses = Object.entries(c.takes || {});
const enough = (life, c) => { for (const u of c.uses) if (!((life.store[u[0]] || 0) >= u[1])) return false; return true; };
// what they would best make now, or null: there is enough of it, or nothing to make it of
export function craftFor(job, life) {
  let best = null, least = Infinity; for (const c of CRAFTS[job] || []) { const [k] = c.gives, full = has(life, k) / Math.max(1, wantOf(life, k)); if (full < (c.top || 2) && full < least && !(c.port && !life.port && !life.shore) && enough(life, c)) { best = c; least = full; } } return best;
}
// ── coins ── the town's chest pays for work and is paid for food, drink and what is sold elsewhere; it never owes anybody
export const pay = (life, p, n) => { const v = Math.min(n, life.coin); if (v <= 0) return; life.coin -= v; p.coin = (p.coin || 0) + v; };
export const spend = (life, p, n) => { const v = Math.min(n, p.coin || 0); p.coin = (p.coin || 0) - v; life.coin += v; return v; };
// work of any kind goes faster with good tools
export const handy = (life) => (has(life, 'tools') >= 1 ? 1.25 : 1);
// Somebody works at their craft for some hours (or serves the town, for a wage).
export function craft(life, p, hours) {
  const c = craftFor(p.job, life); if (!c) { if (p.job !== 'none' && p.job !== 'child') pay(life, p, hours * 0.35); return; }
  p.made = (p.made || 0) + (hours * handy(life)) / c.hours; while (p.made >= 1) { p.made -= 1; if (!enough(life, c)) { p.made = 0; return; } let worth = 0; for (const [q, n] of c.uses) { put(life, q, -n); worth -= priceOf(q) * n; } const [k, n] = c.gives; put(life, k, n); worth += priceOf(k) * n; pay(life, p, Math.max(0.3, worth * 0.6)); }
}
// What is poured at the tavern: whatever there is most of
export const DRINKS = ['ale', 'wine', 'cider'];
export const poured = (life) => DRINKS.reduce((a, b) => (has(life, b) > has(life, a) ? b : a));
// Fresh food doesn't keep: a share of what is more than the town needs by it goes off each day, much less of it where there is a barn. Nobody goes hungry through it.
const ROTS = { milk: 0.12, strawberries: 0.1, cherries: 0.08, tomatoes: 0.06, fish: 0.08, bread: 0.05, eggs: 0.03, cabbages: 0.03, grapes: 0.04, cobs: 0.02, beans: 0.02, apples: 0.012, oranges: 0.012, lemons: 0.012, pumpkins: 0.01, carrots: 0.01, potatoes: 0.008, grain: 0.002 };
export const keepsShort = (k) => (ROTS[k] || 0) >= 0.03;
export const barnIn = (life, town) => (life.works || []).some((w) => w.k === 'barn' && w.done >= 1) || !!town?.sites?.some((s) => /barn|granary/i.test(s.name || ''));
export function goOff(life, days, town) { const keep = barnIn(life, town) ? 0.25 : 1; for (const [k, r] of Object.entries(ROTS)) { const over = has(life, k) - wantOf(life, k) * 1.5; if (over > 0) put(life, k, -over * (1 - Math.exp(-r * keep * days))); } }
// What goes by itself in some days: clothes and tools wear out, houses are heated when it is cold, and everybody puts a little of their own coins into the chest.
export function wearOut(life, days, env) {
  const n = life.people.length, consume = (k, v) => { if (has(life, k) > 0) put(life, k, -Math.min(v, has(life, k))); }; if (!n) return;
  consume('cloth', (n * days) / 45); consume('tools', (n * days) / 70); consume('wood', n * days * (env.season === 'winter' ? 0.12 : 0.02));
  for (const p of life.people) if (p.coin > 1) spend(life, p, p.coin * Math.min(0.5, 0.05 * days));
}
