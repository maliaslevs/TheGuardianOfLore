import { leanOf, parseMonths } from './planetaryCalendar';

// The seasons of a planet, as its own calendar sets them: which months belong to
// which season, what each is called and its colour. `look` says what a season does
// to the land. It is kept with the season in the calendar; one that has none yet is
// told from its name, or else from its place in the year.
//   snow: lies on the ground · turn: leaves change colour · bare: trees stand without them · bloom: blossom
//   fresh: young green · parch: grass gone to straw · ash: grey dust · wet: rain · dim: the sun hardly shows
//   sun: how high it climbs, from −1 (the shortest day) to 1 (the longest)
export const LOOKS = {
  spring: { name: 'Spring: fresh green and blossom', fresh: 1, bloom: 1, sun: 0 },
  summer: { name: 'Summer: full green, long days', sun: 1 },
  autumn: { name: 'Autumn: turning leaves', turn: 1, parch: 0.2, bare: 0.12, sun: 0 },
  winter: { name: 'Winter: snow and bare trees', snow: 1, bare: 1, parch: 0.4, sun: -1 },
  dry: { name: 'Dry season: parched grass', parch: 1, bare: 0.2, sun: 0.4 },
  rains: { name: 'Rainy season: lush and wet', fresh: 0.6, wet: 1, sun: 0 },
  ash: { name: 'Ashfall: grey dust over everything', ash: 1, bare: 0.6, parch: 0.5, dim: 0.35, sun: 0 },
  dark: { name: 'Long dark: hardly any daylight', dim: 1, bare: 0.3, sun: -1 },
  none: { name: 'No change to the land', sun: 0 },
};
const PARTS = ['snow', 'turn', 'bare', 'bloom', 'fresh', 'parch', 'ash', 'wet', 'dim'];
export const LOOK_LIST = Object.entries(LOOKS).map(([id, l]) => [id, l.name]);

const WORDS = [
  ['ash', /\b(ash|cinder|soot|smoke|ember)/i], ['winter', /winter|frost|\bic[ey]|snow|\bcold|chill|freez|glaci|hiber|yule/i], ['dark', /dark|night|gloom|shadow|eclips|dusk/i],
  ['rains', /rain|\bwet|monsoon|flood|storm|deluge/i], ['dry', /\bdry|drought|dust|parch|scorch|arid|wither/i], ['autumn', /autumn|\bfall\b|harvest|\blea(f|ves)|amber|reap/i],
  ['spring', /spring|bloom|thaw|bloss|\bbud|sow|rebirth|renew|sprout|flower/i], ['summer', /summer|\bsun|heat|\bhot|high|\bwarm|solstice|blaz/i],
];
const ROUND = ['spring', 'summer', 'autumn', 'winter'];
export const guessLook = (name, i = 0, n = 4) => WORDS.find(([, words]) => words.test(name || ''))?.[0] || (n === 1 ? 'none' : ROUND[Math.floor((i * 4) / n) % 4]);

const listOf = (json) => { if (Array.isArray(json)) return json; try { const l = JSON.parse(json || '[]'); return Array.isArray(l) ? l : []; } catch { return []; } };
export const seasonsOf = (calendar) => { const l = listOf(calendar?.seasons).filter((s) => s?.name); return l.map((s, i) => ({ name: s.name, color: s.color || '#a78bfa', look: LOOKS[s.look] ? s.look : guessLook(s.name, i, l.length), guessed: !LOOKS[s.look] })); };

// A calendar → its year: { days, hours (in a day), epoch, lean, months: [{ name, days, start, season }], runs: [{ season, start, days }] }
// runs: the seasons one after another. One that lasts over the turn of the year is a single run, which starts late in it.
export function yearOf(calendar) {
  const seasons = seasonsOf(calendar), named = new Map(seasons.map((s) => [s.name, s])), months = []; let start = 0;
  for (const m of parseMonths(calendar?.months)) { const days = Math.max(0, Math.round(Number(m?.days) || 0)); if (!days) continue; months.push({ name: m.name || `Month ${months.length + 1}`, days, start, season: named.get(m.season) || null }); start += days; }
  const runs = []; for (const m of months) { const last = runs[runs.length - 1]; if (last && last.season === m.season) last.days += m.days; else runs.push({ season: m.season, start: m.start, days: m.days }); }
  if (runs.length > 1 && runs[0].season === runs[runs.length - 1].season) { const first = runs.shift(), last = runs[runs.length - 1]; last.days += first.days; }
  const hours = Number(calendar?.solar_day_hours); return { days: start || 365, hours: hours > 0 ? hours : 24, epoch: Number(calendar?.epoch_stardate) || 0, lean: calendar ? leanOf(calendar.axial_tilt_degrees ?? 0) : 23.5, months, runs, seasons, any: runs.some((r) => r.season) };
}

