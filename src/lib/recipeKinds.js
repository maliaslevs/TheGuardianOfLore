export const RECIPE_KINDS = [
  { key: 'meal', label: 'Meal', icon: '🍲', group: 'food' },
  { key: 'drink', label: 'Drink', icon: '🍹', group: 'food' },
  { key: 'dessert', label: 'Dessert', icon: '🍰', group: 'food' },
  { key: 'preserve', label: 'Preserve', icon: '🫙', group: 'food' },
  { key: 'potion', label: 'Potion', icon: '🧪', group: 'magic' },
  { key: 'spell', label: 'Spell', icon: '✨', group: 'magic' },
  { key: 'ritual', label: 'Ritual', icon: '🕯️', group: 'magic' },
  { key: 'enchantment', label: 'Enchantment', icon: '🔮', group: 'magic' },
  { key: 'alchemy', label: 'Alchemy', icon: '⚗️', group: 'magic' },
];

export const DIFFICULTIES = [
  { key: 'easy', label: 'Easy', color: '#4ade80' },
  { key: 'moderate', label: 'Moderate', color: '#60a5fa' },
  { key: 'hard', label: 'Hard', color: '#a78bfa' },
  { key: 'master', label: 'Master', color: '#fbbf24' },
];

export const kindsFor = (group) => RECIPE_KINDS.filter((k) => k.group === group);
export const kindInfo = (key) => RECIPE_KINDS.find((k) => k.key === key) || RECIPE_KINDS[0];

export const parseIngredients = (raw) => {
  try { const v = JSON.parse(raw || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};

// Fields a template carries over; world-specific ones (name, settlement) are left out.
export const TEMPLATE_FIELDS = ['kind', 'icon', 'difficulty', 'prep_time', 'yield_amount', 'description', 'instructions', 'effects', 'notes'];