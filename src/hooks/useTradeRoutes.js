import { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { getVehicleType, VEHICLE_ICONS, VEHICLE_SPEEDS } from '@/lib/tradeRoutes';

/**
 * Builds 2D trade routes for a world map from MapPins + TradeGoods + LoreEntry locations.
 * Uses pin positions first, then auto-places unlinked location lore entries.
 * Returns: array of route objects with {fromX, fromY, toX, toY, pathD, vehicle, speed}
 */
export function useWorldTradeRoutes(worldId, mapId, pins, mapWidth, mapHeight, evolutionLevelId, evolutionLevels, trades = true) {
  const [goods, setGoods] = useState([]);
  const [locations, setLocations] = useState([]);

  useEffect(() => {
    if (!worldId) return;
    Promise.all([
      base44.entities.TradeGood.filter({ world_id: worldId }),
      base44.entities.LoreEntry.filter({ world_id: worldId, category: 'location' }),
    ]).then(([g, locs]) => {
      setGoods(g);
      setLocations(locs);
    }).catch(() => {});
  }, [worldId]);

  const vehicle = getVehicleType(evolutionLevelId, evolutionLevels);
  const vehicleIcon = VEHICLE_ICONS[vehicle] || '🐎';
  const speed = VEHICLE_SPEEDS[vehicle] || 0.3;

  return useMemo(() => {
    if (!trades || !pins || pins.length === 0 || goods.length === 0) return [];

    // Build settlement positions: pins with lore_entry_id, plus auto-placed locations
    const settlementPositions = new Map(); // loreEntryId -> {x, y, name}

    // From pins (linked to lore entries)
    pins.forEach((pin) => {
      if (pin.lore_entry_id) {
        settlementPositions.set(pin.lore_entry_id, { x: pin.x, y: pin.y, name: pin.label });
      }
    });

    // Auto-place location lore entries that have trade goods but no pin
    goods.forEach((g) => {
      if (g.settlement_id && !settlementPositions.has(g.settlement_id)) {
        const loc = locations.find((l) => l.id === g.settlement_id);
        if (loc) {
          // Procedural position based on hash of id
          const hash = loc.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
          const x = (hash * 7919) % mapWidth;
          const y = (hash * 6151) % mapHeight;
          settlementPositions.set(g.settlement_id, { x, y, name: loc.title });
        }
      }
    });

    // Group goods by settlement
    const goodsBySettlement = new Map();
    goods.forEach((g) => {
      if (!g.settlement_id) return;
      if (!goodsBySettlement.has(g.settlement_id)) goodsBySettlement.set(g.settlement_id, []);
      goodsBySettlement.get(g.settlement_id).push(g);
    });

    const settledIds = Array.from(goodsBySettlement.keys()).filter((id) => settlementPositions.has(id));
    if (settledIds.length < 2) return [];

    const routes = [];
    const seen = new Set();

    settledIds.forEach((sid) => {
      const from = settlementPositions.get(sid);
      const distances = settledIds
        .filter((oid) => oid !== sid)
        .map((oid) => {
          const to = settlementPositions.get(oid);
          const dx = from.x - to.x;
          const dy = from.y - to.y;
          return { id: oid, to, dist: Math.sqrt(dx * dx + dy * dy) };
        })
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 2);

      distances.forEach(({ id: oid, to }) => {
        const key = [sid, oid].sort().join('→');
        if (seen.has(key)) return;
        seen.add(key);

        // Build curved path
        const mx = (from.x + to.x) / 2 + (to.y - from.y) * 0.12;
        const my = (from.y + to.y) / 2 - (to.x - from.x) * 0.12;
        const pathD = `M ${from.x} ${from.y} Q ${mx} ${my} ${to.x} ${to.y}`;

        routes.push({
          fromX: from.x,
          fromY: from.y,
          toX: to.x,
          toY: to.y,
          pathD,
          vehicle,
          vehicleIcon,
          speed,
          fromName: from.name,
          toName: to.name,
          fromId: sid,
          toId: oid,
        });
      });
    });

    return routes;
  }, [trades, pins, goods, locations, mapWidth, mapHeight, vehicle, vehicleIcon, speed]);
}

/**
 * Builds 3D trade routes for the universe scene — inter-planetary trade routes.
 * Connects worlds (planets) that have trade goods, with vehicle based on evolution level.
 * Returns: array of {fromWorldId, toWorldId, vehicleIcon, speed}
 */
