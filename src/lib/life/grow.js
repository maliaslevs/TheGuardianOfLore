import { JOBS } from './jobs';
import { FIELD, newField } from './farm';
import { barnIn, foodDays, handy, has, pay, put } from './goods';
import { moodOf } from './needs';

// How a town grows. When there is a bed, enough to eat and people are content, newcomers arrive; when the beds run out, another
// house is planned, and the builders put it up out of the town's own wood and stone. With more people come a market, a workshop,
// a tavern and a temple. Nothing of this is written into the town's map: it is all part of its life, and can be taken away again.
//   life.works: [{ id, k (see BUILDS), s: how it is drawn (a stamp of the town maps), v, x, y, w, d (metres), size, turn, done 0–1, cost }]
//   life.grow: { off, most: how many people it may grow to, from: how many there were at first, not: what is not wanted here }
export const BUILDS = {
  home: { name: 'House', cost: { wood: 14, stone: 6 }, hours: 26, size: 11, box: [11, 7] },
  market: { name: 'Market', s: 'stall', cost: { wood: 8 }, hours: 8, size: 6, box: [6, 4], from: 5 },
  barn: { name: 'Barn', s: 'barn', cost: { wood: 18, stone: 4 }, hours: 28, size: 12, box: [12, 8], from: 6, needs: (life) => life.fields.length > 1 },
  workshop: { name: 'Workshop', s: 'house', cost: { wood: 16, stone: 10 }, hours: 30, size: 11, box: [11, 7], from: 7 },
  tavern: { name: 'Tavern', s: 'tavern', cost: { wood: 24, stone: 14 }, hours: 44, size: 14, box: [14, 10], from: 10 },
  temple: { name: 'Temple', s: 'temple', cost: { wood: 20, stone: 50 }, hours: 90, size: 15, box: [15, 10], from: 18 },
};
export const BEDS = 4, MOST_WORKS = 16, MOST_FIELDS = 10, CAPS = [10, 20, 30, 40], capOf = (life) => life.grow?.most || 30;
export const isMade = (id) => String(id).startsWith('n:'); // somebody who has no lore card: a townsperson who came or was born here by themselves
export const bedsIn = (town) => town.sites.filter((s) => s.kind === 'home').length * BEDS;

// ── who comes ──
const FIRST = 'Alda Bram Cerys Dorrit Edric Fenna Garrick Hesta Ivo Jorun Kester Linnet Maddoc Nerys Osric Petra Quill Rowena Sefa Tobin Una Varric Wenna Yorick Zella Anselm Brida Corwin Dagny Emrys Freya Gareth Hilda Isolde Jory Katrin Leofric Mabyn Niall Orla'.split(' '), LAST = 'Ashdown Barrow Cobb Dunmore Elder Fairweather Greenhill Hawthorn Ironside Juniper Kettle Longfield Marsh Nettle Oakes Pike Quarry Reed Stone Thatcher Underhill Vale Weaver Yarrow'.split(' ');
const pick = (l, rnd) => l[Math.floor(rnd() * l.length)];
export const nameFor = (life, rnd, last = pick(LAST, rnd)) => { for (let i = 0; i < 12; i++) { const n = `${pick(FIRST, rnd)} ${last}`; if (!life.people.some((p) => p.n === n)) return n; } return `${pick(FIRST, rnd)} ${last}`; };
// how many of each trade a town of this size could do with, the most needed first
const SHARE = [['farmer', 0.22], ['builder', 0.11], ['woodcutter', 0.1], ['miner', 0.07], ['baker', 0.07], ['merchant', 0.065], ['smith', 0.07], ['weaver', 0.055], ['herder', 0.08], ['innkeeper', 0.05], ['cheesemaker', 0.05], ['fisher', 0.1], ['docker', 0.07], ['sailor', 0.045], ['healer', 0.045], ['guard', 0.05]];
export function jobWanted(life, town) {
  const n = life.people.length + 1; let best = 'farmer', most = -9; for (const [k, share] of SHARE) { if ((['docker', 'sailor'].includes(k) && !life.port) || (k === 'fisher' && !life.port && !life.shore) || (k === 'herder' && !life.beasts.length) || (k === 'cheesemaker' && has(life, 'milk') < 20) || (k === 'innkeeper' && !town.sites.some((s) => s.kind === 'tavern')) || (k === 'weaver' && !['wool', 'cotton', 'stalks for linen'].some((q) => has(life, q) >= 2))) continue; const want = share * n - life.people.filter((p) => p.job === k).length + (['farmer', 'builder', 'woodcutter'].includes(k) ? 0.25 : 0); if (want > most + 1e-9) { most = want; best = k; } } return best;
}
const TRAIT = ['busy', 'easy', 'warm', 'quiet', 'devout', 'curious', 'merry', 'gentle', 'early', 'late'];
export const madeUp = (life, rnd, more = {}) => ({ id: `n:${Math.floor(rnd() * 36 ** 6).toString(36)}`, n: nameFor(life, rnd), rise: 5.75 + Math.round(rnd() * 6) / 4, traits: [pick(TRAIT, rnd)], coin: 5, ...more });

