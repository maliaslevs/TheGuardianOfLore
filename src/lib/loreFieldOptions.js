import { BIOMES } from '@/lib/noise';
import { BUILTIN_BIOMES } from '@/lib/biomes';
// Which structured lore fields get a searchable dropdown, and where their options come from.
// `from` = lore categories whose entry titles become options; `presets` = fixed suggestions.
// Every dropdown also accepts typed custom values. Multi values are stored as "a, b, c".

const STATUS_CHARACTER = ['Alive', 'Deceased', 'Missing', 'Unknown', 'Undead', 'Ascended', 'Imprisoned', 'Exiled'];
const STATUS_ARTIFACT = ['Intact', 'Damaged', 'Destroyed', 'Lost', 'Hidden', 'Sealed', 'Unknown'];
const LEVELS = ['Very Low', 'Low', 'Moderate', 'High', 'Very High', 'Absolute'];

const SHARED = {
  Species: { multi: true, from: ['species'] },
  Affiliations: { multi: true, from: ['faction', 'religion'] },
  Allegiance: { multi: true, from: ['faction'] },
  Leader: { multi: true, from: ['character'] },
  'Key Figures': { multi: true, from: ['character'] },
  Occupants: { multi: true, from: ['species', 'faction'] },
  Followers: { multi: true, from: ['faction', 'species'] },
  Deity: { multi: true, from: ['deity'] },
  Religion: { multi: true, from: ['religion'] },
  Religions: { multi: true, from: ['religion'] },
  Faith: { multi: true, from: ['religion'] },
  'Sacred Texts': { multi: true, from: ['artifact'], type: 'Sacred Text' },
  Territory: { multi: true, from: ['location'] },
  Region: { multi: false, from: ['location'] },
  Location: { multi: true, from: ['location'] },
  Climate: { multi: true, presets: ['Tropical', 'Arid', 'Semi-arid', 'Temperate', 'Mediterranean', 'Continental', 'Oceanic', 'Subarctic', 'Polar', 'Alpine', 'Magical / Unnatural'] },
  Condition: { multi: false, presets: ['Thriving', 'Prosperous', 'Stable', 'Declining', 'Besieged', 'Ruined', 'Abandoned', 'Destroyed'] },
  'Disciplines / Schools': { multi: true, presets: ['Elemental', 'Divination', 'Necromancy', 'Illusion', 'Healing', 'Conjuration', 'Enchantment', 'Transmutation', 'Abjuration'] },
  Classification: { multi: true, presets: ['Arcane', 'Divine', 'Natural', 'Psionic', 'Elemental', 'Blood', 'Ritual', 'Innate', 'Technological'] },
  Accessibility: { multi: false, presets: ['Universal', 'Common', 'Restricted', 'Bloodline Only', 'Chosen Few', 'Forbidden'] },
  Rarity: { multi: false, presets: ['Common', 'Uncommon', 'Rare', 'Very Rare', 'Legendary', 'Unique'] },
  'Power Scale': { multi: false, presets: LEVELS },
  'Casting Method': { multi: true, presets: ['Verbal', 'Somatic', 'Material', 'Written / Runic', 'Song', 'Dance', 'Willpower', 'Ritual'] },
  'Cultural Status': { multi: false, presets: ['Revered', 'Accepted', 'Tolerated', 'Feared', 'Persecuted', 'Outlawed', 'Unknown'] },
};

