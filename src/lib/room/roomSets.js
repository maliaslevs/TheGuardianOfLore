// The kinds of room that can be added to a control room, and how each of its styles furnishes and builds them,
// so that a bedroom on a spaceship is a cabin and one in a wizard's tower is a turret.
// What stands in a room is written as a list: see fitOut.js. {bed} and the like are filled in by the style.

// [key, name, metres across the wall it is added to, metres out from it, windows at most, what stands in it]
const WHAT = [
  ['corridor', 'Corridor', 2.6, 6, 0, '{small}*2@ring {walk}*3@hang {wall}*2@up'],
  ['bedroom', 'Bedroom', 5.5, 5, 2, '{rug} {bed}@far {robe} {dresser} {chest} {arm} {lamp}*2@corner {hang}@hang {wall}*2@up'],
  ['bunks', 'Bunk room', 6.5, 5.5, 1, '{bunk}*4@ring {chest}*2 {read}@c+{stool}*4 {lamp}@corner {hang}@hang {wall}@up'],
  ['sitting', 'Sitting room', 6, 5.5, 3, '{rug} {fire}@mid {sofa}@mid {low}@c {arm}*2 {books} {green}@corner {lamp}@corner {hang}@hang {wall}*2@up'],
  ['dining', 'Dining room', 6, 5.5, 3, '{rug} {diner}@c+{chair}*6 {fire}@mid {larder} {green}@corner {lamp}*2@corner {hang}@hang {wall}*2@up'],
  ['kitchen', 'Kitchen', 6, 5.5, 2, '{cook}@mid {hob}*2 {larder} {prep}@c+{stool}*4 {cask} {sink} {lamp}@corner {hang}@hang'],
  ['bath', 'Bathroom', 4.5, 4.5, 1, '{bath}@far {loo} {sink} {towel} {green}@corner {lamp}@corner {hang}@hang {wall}@up'],
  ['library', 'Library', 6.5, 6, 2, '{rug} {books}*6 {read}@c+{chair}*4 {globe} {arm} {lamp}*2@corner {hang}@hang'],
  ['study', 'Study', 5, 4.5, 2, '{rug} {desk}@far+{chair} {books}*2 {arm} {globe} {green}@corner {lamp}@corner {hang}@hang {wall}*2@up'],
  ['meeting', 'Meeting room', 6.5, 6, 2, '{rug} {council}@c+{chair}*6 {lamp}*4@ring {hang}@hang {wall}*3@up'],
  ['work', 'Workshop', 5.5, 5, 2, '{work}*2+{stool} {tool}*2 {shelf} {box} {cask} {lamp}@corner {hang}@hang'],
  ['store', 'Storeroom', 5.5, 5, 0, '{shelf}*3 {box}*4 {cask}*3 {chest} {lamp}@corner {hang}@hang'],
  ['garden', 'Indoor garden', 7, 6.5, 4, '{water}@c {tub}*4@ring {green}*4@ring {seat}*2 {lamp}@corner'],
  ['gallery', 'Gallery', 7, 5, 2, '{art}*4@ring {case}*3@ring {seat}@c {lamp}*2@corner {hang}*2@hang {wall}*4@up'],
  ['pool', 'Baths', 6, 6, 2, '{pool}@c {seat}*2@ring {green}*2@corner {towel} {lamp}*2@corner {hang}@hang'],
  ['shrine', 'Shrine', 5, 5.5, 2, '{altar}@far {art}*2@corner {seat}*2@ring {lamp}*2@corner {hang}@hang {wall}*2@up'],
];
const EMPTY = ['empty', 'Empty room', 5, 5, 2, ''];

