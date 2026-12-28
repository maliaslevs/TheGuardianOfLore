import { readDesign } from '@/lib/fashion/design';

// What an uploaded piece can be worn as. It is kept as the model's category, so that the library sorts them too.
//   on: what it is fitted to · bare: what the character's own look gives up for it
export const WEAR_KINDS = {
  hair: { label: 'Hair', category: 'Hair', on: 'head', bare: { hair: 'cropped' } },
  hat: { label: 'Headwear', category: 'Headwear', on: 'head', bare: { headgear: 'none' } },
  top: { label: 'Top', category: 'Tops', on: 'body', bare: { torso: 'none' } },
  dress: { label: 'Dress or robe', category: 'Dresses and robes', on: 'body', bare: { torso: 'none', legs: 'none' } },
  bottom: { label: 'Trousers or skirt', category: 'Trousers and skirts', on: 'body', bare: { legs: 'none' } },
  shoes: { label: 'Shoes', category: 'Shoes', on: 'body', bare: { feet: 'bare' } },
};

const NAMES = [
  ['hair', /\b(hair|hairs|hairstyle|haircut|wig|ponytail|pigtails?|twin ?tails?|braids?|bangs|afro|dreads?|dreadlocks|locs|mohawk|bun)\b/],
  ['dress', /\b(dress|gown|robes?|kimono|yukata|jumpsuit|bodysuit|onesie|overalls?|toga|cloak dress|suit)\b/],
  ['bottom', /\b(pants|trousers|jeans|shorts|skirt|leggings|cargos?|joggers|kilt|slacks|hakama)\b/],
  ['shoes', /\b(shoes?|boots?|sneakers?|heels|sandals?|slippers?|loafers|footwear|trainers)\b/],
  ['hat', /\b(hat|cap|beanie|helmet|helm|crown|tiara|hood|headband|beret|headgear|headwear|circlet|headdress|horns|cat ears|bunny ears)\b/],
  ['top', /\b(shirt|t ?shirt|tee|top|jacket|coat|hoodie|sweater|vest|blouse|corset|tunic|cardigan|jumper|armou?r|chestplate|breastplate|sweatshirt|bodice|bra)\b/],
];
// words in a file's name: hyphens, underscores and joined words apart
export const wordsOf = (s) => String(s || '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[^A-Za-z]+/g, ' ').toLowerCase().trim();
// what a name says it is, or ''. The last such word counts: a "hoodie dress" is a dress
export function kindNamed(name) {
  const w = wordsOf(name); let best = '', at = -1; for (const [kind, re] of NAMES) for (const m of w.matchAll(new RegExp(re.source, 'g'))) if (m.index > at) { at = m.index; best = kind; } return best;
}
// the same for a file that may as well be a whole character: only when no word says it is somebody
export const pieceNamed = (name) => (/\b(girl|boy|woman|man|men|women|lady|guy|character|body|person|human|avatar|witch|wizard|knight|warrior|princess|queen|king|elf|figure|model of|rigged character)\b/.test(wordsOf(name)) ? '' : kindNamed(name));
export const kindOf = (asset) => Object.keys(WEAR_KINDS).find((k) => WEAR_KINDS[k].category === asset?.category) || '';

// where gear most likely goes, by its name
export const gearPlace = (name) => { const w = wordsOf(name); return /\b(shield|book|tome|lantern)\b/.test(w) ? 'leftHand' : /\b(wings?|cape|cloak|backpack|bag|quiver|tail)\b/.test(w) ? 'back' : /\b(belt|pouch|holster|sash)\b/.test(w) ? 'waist' : /\b(necklace|pendant|amulet|badge|brooch|medal|scarf|choker)\b/.test(w) ? 'chest' : /\b(glasses|goggles|mask|earrings?|halo|eyepatch|monocle)\b/.test(w) ? 'head' : 'rightHand'; };

// What a designed garment looks like from afar, in the app's own clothes
function likeOf(design) { const d = readDesign(design), { color } = d.cloth; return { top: { torso: 'tunic', primary: color }, dress: { torso: 'robe', legs: 'skirt', primary: color, secondary: d.skirt.split ? d.underCloth.color : color }, skirt: { legs: 'skirt', secondary: color }, trousers: { legs: 'pants', secondary: color } }[d.kind]; }
// Someone as they are drawn where there is no time for clothes of their own (a crowd): in the app's clothes, never without any
export function plainly(a) {
  const worn = a?.customs?.filter((c) => WEAR_KINDS[c.slot]) || []; if (!worn.length) return a; const out = { ...a };
  for (const c of worn) { for (const [k, v] of Object.entries(WEAR_KINDS[c.slot].bare)) if (out[k] === v) out[k] = c.was?.[k] && c.was[k] !== v ? c.was[k] : { torso: 'tunic', legs: 'pants' }[k] || v; Object.assign(out, c.like); } return out;
}

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7), LESS = { dress: ['dress', 'top', 'bottom'], top: ['top', 'dress'], bottom: ['bottom', 'dress'] };
// Something is taken off → a change for the appearance. What was worn before comes back
export function takeOff(a, item) {
  const back = {}; for (const [k, v] of Object.entries(item?.was || {})) if (a[k] === WEAR_KINDS[item.slot]?.bare[k]) back[k] = v;
  return { ...back, customs: a.customs.filter((c) => c.id !== item?.id) };
}
// An uploaded piece is put on, in place of what is there → a change for the appearance
export function putOn(a, asset, slot, more = {}) {
  let now = a; for (const c of a.customs) if (c.asset_id === asset.id || (LESS[slot] || [slot]).includes(c.slot)) now = { ...now, ...takeOff(now, c) };
  const was = {}, bare = { ...WEAR_KINDS[slot].bare }; if (slot === 'hair' && now.hair === 'bald') delete bare.hair; for (const k of Object.keys(bare)) was[k] = now[k];
  const change = { ...bare, customs: [...now.customs, { id: uid(), asset_id: asset.id, slot, scale: 1, rotX: 0, rotY: 0, offsetY: 0, color: null, ...(asset.design ? { sewn: true, like: likeOf(asset.design) } : {}), ...more, was }] };
  for (const k of ['hair', 'headgear', 'torso', 'legs', 'feet']) if (!(k in change) && now[k] !== a[k]) change[k] = now[k]; return change;
}
// One of the app's own is chosen (a hairstyle, a tunic): an uploaded one in its place comes off
export function choose(a, key, value) {
  let now = a; for (const c of a.customs) if (key in (WEAR_KINDS[c.slot]?.bare || {}) && value !== WEAR_KINDS[c.slot].bare[key]) now = { ...now, ...takeOff(now, c) };
  const out = { [key]: value }; if (now !== a) { out.customs = now.customs; for (const k of ['hair', 'headgear', 'torso', 'legs', 'feet']) if (k !== key && now[k] !== a[k]) out[k] = now[k]; } return out;
}