const ease = (k) => k * k * (3 - 2 * k), lookOf = (r) => (r?.season ? LOOKS[r.season.look] : LOOKS.none), MIDDAY = Object.freeze(Object.fromEntries([...PARTS.map((k) => [k, 0]), ['sun', 0], ['on', 0]]));

// day: how far into the year, 0 … year.days, with its fraction
// → { season (or null), run, through (0–1), left (days, today counted), next, look: { snow … sun, on } }. Near its ends a season runs into the one beside it.
export function seasonAt(year, day) {
  const Y = year.days, { runs } = year, d = ((day % Y) + Y) % Y; if (!runs.length) return { season: null, run: null, through: 0, left: 0, next: null, look: MIDDAY };
  const into = (r) => (d - r.start + Y) % Y, i = Math.max(0, runs.findIndex((r) => into(r) < r.days)), run = runs[i], n = runs.length, at = into(run), before = runs[(i + n - 1) % n], after = runs[(i + 1) % n];
  let other = run, share = 0; if (n > 1) { const near = (r) => Math.min(run.days, r.days) * 0.22, a = near(before), b = near(after); if (at < a) { other = before; share = 0.5 * (1 - ease(at / a)); } else if (run.days - at < b) { other = after; share = 0.5 * (1 - ease((run.days - at) / b)); } }
  const A = lookOf(run), B = lookOf(other), look = {}; for (const k of PARTS) look[k] = (A[k] || 0) * (1 - share) + (B[k] || 0) * share; look.on = (run.season ? 1 - share : 0) + (other.season ? share : 0);
  // the sun climbs and sinks evenly from the middle of one season to the middle of the next
  const half = run.days / 2, late = at >= half, q = late ? after : before, far = half + q.days / 2, k = Math.abs(at - half) / far, w = n > 1 ? (1 - Math.cos(k * Math.PI)) / 2 : 0; look.sun = A.sun * (1 - w) + lookOf(q).sun * w;
  return { season: run.season, run, through: at / run.days, left: Math.max(1, Math.ceil(run.days - at - 1e-6)), next: n > 1 ? after : null, look };
}

// The share of a day that is light, half way between the equator and a pole, for a planet that leans `lean` degrees.
export function daylight(lean, look = MIDDAY) {
  const x = -Math.tan(Math.min(42, lean) * look.sun * (Math.PI / 180)), lit = Math.acos(Math.max(-0.92, Math.min(0.92, x))) / Math.PI; return Math.max(0.1, lit * (1 - 0.72 * look.dim));
}
// share: the time as a share of the day, midnight 0, noon 0.5 → { up: −1 … 1, how high the sun stands (below 0: night), along: how far the sun (at night the moon) has come from east to west, day }
export function sunAt(share, lit) {
  const rise = 0.5 - lit / 2, s = ((share % 1) + 1) % 1, day = s >= rise && s < rise + lit, along = day ? (s - rise) / lit : ((s - rise - lit + 1) % 1) / (1 - lit); return { up: (day ? 1 : -1) * Math.sin(Math.PI * along), along, day, rise, set: rise + lit };
}
// Rain and snow come in spells of a day or so, clear days between them: 0 (dry) to 1, always the same for the same moment. days: since the calendar began
export function spellAt(days) {
  const t = days * 1.3, i = Math.floor(t), f = t - i, h = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }, v = h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f), k = Math.max(0, Math.min(1, (v - 0.3) / 0.4)); return k * k * (3 - 2 * k);
}
// The time in a word, as the rooms know it
export const partOf = ({ up, along, day }) => (up < -0.16 ? 'night' : up > 0.34 ? 'day' : day ? (along < 0.5 ? 'dawn' : 'sunset') : along < 0.5 ? 'sunset' : 'dawn');
