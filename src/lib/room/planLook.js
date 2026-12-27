// How a room of a floorplan looks when you stand in it. Each kind of building
// has its usual look; a room keeps only what is different (room.look in the plan).
const CORMORANT = '"Cormorant Garamond", Georgia, serif', SERIF = 'Georgia, "Times New Roman", serif';
const BASE = {
  theme: 'plan', look: 'plan', finish: 'plaster', ceil: 'plaster', shape: 'flat', high: 0, walls: '#d8ccb6', roof: '#e6dfd0', trim: '#6b4c32', wood: '#7a5230', metal: '#b58d4a', fabric: '#8a4b3a', lights: '#ffc27a', screens: '#e3b566', accent: '#a8432f', paper: '#f3ead6', ink: '#33261a',
  bright: 1, time: 'day', out: '', sway: 'gentle', font_title: CORMORANT, font_text: SERIF, font_size: 1, sky1: '#1b2a6b', sky2: '#7a2f8f', iron: '#2b332f', tint: '#cfe0e6',
};
const TYPES = {
  house: { finish: 'plaster', ceil: 'beams', walls: '#e0d5bd', roof: '#e8dfca', fabric: '#8f5140' },
  inn: { finish: 'timber', ceil: 'beams', walls: '#d9c7a2', roof: '#d8c6a4', trim: '#4f3522', fabric: '#7c3a2c' },
  manor: { finish: 'panel', ceil: 'plaster', walls: '#7d8f86', roof: '#ece6d8', trim: '#5a3a24', wood: '#5e3a22', fabric: '#6b2f3c', metal: '#c9a253' },
  temple: { finish: 'stone', ceil: 'coffers', walls: '#e8e0cf', roof: '#dcd2bd', trim: '#c9bb9d', wood: '#8a6238', fabric: '#2f5a7a', metal: '#d3ab52' },
  castle: { finish: 'stone', ceil: 'beams', walls: '#aaa295', roof: '#8d7a62', trim: '#4a3524', wood: '#5f4029', fabric: '#2f4a6b', metal: '#a98d56' },
  tower: { finish: 'stone', ceil: 'beams', walls: '#b3a996', roof: '#93805f', trim: '#543b26', wood: '#6a4023', fabric: '#1c3a66' },
  dungeon: { finish: 'stone', ceil: 'stone', walls: '#77726a', roof: '#6b665e', trim: '#3f3227', wood: '#51402f', fabric: '#4a3f35', metal: '#77716a', lights: '#ff9d4a' },
  ship: { finish: 'planks', ceil: 'planks', walls: '#a9774a', roof: '#b48a58', trim: '#5d3f25', wood: '#7a4c2a', fabric: '#2a5a6e', out: '' },
  starship: { finish: 'plating', ceil: 'plating', walls: '#b4bec7', roof: '#8e99a3', trim: '#4a545e', wood: '#8d99a5', metal: '#8f9aa6', fabric: '#2f5f8f', lights: '#cfeaff', screens: '#39c6ff', accent: '#ff8a3c', paper: '#eef3f7', ink: '#0e1a26' },
  vehicle: { finish: 'planks', ceil: 'planks', walls: '#b98a55', roof: '#d9bd8a', trim: '#5d3f25', wood: '#8a5a32', metal: '#c9a253', fabric: '#7a2430' },
  cave: { finish: 'rock', ceil: 'rock', walls: '#b9ad98', roof: '#a69b88', trim: '#5a4634', wood: '#6b4c32', fabric: '#7a5a3c', lights: '#ff9d4a' },
  dock: { sway: 'still', finish: 'planks', ceil: 'beams', walls: '#a9855c', roof: '#b99a70', trim: '#5d4229', wood: '#85603c', fabric: '#2f5f86', metal: '#8a7a55' },
  other: {},
};
export const HIGH = { house: 2.9, inn: 3, manor: 3.6, other: 3.1, temple: 5, castle: 4.4, tower: 3.7, dungeon: 2.7, ship: 2.4, starship: 2.7, vehicle: 2.4, cave: 3, dock: 2.7 };
export const THICK = { dock: 0.24, castle: 0.9, tower: 0.65, dungeon: 0.7, cave: 0.8, temple: 0.6, ship: 0.3, starship: 0.4, vehicle: 0.16 }; // outer walls, metres; the rest are 0.35