const BY_CATEGORY = {
  character: {
    Status: { multi: false, presets: STATUS_CHARACTER },
    // Options come from the Races set on the character's chosen species.
    Race: { multi: true, speciesRaces: true },
    Aliases: { multi: true, presets: [] },
    'Parent(s)': { multi: true, from: ['character'] },
    'Partner(s)': { multi: true, from: ['character'] },
    Sex: { multi: false, presets: ['Male', 'Female', 'Hermaphrodite', 'Intersex', 'Sequential Hermaphrodite', 'Asexual (Sexless / Neuter)', 'Parthenogenetic', 'Mutable / Shapeshifting', 'Unknown'] },
    // The character's jobs: careers from the Resource Banks.
    Career: { multi: true, from: ['career'] },
    Pronouns: { multi: true, presets: ['He/Him', 'She/Her', 'They/Them', 'It/Its', 'Xe/Xem', 'Ze/Zir', 'Fae/Faer', 'Any Pronouns', 'No Pronouns (Name Only)'] },
  },
  location: {
    // Landmasses from the Map Studio that exist in the card's era (from its Founding Date).
    Continent: { multi: false, landmasses: true },
    // Kingdoms / territories on the chosen continent in that era.
    Region: { multi: false, regions: true },
    // Filled from the map where the card is pinned; built-in biome names as suggestions.
    // Ocean depths plus every paintable land biome.
    Biome: { multi: false, presets: [...new Set([...Object.values(BIOMES).map((b) => b.name), ...BUILTIN_BIOMES.map((b) => b.name)])] },
    // The currency the place pays in: one of the economy's currencies.
    'Primary Currency': { multi: false, from: ['currency'] },
    Type: { multi: false, presets: ['Empire', 'Kingdom', 'Duchy', 'Province', 'Region', 'City', 'Town', 'Village', 'Hamlet', 'Fortress', 'Castle', 'Outpost', 'Port', 'Temple', 'Ruins', 'Landmark', 'Wilderness', 'Dungeon'] },
  },
  event: {
    Period: { multi: false, presets: ['Ancient', 'Classical', 'Medieval', 'Modern', 'Future', 'Mythic'] },
    Outcome: { multi: true, presets: ['Victory', 'Defeat', 'Stalemate', 'Treaty', 'Founding', 'Collapse', 'Discovery', 'Catastrophe'] },
  },
  religion: {
    Domain: { multi: true, presets: ['War', 'Death', 'Life', 'Love', 'Wisdom', 'Sea', 'Sky', 'Sun', 'Moon', 'Harvest', 'Nature', 'Order', 'Chaos'] },
    Practices: { multi: true, presets: ['Prayer', 'Sacrifice', 'Pilgrimage', 'Fasting', 'Meditation', 'Festivals', 'Rites of Passage'] },
  },
  faction: {
    'Primary Currency': { multi: false, from: ['currency'] },
    Type: { multi: true, presets: ['Kingdom', 'Empire', 'Republic', 'Guild', 'Order', 'Cult', 'Clan', 'Tribe', 'Company', 'Alliance', 'Rebellion'] } },
  artifact: {
    Status: { multi: false, presets: STATUS_ARTIFACT },
    Type: { multi: true, presets: ['Weapon', 'Armor', 'Jewelry', 'Relic', 'Tome', 'Sacred Text', 'Tool', 'Vessel', 'Instrument', 'Crown / Regalia'] },
    Origin: { multi: false, from: ['location'] },
    Powers: { multi: true, presets: [] },
  },
  species: { 'Planet of Origin': { multi: false, from: ['planet'] }, Races: { multi: true, presets: [] }, Varieties: { multi: true, presets: [] }, 'Related Species': { multi: true, from: ['species'] }, Languages: { multi: true, from: ['language'] } },
  history: { 'Key Figures': SHARED['Key Figures'] },
  deity: {
    Titles: { multi: true, presets: [] },
    Domain: { multi: true, presets: ['War', 'Death', 'Life', 'Love', 'Wisdom', 'Sea', 'Sky', 'Sun', 'Moon', 'Harvest', 'Fire', 'Storms', 'Trickery', 'Justice', 'Forge', 'Nature', 'Chaos', 'Order'] },
    Pantheon: { multi: true, from: ['religion'] },
    Religions: { multi: true, from: ['religion'] },
    Worshippers: { multi: true, from: ['faction', 'species', 'character'] },
    'Sacred Sites': { multi: true, from: ['location'] },
    Status: { multi: false, presets: ['Active', 'Dormant', 'Slain', 'Forgotten', 'Imprisoned', 'Ascended', 'Unknown'] },
  },
  spell: {
    'Magic System': { multi: false, from: ['magic_system'] },
    School: { multi: true, presets: ['Elemental', 'Divination', 'Necromancy', 'Illusion', 'Healing', 'Conjuration', 'Enchantment', 'Transmutation', 'Abjuration', 'Blood', 'Nature', 'Celestial', 'Shadow'] },
    'Casting Time': { multi: false, presets: ['Instant', 'A few words', 'A minute', 'Ten minutes', 'An hour', 'A night', 'A full moon cycle', 'Days', 'Years'] },
    Duration: { multi: false, presets: ['Instant', 'Minutes', 'Hours', 'A day', 'Until dawn', 'Until broken', 'Permanent'] },
    Range: { multi: false, presets: ['Self', 'Touch', 'Sight', 'A room', 'A village', 'A kingdom', 'Anywhere'] },
    'Cost / Toll': { multi: true, presets: ['Stamina', 'Blood', 'Memories', 'Years of life', 'A sacrifice', 'A promise', 'Mana', 'Nothing'] },
    Caster: { multi: true, from: ['character', 'faction', 'religion', 'species'] },
  },
  illness: {
    Type: { multi: true, presets: ['Infection', 'Plague', 'Fungal', 'Parasitic', 'Poisoning', 'Hereditary', 'Chronic', 'Wound Sickness', 'Deficiency', 'Of the Mind', 'Magical', 'Divine', 'Unknown'] },
    Symptoms: { multi: true, presets: ['Fever', 'Chills', 'Cough', 'Trouble Breathing', 'Rash', 'Sores', 'Growths', 'Swelling', 'Pain', 'Weakness', 'Exhaustion', 'Nausea', 'Bleeding', 'Numbness', 'Paralysis', 'Blindness', 'Confusion', 'Memory Loss', 'Hallucinations', 'Sleeplessness', 'Endless Sleep', 'Changing Shape', 'Loss of Magic'] },
    'How It Spreads': { multi: true, presets: ['Does not spread', 'Air', 'Touch', 'Water', 'Food', 'Blood', 'Bites', 'Insects', 'Animals', 'Spores', 'Wounds', 'From parent to child', 'Magic', 'Dreams', 'Unknown'] },
    Cause: { multi: true, from: ['species', 'curse', 'spell', 'artifact', 'deity', 'location', 'event'] },
    Affects: { multi: true, from: ['species'] },
    'Known Sufferers': { multi: true, from: ['character'] },
    'Where It Is Found': { multi: true, from: ['location'] },
    Severity: { multi: false, presets: ['Harmless', 'Mild', 'Moderate', 'Severe', 'Often Deadly', 'Always Deadly', 'Varies'] },
    Duration: { multi: false, presets: ['Hours', 'Days', 'Weeks', 'Months', 'Years', 'Comes and goes', 'Until cured', 'Lifelong'] },
    Status: { multi: false, presets: ['Common', 'Rare', 'Seasonal', 'Spreading', 'Contained', 'Dormant', 'Wiped Out', 'Unknown'] },
    Cure: { multi: true, from: ['species', 'recipe', 'spell', 'artifact', 'character', 'deity'] },
  },
  curse: {
    Type: { multi: true, presets: ['On a Person', 'On a Bloodline', 'On an Object', 'On a Place', 'On a People', 'Transformation', 'Misfortune', 'Sickness', 'Madness', 'Binding', 'Undeath', 'Immortality'] },
    Afflicted: { multi: true, from: ['character', 'location', 'artifact', 'faction', 'species'] },
    'Cast By': { multi: true, from: ['character', 'deity', 'faction', 'religion', 'species'] },
    'Laid Through': { multi: true, from: ['spell', 'artifact', 'event', 'location'] },
    'Passes To': { multi: true, presets: ['No one else', 'The firstborn', 'Every descendant', 'The next owner', 'Anyone who touches it', 'Anyone who enters', 'Loved ones', 'Whoever kills the cursed'] },
    Duration: { multi: false, presets: ['A day', 'A year and a day', 'A lifetime', 'Generations', 'Until broken', 'Forever'] },
    Status: { multi: false, presets: ['Active', 'Dormant', 'Weakening', 'Broken', 'Passed On', 'Unknown'] },
    'Magic System': { multi: false, from: ['magic_system'] },
    'Broken By': { multi: true, from: ['spell', 'artifact', 'character', 'deity', 'species', 'location'] },
  },
  recipe: {
    Course: { multi: true, presets: ['Breakfast', 'Starter', 'Soup', 'Main course', 'Side dish', 'Bread', 'Dessert', 'Snack', 'Drink', 'Preserve', 'Sauce', 'Feast dish', 'Travel ration'] },
    Origin: { multi: true, from: ['location', 'faction'] },
    Occasion: { multi: true, presets: ['Everyday', 'Festival', 'Feast', 'Wedding', 'Funeral', 'Religious rite', 'Harvest', 'Winter', 'Travel', 'Royal table', 'Street food'] },
  },
};

