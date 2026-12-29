import { WEAR_KINDS } from './wearKinds';
import { DEFAULT_SHAPE, REGIONS, parseShape } from './rig/bodyShape';
import { SKIN } from './skin';
import { DEFAULT_FACE, parseFace } from './face/spec';
import { CHARM } from './merfolk';

// Option lists for the character creator. Format: "id:Label,id:Label"
const opts = (s) => s.split(',').map((p) => { const [id, label] = p.split(':'); return { id, label }; });

export const HAIR_STYLES = opts('bald:Bald,cropped:Cropped,short:Short,long:Long,ponytail:Ponytail,swept:Swept ponytail,bun:Bun,mohawk:Mohawk,braids:Braids,wild:Wild,bob:Bob,wavy:Wavy,curly:Curly,coily:Coily,locs:Locs,box:Box braids,fade:Short coils,pixie:Pixie');
export const FACIAL_HAIR = opts('none:None,moustache:Moustache,goatee:Goatee,beard:Beard,long_beard:Long beard');
export const EARS = opts('round:Round,pointed:Pointed,long:Elven,beast:Beast,fin:Fins');
export const HORNS = opts('none:None,nubs:Nubs,spikes:Spikes,ram:Ram,demon:Demon,unicorn:Unicorn');
export const TUSKS = opts('none:None,small:Small,large:Large');
export const HEADGEAR = opts('none:None,helmet:Helmet,horned_helm:Horned helm,hood:Hood,wizard_hat:Wizard hat,crown:Crown,circlet:Circlet');
export const TORSO = opts('none:Bare,shirt:Shirt,jacket:Jacket,tunic:Tunic,leather:Leather vest,chainmail:Chainmail,plate:Plate armor,robe:Robe');
export const LEGS = opts('none:Bare,pants:Trousers,shorts:Shorts,skirt:Skirt,armored:Armored');
export const FEET = opts('bare:Bare,shoes:Shoes,boots:Boots,greaves:Greaves');
export const HELD = opts('none:Empty,sword:Sword,greatsword:Greatsword,dagger:Dagger,axe:Axe,hammer:Warhammer,mace:Mace,spear:Spear,staff:Staff,wand:Wand,bow:Bow,shield_round:Round shield,shield_kite:Kite shield,tome:Tome,lantern:Lantern,torch:Torch,orb:Orb');
export const BACK = opts('none:None,cape:Cape,wings_feather:Feathered wings,wings_bat:Bat wings,wings_fairy:Fairy wings,quiver:Quiver,backpack:Backpack,sheathed_sword:Sheathed sword');
export const TAIL = opts('none:None,demon:Demon,lizard:Lizard,fox:Fox,fish:Fish tail');
export const FLUKES = opts('crescent:Crescent,veil:Veil,fork:Forked,fan:Fan'); // the fin at the end of a fish tail
export const SLOTS = opts('body:Full body (replaces figure),head:Head,rightHand:Right hand,leftHand:Left hand,back:Back,chest:Chest,waist:Waist,shoulders:Shoulders (one for each side),wings:Wings,tail:Tail');
// where an uploaded model can go: also as something to wear, fitted to the body (see wear.js)
export const PLACES = [...SLOTS, ...Object.entries(WEAR_KINDS).map(([id, k]) => ({ id, label: `${k.label} (fitted)` }))];

