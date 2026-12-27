import { areaOf } from '../builder';
import { partLabel } from '@/lib/floorplanItems';
import { themedPart } from '@/lib/stairTheme';
import { pieceOf } from './pieces';
import { PLAN, planHue, planPart, planTones } from './planPieces';

// Every colour a piece of furniture or decor has, worked out from the shapes it is made of, so that each
// can have a swatch (see components/room/PieceColours.jsx). Where a colour is kept:
//   on the piece: c (its main part), d (its second part), cs: { a part's name: its colour } for the others
//   in the paint of the room (skin, see surfaces.js), for what has no parts with names of ours:
//   the furniture that came with a room or was lent by another, 3D models, picture frames
const bare = (n) => n.replace(/^(turn|spin|act):/, '');
// → 'c', 'd', the part's name in cs, or null for what has no colour of its own
export function keptAt(it, name) {
  if (!name || name === 'print' || name === 'mask' || name.startsWith('fx~')) return null;
  if (it.k === 'plan') { const p = planPart(name, it); return p === 'main' ? (it.fl ? null : 'c') : p === 'deep' ? null : p; } // (fl: it is made of the room's floor)
  const n = bare(name), whose = pieceOf(it.k)?.also?.[n] || n; return whose === 'main' ? 'c' : whose === 'second' ? 'd' : n;
}
// the colour a part has when none was chosen
export function usualHue(it, name, tones) {
  const as = it.k === 'plan' && themedPart(it.like, name); if (as) return as.c; // (stairs, made like the room they lead to)
  if (it.k === 'plan') return planTones(tones)[planHue(name, it)] || '#b8aa98';
  const P = pieceOf(it.k), n = bare(name), whose = P.also?.[n] || n; return tones[whose === 'main' || whose === 'second' ? P[whose] : n === 'haze' ? 'glow' : n] || '#b8aa98';
}