// ── what is built ──
export const buildTasks = (life) => (life.works || []).filter((w) => w.done < 1 && Object.keys(w.cost).every((k) => has(life, k) >= 0.3)).map((w) => ({ kind: 'build', id: w.id, want: 0.9 }));
export const lacking = (life, w) => (w.done < 1 ? Object.keys(w.cost).filter((k) => has(life, k) < 0.3) : []);
export function workBuild(life, p, id, hours) {
  const w = life.works.find((q) => q.id === id); if (!w || w.done >= 1) return { finished: null, over: true }; let part = Math.min(1 - w.done, (hours * handy(life)) / BUILDS[w.k].hours);
  for (const [k, n] of Object.entries(w.cost)) part = Math.min(part, has(life, k) / n); if (part <= 1e-6) return { finished: null, over: true };
  for (const [k, n] of Object.entries(w.cost)) put(life, k, -n * part); w.done += part; pay(life, p, part * BUILDS[w.k].hours * 0.5); if (w.done < 0.9999) return null; w.done = 1; return { finished: 'build', what: w.k };
}
// which way a house at x, y looks: to the nearest street, or the middle of the town
function facing(town, x, y) {
  let best = null, far = Infinity; for (const l of town.streets) l.p.forEach(([ax, ay], i) => { const [bx, by] = l.p[i + 1] || [ax, ay], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), q = [ax + dx * t, ay + dy * t], d = Math.hypot(q[0] - x, q[1] - y); if (d < far) { far = d; best = q; } });
  const [u, v] = best && far < 40 ? best : [(town.box[0] + town.box[2]) / 2, (town.box[1] + town.box[3]) / 2]; return Math.round(Math.atan2(-(u - x), v - y) * 100) / 100;
}
export function planBuild(life, town, k, rnd) {
  const B = BUILDS[k], side = Math.ceil(Math.hypot(...B.box) * 0.86), at = town.place?.(side, side); if (!at) return null; const s = B.s && !(k === 'workshop') ? B.s : town.style || 'house';
  const w = { id: `w${Math.floor(rnd() * 36 ** 5).toString(36)}`, k, s, v: Math.floor(rnd() * 4), x: at[0], y: at[1], w: B.box[0], d: B.box[1], size: B.size, turn: facing(town, ...at), done: 0, cost: { ...B.cost } }; life.works.push(w); return w;
}
// somebody wants it gone, or never there: then the town does not simply build the same again
export function tearDown(life, id) {
  const w = life.works.find((q) => q.id === id); if (!w) return; life.works = life.works.filter((q) => q !== w); const grow = (life.grow ||= {}); if (w.k === 'home') grow.from = (grow.from || 0) + 6; else grow.not = [...new Set([...(grow.not || []), w.k])];
}
// the finished ones, as places of the town (see sitesOf)
export const asHouses = (life) => (life?.works || []).filter((w) => w.done >= 1 && w.k !== 'market').map((w) => ({ id: w.id, name: w.k === 'home' ? '' : BUILDS[w.k].name, plain: w.k === 'home', ...(w.k === 'barn' ? { kind: 'barn' } : {}), type: 'house', x: w.x, y: w.y, w: w.w, d: w.d, turn: w.turn, doors: [[0, w.d / 2, 0, 1]] }));
export const asStalls = (life) => (life?.works || []).filter((w) => w.done >= 1 && w.k === 'market').map((w) => ({ x: w.x, y: w.y, r: w.size * 0.4, id: w.id, kind: 'stall', rot: w.turn }));

