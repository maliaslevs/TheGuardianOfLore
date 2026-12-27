/**
 * Trade route visualization utilities — shared across globe and universe views.
 * Determines vehicle type based on planet evolution level and builds route geometries.
 */

// Vehicle type by evolution level (matches DEFAULT_EVOLUTION_LEVELS order)
export function getVehicleType(evolutionLevelId, evolutionLevels) {
  if (!evolutionLevelId || !evolutionLevels) return 'carriage';
  const lvl = evolutionLevels.find((l) => l.id === evolutionLevelId);
  if (!lvl) return 'carriage';
  const n = parseInt(lvl.level, 10);
  if (isNaN(n)) return 'carriage'; // 'X' or other
  if (n <= 2) return 'caravan';    // tribal/wildlife
  if (n <= 4) return 'carriage';   // factions
  if (n <= 5) return 'ship';       // advancing civ
  if (n <= 6) return 'train';      // unified planet
  if (n <= 9) return 'plane';      // spacefaring/interplanetary
  return 'spaceship';              // colonial+ → intergalactic
}

export const VEHICLE_ICONS = {
  caravan: '🐫',
  carriage: '🐎',
  ship: '⛵',
  train: '🚂',
  plane: '✈️',
  spaceship: '🚀',
};

export const VEHICLE_LABELS = {
  caravan: 'Trade Caravan',
  carriage: 'Carriage',
  ship: 'Merchant Ship',
  train: 'Cargo Train',
  plane: 'Cargo Plane',
  spaceship: 'Cargo Freighter',
};

// Speed multiplier per vehicle type (units per second, relative)
export const VEHICLE_SPEEDS = {
  caravan: 0.15,
  carriage: 0.3,
  ship: 0.4,
  train: 0.7,
  plane: 1.0,
  spaceship: 1.5,
};

/**
 * Build trade routes from TradeGood records that have settlement_id set.
 * Each route connects two settlements that share goods from the same category.
 * Returns: [{ from: {id, name, x?, y?, lat?, lng?}, to: {id, name, x?, y?, lat?, lng?}, vehicle, goods: [] }]
 */
export function buildTradeRoutes(goods, settlements) {
  if (!goods || !settlements) return [];

  const settlementMap = new Map(settlements.map((s) => [s.id, s]));

  // Group goods by settlement
  const bySettlement = new Map();
  goods.forEach((g) => {
    if (!g.settlement_id) return;
    if (!bySettlement.has(g.settlement_id)) bySettlement.set(g.settlement_id, []);
    bySettlement.get(g.settlement_id).push(g);
  });

  const settledIds = Array.from(bySettlement.keys());
  if (settledIds.length < 2) return [];

  const routes = [];
  const seen = new Set();

  // Connect each settlement to its nearest 1-2 neighbors
  settledIds.forEach((sid) => {
    const s = settlementMap.get(sid);
    if (!s) return;

    const distances = settledIds
      .filter((oid) => oid !== sid)
      .map((oid) => {
        const o = settlementMap.get(oid);
        if (!o) return null;
        const dx = (s.x || 0) - (o.x || 0);
        const dy = (s.y || 0) - (o.y || 0);
        return { id: oid, settlement: o, dist: Math.sqrt(dx * dx + dy * dy) };
      })
      .filter(Boolean)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 2);

    distances.forEach(({ id: oid, settlement: o }) => {
      const key = [sid, oid].sort().join('→');
      if (seen.has(key)) return;
      seen.add(key);

      // Find shared categories
      const fromGoods = bySettlement.get(sid) || [];
      const toGoods = bySettlement.get(oid) || [];
      const sharedCats = new Set(fromGoods.map((g) => g.category).filter((c) => toGoods.some((g) => g.category === c)));
      const allGoods = [...fromGoods, ...toGoods];

      routes.push({
        from: { id: sid, name: s.title, settlement: s },
        to: { id: oid, name: o.title, settlement: o },
        sharedCategories: Array.from(sharedCats),
        goods: allGoods,
        maxLevel: allGoods.length,
      });
    });
  });

  return routes;
}