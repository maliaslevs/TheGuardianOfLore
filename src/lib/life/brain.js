import { ACTS, holds } from './acts';
import { JOBS } from './jobs';
import { NEED_KEYS, likes, shiftOf } from './needs';
import { farmTasks } from './farm';
import { herdTasks } from './herd';
import { tieOf } from './ties';
import { craftFor } from './goods';
import { buildTasks } from './grow';
import { dockWork, fisherWork } from './harbour';
import { fishingSpot } from './seafood';

// How somebody decides what to do next, all by themselves. Everything they could do is weighed: how much it helps
// with what they lack, whether it is the time for it, their work, what they are like, the habits they were given,
// the weather and how far it is. The best wins, with a little whim in it, so no two days are quite the same.
export const bedOf = (p) => (p.job === 'child' ? 20 : 22) + shiftOf(p), riseOf = (p) => (p.rise ?? 6.5) + shiftOf(p);
export const isNight = (p, h) => { const a = ((bedOf(p) % 24) + 24) % 24, b = ((riseOf(p) % 24) + 24) % 24; return a > b ? h >= a || h < b : h >= a && h < b; };
const dist = (p, s) => Math.hypot(s.x - p.x, s.y - p.y);
const nearest = (p, list, rnd) => list.reduce((a, s) => { const d = dist(p, s) * (0.75 + rnd() * 0.5); return !a || d < a.d ? { s, d } : a; }, null)?.s || null;

