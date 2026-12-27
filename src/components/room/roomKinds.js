import { Anchor, Armchair, Castle, Church, Cloud, Cog, Fish, Flame, FlaskConical, Gem, Hexagon, Rocket, Snowflake, Sparkles, Sprout, Sun, TrainFront, TreePalm, TreePine, Umbrella } from 'lucide-react';
import { createAncient } from '@/lib/room/ancient';
import { createEden } from '@/lib/room/eden';
import { createGarden } from '@/lib/room/garden';
import { createGenie } from '@/lib/room/genie';
import { createOffice } from '@/lib/room/office';
import { createSeaShip } from '@/lib/room/seaship';
import { createShip } from '@/lib/room/ship';
import { createTower } from '@/lib/room/tower';
import { createWorld } from '@/lib/room/worlds';
import { WORLD_DESIGNS } from '@/lib/room/worlds/designs';
import { shipGlass } from '@/lib/room/screenTheme';
import { ANCIENT_COLOURS, ANCIENT_DESIGN, ANCIENT_PRESETS, DEFAULT_DESIGN, DESIGN_COLOURS, DESIGN_PRESETS, EDEN_COLOURS, EDEN_DESIGN, EDEN_PRESETS, GARDEN_COLOURS, GARDEN_DESIGN, GARDEN_PRESETS, GENIE_COLOURS, GENIE_DESIGN, GENIE_PRESETS, OFFICE_COLOURS, OFFICE_DESIGN, OFFICE_PRESETS, SEA_COLOURS, SEA_DESIGN, SEA_PRESETS, TOWER_COLOURS, TOWER_DESIGN, TOWER_PRESETS } from '@/lib/room/design';

// The rooms of lib/room/worlds: they are built as high as asked, so they have no `cut`, and each comes in one style.
const world = (key, icon, look, home, ask, more) => ({ icon, banner: true, make: createWorld(key), defaults: WORLD_DESIGNS[key].base, colours: WORLD_DESIGNS[key].colours, presets: WORLD_DESIGNS[key].presets, what: 'book, board and banner', style: 'Room', looks: [[key, look]], home, ask, glass: (d) => ({ glass: d.paper, text: d.ink }), ...more });

