import { yearOf } from './seasons';
import { absoluteDayToDate, dateToAbsoluteDay, formatDate } from './planetaryCalendar';

// How time on one planet or universe compares with time on any other, in any universe.
//
// A place is a planet or a whole universe. Left alone, a planet keeps its universe's time, and
// universes run beside each other in real time (each at its own star date speed). A place can also
// be tied to one other: "100 years pass here for every 1 year on Earth, and it was that day there
// when it was this day here". As every place is tied to one other at most and never in a circle,
// no two ties can disagree, and any two places can be compared through what they are tied to.
//
// Kept on the World or Universe (field `time_flow`, JSON), in the writer's own numbers:
//   { to: id of the other place, years: this many years here, per: for this many there,
//     here, there: the moment when they met, on each, set: when it was tied (ISO),
//     pace: what follows from it in real time (see timeOf), was: a universe's own speed before }
// A moment is { y: year of the place's calendar, s: seconds since that year began }: a star date
// billions of years away is too big a number to hold seconds (as in worldClock.js).

const DAY = 86400, num = Number, fin = Number.isFinite;
const moment = (m) => (m && fin(m.y) && fin(m.s) ? { y: m.y, s: m.s } : null);

export function parseTie(text) {
  let t; try { t = typeof text === 'string' ? JSON.parse(text || 'null') : text; } catch { return null; }
  if (!t || typeof t.to !== 'string' || !t.to || !(num(t.years) > 0) || !(num(t.per) > 0) || !fin(num(t.years)) || !fin(num(t.per))) return null;
  const here = moment(t.here), there = moment(t.there);
  if (!here || !there) return null;
  const p = t.pace && [t.pace.value, t.pace.time, t.pace.speed].every(fin) ? t.pace : null;
  return { to: t.to, years: num(t.years), per: num(t.per), here, there, set: t.set || '', ...(p && { pace: p }), ...(fin(t.was) && { was: t.was }) };
}

// The universe as a planet sees its time: a tied planet has a star date of its own, which runs at
// its own pace. Give the result to anything that asks a universe for its current star date.
export function timeOf(world, universe) {
  const pace = universe && parseTie(world?.time_flow)?.pace;
  return pace ? { ...universe, stardate_anchor_value: pace.value, stardate_anchor_time: pace.time, stardate_speed: pace.speed, default_event_stardate: null, tied: true } : universe;
}
// A star date of one planet, told in another's (or in the universe's own, without a planet). Within one universe.
export function moveStardate(at, universe, from, to) {
  const a = timeOf(from, universe), b = timeOf(to, universe), was = num(at);
  if (a === b || !fin(was) || !(a.stardate_speed ?? 1) || a.stardate_anchor_time == null || b.stardate_anchor_time == null) return at;
  const real = a.stardate_anchor_time + (was - (a.stardate_anchor_value ?? 0)) / (a.stardate_speed ?? 1);
  return (b.stardate_anchor_value ?? 0) + (real - b.stardate_anchor_time) * (b.stardate_speed ?? 1);
}

const newest = (list) => [...list].sort((a, b) => String(b.updated_date || '').localeCompare(String(a.updated_date || '')));

