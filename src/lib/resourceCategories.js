// Shared Resource Bank category + rarity definitions.
// Adding a new category only requires extending RESOURCE_CATEGORIES here and
// (if it should count as an ingredient) INGREDIENT_CATEGORIES.

export const INGREDIENT_CATEGORY_LIST = [
  { key: 'grain', label: 'Grain', icon: '🌾' },
  { key: 'vegetable', label: 'Vegetables', icon: '🥕' },
  { key: 'fruit', label: 'Fruits', icon: '🍎' },
  { key: 'legume', label: 'Legumes', icon: '🫘' },
  { key: 'protein', label: 'Meat & Protein', icon: '🥩' },
  { key: 'seafood', label: 'Seafood', icon: '🐟' },
  { key: 'dairy', label: 'Dairy & Eggs', icon: '🧀' },
  { key: 'nut_seed', label: 'Nuts & Seeds', icon: '🌰' },
  { key: 'fungus', label: 'Mushrooms & Fungi', icon: '🍄' },
  { key: 'herb', label: 'Herbs', icon: '🌿' },
  { key: 'spice', label: 'Spices', icon: '🧂' },
  { key: 'oil_fat', label: 'Oils & Fats', icon: '🫒' },
  { key: 'sweetener', label: 'Sweeteners', icon: '🍯' },
  { key: 'alcoholic', label: 'Alcoholic Drinks', icon: '🍷' },
  { key: 'non_alcoholic', label: 'Non-Alcoholic Drinks', icon: '🍵' },
  { key: 'reagent', label: 'Magical Reagents', icon: '🔮' },
];

export const OTHER_CATEGORY_LIST = [
  { key: 'jewel', label: 'Jewel', icon: '💎' },
  { key: 'metal', label: 'Metal', icon: '⚒️' },
  { key: 'textile', label: 'Textile', icon: '🧵' },
  { key: 'fiber', label: 'Fiber', icon: '🧶' },
  { key: 'livestock', label: 'Livestock', icon: '🐄' },
  { key: 'timber', label: 'Timber', icon: '🪵' },
  { key: 'material', label: 'Material', icon: '📦' },
  { key: 'currency', label: 'Currency', icon: '🪙' },
];

export const RESOURCE_CATEGORIES = [...INGREDIENT_CATEGORY_LIST, ...OTHER_CATEGORY_LIST];

// Animal products (meat, fish, dairy and eggs, livestock, and leather, fur,
// wool, bone and the like) can say which species they come from.
const ANIMAL_CATEGORIES = ['protein', 'seafood', 'dairy', 'livestock'];
const ANIMAL_WORDS = /leather|hide|pelt|fur\b|furs|wool|fleece|bone|horn|antler|ivory|tusk|silk|scale|feather|down\b|tallow|lard|gelatin|egg|milk|cheese|butter|cream|meat|honey|wax|venom|shell|claw|fang|sinew/i;
export const isAnimalProduct = (g) => !g.species_entry_id && (
  ANIMAL_CATEGORIES.includes(g.category) || ANIMAL_WORDS.test(g.name || '') || !!g.source_species_id);

// Plant products (fruit, grain, herbs, timber, fiber, and bark, sap, resin
// and the like) can say which plant species they come from, too.
const PLANT_CATEGORIES = ['grain', 'vegetable', 'fruit', 'legume', 'nut_seed', 'fungus', 'herb', 'spice', 'sweetener', 'timber', 'fiber'];
const PLANT_WORDS = /bark|sap|resin|wood|timber|leaf|leaves|petal|flower|blossom|root|seed|pollen|thorn|fruit|berry|nut\b|nuts|herb|stalk|reed|cotton|flax|hemp|linen|oil/i;
export const isPlantProduct = (g) => !g.species_entry_id && (
  PLANT_CATEGORIES.includes(g.category) || PLANT_WORDS.test(g.name || ''));
export const isSpeciesProduct = (g) => isAnimalProduct(g) || isPlantProduct(g);

// Older resources used broader categories; map them onto the split ones.
const NON_ALCOHOLIC = /tea|coffee|juice|milk|water|cocoa|chocolate|broth|nectar|soda/i;
export function migratedCategory(g) {
  if (g.category === 'produce') return 'vegetable';
  if (g.category === 'beverage') return NON_ALCOHOLIC.test(g.name || '') ? 'non_alcoholic' : 'alcoholic';
  return null;
}

