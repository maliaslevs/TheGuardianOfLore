import { base44 } from '@/api/base44Client';
import { allBiomes, makeBiomeLookup } from '@/lib/biomes';
import { beachOf } from '@/lib/beach';
import { kmPerMapUnit } from '@/lib/mapScale';
import { loadLand } from '@/lib/landscape/land';
import { townStamps } from './place';
import { offshore } from './sail';

const safe = (p) => p.catch(() => []), HOMES = { city: 40, town: 20, hamlet: 8, village: 10 };

// What can be seen from a place on a map (see findPlace), for createOutside's show().
//   chart: the map it is on, or for sail the coast it is off · → null when there is no water to sail on
export async function viewFrom({ place, chart, sail = false, maps, universeId }) {
  const e = base44.entities, [customs, rivers, pins] = await Promise.all([safe(e.Biome.filter({ universe_id: universeId })), safe(e.River.filter({ continent_id: chart.id })), safe(e.MapPin.filter({ map_id: chart.id }))]);
  const land = await loadLand(chart, { biomeLookup: makeBiomeLookup(allBiomes(customs)), rivers, beach: beachOf(chart, maps), kmPerUnit: kmPerMapUnit(chart, maps) }), berth = sail && offshore(land, place.land ? land.cell(place.x, place.y) : null); if (sail && !berth) return null;
  const near = pins.map((p) => ({ at: land.cell(p.x, p.y), n: HOMES[maps.find((m) => m.id === p.linked_map_id)?.map_kind] || 0, id: p.linked_map_id })).filter((p) => p.n && (sail || p.id !== place.town?.map.id));
  return { land, near, ...(sail ? berth : { at: land.cell(place.x, place.y), town: place.town ? { x: place.town.x, y: place.town.y, stamps: townStamps(place.town.map) } : null }) };
}
