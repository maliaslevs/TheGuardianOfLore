// Template structured fields for each lore category.
export const CATEGORY_DEFAULTS = {
  character: { Species: '', Race: '', Aliases: '', Sex: '', Pronouns: '', 'Parent(s)': '', 'Partner(s)': '', Career: '', Affiliations: '', Religion: '', Status: 'Alive', 'Birth Date': '', 'Death Date': '' },
  location: { Type: '', 'Founding Date': '', 'Fall Date': '', Continent: '', Region: '', Biome: '', Condition: '', Occupants: '', Climate: '', 'Primary Currency': '' },
  faction: { Type: '', Leader: '', Territory: '', Allegiance: '', 'Primary Currency': '' },
  artifact: { Type: '', Origin: '', Powers: '', Status: '' },
  event: { Date: '', Period: '', Era: '', Location: '', 'Key Figures': '', Outcome: '' },
  religion: { Deity: '', Domain: '', Followers: '', 'Sacred Texts': '', Practices: '' },
  deity: { Titles: '', Domain: '', Pantheon: '', Religions: '', Worshippers: '', Symbol: '', 'Sacred Sites': '', Status: '' },
  species: { 'Related Species': '' }, // plus the animal, plant or sentient fields below
  magic_system: {
    'Source / Origin': '',
    'Classification': '',
    'Power Source': '',
    'Governing Attribute': '',
    'Casting Method': '',
    'Disciplines / Schools': '',
    'Learning Tradition': '',
    'Accessibility': '',
    'Rarity': '',
    'Cost / Toll': '',
    'Limitations': '',
    'Cultural Status': '',
    'Regulation / Governance': '',
    'Tools / Focus': '',
    'Notable Abilities': '',
    'Weaknesses / Countermeasures': '',
    'Power Scale': '',
    'Origin History': '',
  },
  // A dish or drink. Its ingredients are kept in their own list (from the
  // planet's ingredient resources); the method is long text.
  recipe: { Course: '', Cuisine: '', Origin: '', Serves: '', 'Prep Time': '', 'Cook Time': '', Occasion: '', Method: JSON.stringify({ sections: [{ title: '', text: '' }] }) },
  // A spell or ritual: its components are kept in their own list (reagents and
  // other resources); the method or incantation is long text.
  spell: { 'Magic System': '', School: '', 'Casting Time': '', Duration: '', Range: '', Effect: '', 'Cost / Toll': '', Caster: '', 'Method / Incantation': JSON.stringify({ sections: [{ title: '', text: '' }] }) },
  // An illness, ordinary or magical, in people, animals or plants.
  illness: { Type: '', Symptoms: '', 'How It Spreads': '', Cause: '', Affects: '', 'Known Sufferers': '', 'Where It Is Found': '', Severity: '', Duration: '', Status: '', Cure: '', Treatment: '', Prevention: '', 'Course of the Illness': JSON.stringify({ sections: [{ title: '', text: '' }] }) },
  // A curse: what lies on someone or something until it is broken (the spell or ritual that lays it has a card of its own).
  curse: { Type: '', Effect: '', Afflicted: '', 'Signs of the Curse': '', 'Cast By': '', 'Laid Through': '', 'Reason for the Curse': '', Trigger: '', 'Passes To': '', Duration: '', Status: '', 'Magic System': '', 'Broken By': '', 'How It Is Broken': JSON.stringify({ sections: [{ title: '', text: '' }] }) },
  custom: {},
};

const blank = (keys) => Object.fromEntries(keys.map((k) => [k, '']));

// Species cards get fields for what they are: an animal, a plant, or a sentient people.
export const SPECIES_TEMPLATES = {
  animal: blank([
    'Type', 'Races', 'Related Species', 'Planet of Origin', 'Habitat', 'Native Range', 'Climate', 'Diet', 'Prey', 'Predators',
    'Behavior', 'Social Structure', 'Activity Cycle', 'Migration', 'Lifespan', 'Size', 'Weight', 'Appearance',
    'Reproduction', 'Gestation / Incubation', 'Offspring', 'Intelligence', 'Communication', 'Senses',
    'Special Abilities', 'Weaknesses', 'Danger Level', 'Domestication', 'Uses', 'Population', 'Rarity',
  ]),
  plant: blank([
    'Type', 'Varieties', 'Related Species', 'Planet of Origin', 'Habitat', 'Native Range', 'Climate', 'Soil', 'Sunlight', 'Water Needs',
    'Temperature Range', 'Growth Rate', 'Life Cycle', 'Lifespan', 'Mature Size', 'Appearance', 'Blooming Season',
    'Fruit / Seeds', 'Pollination', 'Propagation', 'Harvest Season', 'Cultivation', 'Uses', 'Toxicity',
    'Properties / Effects', 'Rarity',
  ]),
  sentient: blank([
    'Type', 'Races', 'Related Species', 'Planet of Origin', 'Homeland', 'Habitat', 'Climate', 'Diet', 'Lifespan', 'Size', 'Appearance',
    'Languages', 'Culture', 'Society / Government', 'Religion', 'Reproduction', 'Senses', 'Special Abilities',
    'Weaknesses', 'Population', 'Relations with Other Species', 'Notable Members',
  ]),
};
export const speciesKind = (subtype, sentient) => (subtype === 'plant' ? 'plant' : sentient ? 'sentient' : 'animal');

// Every template field for the category, with any existing values kept on top.
// For species pass { subtype, sentient }: empty fields left over from another
// kind of species (e.g. "Prey" on a plant) are dropped; filled ones are kept.
export function withTemplate(category, fields = {}, { subtype = 'animal', sentient = false } = {}) {
  const key = category === 'history' ? 'event' : category;
  let base = CATEGORY_DEFAULTS[key] || {};
  let own = fields;
  if (category === 'species') {
    const kind = speciesKind(subtype, sentient);
    base = { ...SPECIES_TEMPLATES[kind], ...base }; // template order first
    const others = new Set(Object.entries(SPECIES_TEMPLATES).filter(([k]) => k !== kind).flatMap(([, t]) => Object.keys(t)));
    own = Object.fromEntries(Object.entries(fields).filter(([k, v]) => !(others.has(k) && !(k in base) && !String(v ?? '').trim())));
  }
  return withoutTaxonomy(category, { ...base, ...own });
}

// Species cards no longer carry taxonomic classifications.
const TAXON_FIELDS = ['Kingdom', 'Phylum', 'Class', 'Order', 'Family', 'Genus', 'Species'];
export function withoutTaxonomy(category, fields = {}) {
  if (category !== 'species') return fields;
  return Object.fromEntries(Object.entries(fields).filter(([k]) => !TAXON_FIELDS.includes(k)));
}

// Built-in fields the person took off this card (kept on it as removed_fields).
// They stay off unless something is written in them again.
export const parseRemoved = (raw) => { try { const l = JSON.parse(raw || '[]'); return Array.isArray(l) ? l.map(String) : []; } catch { return []; } };
export const withoutRemoved = (fields, removed, stored = null) => (removed?.length
  ? Object.fromEntries(Object.entries(fields).filter(([k]) => !removed.includes(k) || (stored && k in stored)))
  : fields);

export const templateFieldsJson = (category, fields, opts) => JSON.stringify(withTemplate(category, fields, opts));