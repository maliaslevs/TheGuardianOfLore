export const DEFAULT_EVOLUTION_LEVELS = [
  {
    level: '0',
    name: 'Barren World',
    description: 'Planets of this Level have either very High or Low temperatures and atmospheric conditions and other conditions which makes the planet unsuitable for Humanoid life.',
    order_index: 0,
    color: '#64748B',
  },
  {
    level: '1',
    name: 'Primordial Life',
    description: 'The Planet is capable of supporting life and has life on it even though it is only bacteria and cells.',
    order_index: 1,
    color: '#14B8A6',
  },
  {
    level: '2',
    name: 'Wildlife Era',
    description: 'The Planet has non-civilized creatures living on it, Earth at the time of the Dinosaurs would be a Level 2 planet.',
    order_index: 2,
    color: '#22C55E',
  },
  {
    level: '3',
    name: 'Tribal Age',
    description: 'The Inhabitants of the planet are all in tribes.',
    order_index: 3,
    color: '#F59E0B',
  },
  {
    level: '4',
    name: 'Competing Factions',
    description: 'The Intelligent life on the planet is divided into hundreds of competing Factions occupying the various landmasses on the Planet.',
    order_index: 4,
    color: '#F97316',
  },
  {
    level: '5',
    name: 'Advancing Civilizations',
    description: 'Same as Level 4 but the Civilizations are starting to advance to more advanced forms of Technology, Earth in the 21st Century is a Level 5 planet.',
    order_index: 5,
    color: '#3B82F6',
  },
  {
    level: '6',
    name: 'Unified Planet',
    description: 'The Planet has united into one Faction normally as one species.',
    order_index: 6,
    color: '#6366F1',
  },
  {
    level: '7',
    name: 'Spacefaring',
    description: 'The Species is operating in space.',
    order_index: 7,
    color: '#8B5CF6',
  },
  {
    level: '8',
    name: 'Interplanetary Travel',
    description: 'The Species is able to travel to other planets through space with little error.',
    order_index: 8,
    color: '#A855F7',
  },
  {
    level: '9',
    name: 'Precise Interplanetary',
    description: 'The Species is able to travel to other planets without error.',
    order_index: 9,
    color: '#D946EF',
  },
  {
    level: '10',
    name: 'Colonial Expansion',
    description: 'The species has basic colonies on uninhabited planets.',
    order_index: 10,
    color: '#EC4899',
  },
  {
    level: '11',
    name: 'Terraforming',
    description: 'The Species has the ability to terraform planets.',
    order_index: 11,
    color: '#F43F5E',
  },
  {
    level: '12',
    name: 'Basic Time Travel',
    description: 'The Species have developed basic time travel technology.',
    order_index: 12,
    color: '#06B6D4',
  },
  {
    level: '13',
    name: 'Advanced Time Travel',
    description: 'The Species have developed advanced time travel technology.',
    order_index: 13,
    color: '#0EA5E9',
  },
  {
    level: '14',
    name: 'Technological Transmutation',
    description: 'The species can transform any matter with use of technology.',
    order_index: 14,
    color: '#10B981',
  },
  {
    level: '15',
    name: 'Personal Transmutation',
    description: 'The species can transform any matter by their own power as individuals.',
    order_index: 15,
    color: '#EAB308',
  },
  {
    level: 'X',
    name: 'Forbidden Territory',
    description: 'The Planet is considered forbidden territory under the Intergalactic Treaty 5/26/acorn. Travel there is forbidden and is severely punished.',
    order_index: 999,
    color: '#EF4444',
  },
];

export const FEATURE_UNLOCK_LEVELS = {
  map: 0,
  lore: 0,
  timeline: 0,
  taxonomy: 1,
  economy: 3,
};

// A level without a number ("X") is off the ladder: it holds nothing back.
export function getNumericLevel(levelStr) {
  const n = parseInt(levelStr, 10);
  return isNaN(n) ? Infinity : n;
}

// Why a tool that is switched on still can't be opened, in words ('' when it can).
export function lockedNote(feature, level) {
  if (isFeatureUnlocked(feature, level ? getNumericLevel(level.level) : 0)) return '';
  return `Unlocks at Level ${FEATURE_UNLOCK_LEVELS[feature]}. ${level ? `This planet is at Level ${level.level}.` : 'This planet has no civilization level yet.'}`;
}

export function isFeatureUnlocked(feature, numericLevel) {
  const required = FEATURE_UNLOCK_LEVELS[feature];
  if (required === undefined) return true;
  return numericLevel >= required;
}