// Where they would do it. → { site, ...more } or null when the town has nowhere for it
export function placeFor(k, p, life, town, rnd) {
  const of = (kind) => town.sites.filter((s) => s.kind === kind), home = town.byId.get(p.home);
  for (const kind of ACTS[k].at) {
    if (kind === 'home' || kind === 'porch') { if (home) return { site: home.id }; if (kind === 'porch') continue; const s = nearest(p, of('square'), rnd); if (s) return { site: s.id, rough: true }; continue; } // (without a house: by the fire)
    if (kind === 'street') { const l = town.streets.length ? town.streets[Math.floor(rnd() * town.streets.length)].p : null, s = !l && town.sites[Math.floor(rnd() * town.sites.length)], [x, y] = l ? l[Math.floor(rnd() * l.length)] : [s.x + (rnd() - 0.5) * 8, s.y + (rnd() - 0.5) * 8]; return { at: [x, y] }; }
    if (kind === 'friend') { const f = life.people.filter((q) => q !== p && q.home && q.home !== p.home && tieOf(p, q.id) > 0.3 && q.act?.in && q.act.site === q.home && q.act.k !== 'sleep' && town.byId.has(q.home)); if (f.length) return { site: f[Math.floor(rnd() * f.length)].home }; continue; }
    if (kind === 'pen') { const f = life.pens.filter((q) => life.beasts.some((b) => b.pen === q.id)); if (f.length) return { pen: f[Math.floor(rnd() * f.length)].id }; continue; }
    if (kind === 'shore') { const f = fishingSpot(p, life, rnd, life.people.indexOf(p)); if (f) return f; continue; }
    if (kind === 'here') return { at: [p.x, p.y] };
    if (kind === 'work') return workFor(p, life, town, null, rnd);
    const s = nearest(p, of(kind), rnd); if (s) return { site: s.id };
  } return null;
}
// out beyond the last houses, each on their own side of the town, where the wood and the stone come from
const wild = (p, town, rnd) => { const [x0, y0, x1, y1] = town.box, a = [...p.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 628, 7) / 100 + (rnd() - 0.5) * 0.3, at = [(x0 + x1) / 2 + Math.cos(a) * ((x1 - x0) / 2 + 5), (y0 + y1) / 2 + Math.sin(a) * ((y1 - y0) / 2 + 5)]; return town.ways ? town.ways.stand(...at) : at; };
// What there is to do for their work; people without work of their own lend a hand in the fields.
export function workFor(p, life, town, env, rnd) {
  const job = JOBS[p.job] || JOBS.none, e = env || life.env || {};
  const pick = (tasks, what) => { const t = tasks.find((q) => !life.people.some((o) => o !== p && o.act?.task?.id === q.id && o.act.task.kind === q.kind)); return t && { task: { of: what, kind: t.kind, id: t.id }, want: t.want }; };
  const build = () => { const t = buildTasks(life).find((q) => life.people.filter((o) => o !== p && o.act?.task?.id === q.id).length < 4); return t && { task: { of: 'build', kind: t.kind, id: t.id }, want: t.want }; };
  if (job.tasks === 'build') return build() || (craftFor('woodcutter', life) ? { at: wild(p, town, rnd), craft: 'woodcutter' } : null);
  if (job.tasks) return (job.tasks === 'farm' ? pick(farmTasks(life, e), 'farm') : pick(herdTasks(life), 'herd')) || (job.tasks === 'farm' ? pick(herdTasks(life), 'herd') : pick(farmTasks(life, e), 'farm'));
  if (p.job === 'none') return pick(farmTasks(life, e), 'farm') || pick(herdTasks(life), 'herd') || build(); if (!job.at) return null;
  if ((life.port || life.shore) && p.job === 'fisher') return fisherWork(p, life, e, rnd); if (life.port && p.job === 'docker') return dockWork(p, life);
  if (job.at[0] === 'wild') return { at: wild(p, town, rnd) };
  if (job.at[0] === 'round') { const s = town.sites[Math.floor(rnd() * town.sites.length)]; return s && { site: s.id, out: true, brief: true }; }
  for (const kind of job.at) { const s = kind === 'home' ? town.byId.get(p.home) : nearest(p, town.sites.filter((q) => q.kind === kind), rnd); if (s) return { site: s.id, out: !s.door }; } return null;
}
export function weigh(k, p, life, town, env, rnd) {
  const a = ACTS[k]; if (a.hidden || (a.only && a.only !== p.job)) return -9; const h = env.hour, night = isNight(p, h); let v = 0;
  for (const n of NEED_KEYS) { const g = a.gives[n]; if (g > 0) v += Math.min(1, g * 1.6) * (1 - p.needs[n]) ** 2 * 2.6; }
  v += likes(p, a.tags) * 0.7;
  if (k === 'sleep') v += night ? 2.6 : p.needs.rest < 0.14 ? 2 : -1.2; else if (night && k !== 'eat') v -= 1.5;
  if (k === 'eat') v += (a.when(h) - 0.35) * 0.7 * (1 - p.needs.food) * 2 + (p.needs.food < 0.45 ? 0.5 + (0.45 - p.needs.food) * 7 : p.needs.food > 0.8 ? -1.2 : 0); else if (a.when) v += (a.when(h) - 1) * 1.6;
  if (k === 'work') { const [from, to] = JOBS[p.job]?.hours || [9, 15], on = h >= from && h < to; v += p.job === 'child' ? -9 : p.job === 'none' ? (on ? 0.35 : -3) : on ? 1.5 : -3; }
  if (a.open && env.rain > 0.35) v -= 0.8 * env.rain; for (const r of p.habits || []) if (r.do === k && holds(r, p, env)) v += 3.4 - (a.when ? (a.when(h) - 1) * 1.6 : 0); // (at whatever hour it was asked for)
  return v;
}
// → { k, long (hours), ...where } the next thing they do
// A habit whose time has come, and that they aren't following: they leave off what they were doing for it, once a day.
export const calls = (p, env) => (p.habits || []).find((r, i) => ['time', 'season'].includes(r.w) && p.act?.k !== r.do && holds(r, p, env) && (p.kept?.[i] ?? -1) !== env.day);
export function decide(p, life, town, env, rnd) {
  const made = (k, w) => { const [a, b] = w.brief ? [0.15, 0.4] : ACTS[k].long; return { k, long: a + (b - a) * rnd(), ...w }; };
  if (p.order && typeof p.order === 'object') { const { at } = p.order; p.order = null; return { k: 'wait', long: 0.5, at }; } // (sent somewhere)
  if (p.order) { const k = p.order, w = ACTS[k] && (k === 'work' ? workFor(p, life, town, env, rnd) : placeFor(k, p, life, town, rnd)); p.order = null; if (w) return made(k, w); }
  if (p.held) return made('wait', { at: [p.x, p.y] });
  const all = Object.keys(ACTS).map((k) => [k, weigh(k, p, life, town, env, rnd) + rnd() * 0.35]).sort((a, b) => b[1] - a[1]);
  for (const [k, v] of all) { if (v < -5) break; const w = k === 'work' ? workFor(p, life, town, env, rnd) : placeFor(k, p, life, town, rnd); if (w) return made(k, w); }
  return made('wait', { at: [p.x, p.y] });
}
