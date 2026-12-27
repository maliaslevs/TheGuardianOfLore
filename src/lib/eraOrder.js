// Era ordering for the map. Each era inherits everything from the eras before
// it unless changed; '' is the base map, which sits before every era.

export const sortEras = (eras = []) => [...eras].sort((a, b) =>
  (a.order_index ?? 0) - (b.order_index ?? 0) || (a.start_stardate ?? 0) - (b.start_stardate ?? 0));

export function eraTimeline(eras = []) {
  const sorted = sortEras(eras);
  const pos = new Map(sorted.map((e, i) => [e.id, i]));
  const index = (id) => (id && pos.has(id) ? pos.get(id) : -1);

  // Era ids to look in, newest first: the era itself, then each earlier era, then the base map.
  const lookup = (eraId) => {
    const i = index(eraId);
    return [...sorted.slice(0, i + 1).map((e) => e.id).reverse(), ''];
  };

  // Whether something with a "from"/"until" era range exists in an era.
  // The base map shows everything; an unknown (deleted) era id is ignored.
  const existsIn = (fromId, untilId, eraId) => {
    if (!eraId) return true;
    const i = index(eraId);
    if (fromId && pos.has(fromId) && index(fromId) > i) return false;
    if (untilId && pos.has(untilId) && index(untilId) <= i) return false;
    return true;
  };

  // Whether a landmass exists in an era. A per-era setting (era_presence) holds
  // from that era on until a later era changes it; without one, the landmass's
  // "appears in / gone from" range decides. The base map shows every landmass.
  const presence = (map) => { try { return map?.era_presence ? JSON.parse(map.era_presence) || {} : {}; } catch { return {}; } };
  const landmassIn = (map, eraId) => {
    if (!eraId) return { present: true, from: null };
    const set = presence(map);
    for (const e of lookup(eraId)) {
      if (e && Object.prototype.hasOwnProperty.call(set, e)) return { present: !!set[e], from: e };
    }
    return { present: existsIn(map?.appears_era_id, map?.gone_era_id, eraId), from: null };
  };

  return { sorted, index, lookup, existsIn, presence, landmassIn };
}
