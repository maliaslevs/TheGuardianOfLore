// The kinds of lore card, as offered in the card editor, and what to call
// several of each ("your locations").
export const LORE_CARD_CATEGORIES = [
  { value: 'character', label: 'Character & People' },
  { value: 'location', label: 'Location & Places' },
  { value: 'faction', label: 'Faction / Order / Nation' },
  { value: 'artifact', label: 'Artifact & Object' },
  { value: 'event', label: 'History & Events' },
  { value: 'religion', label: 'Religion & Faith' },
  { value: 'deity', label: 'Deity & Divine Being' },
  { value: 'species', label: 'Species & Flora/Fauna' },
  { value: 'magic_system', label: 'Magic System' },
  { value: 'recipe', label: 'Food Recipe' },
  { value: 'spell', label: 'Spell / Ritual Recipe' },
  { value: 'illness', label: 'Illness & Disease' },
  { value: 'curse', label: 'Curse' },
];

// The same kinds as filters above a list of cards, several of each.
export const LORE_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'character', label: 'Characters' },
  { value: 'location', label: 'Locations' },
  { value: 'faction', label: 'Factions' },
  { value: 'artifact', label: 'Artifacts' },
  { value: 'event', label: 'History & Events' },
  { value: 'religion', label: 'Religion' },
  { value: 'deity', label: 'Deities' },
  { value: 'species', label: 'Species' },
  { value: 'magic_system', label: 'Magic Systems' },
  { value: 'recipe', label: 'Food Recipes' },
  { value: 'spell', label: 'Spell & Ritual Recipes' },
  { value: 'illness', label: 'Illnesses' },
  { value: 'curse', label: 'Curses' },
];

// Not a kind of lore card: a field drawing from 'planet' lists the planets
// (and moons and other worlds) of the universe.
export const PLANET_SOURCE = { value: 'planet', label: 'Planets (this universe)' };
// Nor is 'language': a field drawing from it lists the universe's languages.
export const LANGUAGE_SOURCE = { value: 'language', label: 'Languages (this universe)' };
// Nor is 'trade': a field drawing from it lists the economy's trade products.
export const TRADE_SOURCE = { value: 'trade', label: 'Trade products (the economy)' };
// And 'currency': the economy's currencies (trade products in the Currency category).
export const CURRENCY_SOURCE = { value: 'currency', label: 'Currencies (the economy)' };
// And 'career': the careers in the Resource Banks (Careers tab).
export const CAREER_SOURCE = { value: 'career', label: 'Careers (the economy)' };

export const CATEGORY_PLURALS = { planet: 'planets', character: 'characters', location: 'locations', faction: 'factions', artifact: 'artifacts', event: 'events', religion: 'religions', deity: 'deities', species: 'species', magic_system: 'magic systems', recipe: 'recipes', spell: 'spells', illness: 'illnesses', curse: 'curses', language: 'languages', trade: 'trade products', currency: 'currencies', career: 'careers' };

// "locations", or a category of your own by its name ('custom:Ships' → "Ships").
export const sourceName = (key) => (key?.startsWith('custom:') ? key.slice(7) : CATEGORY_PLURALS[key] || key);
export const sourceNames = (keys = []) => keys.map(sourceName).join(' and ');
