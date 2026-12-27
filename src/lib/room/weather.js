import { hash } from '@/lib/landscape/land';
import { fallsWhen } from '@/lib/landscape/falling';
import { mixHex, skyAt, veil } from '@/lib/sky';
import { lookOf, readPattern, spellAt } from '@/lib/weather/pattern';

// The weather outside a room's windows. Left alone it is what the planet's season brings
// (see seasons.js), or fair where no clock runs; or it is chosen for the room (design.weather).
//   cover: how far the sky is clouded over · grey, dust: how much of its colour that takes · dark: how heavy the clouds are
//   fall: [what comes down, how much] · mist · wind · strikes: how often there is lightning, a minute · stars: how many fall, a minute · glow: lights in the water
const KINDS = {
  fair: {}, cloudy: { cover: 0.62, grey: 0.42, wind: 0.35 }, mist: { cover: 0.55, grey: 0.5, mist: 1 }, windy: { cover: 0.34, grey: 0.12, wind: 0.9 },
  rain: { cover: 0.9, grey: 0.66, dark: 0.28, fall: ['rain', 0.8], mist: 0.32, wind: 0.4 }, storm: { cover: 1, grey: 0.8, dark: 0.85, fall: ['rain', 1], mist: 0.44, wind: 1, strikes: 6 },
  snow: { cover: 0.8, grey: 0.6, fall: ['snow', 0.75], mist: 0.3, wind: 0.15, lies: 0.85 }, blizzard: { cover: 1, grey: 0.75, fall: ['snow', 1], mist: 0.82, wind: 1, lies: 1 },
  leaves: { cover: 0.2, grey: 0.08, fall: ['leaves', 3.5], wind: 0.6 }, petals: { cover: 0.12, fall: ['petals', 4], wind: 0.25 }, ash: { dust: 0.6, fall: ['ash', 1], mist: 0.36, wind: 0.2 },
  shower: { stars: 110 }, ion: { stars: 2, strikes: 9 }, // among the stars
  murky: { mist: 1 }, glowing: { glow: 1 }, above: { dark: 0.55, mist: 0.35, strikes: 7 }, // under the sea
  below: { strikes: 11, wind: 0.5 }, wisps: { mist: 1, wind: 0.3 }, // over the clouds
};
const LAND = [['changing', 'Changes by itself'], ['cloudy', 'Cloudy'], ['windy', 'Windy'], ['mist', 'Mist'], ['rain', 'Rain'], ['storm', 'Thunderstorm'], ['snow', 'Snow'], ['blizzard', 'Snowstorm'], ['leaves', 'Falling leaves'], ['petals', 'Blossom on the wind'], ['ash', 'Falling ash']];
const LISTS = {
  land: LAND, rolling: LAND, sea: LAND.filter(([k]) => k !== 'leaves' && k !== 'petals'), space: [['shower', 'A shower of shooting stars'], ['ion', 'A storm in the nebula']],
  deep: [['murky', 'Murky water'], ['glowing', 'Glowing plankton'], ['above', 'A storm on the surface']], clouds: [['wisps', 'Drifting mist'], ['below', 'A storm down below'], ['petals', 'Blossom on the wind'], ['snow', 'Snow']],
};
const USUAL = { land: 'Fair', rolling: 'Fair', sea: 'Fair', space: 'Quiet stars', deep: 'Clear, calm water', clouds: 'Clear skies' }, SEASONED = ['land', 'sea', 'rolling'];
// What can be chosen, for what is outside · clocked: the room goes by the planet's clock, so its seasons bring weather
export const weathersFor = (out, clocked) => [['', clocked && SEASONED.includes(out) ? 'What the season brings' : USUAL[out] || USUAL.land], ...(clocked && SEASONED.includes(out) ? [['fair', 'Always fair']] : []), ...(LISTS[out] || LAND)];
export const hasFall = (out, key) => !!key && (LISTS[out] || LAND).some(([k]) => k === key) && (key === 'changing' || !!(KINDS[key].fall || KINDS[key].stars || KINDS[key].strikes || KINDS[key].mist));
// a pattern of someone's own (see lib/weather/pattern), read once
const known = new WeakMap(), patternOf = (design) => { const p = design?.weather_pattern; if (!p || typeof p !== 'object') return null; if (!known.has(p)) known.set(p, readPattern(p).pattern); return known.get(p); };
// the weather a room asks for, if there is any of it where it looks out
export const weatherOf = (design, out) => { const w = design?.weather || ''; if (w === 'own') return patternOf(design) ? w : ''; return w === 'fair' || (LISTS[out] || LAND).some(([k]) => k === w) ? w : ''; };

// Weather that changes by itself: something else every seven minutes, the same in every room at that moment.
const SPELL = 420, DECK = ['fair', 'cloudy', 'fair', 'rain', 'windy', 'cloudy', 'mist', 'rain', 'storm', 'fair'];
export const changingAt = (seconds, cold = 0) => { const n = Math.floor(seconds / SPELL) % 100000, k = DECK[Math.floor(hash(n, 17) * DECK.length) % DECK.length]; return cold > 0.9 ? { rain: 'snow', storm: 'blizzard' }[k] || k : k; };

const NUMBERS = ['cover', 'grey', 'dust', 'dark', 'much', 'mist', 'wind', 'strikes', 'stars', 'glow', 'lies'], none = () => Object.fromEntries(NUMBERS.map((k) => [k, 0]));
const near = (a, b) => NUMBERS.every((k) => Math.abs(a[k] - b[k]) < 0.004);