/** Everything about time for a set of records. now: real time in seconds. ties: { [place id]: tie or null }, tried out instead of the saved ones. */
export function createTimes({ universes = [], worlds = [], calendars = [], eras = [] }, { now = () => Date.now() / 1000, ties = {} } = {}) {
  const uni = new Map(universes.map((u) => [u.id, u])), wor = new Map(worlds.map((w) => [w.id, w])), star = new Map(), own = new Map();
  for (const c of newest(calendars)) { if (c.world_id) { if (!own.has(c.world_id)) own.set(c.world_id, c); } else if (!star.has(c.universe_id)) star.set(c.universe_id, c); }
  const tieOf = (r) => (r.id in ties ? ties[r.id] : parseTie(r.time_flow));

  // How long a year is. Without a calendar of its own: once round its star (a moon goes with its planet).
  const orbit = (w, seen = new Set()) => {
    if (!w || seen.has(w.id)) return 0; seen.add(w.id);
    if (w.planet_type === 'moon' && wor.has(w.parent_id)) { const p = wor.get(w.parent_id), c = own.get(p.id); return c ? secondsIn(yearOf(c)) : orbit(p, seen); }
    const days = num(w.orbital_period_days); if (!(days > 0)) return 0;
    return days * (w.semi_major_axis_au || w.semi_major_axis_km ? DAY : (num(w.sidereal_day_hours) || 24) * 3600);
  };
  const secondsIn = (year) => year.days * year.hours * 3600;
  const place = (r, universe, world) => {
    const mine = world ? own.get(world.id) : star.get(universe.id), cal = mine || star.get(universe.id) || null, year = yearOf(cal), Y = secondsIn(year), round = world && !mine ? orbit(world) : 0;
    const list = eras.filter((e) => e.universe_id === universe.id && (!e.world_id || e.world_id === world?.id)).map((e) => ({ ...e, own: !!e.world_id }));
    return { id: r.id, kind: world ? 'world' : 'universe', name: r.name || 'Unnamed', universe, world, cal, year, Y, L: year.hours * 3600, yearSecs: round || Y, yearFrom: mine ? 'calendar' : round ? 'orbit' : cal ? 'star' : 'none', tie: tieOf(r), eras: list };
  };
  const places = new Map();
  for (const u of universes) places.set(u.id, place(u, u, null));
  for (const w of worlds) if (uni.has(w.universe_id)) places.set(w.id, place(w, uni.get(w.universe_id), w));
  // a pocket universe that follows a planet's timeline has no time of its own: it is that planet's
  const real = (id) => { const w = places.get(id)?.world, to = w?.is_pocket_universe && w.pocket_timeline_world_id; return to && to !== id && places.has(to) ? to : id; };
  const get = (id) => places.get(real(id)) || null;

  // --- moments ---
  const split = (p, secs) => { let y = Math.floor(secs / p.Y), s = secs - y * p.Y; if (s < 0) { y -= 1; s += p.Y; } if (s >= p.Y) { y += 1; s = Math.max(0, s - p.Y); } return { y, s }; };
  const add = (p, m, secs) => { const r = split(p, m.s + secs); return { y: m.y + r.y, s: r.s }; };
  const diff = (p, a, b) => (a.y - b.y) * p.Y + (a.s - b.s);
  const fromStardate = (p, at) => split(p, num(at || 0) - p.year.epoch);
  const toStardate = (p, m) => p.year.epoch + m.y * p.Y + m.s;

  // --- how each place runs: it was `O` there when its root universe had counted `T` seconds, and `f` seconds pass there for each of those ---
  const known = new Map();
  const run = (id, seen = new Set()) => {
    const p = get(id); if (!p) return null; if (known.has(p.id)) return known.get(p.id);
    const next = new Set(seen).add(p.id), q = p.tie && get(p.tie.to), ok = q && !next.has(q.id), base = ok ? run(q.id, next) : null;
    let r;
    if (base && !base.circle) { const k = (p.tie.years * p.yearSecs) / (p.tie.per * q.yearSecs); r = { root: base.root, O: p.tie.here, T: base.T + diff(q, p.tie.there, base.O) / base.f, f: base.f * k, S: toStardate(p, p.tie.here), tied: true }; }
    else if (p.kind === 'universe') { const S = num(p.universe.stardate_anchor_value) || 0; r = { root: p.id, O: fromStardate(p, S), T: 0, f: 1, S }; }
    else { const u = next.has(p.universe.id) ? null : run(p.universe.id, next); if (!u) return { circle: true }; r = { ...u, O: fromStardate(p, u.S), tied: false }; }
    known.set(p.id, r); return r;
  };
  const rootOf = (r) => { const u = uni.get(r.root), v = u.stardate_speed; return { speed: v == null || !fin(num(v)) ? 1 : num(v), from: u.stardate_anchor_time ?? null }; };
  const counted = (r, t) => { const { speed, from } = rootOf(r); return from == null ? 0 : (t - from) * speed; };
  const speedOf = (id) => { const r = run(id); return r ? r.f * rootOf(r).speed : 0; }; // seconds there for each real one

  const api = {
    places: [...places.values()], get, isAlias: (id) => real(id) !== id, add: (id, m, secs) => add(get(id), m, secs), secondsBetween: (id, a, b) => diff(get(id), a, b), toStardate: (id, m) => toStardate(get(id), m), fromStardate: (id, at) => fromStardate(get(id), at), speedOf,
    now(id, t = now()) { const p = get(id), r = run(id); return p && r ? add(p, r.O, (counted(r, t) - r.T) * r.f) : null; },
    // the moment there when it is m here; null when that can't be said, because a universe's time is stopped
    convert(id, m, toId) {
      const p = get(id), q = get(toId); if (!p || !q || !m) return null; if (p.id === q.id) return m;
      const a = run(id), b = run(toId), tau = a.T + diff(p, m, a.O) / a.f;
      if (a.root === b.root) return add(q, b.O, (tau - b.T) * b.f);
      const A = rootOf(a), B = rootOf(b); if (!A.speed || !B.speed) return null;
      const t = now(), real = (A.from ?? t) + tau / A.speed; return add(q, b.O, ((real - (B.from ?? t)) * B.speed - b.T) * b.f);
    },
    // seconds that pass there for each second here; null when time here is stopped
    ratio(id, toId) { const a = run(id), b = run(toId); if (!a || !b) return null; if (a.root === b.root) return b.f / a.f; const v = rootOf(a).speed; return v ? (b.f * rootOf(b).speed) / (a.f * v) : null; },
    // how many years go by there in n years here, each in its own years
    years(id, toId, n = 1) { const k = api.ratio(id, toId); if (k == null) return null; const p = get(id), q = get(toId), t = p.tie, back = q.tie; if (p.id !== q.id && back?.to && get(back.to)?.id === p.id) return (n * back.years) / back.per; if (p.id !== q.id && t?.to && get(t.to)?.id === q.id) return (n * t.per) / t.years; return (n * p.yearSecs * k) / q.yearSecs; },
    yearsBetween: (id, a, b) => diff(get(id), a, b) / get(id).yearSecs,
    // does the time here hang on the time there?
    hangsOn(id, on) { const goal = get(on)?.id, seen = new Set(); let p = get(id); while (p && !seen.has(p.id)) { if (p.id === goal) return true; seen.add(p.id); p = (p.tie && get(p.tie.to)) || (p.kind === 'world' ? get(p.universe.id) : null); } return false; },
    // --- dates ---
    eraStart: (id, era) => { const p = get(id); return era && era.start_stardate != null && era.start_stardate !== '' ? fromStardate(p, era.start_stardate) : fromStardate(p, p.year.epoch); },
    eraAt(id, m) {
      const p = get(id), last = (list) => list.reduce((best, e) => { const from = api.eraStart(id, e); return diff(p, m, from) > -0.01 && (!best || diff(p, from, best.from) >= 0) ? { e, from } : best; }, null);
      return last(p.eras.filter((e) => e.own))?.e || last(p.eras.filter((e) => !e.own))?.e || null;
    },
    date(id, m, era = api.eraAt(id, m)) {
      const p = get(id), at = era ? split(p, diff(p, m, api.eraStart(id, era))) : m; let day = Math.floor(at.s / p.L + 1e-5), y = at.y; if (day >= p.year.days) { day -= p.year.days; y += 1; }
      const d = p.year.months.length ? absoluteDayToDate(day, p.year.months) : { month: 0, day: day + 1 }; return { era, year: y, month: d.month, day: d.day };
    },
    fromDate(id, { year, month = 1, day = 1, era = null }) { const p = get(id), d = p.year.months.length ? dateToAbsoluteDay(0, month || 1, day || 1, p.year.months) : (day || 1) - 1, m = era ? api.eraStart(id, era) : { y: 0, s: 0 }, r = add(p, m, d * p.L); return { y: r.y + Math.round(num(year) || 0), s: r.s }; },
    say(id, m) {
      if (!m) return 'time is stopped'; const p = get(id), d = api.date(id, m), short = (d.era?.abbreviation || '').trim(), epoch = (p.cal?.epoch_name || '').trim();
      if (!p.year.months.length) return `Year ${d.year.toLocaleString('en-US')}, day ${d.day.toLocaleString('en-US')}${d.era ? `, ${short || d.era.name}` : ''}`;
      const other = !!short && short.toUpperCase() !== epoch.toUpperCase();
      const before = m.y <= 0 && m.y > -1e5 && /^(CE|AD)$/i.test(epoch) ? ` (${(1 - m.y).toLocaleString('en-US')} BCE)` : ''; // as people know it
      return `${formatDate(d.year, d.month, d.day, { ...p.cal, months: p.year.months, epoch_name: other ? short : epoch })}${d.era && !short ? `, ${d.era.name}` : ''}${before}`;
    },
    // what every tied place has to know to run by itself → [{ place, pace }]
    paces(t = now()) { return api.places.filter((p) => get(p.id) === p && run(p.id)?.tied && p.tie).map((p) => ({ place: p, pace: { value: toStardate(p, api.now(p.id, t)), time: t, speed: speedOf(p.id) } })); },
    // the same with other ties
    with: (more) => createTimes({ universes, worlds, calendars, eras }, { now, ties: { ...ties, ...more } }),
  };
  return api;
}

