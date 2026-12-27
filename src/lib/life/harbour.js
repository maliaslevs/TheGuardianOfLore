import { craftFor, handy, has, pay, put } from './goods';
import { deal, lacks, loadUp } from './trade';
import { comesHome, sailing, speedAt, wayLength } from './quay';

// The harbour at work: fishers on the pier and out in their boat, dockworkers who carry cargo, and the ship that trades with other towns by the sea.
//   life.port: see quay.js, or null · life.boat: the fishing boat while it is out { p: who, q: 'out' | 'fish' | 'home', s: metres from its berth, n: caught, h: hours of fishing }
//   life.trade.sea: { off, q: 'port' | 'load' | 'board' | 'out' | 'away' | 'home' | 'unload', next, to, w, days, load, todo, done (loads carried), since, s, p: the sailor aboard, back, flip: it lies the other way round, last }
export const HOLD = 220, AT_SEA = new Set(['out', 'away', 'home']);
const FAST = { ship: 3.2, boat: 2.2 }, dist = (p, q) => Math.hypot(p.x - q[0], p.y - q[1]);
export const seaOf = (life) => life.trade?.sea || null, isAboard = (life, id) => (life.boat?.p === id ? 'boat' : AT_SEA.has(seaOf(life)?.q) && seaOf(life).p === id ? 'ship' : '');

// The dock that serves the town is this one now (or none does). What was under way is brought ashore when it is another.
const lies = (p) => (p ? JSON.stringify([p.id, p.gate, p.by, p.stack, p.boat?.by, p.ship?.by]) : '');
// → whether the quay lies otherwise than before: whoever was at work on it looks for work anew
export function setPort(life, port) {
  const before = lies(life.port); change(life, port); if (before === lies(life.port)) return false;
  for (const p of life.people) if ((p.act?.sea && !isAboard(life, p.id)) || p.act?.haul || p.act?.quay || p.act?.site === 'port') { p.act = null; p.path = null; } return true;
}
function change(life, port) {
  const was = life.port; if (port?.cut) port = null; if (was?.id === port?.id) { if (port) life.port = port; return; }
  const S = seaOf(life); if (S) { for (const [k, n] of Object.entries(S.load || {})) put(life, k, n); const { off, last } = S; life.trade.sea = { ...(off ? { off } : {}), q: 'port', next: (life.at || 0) + 6, ...(last ? { last } : {}) }; for (const p of life.people) if (p.act?.k === 'trek' && life.trade.out?.p !== p.id) { p.act = null; p.path = null; } }
  if (life.boat) { put(life, 'fish', Math.floor(life.boat.n || 0)); life.boat = null; } for (const p of life.people) if (p.act?.sea || p.act?.haul || p.act?.quay) { p.act = null; p.path = null; } life.port = port || null;
}

// ── what there is to do ──
export function fisherWork(p, life, env, rnd) {
  const P = life.port, i = life.people.filter((q) => q.job === 'fisher').indexOf(p), hour = env.hour ?? 9, room = craftFor('fisher', life);
  if (P.boat && !life.boat && room && hour >= 5 && hour < 14.5 && !(env.rain > 0.6) && !life.people.some((q) => q !== p && q.act?.sea) && rnd() < 0.8) return { at: P.boat.by, sea: true, long: 12 };
  const taken = life.people.filter((q) => q !== p && q.act?.quay).map((q) => q.act.quay - 1), free = P.fish.map((_, k) => k).filter((k) => !taken.includes(k)); if (!free.length) return P.fish.length ? null : { at: P.stack, long: 1 }; const k = free[(Math.max(0, i) * 3 + Math.floor(rnd() * 2)) % free.length], [x, y, face] = P.fish[k]; return { at: [x, y], quay: k + 1, face };
}
// from the store to the ship, or from the ship to the store, a crate at a time
export function dockWork(p, life) {
  const P = life.port, q = seaOf(life)?.q, busy = q === 'load' || q === 'unload', i = life.people.filter((o) => o.job === 'docker').indexOf(p), off = [[0, 0], [0.8, 0.3], [-0.7, 0.5], [0.2, -0.8]][Math.max(0, i) % 4], spot = (s) => [s[0] + off[0], s[1] + off[1]];
  const [from, to] = q === 'unload' ? [P.by, P.store] : [P.store, busy ? P.by : P.stack], here = dist(p, spot(from)) < 1.7 && !p.act?.load; return { at: spot(here ? to : from), haul: true, load: here, long: busy ? 0.04 : here ? 0.3 : 0.1 };
}
export function carried(life) { const S = seaOf(life); if (S && (S.q === 'load' || S.q === 'unload')) S.done += 1; }
export function castOff(life, p) { if (life.boat) return false; life.boat = { p: p.id, q: 'out', s: 0, n: 0, h: 0 }; return true; }
const hasPort = (t, P) => t.port && t.port === P.sea;
export const havens = (life, town) => (life.port ? (town.partners?.() || []).filter((t) => hasPort(t, life.port)) : []);

