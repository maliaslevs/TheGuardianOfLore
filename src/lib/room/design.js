import { WORLD_DESIGNS, WORLD_KEYS, WORLD_NAMES } from './worlds/designs';
const SKY = { sky1: '#0c2350', sky2: '#3b1d6b' }; // space, when that is what the windows look onto
// The look of a 3D room. Stored as JSON in Universe.room_design and World.room_design.
// ── a spaceship ──
export const DEFAULT_DESIGN = {
  theme: 'ship', look: 'ship', time: 'day', out: '', decor: null,
  hull: '#e8ecf1', trim: '#2b323c', floor: '#cdd5de', lights: '#8fe6ff', screens: '#4cc9ff', accent: '#ff5d4a',
  seats: '#3b4350', holo: '#5fdcff', sky1: '#0c2350', sky2: '#3b1d6b',
  bright: 1, window_world: '', table_system: null, folded: [],
  font_title: '"Orbitron", sans-serif', font_text: 'ui-sans-serif, system-ui, sans-serif', font_size: 1, // writing on screens, and later on scrolls and tablets
};

export const DESIGN_COLOURS = [
  ['hull', 'Walls and ceiling'], ['trim', 'Dark metal'], ['floor', 'Floor'], ['seats', 'Seats'],
  ['lights', 'Light strips'], ['screens', 'Screens'], ['accent', 'Buttons and alerts'], ['holo', 'Holograms'],
  ['sky1', 'Space'], ['sky2', 'Nebula'],
];

export const DESIGN_PRESETS = [
  { id: 'polar', label: 'Polar white', d: {} },
  { id: 'bridge', label: 'Command grey', d: { hull: '#7d8791', trim: '#1b2026', floor: '#59626c', lights: '#bfe9ff', screens: '#3fa9ff', accent: '#ffd23f', seats: '#6b7480', holo: '#7dffb0', sky1: '#07142e', sky2: '#15324f' } },
  { id: 'neon', label: 'Neon violet', d: { hull: '#b9aee6', trim: '#3a2d6b', floor: '#8b7fc4', lights: '#4ff4ff', screens: '#3df0ff', accent: '#ff5fc4', seats: '#51449a', holo: '#7af7ff', sky1: '#2a0f5e', sky2: '#c0327f' } },
  { id: 'ember', label: 'Ember', d: { hull: '#4a4242', trim: '#171212', floor: '#332c2c', lights: '#ff8a4a', screens: '#ffb35c', accent: '#ff3b30', seats: '#2b2222', holo: '#ffb070', sky1: '#1f0a14', sky2: '#7a2a18' } },
  { id: 'verdant', label: 'Verdant', d: { hull: '#dfe8dd', trim: '#24352e', floor: '#b7c7b8', lights: '#a5ffb8', screens: '#5cf0b0', accent: '#ffc857', seats: '#35524a', holo: '#8dffc4', sky1: '#06282d', sky2: '#1d5a48' } },
  { id: 'royal', label: 'Midnight gold', d: { hull: '#26304a', trim: '#0e1322', floor: '#1b2338', lights: '#ffd98a', screens: '#ffcf70', accent: '#ff7a59', seats: '#161c2e', holo: '#ffe0a0', sky1: '#0a1030', sky2: '#4a2f6e' } },
];

