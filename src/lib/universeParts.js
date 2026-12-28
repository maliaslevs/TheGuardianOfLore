// Everything a universe is made of, used to copy one and to delete one. In an
// order where most things come after what they point at. u: found by its
// universe · w: by its planets · { parent, key }: by the records it belongs to.
// (A new entity that belongs to a universe goes in this list. DocumentPart isn't
// here: the pieces of long documents go with their documents, see longText.js.)
export const UNIVERSE_PARTS = [
  ['Galaxy', 'u'], ['SolarSystem', 'u'], ['Era', 'uw'], ['EvolutionLevel', 'u'], ['World', 'u'], ['Calendar', 'uw'], ['Biome', 'u'], ['Taxon', 'uw'],
  ['Language', 'uw'], ['WritingSystem', 'uw'], ['LoreEntry', 'uw'], ['WorldMap', 'w'], ['TimelineEvent', 'uw'], ['MapPin', 'w'], ['Territory', 'w'], ['River', 'uw'],
  ['Road', 'w'], ['MapLabel', 'w'], ['MapEraLayer', 'w'], ['GlobeEraLayout', 'w'], ['Continent', 'uw'], ['TradeRoute', 'w'], ['TradeGood', 'uw'], ['TradePrice', 'uw'], ['Recipe', 'uw'],
  ['CareerGroup', 'uw'], ['Career', 'uw'], ['Affix', 'u'], ['Lexeme', { parent: 'Language', key: 'language_id' }], ['WritingCharacter', { parent: 'WritingSystem', key: 'writing_system_id' }], ['ConlangFont', { parent: 'WritingSystem', key: 'writing_system_id' }],
  ['CelestialSnapshot', 'u'], ['DocumentFolder', 'uw'], ['Document', 'uw'], ['DocumentLink', 'uw'], ['BookSeries', 'u'], ['Mislead', 'u'], ['MediaAsset', 'uw'], ['Board', 'uw'], ['FamilyBoard', 'uw'], ['FamilyBoardCard', 'uw'], ['FamilyBoardLink', 'u'],
  ['TimelineStoryline', 'uw'], ['TimelineBoardCard', 'uw'], ['TimelineBoardLink', 'u'], ['TimelineView', 'u'], ['WorldTemplate', 'u'], ['MapTemplate', 'u'], ['GalaxyTemplate', 'u'],
];
