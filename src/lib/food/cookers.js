import { cropOf } from './foods';

// What furniture has to do with food: 'cook' and 'pantry' open the kitchen, 'plant' can be gathered from.
// Any piece can be made to cook, under Decorate › Opens; of these it is what they usually do.
const COOK = new Set(['oven', 'smart_kitchen', 'food_maker', 'campfire', 'great_hearth', 'vent_stove', 'hangcauldron', 'firecauldron', 'range', 'breadoven']), STORE = new Set(['larder']), NAMED = /\b(stove|oven|cooker|kitchen range)\b/i;
export const KITCHEN = 'cook';
export const usuallyCooks = (it) => (it.k === 'plan' ? COOK.has(it.q) || STORE.has(it.q) : COOK.has(it.k) || ((it.k === 'model' || it.k === 'room') && NAMED.test(it.n || '')));
export function foodUse(it) {
  if (!it) return null; if (it.o === KITCHEN) return 'cook'; if (it.o !== undefined || it.lo || it.go) return null; if (it.k === 'plan' && STORE.has(it.q)) return 'pantry'; if (usuallyCooks(it)) return 'cook'; return cropOf(it) ? 'plant' : null;
}
