import { ACTS } from './acts';
import { calls, decide, isNight, riseOf } from './brain';
import { farmTasks, growField, workField } from './farm';
import { CARE, KINDS, keepHerd, tendPen } from './herd';
import { TASKS } from './farm';
import { NEED_KEYS, fallOf } from './needs';
import { JOBS } from './jobs';
import { trimLog } from './diary';
import { TOPICS, talk } from './ties';
import { FOODS, CRAFTS, craft, craftFor, goOff, handy, has, pay, poured, put, spend, wearOut } from './goods';
import { edgeOf, tradeOn } from './trade';
import { carried, castOff, harbourOn, isAboard, seaOf } from './harbour';
import { BUILDS, growOn, isMade, workBuild } from './grow';
import { dish, named, squareUp } from './seafood';
import { isOwnCrop, learn } from '@/lib/food/ownCrops';
import { FARMING } from '@/lib/farming';

// The life of one town: who lives there, its fields, animals and stores, and what has happened lately.
// Kept on the town's own map (WorldMap.life, JSON) and on this device. It goes by the planet's clock:
//   env: { at (hours since the calendar began), hour (0–24), day, season (a look of seasons.js, or null), rain 0–1, year (days in it) }
//   town: { sites, byId, streets, ways } (see sites.js and way.js)
export const MOST_PEOPLE = 40, PACES = [[1, 'As slowly as in life'], [5, 'Five times faster'], [10, 'Ten times faster'], [30, 'Thirty times faster']], MOST_LOG = 60;
export const emptyLife = () => ({ v: 1, t: 0, at: null, r: 1, pace: 10, people: [], fields: [], pens: [], beasts: [], store: {}, kinds: {}, coin: 60, works: [], grow: {}, trade: null, port: null, shore: null, boat: null, catch: {}, log: [] });
const num = (v, d = 0) => (Number.isFinite(v) ? v : d), share = (v, d = 0.5) => Math.max(0, Math.min(1, num(v, d))), list = (v) => (Array.isArray(v) ? v.filter((q) => q && typeof q === 'object') : []);
export function parseLife(s) {
  let d = null; try { d = typeof s === 'string' ? JSON.parse(s || 'null') : s; } catch { d = null; } if (!d || typeof d !== 'object') return null; const e = emptyLife();
  // crops of somebody's own that this town knows: kept with it, so that its fields go on when the model is gone or not yet here
  const kinds = {}, used = new Set(list(d.fields).flatMap((f) => [f.crop, f.plan, ...(Array.isArray(f.was) ? f.was : [])])); for (const [k, g] of Object.entries(d.kinds && typeof d.kinds === 'object' ? d.kinds : {})) if (isOwnCrop(k) && (used.has(k) || d.store?.[g?.name] > 0) && learn(k, g)) kinds[k] = g;
  const known = (k) => !isOwnCrop(k) || !!FARMING[k];
  return { ...e, kinds, t: num(d.t), at: Number.isFinite(d.at) ? d.at : null, r: num(d.r, 1), pace: PACES.some(([p]) => p === d.pace) ? d.pace : 10, store: Object.fromEntries(Object.entries(d.store && typeof d.store === 'object' ? d.store : {}).filter(([, v]) => v > 0)), log: trimLog(list(d.log), MOST_LOG), port: d.port?.gate && d.port.by && Array.isArray(d.port.fish) ? d.port : null, shore: Array.isArray(d.shore?.spots) && d.shore.spots.length ? d.shore : null, catch: Object.fromEntries(Object.entries(d.catch && typeof d.catch === 'object' ? d.catch : {}).filter(([, v]) => v > 0)), boat: d.port?.gate && d.boat?.p && Number.isFinite(d.boat.s) ? { ...d.boat, n: num(d.boat.n), h: num(d.boat.h) } : null,
    people: list(d.people).filter((p) => p.id).slice(0, MOST_PEOPLE).map((p) => ({ ...newPerson(p.id), ...p, x: num(p.x), y: num(p.y), traits: Array.isArray(p.traits) ? p.traits : [], kin: Array.isArray(p.kin) ? p.kin : [], habits: list(p.habits), ties: p.ties && typeof p.ties === 'object' ? { ...p.ties } : {}, needs: Object.fromEntries(NEED_KEYS.map((k) => [k, share(p.needs?.[k], 0.7)])), act: p.act && ACTS[p.act.k] ? p.act : null })),
    coin: Math.max(0, num(d.coin, 60)), ...(Number.isFinite(d.day) ? { day: d.day } : {}), ...(d.begun ? { begun: true } : {}), ...(d.halt ? { halt: true } : {}), works: list(d.works).filter((w) => w.id && BUILDS[w.k] && Number.isFinite(w.x) && Number.isFinite(w.y)).map((w) => ({ ...w, w: num(w.w, 11), d: num(w.d, 7), size: num(w.size, 11), turn: num(w.turn), done: share(w.done, 0), cost: w.cost && typeof w.cost === 'object' ? w.cost : { ...BUILDS[w.k].cost } })), grow: d.grow && typeof d.grow === 'object' ? { ...d.grow } : {}, trade: d.trade && typeof d.trade === 'object' ? { ...d.trade, out: d.trade.out?.load ? d.trade.out : null } : null,
    fields: list(d.fields).filter((f) => f.id && f.w > 0 && f.d > 0).map((f) => ({ ...f, ...(known(f.crop) ? {} : { crop: '', state: 'bare' }), ...(known(f.plan) ? {} : { plan: '' }), soil: share(f.soil, 0.7), water: share(f.water), weeds: share(f.weeds, 0), grown: known(f.crop) ? share(f.grown, 0) : 0, over: num(f.over), done: num(f.done), was: Array.isArray(f.was) ? f.was.filter((c) => typeof c === 'string' && known(c)).slice(0, 3) : [] })), pens: list(d.pens).filter((p) => p.id && p.w > 0).map((p) => ({ ...p, feed: share(p.feed), clean: share(p.clean) })), beasts: list(d.beasts).filter((b) => KINDS[b.k]).map((b) => ({ ...b, age: num(b.age), well: share(b.well, 0.8), ready: share(b.ready, 0), due: Number.isFinite(b.due) ? b.due : null })) };
}
// (what is as it usually is needn't be written down)
const USUAL = { held: false, order: null, job: '', done: 0, over: 0, ready: 0, due: null, n: '', coin: 0, made: 0, in: false, there: false, face: 0 }, SKIP = new Set(['path', 'env', 'chat', 'busy', 'stale']), ROUGH = new Set(['x', 'y', 'face', 'food', 'rest', 'company', 'fun', 'coin']), none = (v) => Array.isArray(v) && !v.length;
const brief = (k, v) => { if (typeof v === 'number' && !Number.isInteger(v) && k !== 'at') v = (ROUGH.has(k) || k.includes(':') || k.length > 12 ? Math.round(v * 100) / 100 : Math.round(v * 1000) / 1000) || 0; return SKIP.has(k) || USUAL[k] === v || (none(v) && ['traits', 'habits', 'kin', 'was'].includes(k)) ? undefined : v; };
// a field of a record holds about 20,000 letters: faint ties give way first, then the older part of the diary, and what people are doing just now
const LEVELS = [[60, 99], [60, 8], [45, 5], [30, 4], [15, 3], [15, 3, true], [0, 2, true]];
export function lifeText(life) {
  let s = ''; const works = life.works.map((w) => { if (w.done < 1) return w; const { cost, ...rest } = w; return rest; });
  for (const [lines, ties, still] of LEVELS) { s = JSON.stringify({ ...life, works, log: trimLog(life.log, lines), people: life.people.map((p) => { const all = Object.entries(p.ties); return { ...p, act: still ? null : p.act, ties: all.length > ties ? Object.fromEntries(all.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, ties)) : p.ties }; }) }, brief); if (s.length < 17000) break; } return s;
}
export const newPerson = (id, more = {}) => ({ id, job: 'none', home: '', rise: 6.5, traits: [], habits: [], kin: [], ties: {}, needs: { food: 0.7, rest: 0.8, company: 0.6, fun: 0.6 }, x: 0, y: 0, face: 0, act: null, held: false, order: null, ...more });