export const PALETTES = {
  skin: ['#f6d7c3', '#e0ac8a', '#c68863', '#8d5524', '#5c3a21', '#6f8f4e', '#8fae5b', '#b04a4a', '#5b7fb5', '#9a8fb8', '#b8c2b0', '#3f7f73'],
  hair: ['#0f0d0c', '#3b2a1a', '#7b4a26', '#c58f4a', '#e8d39a', '#a33b20', '#d9d9d9', '#f5f5f5', '#4b6bd6', '#7c3aed', '#2f9e5b', '#db2777'],
  eyes: ['#2b1a12', '#4a2c1a', '#6b4423', '#8f5f2e', '#a8772f', '#8a7a3c', '#6f7d3f', '#4f7a4a', '#3f7f73', '#5f7f98', '#3b6ea5', '#8a9199', '#c9a227', '#b91c1c', '#7c3aed', '#22d3ee'],
  lips: ['#c9766e', '#d9536f', '#b3263e', '#7d1f3a', '#8a4a78', '#6d5bb0', '#3f6fa8', '#2b2430'],
  paint: ['#f5f5f5', '#1f2937', '#b3263e', '#1d4ed8', '#0e7490', '#15803d', '#c9a227', '#db2777'],
  scales: ['#1f9e97', '#2f6fb5', '#5a4fb0', '#8a3f9e', '#c2476f', '#d9743a', '#c9a227', '#3f9e5b', '#2b3f66', '#b9c7d6'],
  cloth: ['#7c3aed', '#1d4ed8', '#15803d', '#b91c1c', '#a16207', '#3f3f46', '#f5f5f4', '#0f172a', '#9d174d', '#0e7490'],
  metal: ['#a8a29e', '#d4d4d8', '#c9a227', '#b87333', '#3f3f46', '#1f2937'],
  horn: ['#e8e0cc', '#a8a29e', '#1f1f1f', '#7f1d1d', '#c9a227'],
};

export const DEFAULT_APPEARANCE = {
  race: 'human', pose: 'idle',
  // whole-body sliders; each body part's own sizes are in `shape` (see rig/bodyShape.js)
  body: { height: 1, build: 1, torso: 1, head: 1, arms: 1, legs: 1, muscle: 0.35, fat: 0.25, ...REGIONS },
  shape: DEFAULT_SHAPE,
  joints: {}, hands: {}, aim: {}, stand: {}, free: false, // what was changed on top of the pose (see rig/pose.js)
  skin: '#e0ac8a', eyes: '#6b4423', hair: 'short', hairColor: '#3b2a1a', facialHair: 'none',
  features: 0.5, skinLook: SKIN, // how strong the face is cut (0 soft – 1 strong), and what its skin is like (see skin.js)
  face: DEFAULT_FACE, traits: { ears: 1, horns: 1, wings: 1, tail: 1 }, // the shape of the face and what it expresses (see face/spec.js), and how large what a species has is
  hairLook: 'locks', hairTip: null, // in thick locks or 'fine', and the colour it goes over to at the ends
  ears: 'round', horns: 'none', tusks: 'none', hornColor: '#e8e0cc',
  headgear: 'none', torso: 'tunic', legs: 'pants', feet: 'boots',
  primary: '#7c3aed', secondary: '#3f3f46', metal: '#a8a29e',
  rightHand: 'none', leftHand: 'none', back: 'none', tail: 'none',
  fluke: 'crescent', tailColor: null, finColor: null, charm: CHARM, // of a fish tail (see merfolk.js); no colour of its own: sea green
  customs: [],
  grips: {}, // how they hold the app's own things, where that was changed: { id: a hold } (see rig/grasp.js)
};

export function parseAppearance(str) {
  let a = {};
  try { a = JSON.parse(str || '{}') || {}; } catch { a = {}; }
  return {
    ...DEFAULT_APPEARANCE, ...a,
    body: { ...DEFAULT_APPEARANCE.body, ...(a.body || {}) },
    skinLook: { ...SKIN, ...(a.skinLook || {}) },
    face: parseFace(a.face), traits: { ...DEFAULT_APPEARANCE.traits, ...(a.traits || {}) },
    shape: parseShape(a.shape), charm: { ...CHARM, ...(a.charm || {}) },
    ...Object.fromEntries(['joints', 'hands', 'aim', 'stand'].map((k) => [k, a[k] && typeof a[k] === 'object' ? a[k] : {}])),
    customs: a.customs || [], grips: a.grips && typeof a.grips === 'object' ? a.grips : {},
  };
}