export const FINISHES = [['plaster', 'Plaster'], ['timber', 'Timber frame'], ['panel', 'Wood panelling'], ['stone', 'Stone blocks'], ['brick', 'Brick'], ['concrete', 'Concrete'], ['stucco', 'Stucco'], ['planks', 'Planks'], ['plating', 'Metal plating'], ['logs', 'Logs'], ['rock', 'Cave rock'], ['drapes', 'Hung with cloth'], ['fitted', 'Fitted stone (Inca)'], ['chevron', 'Chevron stonework (Great Zimbabwe)'], ['adobe', 'Adobe (Pueblo and Sahel)'], ['painted', 'Painted bands (southern Africa)'], ['starred', 'Star tiles (Morocco)'], ['glass', 'Greenhouse glass']];
export const CEILINGS = [['plaster', 'Plaster'], ['beams', 'Wooden beams'], ['planks', 'Planks and beams'], ['coffers', 'Coffered'], ['starred', 'Painted with gold stars'], ['plating', 'Metal plating with light strips'], ['stone', 'Stone'], ['rock', 'Cave rock, uneven and arched'], ['tent', 'Draped cloth'], ['glass', 'Greenhouse glass'], ['sky', 'Open to the sky']];
export const letsSky = (look) => look?.ceil === 'sky' || look?.ceil === 'glass';
// The shape of a ceiling, whatever it is made of
export const SHAPES = [['flat', 'Flat'], ['vault', 'Curved'], ['gable', 'A-frame'], ['dome', 'Dome'], ['crystal', 'Curved, with a dome']]; // the last one for glass only
export const canShape = (look) => !['rock', 'tent', 'sky'].includes(look?.ceil);
// → 'vault' | 'gable' | 'dome' | 'crystal', or null for a flat ceiling and those with a form of their own
export const shapeOf = (look) => { const s = look?.shape; if (!canShape(look) || !['vault', 'gable', 'dome', 'crystal'].includes(s)) return null; return s === 'crystal' && look.ceil !== 'glass' ? 'vault' : s; };
export const stained = (look) => look?.stain ?? shapeOf(look) === 'crystal';
export const GLASS_COLOURS = [['iron', 'Glass frames'], ['tint', 'Glass']]; // only for rooms with something of glass
export const PLAN_COLOURS = [
  ['walls', 'Walls'], ['roof', 'Ceiling'], ['trim', 'Doors, beams and frames'], ['wood', 'Furniture wood'], ['metal', 'Metal'], ['fabric', 'Cloth'], ['lights', 'Lamplight'], ['accent', 'Highlights'], ['paper', 'Paper and linen'], ['ink', 'Ink'],
];
export const planDefaults = (type) => ({ ...BASE, ...(TYPES[type] || TYPES.other) });
// `usual` first, then ready-made looks for any room
export const planPresets = (type) => [
  { id: 'usual', label: 'As the building', d: {} },
  ...[['house', 'Cottage'], ['inn', 'Timbered inn'], ['manor', 'Manor'], ['castle', 'Castle'], ['temple', 'Temple'], ['dungeon', 'Dungeon'], ['ship', 'Ship’s cabin'], ['dock', 'Boathouse'], ['starship', 'Spaceship'], ['cave', 'Cavern']].filter(([k]) => k !== type).map(([k, label]) => ({ id: k, label, d: { ...BASE, ...TYPES[k] } })),
  { id: 'genie', label: 'Genie’s lamp', d: { ...BASE, finish: 'drapes', ceil: 'tent', walls: '#5b2a86', roof: '#7a2f6e', trim: '#3a2018', wood: '#4b2a1c', metal: '#d8a546', fabric: '#8e2f7a', lights: '#ffb056', accent: '#1f6f9a', paper: '#f4e6cf', time: 'night' } },
  { id: 'garden', label: 'Garden room', d: { ...BASE, finish: 'panel', ceil: 'glass', walls: '#dfe6da', roof: '#eef1ea', trim: '#f0eee6', wood: '#b08b5c', fabric: '#5e8a63', accent: '#c56a8a', time: 'day' } },
  { id: 'greenhouse', label: 'Greenhouse', d: { ...BASE, finish: 'glass', ceil: 'glass', shape: 'crystal', walls: '#b9ab95', roof: '#eef1ea', trim: '#3a4a40', wood: '#8a6440', metal: '#d3a552', fabric: '#6f9a63', accent: '#c4576f', time: 'day' } },
];
// Colours a room keeps from the control room it was made from; its furniture still wears them
export const KEPT_COLOURS = [['seats', 'Seats'], ['rug', 'Rugs'], ['cloth', 'Hangings'], ['clay', 'Pots and clay'], ['weave', 'Woven things'], ['hides', 'Hides and furs'], ['columns', 'Columns'], ['hull', 'Fittings'], ['shell', 'Gilded pieces'], ['panel', 'Smooth panels'], ['leaf', 'Leaves'], ['bloom', 'Flowers'], ['water', 'Water'], ['glow', 'Glow'], ['glow2', 'Second glow'], ['coral', 'Coral'], ['cap', 'Mushroom caps'], ['tile', 'Mosaic'], ['tile2', 'Second mosaic colour'], ['gold', 'Gold'], ['scale', 'Dragon'], ['belly', 'Horns and belly'], ['glass', 'Coloured glass'], ['glass2', 'Second glass colour'], ['glass3', 'Third glass colour'], ['glass4', 'Fourth glass colour'], ['glass5', 'Fifth glass colour'], ['glass6', 'Sixth glass colour']];
export const keptColours = (look) => KEPT_COLOURS.filter(([k]) => look?.[k]);
const KEYS = new Set([...PLAN_COLOURS.map(([k]) => k), ...KEPT_COLOURS.map(([k]) => k), 'iron', 'tint', 'shape', 'arc', 'turned', 'sill', 'stain', 'finish', 'ceil', 'high', 'bright', 'lamps_off', 'time', 'time_was', 'time_fixed', 'out', 'sway', 'font_title', 'font_text', 'font_size', 'daylight', 'skin', 'moss', 'lone', 'weather', 'weather_much', 'hear', 'grain', 'grime', 'glass_tint', 'glass_shine', 'fine', 'prints', 'dust', 'edges', 'gloss']);
export const planDesign = (type, look) => ({ ...planDefaults(type), ...(look && typeof look === 'object' ? look : {}), theme: 'plan', look: 'plan' });
// only what is different from the usual, to keep in the plan
export function lookOf(type, design) { const usual = planDefaults(type), out = {}; for (const [k, v] of Object.entries(design)) if (KEYS.has(k) && v !== undefined && v !== usual[k]) out[k] = v; return out; }
export const highOf = (type, room) => (room?.look?.high > 0 ? room.look.high : HIGH[type] || HIGH.other);
// How far a ceiling's beams hang below it (metres): the head of a column stands under them
export const hangs = (ceil) => ({ beams: 0.42, coffers: 0.21, planks: 0.16, plating: 0.11, starred: 0.1 })[ceil] || 0;
export const metresOf = (plan) => plan.unit * (plan.unit_label === 'm' ? 1 : 0.3048);
