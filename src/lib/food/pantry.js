import { touched } from '@/lib/saveHub';

// What you have gathered and cooked on each planet: kept on the planet (World.pantry, JSON) and on this device; whichever was written last counts.
//   { t: when, goods: { apples: 3 } in the units of a town's stores, dishes: [{ id, n: name, i: icon, left: servings, f: how filling, of: [goods] }], picked: { 'room|plant': when it is ripe again, { d: day of the planet, r: real time } } }
const MOST_DISHES = 40, MOST_PICKED = 300, all = new Map(), keyOf = (id) => `gol-pantry:${id}`;
const plain = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o) : []), text = (s, n) => String(s ?? '').slice(0, n);
export function parsePantry(s) {
  let d = null; try { d = typeof s === 'string' ? JSON.parse(s || 'null') : s; } catch { return null; } if (!d || typeof d !== 'object') return null;
  return { t: Number(d.t) || 0, goods: Object.fromEntries(plain(d.goods).filter(([, v]) => Number.isFinite(v) && v > 0)), dishes: (Array.isArray(d.dishes) ? d.dishes : []).filter((q) => q?.id && q.left > 0).slice(0, MOST_DISHES).map((q) => ({ id: text(q.id, 20), n: text(q.n, 80), i: text(q.i, 8), left: Math.min(99, Math.round(q.left)), f: Math.max(0, Math.min(2, Number(q.f) || 0.6)), of: Array.isArray(q.of) ? q.of.map((x) => text(x, 40)) : [] })), picked: Object.fromEntries(plain(d.picked).filter(([, v]) => Number.isFinite(v?.r))) };
}
const local = { get(id) { try { return parsePantry(localStorage.getItem(keyOf(id))); } catch { return null; } }, set(id, s) { try { localStorage.setItem(keyOf(id), s); } catch { /* storage unavailable */ } } };
export const ripeAt = (v, now) => !v || (now.day !== null && Number.isFinite(v.d) ? now.day >= v.d || now.day < v.d - 400 : now.real >= v.r);
export const daysLeft = (v, now) => Math.max(1, Math.ceil(now.day !== null && Number.isFinite(v.d) ? v.d - now.day : (v.r - now.real) / DAY));
export const DAY = 24 * 60000; // (a day of a planet whose clock is off, in real time)

export const pantryOf = (id) => { if (!all.has(id)) all.set(id, createPantry(id)); return all.get(id); };
export function createPantry(id) {
  let state = local.get(id) || { t: 0, goods: {}, dishes: [], picked: {} }, early = [], send = null, timer = 0, going = null, failed = false, kept = true, ready = false; const began = state.t, hearing = new Set(), tell = () => hearing.forEach((f) => f());
  const post = () => {
    clearTimeout(timer); timer = 0; if (!send) return going || Promise.resolve(false); const s = JSON.stringify(state);
    const run = (going || Promise.resolve()).then(() => send(s)).then((back) => { failed = false; const ok = !(back && 'id' in back && back.pantry !== s); if (ok !== kept) { kept = ok; tell(); } return true; }, (err) => { console.warn('The pantry was not saved online', err); failed = true; return false; }).finally(() => { if (going === run) going = null; touched(); }); going = run; touched(); return run;
  };
  // (what is done before the planet's own pantry has arrived is done again on top of that)
  const apply = (f) => { state = { ...state, goods: { ...state.goods }, dishes: state.dishes.map((d) => ({ ...d })), picked: { ...state.picked } }; const out = f(state); for (const [k, v] of Object.entries(state.goods)) if (!(v > 1e-4)) delete state.goods[k]; state.dishes = state.dishes.filter((d) => d.left > 0); state.t = Date.now(); return out; };
  const change = (f) => { const out = apply(f); if (!ready) early.push(f); local.set(id, JSON.stringify(state)); clearTimeout(timer); timer = setTimeout(post, 900); touched(); tell(); return out; };
  return {
    id, get state() { return state; }, get kept() { return kept; }, get ready() { return ready; },
    feed(stored, f) { if (f) send = f; const there = parsePantry(stored); if (there && there.t > (ready ? state.t : began)) { state = there; if (!ready) early.forEach(apply); } ready = true; early = []; if (send && state.t > (there?.t || 0)) { local.set(id, JSON.stringify(state)); clearTimeout(timer); timer = setTimeout(post, 900); touched(); } tell(); },
    // some of a thing goes in, or comes out
    put(good, n) { change((s) => { s.goods[good] = Math.round(((s.goods[good] || 0) + n) * 100) / 100; }); },
    // a dish is done → false when there is no space for another
    serve(plate) { if (state.dishes.length >= MOST_DISHES && !state.dishes.some((d) => d.n === plate.n)) return false; change((s) => { const same = s.dishes.find((d) => d.n === plate.n && d.left + plate.left <= 99); if (same) { same.f = (same.f * same.left + plate.f * plate.left) / (same.left + plate.left); same.left += plate.left; } else s.dishes.unshift({ id: Math.random().toString(36).slice(2, 9), ...plate }); }); return true; },
    take(dish, n = 1) { change((s) => { const d = s.dishes.find((q) => q.id === dish); if (d) d.left -= n; }); },
    // a plant was picked, and is ripe again in some days · now: { day, real }
    pick(key, days, now) { change((s) => { for (const [k, v] of Object.entries(s.picked)) if (ripeAt(v, now)) delete s.picked[k]; const l = Object.keys(s.picked); if (l.length >= MOST_PICKED) delete s.picked[l[0]]; s.picked[key] = { ...(now.day === null ? {} : { d: Math.round((now.day + days) * 100) / 100 }), r: now.real + days * DAY }; }); },
    busy: () => !!timer || !!going, failed: () => failed, flush: () => (timer || failed ? post() : going || Promise.resolve(true)), hear(f) { hearing.add(f); return () => hearing.delete(f); },
  };
}
