// The colours of the hall. A look is kept as { theme, own: { walls: '#…', … }, bright }: a theme, and what was changed about it.
// doors, books: null is a mixture of many colours
// each: { '0:3': '#…' }, closed doors with a colour of their own, by floor and place in the ring (doorKey)
export const PARTS = [['walls', 'Walls and columns'], ['wood', 'Wood'], ['metal', 'Gilding and railings'], ['floor', 'Floor'], ['carpet', 'Carpets'], ['doors', 'Closed doors'], ['books', 'Books'], ['light', 'Lamplight'], ['sky', 'Night sky']];
const T = (name, walls, wood, metal, floor, carpet, doors, books, light, sky) => ({ name, walls, wood, metal, floor, carpet, doors, books, light, sky });
export const HALL_THEMES = {
  candle: T('Candlelight', '#5d5058', '#6d4430', '#d8a24a', '#5a4848', '#7a2a26', null, null, '#ff9d4e', '#141a4a'),
  moon: T('Moonlit marble', '#a9b1c4', '#4a5068', '#cfd8e6', '#5a6580', '#2c3f78', '#33456e', '#3a4f86', '#a8c4ff', '#0f1c48'),
  forest: T('Forest library', '#5c6b55', '#5a4028', '#c2a04c', '#40523f', '#2f5636', '#2f5a3c', null, '#ffc06a', '#0e2f38'),
  rose: T('Rose palace', '#c2a0a4', '#8a5548', '#e0a88a', '#8a5f68', '#a34a62', '#a8566a', '#b0607a', '#ffb090', '#3a1c50'),
  sea: T('Sunken palace', '#4f8088', '#3d5a5c', '#d2c08a', '#2f6470', '#1f6a78', '#2a6f7c', null, '#7fe0dc', '#06304a'),
  shadow: T('Raven court', '#3a3640', '#241c22', '#a9adb8', '#2c2830', '#5a1626', '#4a1420', '#3a2a36', '#ff7048', '#1c0f26'),
  sun: T('Sun temple', '#c8a878', '#8a5a30', '#f0bc48', '#a88454', '#b8602c', '#a8622c', null, '#ffc870', '#40284e'),
  violet: T('Amethyst', '#6d5a8c', '#46305c', '#d6b0e8', '#4c3c70', '#6a2f8c', '#5c3688', '#7a4aa0', '#d49cff', '#220f58'),
  frost: T('Winter court', '#c4d4e0', '#7d8a98', '#e4eef6', '#8ca4b8', '#5a86ac', '#6c94b4', '#7ea0be', '#d4e8ff', '#143a66'),
  neon: T('Neon arcade', '#33305a', '#221e40', '#4ae0ee', '#26244c', '#c02a8c', '#5a2a9c', '#8a3aa8', '#ff5ac8', '#160a48'),
};
export const doorKey = (id) => { const m = /^new:(\d{1,2})(?::(\d{1,2}))?$/.exec(id || ''); return m ? `${m[2] || 0}:${m[1]}` : ''; };
const hex = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined);
/** A kept look, made whole: every colour there is, and how bright (0.5 … 1.6). Whatever is not understood is left out. */
export function lookOf(kept) {
  const theme = Object.hasOwn(HALL_THEMES, kept?.theme || '') ? kept.theme : 'candle', out = { ...HALL_THEMES[theme], theme }; for (const [k] of PARTS) { const c = hex(kept?.own?.[k]); if (c) out[k] = c; else if (kept?.own?.[k] === 'mixed' && (k === 'doors' || k === 'books')) out[k] = null; }
  out.each = Object.fromEntries(Object.entries(kept?.each || {}).filter(([k, v]) => /^\d{1,2}:\d{1,2}$/.test(k) && hex(v)).map(([k, v]) => [k, hex(v)]));
  const b = Number(kept?.bright); out.bright = Number.isFinite(b) && b > 0 ? Math.max(0.5, Math.min(1.6, b)) : 1; return out;
}
