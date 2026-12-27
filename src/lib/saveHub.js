import { useEffect, useRef } from 'react';

// Everything that saves by itself is known here, so one Save button can speak for all of it:
//   savers  places with changes still to go out (a floorplan, a document, a board's note…)
//   out     changes on their way to the server just now (see steady)
//   held    changes the server wouldn't take: kept, and sent again until it does
//   lost    changes that failed and that nobody holds on to: you are told about them
const savers = new Set(), held = new Map(), lost = new Map(), hearing = new Set(), lines = new Map();
let out = 0, last = null, shown = 'saved', timer = 0, again = 0, trouble = null, buttons = 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const is = (s, k) => { try { return !!s.current?.[k]?.(); } catch { return false; } };
const statusOf = (err) => err?.status || err?.response?.status || 0;

const work = () => out > 0 || [...savers].some((s) => is(s, 'busy'));
export const saveState = () => (held.size || lost.size || [...savers].some((s) => is(s, 'failed')) ? 'failed' : work() ? 'saving' : 'saved');
export const lastSaved = () => last;
// Something has changed: look again, and keep looking until all of it is saved.
export function touched() {
  const now = saveState(); if (now === 'saved' && shown === 'saving') last = Date.now();
  if (now !== shown) { shown = now; hearing.forEach((f) => f(now)); }
  clearTimeout(timer); timer = now === 'saved' ? 0 : setTimeout(touched, 300);
}
export const onSaveState = (f) => { hearing.add(f); return () => hearing.delete(f); };

// { busy(): something here hasn't been saved · failed(): and it was refused · flush(): send it now }
export function addSaver(ref) { savers.add(ref); return () => { savers.delete(ref); touched(); }; }
export function useSaver(saver) { const now = useRef(saver); now.current = saver; useEffect(() => addSaver(now), []); useEffect(() => { if (is(now, 'busy') || is(now, 'failed')) touched(); }); }

// A change that could not be saved. run() sends it; it is tried again until that works or something newer takes its place.
export function hold(key, run) { held.set(key, { run, going: null }); touched(); later(); }
export const letGo = (key) => { if (held.delete(key)) touched(); };
const push = (key, h) => { h.going ||= h.run().then(() => true, (err) => { if (statusOf(err) === 404) return true; console.error('Still not saved', key, err); return false; }).then((ok) => { h.going = null; if (ok && held.get(key) === h) letGo(key); return ok; }); return h.going; };
const pushAll = () => Promise.all([...held].map(([k, h]) => push(k, h)));
function later() { if (again || !held.size) return; again = setTimeout(async () => { await pushAll(); again = 0; later(); }, 10000); }
// What is held under this name is sent before it is opened again → false when that didn't work
export const settleHeld = async (key) => { const h = held.get(key); return h ? push(key, h) : true; };

// Sends a change, and again when the server is busy or can't be reached for a moment.
// twice: it may safely arrive twice (a new record may not)
const WAITS = [700, 2000, 5000], naps = new Set(), wake = () => { naps.forEach((f) => f()); naps.clear(); }; // wake(): pressing Save, or being online again, ends the pauses between tries
export async function sendSteadily(run, twice = true) {
  out += 1; touched();
  try {
    for (let i = 0; ; i++) {
      try { const r = await run(); trouble = null; return r; } catch (err) {
        const s = statusOf(err); if (i && s === 404 && twice === 'gone') return {}; // (the first try did delete it)
        if (i >= WAITS.length || !(s === 429 || (twice && (!s || s === 408 || s === 502 || s === 503 || s === 504)))) { if (s !== 404) trouble = err; throw err; }
        const ms = WAITS[i] * (0.8 + Math.random() * 0.4); if (s === 429) await wait(ms); else await new Promise((r) => { const up = () => { clearTimeout(t); naps.delete(up); r(); }, t = setTimeout(up, ms); naps.add(up); });
      }
    }
  } finally { out -= 1; touched(); }
}

// Reads something, and again when the server is busy or can't be reached for a moment: a map opens a great many things at once, and must not lack one of them for that.
export async function readSteadily(run) {
  for (let i = 0; ; i++) try { return await run(); } catch (err) { const s = statusOf(err); if (i >= WAITS.length || (s && ![408, 429, 500, 502, 503, 504].includes(s))) throw err; await wait(WAITS[i] * (0.8 + Math.random() * 0.4)); }
}