// What differs between the kinds of control room. Any of them can belong to a
// planet or to a whole universe.
//   make({ look, width, depth, landed }) · home: what the planet's own page is here · ask: how the Librarian is reached
//   cut: where its walls grow when they are made higher, by look: through the straight part of its windows (or the middle of round ones) and clear of mouldings · even: as wide as it is deep
//   high: metres above the ground, at least · indoors: how much daylight finds its way in (a number, or by look) · round: windows on every side · glass(design): its pages' background and ink
export const KINDS = {
  ship: {
    icon: Rocket, high: 6, cut: { any: 2.35 }, make: createShip, defaults: DEFAULT_DESIGN, colours: DESIGN_COLOURS, presets: DESIGN_PRESETS, swatches: ['hull', 'trim', 'lights', 'screens', 'accent', 'sky2'], what: 'screens', style: '',
    looks: [['ship', 'Spaceship']], home: 'Ship’s Computer', ask: 'Ask about anything', glass: (d) => ({ glass: shipGlass(d), text: '#eef7ff' }),
  },
  office: {
    icon: Armchair, cut: { any: 1.9 }, make: createOffice, defaults: OFFICE_DESIGN, colours: OFFICE_COLOURS, presets: OFFICE_PRESETS, swatches: ['walls', 'wood', 'metal', 'seats', 'fabric', 'screens'], what: 'papers, pictures and laptop', style: 'Furniture',
    looks: [['study', 'Study: shelves, leather, arched window'], ['penthouse', 'Penthouse: marble, velvet, wall of glass']], home: 'Your laptop', ask: 'Ring to ask about anything',
    glass: (d) => ({ glass: d.look === 'penthouse' ? '#17121f' : '#19130f', text: '#f8f1e4' }),
  },
  tower: {
    icon: Castle, banner: true, high: 15, even: true, cut: { dome: 3.467, stars: 3.05 }, make: createTower, defaults: TOWER_DESIGN, colours: TOWER_COLOURS, presets: TOWER_PRESETS, swatches: ['walls', 'columns', 'dome', 'metal', 'seats', 'fabric'], what: 'tome, scrolls and pages', style: 'Building',
    looks: [['dome', 'Stone tower: painted dome, two rows of windows'], ['stars', 'Star library: gilded columns, ceiling of stars']], home: 'The great tome', ask: 'Look into the crystal ball and ask about anything',
    glass: (d) => ({ glass: d.paper, text: d.ink }), // its pages open as parchment
  },
  ancient: {
    icon: Flame, even: true, cut: { thatch: 1.665, stone: 1.75, cave: 2.75 }, indoors: 0.55, make: createAncient, defaults: ANCIENT_DESIGN, colours: ANCIENT_COLOURS, presets: ANCIENT_PRESETS, swatches: ['walls', 'roof', 'wood', 'clay', 'weave', 'hides'], what: 'carvings, tablets and hides', style: 'Dwelling',
    looks: [['thatch', 'Roundhouse: thatch, clay oven'], ['cave', 'Cave: open fire, painted rock'], ['stone', 'Stone house: dry stone walls, low roof']], home: 'The great stone', ask: 'Sit by the fire and ask about anything',
    glass: (d) => ({ glass: d.paper, text: d.ink }), // its pages open as stretched hide
  },
  sea: {
    icon: Anchor, high: 4.2, cut: { cabin: 2.0, saloon: [1.7, 2] }, indoors: (look) => (look === 'saloon' ? 0.6 : 0.26), make: createSeaShip, defaults: SEA_DESIGN, colours: SEA_COLOURS, presets: SEA_PRESETS, swatches: ['walls', 'wood', 'floor', 'metal', 'seats', 'fabric'], what: 'charts, posters and log', style: 'Part of the ship',
    looks: [['cabin', 'Captain’s cabin: lanterns, stern windows'], ['saloon', 'Porthole saloon: polished wood, red benches']], home: 'The captain’s log', ask: 'Look into the glowing globe and ask about anything',
    glass: (d) => ({ glass: d.paper, text: d.ink }), // its pages open as old paper
  },
  genie: {
    icon: Sparkles, banner: true, even: true, cut: { any: [1.24, 2] }, indoors: (look) => (look === 'tent' ? 0.5 : 0.34), make: createGenie, defaults: GENIE_DESIGN, colours: GENIE_COLOURS, presets: GENIE_PRESETS, swatches: ['fabric', 'cloth', 'seats', 'metal', 'rug', 'screens'], what: 'book, letters and hangings', style: 'Interior',
    looks: [['tent', 'Lantern tent: swagged cloth, low benches'], ['chamber', 'Carved chamber: canopied bed, painted ceiling'], ['lamp', 'Inside the lamp: pierced brass, open neck']], home: 'The book of wishes', ask: 'Ask the genie about anything',
    glass: (d) => ({ glass: d.paper, text: d.ink }), // its pages open as fine paper
  },
  garden: {
    icon: Sprout, banner: true, round: true, indoors: (look) => (look === 'study' ? 0.5 : 0.95), make: createGarden, defaults: GARDEN_DESIGN, colours: GARDEN_COLOURS, presets: GARDEN_PRESETS, swatches: ['frame', 'glass', 'walls', 'leaf', 'bloom', 'accent'], what: 'journal, seed packets and plates', style: 'Building',
    looks: [['conservatory', 'Conservatory: green iron, window of irises'], ['glasshouse', 'Old glasshouse: clockwork, glowing flowers'], ['study', 'Domed study: panelled walls, ivy']], home: 'The garden journal', ask: 'Ask the whispering flower about anything',
    glass: (d) => ({ glass: d.paper, text: d.ink }), // its pages open as pressed paper
  },
  eden: {
    icon: TreePalm, banner: true, round: true, indoors: 0.9, make: createEden, defaults: EDEN_DESIGN, colours: EDEN_COLOURS, presets: EDEN_PRESETS, swatches: ['walls', 'floor', 'metal', 'shell', 'leaf', 'bloom'], what: 'book, board and hangings', style: 'Garden',
    looks: [['atrium', 'Garden atrium: golden tree, round windows, twin stairs'], ['terrace', 'Sunset terrace: moon gate, silk, glowing pool']], home: 'The golden book', ask: 'Ask the garden about anything',
    glass: (d) => ({ glass: d.paper, text: d.ink }), // its pages open as fine paper
  },
  reef: world('reef', Fish, 'Underwater dome: glass, coral, passing whales', 'The captain’s log', 'Ask the jellyfish about anything', { round: true, even: true, indoors: 0.95, swatches: ['walls', 'metal', 'coral', 'bloom', 'water', 'glow'] }),
  treehouse: world('treehouse', TreePine, 'Treehouse: great trunk, rope bridges, lanterns', 'The book on the stump', 'Ask the owl about anything', { round: true, even: true, high: 12, indoors: 0.6, swatches: ['walls', 'columns', 'panel', 'leaf', 'seats', 'cloth'] }),
  clockwork: world('clockwork', Cog, 'Clockwork workshop: great clock face, gears, steam', 'The workshop ledger', 'Ask the clockwork librarian about anything', { high: 9, indoors: 0.6, swatches: ['walls', 'wood', 'metal', 'shell', 'glass', 'glow'] }),
  ice: world('ice', Snowflake, 'Ice palace: carved ice, northern lights', 'The frosted book', 'Ask the great snowflake about anything', { round: true, even: true, high: 6, indoors: 0.95, swatches: ['walls', 'columns', 'floor', 'metal', 'glow', 'glow2'] }),
  alchemy: world('alchemy', FlaskConical, 'Alchemist’s cellar: cauldron, still, potion shelves', 'The book of recipes', 'Look into the cauldron and ask about anything', { indoors: 0.45, swatches: ['walls', 'wood', 'metal', 'glow', 'glow2', 'fabric'] }),
  temple: world('temple', Cloud, 'Sky temple: open columns above the clouds', 'The book of the winds', 'Ask the oracle’s flame about anything', { round: true, even: true, high: 6, indoors: 1, swatches: ['walls', 'columns', 'floor', 'metal', 'cloth', 'glow'] }),
  desert: world('desert', Sun, 'Desert courtyard: mosaic fountain, carved screens', 'The traveller’s book', 'Ask the fountain about anything', { round: true, indoors: 1, swatches: ['walls', 'tile', 'tile2', 'metal', 'seats', 'leaf'] }),
  cathedral: world('cathedral', Church, 'Cathedral library: rose window, vaults, candlelight', 'The illuminated book', 'Ask the candlelit angel about anything', { high: 3, indoors: 0.5, swatches: ['walls', 'columns', 'glass', 'glass2', 'glass3', 'seats'] }),
  mushroom: world('mushroom', Umbrella, 'Mushroom hollow: glowing caps, mossy floor', 'The mossy book', 'Ask the old mushroom about anything', { round: true, even: true, indoors: 0.5, swatches: ['walls', 'floor', 'cap', 'columns', 'glow', 'glow2'] }),
  hoard: world('hoard', Gem, 'Dragon’s hoard: cavern, gold, a sleeping dragon', 'The stolen book', 'Whisper to the dragon and ask about anything', { round: true, even: true, high: 8, indoors: 0.5, swatches: ['walls', 'gold', 'scale', 'belly', 'glow', 'water'] }),
  train: world('train', TrainFront, 'Night train: velvet seats, scenery rolling by', 'The conductor’s ledger', 'Ring the bell and ask about anything', { round: true, indoors: 0.6, swatches: ['walls', 'wood', 'metal', 'seats', 'cloth', 'lights'] }),
  hive: world('hive', Hexagon, 'Stained-glass hive: coloured facets, honey light', 'The beekeeper’s book', 'Ask the honey orb about anything', { round: true, even: true, indoors: 0.8, swatches: ['glass', 'glass2', 'glass3', 'glass4', 'glass5', 'metal'] }),
};

// The moving picture on each of the ship's screens.
export const SCREEN_ART = { lore: 'radar', timeline: 'line', documents: 'wave', boards: 'grid', languages: 'wave', economy: 'bars', taxonomy: 'tree', images: 'grid', registry: 'radar', home: 'radar', map: 'grid', careers: 'bars' };
