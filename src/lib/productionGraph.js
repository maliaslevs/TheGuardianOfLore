import { parseIngredients, kindInfo } from '@/lib/recipeKinds';
import { resourceIsMaterial } from '@/lib/resourceCategories';

// Builds input → output links from recipes. Ingredients link to a resource by
// id, or by name when they were typed freely; unknown names become loose nodes.
export function buildProductionGraph(recipes, goods) {
  const byId = new Map(goods.map(g => [g.id, g]));
  const byName = new Map(goods.map(g => [(g.name || '').toLowerCase(), g]));
  const inputs = new Map();
  const outputs = [];
  const links = [];

  for (const r of recipes) {
    const ings = parseIngredients(r.ingredients).filter(i => i.name?.trim());
    if (ings.length === 0) continue;
    const kind = kindInfo(r.kind);
    outputs.push({ id: r.id, name: r.name, icon: r.icon || kind.icon, sub: kind.label, group: kind.group });
    for (const ing of ings) {
      const good = byId.get(ing.trade_good_id) || byName.get(ing.name.trim().toLowerCase());
      const key = good ? good.id : `loose:${ing.name.trim().toLowerCase()}`;
      if (!inputs.has(key)) {
        inputs.set(key, good
          ? { id: key, goodId: good.id, name: good.name, icon: good.icon || '📦', sub: good.subcategory || good.category, material: resourceIsMaterial(good) }
          : { id: key, name: ing.name.trim(), icon: '❔', sub: 'Not in Resource Bank', loose: true });
      }
      links.push({ from: key, to: r.id, quantity: ing.quantity || '' });
    }
  }

  const sorted = [...inputs.values()].sort((a, b) => (a.material - b.material) || a.name.localeCompare(b.name));
  outputs.sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
  return { inputs: sorted, outputs, links };
}