// The changes to one record go out in the order they were made, so an older one sent again never lands on a newer one.
const inLine = (keys, run) => {
  const mine = Promise.all(keys.map((k) => lines.get(k))).then(run), done = mine.catch(() => {});
  for (const k of keys) lines.set(k, done); done.then(() => { for (const k of keys) if (lines.get(k) === done) lines.delete(k); }); return mine;
};
const note = (keys, name) => [() => keys.forEach((k) => lost.delete(k)), (err) => { if (statusOf(err) !== 404) keys.forEach((k) => lost.set(k, name)); }];
const careful = (name, keys, run, twice, minor = /Part$/.test(name)) => { const [fine, bad] = note(minor ? [] : keys, name); // minor: old pieces and small pictures, no loss when they stay behind
  out += 1; touched(); // (counted from now on, also while it waits its turn)
  return inLine(keys, () => sendSteadily(run, twice)).then((r) => { fine(); return r; }, (err) => { bad(err); throw err; }).finally(() => { out -= 1; touched(); }); };

// The app's records, saved with that care.
export function steady(entities) {
  const made = new Map();
  const wrap = (name) => {
    const raw = () => entities[name], of = (id) => `${name}:${id}`, any = [`${name}:new`];
    const own = {
      update: (id, data) => careful(name, [of(id)], () => raw().update(id, data), true, /Part$/.test(name) || Object.keys(data || {}).join() === 'preview_url'),
      delete: (id) => careful(name, [of(id)], () => raw().delete(id), 'gone'),
      bulkUpdate: (list) => careful(name, [...new Set(list.map((d) => of(d.id)))], () => raw().bulkUpdate(list)),
      list: (...a) => readSteadily(() => raw().list(...a)),
      filter: (...a) => readSteadily(() => raw().filter(...a)),
      get: (...a) => readSteadily(() => raw().get(...a)),
      create: (data) => sendSteadily(() => raw().create(data), false),
      bulkCreate: (list) => sendSteadily(() => raw().bulkCreate(list), false),
      deleteMany: (q) => careful(name, any, () => raw().deleteMany(q)),
    };
    return new Proxy(own, { get: (t, k) => (k in t ? t[k] : raw()[k]) });
  };
  return new Proxy(entities, { get: (t, k) => { if (typeof k !== 'string' || !/^[A-Z]\w*$/.test(k)) return t[k]; if (!made.has(k)) made.set(k, wrap(k)); return made.get(k); } });
}

// Why it doesn't work, in plain words
export function whyNot() {
  const s = statusOf(trouble);
  if (s === 401) return 'You have been signed out. Sign in again in another tab, then come back here and press Save. Keep this page open so nothing is lost.';
  if (s === 429) return 'The server is busy. It is tried again by itself; you can also press Save again in a minute.';
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'You are offline. Keep this page open: it is saved once you are connected again.';
  if (s === 402 || s === 403) return 'The server does not allow this change just now. Check that you are signed in and that your plan has room left.';
  return 'The server could not be reached. Keep this page open: it is tried again by itself.';
}

// The rooms' computers run the app in a frame of their own: its changes are saved along with ours.
const frames = () => { try { return [...document.querySelectorAll('iframe')].map((f) => { try { return f.contentWindow?.__golSave; } catch { return null; } }).filter(Boolean); } catch { return []; } };

// Saves everything now. → { ok, why, lost: what has to be done again }
export async function saveAll() {
  const inside = frames().map((f) => f()), el = document.activeElement;
  if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) { el.blur(); await wait(30); if (el.isConnected && document.activeElement === document.body) el.focus({ preventScroll: true }); } // (many fields are kept when you leave them)
  wake();
  for (const s of savers) try { Promise.resolve(s.current?.flush?.()).catch(() => {}); } catch (err) { console.error(err); }
  pushAll(); touched();
  for (const end = Date.now() + 25000; Date.now() < end;) { await wait(60); if (!work() && ![...held.values()].some((h) => h.going)) break; }
  const more = await Promise.all(inside), gone = [...new Set(lost.values())]; lost.clear(); // (whatever has been saved after all is no longer among them)
  const state = saveState(), ok = state === 'saved' && !gone.length && more.every((r) => r.ok);
  if (state === 'saved') last = Date.now(); touched();
  return { ok, why: state === 'saved' ? more.find((r) => !r.ok)?.why || '' : whyNot(), lost: [...gone, ...more.flatMap((r) => r.lost)] };
}

// How many Save buttons the page has in its own bar (then the one in the corner isn't needed)
export const buttonShown = () => { buttons += 1; hearing.forEach((f) => f(shown)); return () => { buttons -= 1; hearing.forEach((f) => f(shown)); }; };
export const hasButton = () => buttons > 0;

if (typeof window !== 'undefined' && window.addEventListener) {
  window.__golSave = saveAll;
  const flush = () => { for (const s of savers) if (is(s, 'busy')) try { Promise.resolve(s.current?.flush?.()).catch(() => {}); } catch (err) { console.error(err); } };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('beforeunload', (e) => { flush(); if (work() || held.size || [...savers].some((s) => is(s, 'failed'))) { e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('online', () => { wake(); pushAll(); for (const s of savers) if (is(s, 'failed')) try { s.current.flush?.(); } catch (err) { console.error(err); } });
}