export const longName = (p, times) => (p.kind === 'universe' ? `${p.name} (the whole universe)` : times && times.places.filter((q) => q.name.toLowerCase() === p.name.toLowerCase()).length < 2 ? p.name : `${p.name} (${p.universe.name})`);

/** A number of years in words a person would use: no long tails, but never a false 0. */
export function sayNumber(n) {
  const a = Math.abs(n); if (!fin(n)) return '?'; if (a === 0) return '0';
  if (a >= 1000) return Math.round(n).toLocaleString('en-US'); if (Math.abs(a - Math.round(a)) < 1e-9 * Math.max(1, a)) return String(Math.round(n));
  return a >= 0.01 ? String(num(n.toFixed(a >= 100 ? 1 : 2))) : String(num(n.toPrecision(2)));
}
export const sayYears = (n) => `${sayNumber(n)} ${sayNumber(n) === '1' ? 'year' : 'years'}`;
/** A span given in years, in whatever unit suits it (days there are that place's own). */
export function saySpan(place, years) {
  const secs = Math.abs(years) * place.yearSecs, days = secs / place.L; if (secs === 0) return 'no time'; if (Math.abs(years) >= 1) return sayYears(years);
  const some = (n, unit) => { const t = sayNumber(num(n.toFixed(n >= 10 ? 0 : 1))); return `${t} ${unit}${t === '1' ? '' : 's'}`; };
  return days >= 1 ? some(days, 'day') : secs >= 3600 ? some(secs / 3600, 'hour') : secs >= 60 ? some(secs / 60, 'minute') : secs >= 0.1 ? some(secs, 'second') : 'less than a second';
}

