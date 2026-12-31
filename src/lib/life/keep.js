import { catchUp, emptyLife, lifeText, parseLife, step, swims, tidy, waitUntil } from './life';
import { shiftLife } from '@/lib/town/growTown';
import { touched } from '@/lib/saveHub';

// The life of each town, kept while the app is open: one for all that show it.
// It is written on the town's own map (WorldMap.life) and on this device; whichever was written last counts.
// What somebody changes is sent soon after; days that simply went by are sent now and then, and on leaving.
const all = new Map(), keyOf = (id) => `gol-life:${id}`, LAZY = 180000;
const local = { get(id) { try { return parseLife(localStorage.getItem(keyOf(id))); } catch { return null; } }, set(id, text) { try { localStorage.setItem(keyOf(id), text); } catch { /* storage unavailable */ } } };
export const lifeOf = (id) => { if (!all.has(id)) all.set(id, createKeeper(id)); return all.get(id); };
export const livesOn = (map) => !!map && !!(all.get(map.id)?.life || map.life || lifeOf(map.id).peek());

function createKeeper(id) {
  let tailed = null, life = null, town = null, send = null, others = null, fed, sent = Date.now(), fishes = null, timer = 0, going = null, failed = false, kept = true, moved = false, gen = null, goal = 0, looked = false; const hearing = new Set(), tell = () => hearing.forEach((f) => f());
  const write = () => { life.t = Date.now(); const text = lifeText(life); local.set(id, text); return text; };
  const post = () => {
    clearTimeout(timer); timer = 0; if (!life || !send || gen) { if (gen && life) later(); return going || Promise.resolve(true); } const text = write(); sent = Date.now(); moved = false;
    const run = (going || Promise.resolve()).then(() => send(text)).then((back) => { failed = false; const ok = !(back && 'id' in back && back.life !== text); if (ok !== kept) { kept = ok; tell(); } return true; }, (err) => { console.warn('The life of a town was not saved online', err); failed = true; moved = true; return false; }).finally(() => { if (going === run) going = null; touched(); }); going = run; touched(); return run;
  };
  const later = (ms = 1500) => { clearTimeout(timer); timer = setTimeout(post, ms); touched(); };
  const api = {
    id, get life() { return life; }, get town() { return town; }, get kept() { return kept; }, get catching() { return gen ? Math.max(0, goal - life.at) : 0; },
    peek() { if (life) return life; if (!looked) { looked = true; const here = local.get(id); if (here) life = here; } return life; },
    // the map's own text, as it was just loaded · f(text): writes it there
    feed(stored, f) { if (f) send = f; if (stored === fed) { api.peek(); return; } fed = stored; const there = parseLife(stored), here = api.peek(); if (there && (!here || there.t > here.t)) { life = there; gen = null; if (town) tidy(life, town); tell(); } },
    // what the town looks like now (see sites.js)
    settle(t) { town = Object.assign(town || {}, t); town.partners = () => others?.() || []; town.fishes = () => fishes; town.tails = tailed; if (life) tidy(life, town); tell(); },
    // who has a tail and no legs (their ids), and so lives in the water: see tailsIn in settlers.js
    tails(set) { if (set) tailed = set; if (town) town.tails = tailed; if (tailed && life) for (const p of life.people) if (tailed.has(p.id) && p.act?.k !== 'swim' && p.act?.k !== 'trek' && !p.act?.sea) swims(p); },
    // f(): the towns it can trade with (see trade.js)
    trades(f) { others = f; },
    // what its fishers bring home, by name (see lib/sea/fishing.js)
    waters(l) { fishes = l; },
    // f(life): changes it; it is begun if nobody lived here yet
    change(f) { if (!api.peek()) life = emptyLife(); const out = f(life); later(); tell(); return out; },
    // time stands still in this town alone, or goes on again from where it was
    pause(on) { api.change((l) => { if (on) l.halt = true; else delete l.halt; }); },
    // the town's map grew to the left or upwards: everybody and everything moves along (metres). Nothing happens there until it is seen anew (settle)
    shift(dx, dy) { if (!api.peek()) return; shiftLife(life, dx, dy); town = null; gen = null; moved = true; later(200); tell(); },
    // forgets all of it
    clear() { life = emptyLife(); gen = null; later(200); tell(); },
    // the town lives on until env(now): called for every picture · pace: see step
    run(at, envAt, pace) {
      if (life?.halt) { if (gen) { gen = null; tell(); } waitUntil(life, at); return; } if (!life || !town) return; if (gen) { goal = Math.max(goal, at); const end = performance.now() + 5; while (performance.now() < end) if (gen.next().done) { gen = null; moved = true; later(4000); tell(); break; } return; }
      if (life.at !== null && at - life.at > 0.7) { gen = catchUp(life, town, at, envAt); goal = at; tell(); return; } if (life.at !== at) { step(life, town, envAt(at), { pace }); moved = true; }
      if (moved && !timer && !going && Date.now() - sent > LAZY) post();
    },
    leave() { if (life && (moved || timer)) post(); }, busy: () => !!timer || !!going, failed: () => failed, flush: () => (timer || failed ? post() : going || Promise.resolve(true)),
    hear(f) { hearing.add(f); return () => hearing.delete(f); },
  };
  return api;
}