// ── what they are called ──
const SMALL = { dark: 'Dark parts', light: 'Light', bark: 'Stems and bark', glow: 'Glow', haze: 'Glow', spirit: 'Ghostly light', milkwhite: 'White parts', block: 'Stone blocks', apple: 'Fruit', onion: 'Onions', leaf: 'Leaves', barnred: 'Red paint', kelpgold: 'Golden kelp', saffron: 'Saffron yellow' };
const LARGE = { bark: 'Bark', fire: 'Flames', saffron: 'Saffron yellow', kelpgold: 'Golden kelp', barnred: 'Red paint' };
const BOTH = {
  accent: 'Accent colour', bookgreen: 'Green books', bookblue: 'Blue books', gill: 'Mushroom gills', moss2: 'Moss', light2: 'Second light', bluecheese: 'Blue cheese', fruitgreen: 'Green fruit', leafsoup: 'Green soup', sweetpink: 'Pink sweets', sweetred: 'Red sweets', choc: 'Chocolate', strawberry: 'Strawberries', blueberry: 'Blueberries', peach: 'Peaches', lilac: 'Lilac', chilli: 'Chillies', garlic: 'Garlic',
  cornyellow: 'Corn', cornhusk: 'Corn husks', eggshell: 'Eggs', beak: 'Beaks', ember: 'Embers', cord: 'Cords', amberglass: 'Amber glass', fishsilver: 'Silver fish', fishblue: 'Blue fish', slick: 'Shiny dark parts', boatred: 'Red paint', boatblue: 'Blue paint', boatgreen: 'Green paint', boatwhite: 'White paint', shellpink: 'Pink shells', gullwhite: 'White parts', gullwing: 'Wings', beakgold: 'Beak and feet', portglass: 'Portholes', seaglass: 'Sea glass', seaglassgreen: 'Green sea glass', starorange: 'Starfish',
  beachsand: 'Sand', seagreen: 'Sea green', shellrose: 'Rose shell', seagrape: 'Sea grapes', bubble: 'Bubbles', sleeper: 'The sleeper', suitcloth: 'Suit', pigskin: 'Skin', snoutpink: 'Snouts', hullwood: 'Hull', gunport: 'Gun ports', patch: 'Patches', udder: 'Udder', pastry: 'Pastry', crackling: 'Crackling', wingskin: 'Wings', skin: 'Skin', gel: 'Liquid', coolant: 'Liquid', cushion: 'Cushions', dough: 'Pale crust', broth: 'Soup', meat: 'Meat', holo: 'Hologram', holoedge: 'Edges of the hologram', mist: 'Mist', water: 'Water', brew: 'Brew', rind: 'Rind', chick: 'Chicks', velvet: 'Velvet', t_tomatoes: 'Tomatoes', t_tomatoes_bark: 'Tomato plants', t_strawberries: 'Strawberries', t_strawberries_bark: 'Strawberry leaves', t_orangetree: 'Oranges and leaves', t_orangetree_bark: 'Trunk', targetred: 'Red parts', targetblue: 'Blue parts', targetgold: 'Gold parts', flourwhite: 'Flour', ebonykey: 'Black parts', ivorykey: 'White parts', toyred: 'Red paint', toyblue: 'Blue paint', racing: 'Paintwork', racinggreen: 'Green paint',
};
// A cup of orange tea is not made of amber: a few parts in the colours of jewels are only counted (Third colour), but for real jewels
const JEWEL = new Set(['ruby', 'sapphire', 'amber', 'emerald', 'amethyst', 'aqua', 'rosy']), REAL = new Set(['treasure', 'crowncushion', 'jewelbook', 'mossbook', 'gems', 'crystalstrands', 'ringtray', 'dragonhead', 'orbchandelier', 'bigcompass']), NTH = ['', 'Main', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'];
const counted = (it, meshes) => it.k !== 'plan' && !REAL.has(it.k) && new Set(meshes.map((m) => keptAt(it, m.name)).filter((at) => JEWEL.has(at))).size < 4;
export const hueWord = (it, at) => { if (at === 'c') return 'Main colour'; if (at === 'd') return 'Second colour'; const w = (it.k === 'plan' ? LARGE : SMALL)[at] || BOTH[at] || partLabel(at); return w.replace(/_/g, ' '); };
// these follow the room; the others come in a colour of their own
const FOLLOW = new Set(['wood', 'metal', 'fabric', 'stone', 'clay', 'paper', 'ink', 'glow', 'haze', 'light', 'flame', 'accent', 'screen']), PLANNED = new Set(['dark', 'fire', 'linen', 'block', 'rock', 'cloth', 'plinth', 'carving', 'back', 'pot']);
export const followsRoom = (it, at) => at === 'c' || at === 'd' || FOLLOW.has(at) || (it.k === 'plan' && PLANNED.has(at));

// what a piece is made of, for the list · doc: the colour of the document it shows · set: a part that is made of something else here, like the rock of a cave
export const huesIn = (it, meshes, tones, { doc, set } = {}) => { const nth = counted(it, meshes); return meshes.flatMap((m) => { const at = m.isMesh && keptAt(it, m.name); return at && at !== set ? [{ at, name: m.name, hex: (at === 'c' && doc) || usualHue(it, m.name, tones), word: nth && JEWEL.has(at) ? '' : hueWord(it, at), follows: followsRoom(it, at), area: areaOf(m.geometry) }] : []; }); };

// ── the list ── parts: [{ at: where it is kept (none: in the paint), name: of its mesh, hex: as it comes, word, follows, area }]
// Parts called the same that differ by no more than a shade share a swatch; others called the same are numbered.
const lab = (hex) => { const n = parseInt(hex.slice(1), 16), [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; }), f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
export const apart = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const SHADE = 9;
export function swatchesOf(parts) {
  const rows = [];
  for (const p of parts) {
    let r = rows.find((q) => q.parts.some((x) => (p.at ? x.at === p.at : !x.at && x.name === p.name))) || rows.find((q) => q.word === p.word && p.at !== 'c' && p.at !== 'd' && apart(q.hex, p.hex) < SHADE);
    if (!r) rows.push((r = { id: p.at || `/${p.name}`, word: p.word, hex: p.hex, follows: p.follows, area: 0, parts: [] })); r.area += p.area || 0; if (!r.parts.some((x) => x.at === p.at && x.name === p.name)) r.parts.push({ at: p.at || null, name: p.name });
  }
  const first = (r) => (r.id === 'c' ? 2 : r.id === 'd' ? 1 : 0); rows.sort((a, b) => first(b) - first(a) || b.area - a.area); // what shows most comes first
  let nth = rows.some((r) => r.id === 'd') ? 2 : 1; for (const r of rows) if (!r.word) r.word = `${NTH[++nth]} colour`; // word: '' is one that is only counted
  const seen = new Map(); rows.forEach((r) => { const n = (seen.get(r.word) || 0) + 1; seen.set(r.word, n); r.label = n > 1 ? `${r.word} ${n}` : r.word; }); return rows;
}

// ── changing one ── skin: the paint of the room · hex: undefined to have it as it came
//   → { patch: for the piece, paint: { key in the skin: what it becomes, or null } }. Paint that was put on by hand gives way to it.
export function recolour(it, parts, hex, skin = {}) {
  const patch = {}, paint = {}; let cs = null;
  for (const { at, name } of parts) {
    if (at === 'c' || at === 'd') patch[at] = hex; else if (at) { cs ||= { ...it.cs }; if (hex) cs[at] = hex; else delete cs[at]; }
    const key = `${it.i}/${name}`, was = skin[key], { c: _c, ...rest } = was || {}, next = hex && (!at || skin[`*/${name}`]?.c) ? { ...rest, c: hex } : rest; // (what is painted on everything of its kind would cover it)
    if (JSON.stringify(next) !== JSON.stringify(was || {})) paint[key] = Object.keys(next).length ? next : null;
  }
  if (cs) patch.cs = Object.keys(cs).length ? cs : undefined; return { patch, paint };
}
export const hueNow = (it, row, skin = {}) => { for (const { at, name } of row.parts) { const c = skin[`${it.i}/${name}`]?.c || skin[`*/${name}`]?.c || (at === 'c' || at === 'd' ? it[at] : at && it.cs?.[at]); if (c) return c; } return null; };
// the paint after some of it has changed, and what puts it back
export const repaint = (skin, paint) => { const out = { ...skin }; for (const [k, v] of Object.entries(paint || {})) if (v) out[k] = v; else delete out[k]; return out; };
export const paintBack = (skin, paint) => paint && Object.fromEntries(Object.keys(paint).map((k) => [k, skin[k] || null]));
