// What people do for a living in a town. `at`: the kinds of place it is done in, the best first (see sites.js);
// `tasks`: whose work it takes on (the fields', the animals'); `hours`: from when to when.
// `words`: how it is recognised in what a character card says.
export const JOBS = {
  none: { name: 'No work', icon: '🌿' },
  farmer: { name: 'Farmer', icon: '🌾', tasks: 'farm', hours: [7, 17], words: 'farm crop field orchard vintner garden peasant plough reap' },
  herder: { name: 'Herder', icon: '🐑', tasks: 'herd', hours: [6.5, 16.5], words: 'herd shepherd rancher cow sheep goat swine stable animal husbandry beast dairy milkmaid groom' },
  merchant: { name: 'Merchant', icon: '🧺', at: ['market', 'shop', 'square'], hours: [8.5, 17.5], words: 'merchant trade shop sell market peddler grocer' },
  innkeeper: { name: 'Innkeeper', icon: '🍺', at: ['tavern', 'home'], hours: [11, 22], words: 'inn tavern bar brew cook host' },
  baker: { name: 'Baker', icon: '🍞', at: ['shop', 'workshop', 'home'], hours: [5.5, 14], words: 'baker bakes pastry miller' },
  cheesemaker: { name: 'Cheesemaker', icon: '🧀', at: ['workshop', 'home'], hours: [6, 14.5], words: 'cheese creamery' },
  woodcutter: { name: 'Woodcutter', icon: '🪓', at: ['wild'], pose: 'hoe', hours: [7, 16], words: 'woodcutter lumberjack logger forester woodsman' },
  miner: { name: 'Miner', icon: '⛏️', at: ['wild'], pose: 'hoe', hours: [7, 16], words: 'miner quarry stonecutter' },
  fisher: { name: 'Fisher', icon: '🎣', at: ['harbour', 'market', 'square', 'home'], pose: 'fish', hours: [5.5, 16.5], words: 'fisher angler whaler trawler oyster crabber' },
  docker: { name: 'Dockworker', icon: '📦', at: ['harbour', 'market', 'square', 'home'], pose: 'lift', hours: [6.5, 17.5], words: 'docker dockworker dockhand stevedore longshore harbor harbour porter' },
  sailor: { name: 'Sailor', icon: '⛵', at: ['harbour', 'tavern', 'square', 'home'], pose: 'look', hours: [8, 17], words: 'sailor seaman seafar mariner boatswain bosun navigator helmsman ship ferry' },
  builder: { name: 'Builder', icon: '🏗️', tasks: 'build', hours: [7, 17], words: 'builder carpenter mason roofer architect' },
  weaver: { name: 'Weaver', icon: '🧵', at: ['workshop', 'home'], hours: [8, 17], words: 'weaver tailor seamstress spinner dressmaker' },
  smith: { name: 'Craftsperson', icon: '🔨', at: ['workshop', 'market', 'home'], hours: [8, 17], words: 'smith blacksmith goldsmith silversmith weaponsmith locksmith craft potter tanner engineer mechanic artisan joiner cobbler' },
  guard: { name: 'Guard', icon: '🛡️', at: ['round'], hours: [8, 19], words: 'guard soldier knight warrior captain watch ranger sheriff mercenary' },
  healer: { name: 'Healer', icon: '🌱', at: ['temple', 'square', 'home'], hours: [9, 17], words: 'heal doctor herbalist medic physician nurse midwife apothecary' },
  priest: { name: 'Keeper of the faith', icon: '🕯️', at: ['temple', 'square'], hours: [8, 16], words: 'priest cleric monk nun acolyte druid shaman paladin' },
  scholar: { name: 'Scholar', icon: '📚', at: ['temple', 'castle', 'home'], hours: [9.5, 17], words: 'scholar teach mage wizard scribe librar sage profess research student alchemist' },
  ruler: { name: 'Ruler', icon: '👑', at: ['castle', 'home'], hours: [10, 16], words: 'king queen lord lady noble duke baron mayor chief prince princess emperor count' },
  child: { name: 'Child', icon: '🪁', words: 'child kid infant toddler' },
};
export function guessJob(text) { const t = ` ${String(text || '').toLowerCase()}`; let best = 'none', at = Infinity; for (const [k, j] of Object.entries(JOBS)) for (const w of (j.words || '').split(' ')) { if (!w) continue; const i = t.search(new RegExp(`[^a-z]${w}`)); if (i >= 0 && i < at) { at = i; best = k; } } return best; }