// Some hours go by. pace: metres walked in an hour of the clock (see life.js)
export function harbourOn(life, town, env, dt, { pace, rnd, tell }) {
  const P = life.port; if (!P) return; const free = (p) => { if (p) { p.act = null; p.path = null; p.chat = null; } };
  // ── the fishing boat ──
  const B = life.boat; if (B && !P.boat) { put(life, 'fish', Math.floor(B.n)); free(life.people.find((q) => q.id === B.p)); life.boat = null; } else if (B) {
    const far = wayLength(P.boat.way), go = pace * FAST.boat * dt * speedAt(P.boat, B.s), p = life.people.find((q) => q.id === B.p);
    if (B.q === 'out') { B.s += go; if (B.s >= far) { B.s = far; B.q = 'fish'; } } else if (B.q === 'fish') { B.h += dt; B.n += dt * 4.5 * handy(life); if (B.h > 2.4 || env.hour > 17 || env.hour < 4 || env.rain > 0.8 || !p) B.q = 'home'; }
    else { B.s -= go; if (B.s <= 0) { const n = Math.floor(B.n); if (n) { put(life, 'fish', n); if (p) pay(life, p, n * 0.25); tell('catch', { ...(p ? { p: p.id } : {}), g: ['fish', n] }); } if (p) { [p.x, p.y] = P.boat.by; free(p); } life.boat = null; } }
  }
  // ── the trading ship ──
  const T = (life.trade ||= { next: env.at + 20 }), S = (T.sea ||= { q: 'port', next: env.at + 5 }), V = P.ship; if (!V) return; const L = wayLength(V.way), go = pace * FAST.ship * dt * speedAt(V, S.s || 0), crew = S.p && life.people.find((q) => q.id === S.p);
  if (S.q === 'port') {
    if (T.off || S.off || env.at < (S.next ?? 0) || env.hour < 6 || env.hour > 15 || !life.people.length) return; const all = havens(life, town); if (!all.length && P.sea !== 'sea') { S.next = env.at + 24; return; }
    const t = all.length ? all.reduce((a, b) => { const v = (q) => (q.life ? 0.6 : 0) - q.sail * 0.2 + rnd() * 1.2; return v(b) > v(a) ? b : a; }) : { id: 'overseas', name: 'a harbour far away', sail: 2.5 }, load = loadUp(life, HOLD, 5); if (!Object.keys(load).length && !(lacks(life).length && life.coin > 8)) { S.next = env.at + 24; return; }
    const n = Object.values(load).reduce((q, v) => q + v, 0); Object.assign(S, { q: 'load', to: t.id, w: t.name, days: t.sail, load, todo: Math.max(3, Math.min(12, Math.round(Math.sqrt(n) * 1.1))), done: 0, since: env.at, s: 0, p: null });
  } else if (S.q === 'load') {
    S.done += dt * 0.6; if (S.done < S.todo || env.hour < 5 || env.hour > 18) return; S.done = S.todo; S.q = 'board'; S.since = env.at; const p = life.people.find((q) => q.job === 'sailor' && !q.held && !q.order && !isAboard(life, q.id) && q.act?.k !== 'sleep' && q.act?.k !== 'trek'); if (p) { S.p = p.id; p.act = { k: 'trek', long: 1, at: V.by, to: V.by, there: false, in: false }; p.path = null; p.chat = null; }
  } else if (S.q === 'board') {
    if (crew && !(crew.act?.k === 'trek' && crew.act.there)) { if (env.at - S.since < 1.5) return; S.p = null; if (crew.act?.k === 'trek') free(crew); } S.q = 'out'; S.s = 0; tell('sail', { ...(S.p ? { p: S.p } : {}), w: S.w, s: Object.entries(S.load) });
  } else if (S.q === 'out') { S.s += go; if (S.s >= L) { S.s = L; S.q = 'away'; const at = env.at + S.days * 24, h = ((at % 24) + 24) % 24; S.back = at + (h < 8 ? 8 - h : h > 14 ? 32 - h : 0); } }
  else if (S.q === 'away') { if (env.at >= S.back) S.q = 'home'; }
  else if (S.q === 'home') { S.s -= go; if (S.s <= 0) { S.s = 0; S.q = 'unload'; S.done = 0; S.since = env.at; if (comesHome(V)) S.flip = true; else delete S.flip; if (crew) { [crew.x, crew.y] = V.by; crew.coin = (crew.coin || 0) + 3; free(crew); } S.p = null; } }
  else { // (its goods change hands when the last of it is ashore)
    S.done += dt * 0.6; if (S.done < S.todo) return; const t = (town.partners?.() || []).find((q) => q.id === S.to) || { id: S.to, name: S.w }, r = deal(life, t, S.load || {}, 1.1, HOLD), { off, flip } = S; T.sea = { ...(off ? { off } : {}), ...(flip ? { flip } : {}), q: 'port', next: env.at + 22 + rnd() * 26, last: { at: env.at, w: S.w, ...r } }; tell('ship', { w: S.w, s: r.sold, b: r.got });
  }
}