const HOUSE = { // what an ordinary house has, unless the style says otherwise
  lamp: 'lamp', bed: 'bed_double|bed', bunk: 'bed', robe: 'wardrobe', dresser: 'dressing_table', chest: 'chest', rug: 'rug', sofa: 'sofa', arm: 'wing_chair', low: 'coffee_table', fire: 'fireplace', books: 'library_wall|bookshelf', read: 'table', chair: 'chair', stool: 'stool', globe: 'great_globe', desk: 'desk', diner: 'table', larder: 'larder|shelves',
  cook: 'oven', hob: 'counter', sink: 'basin_stand', cask: 'barrel', bath: 'bathtub', loo: 'toilet', towel: 'towel_rail', council: 'table_round', work: 'table', prep: 'table', tool: 'tool_rack|shelves', shelf: 'shelves', box: 'crate', green: 'plant', tub: 'planter', water: 'fountain', seat: 'bench', art: 'statue', case: 'glass_case', pool: 'pool', altar: 'altar', small: 'plant', hang: '', wall: '', walk: '',
};
// more rooms of its own, [key, name, across, out, windows, list] · names: what the usual ones are called there · own: lists of its own for those
const FAMILY = {
  space: {
    lamp: 'lightpost', bed: 'hover_bed', bunk: 'capsule_bunks|sleeppod', robe: 'suit_locker', dresser: 'holo_desk', chest: 'cargo', rug: '', sofa: 'hover_sofa', arm: 'egg_chair', low: 'float_table', fire: 'media_wall', books: 'server_racks|neon_shelf', read: 'float_table', chair: 'egg_chair', stool: 'egg_chair', globe: 'holo_city', desk: 'holo_desk', diner: 'float_table', larder: 'vend_machine', cook: 'food_maker', hob: 'counter', cask: 'energy_cells', bath: 'shower', loo: 'toilet_sci', council: 'galaxy_table', work: 'lab_bench', tool: 'drone_rack', shelf: 'server_racks', box: 'cargo', green: '~plant|tree_pod', tub: 'grow_rack', water: 'tree_pod', seat: 'flightseat', art: 'exo_suit', case: 'specimen_tank', altar: 'plasma_core', small: '',
    names: { bedroom: 'Captain’s cabin', bunks: 'Crew quarters', sitting: 'Lounge', dining: 'Mess room', kitchen: 'Galley', bath: 'Washroom', library: 'Archive', study: 'Ready room', meeting: 'Briefing room', work: 'Laboratory', store: 'Cargo hold', garden: 'Hydroponics bay', gallery: 'Trophy deck', pool: 'Pool deck', shrine: 'Core chamber' },
    own: { kitchen: 'food_maker@mid counter*2 vend_machine float_table@c+egg_chair*4 basin_stand cargo {green}@corner lightpost@corner', dining: 'float_table*3@row+egg_chair*4 food_maker@mid vend_machine {green}@corner {lamp}*2@corner', garden: 'tree_pod@c grow_rack*3@ring grow_tower*3@ring {green}*2@corner flightseat*2 lightpost@corner', work: 'lab_bench*2 specimen_tank*2 robot_arm maker_machine med_scanner console lightpost@corner', meeting: 'galaxy_table@c+egg_chair*4 media_wall@far console*2 lightpost*2@corner', study: 'holo_desk@far+egg_chair media_wall holo_city server_racks {green}@corner lightpost@corner' },
    more: [['engine', 'Engine room', 6, 6, 0, 'reactor@c energy_cells*2 plasma_core console*3 server_racks*2 lightpost*2@corner'], ['med', 'Med bay', 5.5, 5, 1, 'med_scanner*2@far cryo_tube*2 lab_bench basin_stand robot_arm lightpost*2@corner'], ['airlock', 'Airlock', 3, 3, 1, 'suit_locker*3 flightseat lightpost@corner']],
  },
  modern: {
    sofa: 'sofa_leather|sofa', low: 'coffee_table', bath: 'bathtub', case: 'glass_case', council: 'table', small: '~plant2|plant',
    names: { sitting: 'Lounge', gallery: 'Art gallery', pool: 'Pool', garden: 'Winter garden', shrine: 'Quiet room', work: 'Studio', bunks: 'Guest room' }, own: { bunks: '{rug} bed*2@far wardrobe {dresser} {green}@corner {lamp}*2@corner {hang}@hang {wall}*2@up' },
    more: [['games', 'Games room', 6.5, 6, 2, 'billiards@c card_table+chair*4 arcade_game*2 {sofa}@mid {green}@corner {lamp}@corner'], ['music', 'Music room', 6, 5.5, 3, '{rug} grand_piano@c cello_stand lute_rack {sofa}@mid {green}@corner {lamp}*2@corner {wall}*2@up']],
  },
  fine: {
    bath: 'bath_canopy|bathtub', loo: 'toilet_high', small: '~plant2|plant', council: 'table', names: { bunks: 'Guest room', pool: 'Bath house', shrine: 'Chapel', garden: 'Winter garden' }, own: { bunks: '{rug} bed*2@far wardrobe {dresser} {green}@corner {lamp}*2@corner {hang}@hang {wall}*2@up' },
    more: [['games', 'Billiard room', 6.5, 6, 2, 'billiards@c card_table+chair*4 {arm}*2 {books} {fire}@mid {lamp}*2@corner {wall}*2@up'], ['music', 'Music room', 6, 5.5, 3, '{rug} grand_piano@c cello_stand lute_rack {sofa}@mid {green}@corner {lamp}*2@corner {wall}*2@up']],
  },
  medieval: {
    bed: 'four_poster|bed_double|bed', dresser: 'wash_stand', arm: 'settle', fire: 'great_hearth|fireplace', diner: 'feast_table|table', cook: 'great_hearth|oven', loo: 'garderobe', bath: 'bath_canopy|bathtub', council: 'round_council|table_round', green: 'plant', case: 'arms_display', art: 'armor_stand', altar: 'altar', small: '', tool: 'tool_rack', desk: 'scribe_desk|desk',
    names: { bedroom: 'Bedchamber', bunks: 'Apprentices’ room', sitting: 'Solar', dining: 'Feasting hall', meeting: 'Council chamber', store: 'Cellar', garden: 'Herb garden', gallery: 'Trophy hall', shrine: 'Chapel', bath: 'Bath and garderobe' },
    more: [['magic', 'Spell workshop', 6, 5.5, 2, 'spell_circle cauldron@c alchemy_table potion_wall spell_books spell_lectern wand_wall herb_rack {lamp}@corner'], ['armoury', 'Armoury', 5.5, 5, 1, 'weapon_rack*3 armor_stand*2@ring arms_display anvil barrel {lamp}@corner {wall}*2@up'], ['stars', 'Observatory', 6, 6, 4, '{rug} great_globe@c ~telescope {books}*2 map_chest {desk}+{chair} {lamp}@corner']],
  },
  ancient: {
    lamp: 'brazier', bed: 'bedrolls', bunk: 'bedrolls', robe: '~tools', dresser: '~ancient/thatch:pot', chest: '~ancient/thatch:stores2|chest', rug: '~rug1|~rug2', sofa: '~seat1|~bench1|bench', arm: '~stool1', low: '', fire: '~fire@c', books: '~plank', read: '', chair: '~stool2|stool', stool: '~stool1|stool', globe: '~ancient/thatch:pot', desk: '~ancient/thatch:quern', diner: '', larder: '~stores|barrel', cook: 'campfire', hob: '~ancient/thatch:quern', sink: '~tub|~ancient/thatch:pot|basin_stand', cask: '~ancient/thatch:pot|barrel', bath: '~tub|bathtub', loo: 'close_stool', towel: '', council: 'campfire', work: '~ancient/thatch:quern|table', tool: '~tools', shelf: '~stores|~ancient/thatch:stores2', box: '~ancient/thatch:stores2|crate', green: 'plant', tub: 't_wheat', water: 'pool', seat: '~bench1|~seat1|bench', art: 'standing_stone', case: '~hunt', altar: 'standing_stone', small: '', hang: '',
    names: { corridor: 'Passage', bedroom: 'Sleeping hut', bunks: 'Family hut', sitting: 'Fireside', dining: 'Feasting circle', kitchen: 'Cooking hut', bath: 'Wash hut', library: 'Story hut', study: 'Elder’s hut', meeting: 'Council fire', work: 'Tool maker’s hut', store: 'Food store', garden: 'Garden', gallery: 'Hunters’ hall', pool: 'Spring', shrine: 'Spirit house' },
    own: { bedroom: '{rug} bedrolls@far bedrolls ~ancient/thatch:stores2 ~ancient/thatch:pot*2 ~tools {arm}*2 brazier@corner', bunks: '{rug} bedrolls*4@ring ~ancient/thatch:pot ~ancient/thatch:stores2 brazier@corner', sitting: '~fire@c {rug} {arm}*4@ring {sofa}*2@ring ~ancient/thatch:pot*2 ~ancient/thatch:stores2', dining: '~fire@c {arm}*6@ring ~stores ~ancient/thatch:pot*2 ~tools', kitchen: '~fire@c ~ancient/thatch:quern*2 ~stores ~ancient/thatch:pot*4 ~ancient/thatch:stores2 {arm}*2', library: '{rug} ~ancient/thatch:year ~ancient/thatch:kin ~ancient/thatch:map {arm}*3@ring brazier@corner', study: '{rug} ~year|~ancient/thatch:year ~kin ~ancient/thatch:quern+{stool} ~ancient/thatch:pot*2 brazier@corner', meeting: '~fire@c {arm}*8@ring standing_stone*2@ring', work: '~ancient/thatch:quern+{stool} ~tools*2 ~ancient/thatch:stores2 boulder {arm} brazier@corner', store: '~stores*2 ~ancient/thatch:stores2*2 ~ancient/thatch:pot*5 barrel', garden: 'pool@c t_wheat*6@ring t_flax*4@ring {arm}*2', gallery: '~hunt@far ~hunt bones*3 {arm}*3@ring brazier*2@corner', shrine: 'standing_stone@far standing_stone*4@ring brazier*2@corner bones {rug}', bath: 'pool@c ~ancient/thatch:pot*3 close_stool {arm} brazier@corner' },
    more: [],
  },
  sea: {
    lamp: 'lamp', bed: 'bed_double|bed', bunk: 'hammock|bunk', robe: 'wardrobe', dresser: '~drawers|~drawersR|wash_stand', chest: '~trunk1|sea_chest_big|chest', rug: '~rug', sofa: '~benchL|~seat1|bench', arm: '~chair1|chair', low: '~trunk2|coffee_table', fire: '', books: '~lore2|~lore|bookshelf', read: '~table', chair: '~chair1|chair', stool: 'stool', globe: 'great_globe', desk: '~slope|desk', diner: '~table', larder: 'ale_rack|larder', cask: '~kegs|~keg|barrel', bath: 'bathtub', loo: 'close_stool', council: '~table', work: 'shipwright_bench|table', tool: 'oar_rack|tool_rack', box: '~crate|crate', art: 'ship_wheel', case: 'glass_case', altar: 'ships_bell', small: '', green: 'rope_coils', tub: 'planter', water: 'barrel', seat: 'driftwood_bench|bench',
    names: { corridor: 'Passage', bedroom: 'Captain’s cabin', bunks: 'Crew’s berths', sitting: 'Wardroom', dining: 'Mess', kitchen: 'Galley', bath: 'Heads and washroom', library: 'Chart library', study: 'Chart room', meeting: 'Officers’ mess', work: 'Carpenter’s shop', store: 'Hold', garden: 'Plant room', gallery: 'Trophy cabin', shrine: 'Bell room', pool: 'Bath cabin' },
    own: { study: '{rug} maptable@c map_chest great_globe {books} {desk}+{chair} {lamp}@corner {hang}@hang {wall}*2@up', store: 'crate_stack barrel_cradle {cask}*3 {box}*4 cargo_net rope_coils {hang}@hang', garden: 't_orangetree@c planter*4@ring plant*4@ring {seat}*2 {hang}@hang', kitchen: 'oven@mid counter*2 {larder} table@c+stool*4 {cask} barrel basin_stand {hang}@hang' },
    more: [['guns', 'Gun deck', 6.5, 6, 2, 'cannon*4@ring barrel*2 crate rope_coils {hang}*2@hang']],
  },
  eastern: {
    lamp: '~floorlamp1|~lamp1', bed: '~genie/chamber:bed|bed_double', bunk: '~bench2|~divan|bed', robe: 'folding_screen', dresser: 'dressing_table', chest: '~chest|~genie/chamber:chest|chest', rug: '~rug', sofa: '~bench2|~divan|sofa', arm: '~pouf1|~genie/chamber:pouf1', low: '~table|~tray|~genie/chamber:table', fire: '', books: '~documents|bookshelf', read: '~table|~tray|~genie/chamber:table', chair: '~pouf1|~genie/chamber:pouf1', stool: '~pouf2|~genie/chamber:pouf2', desk: '~table|~genie/chamber:table', diner: '~table|~genie/chamber:table', larder: 'amphora_stand', cask: 'amphora_stand|barrel', bath: 'pool@c', loo: 'close_stool', council: '~table|~genie/chamber:table', work: 'loom|table', tool: 'cloth_bolts', shelf: 'shelves', box: '~genie/chamber:treasure|crate', green: '~plant|~genie/chamber:plant', water: 'fountain', seat: '~cushions1|~cushions|bench', art: '~genie/chamber:feathers', case: 'glass_case', altar: '~genie/chamber:genie', small: '~floorlamp1|~lamp1', hang: '~lamp1|~genie/chamber:lamp4', wall: '~wallrug|~banner', walk: '~lamp3|~genie/chamber:lamp3',
    names: { sitting: 'Cushion room', dining: 'Banqueting room', store: 'Treasure room', garden: 'Courtyard garden', pool: 'Hammam', bath: 'Bath', work: 'Weavers’ room', shrine: 'Room of wishes', meeting: 'Audience room' },
    own: { sitting: '{rug} {low}@c+{stool}*4 {sofa}*2@mid {seat}*2 {green}@corner {lamp}*2@corner {hang}*2@hang {wall}@up', dining: '{rug} {low}@c+{stool}*6 {seat}*2 amphora_stand {green}@corner {lamp}*2@corner {hang}*2@hang {wall}@up', store: '~genie/chamber:treasure*4@ring {chest}*2 {art} amphora_stand glass_case {lamp}*2@corner {hang}@hang', meeting: '{rug} throne@far {seat}*4@ring {art}*2 {lamp}*2@corner {hang}@hang {wall}@up', bath: 'pool@c basin_stand towel_rail close_stool {green}@corner {lamp}@corner {hang}@hang', garden: 'fountain@c {green}*5@ring planter*3@ring {seat}*2@ring {hang}*2@hang' },
    more: [['tea', 'Tea room', 5, 5, 3, '{rug} {low}@c+{stool}*4 {seat}*2 ~genie/chamber:jars|shelves {green}@corner {hang}@hang {wall}@up']],
  },
  garden: {
    lamp: '~glow1|lamp', arm: 'wing_chair', fire: '', green: '~broad1|~palm1|plant', tub: '~fern1|planter', seat: '~seat|garden_bench', desk: '~table|desk', work: '~bench|seed_bench', stool: '~stool1|stool', tool: 'seed_bench|tool_rack', art: '~flower|topiary', small: '~fern1', hang: '~lamp1', wall: '~badges', walk: '~lamp1', table: '~table',
    names: { sitting: 'Garden room', work: 'Potting shed', garden: 'Palm house', gallery: 'Orchid house', store: 'Tool shed', pool: 'Lily pool', dining: 'Breakfast room' },
    own: { garden: 'fountain@c ~palm1*2@ring ~broad1*2@ring ~fern1*3@ring ~flower*2@ring {seat}*2 {hang}*2@hang', gallery: '~flower*4@ring ~bed*2@ring {seat}@c ~fern1*3@ring {hang}*2@hang', pool: 'lily_pond@c {seat}*2@ring ~palm1*2@corner ~fern1*3@ring {hang}@hang', work: '~bench*2 seed_bench tool_rack ~table@c+{stool}*2 barrow ~fern1*2 {hang}@hang', sitting: '{rug} {sofa}@mid {low}@c {arm}*2 {books} ~broad1*2@corner ~fern1*2 {hang}@hang' },
    more: [['bees', 'Honey room', 5, 4.5, 2, 'hive_row*2 shelves table@c barrel*2 ~fern1 {hang}@hang']],
  },
  marble: {
    lamp: '~lamp1', bed: '~bedl|elf_bed|bed_double', sofa: '~eden/terrace:lounge|~seat|sofa', arm: '~chair1|elf_chair', chair: '~chair1|elf_chair', stool: 'elf_chair', low: 'elf_table', fire: '', read: 'elf_table', diner: 'elf_table', council: 'elf_table', green: '~eden/terrace:palm1|~tree_left|plant', water: 'shell_fountain|fountain', seat: '~seat|~eden/terrace:lounge|bench', art: 'statue', pool: '~eden/terrace:pool|pool', small: '', hang: '', wall: '~banner', altar: 'altar', bath: 'pool@c',
    names: { sitting: 'Salon', garden: 'Hanging garden', gallery: 'Hall of statues', shrine: 'Sanctuary', pool: 'Bathing pool', store: 'Offering store', meeting: 'Council of elders' },
    own: { pool: '{pool}@c {seat}*2@ring {green}*3@ring {lamp}*2@corner', garden: '{water}@c {green}*4@ring planter*3@ring rose_bush*2@ring {seat}*2 {lamp}@corner', bath: 'pool@c basin_stand towel_rail toilet {green}@corner {lamp}@corner', shrine: 'altar@far moon_basin@c statue*2@corner amphora_stand*2 {lamp}*2@corner {wall}*2@up', bunks: 'elf_bed*3@ring chest*2 {low}@c+{stool}*2 {lamp}*2@corner' },
    more: [['music', 'Hall of songs', 6, 6, 3, 'shell_harp@far cello_stand {arm}*4@ring moon_basin@c {green}*2@corner {lamp}*2@corner']],
  },
  deep: {
    lamp: '~lamp1', bed: 'clam_bed', bunk: 'clam_bed', robe: 'shell_wardrobe|kelp_screen', dresser: 'mermaid_dresser', chest: 'wreck_chest', sofa: 'shell_sofa', arm: 'anemone_chair|shell_throne', low: 'coral_table', fire: 'vent_stove', read: 'coral_table', chair: 'shell_throne', stool: 'sponge_stool|shell_throne', desk: 'shell_desk|desk', diner: 'sea_banquet', larder: 'amphora_stand', cook: 'counter', cask: 'amphora_stand', bath: 'shell_bath', council: 'coral_table', work: 'tide_engine|table', tool: 'net_rack', box: 'wreck_chest', green: '~coral1|coral_tree', tub: 'coral_garden', water: 'shell_fountain', seat: '~seat|shell_sofa', art: 'mermaid_statue', case: 'giant_clam', pool: 'tide_pool', altar: 'tide_altar', small: 'jelly_lamp', hang: '~float1', wall: '~banner', walk: '~float2', rug: '',
    names: { bedroom: 'Shell bedroom', bunks: 'Clam dormitory', sitting: 'Coral parlour', dining: 'Coral banquet', library: 'Drowned library', store: 'Pearl store', garden: 'Sea garden', gallery: 'Hall of statues', pool: 'Tide pools', shrine: 'Tide sanctuary', meeting: 'Council of tides', work: 'Tide engine room' },
    own: { bunks: 'clam_bed*3@ring wreck_chest*2 coral_table@c jelly_lamp@corner', garden: 'shell_fountain@c coral_garden*3@ring kelp_tall*3@ring coral_tree*2@ring turtle_friend jelly_lamp*2@corner', gallery: 'mermaid_statue*2@ring dolphin_statue seahorse_statue*2@ring sea_king_statue@far giant_clam@c jelly_lamp*2@corner', meeting: '{low}@c shell_throne*5@ring coral_tree*2 jelly_lamp*2@corner', store: 'giant_clam*3@ring wreck_chest*3 amphora_stand*2 jelly_lamp@corner' },
    more: [['throne', 'Throne room', 6.5, 6, 3, 'sea_king_throne@far shell_throne*2 seahorse_statue*2@ring shell_fountain@c jelly_lamp*4@ring'], ['songs', 'Hall of whale song', 6, 6, 3, 'coral_organ@far shell_harp oyster_bench*2@ring coral_tree*2@corner jelly_lamp*2@corner'], ['nursery', 'Shell nursery', 5, 5, 3, 'shell_cradle@c seahorse_rocker anemone_chair@mid coral_shelves shell_wardrobe nautilus_lamp@corner'], ['wreck', 'Room in a wreck', 6, 5.5, 3, 'captain_table@c boat_shelf net_hammock@mid wreck_wheel wreck_cargo wreck_lantern@corner amphora_heap@corner'], ['reef', 'Reef garden', 7, 6.5, 3, 'reef_ledge@c table_coral barrel_sponge*2 rose_coral*2 anemone_big sea_whips red_weed*2 sea_lettuce*2 ribbon_weed*2@corner']],
  },
  nature: {
    lamp: 'lamp', bed: 'bed_double|bed', bunk: '~hammock|hammock', arm: '~bench|wing_chair', sofa: '~bench|bench', rug: '~rug', fire: '', green: 'plant', tub: 'planter', seat: '~bench|bench', hang: '~hang4', wall: '~banner', walk: '~hang4', small: 'plant', art: 'falcon', loo: 'close_stool', water: 't_orangetree', altar: 'rune_stone', bath: 'bathtub',
    names: { corridor: 'Branch walk', bedroom: 'Nest room', bunks: 'Hammock room', sitting: 'Leaf lounge', garden: 'Canopy garden', gallery: 'Bird loft', shrine: 'Quiet nook', store: 'Pantry', pool: 'Rain pool' }, own: { gallery: 'falcon*5@ring familiar_cages*2 {seat}@c {hang}*2@hang {wall}@up', shrine: 'rune_stone*3@ring moon_basin@c {seat}*2 {lamp}@corner {hang}@hang' }, more: [],
  },
  fae: {
    lamp: '~lamp1', bed: 'elf_bed|bed', bunk: 'bed', robe: 'wardrobe', arm: '~seat1', chair: '~seat1', stool: '~seat1', sofa: '~log', low: 'toadstool_table', read: 'toadstool_table', diner: 'toadstool_table', council: 'toadstool_table', desk: 'toadstool_table', fire: '', green: '~shroom5|giant_mushrooms', tub: '~fern1', water: '~shroom3|fountain', seat: '~log', art: 'fairy_house', small: '~shroom6', loo: 'close_stool', altar: 'rune_stone', wall: '~banner', rug: '', pool: 'pool',
    names: { bedroom: 'Toadstool bedroom', bunks: 'Pixies’ room', sitting: 'Mossy parlour', dining: 'Toadstool table', garden: 'Fairy garden', gallery: 'Fairy village', shrine: 'Rune circle', store: 'Acorn store', pool: 'Glow pool' },
    own: { garden: '{water}@c ~shroom5*3@ring ~shroom6*2@ring ~fern1*3@ring fairy_house*2 ~lamp1@corner', gallery: 'fairy_house*6@ring ~shroom5*2@ring ~log@c ~lamp1@corner', shrine: 'spell_circle rune_stone*5@ring ~shroom6*2@ring ~lamp1@corner', pool: 'pool@c ~shroom5*2@ring ~shroom6*2@ring ~fern1*3@ring ~lamp1@corner', sitting: '{low}@c+{stool}*3 {sofa} {books} ~shroom5*2@corner ~fern1*2 {lamp}@corner {wall}@up' }, more: [],
  },
  steam: {
    lamp: 'lamp', bed: 'bed_double|bed', arm: '~chair|~train/train:cases|wing_chair', sofa: 'sofa_leather', fire: '~furnace|fireplace', work: '~bench|table', tool: 'tool_rack', box: '~crate|~cases|crate', cask: 'barrel', green: 'plant', small: '', loo: 'toilet_high', wall: '~banner|~badges', hang: '~train/train:light1', walk: '~train/train:light2', cook: '~furnace|oven', art: 'long_clock', altar: 'great_gong', bath: 'bathtub',
    names: { work: 'Inventor’s workshop', gallery: 'Clock room', store: 'Parts store', shrine: 'Gong room', sitting: 'Smoking room' }, own: { gallery: 'long_clock*4@ring glass_case*2 bench@c {lamp}*2@corner {wall}*2@up', work: '~clockwork/clockwork:bench*2 ~clockwork/clockwork:furnace tool_rack anvil {box}*2 maker_machine {lamp}@corner ~clockwork/clockwork:tools@up' },
    more: [['boiler', 'Boiler room', 6, 5.5, 1, 'boiler@c ~clockwork/clockwork:furnace coalheap*2 tool_rack barrel*2 {lamp}@corner']],
  },
  train: {
    names: { corridor: 'Side corridor', bedroom: 'Sleeping compartment', bunks: 'Sleeping car', sitting: 'Lounge car', dining: 'Dining car', kitchen: 'Galley', bath: 'Washroom', library: 'Library car', study: 'Private office', meeting: 'Saloon car', work: 'Guard’s van', store: 'Baggage car', garden: 'Garden car', gallery: 'Gallery car', pool: 'Bath car', shrine: 'Quiet car' },
    own: { dining: '{rug} ~booth1*4@ring {larder} {lamp}@corner {hang}*3@hang', sitting: '{rug} sofa_leather*2@ring wing_chair*2 coffee_table bookshelf {lamp}*2@corner {hang}*3@hang', bunks: 'bunk*6@ring luggage*3 ~cases {hang}*3@hang', store: 'luggage*6@ring crate*4 ~cases*2 shelves*2 {hang}*2@hang', meeting: '{rug} ~booth1*4@ring {green}*2@corner {hang}*3@hang' },
  },
  ice: {
    lamp: '~lamp1', bed: 'elf_bed', bunk: 'elf_bed', rug: '~wolf', arm: 'elf_chair', chair: 'elf_chair', stool: 'elf_chair', sofa: 'chaise', low: 'crystal_table', read: 'elf_table', diner: 'elf_table', council: 'elf_table', fire: '', green: '~crystal_left|crystal_giant', tub: '~crystal_right|crystal_giant', water: 'moon_basin', seat: 'chaise', art: 't_crystal|crystal_giant', case: 'glass_case', altar: 'moon_basin', small: '~crystal_left', hang: '~lamp', wall: '~banner', bath: 'bathtub',
    names: { bedroom: 'Snow queen’s chamber', garden: 'Crystal garden', pool: 'Ice pool', gallery: 'Hall of crystals', shrine: 'Moon shrine', store: 'Cold store', sitting: 'Frost parlour' },
    own: { garden: 't_crystal@c ~crystal_left*3@ring ~crystal_right*3@ring crystal_giant*3@ring {seat} {lamp}@corner', gallery: 'crystal_giant*5@ring glass_case*2 {seat}@c {lamp}*2@corner {hang}@hang' }, more: [['throne', 'Throne room', 6.5, 6.5, 4, '{rug} ~throne|throne@far {art}*2@ring ~crystal_left*2@ring {lamp}*2@corner {hang}@hang {wall}*2@up']],
  },
  magic: {
    lamp: '~lamp1', arm: 'settle', fire: 'fireplace', read: '~table|table', stool: '~stool|stool', work: 'alchemy_table', tool: '~potions1|potion_wall', cask: '~barrel|barrel', desk: 'scribe_desk|desk', green: 'herb_rack', tub: 'planter', case: 'potion_cabinet', art: 'familiar_cages', loo: 'close_stool', small: '', wall: '~banner', altar: 'spell_lectern', shelf: '~potions2|shelves', council: 'round_council|table_round', water: 'cauldron',
    names: { work: 'Brewing room', store: 'Ingredient store', garden: 'Herb room', gallery: 'Cabinet of curiosities', shrine: 'Spell circle', library: 'Spell library', bunks: 'Apprentices’ room' },
    own: { work: 'cauldron@c alchemy_table*2 ~potions1|potion_wall ~still ~potions2 herb_rack ~barrel {lamp}@corner', store: '~potions1 ~potions2 potion_cabinet herb_rack*2 ~barrel*3 shelves crate {lamp}@corner', garden: 'herb_rack*3 planter*4@ring t_mandrakes*4@ring table@c {lamp}@corner', gallery: 'familiar_cages*2 crystal_table@c potion_cabinet*2 glass_case*2 dragon_skull {lamp}*2@corner {wall}*2@up', shrine: '~circle rune_stone*4@ring spell_lectern@far {lamp}*2@corner', library: '{rug} spell_books*3 {books}*3 spell_lectern {read}@c+{chair}*4 {arm} {lamp}*2@corner' }, more: [],
  },
  holy: {
    lamp: '~lamp1', bed: 'bed', arm: 'settle', fire: 'fireplace', desk: 'scribe_desk|desk', green: 'plant', seat: 'bench', art: 'statue', small: '', hang: '~wheel1', wall: '~banner', loo: 'close_stool', council: 'round_council|table_round', work: 'scribe_desk', diner: 'feast_table|table', case: 'glass_case',
    names: { corridor: 'Cloister walk', bedroom: 'Abbot’s room', bunks: 'Dormitory', sitting: 'Warming room', dining: 'Refectory', library: 'Scriptorium', meeting: 'Chapter house', store: 'Vestry', garden: 'Cloister garden', gallery: 'Reliquary', pool: 'Baptistery', shrine: 'Side chapel', work: 'Scribes’ room' },
    own: { library: '{books}*4 scribe_desk*4@row+stool spell_lectern {lamp}*2@corner {hang}@hang', meeting: '~stalls1*3@ring spell_lectern@c {lamp}*2@corner {hang}@hang {wall}*2@up', shrine: 'altar@far pew*4@row statue*2@corner {lamp}*2@corner {hang}@hang {wall}*2@up', garden: 'well@c rose_bush*4@ring planter*3@ring bench*2', pool: 'font@c bench*3@ring {lamp}*2@corner {hang}@hang', gallery: 'glass_case*4@ring statue*2@ring sarcophagus@c {lamp}*2@corner {hang}@hang', work: 'scribe_desk*4@row+stool {books}*2 {lamp}*2@corner {hang}@hang' }, more: [],
  },
  cave: {
    lamp: '~lamp1', bed: 'bedrolls', bunk: 'bedrolls', robe: 'chest', dresser: 'chest', chest: '~chest1|chest', rug: '~rug', sofa: 'bench', arm: 'dragon_throne|chair', low: 'table', fire: 'campfire', green: 'giant_mushrooms', tub: '~crystal2', water: 'pool', seat: 'bench', art: 'dragon_skull', case: '~crystal1', altar: 'sword_stone', small: '', wall: '', loo: 'close_stool', larder: 'ale_rack|barrel', cook: 'campfire', sink: 'cauldron', bath: 'pool@c', council: 'round_council|table', shelf: 'shelves', books: 'bookshelf',
    names: { corridor: 'Tunnel', bedroom: 'Sleeping cave', bunks: 'Bandits’ den', sitting: 'Fireside cave', kitchen: 'Cooking cave', store: 'Treasure cave', garden: 'Glow grotto', gallery: 'Hall of bones', pool: 'Echo pool', shrine: 'Sword cave', bath: 'Hot spring', work: 'Forge' },
    own: { store: 'dragon_hoard*3@ring ~chest1*2 chest*3 ~crystal1 {lamp}@corner', garden: 'pool@c giant_mushrooms*5@ring ~crystal1*2@ring ~crystal2*2@ring', gallery: 'dino_skeleton@c dragon_skull*3@ring bones*4@ring {lamp}*2@corner', pool: 'pool@c stalagmites*3@ring ~crystal1*2@ring bench {lamp}@corner', work: 'forge@far anvil@c weapon_rack*2 barrel*2 crate {lamp}@corner', shrine: 'sword_stone@c rune_stone*4@ring ~crystal2*2@ring {lamp}*2@corner' },
    more: [['nest', 'Dragon’s nest', 7, 7, 0, 'dragon_nest@c dragon_hoard*2@ring bones*3@ring brazier*2@ring ~crystal1']],
  },
  hive: {
    lamp: 'brazier', bed: 'elf_bed', bunk: 'elf_bed', arm: '~seat1', chair: '~seat1', stool: '~seat1', sofa: '~seat1', low: 'elf_table', read: 'elf_table', diner: 'elf_table', council: 'elf_table', fire: '', green: 't_wildflowers', tub: 'flower_bed', water: 'fountain', seat: '~seat1', art: '~comb1', case: '~comb1', shelf: '~comb1', small: '', hang: '~cell1', wall: '~banner', walk: '~cell3', rug: '', altar: '~comb1', cask: 'barrel',
    names: { bedroom: 'Queen’s chamber', bunks: 'Brood cells', store: 'Honey store', garden: 'Flower meadow', gallery: 'Hall of combs', work: 'Wax works', shrine: 'Queen’s altar' },
    own: { store: '~comb1*3 barrel*4 hive_row shelves {hang}@hang', garden: 'fountain@c flower_bed*3@ring t_wildflowers*4@ring t_lavender*6@ring ~seat1*2@ring', gallery: '~comb1*4@ring ~seat1*3@ring {low}@c {hang}*2@hang {wall}*2@up', sitting: '{low}@c+~seat1*4 ~seat1*3@ring {books} ~comb1 {green}@corner {hang}*2@hang {wall}@up' }, more: [],
  },
};
FAMILY.train = { ...FAMILY.steam, ...FAMILY.train, own: { ...FAMILY.steam.own, ...FAMILY.train.own }, names: { ...FAMILY.train.names }, more: [] };