// The category a resource counts under, whether or not it has been moved to the finer ones yet.
export const categoryOf = (g) => migratedCategory(g) || g.category;

// User-made categories are stored as category 'custom' (older ones: 'custom_ingredient')
// plus the name in custom_category. Filters/selects address them as `custom:<name>`.
export const isUserCategory = (g) => (g.category === 'custom' || g.category === 'custom_ingredient') && !!g.custom_category;
export const userCategoryKey = (name) => `custom:${name}`;
export const matchesResourceCategory = (g, key) => key === 'all'
  || (key.startsWith('custom:') ? isUserCategory(g) && g.custom_category === key.slice(7) : categoryOf(g) === key);

// Display label, using the user's own name for custom categories.
export function categoryLabel(g) {
  if (isUserCategory(g)) return g.custom_category;
  if (g.category === 'custom' || g.category === 'custom_ingredient') return 'Uncategorized';
  return RESOURCE_CATEGORIES.find(c => c.key === g.category)?.label || g.category;
}

// "All" filter variant, prepended with an "All" pseudo-category.
export const FILTER_CATEGORIES = [
  { key: 'all', label: 'All', icon: '🌍' },
  ...RESOURCE_CATEGORIES,
];

// Categories that automatically classify a Resource as an ingredient.
export const INGREDIENT_CATEGORIES = INGREDIENT_CATEGORY_LIST.map(c => c.key);

export function isIngredientCategory(category) {
  return INGREDIENT_CATEGORIES.includes(category);
}

// Categories that default a Resource to the Material tag.
export const MATERIAL_CATEGORIES = ['jewel', 'metal', 'textile', 'fiber', 'timber', 'material', 'currency'];

export function isMaterialCategory(category) {
  return MATERIAL_CATEGORIES.includes(category);
}

// A resource's own tags win; the category only supplies the starting value.
export const resourceIsIngredient = (g) => g.isIngredient ?? isIngredientCategory(categoryOf(g));
export const resourceIsMaterial = (g) => g.isMaterial ?? isMaterialCategory(categoryOf(g));

export const parseTags = (raw) => {
  try { const v = JSON.parse(raw || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};

// What a copy of a resource takes with it to another planet or universe.
export const resourceCopy = (g) => ({
  name: g.name,
  category: categoryOf(g),
  custom_category: g.custom_category || '',
  subcategory: g.subcategory || '',
  description: g.description || '',
  base_value: g.base_value ?? 1,
  unit: g.unit || 'unit',
  rarity: g.rarity || 'common',
  icon: g.icon || '📦',
  image_url: g.image_url || '',
  isIngredient: resourceIsIngredient(g),
  isMaterial: resourceIsMaterial(g),
  tags: g.tags || '[]',
});
// (copies made before own categories were kept have none written down)
export const sameResource = (a, b) => a.name === b.name && categoryOf(a) === categoryOf(b) && (!a.custom_category || !b.custom_category || a.custom_category === b.custom_category);

export const RARITIES = [
  { key: 'common', label: 'Common', color: '#9ca3af' },
  { key: 'uncommon', label: 'Uncommon', color: '#4ade80' },
  { key: 'rare', label: 'Rare', color: '#60a5fa' },
  { key: 'very_rare', label: 'Very Rare', color: '#a78bfa' },
  { key: 'legendary', label: 'Legendary', color: '#fbbf24' },
];

export const RARITY_STYLES = {
  common: { bg: 'rgba(156,163,175,0.15)', text: '#9ca3af', label: 'Common' },
  uncommon: { bg: 'rgba(74,222,128,0.15)', text: '#4ade80', label: 'Uncommon' },
  rare: { bg: 'rgba(96,165,250,0.15)', text: '#60a5fa', label: 'Rare' },
  very_rare: { bg: 'rgba(167,139,250,0.15)', text: '#a78bfa', label: 'Very Rare' },
  legendary: { bg: 'rgba(251,191,36,0.15)', text: '#fbbf24', label: 'Legendary' },
};