//   out: what the windows look onto · onStrike(far): lightning, 0 (close) to 1 · all of it comes on over a few seconds
export function createWeather(out) {
  let key = '', design = null, cold = 0, now = none(), aim = none(), falls = null, calm = false, begun = false, look = 0; // falls: what is coming down now
  let wait = 0.5, t = 9, twice = false, flash = 0;
  const goal = () => { const k = key === 'own' ? lookOf(spellAt(patternOf(design), Date.now() / 1000)) : KINDS[key === 'changing' ? changingAt(Date.now() / 1000, cold) : key] || {}, much = design?.weather_much ?? 1, o = none(); for (const n of NUMBERS) o[n] = k[n] || 0; if (k.fall) o.much = k.fall[1]; for (const n of ['much', 'mist', 'wind', 'strikes', 'stars', 'glow']) o[n] *= much; return [o, k.fall?.[0] || null]; };
  const api = {
    onStrike: null, get now() { return now; }, get key() { return key; }, get own() { return !!key; }, get what() { return falls; },
    // still: nothing falls or flashes, and the sky is at once what it will be
    calm(v) { calm = v; flash = 0; },
    // → whether what is chosen has changed
    set(d, climate) { const next = weatherOf(d, out), was = key, much = design?.weather_much; design = d; cold = climate?.[1] ?? 0; key = next; if (was !== next && !next) { now = none(); falls = null; begun = true; return true; } if (!begun || calm) { begun = true; [now, falls] = goal(); } return was !== next || much !== d?.weather_much; },
    // → whether the light has changed since
    step(dt) {
      if (!key) return false; if ((key === 'changing' || key === 'own') && (look -= dt) > 0 && near(now, aim)) return false; look = 4;
      const [to, what] = goal(); aim = to; if (near(now, to) && (what === falls || !to.much)) return false;
      const k = calm ? 1 : 1 - Math.exp(-dt * 1.1), turn = what !== falls && now.much > 0.03; for (const n of NUMBERS) { const v = n === 'much' && turn ? 0 : to[n]; now[n] = Math.abs(v - now[n]) < 0.003 ? v : now[n] + (v - now[n]) * k; } if (!turn || calm) falls = what; return true; // (one stops falling before another starts)
    },
    // the sky, under this weather · r: what the planet's clock says, or null · hour: the time of day the room has for itself
    sky(r, hour) {
      if (!key) return r?.sky || hour; const h = r ? skyAt(r.sun, { ...r.look, wet: 0, snow: 0, ash: 0 }, r.lean) : { ...hour }, night = r ? h.night : hour.stars > 0.5 ? 1 : 0; veil(h, now, night);
      if (now.dark) { const k = now.dark * (1 - night * 0.5); h.top = mixHex(h.top, '#1c232c', k); h.low = mixHex(h.low, '#4a535c', k * 0.8); h.sun = mixHex(h.sun, '#69727b', k); h.sea = mixHex(h.sea, '#36454e', k * 0.8); h.light *= 1 - now.dark * 0.6; h.sky *= 1 - k * 0.4; h.glow = Math.max(h.glow, now.dark * 1.6); }
      if (now.mist) h.top = mixHex(h.top, h.low, Math.min(0.92, now.mist * 0.9)); return h;
    },
    // what comes down, for createFall
    falls: (r, climate) => (calm ? null : key ? (falls && now.much > 0.02 ? [falls, now.much] : null) : r?.look.on ? fallsWhen(r.look, climate, r.spell) : null),
    // the same, for the ears: it is heard though nothing is seen to move
    heard: (r, climate) => (key ? (falls && now.much > 0.02 ? [falls, now.much] : null) : r?.look.on ? fallsWhen(r.look, climate, r.spell) : null),
    // what the season has done to the land, with any snow of this weather on it
    land: (r) => { const l = r?.look.on ? r.look : null; return key && now.lies > 0.02 ? { ...l, snow: Math.max(l?.snow || 0, now.lies), on: Math.max(l?.on || 0, now.lies) } : l; },
    // how bright the lightning is this moment, 0 to 1. Two flickers and then a pause of some seconds: never fast enough to trouble the eyes
    flash(dt) {
      if (now.strikes < 0.3) return (flash = 0); t += dt; if (t > Math.max(4, (60 / now.strikes) * wait)) { t = 0; wait = 0.45 + Math.random() * 1.1; twice = Math.random() < 0.6; api.count++; api.far = Math.random() ** 0.8; api.onStrike?.(api.far); }
      const pulse = (at, k) => (t < at ? 0 : t < at + 0.05 ? (t - at) / 0.05 : Math.exp(-(t - at - 0.05) * k)); return (flash = calm ? 0 : Math.min(1, (pulse(0, 9) + (twice ? pulse(0.34, 6) * 0.7 : 0)) * (1 - api.far * 0.55)) * (t < 1.4 ? 1 : 0)); // (gone altogether after a moment)
    },
    // how near the last one was, how many there have been, and how long ago it was
    far: 0.5, count: 0, get struck() { return t; }, get lit() { return flash; },
  };
  return api;
}
// How far you can see through mist: near and far, metres
export const throughMist = (mist, [a, b], [c, d]) => [a * (c / a) ** Math.min(1, mist), b * (d / b) ** Math.min(1, mist)];
