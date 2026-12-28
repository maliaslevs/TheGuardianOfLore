import { base44 } from '@/api/base44Client';
import { lookOf, untouched } from '@/lib/sea/cards';
import { isIngredientCategory, isMaterialCategory } from '@/lib/resourceCategories';

// Every species in the world's Lore Library gets a resource in the Resource Bank.
// Returns true when new resources were added.
export async function syncSpeciesResources(worldId) {
  const [world, species, goods] = await Promise.all([
    base44.entities.World.get(worldId),
    base44.entities.LoreEntry.filter({ world_id: worldId, category: 'species' }),
    base44.entities.TradeGood.filter({ world_id: worldId }),
  ]);
  const linked = new Set(goods.map(g => g.species_entry_id).filter(Boolean));
  const missing = species.filter(s => !linked.has(s.id) && !untouched(s)); // (the sea creatures a planet came with are goods once somebody has done something with them)
  if (!missing.length) return false;
  await base44.entities.TradeGood.bulkCreate(missing.map(s => {
    const plant = s.species_subtype === 'plant';
    const swims = !!lookOf(s)?.swims && !plant && !s.is_sentient, category = plant ? 'vegetable' : swims ? 'seafood' : 'livestock';
    return {
      universe_id: world.universe_id, world_id: worldId, species_entry_id: s.id,
      name: s.title, category, icon: plant ? '🌿' : swims ? '🐟' : '🐾',
      subcategory: s.is_sentient ? 'Sentient species' : (plant ? 'Flora' : 'Fauna'),
      is_custom: false, isIngredient: isIngredientCategory(category), isMaterial: isMaterialCategory(category),
    };
  }));
  return true;
}