// ── or a modern office ──
const CORMORANT = '"Cormorant Garamond", Georgia, serif', PLAYFAIR = '"Playfair Display", Georgia, serif', SERIF = 'Georgia, "Times New Roman", serif';
export const OFFICE_DESIGN = {
  ...SKY, theme: 'office', look: 'study', out: '', decor: null, walls: '#6a6058', wood: '#5a3a26', floor: '#6b4630', metal: '#c9a253', seats: '#a9683c', fabric: '#8d8a88', lights: '#ffc27a', screens: '#e3b566', accent: '#b8553a', paper: '#f3ead6', ink: '#3a2a1c',
  bright: 1, time: 'sunset', font_title: CORMORANT, font_text: SERIF, font_size: 1,
};
export const OFFICE_COLOURS = [
  ['walls', 'Walls and ceiling'], ['wood', 'Shelves and desk'], ['floor', 'Floor'], ['metal', 'Metal'], ['seats', 'Main chairs'], ['fabric', 'Rug, curtains and cushions'],
  ['lights', 'Lamps and shelf lights'], ['screens', 'Computer'], ['accent', 'Pins and highlights'], ['paper', 'Paper'], ['ink', 'Ink'],
];
export const OFFICE_PRESETS = [
  { id: 'walnut', label: 'Walnut study', d: {} },
  { id: 'violet', label: 'Marble and violet', d: { look: 'penthouse', walls: '#efe9e2', wood: '#e9dfd0', floor: '#eeebea', metal: '#d8b36a', seats: '#f1e9dc', fabric: '#6b3fa0', lights: '#ffdca6', screens: '#b58cff', accent: '#8e4ec6', paper: '#fffaf0', ink: '#3b2a55', time: 'night', font_title: PLAYFAIR } },
  { id: 'forest', label: 'Oak and forest', d: { walls: '#3f4d42', wood: '#8a6240', floor: '#8b6a48', seats: '#5d6b4c', fabric: '#b9ab8a', screens: '#8fd6a1', accent: '#c98a3a', time: 'dawn' } },
  { id: 'coast', label: 'Coastal white', d: { look: 'penthouse', walls: '#f4f3ee', wood: '#d9c7a8', floor: '#d8cfbf', metal: '#b98f5a', seats: '#e7e2d6', fabric: '#5b8fa8', lights: '#fff0d2', screens: '#6cc3e0', accent: '#e07a5f', paper: '#ffffff', ink: '#27465a', time: 'day', font_title: PLAYFAIR } },
  { id: 'midnight', label: 'Midnight study', d: { walls: '#232a3c', wood: '#2b2430', floor: '#33292b', metal: '#d3ad62', seats: '#6d2f3c', fabric: '#3e4a6e', screens: '#8db4ff', accent: '#c75a6b', time: 'night' } },
  { id: 'rose', label: 'Blush and brass', d: { look: 'penthouse', walls: '#f3e3de', wood: '#e6cfc4', floor: '#efe4de', metal: '#c99a5b', seats: '#f0ddd6', fabric: '#b5657a', lights: '#ffd9b0', screens: '#f09ab0', accent: '#a83f5b', paper: '#fff8f3', ink: '#5a2c38', time: 'sunset', font_title: PLAYFAIR } },
];
// ── or its medieval tower ── the same settings, with a dome and columns
export const TOWER_DESIGN = {
  ...SKY, theme: 'tower', look: 'dome', out: '', decor: null, walls: '#c9b99c', columns: '#b9a684', dome: '#1d3f6e', wood: '#6a4023', floor: '#a59a86', metal: '#c99b45', seats: '#23506f', fabric: '#1c3a66', lights: '#ffb45e', screens: '#7a4a14', accent: '#8d3a2c', paper: '#f2e4c6', ink: '#33200f',
  bright: 1, time: 'day', font_title: '"Cinzel", Georgia, serif', font_text: CORMORANT, font_size: 1,
  banner: 'lion', banner_picture: '', banner_field: 'plain', banner_one: '', banner_two: '', banner_beast: '', // empty colours follow the tower's own
};
export const TOWER_COLOURS = [
  ['walls', 'Stone walls'], ['columns', 'Columns and carving'], ['dome', 'Painted dome'], ['wood', 'Bookcases and table'], ['floor', 'Flagstones'], ['metal', 'Gilding'], ['seats', 'Sofas and chairs'], ['fabric', 'Carpet and curtains'],
  ['lights', 'Candlelight'], ['screens', 'Page borders and crystal ball'], ['accent', 'Ribbons and highlights'], ['paper', 'Parchment'], ['ink', 'Ink'],
];
export const TOWER_PRESETS = [
  { id: 'dome', label: 'Painted dome', d: {} },
  { id: 'stars', label: 'Midnight star library', d: { look: 'stars', walls: '#27345c', columns: '#1b2c5e', dome: '#070f33', wood: '#1c274f', floor: '#2c3766', metal: '#d8a24a', seats: '#17307c', fabric: '#17296a', lights: '#ffc277', screens: '#2c4fa8', accent: '#8a3b2a', paper: '#eee6d2', ink: '#1a2147', time: 'dawn' } },
  { id: 'rose', label: 'Rose cloister', d: { walls: '#d8c4b4', columns: '#a5877a', dome: '#6b2438', wood: '#5a2f22', floor: '#a8968c', seats: '#7c2d42', fabric: '#6a2237', screens: '#7c2d42', accent: '#2f4d5c', time: 'sunset' } },
  { id: 'moss', label: 'Forest keep', d: { walls: '#a7a58c', columns: '#7f7d62', dome: '#1f4634', wood: '#55391f', floor: '#8c8a76', seats: '#355c3d', fabric: '#234a33', screens: '#2f5a35', accent: '#9a5a22', time: 'dawn' } },
  { id: 'raven', label: 'Raven spire', d: { look: 'stars', walls: '#4a4650', columns: '#2a2630', dome: '#140f1f', wood: '#231a1e', floor: '#4a454d', metal: '#b9b3c4', seats: '#4b1f33', fabric: '#3a1a33', lights: '#ff9d5c', screens: '#5a2a4e', accent: '#a23b3b', ink: '#231527', time: 'night' } },
  { id: 'dawn', label: 'Ivory observatory', d: { look: 'stars', walls: '#e4dccb', columns: '#cbbd9f', dome: '#24406f', wood: '#8a6238', floor: '#cfc6b4', metal: '#c99b45', seats: '#8fa3bd', fabric: '#5877a3', screens: '#3a5a8c', time: 'dawn' } },
];
// ── or its prehistoric home ── hut, cave or stone house
export const ANCIENT_DESIGN = {
  ...SKY, theme: 'ancient', look: 'thatch', out: '', decor: null, walls: '#8d7a62', roof: '#b08a4e', wood: '#6f543a', floor: '#83715a', clay: '#8a5a3c', weave: '#b48e55', hides: '#94704c', lights: '#ff9a3c', screens: '#7a3f17', accent: '#9c3f1e', paper: '#e2c99c', ink: '#2c1a10',
  bright: 1, time: 'day', font_title: '"Macondo", Georgia, serif', font_text: SERIF, font_size: 1,
};
export const ANCIENT_COLOURS = [
  ['walls', 'Walls and stone'], ['roof', 'Thatch'], ['wood', 'Branches and benches'], ['floor', 'Earth floor'], ['clay', 'Pots, oven and tablets'], ['weave', 'Baskets, mats and rope'], ['hides', 'Hides and furs'],
  ['lights', 'Firelight'], ['screens', 'Page borders and titles'], ['accent', 'Red ochre'], ['paper', 'Stretched hides and pages'], ['ink', 'Charcoal and carving'],
];
export const ANCIENT_PRESETS = [
  { id: 'thatch', label: 'Thatched roundhouse', d: {} },
  { id: 'cave', label: 'Painted cave', d: { look: 'cave', walls: '#a3825e', wood: '#6a4a30', floor: '#8c7558', clay: '#7d5138', weave: '#b0885a', hides: '#a58a6c', time: 'sunset' } },
  { id: 'stone', label: 'Stone longhouse', d: { look: 'stone', walls: '#8c7b68', roof: '#8d6b42', wood: '#76593b', floor: '#7c6248', clay: '#6e4c39', weave: '#a37d4c', hides: '#86684c', time: 'day' } },
  { id: 'redrock', label: 'Red rock shelter', d: { look: 'cave', walls: '#b0643f', wood: '#7a5236', floor: '#a8673f', clay: '#c27a4c', weave: '#cda262', hides: '#c79a6a', accent: '#6d1f12', paper: '#efd2a2', time: 'dawn' } },
  { id: 'winter', label: 'Winter hut', d: { walls: '#8f928f', roof: '#a29a86', wood: '#5d5148', floor: '#7d7a73', clay: '#6c5d55', weave: '#a89a7c', hides: '#cfc6b6', lights: '#ffab57', screens: '#3b566b', accent: '#3f6780', paper: '#e9e2d0', time: 'night' } },
  { id: 'ice', label: 'Ice-age cavern', d: { look: 'cave', walls: '#7f909c', wood: '#5f5348', floor: '#76828a', clay: '#5f5a58', weave: '#9a8d72', hides: '#d9d2c4', lights: '#ffa04a', screens: '#33566e', accent: '#a34a2a', paper: '#e7e4da', ink: '#1d2830', time: 'night' } },
];
// ── or aboard a sailing ship ── the captain's cabin or a bright saloon
const FELL = '"IM Fell English", Georgia, serif';
export const SEA_DESIGN = {
  ...SKY, theme: 'sea', look: 'cabin', out: '', decor: null, walls: '#644a31', beams: '#573d26', wood: '#5f3e22', floor: '#665b4d', metal: '#c0964e', seats: '#7c2a22', fabric: '#6d241c', rug: '#7e2222', lights: '#ffb35e', screens: '#8a4a1c', accent: '#9c2f22', paper: '#ecd9ae', ink: '#2e1c10',
  bright: 1, time: 'sunset', sway: 'gentle', font_title: '"Pirata One", Georgia, serif', font_text: FELL, font_size: 1,
};
export const SEA_COLOURS = [
  ['walls', 'Planked walls and deck above'], ['beams', 'Beams and posts'], ['wood', 'Furniture and carving'], ['floor', 'Deck boards'], ['metal', 'Brass'], ['seats', 'Benches and chairs'], ['fabric', 'Curtains and bedding'], ['rug', 'Kilim'],
  ['lights', 'Lanterns and candles'], ['screens', 'Page borders and titles'], ['accent', 'Cushions and highlights'], ['paper', 'Charts and paper'], ['ink', 'Ink'],
];
export const SEA_PRESETS = [
  { id: 'cabin', label: 'Captain’s cabin', d: {} },
  { id: 'saloon', label: 'Porthole saloon', d: { look: 'saloon', walls: '#7f5a2e', beams: '#6f4b23', wood: '#69431c', floor: '#94703f', metal: '#d3a24e', seats: '#98202e', fabric: '#8a1f28', rug: '#84282a', lights: '#ffcb7d', accent: '#b98f4a', paper: '#f0dfb6', time: 'day' } },
  { id: 'navy', label: 'Royal navy', d: { look: 'saloon', walls: '#e4ddcb', beams: '#c9b78f', wood: '#6b4128', floor: '#a88a64', metal: '#d9ab4c', seats: '#22406e', fabric: '#1f3a66', rug: '#22406e', lights: '#ffd394', screens: '#22406e', accent: '#a8322c', paper: '#f6ecd2', ink: '#1a2440', time: 'day' } },
  { id: 'ghost', label: 'Ghost ship', d: { walls: '#4a5450', beams: '#37403e', wood: '#46504b', floor: '#4e5653', metal: '#8a9a8a', seats: '#2f4a48', fabric: '#33504c', rug: '#24444a', lights: '#8dffc8', screens: '#2f6b5c', accent: '#3f7a66', paper: '#d3d8c4', ink: '#17231f', time: 'night' } },
  { id: 'corsair', label: 'Black corsair', d: { walls: '#3b2a24', beams: '#241814', wood: '#33201a', floor: '#43352e', metal: '#d2a13f', seats: '#4d1420', fabric: '#3c0f18', rug: '#5c1620', lights: '#ff9240', accent: '#c02c2c', time: 'night' } },
  { id: 'lagoon', label: 'Lagoon trader', d: { look: 'saloon', walls: '#a9774a', beams: '#8f6238', wood: '#8a5a30', floor: '#b98f5f', metal: '#c99a52', seats: '#1f7f7a', fabric: '#2a8f86', rug: '#d0703a', lights: '#ffd08a', screens: '#1f7f7a', accent: '#d8703a', paper: '#f8ecc9', ink: '#20383a', time: 'dawn' } },
];
export const SWAYS = [['still', 'Still'], ['gentle', 'Gentle rocking'], ['rough', 'Rough sea']];
// ── or a genie's ── a lantern-lit tent, a carved chamber, or the inside of the lamp
export const GENIE_DESIGN = {
  ...SKY, theme: 'genie', look: 'tent', out: '', decor: null, walls: '#7a3148', wood: '#5a2f1d', floor: '#8c5a48', metal: '#d8a03c', seats: '#8f2466', fabric: '#27408f', cloth: '#d8692a', rug: '#7d1730', lights: '#ffb35a', screens: '#3f8be0', accent: '#b8306e', paper: '#f6e5bf', ink: '#33160f',
  bright: 1, time: 'sunset', font_title: '"Cinzel Decorative", Georgia, serif', font_text: CORMORANT, font_size: 1,
  banner: 'phoenix', banner_picture: '', banner_field: 'plain', banner_one: '', banner_two: '', banner_beast: '',
};
export const GENIE_COLOURS = [
  ['walls', 'Walls'], ['wood', 'Carved wood'], ['floor', 'Floor'], ['metal', 'Brass and gold'], ['fabric', 'Curtains and first cloth'], ['cloth', 'Second cloth'], ['seats', 'Benches'], ['rug', 'Rugs'],
  ['lights', 'Lanterns and candles'], ['screens', 'The genie, and page borders'], ['accent', 'Cushions and highlights'], ['paper', 'Pages'], ['ink', 'Ink'],
];
export const GENIE_PRESETS = [
  { id: 'bazaar', label: 'Lantern tent', d: {} },
  { id: 'chamber', label: 'Midnight chamber', d: { look: 'chamber', walls: '#4a2a3a', wood: '#3f2116', floor: '#5a3a28', metal: '#cf9a3e', seats: '#6d1f5e', fabric: '#4a2272', cloth: '#a8481f', rug: '#6e1626', accent: '#b52a5c', time: 'night' } },
  { id: 'lamp', label: 'Inside the lamp', d: { look: 'lamp', walls: '#c98f38', wood: '#6b3a20', floor: '#a8762f', metal: '#e2ae48', seats: '#a31f4e', fabric: '#5b2a86', cloth: '#c22a6e', rug: '#8a1a3a', accent: '#e0782a', time: 'day' } },
  { id: 'oasis', label: 'Oasis', d: { walls: '#2f6f6e', wood: '#7a4a28', floor: '#c09a68', metal: '#d9ab4c', seats: '#1f7f7a', fabric: '#1c6f7d', cloth: '#e8c98a', rug: '#1f5f66', screens: '#1fa39a', accent: '#d8703a', time: 'day' } },
  { id: 'rose', label: 'Desert rose', d: { look: 'chamber', walls: '#b9707a', wood: '#7a4a3a', floor: '#c99a86', metal: '#e0b060', seats: '#c2607e', fabric: '#a8456a', cloth: '#f0b48c', rug: '#a83c56', screens: '#a85ac8', accent: '#e58a5a', time: 'dawn' } },
  { id: 'djinn', label: 'Smoke and embers', d: { look: 'lamp', walls: '#5a4636', wood: '#2f1c14', floor: '#3a2c24', metal: '#b07a34', seats: '#5c1418', fabric: '#2a1a2e', cloth: '#7a1f14', rug: '#4a1016', lights: '#ff8a3a', screens: '#e0522a', accent: '#c23a1c', time: 'night' } },
];
// ── or a greenhouse ── iron and glass, an old glasshouse, or a study under a dome
export const GARDEN_DESIGN = {
  ...SKY, theme: 'garden', look: 'conservatory', out: '', decor: null, walls: '#d9cfb8', frame: '#3f6b5a', wood: '#7a5232', floor: '#cfc6b2', metal: '#c9a04e', fabric: '#3f6b5a', leaf: '#4f7f3c', bloom: '#5fe6d8', glass: '#a9dcd2', lights: '#ffd08a', screens: '#2f6b52', accent: '#8a5ac8', paper: '#f6efd8', ink: '#22301f',
  bright: 1, time: 'day', font_title: '"Cinzel", Georgia, serif', font_text: CORMORANT, font_size: 1,
  banner: 'tree', banner_picture: '', banner_field: 'plain', banner_one: '', banner_two: '', banner_beast: '',
};
export const GARDEN_COLOURS = [
  ['frame', 'Ironwork'], ['glass', 'Coloured glass'], ['walls', 'Walls'], ['floor', 'Floor'], ['wood', 'Tables and shelves'], ['metal', 'Brass'], ['leaf', 'Leaves'], ['bloom', 'Glowing flowers'], ['fabric', 'Cloth'],
  ['lights', 'Lamps'], ['screens', 'Page borders and titles'], ['accent', 'Petals and highlights'], ['paper', 'Pages'], ['ink', 'Ink'],
];
export const GARDEN_PRESETS = [
  { id: 'iris', label: 'Iris conservatory', d: {} },
  { id: 'glasshouse', label: 'Clockwork glasshouse', d: { look: 'glasshouse', walls: '#8a8272', frame: '#4c7a70', wood: '#5f432c', floor: '#a8a290', metal: '#b98a44', leaf: '#4a6b34', bloom: '#4fe6e0', glass: '#8fc9d8', lights: '#ffb35e', accent: '#c86a9a', time: 'sunset' } },
  { id: 'domed', label: 'Domed study', d: { look: 'study', walls: '#5f4330', frame: '#2f4a3c', wood: '#5a3a24', floor: '#8a4a34', metal: '#b9924a', leaf: '#4f7a34', bloom: '#d8f0a0', glass: '#cfe6dc', lights: '#ffc27a', accent: '#a8483a', time: 'day' } },
  { id: 'moon', label: 'Moonflower house', d: { look: 'glasshouse', walls: '#4c5468', frame: '#33485c', wood: '#3a3230', floor: '#6a7280', metal: '#a9b4c4', leaf: '#3a6a5c', bloom: '#8fb0ff', glass: '#7f9ce0', lights: '#d8c8ff', screens: '#3a4a8a', accent: '#b88aff', time: 'night' } },
  { id: 'rose', label: 'Rose house', d: { walls: '#f0ded6', frame: '#f2ece0', wood: '#b08a6a', floor: '#e6d6c8', metal: '#d9ab5c', fabric: '#d8909c', leaf: '#6a9a50', bloom: '#ffb8d0', glass: '#ffd8dc', screens: '#a8486a', accent: '#d84a78', time: 'dawn' } },
  { id: 'apothecary', label: 'Poison garden', d: { look: 'study', walls: '#2c2a2c', frame: '#4a3a5c', wood: '#33261f', floor: '#3f3a38', metal: '#8a9a5c', leaf: '#3c5a34', bloom: '#a8ff5c', glass: '#a88ad8', lights: '#c8ff9a', screens: '#4a6a24', accent: '#7a2a8a', time: 'night' } },
];
// ── or a garden of the future ── a round court with a golden tree, or a terrace at sunset
export const EDEN_DESIGN = {
  ...SKY, theme: 'eden', look: 'atrium', out: '', decor: null, walls: '#d8ab98', panel: '#e9c3b2', wood: '#f3ddcf', floor: '#f2dccb', metal: '#dba08a', shell: '#e6b878', seats: '#0f3b4d', fabric: '#a9b84e', leaf: '#3f7a4c', bloom: '#ff8f97', water: '#4fe08a', lights: '#ffc48f', screens: '#a8584a', accent: '#e8737f', paper: '#fdf1e4', ink: '#4a2430',
  bright: 1, time: 'sunset', font_title: '"Cinzel Decorative", Georgia, serif', font_text: CORMORANT, font_size: 1,
  banner: 'tree', banner_picture: '', banner_field: 'plain', banner_one: '', banner_two: '', banner_beast: '',
};
export const EDEN_COLOURS = [
  ['walls', 'Walls'], ['panel', 'Smooth walls and door'], ['wood', 'Marble steps and shelves'], ['floor', 'Floor'], ['metal', 'Rose gold'], ['shell', 'Gilded tree and shells'], ['seats', 'Velvet seats'], ['fabric', 'Silk'], ['leaf', 'Leaves'], ['bloom', 'Lilies'], ['water', 'Pool'],
  ['lights', 'Lamps and light strips'], ['screens', 'Page borders and titles'], ['accent', 'Cushions and highlights'], ['paper', 'Pages'], ['ink', 'Ink'],
];
export const EDEN_PRESETS = [
  { id: 'rosegold', label: 'Rose-gold atrium', d: {} },
  { id: 'terrace', label: 'Sunset terrace', d: { look: 'terrace', walls: '#b98092', panel: '#c9503c', wood: '#f0c49a', floor: '#f6bd94', metal: '#e0a04e', shell: '#eeb35a', seats: '#c9703a', fabric: '#a8b83c', leaf: '#5f7d34', bloom: '#ff9a7a', lights: '#ffb866', accent: '#e2583c', time: 'sunset' } },
  { id: 'jade', label: 'Jade and pearl', d: { walls: '#c3d6cc', panel: '#e6efe8', wood: '#f4f6ef', floor: '#e6efe9', metal: '#c9b27a', shell: '#cfe0c0', seats: '#1f5a4c', fabric: '#8fc9b0', bloom: '#fff0f3', water: '#5fe0d0', lights: '#fff0cc', screens: '#2f6b5a', accent: '#5aa88a', ink: '#1f3a34', time: 'day' } },
  { id: 'lagoon', label: 'Blue hour', d: { look: 'terrace', walls: '#5a6aa0', panel: '#3b4a86', wood: '#c9d2ea', floor: '#a9b8dc', metal: '#c9b0d8', shell: '#a8b8f0', seats: '#4a2f7a', fabric: '#7f9ae0', leaf: '#2f6a6a', bloom: '#e0a8ff', water: '#4fc8ff', lights: '#ffd9b0', screens: '#5a4aa0', accent: '#b07ae0', paper: '#f3f0ff', ink: '#221f4a', time: 'night' } },
  { id: 'coral', label: 'Coral reef', d: { walls: '#f0a48c', panel: '#fbd0bc', wood: '#fff0e4', floor: '#ffe6d6', metal: '#f0906a', shell: '#ffc0a0', seats: '#0f7a86', fabric: '#ffb09a', leaf: '#2f8a72', bloom: '#ff6f7f', water: '#3fd8d0', accent: '#ff7a5a', time: 'dawn' } },
  { id: 'onyx', label: 'Black orchid', d: { walls: '#4a3a48', panel: '#2c222e', wood: '#5a4a58', floor: '#3c313c', metal: '#d3a24e', shell: '#c98f48', seats: '#5c1a3a', fabric: '#6a2a5a', leaf: '#2f5a44', bloom: '#c85aa8', water: '#8a5ae0', lights: '#ffb46a', screens: '#7a2a5a', accent: '#c83a6a', time: 'night' } },
];
const THEMES = { ship: DEFAULT_DESIGN, office: OFFICE_DESIGN, tower: TOWER_DESIGN, ancient: ANCIENT_DESIGN, sea: SEA_DESIGN, genie: GENIE_DESIGN, garden: GARDEN_DESIGN, eden: EDEN_DESIGN, ...Object.fromEntries(WORLD_KEYS.map((k) => [k, WORLD_DESIGNS[k].base])) };
// A control room can be any of these, for a planet and for a whole universe.
export const ROOM_NOUN = 'control room', ROOM_TYPES = [['ship', 'Spaceship'], ['office', 'Modern office'], ['tower', 'Medieval tower'], ['ancient', 'Prehistoric home'], ['sea', 'Sea ship'], ['genie', 'Genie’s room'], ['garden', 'Greenhouse'], ['eden', 'Future garden'], ...WORLD_KEYS.map((k) => [k, WORLD_NAMES[k]])];
export const themeOf = (design, usual = 'office') => (Object.hasOwn(THEMES, design?.theme ?? '') ? design.theme : usual);
// What the windows look onto. Each kind of room has its usual view, kept until another is chosen.
export const OUTSIDE = [['land', 'The land'], ['sea', 'The open sea'], ['space', 'Space'], ['deep', 'Under the sea'], ['clouds', 'Above the clouds'], ['rolling', 'Passing countryside']];
export const outsideOf = (d, scope) => (OUTSIDE.some(([v]) => v === d.out) ? d.out : d.theme === 'sea' ? 'sea' : WORLD_DESIGNS[d.theme]?.out ? WORLD_DESIGNS[d.theme].out : d.theme === 'ship' || scope === 'universe' ? 'space' : 'land');
// These belong to the planet or universe, whichever room it has.
const SHARED = ['view', 'window_world', 'table_system', 'annex', 'inside'];
// What a ready-made look leaves alone.
export const keptByPresets = (d) => Object.fromEntries(Object.entries(d).filter(([k]) => [...SHARED, 'theme', 'others', 'decor', 'inside_look', 'out', 'sway', 'folded', 'tall', 'wide', 'deep', 'daylight', 'skin', ...(d.theme === 'ship' ? ['time', 'font_title', 'font_text', 'font_size'] : [])].includes(k) || k.startsWith('banner')));
const parse = (value, usual) => { let v = value; if (typeof v === 'string') { try { v = JSON.parse(v); } catch { v = null; } } v = v && typeof v === 'object' ? v : {}; const theme = themeOf(v, usual); return { ...THEMES[theme], ...v, theme }; };
export const parseOffice = (value) => parse(value, 'office'); // World.room_design
export const parseDesign = (value) => parse(value, 'ship'); // Universe.room_design
// Change the kind of room; the one left behind keeps its settings for next time.
export function switchTheme(design, theme) {
  const from = themeOf(design); if (from === theme) return design;
  const { others = {}, ...now } = design, { [theme]: back, ...rest } = others, mine = {}, shared = {};
  for (const [k, v] of Object.entries(now)) (SHARED.includes(k) ? shared : mine)[k] = v;
  return { ...THEMES[theme], ...back, theme, ...shared, others: { ...rest, [from]: mine } };
}
