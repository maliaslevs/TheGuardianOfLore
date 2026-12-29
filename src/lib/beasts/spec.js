// What a creature is like, in plain choices and numbers, so that it can be kept on a species card, changed bit by bit, and
// built anew anywhere (see build.js). Everything left out is as in PLAIN; sizes are 1 for the usual.
//   frame: the animal its body is built like · rider: { look } the upper half of a person in place of its neck and head
export const BODIES = { horse: 'Horse', deer: 'Deer', wolf: 'Wolf', cat: 'Great cat', drake: 'Dragon', runner: 'Two-legged runner', tall: 'Upright', bug: 'Insect', snake: 'Serpent' };
export const FEET = { own: 'As its body has', paw: 'Paws', hoof: 'Hooves', cloven: 'Cloven hooves', talon: 'Talons', toes: 'Long toes' };
export const HEADS = { horse: 'Horse', deer: 'Deer', wolf: 'Wolf', cat: 'Great cat', dragon: 'Dragon', eagle: 'Eagle', seer: 'High-browed', insect: 'Insect' };
export const HORNS = { none: 'None', swept: 'Swept back', ram: 'Curled', antlers: 'Antlers', spike: 'One spike', stubs: 'Stubs' };
export const EARS = { none: 'None', horse: 'Horse', wolf: 'Pointed', round: 'Round', leaf: 'Leaf-shaped', feelers: 'Feelers' };
export const WINGS = { none: 'None', skin: 'Skin', feather: 'Feathers' };
export const TIPS = { none: 'Plain', tuft: 'Tuft', brush: 'Brush', hair: 'Long hair', spade: 'Spade', fan: 'Feather fan' };
export const BACKS = { none: 'Bare', mane: 'Mane', ruff: 'Lion’s mane', plumes: 'Neck feathers', spines: 'Spines', fin: 'Fin' };
export const COVERS = { fur: 'Fur', short: 'Short coat', scales: 'Scales', smooth: 'Smooth skin', shell: 'Hard shell', feather: 'Feathers' };
export const PATTERNS = { none: 'Plain', stripes: 'Stripes', spots: 'Spots', rings: 'Rings', patches: 'Patches', dapple: 'Dapples', saddle: 'Darker back' };

export const PLAIN = {
  frame: 'wolf', size: 1, // (metres from the hips to the shoulders)
  body: { deep: 1, wide: 1, chest: 1, belly: 1, hips: 1 }, neck: { long: 1, thick: 1, lift: 0 },
  head: { as: 'wolf', size: 1, snout: 1, wide: 1, fangs: 0, nod: 0 }, eyes: { size: 1, iris: '#5a3a1c', pupil: 'round', glow: 0, open: 1 },
  legs: { long: 1, thick: 1, pairs: 2, fore: 'own', hind: 'own' }, tail: { long: 1, thick: 1, lift: 0, curl: 0, tip: 'none' },
  horns: { as: 'none', size: 1 }, ears: { as: 'wolf', size: 1 }, wings: { as: 'none', size: 1 }, back: { as: 'none', size: 1 }, rider: null,
  skin: { cover: 'fur', base: '#8d7a66', belly: '#d9ccb8', mark: '#4a3b2f', pattern: 'none', much: 0.5, points: 0.3, nose: '#2a211d', horn: '#6b5c4c', web: '#8b4a4a', hair: '#4a3b2f', shine: 0, long: 1 },
};
export const FOUR = ['horse', 'deer', 'wolf', 'cat', 'drake']; // (bodies that can carry the upper half of a person)
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v), LEAST = 0.4, MOST = 2.5; // (no size of any part is outside these, whatever was kept)
export function readBeast(v) {
  let q = v; if (typeof q === 'string') { try { q = JSON.parse(q); } catch { q = null; } } q = isObj(q) ? q : {};
  const lay = (a, b) => Object.fromEntries(Object.entries(a).map(([k, d]) => { const w = b[k]; if (isObj(d)) return [k, lay(d, isObj(w) ? w : {})]; if (typeof d === 'number') { const n = Number(w); if (w === null || w === undefined || w === '' || !Number.isFinite(n)) return [k, d]; return [k, k === 'size' && a === PLAIN ? Math.max(0.05, Math.min(30, n)) : d === 1 ? Math.max(LEAST, Math.min(MOST, n)) : Math.max(-90, Math.min(90, n))]; } if (typeof d === 'string') return [k, typeof w === 'string' && (d[0] !== '#' || /^#[0-9a-f]{6}$/i.test(w)) ? w : d]; return [k, w ?? d]; }));
  const s = lay(PLAIN, q), pick = (list, o, k, other) => { if (!Object.hasOwn(list, o[k])) o[k] = other; }; pick(BODIES, s, 'frame', 'wolf'); pick(HEADS, s.head, 'as', 'wolf'); pick(FEET, s.legs, 'fore', 'own'); pick(FEET, s.legs, 'hind', 'own'); pick(HORNS, s.horns, 'as', 'none'); pick(EARS, s.ears, 'as', 'none'); pick(WINGS, s.wings, 'as', 'none'); pick(BACKS, s.back, 'as', 'none'); pick(TIPS, s.tail, 'tip', 'none'); pick(COVERS, s.skin, 'cover', 'fur'); pick(PATTERNS, s.skin, 'pattern', 'none');
  s.legs.pairs = q.legs?.pairs === 3 ? 3 : 2; s.rider = isObj(q.rider) && FOUR.includes(s.frame) ? { look: q.rider.look || '', wear: isObj(q.rider.wear) ? q.rider.wear : {} } : null; return s;
}

// → only what is not as usual, which is all that has to be kept
export function slimBeast(v) {
  const s = readBeast(v), thin = (now, usual) => Object.fromEntries(Object.entries(now).flatMap(([k, w]) => { const d = usual[k]; if (isObj(d)) { const o = thin(w, d); return Object.keys(o).length ? [[k, o]] : []; } return w === d || w === null ? [] : [[k, typeof w === 'number' ? Math.round(w * 1000) / 1000 : w]]; })); return { frame: s.frame, ...thin(s, PLAIN) };
}
export const isBeast = (v) => isObj(v) && Object.hasOwn(BODIES, v.frame);
