import { FOODS, has, priceOf, put, wantOf } from './goods';

// Trade between towns. Every few days a merchant takes what the town has to spare to another town and comes back with what it lacks.
// A town without a merchant is visited by a pedlar now and then, who pays less and asks more.
//   life.trade: { off, next: when somebody sets out again, out: { p, to, w (its name), load: { good: how much }, back: when they return } | null, last }
//   a partner: { id, name, days (there and back), life: its own, when people live there, change(f) }
const CARGO = 70, LACKS = ['iron', 'tools', 'cloth', 'wood', 'stone', 'bread', 'grain', 'wool', 'fish'];
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };
export const spare = (life) => Object.entries(life.store).map(([k, v]) => [k, Math.floor(v - wantOf(life, k) * (FOODS[k] ? 1.6 : 2))]).filter(([k, n]) => n >= 1 && n * priceOf(k) >= 0.5).sort((a, b) => b[1] * priceOf(b[0]) - a[1] * priceOf(a[0]));
export const lacks = (life) => LACKS.map((k) => [k, Math.ceil(wantOf(life, k) - has(life, k))]).filter(([k, n]) => n >= 1 && has(life, k) < wantOf(life, k) * 0.7).sort((a, b) => has(life, a[0]) / wantOf(life, a[0]) - has(life, b[0]) / wantOf(life, b[0]));
// what a town pays for a thing, or asks for it: more for what it is short of. Where nobody is known to live, each place has its own taste, always the same
const rate = (t, k) => (t.life ? Math.max(0.7, Math.min(1.5, 1.5 - (has(t.life, k) / Math.max(1, wantOf(t.life, k))) * 0.4)) : 0.8 + hash(`${t.id}${k}`) * 0.5);
export const knownFor = (t) => LACKS.reduce((a, b) => (rate(t, b) < rate(t, a) ? b : a));
// takes from the stores what is worth carrying, up to a cart full (or a ship's hold, see harbour.js)
export function loadUp(life, most = CARGO, kinds = 3) { const load = {}; let room = most; for (const [k, n] of spare(life)) { const take = Math.min(n, Math.floor(Math.min(room, most * 0.45) / priceOf(k))); if (take < 1) continue; load[k] = take; room -= take * priceOf(k); put(life, k, -take); if (room < 1 || Object.keys(load).length >= kinds) break; } return load; }
// The goods change hands. → { sold, got: [[what, how much]…], coin: what is left over }
export function deal(life, t, load, cut = 1, most = CARGO) {
  let coin = 0; const sold = [], got = [], theirs = t.life; let purse = theirs ? theirs.coin : Infinity, paid = 0;
  for (const [k, n] of Object.entries(load)) { const each = priceOf(k) * rate(t, k) * cut, can = Math.min(n, Math.floor(purse / each)); if (can < n) put(life, k, n - Math.max(0, can)); if (can < 1) continue; coin += can * each; purse -= can * each; sold.push([k, can]); }
  const budget = coin + life.coin * 0.6; for (const [k, n] of lacks(life)) { if (load[k]) continue; const each = (priceOf(k) * rate(t, k) * 1.1) / cut, there = theirs ? Math.floor(has(theirs, k) - wantOf(theirs, k)) : Infinity, buy = Math.min(n, there, Math.floor((budget - paid) / each), Math.floor((most * 0.4) / priceOf(k))); if (buy < 1) continue; paid += buy * each; got.push([k, buy]); put(life, k, buy); if (got.length >= (most > CARGO ? 5 : 3)) break; }
  coin -= paid; life.coin = Math.max(0, life.coin + coin);
  if (theirs && (sold.length || got.length)) t.change((l) => { for (const [k, n] of sold) put(l, k, n); for (const [k, n] of got) put(l, k, -n); l.coin = Math.max(0, l.coin - coin); });
  return { sold, got, coin };
}
// Once an hour or so. tell(kind, facts) · edge(): a spot where the road leaves the town · town.partners(): the other towns
export function tradeOn(life, town, env, rnd, tell) {
  const T = (life.trade ||= { next: env.at + 20 }), others = () => town.partners?.() || [];
  if (T.out) { if (env.at < T.out.back) return; const { p: id, to, w, load } = T.out, p = life.people.find((q) => q.id === id), t = others().find((q) => q.id === to) || { id: to, name: w }, r = deal(life, t, load); T.out = null; T.next = env.at + 30 + rnd() * 30; if (p) { if (p.act?.k === 'trek') { p.act = null; p.path = null; } p.coin = (p.coin || 0) + 2; } T.last = { at: env.at, w, ...r }; if (r.sold.length || r.got.length) tell('trade', { ...(p ? { p: id } : {}), w, s: r.sold, b: r.got }); else tell('back', { p: id, w }); return; }
  if (T.off || env.at < (T.next ?? 0) || env.hour < 7.5 || env.hour > 11 || !life.people.length) return; const much = spare(life).reduce((n, [k, v]) => n + v * priceOf(k), 0); if (much < 10 && !(lacks(life).length && life.coin > 8)) { T.next = env.at + 24; return; }
  const p = life.people.find((q) => q.job === 'merchant' && !q.held && !q.order && q.act?.k !== 'sleep' && q.act?.k !== 'swim');
  if (!p) { if (life.people.some((q) => q.job === 'merchant' && !q.held)) return; const t = { id: `road${Math.floor(rnd() * 5)}`, name: '' }, r = deal(life, t, loadUp(life), 0.75); T.next = env.at + 96 + rnd() * 96; if (r.sold.length || r.got.length) { T.last = { at: env.at, w: '', ...r }; tell('pedlar', { s: r.sold, b: r.got }); } return; }
  const all = others(), t = all.length ? all.reduce((a, b) => { const score = (q) => (q.life ? 0.5 : 0) - q.days * 0.25 + rnd() * 1.2; return score(b) > score(a) ? b : a; }) : { id: 'far', name: 'the next town', days: 2 };
  T.out = { p: p.id, to: t.id, w: t.name, load: loadUp(life), back: env.at + t.days * 24 + 5 }; p.act = { k: 'trek', long: 1, at: edgeOf(town, rnd), to: null, there: false, in: false }; p.act.to = town.ways ? town.ways.stand(...p.act.at) : p.act.at; p.path = null; p.chat = null;
}
// where one leaves the town: the end of a street that is furthest out, or the edge of what is built
export function edgeOf(town, rnd) {
  const [x0, y0, x1, y1] = town.box, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, ends = town.streets.flatMap((l) => (l.p.length ? [l.p[0], l.p.at(-1)] : [])).map((q) => [q, Math.hypot(q[0] - mx, q[1] - my)]).sort((a, b) => b[1] - a[1]).slice(0, 2);
  if (ends.length) return ends[Math.floor(rnd() * ends.length)][0]; const a = rnd() * Math.PI * 2; return [mx + Math.cos(a) * ((x1 - x0) / 2 + 5), my + Math.sin(a) * ((y1 - y0) / 2 + 5)];
}
