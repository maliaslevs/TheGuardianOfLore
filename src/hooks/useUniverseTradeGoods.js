import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

// The universe's economy (every planet's Resource Bank and the universe-wide
// goods), for lore card fields that pick trade products.
export default function useUniverseTradeGoods(universeId) {
  const [goods, setGoods] = useState([]);
  useEffect(() => {
    if (!universeId) return;
    let alive = true;
    base44.entities.TradeGood.filter({ universe_id: universeId }, 'name')
      .then((g) => { if (alive) setGoods(g.filter((x) => x.name)); })
      .catch(() => { if (alive) setGoods([]); });
    return () => { alive = false; };
  }, [universeId]);
  return goods;
}

// This planet's goods first, then the universe-wide ones, then other planets' (one per name).
export function tradeGoodsInOrder(goods, worldId) {
  const rank = (g) => (g.world_id === worldId ? 0 : !g.world_id ? 1 : 2);
  const seen = new Set();
  return [...goods].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
    .filter((g) => { const k = g.name.trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}
export const tradeGoodNames = (goods, worldId) => tradeGoodsInOrder(goods, worldId).map((g) => g.name);
// The same for the economy's currencies (goods in the Currency category).
export const currenciesInOrder = (goods, worldId) => tradeGoodsInOrder(goods.filter((g) => g.category === 'currency'), worldId);
