import { absoluteDayToDate, dateToAbsoluteDay, formatDate } from './planetaryCalendar';
import { daylight, partOf, seasonAt, sunAt, yearOf, spellAt } from './seasons';
import { skyAt } from './sky';
import { getCurrentStardate } from './universalStardate';

// The clock of a planet: which day of its calendar it is there, what time, and so
// which season. It runs by itself from the first time you are there (`auto`: nobody has set it
// yet, so it is only kept on this device), unless somebody has turned it off.
// Its time is a star date (in seconds, as everywhere else), so it means the same as the
// dates on the timeline. It runs while you are in the world and waits while you are away,
// unless it follows the universe's own star date, which never stops.
//
// Kept on the planet (field `clock`, JSON) and on this device; whichever was written last counts.
//   { at: the star date (or, with y, the seconds since year y began: see placeOf), pace: 'real' or how many minutes a day takes, held: stopped, follow, fields: planted fields grow with the year, t: when it was written } or { off: true, t }
export const PACES = [['real', 'As fast as real time'], [60, 'A day in an hour'], [24, 'A day in 24 minutes'], [10, 'A day in 10 minutes'], [2, 'A day in 2 minutes']];
const USUAL = { pace: 24, held: false, follow: false, fields: true }, keyOf = (id) => `gol-clock:${id}`;
export const parseClock = (s) => { try { const c = typeof s === 'string' ? JSON.parse(s || 'null') : s; if (!c || typeof c !== 'object') return null; if (c.off) return { off: true, t: Number(c.t) || 0 }; return Number.isFinite(c.at) ? { ...USUAL, at: c.at, ...(Number.isFinite(c.y) ? { y: c.y } : {}), pace: PACES.some(([p]) => p === c.pace) ? c.pace : USUAL.pace, held: !!c.held, follow: !!c.follow, fields: c.fields !== false, t: Number(c.t) || 0, ...(c.auto ? { auto: true } : {}) } : null; } catch { return null; } };
export const newerClock = (a, b) => (!a ? b : !b ? a : !!a.auto !== !!b.auto ? (a.auto ? b : a) : b.t > a.t ? b : a);
const DAY_SHOWN = 48; // seconds that a day takes when you watch it go by

// A star date billions of years away is too big a number to have seconds in it: added to, it stays as it is, and the
// clock would stand still. Such a time is kept as a year (y) and the seconds since that year began → { at, y }
const FAR = 1e13;
export function placeOf(at, year) { const all = at - year.epoch, Y = year.days * year.hours * 3600; if (!(Math.abs(all) > FAR)) return { at, y: undefined }; const rest = ((all % Y) + Y) % Y; return { at: rest, y: Math.round((all - rest) / Y) }; }