// How each style builds its rooms. shape: 'box' | 'round' | 'cave' · door, win: [kind, { width, lo, hi, c, mc }] in metres · high: the most a room is, in metres
//   look: what is different there from the control room · roles: pieces of its own · floor: [material, colour] for a garden
const OFFICE = { lamp: 'lamp', arm: '~armchair1', rug: '~rug', desk: '~desk', chair: '~deskchair|chair', green: '~plant1|plant', hang: '~chandelier', wall: '~print|~clock', globe: '~globe', seat: '~bench|bench', low: '~sidetable|coffee_table' };
const STYLE = {
  'ship/ship': { fam: 'space', shape: 'box', door: ['door_hatch'], win: ['window_octagon', { width: 1.2, lo: 0.95, hi: 2.15 }], high: 2.9, look: { shape: 'vault', arc: 0.5 } },
  'office/study': { fam: 'fine', shape: 'box', door: ['door_georgian', { hi: 2.7 }], win: ['window_sash', { width: 1.2, lo: 0.7, hi: 2.4 }], high: 3.2, roles: OFFICE },
  'office/penthouse': { fam: 'modern', shape: 'box', door: ['door_wide', { hi: 2.4 }], win: ['window_floor', { width: 2.2, lo: 0.06, hi: 2.6 }], high: 3.1, roles: OFFICE },
  'tower/dome': { fam: 'medieval', shape: 'round', door: ['door_bound'], win: ['window_lancet', { width: 0.7, lo: 0.9, hi: 2.8 }], high: 3.7, look: { arc: 1.7 }, roles: { lamp: '~candelabra', sofa: '~settee1', rug: '~rug', chair: '~chair1', art: '~statue1', chest: '~chest', seat: '~bench', wall: '~banner|~shields', read: '~table|table', books: '~lore2|library_wall', globe: '~globe' } },
  'ancient/thatch': { fam: 'ancient', shape: 'round', door: ['door_plank', { width: 1, hi: 1.95 }], win: ['window', { width: 0.7, lo: 0.95, hi: 1.65 }], high: 2.4 },
  'ancient/cave': { fam: 'ancient', shape: 'cave', door: ['door_plank', { width: 1.1, hi: 2 }], win: null, high: 3.2 },
  'ancient/stone': { fam: 'ancient', shape: 'round', door: ['door_plank', { width: 1, hi: 1.95 }], win: ['window', { width: 0.6, lo: 1.1, hi: 1.7 }], high: 2.4 },
  'sea/cabin': { fam: 'sea', shape: 'box', door: ['door_carved', { hi: 2.1 }], win: ['window_leaded', { width: 1.3, lo: 0.95, hi: 2.15 }], high: 2.7, roles: { hang: '~lantern1', wall: '~painting|~mirror|~coat', walk: '~lantern3' } },
  'sea/saloon': { fam: 'sea', shape: 'box', door: ['door_leaded', { hi: 2.2 }], win: ['window_round', { width: 0.8, lo: 1.25, hi: 2.05 }], high: 2.9, roles: { hang: '~sea/cabin:lantern1', wall: '~posters|~coat', walk: '~sea/cabin:lantern3', bed: 'bed_double|bed' } },
  'genie/tent': { fam: 'eastern', shape: 'round', door: ['door_star', { width: 1.4, hi: 2.3 }], win: null, high: 2.9 },
  'genie/chamber': { fam: 'eastern', shape: 'round', door: ['door_star', { width: 1.4, hi: 2.4 }], win: ['window_mashrabiya', { width: 1, lo: 0.95, hi: 2.35 }], high: 3.2 },
  'genie/lamp': { fam: 'eastern', shape: 'round', door: ['door_star', { width: 1.4, hi: 2.4 }], win: ['window_star', { width: 1, lo: 1.1, hi: 2.1 }], high: 3.2 },
  'desert/desert': { fam: 'eastern', shape: 'box', door: ['door_haveli', { width: 1.4, hi: 2.4 }], win: ['window_mashrabiya', { width: 1.2, lo: 0.85, hi: 2.4 }], high: 3.2, look: { ceil: 'planks', shape: 'flat' }, roles: { sofa: '~divan', low: '~tray', seat: '~cushions', wall: '~banner', green: 'palm|~genie/chamber:plant' } },
  'garden/conservatory': { fam: 'garden', shape: 'box', door: ['double_glass', { width: 1.5, hi: 2.4 }], win: ['window_arched', { width: 1.3, lo: 0.7, hi: 2.4 }], high: 2.7 },
  'garden/study': { fam: 'garden', shape: 'box', door: ['door_nouveau', { width: 1.1, hi: 2.4 }], win: ['window_arched', { width: 1.1, lo: 0.9, hi: 2.5 }], high: 3 },
  'eden/atrium': { fam: 'marble', shape: 'round', door: ['door_nouveau', { width: 1.2, hi: 2.5 }], win: ['window_round', { width: 1.5, lo: 0.95, hi: 2.45 }], high: 3.2 },
  'eden/terrace': { fam: 'marble', shape: 'box', door: ['door_nouveau', { width: 1.2, hi: 2.5 }], win: ['window_nouveau', { width: 1.3, lo: 0.8, hi: 2.6 }], high: 3.2, look: { ceil: 'plaster', shape: 'vault' } },
  'temple/temple': { fam: 'marble', shape: 'round', door: ['double_grand', { width: 1.6, hi: 2.6 }], win: ['window_arched', { width: 1.4, lo: 0.75, hi: 2.8 }], high: 3.6 },
  'reef/reef': { fam: 'deep', shape: 'round', door: ['door_hatch'], win: ['window_round', { width: 1.4, lo: 0.85, hi: 2.25 }], high: 2.9 },
  'treehouse/treehouse': { fam: 'nature', shape: 'round', door: ['door_plank', { width: 1 }], win: ['window_arched', { width: 1.2, lo: 0.85, hi: 2.2 }], high: 2.7 },
  'mushroom/mushroom': { fam: 'fae', shape: 'round', door: ['door_circle', { width: 1.6, hi: 1.9 }], win: ['window_round', { width: 1.1, lo: 0.9, hi: 2 }], high: 2.7 },
  'clockwork/clockwork': { fam: 'steam', shape: 'box', door: ['door_iron'], win: ['window_arched', { width: 1.2, lo: 0.95, hi: 2.7 }], high: 3.3 },
  'train/train': { fam: 'train', shape: 'box', door: ['door_glass', { width: 1.05, hi: 2.1 }], win: ['window_wide', { width: 1.4, lo: 0.98, hi: 2.1 }], high: 2.75, roles: { rug: '~carpet|rug' } },
  'ice/ice': { fam: 'ice', shape: 'round', door: ['door_nouveau', { width: 1.2, hi: 2.4, c: '#8fc0dc', mc: '#e8f4fb' }], win: ['window_ogee', { width: 1.1, lo: 0.7, hi: 2.5 }], high: 3.1 },
  'alchemy/alchemy': { fam: 'magic', shape: 'box', door: ['door_bound', { hi: 2.2 }], win: ['window_leaded', { width: 1, lo: 1.15, hi: 2.1 }], high: 2.7 },
  'cathedral/cathedral': { fam: 'holy', shape: 'box', door: ['door_chapel', { width: 1.2, hi: 2.6 }], win: ['window_gothic', { width: 1, lo: 1.2, hi: 3.3 }], high: 4 },
  'hoard/hoard': { fam: 'cave', shape: 'cave', door: ['door_bound', { hi: 2.2 }], win: null, high: 3.6 },
  'hive/hive': { fam: 'hive', shape: 'round', door: ['door_nouveau', { width: 1.2, hi: 2.4, c: '#a86a1a', mc: '#f0c04a' }], win: ['window_hexagon', { width: 1.2, lo: 0.95, hi: 2.15 }], high: 2.9 },
};
STYLE['tower/stars'] = { ...STYLE['tower/dome'], roles: { ...STYLE['tower/dome'].roles, sofa: '~sofa1|~tower/dome:settee1' } }; STYLE['garden/glasshouse'] = STYLE['garden/conservatory'];
// for a building that never was a control room: the style nearest to it
const OF_TYPE = { house: 'office/study', inn: 'office/study', manor: 'office/study', temple: 'temple/temple', castle: 'tower/dome', tower: 'tower/dome', dungeon: 'alchemy/alchemy', ship: 'sea/cabin', starship: 'ship/ship', cave: 'ancient/cave' };
const PLAIN = { castle: { door: ['door_studded', { hi: 2.5 }], shape: 'box' }, house: { door: ['door'], win: ['window', {}] }, inn: { door: ['door_tavern'], win: ['window', {}] }, dungeon: { door: ['door_dungeon'], win: null }, manor: {}, vehicle: { door: ['door_narrow'], win: ['window', {}], high: 2.4 } };