export function useUniverseTradeRoutes(universeId, worlds, evolutionLevels) {
  const [allGoods, setAllGoods] = useState([]);

  useEffect(() => {
    if (!universeId) return;
    base44.entities.TradeGood.filter({ universe_id: universeId })
      .then(setAllGoods)
      .catch(() => {});
  }, [universeId]);

  return useMemo(() => {
    if (!allGoods.length || !worlds.length) return [];

    // Group goods by world_id
    const goodsByWorld = new Map();
    allGoods.forEach((g) => {
      if (!g.world_id) return;
      if (!goodsByWorld.has(g.world_id)) goodsByWorld.set(g.world_id, []);
      goodsByWorld.get(g.world_id).push(g);
    });

    // Only consider habitable planets with trade goods
    const tradeWorlds = worlds.filter((w) =>
      goodsByWorld.has(w.id) && w.enable_trade !== false && // switched off in the planet's Features
      (w.planet_type || 'habitable_planet') === 'habitable_planet'
    );

    if (tradeWorlds.length < 2) return [];

    const routes = [];
    const seen = new Set();

    // Connect worlds in the same system, plus cross-system routes for advanced civs
    tradeWorlds.forEach((w) => {
      const wGoods = goodsByWorld.get(w.id);
      const vehicle = getVehicleType(w.evolution_level_id, evolutionLevels);
      const vehicleIcon = VEHICLE_ICONS[vehicle] || '🚀';
      const speed = VEHICLE_SPEEDS[vehicle] || 0.3;

      // Find nearest 1-2 trade worlds
      const distances = tradeWorlds
        .filter((o) => o.id !== w.id)
        .map((o) => ({
          world: o,
          dist: Math.hypot(
            (w.orbit_radius || 0) - (o.orbit_radius || 0),
            (w.orbit_offset || 0) - (o.orbit_offset || 0)
          ),
        }))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 2);

      distances.forEach(({ world: o }) => {
        const key = [w.id, o.id].sort().join('→');
        if (seen.has(key)) return;
        seen.add(key);

        // Use the higher evolution level's vehicle
        const oVehicle = getVehicleType(o.evolution_level_id, evolutionLevels);
        const oSpeed = VEHICLE_SPEEDS[oVehicle] || 0.3;
        const finalSpeed = Math.max(speed, oSpeed);

        routes.push({
          fromWorldId: w.id,
          toWorldId: o.id,
          vehicleIcon: vehicleIcon,
          speed: finalSpeed,
        });
      });
    });

    return routes;
  }, [allGoods, worlds, evolutionLevels]);
}

/**
 * Builds 3D trade routes for the globe view — connects continents/settlements.
 * Uses continent globe_lat/globe_lng as positions.
 * Returns: array of {fromLat, fromLng, toLat, toLng, vehicle, speed}
 */
export function useGlobeTradeRoutes(worldId, continents, allMaps, evolutionLevelId, evolutionLevels, hiddenRouteKeys = [], trades = true) {
  const [goods, setGoods] = useState([]);
  const [worldPins, setWorldPins] = useState([]);

  useEffect(() => {
    if (!worldId) return;
    Promise.all([
      base44.entities.TradeGood.filter({ world_id: worldId }),
      base44.entities.MapPin.filter({ world_id: worldId }),
    ]).then(([g, p]) => {
      setGoods(g);
      setWorldPins(p);
    }).catch(() => {});
  }, [worldId]);

  const vehicle = getVehicleType(evolutionLevelId, evolutionLevels);
  const speed = VEHICLE_SPEEDS[vehicle] || 0.3;

  return useMemo(() => {
    if (!trades || !continents.length || goods.length === 0) return [];

    // A landmass only trades if a settlement with trade goods is pinned on it
    // (or on one of its sub-maps). No towns → no routes.
    const tradingSettlements = new Set(goods.map((g) => g.settlement_id).filter(Boolean));
    const mapById = new Map((allMaps || []).map((m) => [m.id, m]));
    const rootOf = (mapId) => {
      let m = mapById.get(mapId);
      let guard = 0;
      while (m?.parent_map_id && mapById.has(m.parent_map_id) && guard++ < 20) m = mapById.get(m.parent_map_id);
      return m?.id;
    };
    const tradingContinentIds = new Set(
      worldPins.filter((p) => p.lore_entry_id && tradingSettlements.has(p.lore_entry_id)).map((p) => rootOf(p.map_id))
    );

    const continentPositions = continents.filter((c) => tradingContinentIds.has(c.id)).map((c) => ({
      id: c.id,
      lat: c.globe_lat || 0,
      lng: c.globe_lng || 0,
      name: c.name,
    }));

    if (continentPositions.length < 2) return [];

    // Build routes between nearest continents
    const routes = [];
    const seen = new Set();

    continentPositions.forEach((c) => {
      const distances = continentPositions
        .filter((o) => o.id !== c.id)
        .map((o) => ({
          pos: o,
          dist: Math.hypot(c.lat - o.lat, c.lng - o.lng),
        }))
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 1);

      distances.forEach(({ pos: o }) => {
        const key = [c.id, o.id].sort().join('→');
        if (seen.has(key)) return;
        seen.add(key);

        routes.push({
          key,
          fromLat: c.lat,
          fromLng: c.lng,
          toLat: o.lat,
          toLng: o.lng,
          vehicle,
          speed,
        });
      });
    });

    const hidden = new Set(hiddenRouteKeys || []);
    return routes.filter((r) => !hidden.has(r.key));
  }, [trades, continents, allMaps, goods, worldPins, vehicle, speed, hiddenRouteKeys]);
}