// Where its two boats are at this moment → { ship, boat }: each { x, y, h, s, way: whether it moves } or null while it is far away
export function boatsNow(life) {
  const P = life.port, S = seaOf(life), B = life.boat, out = { ship: null, boat: null }; if (!P) return out; const q = S?.q || 'port';
  if (P.ship && q !== 'away') out.ship = { ...sailing(P.ship, q === 'out' || q === 'home' ? S.s : 0, q === 'home', !!S?.flip), s: S?.s || 0, moves: q === 'out' || q === 'home', left: wayLength(P.ship.way) - (S?.s || 0) };
  if (P.boat) out.boat = { ...sailing(P.boat, B?.s || 0, B?.q === 'home'), s: B?.s || 0, moves: !!B && B.q !== 'fish', fishing: B?.q === 'fish' }; return out;
}
const HOURS = (n) => (n < 1 ? 'within the hour' : n < 20 ? `in ${Math.round(n)} hour${Math.round(n) === 1 ? '' : 's'}` : `in ${Math.max(1, Math.round(n / 24))} day${Math.round(n / 24) > 1 ? 's' : ''}`);
export const shipWords = (life) => { const S = seaOf(life), q = S?.q || 'port', w = S?.w; return { port: 'In harbour, waiting for cargo', load: `Being loaded for ${w}`, board: `About to sail for ${w}`, out: `Sailing for ${w}`, away: `At sea, on the voyage to ${w}. Back ${HOURS((S?.back || 0) - (life.at || 0))}`, home: `Coming home from ${w}`, unload: `Being unloaded, back from ${w}` }[q]; };
export const boatWords = (life) => { const B = life.boat; return !B ? 'Tied up at the quay' : B.q === 'out' ? 'Going out to fish' : B.q === 'home' ? `Coming home with ${Math.floor(B.n)} fish` : `Out fishing: ${Math.floor(B.n)} fish so far`; };
export const HANDS = { fisher: 'to fish', docker: 'to carry cargo', sailor: 'to sail with the ship' };
// somebody of the town takes up work at the harbour: those without work first, then from the trade that has most hands; never somebody with a lore card who has work
export function findHand(life, job, isMade) {
  const n = (k) => life.people.filter((p) => p.job === k).length, may = life.people.filter((p) => !p.held && !isAboard(life, p.id) && life.trade?.out?.p !== p.id && p.job !== 'child' && !HANDS[p.job] && (p.job === 'none' || (isMade(p.id) && n(p.job) > 1))).sort((a, b) => (b.job === 'none') - (a.job === 'none') || n(b.job) - n(a.job)); const p = may[0]; if (!p) return null; p.job = job; p.act = null; p.path = null; return p;
}