export const KIT_LOOKS = Object.keys(STYLE);
// → the style of a building: kit is 'theme/look', the control room it goes with (nothing for any other building)
export function styleFor(kit, type = 'other') { const own = STYLE[kit]; if (own) return { ...own, from: kit }; const from = OF_TYPE[type] || 'office/study', { roles: _r, look: _l, ...base } = STYLE[from]; return { ...base, from, high: 0, ...PLAIN[type] }; }

const named = (S) => { const F = FAMILY[S.fam]; return [...WHAT.map(([k, name, ...rest]) => [k, F.names?.[k] || name, ...rest]), ...(F.more || []), EMPTY]; };
// what can be added in this style → [{ key, name, wide, deep }]
export const kindsOf = (S) => named(S).map(([key, name, wide, deep]) => ({ key, name, wide, deep }));
// everything about one kind of room in this style → { key, name, wide, deep, windows, list: what stands in it }
export function kindOf(S, key) {
  const row = named(S).find(([k]) => k === key) || EMPTY, F = FAMILY[S.fam], roles = { ...HOUSE, ...F, ...S.roles }, raw = F.own?.[key] ?? row[5];
  const piece = (t) => { const m = /^\{(\w+)\}(.*)$/.exec(t); if (!m) return t; const v = roles[m[1]]; return !v ? '' : v.includes('@') ? v : v + m[2]; }; // (a role that says where it goes, goes there)
  const list = raw.split(' ').map((t) => { const [a, by] = t.split('+'), what = piece(a), seat = by && piece(by); return what && (seat ? `${what}+${seat}` : what); }).filter(Boolean).join(' ');
  return { key: row[0], name: row[1], wide: row[2], deep: row[3], windows: row[4], list };
}
