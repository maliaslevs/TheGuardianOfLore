// What a garment of one's own is: a recipe of a few words and numbers (0 to 1), kept with it in the library. From it the garment
// is sewn for whoever wears it (garment.js). Everything here can be read back from old or odd recipes.
export const KINDS = {
  top: { label: 'Top', slot: 'top', help: 'Shirts, blouses, tunics' },
  dress: { label: 'Dress', slot: 'dress', help: 'A top and a skirt in one' },
  skirt: { label: 'Skirt', slot: 'bottom', help: 'From short to the floor' },
  trousers: { label: 'Trousers', slot: 'bottom', help: 'Trousers and shorts' },
};
export const NECKS = [['scoop', 'Round'], ['square', 'Square'], ['v', 'V']];
export const SLEEVES = [['none', 'Sleeveless'], ['fitted', 'Close'], ['loose', 'Loose'], ['puff', 'Puffed'], ['bell', 'Bell'], ['bishop', 'Full, with a cuff']];
export const HEMS = [['waist', 'At the waist'], ['hips', 'At the hips'], ['thigh', 'Tunic, over the thighs']];
export const WAISTS = [['straight', 'Straight'], ['point', 'Pointed in front']];

const CLOTH = { fabric: 'linen', color: '#8a4630', pattern: '', second: '#dcc391' };
export const BLANK = {
  v: 1, kind: 'top', fit: 0.4, neck: { style: 'scoop', deep: 0.35, wide: 0.6 }, sleeve: { style: 'loose', long: 0.4, full: 0.5 }, hem: 'waist', waist: 'straight', shirt: false, lace: false, corset: false, belt: false,
  skirt: { long: 0.7, full: 0.6, split: false }, leg: { long: 1, wide: 0.3 },
  cloth: CLOTH, trim: { style: '', color: '#e0bd73', ground: '#3e2a22' }, corsetCloth: { fabric: 'wool', color: '#2f4a78', pattern: '', second: '#e7cf8e' }, underCloth: { fabric: 'silk', color: '#d9c08a', pattern: '', second: '#b08d4c' }, shirtColor: '#dcd2bc', beltColor: '#5a3822', cord: '#d8c7a0',
};
const LISTS = { kind: Object.keys(KINDS), hem: HEMS.map((x) => x[0]), waist: WAISTS.map((x) => x[0]) }, STYLES = { neck: NECKS.map((x) => x[0]), sleeve: SLEEVES.map((x) => x[0]) };
const fill = (blank, x, path = '') => Object.fromEntries(Object.entries(blank).map(([k, d]) => {
  const v = x?.[k], list = k === 'style' ? STYLES[path] : path ? null : LISTS[k];
  if (d && typeof d === 'object') return [k, fill(d, v && typeof v === 'object' ? v : null, k)];
  if (typeof v !== typeof d || (list && !list.includes(v))) return [k, d]; if (typeof d === 'number' && k !== 'v') return [k, Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d];
  return [k, typeof v === 'string' && /^#/.test(d) && !/^#[0-9a-f]{6}$/i.test(v) ? d : v];
}));
// text or a recipe → a whole recipe
export function readDesign(x) { let o = x; if (typeof x === 'string') try { o = JSON.parse(x); } catch { o = null; } return fill(BLANK, o && typeof o === 'object' ? o : null); }
export const isSewn = (asset) => !!asset?.design;
export const slotOf = (d) => KINDS[d.kind].slot;

// Fabrics fall each in its own way: how stiffly
export const STIFF = { cotton: 0.22, denim: 0.6, knit: 0.42, linen: 0.25, wool: 0.4, velvet: 0.34, silk: 0.14, leather: 0.75 };
// what the sewing depends on: a colour can change without it being sewn again
//   feet: what they wear on them, as trousers go into boots
export function cutOf(d, feet = '') {
  const { kind, fit, neck, sleeve, hem, waist, shirt, lace, corset, belt, skirt, leg } = d, stiff = STIFF[d.cloth.fabric] ?? 0.3, upper = kind === 'top' || kind === 'dress', lower = kind === 'dress' || kind === 'skirt';
  return { kind, stiff, ...(upper ? { fit, neck, sleeve: sleeve.style === 'none' ? { style: 'none' } : sleeve, shirt, lace, corset } : {}), ...(kind === 'top' ? { hem, belt: hem === 'waist' ? false : belt } : {}), ...(kind === 'dress' ? { belt } : {}), ...(lower ? { waist: !upper ? 'straight' : corset ? 'point' : waist, skirt } : {}), ...(kind === 'top' && hem === 'thigh' ? { skirt: { long: skirt.long, full: skirt.full } } : {}), ...(kind === 'trousers' ? { leg, tuck: { boots: 1.415, greaves: 1.135 }[feet] || 0 } : {}) };
}

// Ready colours, one click each: cloth, pattern, thread, behind the thread
export const SWATCHES = [['#f1e9da', '#2f4a78', '#e2b75a', '#7d2a38'], ['#d08a94', '#f1e9da', '#f1e9da', '#8c4a7a'], ['#7d2a38', '#dcc391', '#e2b75a', '#3e1a22'], ['#c0742c', '#f1e9da', '#f1e9da', '#4b3a2a'], ['#c9a227', '#f1e9da', '#4b3a2a', '#f1e9da'], ['#5f6b34', '#e8cf8f', '#e2b75a', '#33401f'], ['#1d5546', '#e8cf8f', '#e2b75a', '#123a30'], ['#2c6c74', '#f1e9da', '#d9dce2', '#173f46'], ['#3f5f8a', '#f1e9da', '#d9dce2', '#22344f'], ['#4a3a78', '#d9b6d6', '#e2b75a', '#2a2048'], ['#7a7f86', '#f1e9da', '#d9dce2', '#33363b'], ['#26242b', '#c9a227', '#e2b75a', '#141318']];
export const inColours = (d, [color, second, thread, ground]) => ({ ...d, cloth: { ...d.cloth, color, second }, trim: { ...d.trim, color: thread, ground } });

// Something to begin with
const start = (id, label, d) => ({ id, label, design: readDesign(d) });
export const STARTS = [
  start('tee', 'T-shirt', { kind: 'top', fit: 0.25, hem: 'hips', neck: { style: 'scoop', deep: 0.22, wide: 0.35 }, sleeve: { style: 'loose', long: 0.2, full: 0.2 }, cloth: { fabric: 'cotton', color: '#2c6c74' } }),
  start('sailor', 'Striped long sleeve', { kind: 'top', fit: 0.15, hem: 'hips', neck: { style: 'scoop', deep: 0.25, wide: 0.7 }, sleeve: { style: 'fitted', long: 0.92, full: 0.3 }, cloth: { fabric: 'cotton', color: '#f1e9da', pattern: 'sailor', second: '#2f4a78' } }),
  start('sweater', 'Cozy sweater', { kind: 'top', fit: 0.6, hem: 'hips', neck: { style: 'scoop', deep: 0.1, wide: 0.3 }, sleeve: { style: 'bishop', long: 1, full: 0.35 }, cloth: { fabric: 'knit', color: '#c0742c' } }),
  start('tank', 'Summer top', { kind: 'top', fit: 0.1, neck: { style: 'scoop', deep: 0.5, wide: 0.6 }, sleeve: { style: 'none' }, cloth: { fabric: 'cotton', color: '#d08a94' } }),
  start('jeans', 'Jeans', { kind: 'trousers', leg: { long: 1, wide: 0.12 }, cloth: { fabric: 'denim', color: '#3f5f8a' } }),
  start('shorts', 'Denim shorts', { kind: 'trousers', leg: { long: 0.05, wide: 0.4 }, cloth: { fabric: 'denim', color: '#6d8fb5' } }),
  start('mini', 'Short skirt', { kind: 'skirt', skirt: { long: 0.08, full: 0.35 }, cloth: { fabric: 'cotton', color: '#7d2a38', pattern: 'plaid', second: '#dcc391' } }),
  start('sundress', 'Sundress', { kind: 'dress', fit: 0.05, neck: { style: 'square', deep: 0.5, wide: 0.6 }, sleeve: { style: 'none' }, skirt: { long: 0.3, full: 0.55 }, cloth: { fabric: 'cotton', color: '#c9a227', pattern: 'dots', second: '#f1e9da' } }),
  start('blouse', 'Puff-sleeve blouse', { kind: 'top', fit: 0.7, neck: { style: 'scoop', deep: 0.32, wide: 0.75 }, sleeve: { style: 'puff', long: 0.55, full: 0.7 }, cloth: { fabric: 'linen', color: '#e0d9ca' } }),
  start('bodice', 'Blouse and laced bodice', { kind: 'top', fit: 0.7, corset: true, neck: { style: 'scoop', deep: 0.32, wide: 0.75 }, sleeve: { style: 'puff', long: 0.55, full: 0.7 }, cloth: { fabric: 'linen', color: '#e0d9ca' }, corsetCloth: { fabric: 'wool', color: '#2f4a78', pattern: 'sprigs', second: '#e7cf8e' }, trim: { style: 'braid', color: '#e3c069', ground: '#20345a' }, cord: '#eed9a0' }),
  start('tunic', 'Laced tunic', { kind: 'top', fit: 0.5, hem: 'thigh', belt: true, shirt: true, lace: true, neck: { style: 'v', deep: 0.75, wide: 0.3 }, sleeve: { style: 'loose', long: 0.32, full: 0.4 }, skirt: { long: 0.3, full: 0.4 }, cloth: { fabric: 'wool', color: '#8a4630' }, trim: { style: 'knot', color: '#e0bd73', ground: '#3e2a22' } }),
  start('shirt', 'Full-sleeved shirt', { kind: 'top', fit: 0.5, hem: 'hips', lace: true, neck: { style: 'v', deep: 0.45, wide: 0.2 }, sleeve: { style: 'bishop', long: 1, full: 0.5 }, cloth: { fabric: 'linen', color: '#dcd2bc' } }),
  start('gown', 'Velvet gown', { kind: 'dress', fit: 0.1, waist: 'point', shirt: true, neck: { style: 'square', deep: 0.55, wide: 0.65 }, sleeve: { style: 'bell', long: 0.95, full: 0.7 }, skirt: { long: 1, full: 0.85, split: true }, cloth: { fabric: 'velvet', color: '#1d5546' }, trim: { style: 'vine', color: '#e2b75a', ground: '#123a30' }, underCloth: { fabric: 'silk', color: '#d9c08a', pattern: 'damask', second: '#b08d4c' } }),
  start('summer', 'Simple dress', { kind: 'dress', fit: 0.3, belt: true, neck: { style: 'scoop', deep: 0.4, wide: 0.6 }, sleeve: { style: 'loose', long: 0.15, full: 0.4 }, skirt: { long: 0.62, full: 0.5 }, cloth: { fabric: 'linen', color: '#5d7f8f' } }),
  start('plaid', 'Gathered skirt', { kind: 'skirt', skirt: { long: 0.72, full: 0.7 }, cloth: { fabric: 'wool', color: '#7d2a38', pattern: 'plaid', second: '#dcc391' }, trim: { style: 'stars', color: '#e8cf8f', ground: '#2a3a63' } }),
  start('trousers', 'Trousers', { kind: 'trousers', leg: { long: 1, wide: 0.25 }, cloth: { fabric: 'wool', color: '#4b4a40' } }),
];
