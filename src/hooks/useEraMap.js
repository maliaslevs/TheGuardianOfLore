import { useEffect, useMemo, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { TERRITORY_COLORS } from '@/lib/territoryTexture';
import { eraTimeline } from '@/lib/eraOrder';

const parse = (s) => { try { return s ? JSON.parse(s) : {}; } catch (e) { return {}; } };

const uploadImage = async (dataUrl, name) => {
  const blob = await (await fetch(dataUrl)).blob();
  const { file_url } = await base44.integrations.Core.UploadFile({ file: new File([blob], name, { type: blob.type }) });
  return file_url;
};

// Per-era map data for a world. eraId '' = the base map (no era).
// Every era inherits from the eras before it unless it has its own version:
//   borders         an era with none of its own for a landmass shows the latest earlier era's
//   globe positions a landmass not moved in this era keeps its latest earlier position
//   biome paint     MapEraLayer 'paint' layers stack: base paint, then each era's strokes in order
//   ocean           MapEraLayer 'ocean' snapshots: the latest one at or before this era, else the base
export default function useEraMap(worldId, eraId, eras = []) {
  const [all, setAll] = useState([]);
  const [layouts, setLayouts] = useState([]);
  const [layers, setLayers] = useState([]);
  const layersRef = useRef(layers);
  layersRef.current = layers;
  const key = eraId || '';
  const timeline = useMemo(() => eraTimeline(eras), [eras]);
  const lookup = useMemo(() => timeline.lookup(key), [timeline, key]);

  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);
  useEffect(() => {
    if (!worldId) return;
    Promise.all([
      base44.entities.Territory.filter({ world_id: worldId }),
      base44.entities.GlobeEraLayout.filter({ world_id: worldId }),
      base44.entities.MapEraLayer.filter({ world_id: worldId }),
    ]).then(([t, l, ly]) => { setAll(t); setLayouts(l); setLayers(ly); });
  }, [worldId, reloadKey]);

  // ---------- borders ----------

  // For each landmass: which era's borders apply here, and whether they're inherited.
  const borderSource = useMemo(() => {
    const byMap = new Map();
    for (const t of all) {
      const m = byMap.get(t.map_id) || new Set();
      m.add(t.era_id || '');
      byMap.set(t.map_id, m);
    }
    const out = {};
    for (const [mapId, erasWithBorders] of byMap) {
      const from = lookup.find((e) => erasWithBorders.has(e));
      if (from !== undefined) out[mapId] = from;
    }
    return out;
  }, [all, lookup]);

  const territories = useMemo(
    () => all.filter((t) => borderSource[t.map_id] === (t.era_id || '')),
    [all, borderSource],
  );
  // mapId -> era id the borders come from, when not this era's own
  const inheritedBorders = useMemo(
    () => Object.fromEntries(Object.entries(borderSource).filter(([, from]) => from !== key)),
    [borderSource, key],
  );

  const copyTerritories = async (fromEraId, mapId) => {
    const src = all.filter((t) => (t.era_id || '') === (fromEraId || '') && t.map_id === mapId);
    if (!src.length) return 0;
    const created = await base44.entities.Territory.bulkCreate(src.map((t) => ({
      world_id: worldId, map_id: mapId, era_id: key, name: t.name, color: t.color, points: t.points, ...(t.lore_entry_id ? { lore_entry_id: t.lore_entry_id } : {}),
    })));
    setAll((prev) => [...prev, ...created]);
    return created.length;
  };

  // Gives this era its own copy of inherited borders before they're edited. Several
  // edits at once share one copy.
  const owning = useRef(new Map());
  const ownBorders = (mapId) => {
    const at = `${key}|${mapId}`; if (owning.current.has(at)) return owning.current.get(at);
    if (inheritedBorders[mapId] === undefined) return Promise.resolve(null);
    const p = copyInherited(mapId); owning.current.set(at, p);
    p.then(() => setTimeout(() => owning.current.delete(at), 3000), () => owning.current.delete(at)); // (by then everything shown is the copy)
    return p;
  };
  const copyInherited = async (mapId) => {
    const from = inheritedBorders[mapId];
    const src = all.filter((t) => (t.era_id || '') === from && t.map_id === mapId);
    const created = await base44.entities.Territory.bulkCreate(src.map((t) => ({
      world_id: worldId, map_id: mapId, era_id: key, name: t.name, color: t.color, points: t.points, ...(t.lore_entry_id ? { lore_entry_id: t.lore_entry_id } : {}),
    })));
    setAll((prev) => [...prev, ...created]);
    // old id -> new id, so an edit aimed at an inherited border lands on the copy
    return Object.fromEntries(src.map((t, i) => [t.id, created[i].id]));
  };

  const addTerritory = async (mapId, points) => {
    await ownBorders(mapId);
    const count = all.filter((t) => t.map_id === mapId && (t.era_id || '') === key).length;
    const rec = await base44.entities.Territory.create({
      world_id: worldId, map_id: mapId, era_id: key, name: `Kingdom ${count + 1}`,
      color: TERRITORY_COLORS[count % TERRITORY_COLORS.length], points: JSON.stringify(points),
    });
    setAll((prev) => [...prev, rec]);
    return rec;
  };

  const resolveOwn = async (id) => {
    const t = all.find((x) => x.id === id);
    if (!t || (t.era_id || '') === key) return id;
    const map = await ownBorders(t.map_id);
    return map?.[id] || id;
  };

  const updateTerritory = async (id, patch) => {
    const target = await resolveOwn(id);
    setAll((prev) => prev.map((t) => (t.id === target ? { ...t, ...patch } : t)));
    await base44.entities.Territory.update(target, patch);
    return target; // the id edited (a fresh copy when the border was inherited)
  };

  const deleteTerritory = async (id) => {
    const target = await resolveOwn(id);
    setAll((prev) => prev.filter((t) => t.id !== target));
    await base44.entities.Territory.delete(target);
  };

  const replaceTerritories = (list) => setAll((prev) => prev.map((t) => list.find((x) => x.id === t.id) || t));

  // ---------- globe positions ----------

  const layoutFor = (e) => layouts.find((l) => (l.era_id || '') === e);
  const ownLayout = layoutFor(key);
  const ownPositions = useMemo(() => parse(ownLayout?.positions), [ownLayout]);

  // Latest position for each landmass at or before this era (the base map's own
  // positions live on the landmass records, not here).
  const positions = useMemo(() => {
    if (!key) return {};
    const merged = {};
    for (const e of [...lookup].reverse()) {
      if (!e) continue;
      Object.assign(merged, parse(layoutFor(e)?.positions));
    }
    return merged;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layouts, lookup, key]);

  const savePosition = async (mapId, updates) => {
    const next = { ...ownPositions, [mapId]: { ...positions[mapId], ...updates } };
    const data = JSON.stringify(next);
    if (ownLayout) {
      setLayouts((prev) => prev.map((l) => (l.id === ownLayout.id ? { ...l, positions: data } : l)));
      await base44.entities.GlobeEraLayout.update(ownLayout.id, { positions: data });
    } else {
      const rec = await base44.entities.GlobeEraLayout.create({ world_id: worldId, era_id: key, positions: data });
      setLayouts((prev) => [...prev, rec]);
    }
  };

  // ---------- biome paint layers and ocean ----------

  const layerOf = (kind, mapId, e) => layers.find((l) => l.kind === kind && (l.map_id || '') === (mapId || '') && (l.era_id || '') === e);

  // Paint for a landmass in this era: earlier eras' layers (oldest first) under this era's own.
  const paintLayers = (mapId) => {
    if (!key) return null;
    const earlier = [...lookup].reverse().filter((e) => e && e !== key); // oldest first
    const own = layerOf('paint', mapId, key);
    // A snapshot layer holds the whole painting from its era on: nothing older
    // (earlier eras, the base map) shows under it or under any later era.
    let start = 0, includeBase = true, snapshotEra = null;
    if (own?.snapshot) { start = earlier.length; includeBase = false; snapshotEra = key; }
    else {
      for (let i = earlier.length - 1; i >= 0; i--) {
        const l = layerOf('paint', mapId, earlier[i]);
        if (l?.snapshot && l.image_url) { start = i; includeBase = false; snapshotEra = earlier[i]; break; }
      }
    }
    return {
      key,
      ownUrl: own?.image_url || null,
      ownSnapshot: !!own?.snapshot,
      includeBase,
      snapshotEra,
      underlayUrls: earlier.slice(start).map((e) => layerOf('paint', mapId, e)?.image_url).filter(Boolean),
    };
  };

  // The ocean snapshot this era shows (null = use the planet's base ocean).
  const oceanUrl = useMemo(() => {
    if (!key) return null;
    for (const e of lookup) {
      if (!e) break;
      const l = layers.find((x) => x.kind === 'ocean' && (x.era_id || '') === e);
      if (l?.image_url) return l.image_url;
    }
    return null;
  }, [layers, lookup, key]);

  // Uploads an image as an era's layer and returns its URL. `forEra` is fixed by
  // the caller when the edit was made, so a slow upload never lands in another era.
  // Saves of the same layer wait for each other, so an older picture never lands last.
  const layerQueue = useRef(new Map());
  const saveLayer = (kind, mapId, dataUrl, forEra, extra = {}) => {
    const at = `${kind}|${mapId || ''}|${forEra}`, turn = (layerQueue.current.get(at) || Promise.resolve()).catch(() => {}).then(() => storeLayer(kind, mapId, dataUrl, forEra, extra));
    layerQueue.current.set(at, turn); return turn;
  };
  const storeLayer = async (kind, mapId, dataUrl, forEra, extra) => {
    if (!forEra) throw new Error('Era layers need an era');
    const url = await uploadImage(dataUrl, `${kind}-${mapId || 'planet'}-${forEra}.${dataUrl.startsWith('data:image/png') ? 'png' : 'webp'}`);
    // Read the latest layers (not this render's copy): saves can be queued from older renders.
    const existing = layersRef.current.find((l) => l.kind === kind && (l.map_id || '') === (mapId || '') && (l.era_id || '') === forEra);
    if (existing) {
      await base44.entities.MapEraLayer.update(existing.id, { image_url: url, ...extra });
      const merged = { ...existing, image_url: url, ...extra };
      layersRef.current = layersRef.current.map((l) => (l.id === existing.id ? merged : l));
      setLayers((prev) => prev.map((l) => (l.id === existing.id ? { ...l, image_url: url, ...extra } : l)));
    } else {
      const rec = await base44.entities.MapEraLayer.create({ world_id: worldId, era_id: forEra, map_id: mapId || '', kind, image_url: url, ...extra });
      layersRef.current = [...layersRef.current, rec];
      setLayers((prev) => [...prev, rec]);
    }
    return url;
  };

  // Turns an era's paint layer into a snapshot (or back into strokes on top of earlier eras).
  const setPaintSnapshot = async (mapId, era, value) => {
    const l = layersRef.current.find((x) => x.kind === 'paint' && (x.map_id || '') === (mapId || '') && (x.era_id || '') === era);
    if (!l) return;
    await base44.entities.MapEraLayer.update(l.id, { snapshot: value });
    layersRef.current = layersRef.current.map((x) => (x.id === l.id ? { ...x, snapshot: value } : x));
    setLayers((prev) => prev.map((x) => (x.id === l.id ? { ...x, snapshot: value } : x)));
  };

  // Every era's layer of one kind for a landmass (used to carry paint into sub-maps).
  const layersFor = (mapId, kind) => layers.filter((l) => l.kind === kind && (l.map_id || '') === (mapId || '') && l.image_url);

  const replaceLayers = (list) => setLayers((prev) => prev.map((l) => list.find((x) => x.id === l.id) || l));
  // Merges changed fields (e.g. a new image_url) into layers.
  const patchLayers = (list) => {
    const merge = (l) => { const u = list.find((x) => x.id === l.id); return u ? { ...l, ...u } : l; };
    layersRef.current = layersRef.current.map(merge);
    setLayers((prev) => prev.map(merge));
  };

  return {
    timeline, territories, inheritedBorders, positions,
    addTerritory, updateTerritory, deleteTerritory, copyTerritories, ownBorders, replaceTerritories, savePosition,
    paintLayers, oceanUrl, saveLayer, setPaintSnapshot, replaceLayers, patchLayers, layersFor, reload,
  };
}