/**
 * Works out what tying `place` to `to` means, before anything is saved. here, there: the moment they meet
 * (left out: now, so no date jumps). When `to` already hangs on `place` the tie is laid the other way round,
 * which says the same. → { id, tie, place, to, before (its tie until now), swapped, times (as it would be) }
 */
export function planTie(times, { place, to, years, per = 1, here = null, there = null }) {
  let a = times.get(place), b = times.get(to), n = num(years), k = num(per), at = here, on = there;
  if (!a || !b) throw new Error('One of these places can’t be found.');
  if (a.id === b.id) throw new Error('A place can’t be compared with itself. Choose another planet or universe.');
  if (!(n > 0) || !(k > 0) || !fin(n) || !fin(k)) throw new Error('Both numbers of years have to be more than 0.');
  const swapped = times.hangsOn(b.id, a.id);
  if (swapped) { [a, b, n, k, at, on] = [b, a, k, n, on, at]; }
  const tie = { to: b.id, years: n, per: k, here: at || times.now(a.id), there: on || times.now(b.id), set: new Date().toISOString() };
  if (a.kind === 'universe') tie.was = a.tie?.was ?? (a.universe.stardate_speed ?? 1);
  return { id: a.id, tie, place: a, to: b, before: a.tie, swapped, times: times.with({ [a.id]: tie }) };
}
