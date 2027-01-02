// The colours of the Lore Librarian: four of smoke, one for its words, and one for your own words and the buttons.
// They are kept on the account (map_settings.kept.librarian) as { preset } or { smoke: [4], words, accent }.
// Whatever is chosen, the words can be read: smoke is made paler or deeper where they stand, and ink darker or lighter.

export const MIST_LOOKS = [
  { id: 'dream', name: 'Dream', smoke: ['#ccbafa', '#fcc4de', '#ade6f2', '#ffe3b3'], words: '#130b1e', accent: '#482079' },
  { id: 'hearth', name: 'Hearth', smoke: ['#ffd9a8', '#ffb98a', '#f7d9d0', '#ffe9b0'], words: '#2b1206', accent: '#8a2b0a' },
  { id: 'rose', name: 'Rose', smoke: ['#ffd3de', '#f9b8d3', '#ffe4da', '#eac6f2'], words: '#33081c', accent: '#96124f' },
  { id: 'forest', name: 'Forest', smoke: ['#cfe8c4', '#a4d6b0', '#e6efb8', '#bfe6dc'], words: '#0c2014', accent: '#1d5a33' },
  { id: 'parchment', name: 'Parchment', smoke: ['#f3e6c8', '#e8d2a4', '#f8efda', '#e0c9a4'], words: '#2a1c08', accent: '#7a4310' },
  { id: 'silver', name: 'Silver', smoke: ['#e2e6ee', '#c6d0e0', '#f1f3f7', '#d6d0e8'], words: '#14181f', accent: '#33486b' },
  { id: 'deep', name: 'Deep sea', smoke: ['#0d3550', '#0f4a5c', '#1b2f66', '#14585f'], words: '#e6f7fb', accent: '#8fe3f0' },
  { id: 'night', name: 'Starry night', smoke: ['#1d1747', '#3a1f5c', '#12224f', '#4a2350'], words: '#f1ecff', accent: '#cdb4ff' },
];
const DREAM = MIST_LOOKS[0], HEX = /^#[0-9a-f]{6}$/i;

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const hex = (c) => `#${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), WHITE = [1, 1, 1], BLACK = [0, 0, 0];
const light = (c) => { const [r, g, b] = c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const x = light(a), y = light(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function hsl([r, g, b]) {
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, d = hi - lo; if (!d) return [0, 0, l];
  const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
const fromHsl = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
const triple = (c) => { const [h, s, l] = hsl(c); return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 1000) / 10}%`; };
const until = (c, to, ok) => { for (let t = 0; t < 1; t += 0.04) { const m = mix(c, to, t); if (ok(m)) return m; } return to; };

/** What was kept, whatever state it is in → { id, smoke, words, accent } */
export function readLook(kept) {
  const named = MIST_LOOKS.find((l) => l.id === kept?.preset); if (named) return named;
  if (!Array.isArray(kept?.smoke)) return DREAM;
  const one = (v, or) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : or);
  return { id: '', smoke: DREAM.smoke.map((c, i) => one(kept.smoke[i], c)), words: one(kept.words, DREAM.words), accent: one(kept.accent, DREAM.accent) };
}
export const keepLook = (look) => (look.id === 'dream' ? null : look.id ? { preset: look.id } : { smoke: look.smoke, words: look.words, accent: look.accent });

/** → { tints: for smoke.js, vars: the app's colours inside the cloud, changed: whether a chosen ink had to give way to be readable } */
export function dressMist(look) {
  if (look.id === 'dream') return { tints: null, vars: undefined, changed: false }; // (as it is written in smoke.js and index.css)
  const raw = look.smoke.map(rgb), dark = raw.reduce((s, c) => s + light(c), 0) / 4 < 0.22;
  const smoke = raw.map((c) => (dark ? until(c, BLACK, (m) => light(m) <= 0.09) : until(c, WHITE, (m) => light(m) >= 0.45)));
  const mean = [0, 1, 2].map((i) => smoke.reduce((s, c) => s + c[i], 0) / 4), glow = mix(mean, WHITE, dark ? 0.1 : 0.8), backs = [...smoke, glow];
  const deep = raw.slice(0, 3).map((c) => { const [h, s] = hsl(c); return fromHsl(h, Math.min(0.9, s * 1.15), dark ? 0.42 : 0.66); });
  const ink = (c, least) => until(c, dark ? WHITE : BLACK, (m) => backs.every((b) => contrast(m, b) >= least));
  const words = ink(rgb(look.words), 6), accent = ink(rgb(look.accent), 4.6), soft = ink(mix(words, mean, 0.16), 4.6), w = triple(words), a = triple(accent), onAccent = contrast(accent, WHITE) > contrast(accent, BLACK) ? '0 0% 100%' : '0 0% 4%', pane = triple(dark ? mix(mean, WHITE, 0.05) : mix(mean, WHITE, 0.6));
  return {
    tints: { smoke, glow, deep }, changed: hex(words) !== look.words || hex(accent) !== look.accent,
    vars: {
      '--foreground': w, '--popover-foreground': w, '--card-foreground': w, '--muted-foreground': triple(soft), '--primary': a, '--primary-foreground': onAccent, '--ring': a,
      '--border': `${a} / 0.32`, '--input': `${a} / 0.32`, '--destructive': dark ? '350 95% 80%' : '348 85% 28%', '--popover': pane,
      '--muted': `0 0% 100% / ${dark ? 0.1 : 0.38}`, '--card': `0 0% 100% / ${dark ? 0.1 : 0.38}`, '--background': dark ? '0 0% 0% / 0.3' : '0 0% 100% / 0.5',
      '--mist-line': a, '--mist-halo': dark ? 'rgb(0 0 0 / 0.6)' : 'rgb(255 255 255 / 0.75)', '--mist-lift': `hsl(0 0% 100% / ${dark ? 0.14 : 0.6})`,
      ...Object.fromEntries(smoke.map((c, i) => [`--mist-${i + 1}`, hex(c)])), '--mist-5': hex(glow), colorScheme: dark ? 'dark' : 'light',
    },
  };
}
