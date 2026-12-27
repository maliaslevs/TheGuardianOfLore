// The settings of twelve more kinds of control room, all built on hall.js.
//   base: how it comes · colours: what can be painted · presets: ready-made looks · out: what its windows usually look onto
const CORMORANT = '"Cormorant Garamond", Georgia, serif', CINZEL = '"Cinzel", Georgia, serif', FANCY = '"Cinzel Decorative", Georgia, serif';
const make = (theme, d) => ({ sky1: '#0c2350', sky2: '#3b1d6b', theme, look: theme, out: '', decor: null, bright: 1, time: 'day', font_title: CINZEL, font_text: CORMORANT, font_size: 1, ...d, banner: d.banner || 'tree', banner_picture: '', banner_field: 'plain', banner_one: '', banner_two: '', banner_beast: '' });
const PAGES = [['screens', 'Page borders and titles'], ['accent', 'Cushions and highlights'], ['paper', 'Pages'], ['ink', 'Ink']];

export const WORLD_DESIGNS = {
  reef: {
    out: 'deep',
    base: make('reef', { walls: '#2f5866', panel: '#d9cfae', wood: '#6f4a33', floor: '#c9b98f', metal: '#c08a45', seats: '#1f6a78', fabric: '#2d8f93', coral: '#ef6f5c', bloom: '#f2a0c0', leaf: '#3f8a5a', water: '#3fd6d0', glow: '#7ff0e6', lights: '#ffd9a0', screens: '#1f6a78', accent: '#e8785a', paper: '#f3ecd6', ink: '#17323a' }),
    colours: [['walls', 'Walls'], ['metal', 'Brass ribs and rivets'], ['floor', 'Sandstone floor'], ['wood', 'Shelves'], ['panel', 'Shell and driftwood'], ['coral', 'Coral'], ['bloom', 'Second coral'], ['leaf', 'Seaweed'], ['water', 'Moon pool'], ['glow', 'Jellyfish'], ['seats', 'Seats'], ['fabric', 'Cloth'], ['lights', 'Lamps'], ...PAGES],
    presets: [
      ['brass', 'Brass and coral', {}],
      ['abyss', 'The abyss', { walls: '#1c2738', panel: '#8f94a8', wood: '#2f2a35', floor: '#4a5160', metal: '#6f8296', seats: '#2a2f5e', fabric: '#3a3f86', coral: '#8a4fd0', bloom: '#4fc0ff', leaf: '#2a5a6a', water: '#4a7dff', glow: '#7fb0ff', lights: '#9fd0ff', screens: '#3a3f86', accent: '#b06af0', paper: '#e6ecf6', ink: '#1a1f3a', time: 'night' }],
      ['pearl', 'Mother-of-pearl', { walls: '#cfd9dc', panel: '#f6eee6', wood: '#c4ab94', floor: '#efe6d8', metal: '#d8b9a4', seats: '#8fb8bd', fabric: '#b9d6d4', coral: '#f7a89a', bloom: '#f6cfe0', leaf: '#7fb59a', water: '#8fe6e0', glow: '#fbe0f0', lights: '#fff0d8', screens: '#6f9aa0', accent: '#e59a90' }],
      ['lagoon', 'Sunlit lagoon', { walls: '#2f8a8f', floor: '#ead9a8', metal: '#d8a24a', wood: '#9a6a40', seats: '#12707a', fabric: '#f0b04a', coral: '#ff7a4a', bloom: '#ffd05a', leaf: '#5aa84a', water: '#4fe8d8', accent: '#ff8a4a', time: 'dawn' }],
      ['wreck', 'Sunken wreck', { walls: '#4a4a3a', panel: '#a89a78', wood: '#4a3424', floor: '#8a7f62', metal: '#6a8a6f', seats: '#5a3a2a', fabric: '#6a5a3a', coral: '#c86a4a', bloom: '#d0a05a', leaf: '#4a6a3a', water: '#4fae8f', glow: '#b8f090', lights: '#ffb860', screens: '#4a5a3a', accent: '#b8603a', time: 'sunset' }],
    ],
  },
  treehouse: {
    base: make('treehouse', { walls: '#a87b4c', panel: '#c79a62', wood: '#7a5230', floor: '#a87a4a', columns: '#6f5138', metal: '#8f7a4c', seats: '#5f7a3a', fabric: '#8a5a34', cloth: '#d8a24a', rug: '#7a3f2c', leaf: '#5f8f3a', bloom: '#ffd27a', lights: '#ffc06a', screens: '#4f6a2c', accent: '#d0713a', paper: '#f4e8c8', ink: '#2e2413', time: 'sunset', font_title: '"Almendra", Georgia, serif' }),
    colours: [['walls', 'Plank walls'], ['panel', 'Rafters and thatch'], ['wood', 'Shelves and tables'], ['floor', 'Floorboards'], ['columns', 'The trunk'], ['leaf', 'Leaves'], ['bloom', 'Fireflies'], ['metal', 'Iron and brass'], ['seats', 'Hammock and seats'], ['fabric', 'Cloth'], ['cloth', 'Second cloth'], ['rug', 'Rug'], ['lights', 'Lanterns'], ...PAGES],
    presets: [
      ['oak', 'Old oak', {}],
      ['silver', 'Silver birch', { walls: '#cfc6b4', panel: '#b8ac94', wood: '#9a8468', floor: '#c4b394', columns: '#d9d6cc', metal: '#a9b0b4', seats: '#7f9a8a', fabric: '#8aa0a8', cloth: '#d8c48a', rug: '#6f8a94', leaf: '#8fae4a', lights: '#ffe0a8', accent: '#c08a4a', time: 'day' }],
      ['autumn', 'Autumn canopy', { walls: '#94623a', wood: '#6a3f22', columns: '#54382a', seats: '#9a4a24', fabric: '#b8642a', cloth: '#e0a03a', rug: '#7a2f1c', leaf: '#d0702a', bloom: '#ffb84a', accent: '#c8401f', time: 'sunset' }],
      ['moonlit', 'Moonlit elves', { walls: '#6f7a78', panel: '#8a9a94', wood: '#4a5450', floor: '#6a746c', columns: '#7a8480', metal: '#b9c4cc', seats: '#3f5a7a', fabric: '#4a6a8f', cloth: '#a9b8e0', rug: '#3a4668', leaf: '#4a8a7a', bloom: '#a8d8ff', lights: '#cfe0ff', screens: '#3a5078', accent: '#8a8ae0', paper: '#eef0ea', time: 'night' }],
      ['jungle', 'Jungle lookout', { walls: '#b8934e', panel: '#d0b060', wood: '#8a5f2c', floor: '#b08a4c', columns: '#5a4a34', leaf: '#3f8a34', seats: '#2f7a5a', fabric: '#c8542a', cloth: '#f0c04a', rug: '#a8401f', bloom: '#ff8ac0', accent: '#e0582a', time: 'day' }],
    ],
  },
  clockwork: {
    base: make('clockwork', { walls: '#8a5a44', panel: '#3c3a3a', wood: '#5a3826', floor: '#6f5a48', metal: '#c8963e', shell: '#b8683a', seats: '#5c2a22', fabric: '#33504a', glass: '#ffe6b0', glow: '#ffb14a', lights: '#ffb862', screens: '#8a5a22', accent: '#b8452c', paper: '#f1e4c4', ink: '#2a1c12', time: 'sunset', banner: 'lion', font_title: '"IM Fell English SC", Georgia, serif' }),
    colours: [['walls', 'Brick'], ['panel', 'Ironwork'], ['wood', 'Benches and shelves'], ['floor', 'Floorboards'], ['metal', 'Brass gears'], ['shell', 'Copper pipes'], ['glass', 'Clock face'], ['glow', 'Furnace and valves'], ['seats', 'Leather'], ['fabric', 'Cloth'], ['lights', 'Gas lamps'], ...PAGES],
    presets: [
      ['brass', 'Brass and brick', {}],
      ['midnight', 'Midnight clocktower', { walls: '#4a4a58', panel: '#24242c', wood: '#3a2e2a', floor: '#45444c', metal: '#b9a06a', shell: '#7a6a7a', seats: '#2a2a4a', fabric: '#3a3a6a', glass: '#cfe0ff', glow: '#6fb0ff', lights: '#ffcf8a', screens: '#4a4a7a', accent: '#7a6ad0', time: 'night' }],
      ['verdigris', 'Verdigris', { walls: '#7a8278', panel: '#3a4a44', wood: '#5a4632', metal: '#b89a54', shell: '#5f9a86', seats: '#2f5a4a', fabric: '#3f7a68', glass: '#e6f4e0', glow: '#8aff9a', screens: '#2f6a58', accent: '#c87a3a', time: 'day' }],
      ['whitesmith', 'White workshop', { walls: '#d8d2c8', panel: '#8a8f94', wood: '#a8805a', floor: '#c4ab8a', metal: '#d8b05a', shell: '#d08a5a', seats: '#7a5a44', fabric: '#8a9aa0', glass: '#fff8e4', glow: '#ffa04a', screens: '#8a6a3a', accent: '#d0603a', time: 'day' }],
      ['foundry', 'Red foundry', { walls: '#6a2f24', panel: '#2a2220', wood: '#3f241a', floor: '#4a342a', metal: '#c07a34', shell: '#a84a28', seats: '#3a1a18', fabric: '#6a2a1a', glass: '#ffcf8a', glow: '#ff6a2a', lights: '#ff9a4a', accent: '#e0501f', time: 'night' }],
    ],
  },
  ice: {
    base: make('ice', { walls: '#7fb6d8', panel: '#bcdcee', wood: '#8fbfdc', floor: '#7fb2d2', columns: '#a4d2ea', metal: '#c9d6e2', seats: '#e9eef4', fabric: '#5f86c4', cloth: '#8a7ad0', glow: '#5fffc0', glow2: '#b06aff', water: '#6fd0ff', lights: '#cfeaff', screens: '#3f6aa8', accent: '#7a8ae8', paper: '#f4f9fc', ink: '#1c2f4a', time: 'night', font_title: FANCY }),
    colours: [['walls', 'Ice walls'], ['panel', 'Snow'], ['columns', 'Ice columns'], ['floor', 'Frozen floor'], ['wood', 'Carved shelves'], ['metal', 'Silver'], ['glow', 'Northern lights'], ['glow2', 'Second colour of the lights'], ['water', 'Light in the ice'], ['seats', 'Furs'], ['fabric', 'Cloth'], ['cloth', 'Second cloth'], ['lights', 'Lamps'], ...PAGES],
    presets: [
      ['aurora', 'Northern lights', {}],
      ['dawn', 'Rose dawn', { walls: '#c78fa9', panel: '#e2c4cf', wood: '#c896ad', floor: '#bf94a8', columns: '#d6a9bb', metal: '#e0c4b4', fabric: '#c47a9a', cloth: '#e0a08a', glow: '#ff9ac0', glow2: '#ffc08a', water: '#ffb0d0', lights: '#ffe4d0', screens: '#a85a7a', accent: '#e07a9a', time: 'dawn' }],
      ['glacier', 'Blue glacier', { walls: '#5fa8d8', panel: '#cfe9f8', wood: '#8fc8e8', floor: '#8ac0e0', columns: '#a8dcf4', fabric: '#23508f', cloth: '#2f8aa8', glow: '#4fe0ff', glow2: '#4f7aff', water: '#2fb0ff', accent: '#2f7ad0', time: 'day' }],
      ['black', 'Black ice', { walls: '#3a4a60', panel: '#8a9ab0', wood: '#4f6078', floor: '#2f3c50', columns: '#6a7f9a', metal: '#a8b4c4', seats: '#3a3f4c', fabric: '#5a2a4a', cloth: '#7a2a3a', glow: '#ff4a6a', glow2: '#8a3aff', water: '#ff5a7a', lights: '#ffd0d8', screens: '#7a2a4a', accent: '#d0405a', paper: '#eceef4', time: 'night' }],
      ['emerald', 'Emerald frost', { walls: '#a0dcc8', panel: '#e8faf2', wood: '#b8e6d4', floor: '#c4ecdc', columns: '#d0f6e8', metal: '#d8c890', fabric: '#2f7a5f', cloth: '#7ab84a', glow: '#8aff6a', glow2: '#2fe0b0', water: '#5fffb0', screens: '#2f6a54', accent: '#3fae7a', time: 'night' }],
    ],
  },
  alchemy: {
    base: make('alchemy', { walls: '#8f8573', panel: '#5a4a3a', wood: '#5f3f28', floor: '#75695a', metal: '#b98a48', shell: '#b8703c', seats: '#5a2f3a', fabric: '#4a2f5a', leaf: '#6a7a44', glow: '#6fff9a', glow2: '#c46aff', water: '#4fc0ff', lights: '#ffb25a', screens: '#5a3a7a', accent: '#c0563a', paper: '#f0e2bd', ink: '#2c1d12', time: 'night', banner: 'dragon' }),
    colours: [['walls', 'Cellar stone'], ['floor', 'Flagstones'], ['panel', 'Beams and door'], ['wood', 'Benches and shelves'], ['metal', 'Brass'], ['shell', 'Copper still'], ['glow', 'First potion'], ['glow2', 'Second potion'], ['water', 'Third potion'], ['leaf', 'Drying herbs'], ['seats', 'Seats'], ['fabric', 'Cloth'], ['lights', 'Candles'], ...PAGES],
    presets: [
      ['cellar', 'Old cellar', {}],
      ['venom', 'Poisoner’s vault', { walls: '#5a6250', panel: '#2f3428', wood: '#3a3326', floor: '#4a4e40', metal: '#8a8f4a', shell: '#6a8a5a', seats: '#2f3f24', fabric: '#3a4a24', glow: '#b0ff3a', glow2: '#5fff6a', water: '#e0ff6a', lights: '#d8ff9a', screens: '#4a6a24', accent: '#8ab02a' }],
      ['gold', 'Gold-maker', { walls: '#b09a74', panel: '#6a4a2a', wood: '#7a5230', floor: '#94805f', metal: '#e0b04a', shell: '#d8904a', seats: '#7a2f24', fabric: '#8a5a1f', glow: '#ffd23a', glow2: '#ff8a3a', water: '#fff08a', lights: '#ffc878', screens: '#8a5a1f', accent: '#d08a2a', time: 'sunset' }],
      ['moon', 'Moon distillery', { walls: '#6a7088', panel: '#3a3f58', wood: '#454258', floor: '#565a70', metal: '#a9b0c8', shell: '#8a8fb0', seats: '#3a3a6a', fabric: '#4a4a8a', glow: '#8ab8ff', glow2: '#e08aff', water: '#8affff', lights: '#d8e0ff', screens: '#4a4a9a', accent: '#9a7ae0' }],
      ['crimson', 'Blood and roses', { walls: '#6f5a56', panel: '#3a2422', wood: '#4a2a22', floor: '#5a4844', metal: '#b07a4a', seats: '#5a1420', fabric: '#6a1a2a', glow: '#ff4a5a', glow2: '#ff8ab0', water: '#ffb04a', leaf: '#5a5a3a', screens: '#7a1f2a', accent: '#d02f3a' }],
    ],
  },
  temple: {
    out: 'clouds',
    base: make('temple', { walls: '#d2c3a6', panel: '#bda987', wood: '#a88a5e', floor: '#c6b492', columns: '#d9ccb2', metal: '#d9ab4a', seats: '#3f6ea8', fabric: '#4f86c4', cloth: '#f0dca8', rug: '#2f5a94', leaf: '#6a9a4a', bloom: '#f6c0d0', glow: '#ffa63a', lights: '#ffd28a', screens: '#2f5a94', accent: '#e0a03a', paper: '#fbf5e6', ink: '#24304a' }),
    colours: [['columns', 'Columns'], ['walls', 'Stone'], ['panel', 'Steps and carving'], ['floor', 'Marble floor'], ['wood', 'Shelves'], ['metal', 'Gold'], ['glow', 'Sacred flame'], ['seats', 'Benches'], ['fabric', 'Veils'], ['cloth', 'Second veil'], ['rug', 'Floor pattern'], ['leaf', 'Olive and vine'], ['bloom', 'Flowers'], ['lights', 'Lamps'], ...PAGES],
    presets: [
      ['olympian', 'White and gold', {}],
      ['dusk', 'Temple at dusk', { walls: '#d8b8a8', panel: '#c49a8a', wood: '#a8745a', floor: '#d9b8a4', columns: '#f0d0bc', seats: '#7a3a5a', fabric: '#a8507a', cloth: '#f0a878', rug: '#6a2f54', glow: '#ff9a4a', lights: '#ffc48a', screens: '#7a3a5a', accent: '#e0704a', time: 'sunset' }],
      ['moon', 'Moon temple', { walls: '#a8b0c8', panel: '#8a92b0', wood: '#7a80a0', floor: '#a0a8c4', columns: '#cfd6ea', metal: '#c4cce0', seats: '#2f3a78', fabric: '#4a549a', cloth: '#b0a8e0', rug: '#2a3266', glow: '#9ac0ff', lights: '#dfe6ff', screens: '#3a4488', accent: '#8a8ae8', time: 'night' }],
      ['storm', 'Storm temple', { walls: '#8a9094', panel: '#6a7074', wood: '#5a5f64', floor: '#7f868a', columns: '#a9b0b4', metal: '#b8a06a', seats: '#2f4a5a', fabric: '#3a5a6a', cloth: '#8aa8b0', rug: '#24404f', glow: '#8ae0ff', accent: '#4aa8d0', time: 'dawn' }],
      ['jade', 'Jade heaven', { walls: '#c9dcc8', panel: '#a8c4a8', wood: '#9a6a44', floor: '#d3e2cf', columns: '#c0503a', metal: '#e0b04a', seats: '#2f7a5a', fabric: '#3a9a74', cloth: '#f0c45a', rug: '#1f6a4c', screens: '#2f6a4c', accent: '#d0452f', time: 'day' }],
    ],
  },
  desert: {
    base: make('desert', { walls: '#e0b784', panel: '#cf9f68', wood: '#8a5a34', floor: '#dcb98a', columns: '#ecd0a4', metal: '#c8923e', tile: '#1f7f9a', tile2: '#e8b84a', seats: '#b8452f', fabric: '#d8742f', cloth: '#f2e2bc', rug: '#8f2f2a', leaf: '#5f8a44', bloom: '#e0528a', water: '#3fc4d0', lights: '#ffc470', screens: '#1f6f86', accent: '#d0522f', paper: '#f8ebcc', ink: '#33200f' }),
    colours: [['walls', 'Sandstone walls'], ['columns', 'Arches'], ['panel', 'Carved borders'], ['floor', 'Paving'], ['tile', 'Mosaic'], ['tile2', 'Second mosaic colour'], ['water', 'Fountain'], ['wood', 'Carved screens'], ['metal', 'Brass'], ['leaf', 'Palms'], ['bloom', 'Bougainvillea'], ['seats', 'Benches'], ['fabric', 'Awnings'], ['cloth', 'Second awning colour'], ['rug', 'Rugs'], ['lights', 'Lanterns'], ...PAGES],
    presets: [
      ['noon', 'Noon courtyard', {}],
      ['majorelle', 'Blue garden', { walls: '#2f4fb0', panel: '#2540a0', columns: '#3f62c4', floor: '#d0a884', tile: '#f0c83a', tile2: '#e86a3a', wood: '#c86a2f', seats: '#f0c83a', fabric: '#f0d060', cloth: '#fbf3dc', rug: '#e0602f', screens: '#2540a0', accent: '#f0a02a' }],
      ['rose', 'Rose city', { walls: '#d88a70', panel: '#c0705a', columns: '#e8a68c', floor: '#d8a088', tile: '#7a3a5a', tile2: '#f0c08a', seats: '#7a2a4a', fabric: '#a83f5a', cloth: '#f6d8c0', rug: '#6a1f3a', screens: '#7a2f4a', accent: '#e05a4a', time: 'sunset' }],
      ['night', 'Thousand and one nights', { walls: '#6f6a8f', panel: '#565078', columns: '#8f8ab0', floor: '#7a7494', wood: '#3f2f3a', tile: '#2fa8c8', tile2: '#d8b04a', seats: '#4a2a7a', fabric: '#3a2a6a', cloth: '#a89ad8', rug: '#3a1f5a', water: '#4fc8ff', lights: '#ffbe6a', screens: '#4a3a8a', accent: '#c85aa8', time: 'night' }],
      ['whitewash', 'Whitewashed riad', { walls: '#f4eee2', panel: '#e2d8c4', columns: '#fbf8f0', floor: '#e0cdb0', tile: '#2f8a6a', tile2: '#1f5a94', wood: '#6a4a30', seats: '#2f7a68', fabric: '#3f9a84', cloth: '#fbf6e8', rug: '#1f5f54', screens: '#2f6a58', accent: '#e07a3a', time: 'day' }],
    ],
  },
  cathedral: {
    base: make('cathedral', { walls: '#b9ae9c', panel: '#8f8474', wood: '#4a2f20', floor: '#8a8276', columns: '#c9bfae', metal: '#c09a4e', seats: '#6a1f2a', fabric: '#7a1f2f', cloth: '#2f3f7a', rug: '#6a1822', glass: '#c0304a', glass2: '#2f5ad0', glass3: '#e8a83a', lights: '#ffb860', screens: '#6a1f2a', accent: '#b8862f', paper: '#f3e8cc', ink: '#24180f', time: 'sunset', banner: 'eagle', font_title: '"Grenze Gotisch", Georgia, serif' }),
    colours: [['walls', 'Stone walls'], ['columns', 'Columns and ribs'], ['panel', 'Vault'], ['floor', 'Paving'], ['wood', 'Oak shelves and stalls'], ['metal', 'Gilding and candlesticks'], ['glass', 'Stained glass'], ['glass2', 'Second glass colour'], ['glass3', 'Third glass colour'], ['seats', 'Kneelers'], ['fabric', 'Hangings'], ['rug', 'Aisle runner'], ['lights', 'Candles'], ...PAGES],
    presets: [
      ['candle', 'Candlelit nave', {}],
      ['midnight', 'Midnight mass', { walls: '#6a6c7c', panel: '#484a5c', wood: '#2a2024', floor: '#50505e', columns: '#8a8c9c', metal: '#b0a47a', seats: '#2a2458', fabric: '#33286a', rug: '#241c4c', glass: '#5a3ae0', glass2: '#2f9ad8', glass3: '#d0d8ff', lights: '#ffcf8a', screens: '#33286a', accent: '#8a7ae0', time: 'night' }],
      ['white', 'White cathedral', { walls: '#ece6da', panel: '#ddd4c4', wood: '#8a6444', floor: '#d6ccba', columns: '#f8f4ea', metal: '#d8b050', seats: '#3f6a94', fabric: '#4f7fae', rug: '#3a5f8a', glass: '#3fa8d8', glass2: '#6ad0a0', glass3: '#ffd85a', screens: '#3a5f8a', accent: '#d8a03a', time: 'day' }],
      ['rose', 'Rose chapel', { walls: '#d8bcb4', panel: '#c09a94', wood: '#6a3f34', floor: '#b89a92', columns: '#ecd0c8', metal: '#d8a478', seats: '#94445a', fabric: '#b0566f', rug: '#8a3a50', glass: '#ff6a94', glass2: '#ffb08a', glass3: '#c05ad8', screens: '#94445a', accent: '#e0708a', time: 'dawn' }],
      ['ruin', 'Forsaken abbey', { walls: '#7a8070', panel: '#5a604f', wood: '#3f3a2a', floor: '#646a58', columns: '#8f9682', metal: '#8a8454', seats: '#3a4a30', fabric: '#4a5a38', rug: '#3a4628', glass: '#3f9a5a', glass2: '#a8c84a', glass3: '#2f6a7a', lights: '#d8ffa0', screens: '#44562f', accent: '#8aa04a', time: 'dawn' }],
    ],
  },
  mushroom: {
    base: make('mushroom', { walls: '#6f5a44', panel: '#d9c4a0', wood: '#7a5636', floor: '#5f7a3a', columns: '#e6d6b8', metal: '#b89a54', cap: '#c8452f', seats: '#a83f30', fabric: '#7a5aa0', leaf: '#6f9a3c', bloom: '#f4e6c8', glow: '#5ff0d0', glow2: '#ff8ae0', lights: '#ffd07a', screens: '#5a6a2c', accent: '#d8703a', paper: '#f4ead0', ink: '#2c2414', time: 'night', font_title: '"Macondo", Georgia, serif' }),
    colours: [['walls', 'Roots and earth'], ['floor', 'Moss'], ['panel', 'Gills overhead'], ['cap', 'Mushroom caps'], ['columns', 'Stalks'], ['glow', 'Glow'], ['glow2', 'Second glow'], ['bloom', 'Spots'], ['leaf', 'Ferns'], ['wood', 'Shelves'], ['metal', 'Brass'], ['seats', 'Toadstool seats'], ['fabric', 'Cloth'], ['lights', 'Firefly lamps'], ...PAGES],
    presets: [
      ['toadstool', 'Toadstool hollow', {}],
      ['blue', 'Blue spores', { walls: '#3f4a5c', panel: '#a8bcd8', floor: '#2f5a5a', columns: '#c4d4e8', cap: '#3f5ac8', seats: '#33489a', fabric: '#4a3a8a', leaf: '#3a7a7a', bloom: '#d0e4ff', glow: '#5fc0ff', glow2: '#a87aff', lights: '#bfe0ff', screens: '#33489a', accent: '#6a8af0' }],
      ['autumn', 'Autumn caps', { walls: '#7a5a3a', panel: '#e8c890', floor: '#8a7a34', cap: '#d8842a', seats: '#b8602a', fabric: '#8a4a24', leaf: '#a8842a', glow: '#ffb84a', glow2: '#ff7a3a', accent: '#c8501f', time: 'sunset' }],
      ['fairy', 'Fairy ring', { walls: '#a08a74', panel: '#fbe6dc', wood: '#a8805a', floor: '#8ab05a', columns: '#fbf2e4', cap: '#f090a8', seats: '#e07a94', fabric: '#b88ad8', leaf: '#8ac05a', bloom: '#ffffff', glow: '#ffc0e8', glow2: '#a8f0ff', screens: '#a8587a', accent: '#f0a05a', time: 'dawn' }],
      ['witch', 'Witch’s ring', { walls: '#3a3038', panel: '#8a7a94', wood: '#3f3034', floor: '#3a4a34', columns: '#a89ab0', cap: '#5a2a6a', seats: '#4a2058', fabric: '#2f4a3a', leaf: '#4a5a3a', bloom: '#d0ff8a', glow: '#a8ff4a', glow2: '#c05aff', lights: '#d8ffa0', screens: '#5a2a6a', accent: '#8ad03a' }],
    ],
  },
  hoard: {
    base: make('hoard', { walls: '#6f6258', wood: '#5f3c24', floor: '#64584c', columns: '#7a6c60', metal: '#d8a43a', gold: '#e8b43a', scale: '#8f1f1f', belly: '#d8a060', seats: '#5c1a1a', fabric: '#7a1f2a', cloth: '#2f3f6a', rug: '#6a1a1a', glow: '#ff7a2a', water: '#4fa0c8', lights: '#ffa850', screens: '#7a2a1a', accent: '#c8381f', paper: '#f0e0b8', ink: '#2a180c', time: 'sunset', banner: 'dragon', font_title: FANCY }),
    colours: [['walls', 'Cavern rock'], ['floor', 'Cavern floor'], ['gold', 'Gold'], ['scale', 'Dragon'], ['belly', 'Horns and belly'], ['glow', 'Dragon’s breath and eyes'], ['metal', 'Brass'], ['wood', 'Chests and shelves'], ['seats', 'Seats'], ['fabric', 'Cloth'], ['rug', 'Rug'], ['water', 'Crystals'], ['lights', 'Torches'], ...PAGES],
    presets: [
      ['red', 'Red dragon', {}],
      ['emerald', 'Emerald wyrm', { walls: '#5a6458', floor: '#525a4c', scale: '#1f6a3a', belly: '#c8c070', gold: '#e0c04a', fabric: '#2f5a34', seats: '#24482a', rug: '#1f4a2a', glow: '#7aff5a', water: '#3fd88a', screens: '#2f5a2a', accent: '#5aa83a' }],
      ['ice', 'Frost dragon', { walls: '#8a98a8', floor: '#7f8d9c', scale: '#a8c8e0', belly: '#eaf4fa', gold: '#c8d0d8', metal: '#b8c4d0', wood: '#5f6470', fabric: '#3a5a8a', seats: '#33507a', rug: '#2f4a74', glow: '#7ad8ff', water: '#8ae0ff', lights: '#cfe6ff', screens: '#33507a', accent: '#4a8ad0', time: 'night' }],
      ['black', 'Shadow and rubies', { walls: '#3f3a40', floor: '#38343a', scale: '#201c26', belly: '#6a5a6a', gold: '#d09a3a', wood: '#33241c', fabric: '#5a1a3a', seats: '#4a142a', rug: '#4a142a', glow: '#c04aff', water: '#ff3a5a', lights: '#ff9a4a', screens: '#6a1f4a', accent: '#d02f5a', time: 'night' }],
      ['gold', 'Golden drake', { walls: '#94806a', floor: '#84725c', scale: '#c88a2a', belly: '#f6dc9a', gold: '#ffd050', fabric: '#2f4a8a', seats: '#2a4078', rug: '#24386a', glow: '#ffd85a', water: '#ff9a4a', screens: '#8a5a1f', accent: '#2f6ad0', time: 'day' }],
    ],
  },
  train: {
    out: 'rolling',
    base: make('train', { walls: '#6a3a24', panel: '#e8d8b4', wood: '#5a3020', floor: '#4a2f24', metal: '#d0a04a', seats: '#7a1f34', fabric: '#1f4a3f', cloth: '#d8b86a', rug: '#6a1a2c', glass: '#d8a84a', lights: '#ffc67a', screens: '#1f4a3f', accent: '#c8912f', paper: '#f6ead0', ink: '#26170f', time: 'night', banner: 'lion', font_title: '"Playfair Display", Georgia, serif' }),
    colours: [['walls', 'Panelled walls'], ['panel', 'Ceiling'], ['wood', 'Tables and shelves'], ['floor', 'Floor'], ['metal', 'Brass'], ['seats', 'Velvet seats'], ['fabric', 'Curtains'], ['cloth', 'Tassels and trim'], ['rug', 'Carpet'], ['glass', 'Lamp glass'], ['lights', 'Lamps'], ...PAGES],
    presets: [
      ['express', 'Midnight express', {}],
      ['blue', 'Blue train', { walls: '#6f4a30', panel: '#f0e8d4', wood: '#6a4228', floor: '#3a3a44', seats: '#1f3a7a', fabric: '#2a4a8f', cloth: '#d8c48a', rug: '#1c2f62', screens: '#1f3a7a', accent: '#d0a040', time: 'dawn' }],
      ['orient', 'Emerald express', { walls: '#4a2c1c', panel: '#dcc89a', wood: '#3f2418', seats: '#1f5a3a', fabric: '#8a5a1f', cloth: '#e0b04a', rug: '#174a2e', glass: '#4aa87a', screens: '#1f5a3a', accent: '#c87a2a', time: 'sunset' }],
      ['snow', 'Winter line', { walls: '#d8d0c4', panel: '#fbf8f0', wood: '#a88a6a', floor: '#8a7a6a', metal: '#c8b48a', seats: '#7a94a8', fabric: '#a8bcc8', cloth: '#f0ead8', rug: '#5f7a90', glass: '#e8f0f4', screens: '#4f6a80', accent: '#c06a4a', time: 'day' }],
      ['ghost', 'Ghost train', { walls: '#3a3c40', panel: '#6a706c', wood: '#2c2a2c', floor: '#2a2c2e', metal: '#8a9484', seats: '#2f4a44', fabric: '#3f3a4a', cloth: '#8ab8a0', rug: '#24383a', glass: '#8affc8', lights: '#b0ffd8', screens: '#2f5a4c', accent: '#5ad0a0', time: 'night' }],
    ],
  },
  hive: {
    base: make('hive', { walls: '#2b2a26', panel: '#c89a4a', wood: '#6a4426', floor: '#d8b878', metal: '#a87a34', glass: '#f0a030', glass2: '#c0307a', glass3: '#1f8f93', glass4: '#2a4fc0', glass5: '#4f9a4a', glass6: '#f2b48c', seats: '#8a3a5a', fabric: '#c8862f', rug: '#7a3a1c', glow: '#ffb83a', lights: '#ffc870', screens: '#8a4a1a', accent: '#d0407a', paper: '#faedcf', ink: '#2e1c0c', font_title: '"Metamorphous", Georgia, serif' }),
    colours: [['glass', 'Stained glass'], ['glass2', 'Second glass colour'], ['glass3', 'Third glass colour'], ['glass4', 'Fourth glass colour'], ['glass5', 'Fifth glass colour'], ['glass6', 'Sixth glass colour'], ['walls', 'Leading'], ['panel', 'Solid panels'], ['floor', 'Honeycomb floor'], ['wood', 'Shelves'], ['metal', 'Brass'], ['glow', 'Honey'], ['seats', 'Seats'], ['fabric', 'Cloth'], ['rug', 'Rug'], ['lights', 'Lamps'], ...PAGES],
    presets: [
      ['jewels', 'Jewels', {}],
      ['honey', 'Honey and amber', { glass: '#f6a821', glass2: '#ffcf5a', glass3: '#e07a1a', glass4: '#ffe6a0', glass5: '#b8540f', glass6: '#f8bc6a', seats: '#a8601a', accent: '#e0901f', time: 'sunset' }],
      ['lagoon', 'Lagoon', { walls: '#1f2f38', panel: '#7fb8b4', floor: '#b8d4cc', metal: '#b0a070', glass: '#1f6f8f', glass2: '#2fa8a0', glass3: '#7fd8c8', glass4: '#23479a', glass5: '#bfeee0', glass6: '#3f8ac0', seats: '#1f5a7a', fabric: '#3f9a94', rug: '#1c4a62', glow: '#7ff0e0', screens: '#1f5a6a', accent: '#2f9ab0' }],
      ['rose', 'Rose garden', { walls: '#3a2a30', panel: '#e0b8a8', floor: '#ecd0c0', glass: '#e8a0a8', glass2: '#c85a78', glass3: '#f4d0c8', glass4: '#9a3f6a', glass5: '#f0b890', glass6: '#a8b87a', seats: '#9a3f5f', fabric: '#d08a94', rug: '#8a3a54', glow: '#ffc0b0', screens: '#94405a', accent: '#d85a7a', time: 'dawn' }],
      ['moon', 'Moonstone', { walls: '#22243a', panel: '#8a90b4', floor: '#a0a6c4', metal: '#b4b8cc', wood: '#454866', glass: '#8f9fd0', glass2: '#c8d0f0', glass3: '#5a5f9a', glass4: '#e4e8fa', glass5: '#7a6fb8', glass6: '#a8c8e8', seats: '#3f3f7a', fabric: '#6a6aa8', rug: '#33336a', glow: '#c8d4ff', lights: '#e4e8ff', screens: '#44478a', accent: '#8a7ae0', time: 'night' }],
    ],
  },
};
for (const w of Object.values(WORLD_DESIGNS)) w.presets = w.presets.map(([id, label, d]) => ({ id, label, d }));
export const WORLD_KEYS = Object.keys(WORLD_DESIGNS);
// what they are called, in menus and in lists
export const WORLD_NAMES = { reef: 'Underwater dome', treehouse: 'Treehouse', clockwork: 'Clockwork workshop', ice: 'Ice palace', alchemy: 'Alchemist’s cellar', temple: 'Sky temple', desert: 'Desert courtyard', cathedral: 'Cathedral library', mushroom: 'Mushroom hollow', hoard: 'Dragon’s hoard', train: 'Night train', hive: 'Stained-glass hive' };
export const WORLD_FROM = { reef: 'From an underwater dome', treehouse: 'From a treehouse', clockwork: 'From a clockwork workshop', ice: 'From an ice palace', alchemy: 'From an alchemist’s cellar', temple: 'From a sky temple', desert: 'From a desert courtyard', cathedral: 'From a cathedral library', mushroom: 'From a mushroom hollow', hoard: 'From a dragon’s hoard', train: 'From a night train', hive: 'From a stained-glass hive' };
