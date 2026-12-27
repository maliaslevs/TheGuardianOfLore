import { BACK, EARS, FACIAL_HAIR, FEET, HAIR_STYLES, HEADGEAR, HELD, HORNS, LEGS, TAIL, TORSO, TUSKS } from '@/lib/character/catalog';
import { RACE_PRESETS } from '@/lib/character/racePresets';
import { lookId, raceId } from './shelf';

// The parts a character can be made of, as sections to look through. field: what it is in a character's appearance ·
// near: what the picture is taken of ('head', 'hand' or the whole figure) · nothing: the choices that show nothing
const PARTS = [
  ['hair', 'Hair', 'Scissors', HAIR_STYLES, 'hair', 'head', 'hairstyle'], ['beard', 'Beards', 'Scissors', FACIAL_HAIR, 'facialHair', 'head', 'facial hair moustache'],
  ['ears', 'Ears', 'Ear', EARS, 'ears', 'head', 'ears'], ['horns', 'Horns', 'Crown', HORNS, 'horns', 'head', 'horns antlers'],
  ['tusks', 'Tusks', 'Crown', TUSKS, 'tusks', 'head', 'tusks teeth'],
  ['headgear', 'Hats and helmets', 'Crown', HEADGEAR, 'headgear', 'head', 'hat headwear helmet armour armor'], ['torso', 'Tops and armour', 'Shirt', TORSO, 'torso', '', 'clothes outfit armor armour shirt'],
  ['legs', 'Trousers and skirts', 'Shirt', LEGS, 'legs', '', 'clothes outfit pants'], ['feet', 'Shoes', 'Footprints', FEET, 'feet', 'feet', 'clothes outfit shoes footwear'],
  ['held', 'Weapons and things to hold', 'Sword', HELD, 'rightHand', 'hand', 'weapon gear held hand'], ['back', 'Capes, wings and packs', 'Feather', BACK, 'back', '', 'gear back'], ['tail', 'Tails', 'Feather', TAIL, 'tail', '', 'tail'],
];
const NOTHING = new Set(['none', 'bald', 'bare']);
// a choice that shows nothing can't be archived: it has to be there to take a thing off again
export const canArchiveLook = (kind) => !NOTHING.has(kind);

export const CHARACTER_SECTIONS = [
  { key: 'race', label: 'Peoples', icon: 'PersonStanding', team: 'Comes with the app', parts: [['', RACE_PRESETS.map((r) => ({ id: raceId(r.id), label: r.label, words: 'race people species ancestry body', kind: 'race', look: r.patch, near: '' }))]] },
  ...PARTS.map(([key, label, icon, options, field, near, words]) => ({ key, label, icon, team: 'Comes with the app', parts: [['', options.filter((o) => canArchiveLook(o.id)).map((o) => ({ id: lookId(key, o.id), label: o.label, words: `${words} ${label}`, kind: 'look', look: { [field]: o.id }, near }))]] })),
];
