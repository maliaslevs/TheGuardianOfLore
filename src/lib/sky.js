// The light and colours of the sky through a day, for the views out of the rooms and the 3D map.
// dir: where the sun stands beyond a window (it looks out along −z) · stars: 0–1 · glow: lit windows · noon: how much of the day's light there is
export const HOURS = {
  dawn: { top: '#5d7fb0', low: '#f4c3a0', sun: '#ffc49a', dir: [0.35, 0.16, -1], light: 2.6, sky: 1.25, sea: '#6d8ca5', stars: 0, glow: 0.9, noon: 0.5 },
  day: { top: '#3f7fc4', low: '#c9e2f2', sun: '#fff3dc', dir: [0.55, 0.85, -0.75], light: 3.4, sky: 1.25, sea: '#3f7690', stars: 0, glow: 0.12, noon: 1 },
  sunset: { top: '#41568c', low: '#ffb27a', sun: '#ff9a55', dir: [0.42, 0.13, -1], light: 3, sky: 1.25, sea: '#7c7c94', stars: 0.05, glow: 1.4, noon: 0.5 },
  night: { top: '#070d22', low: '#1d2c52', sun: '#9fb8ff', dir: [-0.5, 0.6, -1], light: 0.55, sky: 0.22, sea: '#13203c', stars: 1, glow: 1.5, noon: 0 },
};
// How much of the day's light there is, 0 (night) to 1 (noon) · h: a sky, from HOURS or skyAt · r: what the planet's clock says, if it does
export const dayOf = (h, r = null) => { if (!r) return h.noon * (1 - (h.cover || 0) * 0.3); const k = Math.max(0, Math.min(1, (r.sun.up + 0.14) / 0.62)); return k * k * (3 - 2 * k) * (1 - (h.cover || 0) * 0.3); };
// What the sky and the land outside give, for rays that leave by a window (see lib/ray) · design: the room's, for how much daylight it wants
//   k: how bright they are · gain: how strong the sun's light is where it bounces on, direct: where it falls · glow: how far the sky is lit up about it · wide: how soft its shadows are
export const airOf = (h, r, design) => { const day = dayOf(h, r), open = Number(design?.daylight) || 1, clear = 1 - (h.cover || 0), low = r ? Math.max(0, 1 - Math.abs(r.sun.up - 0.06) / 0.34) : h.noon === 0.5 ? 0.7 * clear : 0; // (low: the sun is near the ground)
   return { top: h.top, low: h.low, ground: mixHex('#0c1018', '#7a8560', day), day, k: (1 + day * 7.5 + low * 2.6) * open, gain: 1.4 + day * 2.4 + low * 1.6, direct: 1.2 + day * 1.4 + low * 1.6, glow: 0.12 * day * clear, wide: 0.014 + (1 - clear) * 0.12 }; };
// Between which two of dawn, day, sunset and night a moment lies, and how far on it is → ['dawn', 'day', 0.4]
export const phaseOf = (r) => { const { along, day } = r.sun, late = along >= 0.5, t = late ? along * 2 - 1 : along * 2, k = t * t * (3 - 2 * t); return day ? (late ? ['day', 'sunset', k ** 2] : ['dawn', 'day', 1 - (1 - k) ** 2]) : late ? ['night', 'dawn', k ** 2] : ['sunset', 'night', 1 - (1 - k) ** 2]; };
const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (k) => k * k * (3 - 2 * k), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), hex = (c) => `#${c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
export const mixHex = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * t)); };
export const mixList = (a, b, t) => a.map((v, i) => (typeof v === 'string' ? mixHex(v, b[i], t) : v + (b[i] - v) * t));
export const mixHours = (a, b, t) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, typeof v === 'string' ? mixHex(v, b[k], t) : Array.isArray(v) ? v.map((n, i) => n + (b[k][i] - n) * t) : v + (b[k] - v) * t]));

// Clouds (or ash) drawn over a sky, which is changed. cover: how far · grey, dust: how much of its colour they take · night: 0–1
export function veil(h, { cover = 0, grey = 0, dust = 0 }, night) {
  h.cover = Math.max(cover, dust * 0.8); h.stars *= 1 - h.cover * 0.85;
  if (grey) { h.top = mixHex(h.top, mixHex('#141a28', '#7f93a6', 1 - night), grey); h.low = mixHex(h.low, mixHex('#1b2436', '#c3ccd4', 1 - night), grey); h.light *= 1 - cover * 0.72; h.sky *= 1 + cover * 0.4 * (1 - night); }
  if (dust) { h.top = mixHex(h.top, mixHex('#17151a', '#8a8078', 1 - night), dust); h.low = mixHex(h.low, mixHex('#231f22', '#b9a994', 1 - night), dust); h.light *= 1 - dust * 0.4; }
  return h;
}
// sun: from sunAt (seasons.js) · look: from seasonAt · lean: how far the planet leans
// spell: whether it rains or snows, if this is the season for it (see spellAt)
// → the sky at that moment, like one of HOURS, with `path`: the way to the sun or moon as [east, up, south], `night` and `cover` (how far it is clouded over), 0–1
export function skyAt(sun, look = {}, lean = 23.5, spell = 0) {
  const early = sun.day ? sun.along < 0.5 : sun.along >= 0.5, low = early ? HOURS.dawn : HOURS.sunset, night = ease(clamp((0.02 - sun.up) / 0.26));
  let h = night > 0 ? mixHours(low, HOURS.night, night) : mixHours(low, HOURS.day, ease(clamp((sun.up - 0.02) / 0.4)));
  const noon = (sun.day ? 45 + Math.min(42, lean) * (look.sun || 0) : 48) * (Math.PI / 180), a = Math.PI * sun.along, s = Math.sin(a), path = [Math.cos(a), Math.max(0.09, s * Math.sin(noon)), Math.max(0.12, s * Math.cos(noon))], l = Math.hypot(...path);
  // (the sun fades to nothing at the horizon while the moon comes up, so shadows never leap from one side to the other)
  h.light *= clamp(Math.abs(sun.up) / 0.1); h.path = path.map((v) => v / l); h.night = night;
  const cover = Math.max(look.wet || 0, (look.snow || 0) * 0.9) * spell, grey = Math.min(0.8, cover * 0.72 + (look.wet || 0) * 0.12), dust = (look.ash || 0) * 0.55, dim = look.dim || 0;
  veil(h, { cover, grey, dust }, night);
  if (dim) { h.top = mixHex(h.top, '#1b2146', dim * 0.45 * (1 - night)); h.light *= 1 - dim * 0.4; h.sky *= 1 - dim * 0.25; }
  return h;
}