// Species fields that depend on the kind of species (animal, plant or sentient).
const BIOME_NAMES = Object.values(BIOMES).map((b) => b.name);
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter', 'Year-round', 'Never'];
const SPECIES_COMMON = {
  Habitat: { multi: true, presets: BIOME_NAMES },
  'Native Range': { multi: true, from: ['location'] },
  Population: { multi: false, presets: ['Thriving', 'Stable', 'Declining', 'Endangered', 'Critically Endangered', 'Extinct in the Wild', 'Extinct', 'Unknown'] },
  Reproduction: { multi: true, presets: ['Live Birth', 'Eggs', 'Spawning', 'Budding', 'Spores', 'Seeds', 'Asexual', 'Magical'] },
  Senses: { multi: true, presets: ['Keen Sight', 'Night Vision', 'Keen Hearing', 'Keen Smell', 'Echolocation', 'Tremorsense', 'Heat Sense', 'Magic Sense', 'Telepathy', 'Blind'] },
};
const SPECIES_BY_KIND = {
  animal: {
    ...SPECIES_COMMON,
    Type: { multi: true, presets: ['Mammal', 'Bird', 'Reptile', 'Amphibian', 'Fish', 'Insect', 'Arachnid', 'Crustacean', 'Mollusc', 'Jellyfish', 'Echinoderm', 'Worm', 'Dragon', 'Beast', 'Magical Beast', 'Elemental', 'Undead', 'Construct', 'Aberration'] },
    Diet: { multi: true, presets: ['Herbivore', 'Carnivore', 'Omnivore', 'Insectivore', 'Piscivore', 'Scavenger', 'Filter Feeder', 'Nectarivore', 'Frugivore', 'Blood-drinker', 'Magical Energy'] },
    Prey: { multi: true, from: ['species'] },
    Predators: { multi: true, from: ['species'] },
    'Social Structure': { multi: false, presets: ['Solitary', 'Pairs', 'Family Group', 'Pack', 'Herd', 'Flock', 'School', 'Pride', 'Colony', 'Swarm / Hive', 'Tribe'] },
    'Activity Cycle': { multi: true, presets: ['Diurnal', 'Nocturnal', 'Crepuscular (dawn & dusk)', 'Cathemeral (any time)', 'Hibernates', 'Seasonal Dormancy'] },
    Migration: { multi: false, presets: ['None', 'Seasonal', 'Nomadic', 'Irregular'] },
    Intelligence: { multi: false, presets: ['Mindless', 'Instinctive', 'Animal', 'Clever', 'Near-sapient', 'Sapient'] },
    'Danger Level': { multi: false, presets: ['Harmless', 'Low', 'Moderate', 'High', 'Deadly', 'Catastrophic'] },
    Domestication: { multi: false, presets: ['Wild', 'Tamable', 'Semi-domesticated', 'Domesticated', 'Untamable'] },
    Uses: { multi: true, presets: ['Food', 'Mount', 'Labor', 'Companion', 'Guard', 'Hunting', 'Leather / Hide', 'Wool / Fur', 'Feathers', 'Bone / Horn', 'Medicine', 'Alchemy', 'Magic'] },
  },
  plant: {
    ...SPECIES_COMMON,
    Type: { multi: true, presets: ['Tree', 'Shrub', 'Herb', 'Grass', 'Flower', 'Vine / Climber', 'Fern', 'Moss', 'Cactus / Succulent', 'Aquatic Plant', 'Fungus', 'Algae', 'Carnivorous Plant', 'Magical Plant'] },
    Soil: { multi: true, presets: ['Loam', 'Clay', 'Sand', 'Silt', 'Peat', 'Chalky / Alkaline', 'Acidic', 'Rocky', 'Volcanic', 'Waterlogged', 'Any'] },
    Sunlight: { multi: false, presets: ['Full Sun', 'Partial Sun', 'Partial Shade', 'Full Shade', 'Darkness', 'Moonlight Only', 'Magical Light'] },
    'Water Needs': { multi: false, presets: ['Very Low (drought-tolerant)', 'Low', 'Moderate', 'High', 'Aquatic / Submerged'] },
    'Growth Rate': { multi: false, presets: ['Very Slow', 'Slow', 'Moderate', 'Fast', 'Very Fast'] },
    'Life Cycle': { multi: true, presets: ['Annual', 'Biennial', 'Perennial', 'Ephemeral', 'Evergreen', 'Deciduous'] },
    'Blooming Season': { multi: true, presets: SEASONS },
    'Harvest Season': { multi: true, presets: SEASONS },
    Pollination: { multi: true, presets: ['Wind', 'Insects', 'Birds', 'Bats', 'Water', 'Self-pollinating', 'Magical', 'None'] },
    Propagation: { multi: true, presets: ['Seeds', 'Spores', 'Cuttings', 'Runners', 'Bulbs / Tubers', 'Grafting', 'Division', 'Magical'] },
    Cultivation: { multi: false, presets: ['Wild Only', 'Wild & Cultivated', 'Cultivated', 'Cultivated Only (no wild form)'] },
    Uses: { multi: true, presets: ['Food', 'Medicine', 'Spice / Herb', 'Tea / Drink', 'Timber', 'Fiber / Cloth', 'Dye', 'Poison', 'Alchemy', 'Magic', 'Fuel', 'Decoration'] },
    Toxicity: { multi: false, presets: ['Edible', 'Edible when Prepared', 'Mildly Toxic', 'Toxic', 'Deadly', 'Toxic to Animals Only', 'Unknown'] },
  },
  sentient: {
    ...SPECIES_COMMON,
    Type: { multi: true, presets: ['Humanoid', 'Beastfolk', 'Fae', 'Giant', 'Dragonkin', 'Elemental', 'Celestial', 'Fiend', 'Undead', 'Construct', 'Aquatic', 'Plantfolk'] },
    Homeland: { multi: true, from: ['location'] },
    Diet: { multi: true, presets: ['Omnivore', 'Herbivore', 'Carnivore', 'Photosynthetic', 'Magical Energy', 'Blood-drinker'] },
    'Society / Government': { multi: true, presets: ['Tribal', 'Clans', 'Monarchy', 'Empire', 'Republic', 'Council', 'Theocracy', 'Nomadic', 'Hive Mind', 'Anarchic'] },
    Religion: { multi: true, from: ['religion', 'deity'] },
    'Notable Members': { multi: true, from: ['character'] },
  },
};