const rolls = (life) => () => { life.r = (life.r + 0x6d2b79f5) | 0; let t = Math.imul(life.r ^ (life.r >>> 15), 1 | life.r); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const freshId = () => Math.random().toString(36).slice(2, 8);
export function tell(life, k, facts = {}) { life.log.push({ at: Math.round((life.at || 0) * 10) / 10, k, ...facts }); if (life.log.length > MOST_LOG * 1.5) life.log = trimLog(life.log, MOST_LOG); }

// Where they stand for what they do. slot: so that several at one place don't stand in each other
const spotOf = (p, act, life, town) => {
  const i = life.people.indexOf(p), a = i * 2.4 + 0.6; if (act.task?.of === 'build') { const w = life.works.find((q) => q.id === act.task.id); if (!w) return null; const c = Math.cos(w.turn), n = Math.sin(w.turn), u = Math.cos(a) * (w.w / 2 + 0.7), v = Math.sin(a) * (w.d / 2 + 0.7); return [w.x + u * c - v * n, w.y + u * n + v * c]; }
  if (act.task) { const f = (act.task.of === 'farm' ? life.fields : life.pens).find((q) => q.id === act.task.id); if (!f) return null; return [f.x + Math.cos(a) * f.w * 0.3, f.y + Math.sin(a) * f.d * 0.3]; }
  if (act.pen) { const f = life.pens.find((q) => q.id === act.pen); return f && [f.x + ((i % 5) - 2) * 1.6, f.y + f.d / 2 + 0.9]; } if (act.at) return act.at;
  const s = town.byId.get(act.site); if (!s) return null; if (s.door && (ACTS[act.k].in || act.k === 'work') && !act.out && !act.rough) return [s.x, s.y]; if (act.k === 'sit') return [s.x + 1.3 * Math.cos(s.turn), s.y - 1.3 * Math.sin(s.turn)]; return [s.x + Math.cos(a) * (s.r + 0.3), s.y + Math.sin(a) * (s.r + 0.3)];
};
const begin = (p, life, town, env, rnd, quick) => {
  const act = decide(p, life, town, env, rnd), aim = spotOf(p, act, life, town) || [p.x, p.y], s = act.site && town.byId.get(act.site), to = act.task || s?.door || !town.ways ? aim : town.ways.stand(...aim); p.chat = null; p.busy = 0; p.act = { ...act, to, there: false, in: false }; delete p.act.want; delete p.act.brief;
  p.path = Math.hypot(to[0] - p.x, to[1] - p.y) < 0.4 ? [] : quick || !town.ways ? [to] : town.ways.find(p.x, p.y, ...to);
};
const arrive = (p, town) => { const { act } = p, s = act.site && town.byId.get(act.site); act.there = true; act.in = !!(s?.door && (ACTS[act.k].in || act.k === 'work') && !act.out && !act.rough); if (s) p.face = s.door && act.k !== 'sit' ? s.turn : act.k === 'sit' ? s.turn + Math.PI : Math.atan2(s.x - p.x, s.y - p.y); if (act.k === 'trek') act.in = true; if (act.face !== undefined) p.face = act.face; act.left = act.long; };

const meal = (life, p, rnd) => { let best = null; for (const [k, v] of Object.entries(life.store)) if (FOODS[k] && v >= 1 && (!best || v * FOODS[k] > life.store[best] * FOODS[best])) best = k; if (!best) return 0.6; spend(life, p, 0.7); p.act.dish = best === 'fish' ? dish(life, rnd) : best; life.store[best] -= 1; if (life.store[best] <= 0) delete life.store[best]; return 1; }; // (without the town's own food they make do with what they have at home)

// somebody who lives in the water by the town, not in its streets and houses
export const swims = (p) => { if (p.act?.k !== 'swim') { const at = [p.x, p.y]; p.act = { k: 'swim', long: 1, at, to: at, there: true, in: false }; } p.path = null; p.chat = null; p.order = null; };

// Some hours go by for one person. pace: metres walked in an hour of the clock
function live(p, dt, life, town, env, rnd, pace, quick) {
  if (life.trade?.out?.p === p.id && p.act?.k !== 'trek') { p.act = { k: 'trek', long: 1, at: [p.x, p.y], to: [p.x, p.y], there: true, in: true }; p.path = null; }
  const sea = isAboard(life, p.id); if (sea && !(p.act?.there && (sea === 'boat' ? p.act.sea : p.act.k === 'trek'))) { const at = [p.x, p.y]; p.act = sea === 'boat' ? { k: 'work', sea: true, long: 12, at, to: at, there: true, in: true } : { k: 'trek', long: 1, at, to: at, there: true, in: true }; p.path = null; } // (out on the water until their boat is home: see harbour.js)
  if (sea === 'boat') { for (const k of NEED_KEYS) p.needs[k] = Math.max(p.needs[k] - fallOf(p, k) * dt * 0.6, 0.3); return; }
  if (!sea && life.trade?.out?.p !== p.id) { if (town.tails ? town.tails.has(p.id) : p.act?.k === 'swim') { swims(p); for (const k of NEED_KEYS) p.needs[k] = Math.max(p.needs[k], 0.7); return; } if (p.act?.k === 'swim') p.act = null; } // (they find what they need down there)
  if (p.act?.k === 'trek' && p.act.there) { if (life.trade?.out?.p === p.id || seaOf(life)?.p === p.id) { for (const k of NEED_KEYS) p.needs[k] = Math.max(p.needs[k], 0.6); return; } p.act = null; p.path = null; } // (away until they come back: see trade.js)
  const asleep = p.act?.k === 'sleep' && p.act.there; for (const k of NEED_KEYS) if (!(asleep && k !== 'food')) p.needs[k] = Math.max(0, p.needs[k] - fallOf(p, k) * dt * (asleep ? 0.45 : 1));
  if (p.order && p.act && !p.act.asked) { begin(p, life, town, env, rnd, quick); p.act.asked = true; } if (!p.act) begin(p, life, town, env, rnd, quick);
  if (!p.act.there) {
    if (!p.path) p.path = quick || !town.ways ? [p.act.to] : town.ways.find(p.x, p.y, ...p.act.to); let far = pace * dt;
    while (far > 0 && p.path.length) { const [x, y] = p.path[0], dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (d > 1e-6) p.face = Math.atan2(dx, dy); if (d <= far) { p.x = x; p.y = y; far -= d; p.path.shift(); } else { p.x += (dx / d) * far; p.y += (dy / d) * far; far = 0; } } if (p.path.length) return; arrive(p, town); dt *= 0.5;
  }
  if (p.act.sea) { if (castOff(life, p)) p.act.in = true; else { p.act = null; p.path = null; } return; }
  const due = !p.held && p.act.k !== 'eat' && calls(p, env); if (due) { (p.kept ||= {})[p.habits.indexOf(due)] = env.day; p.act.left = 0; }
  const { act } = p, a = ACTS[act.k]; act.left -= dt; p.busy = 1; for (const [k, g] of Object.entries(a.gives)) { if (k === 'food' && act.k === 'eat') { if (act.fed === undefined) act.fed = meal(life, p, rnd); p.needs.food = Math.min(1, p.needs.food + g * act.fed * dt); } else p.needs[k] = Math.max(0, Math.min(1, p.needs[k] + g * dt)); }
  if (act.k === 'work' && !act.task) { const j = act.craft || p.job, had = has(life, 'fish'); craft(life, j === p.job ? p : Object.assign(Object.create(null), { job: j, get coin() { return p.coin; }, set coin(v) { p.coin = v; }, get made() { return p.made; }, set made(v) { p.made = v; } }), dt); const n = Math.round(has(life, 'fish') - had); if (n > 0) act.got = named(life, town, n, rnd)[0]?.[0] || ''; }
  if (act.k === 'angle') for (act.bite = (act.bite || 0) + dt / 1.1; act.bite >= 1; act.bite -= 1) { put(life, 'fish', 1); act.got = named(life, town, 1, rnd)[0]?.[0] || 'fish'; (act.all ||= {})[act.got] = (act.all[act.got] || 0) + 1; p.needs.fun = Math.min(1, p.needs.fun + 0.06); } // (one now and then; it goes to the town’s stores)
  if ((act.k === 'tavern' || act.k === 'shop') && !act.paid) { act.paid = true; const what = act.k === 'tavern' ? poured(life) : 'bread'; if (has(life, what) >= 1 && spend(life, p, 0.8) > 0) { put(life, what, -1); p.needs.fun = Math.min(1, p.needs.fun + 0.08); } }
  if (act.task) { const done = act.task.of === 'build' ? workBuild(life, p, act.task.id, dt) : act.task.of === 'farm' ? workField(life, act.task.id, act.task.kind, dt * handy(life), env) : tendPen(life, act.task.id, act.task.kind, dt * handy(life)); if (act.task.of !== 'build') pay(life, p, dt * 0.5); if (done?.finished === 'build') { tell(life, 'built', { p: p.id, h: done.what }); act.left = 0; town.stale = true; } else if (done) { if (done.finished && (done.got || done.finished === 'sow')) tell(life, done.finished, { p: p.id, ...(done.crop ? { c: done.crop } : {}), ...(done.got ? { g: done.got } : {}) }); act.left = 0; } else if (act.left <= 0 && p.needs.food > 0.2 && p.needs.rest > 0.15 && !isNight(p, env.hour)) act.left = 0.25; }
  if (act.k === 'sleep') { const up = !isNight(p, env.hour); if (up && p.needs.rest > 0.55) act.left = 0; else if (!up && !due) act.left = Math.max(act.left, 0.1); } else if (act.k === 'eat' && p.needs.food > 0.97) act.left = 0;
  else if (p.needs.food < 0.16 && act.k !== 'eat' && !p.held) act.left = 0; if (act.left <= 0) { if (act.haul && act.load) carried(life); if (act.k === 'angle' && act.all) tell(life, 'angled', { p: p.id, of: Object.entries(act.all) }); p.act = null; p.path = null; p.chat = null; if (p.held && !p.order) begin(p, life, town, env, rnd, quick); }
}
// Those who are at the same place talk with one another.
const SOCIAL = new Set(['chat', 'tavern', 'shop', 'visit', 'play', 'eat', 'pray']);
function meet(life, dt, rnd) {
  const by = new Map(); for (const p of life.people) if (p.act?.there && (SOCIAL.has(p.act.k) || (p.act.k === 'work' && p.act.site)) && p.act.site) { const k = `${p.act.site}|${p.act.in}`; if (!by.has(k)) by.set(k, []); by.get(k).push(p); } else p.chat = null;
  for (const all of by.values()) { if (all.length < 2) { all[0].chat = null; continue; } for (let i = 0; i < all.length; i++) { const p = all[i], was = p.chat && all.find((q) => q.id === p.chat.id), q = was || all[(i + 1 + Math.floor(rnd() * (all.length - 1))) % all.length]; if (q === p) continue; if (!was) p.chat = { id: q.id, about: TOPICS[Math.floor(rnd() * TOPICS.length)] }; p.needs.company = Math.min(1, p.needs.company + dt * 0.35); if (!p.act.in) p.face = Math.atan2(q.x - p.x, q.y - p.y); const now = talk(p, q, dt); if (now) tell(life, now, { p: p.id, q: q.id }); } }
}
// The town lives until env.at. quick: nobody is watching, so in long steps. envAt(at): what it is like then
// the planet's clock was set back: what was to happen some days from now still does, and not at a date far ahead
function setBack(life, at) {
  const by = at - life.at, move = (o, ...ks) => { if (o) for (const k of ks) if (Number.isFinite(o[k])) o[k] += by; }; move(life.trade, 'next'); move(life.trade?.out, 'back'); move(life.trade?.last, 'at'); move(seaOf(life), 'next', 'back', 'since'); move(seaOf(life)?.last, 'at'); move(life.grow, 'dug', 'full'); for (const p of life.people) move(p, 'born'); life.at = at;
}
// a town that is paused (life.halt): the planet's clock goes on, and nothing of that time counts here, so all that was to come is still as far off
export const waitUntil = (life, at) => { if (life.at === null) life.at = at; else if (life.at !== at) setBack(life, at); };
export function step(life, town, env, { pace = 110, quick = false } = {}) {
  if (life.at === null) { life.at = env.at; return; } if (env.at < life.at) { setBack(life, env.at); return; } const dt = env.at - life.at; if (dt <= 0) return; life.at = env.at; life.env = env; const rnd = rolls(life), days = dt / 24;
  for (const f of life.fields) { const ripe = f.grown >= 1; growField(f, days, env, life.pace); if (!ripe && f.grown >= 1) tell(life, 'ripe', { c: f.crop }); }
  keepHerd(life, days, env, life.pace, rnd, (k, facts) => tell(life, k, facts), () => `${Math.floor(rnd() * 2 ** 31).toString(36)}`);
  wearOut(life, days, env); goOff(life, days, town); const say = (k, facts) => tell(life, k, facts); tradeOn(life, town, env, rnd, say);
  harbourOn(life, town, env, dt, { pace, rnd, tell: say }); squareUp(life);
  if (life.day !== env.day) { life.day = env.day; const plots = life.fields.length + life.works.length; growOn(life, town, env, rnd, { tell: say, add: (more, parents) => { if (life.people.length >= MOST_PEOPLE) return; const p = settleIn(life, town, newPerson(more.id, more), !!parents); if (parents) tell(life, 'child', { p: p.id, a: parents[0], b: parents[1] }); else { [p.x, p.y] = town.ways ? town.ways.stand(...edgeOf(town, rnd)) : edgeOf(town, rnd); p.order = 'read'; } } }); if (life.fields.length + life.works.length !== plots) town.stale = true; }
  for (const p of life.people) live(p, dt, life, town, env, rnd, pace, quick); meet(life, dt, rnd);
  if (town.stale) { town.stale = false; town.renew?.(); } // (there is a new house or field: see townsfolk.js)
}
// Time went by that nobody saw (a jump of the clock, or hours away on this planet): lived through a bit at a time.
//   → a generator; each step is a moment's work · envAt(at) → env
export const CATCH_UP = 0.3, MOST_DAYS = 400;
export function* catchUp(life, town, to, envAt) {
  if (life.at === null) { life.at = to; return; } if (to < life.at) { setBack(life, to); return; } if (to - life.at > MOST_DAYS * 24) life.at = to - MOST_DAYS * 24;
  let n = 0; while (life.at < to - 1e-9) { step(life, town, envAt(Math.min(to, life.at + CATCH_UP)), { pace: 400, quick: true }); if (++n % 12 === 0) yield; } for (const p of life.people) p.path = null;
}

// ── settling in ──
// A house for somebody: with their family if one of them has a house, else the emptiest one
export function homeFor(p, life, town) { const kin = life.people.find((q) => q !== p && q.home && (p.kin.includes(q.id) || q.kin.includes(p.id)) && town.byId.has(q.home)); if (kin) return kin.home; const homes = town.sites.filter((s) => s.kind === 'home'); if (!homes.length) return ''; const n = (s) => life.people.filter((q) => q !== p && q.home === s.id).length; return homes.reduce((a, b) => (n(b) < n(a) ? b : a)).id; }
export function settleIn(life, town, p, quiet = false) { p.home = p.home && town.byId.has(p.home) ? p.home : homeFor(p, life, town); const s = town.byId.get(p.home) || town.sites[0]; if (s) { p.x = s.x; p.y = s.y; p.face = s.turn + Math.PI; } p.act = null; p.path = null; for (const id of p.kin) { const q = life.people.find((o) => o.id === id); if (q && p.ties[id] === undefined) p.ties[id] = q.ties[p.id] = 0.6; } life.people.push(p); if (!quiet) tell(life, 'came', { p: p.id }); return p; }
export function moveOut(life, id) { life.people = life.people.filter((p) => p.id !== id); for (const p of life.people) { delete p.ties[id]; if (p.chat?.id === id) p.chat = null; } }
// houses can be torn down, fields given up: nobody goes on with what is no longer there
export function tidy(life, town) { for (const p of life.people) { if (p.home && !town.byId.has(p.home)) p.home = homeFor(p, life, town); const a = p.act; if (a && ((a.site && !town.byId.has(a.site)) || (a.task && !(a.task.of === 'build' ? life.works : a.task.of === 'farm' ? life.fields : life.pens).some((f) => f.id === a.task.id)) || (a.pen && !life.pens.some((f) => f.id === a.pen)))) { p.act = null; p.path = null; } } }
// Somebody the user walks as sees to a field or a paddock in person, for some hours of work. of: 'farm' | 'herd' · p: their id if they live here → as workField and tendPen
export function lendHand(life, { of, id, kind }, hours, env, p = '') {
  const n = hours * handy(life), done = of === 'farm' ? workField(life, id, kind, n, env, true) : tendPen(life, id, kind, n, true);
  if (done?.finished && (done.got || done.finished === 'sow')) tell(life, done.finished, { ...(p ? { p } : {}), ...(done.crop ? { c: done.crop } : {}), ...(done.got ? { g: done.got } : {}) }); return done;
}
const BUILD = { build: { name: 'Building', icon: '🏗️', pose: 'craft' } }, taskOf = (a) => a.task && (a.task.of === 'build' ? BUILD : a.task.of === 'farm' ? TASKS : CARE)[a.task.kind];
export const doingOf = (p, life, town, nameOf = () => 'someone') => {
  if (p.act?.k === 'swim') return town?.pool === false ? 'Out at sea: no water deep enough is near this town' : 'Swimming near the town';
  const a = p.act; if (!a) return 'Thinking about what to do'; if (a.k === 'trek' && seaOf(life)?.p === p.id) return `${!a.there || seaOf(life).q === 'board' ? 'Going aboard, bound for' : seaOf(life).q === 'home' ? 'Sailing home from' : 'Away with the ship, to'} ${seaOf(life).w}`; if (a.sea) return a.there ? 'Out in the fishing boat' : 'On the way to the fishing boat'; if (a.haul) return !life.port ? 'At work' : a.load ? 'Carrying cargo' : a.there ? 'Picking up a crate' : 'Going for the next crate'; if (a.k === 'trek') return a.there ? `Away trading${life.trade?.out?.w ? ` in ${life.trade.out.w}` : ''}` : 'Setting out to trade'; const t = taskOf(a) || (a.k === 'work' && CRAFTS[a.craft || p.job] && craftFor(a.craft || p.job, life)); if (!a.there) return `On the way: ${(t?.name || ACTS[a.k].name).toLowerCase()}`; if (p.chat && !a.task) return `Talking with ${nameOf(p.chat.id)} about ${p.chat.about}`; if (a.k === 'eat' && a.dish) return `Eating ${a.dish}`; const n = t ? t.name : ACTS[a.k].name; return a.got && (a.quay || a.k === 'angle') ? `${n}. Just caught ${/^[aeiou]/i.test(a.got) ? 'an' : 'a'} ${a.got}`.replace('a fish', 'one') : n;
};
export const iconOf = (p) => { const a = p.act; if (!a) return '💭'; if (a.there && p.chat && !a.task) return '💬'; return taskOf(a)?.icon || (a.k === 'work' && JOBS[a.craft || p.job]?.icon) || ACTS[a.k].icon; };
export const poseOfAct = (p) => { const a = p.act; if (!a?.there) return a?.load ? 'carry' : 'walk'; if (p.chat && !a.task) return 'talk'; if (a.k === 'work' && a.quay === undefined && !a.haul && ['fisher', 'docker'].includes(p.job)) return 'stand'; return taskOf(a)?.pose || (a.k === 'work' && JOBS[a.craft || p.job]?.pose) || ACTS[a.k].pose; };
export { riseOf, farmTasks, isMade };
