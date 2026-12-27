import { useCallback, useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { parsePoints } from '@/lib/territoryTexture';
import { pointInPolygon } from '@/lib/borderSnap';

// Where a location card sits on the planet's maps: its pins, its borders, the
// floorplan rooms linked to it, the places inside it (pins inside its borders,
// or on the map its pin opens) and the places it is part of.

const rectOf = (m) => { try { const r = JSON.parse(m.parent_rect || ''); return r && Number.isFinite(r.x) ? r : null; } catch { return null; } };

// One border per map: era copies of a border share its name.
function oneBorderPerMap(list) {
  const byMap = new Map();
  for (const t of list) {
    const had = byMap.get(t.map_id);
    if (!had || (had.era_id && !t.era_id)) byMap.set(t.map_id, t);
  }
  return [...byMap.values()];
}

// A map and every map inside it.
function withSubMaps(mapId, maps) {
  const out = new Set([mapId]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const m of maps) if (m.parent_map_id && out.has(m.parent_map_id) && !out.has(m.id)) { out.add(m.id); grew = true; }
  }
  return out;
}

export function locationGeo(entryId, maps, pins, borders) {
  const mapById = new Map(maps.map((m) => [m.id, m]));
  const myPins = pins.filter((p) => p.lore_entry_id === entryId && mapById.has(p.map_id));
  const myBorders = oneBorderPerMap(borders.filter((t) => t.lore_entry_id === entryId && mapById.has(t.map_id)));

  // places inside: on the maps its pins open, inside its borders, or on maps cut from inside its borders
  const insideMaps = new Set();
  for (const p of myPins) if (p.linked_map_id && mapById.has(p.linked_map_id)) withSubMaps(p.linked_map_id, maps).forEach((id) => insideMaps.add(id));
  const inside = new Map(); // lore id → pin
  const addInside = (p) => { if (p.lore_entry_id && p.lore_entry_id !== entryId && !inside.has(p.lore_entry_id)) inside.set(p.lore_entry_id, p); };
  for (const t of myBorders) {
    const poly = parsePoints(t.points);
    if (poly.length < 3) continue;
    for (const p of pins) if (p.map_id === t.map_id && pointInPolygon([p.x, p.y], poly)) addInside(p);
    for (const m of maps) {
      const r = m.parent_map_id === t.map_id && rectOf(m);
      if (r && pointInPolygon([r.x + r.w / 2, r.y + r.h / 2], poly)) withSubMaps(m.id, maps).forEach((id) => insideMaps.add(id));
    }
  }
  for (const p of pins) if (insideMaps.has(p.map_id)) addInside(p);

  // places it is part of: borders around its pins, and the pin that opens the map it is on
  const partOf = new Set();
  const bordersAround = (mapId, x, y) => {
    for (const t of borders) {
      if (t.map_id !== mapId || !t.lore_entry_id || t.lore_entry_id === entryId) continue;
      const poly = parsePoints(t.points);
      if (poly.length >= 3 && pointInPolygon([x, y], poly)) partOf.add(t.lore_entry_id);
    }
  };
  for (const p of myPins) {
    // up through the maps it sits in: the borders round it on each, and the pins that open them
    let m = mapById.get(p.map_id), x = p.x, y = p.y, guard = 0;
    while (m && guard++ < 12) {
      bordersAround(m.id, x, y);
      const opener = pins.find((q) => q.linked_map_id === m.id && q.map_id === m.parent_map_id);
      if (opener?.lore_entry_id && opener.lore_entry_id !== entryId) partOf.add(opener.lore_entry_id);
      const r = rectOf(m);
      if (opener) { x = opener.x; y = opener.y; } else if (r) { x = r.x + r.w / 2; y = r.y + r.h / 2; }
      m = m.parent_map_id ? mapById.get(m.parent_map_id) : null;
    }
  }
  inside.forEach((_, id) => partOf.delete(id));

  // floorplan rooms and objects linked to the card
  const rooms = [];
  for (const m of maps) {
    if (m.map_kind !== 'floorplan' || !m.canvas_data || !m.canvas_data.includes(entryId)) continue;
    let plan = null;
    try { plan = JSON.parse(m.canvas_data); } catch { plan = null; }
    for (const f of plan?.floors || []) {
      for (const r of f.rooms || []) if (r.lore_id === entryId) rooms.push({ map: m, floor: f.name || '', name: r.name || 'A room', kind: 'room' });
      for (const it of f.items || []) if (it.lore_id === entryId) rooms.push({ map: m, floor: f.name || '', name: it.label || 'An object', kind: 'object' });
    }
  }

  return { myPins, myBorders, inside: [...inside.values()], partOf: [...partOf], rooms };
}

export default function useLocationGeo(entry) {
  const [data, setData] = useState({ maps: [], pins: [], borders: [], loaded: false });
  const worldId = entry?.world_id;
  const load = useCallback(async () => {
    if (!worldId) return;
    try {
      const maps = await base44.entities.WorldMap.filter({ world_id: worldId });
      const ids = maps.map((m) => m.id);
      const [pins, borders] = ids.length
        ? await Promise.all([
          base44.entities.MapPin.filter({ map_id: { $in: ids } }).catch(() => []),
          base44.entities.Territory.filter({ map_id: { $in: ids } }).catch(() => []),
        ])
        : [[], []];
      setData({ maps, pins, borders, loaded: true });
    } catch (err) { console.error(err); setData((d) => ({ ...d, loaded: true })); }
  }, [worldId]);
  useEffect(() => { load(); }, [load]);
  const geo = entry ? locationGeo(entry.id, data.maps, data.pins, data.borders) : null;
  return { ...data, geo, reload: load };
}