// What a star date is on a planet (y: see placeOf; abs is then counted from that year): the date, the time, the season, and how light it is.
export function readAt(at, calendar, year = yearOf(calendar), y = undefined) {
  const L = year.hours * 3600, all = (at - (y === undefined ? year.epoch : 0)) / L, abs = Math.floor(all + 1e-7), share = Math.max(0, all - abs), months = year.months, dated = months.length > 0;
  const day = dated ? ((abs % year.days) + year.days) % year.days : 0, s = seasonAt(year, day + share), lit = daylight(year.lean, s.look), sun = sunAt(share, lit), h = share * year.hours, spell = spellAt(abs + share);
  const date = dated ? absoluteDayToDate(abs, months) : null; if (date && y !== undefined) date.year += y;
  return { at, abs, share, day, date, ...s, lit, lean: year.lean, sun, spell, part: partOf(sun), sky: skyAt(sun, s.look, year.lean, spell), time: timeWords(h), when: date ? formatDate(date.year, date.month, date.day, { ...calendar, months }) : `Day ${((y || 0) * year.days + abs + 1).toLocaleString('en-US')}` };
}
export const timeWords = (hours) => { const m = Math.floor(hours * 60 + 1e-6); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

const local = { get(id) { try { return parseClock(localStorage.getItem(keyOf(id))); } catch { return null; } }, set(id, c) { try { localStorage.setItem(keyOf(id), JSON.stringify(c)); } catch { /* storage unavailable */ } } };

// send(text): writes it on the planet · clock: seconds of real time (for tests)
export function createClock(id, { send = null, real = () => Date.now() / 1000 } = {}) {
  let state = null, calendar = null, year = yearOf(null), universe = null, since = 0, users = 0, last = null, timer = null, sent = 0, kept = true, sendNow = send, watch = null, waits = [], known = false; const hearing = new Set();
  const L = () => year.hours * 3600, runs = () => state && !state.off && !state.held && !state.follow && users > 0 && !(typeof document !== 'undefined' && document.visibilityState === 'hidden');
  const speed = () => (!state || state.off ? 0 : watch ? L() / DAY_SHOWN : state.follow ? universe?.stardate_speed ?? 1 : state.pace === 'real' ? 1 : L() / (state.pace * 60));
  // the universe's own time: where it was set, and the seconds since
  const theirs = () => { if (!universe) return { at: 0, y: undefined }; const from = universe.stardate_anchor_value ?? 0, p = placeOf(from, year); return p.y === undefined ? { at: getCurrentStardate(universe), y: undefined } : { ...p, at: p.at + getCurrentStardate({ ...universe, stardate_anchor_value: 0 }) }; };
  const base = (y) => (y === undefined ? year.epoch : 0), yNow = () => (state?.follow && universe ? theirs().y : state?.y);
  const now = () => (!state || state.off ? 0 : state.follow && universe ? theirs().at : state.at + (since ? (real() - since) * speed() : 0));
  // from here on, time is counted from this moment
  const settle = () => { if (state && !state.off && !state.follow) state = { ...state, at: now() }; if (watch && (!state || state.off || state.follow || state.at >= watch.to)) watch = null; since = runs() ? real() : 0; };
  const tell = () => { last = null; hearing.forEach((f) => f()); };
  const keep = (far = true) => { settle(); if (!state) return; state = { ...state, t: Date.now() }; local.set(id, state); if (!far || !sendNow || state.auto) return; clearTimeout(timer); timer = setTimeout(post, 900); };
  const post = async () => {
    clearTimeout(timer); timer = null; if (!sendNow || !state || state.auto) return; sent = real(); const text = JSON.stringify(state);
    try { const back = await sendNow(text), ok = !(back && 'id' in back && back.clock !== text); if (ok !== kept) { kept = ok; tell(); } } catch (err) { console.warn('The clock was not saved online', err); if (kept) { kept = false; tell(); } }
  };
  const change = (patch) => { settle(); const { auto: _, ...was } = state; state = { ...was, ...patch }; waits = []; settle(); keep(); tell(); };
  // the morning of the day the universe has reached
  const dawnOf = () => { const { at, y } = theirs(), r = readAt(at, calendar, year, y); return { at: base(y) + (r.abs + r.sun.rise + r.lit * 0.18) * L(), y }; };
  const onTo = (s) => { const r = api.read(); return api.toDay(r.abs + (r.share < s - 0.01 ? 0 : 1), s); };
  const api = {
    id,
    // what the page has just loaded: { stored: the planet's own text, calendar, universe, send }
    feed(got) {
      settle(); if ('calendar' in got) { calendar = got.calendar; year = yearOf(calendar); known = true; } if (got.universe) universe = got.universe; if (got.send) sendNow = got.send;
      if ('stored' in got) { const next = newerClock(newerClock(state, local.get(id)), parseClock(got.stored)); if (next && next !== state) { state = next; since = 0; waits = []; } else if (!next) { state = { ...USUAL, ...dawnOf(), t: 0, auto: true }; since = 0; waits = ['calendar', 'universe']; } }
      const came = waits.filter((k) => got[k]); if (came.length) { waits = waits.filter((k) => !got[k]); state = { ...state, ...dawnOf() }; since = 0; }
      if (known && state && !state.off && state.y === undefined && Math.abs(state.at - year.epoch) > FAR) { state = { ...state, ...placeOf(state.at, year) }; since = 0; } // (one set before far years were kept like this)
      settle(); tell(); // (a clock that has just begun: what day it is only shows once these are here)
    },
    get on() { return !!state && !state.off; }, get state() { return state; }, get year() { return year; }, get calendar() { return calendar; }, get kept() { return kept; }, get canJump() { return api.on && !state.follow; },
    // how many seconds of real time a day takes just now
    get watching() { return !!watch; }, get daySeconds() { const v = speed(); return api.on && (since || state.follow) && v > 0 ? L() / v : Infinity; },
    now, read() { const at = now(); if (!last || Math.abs(last.at - at) > 0.02) last = readAt(at, calendar, year, yNow()); return last; },
    // the same for another moment, in days as read() counts them (abs + share)
    readDay(days) { const y = yNow(); return readAt(base(y) + days * L(), calendar, year, y); },
    // the same for whatever shows the sky and the land: when the days fly by, the light stays that of noon
    scene() { const r = api.read(); if (api.daySeconds >= 40) return r; const sun = sunAt(0.5, r.lit); return { ...r, sun, part: 'day', sky: skyAt(sun, r.look, year.lean, r.spell) }; },
    // it begins on the day the universe has reached, in the morning
    start() { if (api.on) return; state = { ...USUAL, ...(state?.off ? {} : state), ...dawnOf(), t: 0 }; since = 0; change({}); },
    // from now until this time tomorrow in less than a minute, and then on as before · again: stop there
    watchDay() { if (!api.canJump) return; if (watch) { settle(); watch = null; settle(); keep(false); tell(); return; } change({ held: false }); settle(); watch = { to: state.at + L() }; settle(); tell(); },
    stop() { state = { off: true, t: 0 }; since = 0; keep(); tell(); },
    set(patch) { if (!api.on) return; if (patch.follow === false && state.follow) state = { ...state, at: now(), y: yNow(), follow: false }; change(patch); },
    jump(at) { if (!api.canJump || !Number.isFinite(at)) return false; since = 0; watch = null; change({ at }); return true; },
    toDay(abs, share = api.read().share) { return api.jump(base(state?.y) + (Math.floor(abs) + Math.min(0.99999, Math.max(0, share))) * L()); },
    toDate(y, m, d) {
      if (!api.canJump || !Number.isFinite(y)) return false; const { share } = api.read(), far = Math.abs(y * year.days * L()) > FAR; settle(); state = { ...state, y: far ? y : undefined };
      return api.toDay(dateToAbsoluteDay(far ? 0 : y, m, d, year.months), share);
    },
    toYearDay(day) { const r = api.read(); return api.toDay(r.abs - r.day + Math.max(0, Math.min(year.days - 1, Math.floor(day)))); },
    // to the middle of a season, in this year
    toRun(run) { return api.toYearDay((run.start + run.days / 2) % year.days); },
    toShare(share) { return api.toDay(api.read().abs, share); },
    // on to the next time the sun rises (a little after) or has set
    toMorning() { const r = api.read(); return onTo(r.sun.rise + r.lit * 0.14); },
    toNight() { const r = api.read(); return onTo(Math.min(0.97, r.sun.set + (1 - r.lit) * 0.3)); },
    toSunrise() { const r = api.read(); return onTo(Math.max(0, r.sun.rise + r.lit * 0.035)); }, toNoon() { return onTo(0.5); }, toSunset() { const r = api.read(); return onTo(Math.min(0.99, r.sun.set - r.lit * 0.035)); },
    toSeason() { const r = api.read(); if (!r.next) return false; return api.toDay(r.abs + ((r.next.start - r.day + year.days) % year.days) + Math.floor(r.next.days * 0.3)); }, // (well into it)
    // while something shows it, it runs → let go of it again
    use() { settle(); users++; settle(); if (users === 1) tell(); let held = true; return () => { if (!held) return; held = false; settle(); users--; settle(); if (!users) { keep(false); if (api.on) post(); } }; },
    // now and then, while it runs: written down here, and more seldom on the planet
    tick() { if (!since) return; if (watch && now() >= watch.to) { settle(); tell(); } keep(false); if (real() - sent > 300) post(); },
    seen() { settle(); keep(false); if (typeof document !== 'undefined' && document.visibilityState === 'hidden' && api.on && users) post(); },
    hear(f) { hearing.add(f); return () => hearing.delete(f); }, flush: () => timer && post(),
  };
  return api;
}

const clocks = new Map();
export const clockOf = (id, more) => { let c = clocks.get(id); if (!c) { c = createClock(id, more); clocks.set(id, c); } return c; };