// `speciesKind` ('animal' | 'plant' | 'sentient') picks the species field options.
export function getFieldConfig(category, field, speciesKind = null) {
  if (category === 'species' && speciesKind && SPECIES_BY_KIND[speciesKind]?.[field]) return SPECIES_BY_KIND[speciesKind][field];
  return BY_CATEGORY[category]?.[field] || SHARED[field] || null;
}

export const splitValues = (v) => (v || '').split(',').map(s => s.trim()).filter(Boolean);

// Does this entry fit the field's source? Fields with a `type` only take entries whose Type includes it.
// A source can be a category ('location'), or 'custom:<name>' for one of
// your own categories.
export const inLoreCategory = (key, entry) => (key.startsWith('custom:')
  ? entry.category === 'custom' && (entry.custom_category || '').trim() === key.slice(7)
  : entry.category === key || (key === 'event' && entry.category === 'history'));
export function matchesFieldSource(cfg, entry) {
  if (!(cfg.from || []).some((k) => inLoreCategory(k, entry))) return false;
  if (!cfg.type) return true;
  let fields = {};
  try { fields = JSON.parse(entry.structured_fields || '{}'); } catch { /* ignore */ }
  return splitValues(fields.Type).some(t => t.toLowerCase() === cfg.type.toLowerCase());
}
export const joinValues = (arr) => arr.join(', ');