// Once a day (town.place is missing where the land isn't on show: then nothing new is laid out). add(person, from): they move in · tell(kind, facts)
export function growOn(life, town, env, rnd, { add, tell }) {
  const grow = (life.grow ||= {}); if (!life.begun) { life.begun = true; put(life, 'wood', 12); put(life, 'stone', 5); put(life, 'bread', 10); }
  for (const p of life.people) if (isMade(p.id) && p.job === 'child' && p.born !== undefined && env.at - p.born > 80 * 24) { p.job = jobWanted(life, town); delete p.born; p.act = null; tell('grew', { p: p.id, j: p.job }); }
  if (grow.off || !life.people.length) return; const n = life.people.length; grow.from ??= n; const cap = capOf(life), beds = bedsIn(town), open = life.works.filter((w) => w.done < 1), food = foodDays(life), mood = life.people.reduce((q, p) => q + moodOf(p), 0) / n;
  for (const p of life.people) if (isMade(p.id) && p.job === 'none') p.job = jobWanted(life, town);
  if (life.fields.length < Math.min(MOST_FIELDS, Math.ceil(n / 4)) && food < 14 && town.place && (!grow.dug || env.at - grow.dug > 60)) { const at = town.place?.(FIELD.w, FIELD.d); grow.dug = env.at; if (at) { life.fields.push(newField(`f${Math.floor(rnd() * 36 ** 5).toString(36)}`, ...at)); tell('dug', {}); return; } }
  if (!open.length && life.works.length < MOST_WORKS) {
    // where many houses stand already, every six who come have one built all the same
    let k = null; const homes = life.works.filter((w) => w.k === 'home').length; if ((n >= beds - 2 && n < cap) || homes < Math.floor((n - grow.from) / 6)) k = 'home'; else for (const [q, B] of Object.entries(BUILDS)) if (B.from && n >= B.from && (!B.needs || B.needs(life)) && !(q === 'barn' && barnIn(life, town)) && !grow.not?.includes(q) && !town.sites.some((s) => s.kind === q || (q === 'market' && s.kind === 'shop')) && !life.works.some((w) => w.k === q)) { k = q; break; }
    if (k && town.place && (!grow.full || env.at - grow.full > 240)) { const w = planBuild(life, town, k, rnd); if (w) tell('plan', { h: k }); else grow.full = env.at; } // (no free ground: they look again later)
  }
  if (n < cap && n < beds && mood > 0.42 && (food > 2 || n < 6) && rnd() < 0.4) { const p = madeUp(life, rnd, { job: jobWanted(life, town) }); add(p); }
  // two townspeople who share a house and are close may have a child; never your own characters: that is for you to write
  if (life.people.length < cap && food > 3) for (const p of life.people) { if (!isMade(p.id) || p.job === 'child' || !p.home) continue; const q = life.people.find((o) => o.id > p.id && isMade(o.id) && o.job !== 'child' && o.home === p.home && (p.ties[o.id] || 0) > 0.55 && !p.kin.includes(o.id)); if (!q || life.people.filter((o) => o.home === p.home).length > BEDS || rnd() > 0.05) continue; const last = p.n?.split(' ').at(-1); add(madeUp(life, rnd, { n: nameFor(life, rnd, last), job: 'child', born: Math.round(env.at), home: p.home, kin: [p.id, q.id], coin: 0 }), [p.id, q.id]); break; }
}
export const jobName = (k) => (JOBS[k]?.name || '').toLowerCase();
