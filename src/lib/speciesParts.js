// The parts a plant or animal can be cut into, each sold as its own resource
// with its own category, unit, price and uses. `value` is a starting price
// relative to 1; everything stays editable before the resources are made.

export const ANIMAL_PARTS = [
  { part: 'Meat', category: 'protein', unit: 'lb', icon: '🥩', value: 2, uses: 'Food' },
  { part: 'Organs', category: 'protein', unit: 'lb', icon: '🫀', value: 1, uses: 'Food, medicine' },
  { part: 'Fat', category: 'oil_fat', unit: 'lb', icon: '🧈', value: 1, uses: 'Cooking, tallow, candles, soap' },
  { part: 'Milk', category: 'dairy', unit: 'gallon', icon: '🥛', value: 1, uses: 'Drink, cheese, butter' },
  { part: 'Eggs', category: 'dairy', unit: 'dozen', icon: '🥚', value: 1.5, uses: 'Food, baking' },
  { part: 'Hide', category: 'material', unit: 'hide', icon: '🟫', value: 4, uses: 'Leather, armor, tents, bags' },
  { part: 'Fur', category: 'textile', unit: 'pelt', icon: '🦊', value: 6, uses: 'Clothing, trim, bedding' },
  { part: 'Wool', category: 'fiber', unit: 'lb', icon: '🧶', value: 3, uses: 'Yarn, cloth, felt' },
  { part: 'Feathers', category: 'material', unit: 'bundle', icon: '🪶', value: 2, uses: 'Fletching, quills, bedding, decoration' },
  { part: 'Bone', category: 'material', unit: 'lb', icon: '🦴', value: 1, uses: 'Tools, carving, glue, broth' },
  { part: 'Horn', category: 'material', unit: 'piece', icon: '📯', value: 5, uses: 'Bows, cups, carving, instruments' },
  { part: 'Teeth & Tusks', category: 'material', unit: 'piece', icon: '🦷', value: 8, uses: 'Ivory carving, jewelry, trophies' },
  { part: 'Scales', category: 'material', unit: 'lb', icon: '🐉', value: 6, uses: 'Armor, decoration' },
  { part: 'Shell', category: 'material', unit: 'piece', icon: '🐚', value: 3, uses: 'Containers, inlay, armor' },
  { part: 'Sinew', category: 'fiber', unit: 'bundle', icon: '🧵', value: 2, uses: 'Bowstrings, sewing, binding' },
  { part: 'Blood', category: 'reagent', unit: 'vial', icon: '🩸', value: 3, uses: 'Rituals, potions, dye' },
  { part: 'Venom', category: 'reagent', unit: 'vial', icon: '🧪', value: 15, uses: 'Poisons, antidotes, medicine' },
];

export const PLANT_PARTS = [
  { part: 'Fruit', category: 'fruit', unit: 'lb', icon: '🍎', value: 1, uses: 'Food, preserves, wine' },
  { part: 'Seeds', category: 'nut_seed', unit: 'lb', icon: '🌰', value: 2, uses: 'Food, planting, oil' },
  { part: 'Grain', category: 'grain', unit: 'bushel', icon: '🌾', value: 2, uses: 'Flour, bread, brewing, fodder' },
  { part: 'Leaves', category: 'herb', unit: 'bundle', icon: '🍃', value: 1, uses: 'Tea, seasoning, medicine' },
  { part: 'Flowers', category: 'herb', unit: 'bundle', icon: '🌸', value: 2, uses: 'Perfume, dye, tea, decoration' },
  { part: 'Roots', category: 'vegetable', unit: 'lb', icon: '🥕', value: 1, uses: 'Food, medicine, dye' },
  { part: 'Stalks', category: 'vegetable', unit: 'lb', icon: '🌱', value: 0.5, uses: 'Food, fodder, thatch' },
  { part: 'Spice', category: 'spice', unit: 'oz', icon: '🧂', value: 8, uses: 'Seasoning, preserving, trade' },
  { part: 'Oil', category: 'oil_fat', unit: 'pint', icon: '🫒', value: 4, uses: 'Cooking, lamps, ointments' },
  { part: 'Sap', category: 'sweetener', unit: 'gallon', icon: '🍯', value: 3, uses: 'Syrup, sugar, brewing' },
  { part: 'Resin', category: 'material', unit: 'lb', icon: '🟠', value: 5, uses: 'Incense, varnish, glue, sealing' },
  { part: 'Bark', category: 'material', unit: 'lb', icon: '🪵', value: 1, uses: 'Tanning, medicine, roofing' },
  { part: 'Wood', category: 'timber', unit: 'board foot', icon: '🪵', value: 3, uses: 'Building, furniture, tools, fuel' },
  { part: 'Fiber', category: 'fiber', unit: 'lb', icon: '🧶', value: 2, uses: 'Rope, linen, baskets, paper' },
  { part: 'Thorns', category: 'material', unit: 'bundle', icon: '🌵', value: 0.5, uses: 'Needles, fencing, traps' },
  { part: 'Pollen', category: 'reagent', unit: 'vial', icon: '✨', value: 6, uses: 'Potions, rituals, dye' },
];

export const partsFor = (entry) => (entry?.species_subtype === 'plant' ? PLANT_PARTS : ANIMAL_PARTS);
