import { byDetail } from '@/lib/detailSetting';
import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from '@/lib/orbitControls';
import { Move, Maximize2, RotateCw, Waves, Paintbrush, EyeOff, Undo2, Type, Plus, Minus, Maximize } from 'lucide-react';
import { drawGlobeLabels, hitGlobeLabel, hitGlobeHandle, toLabelLocal } from '@/lib/globeLabels';
import { ensureFont } from '@/lib/fonts';
import OceanPaintToolbar from '@/components/map/OceanPaintToolbar';
import { strokeOcean, pickOceanColor } from '@/lib/oceanBrush';
import { createFlatWorld } from '@/lib/flatWorld';
import GlobeFlatToggle from '@/components/map/GlobeFlatToggle';
import { mapPointToLatLng } from '@/lib/globePins';
import { PATCH, northOn, takeShot } from '@/lib/globeDive';
import { generateTerrain } from '@/lib/tectonics';
import { generateMoisture, generateTemperature, terrainColor, bilinearSample, fillSmallLakes } from '@/lib/noise';
import { decodeHeightmap } from '@/lib/heightmapCodec';
import { bytesToHeightmap, fetchHeightmapBytes } from '@/lib/heightmapFile';
import { buildContinentTexture } from '@/lib/globeTexture';
import { growTerrain } from '@/lib/mapGrowth';
import { drawRoutesOnTexture, drawTerritoriesOnTexture } from '@/lib/territoryTexture';
import { layPaint } from '@/lib/paintSoft';
import { finishPaint } from '@/lib/paintFinish';
import { themePaint } from '@/lib/mapThemes';
import { landformSprite, pictureScale, withRoom } from '@/lib/landformPicture';
import { landformById } from '@/lib/landforms';
import { paintImageCanvas } from '@/lib/paintMask';
import { smoothGrid } from '@/lib/noise';
import { PEAK_KM } from '@/lib/climb';
import { still } from '@/lib/motion';
import { coastDistance, oceanCells } from '@/lib/relief3d';


const OCEAN_SWATCHES = ['#1a5a8a', '#0d4f6e', '#2d8ab7', '#1e6091', '#3a7ca5', '#2563eb', '#0e7490', '#155e75'];

function latLngToVec3(lat, lng, radius) {
  const phi = lat * Math.PI / 180;
  const theta = lng * Math.PI / 180;
  return new THREE.Vector3(
    radius * Math.cos(phi) * Math.cos(theta),
    radius * Math.sin(phi),
    radius * Math.cos(phi) * Math.sin(theta)
  );
}

function vec3ToLatLng(vec) {
  const r = vec.length();
  const lat = Math.asin(vec.y / r) * 180 / Math.PI;
  const lng = Math.atan2(vec.z, vec.x) * 180 / Math.PI;
  return { lat, lng };
}

// Load image URL → canvas with ocean pixels made transparent
function loadContinentTexture(dataUrl) {
  return new Promise((resolve) => {
    if (!dataUrl) { resolve(null); return; }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      try {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2];
          if (b > r && b > g && b > 50 && r < 100) {
            d[i + 3] = 0;
          }
        }
        ctx.putImageData(imgData, 0, 0);
      } catch (e) { /* CORS */ }
      resolve(canvas);
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

// Generate a continent texture canvas directly from heightmap data.
// Ocean pixels (below sea level) are transparent; land pixels use biome colors.
// Renders at 2× the source grid resolution with bilinear interpolation for crisp results.
function generateContinentFromHeightmap(heightmap, moisture, temperature, cols, rows, seaLevel) {
  const SCALE = 2;
  const w = cols * SCALE;
  const h = rows * SCALE;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.createImageData(w, h);
  const d = imgData.data;

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const fx = px / SCALE;
      const fy = py / SCALE;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const x1 = Math.min(x0 + 1, cols - 1);
      const y1 = Math.min(y0 + 1, rows - 1);
      const tx = fx - x0, ty = fy - y0;

      const hv00 = heightmap[y0]?.[x0] ?? 0;
      const hv10 = heightmap[y0]?.[x1] ?? 0;
      const hv01 = heightmap[y1]?.[x0] ?? 0;
      const hv11 = heightmap[y1]?.[x1] ?? 0;
      const hv = hv00 * (1 - tx) * (1 - ty) + hv10 * tx * (1 - ty) + hv01 * (1 - tx) * ty + hv11 * tx * ty;

      const mv00 = moisture?.[y0]?.[x0] ?? 0.5;
      const mv10 = moisture?.[y0]?.[x1] ?? 0.5;
      const mv01 = moisture?.[y1]?.[x0] ?? 0.5;
      const mv11 = moisture?.[y1]?.[x1] ?? 0.5;
      const mv = mv00 * (1 - tx) * (1 - ty) + mv10 * tx * (1 - ty) + mv01 * (1 - tx) * ty + mv11 * tx * ty;

      const tv00 = temperature?.[y0]?.[x0] ?? 0.5;
      const tv10 = temperature?.[y0]?.[x1] ?? 0.5;
      const tv01 = temperature?.[y1]?.[x0] ?? 0.5;
      const tv11 = temperature?.[y1]?.[x1] ?? 0.5;
      const tv = tv00 * (1 - tx) * (1 - ty) + tv10 * tx * (1 - ty) + tv01 * (1 - tx) * ty + tv11 * tx * ty;

      const idx = (py * w + px) * 4;
      if (hv < seaLevel) {
        d[idx + 3] = 0;
      } else {
        const c = terrainColor(hv, mv, tv, seaLevel);
        d[idx] = c[0];
        d[idx + 1] = c[1];
        d[idx + 2] = c[2];
        d[idx + 3] = 255;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

// Loads paint images (data URLs or uploaded files) and stacks them, oldest first.
async function loadPaintStack(sources, W, H) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  for (const src of sources) {
    let url = src, objectUrl = null;
    if (!src.startsWith('data:')) {
      const res = await fetch(src);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      objectUrl = URL.createObjectURL(await res.blob());
      url = objectUrl;
    }
    try {
      const img = new Image();
      await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
      layPaint(ctx, paintImageCanvas(img, src, W, H));
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  }
  return canvas;
}

// Create a curved patch on the sphere surface that wraps the continent texture.
// Position, scale, and rotation are all baked into the geometry vertices.
function createSpherePatchGeometry(radius, centerLat, centerLng, latExtent, lngExtent, rotationDeg, segments, terrain, relief = null) {
  const geo = new THREE.BufferGeometry();
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const clat = centerLat * Math.PI / 180;
  const clng = centerLng * Math.PI / 180;
  const rot = rotationDeg * Math.PI / 180;
  const cosR = Math.cos(rot), sinR = Math.sin(rot);

  // Center direction on unit sphere
  const cx = Math.cos(clat) * Math.cos(clng);
  const cy = Math.sin(clat);
  const cz = Math.cos(clat) * Math.sin(clng);

  // North tangent (latitude direction)
  const tNx = -Math.sin(clat) * Math.cos(clng);
  const tNy = Math.cos(clat);
  const tNz = -Math.sin(clat) * Math.sin(clng);

  // East tangent (longitude direction)
  const tEx = -Math.sin(clng);
  const tEy = 0;
  const tEz = Math.cos(clng);

  // Rotate tangents by rotation angle in the tangent plane
  const uX = tEx * cosR - tNx * sinR;
  const uY = tEy * cosR - tNy * sinR;
  const uZ = tEz * cosR - tNz * sinR;
  const vX = tEx * sinR + tNx * cosR;
  const vY = tEy * sinR + tNy * cosR;
  const vZ = tEz * sinR + tNz * cosR;

  const hasTerrain = terrain && terrain.heightmap && terrain.cols > 0;
  const sl = terrain?.seaLevel ?? 0.4;

  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j <= segments; j++) {
      const u = j / segments;
      const v = i / segments;
      const du = (u - 0.5) * lngExtent;
      const dv = (v - 0.5) * latExtent;

      // Place in tangent plane at center, then project (normalize) onto sphere.
      const px = cx + du * uX + dv * vX;
      const py = cy + du * uY + dv * vY;
      const pz = cz + du * uZ + dv * vZ;
      const plen = Math.hypot(px, py, pz);

      // Mountains rise off the sphere: height above sea level as a fraction of
      // the planet's radius, times the chosen exaggeration.
      let r = radius;
      if (relief) {
        const hv = bilinearSample(relief.heightmap, relief.cols, relief.rows, (1 - u) * (relief.cols - 1), (1 - v) * (relief.rows - 1));
        if (hv > relief.seaLevel) r = radius * (1 + ((hv - relief.seaLevel) / Math.max(0.05, 1 - relief.seaLevel)) * relief.scale);
      }
      positions.push(px / plen * r, py / plen * r, pz / plen * r);
      // The sphere's local frame (east, north, outward) is left-handed here, so
      // sampling the map left-to-right along u would render it mirrored on the
      // globe. Walk the map's x axis the other way to keep it true to the 2D map.
      uvs.push(1 - u, 1 - v);

      // Per-vertex color from terrain data — GPU interpolates smoothly across
      // the curved surface, eliminating all texture-mapping distortion.
      if (hasTerrain) {
        const fx = (1 - u) * (terrain.cols - 1);
        const fy = (1 - v) * (terrain.rows - 1);
        const hv = bilinearSample(terrain.heightmap, terrain.cols, terrain.rows, fx, fy);
        if (hv < sl) {
          colors.push(0, 0, 0, 0); // transparent ocean — ocean sphere shows through
        } else {
          const mv = bilinearSample(terrain.moisture, terrain.cols, terrain.rows, fx, fy);
          const tv = bilinearSample(terrain.temperature, terrain.cols, terrain.rows, fx, fy);
          const c = terrainColor(hv, mv, tv, sl);
          colors.push(c[0] / 255, c[1] / 255, c[2] / 255, 1);
        }
      }
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * (segments + 1) + j;
      const b = a + 1;
      const c = a + (segments + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (hasTerrain) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  }
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export default function GlobeView({
  continents = [],
  territories = [],
  oceanColor,
  planetColor,
  oceanLevel = 0.5,
  onOceanLevelChange,
  editMode,
  transformMode,
  onTransformModeChange,
  onSelectContinent,
  onUpdateContinent,
  onDeleteContinent,
  onDeleteTradeRoute,
  tradeRoutes = [],
  ownRoutes = null, // trade routes drawn on the maps: [{ map_id, points, width, color }]
  oceanPaintData,
  oceanKey = '',
  onSaveOceanPaint,
  onRestoreContinent,
  pins = [],
  paintSources = {},      // mapId -> [paint images, oldest first] for the shown era
  biomeLookup = null,     // colour -> biome, for snow/texture on painted land
  reliefScale = 20,       // mountain height exaggeration
  onReliefScaleChange,
  planetRadiusKm = 6371,
  peakKm = PEAK_KM,       // how high the highest mountain can be
  theme = null,          // map theme for the planet (land colours, default sea)
  labels = [],            // text labels on the globe (x, y are 0–1 across the world map)
  selectedLabelId = null,
  onSelectLabel,
  onAddLabelAt,
  onMoveLabel,
  onUpdateLabel,
  onDive,                 // zoomed right down onto a landmass: go on in its own view (see globeDive.js)
  arrive = null,          // come back up from a landmass: the spot to look at
  onShown,                // the globe stands there, over that spot
}) {
  const diveRef = useRef({});
  diveRef.current = { onDive, onShown };
  const arriveRef = useRef(arrive);
  const zoomRef = useRef(null); // (amount, x, y): zoom the round globe
  const labelsRef = useRef(labels);
  labelsRef.current = labels;
  const selectedLabelIdRef = useRef(selectedLabelId);
  selectedLabelIdRef.current = selectedLabelId;
  const labelCbRef = useRef({});
  labelCbRef.current = { onSelectLabel, onAddLabelAt, onMoveLabel, onUpdateLabel };
  const labelCanvasRef = useRef(null);
  const labelTextureRef = useRef(null);
  const labelDragRef = useRef(null); // { id, x, y } while a label is dragged
  const flatRef = useRef(null); // the flat world view (for its zoom buttons)
  const [flatZoom, setFlatZoom] = useState(1);
  const labelHandleRef = useRef(null); // { id, index, pts } while a point on a label's line is dragged
  const redrawLabels = () => {
    const c = labelCanvasRef.current;
    if (!c) return;
    const drag = labelDragRef.current, hd = labelHandleRef.current;
    const list = labelsRef.current.map((l) => (drag && l.id === drag.id ? { ...l, x: drag.x, y: drag.y }
      : hd && l.id === hd.id ? { ...l, path: JSON.stringify(hd.pts) } : l));
    drawGlobeLabels(c.getContext('2d'), c.width, c.height, list, editModeRef.current ? selectedLabelIdRef.current : null);
    if (labelTextureRef.current) labelTextureRef.current.needsUpdate = true;
  };
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const paintSourcesRef = useRef(paintSources);
  paintSourcesRef.current = paintSources;
  const biomeLookupRef = useRef(biomeLookup);
  biomeLookupRef.current = biomeLookup;
  const reliefFracRef = useRef(0);
  reliefFracRef.current = (peakKm / Math.max(100, planetRadiusKm || 6371)) * (reliefScale || 0);
  const pinsRef = useRef(pins);
  pinsRef.current = pins;
  const mountRef = useRef(null);
  const [hovered, setHovered] = useState(null);
  const [paintColor, setPaintColor] = useState('#1a5a8a');
  const [brushSize, setBrushSize] = useState(40);
  const [brushStrength, setBrushStrength] = useState(0.25);
  const [brushSoftness, setBrushSoftness] = useState(0.7);
  const [brushMode, setBrushMode] = useState('paint');
  const brushOptsRef = useRef({});
  brushOptsRef.current = { size: brushSize, color: paintColor, strength: brushStrength, softness: brushSoftness, mode: brushMode };
  // Set once the ocean has been painted here, so a late-arriving saved copy
  // never overwrites strokes made in this session.
  const oceanEditedRef = useRef(false);

  // Draws a saved ocean (data URL or uploaded file) onto the ocean canvas.
  // Files are fetched as blobs so the canvas stays exportable for saving.
  const oceanLoadSeqRef = useRef(0);
  const drawSavedOcean = async (src) => {
    const seq = ++oceanLoadSeqRef.current;
    let url = src;
    let objectUrl = null;
    try {
      if (!src.startsWith('data:')) {
        const res = await fetch(src);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        objectUrl = URL.createObjectURL(await res.blob());
        url = objectUrl;
      }
      const img = new Image();
      await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
      const canvas = oceanCanvasRef.current;
      const ctx = oceanCtxRef.current;
      if (!canvas || !ctx || oceanEditedRef.current || seq !== oceanLoadSeqRef.current) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      if (oceanTextureRef.current) oceanTextureRef.current.needsUpdate = true;
    } catch (err) {
      console.error('Could not load saved ocean colours', err);
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  };

  // Switching era shows that era's ocean; strokes and undo don't carry across.
  const shownOceanKeyRef = useRef(`${oceanKey}|${theme?.id || ''}`);
  useEffect(() => {
    const key = `${oceanKey}|${theme?.id || ''}`;
    if (shownOceanKeyRef.current === key) return;
    shownOceanKeyRef.current = key;
    oceanEditedRef.current = false;
    historyRef.current = historyRef.current.filter((item) => item.type !== 'paint');
    setUndoCount(historyRef.current.length);
    const canvas = oceanCanvasRef.current;
    const ctx = oceanCtxRef.current;
    if (!canvas || !ctx) return;
    oceanLoadSeqRef.current++;
    ctx.fillStyle = themeRef.current?.ocean || '#1a5a8a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (oceanTextureRef.current) oceanTextureRef.current.needsUpdate = true;
    if (oceanPaintData) drawSavedOcean(oceanPaintData);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oceanKey, oceanPaintData, theme?.id]);

  // The planet's saved ocean often arrives after the globe has been built.
  useEffect(() => {
    if (oceanPaintData && oceanCtxRef.current && !oceanEditedRef.current) drawSavedOcean(oceanPaintData);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oceanPaintData]);
  const oceanDirtyRef = useRef(false);
  const [flatView, setFlatView] = useState(!!arrive?.flat);
  const flatViewRef = useRef(false);
  flatViewRef.current = flatView;
  const controlsRef = useRef(null);
  useEffect(() => {
    if (controlsRef.current) controlsRef.current.enabled = !flatView;
    if (flatView) setHovered(null);
  }, [flatView]);
  const lastPaintPtRef = useRef(null);

  // Refs for live data — scene reads from these without re-initializing
  const continentsRef = useRef(continents);
  const editModeRef = useRef(editMode);
  const transformModeRef = useRef(transformMode);
  const oceanLevelRef = useRef(oceanLevel);
  const selectedIdRef = useRef(null);
  const onSelectContinentRef = useRef(onSelectContinent);
  const onUpdateContinentRef = useRef(onUpdateContinent);
  const onDeleteContinentRef = useRef(onDeleteContinent);
  const onDeleteTradeRouteRef = useRef(onDeleteTradeRoute);
  const oceanPaintDataRef = useRef(oceanPaintData);
  const onSaveOceanPaintRef = useRef(onSaveOceanPaint);
  const paintColorRef = useRef(paintColor);
  const brushSizeRef = useRef(brushSize);
  const oceanCanvasRef = useRef(null);
  const oceanCtxRef = useRef(null);
  const oceanTextureRef = useRef(null);
  const isPaintingRef = useRef(false);
  // Undo history: each entry restores the globe to how it was before one change.
  const historyRef = useRef([]);
  const [undoCount, setUndoCount] = useState(0);
  const pushHistory = (item) => {
    historyRef.current = [...historyRef.current.slice(-49), item];
    setUndoCount(historyRef.current.length);
  };
  const onRestoreContinentRef = useRef(onRestoreContinent);
  onRestoreContinentRef.current = onRestoreContinent;

  continentsRef.current = continents;
  editModeRef.current = editMode;
  transformModeRef.current = transformMode;
  oceanLevelRef.current = oceanLevel;
  onSelectContinentRef.current = onSelectContinent;
  onUpdateContinentRef.current = onUpdateContinent;
  onDeleteContinentRef.current = onDeleteContinent;
  onDeleteTradeRouteRef.current = onDeleteTradeRoute;
  oceanPaintDataRef.current = oceanPaintData;
  onSaveOceanPaintRef.current = onSaveOceanPaint;
  paintColorRef.current = paintColor;
  brushSizeRef.current = brushSize;

  // Scene internals
  const continentGroupRef = useRef(null);
  const sphereRef = useRef(null);
  const selectionMeshRef = useRef(null);
  const continentDataRef = useRef([]);
  const tradeRouteGroupRef = useRef(null);
  const tradeRoutesRef = useRef(tradeRoutes);
  tradeRoutesRef.current = tradeRoutes;

  const RADIUS = 3;
  const LINE_HIT_THRESHOLD = 0.2;

  // ── Rebuild continent meshes from current data ────────────────────────
  // Only rebuild meshes when terrain actually changes. Position/scale edits are
  // applied in place, so routine saves don't make the globe blink and reload.
  const terrainSigRef = useRef('');
  const buildGenRef = useRef(0);
  const territoriesRef = useRef(territories);
  territoriesRef.current = territories;
  const terrsFor = (mapId) => (territoriesRef.current || []).filter((t) => t.map_id === mapId);
  const ownRoutesRef = useRef(ownRoutes); ownRoutesRef.current = ownRoutes;
  const routesFor = (mapId) => (ownRoutesRef.current || []).filter((r) => r.map_id === mapId);
  const paintSig = (id) => (paintSourcesRef.current?.[id] || []).map((src) => `${src.length}:${src.slice(-24)}`).join(',');
  const terrainSig = (list) => (list || [])
    .map((c) => `${c.id}|${c.heightmap_url || ''}|${c.cols}|${c.rows}|${c.sea_level}|${c.seed}|${c.canvas_data?.length || 0}|`
      + terrsFor(c.id).map((t) => `${t.id}:${t.color}:${t.points}`).join(',') + '|' + routesFor(c.id).map((r) => `${r.color}:${r.width}:${r.points}`).join(',') + `|${paintSig(c.id)}`)
    .join(';') + `#${biomeLookupRef.current?.signature || ''}#${themeRef.current?.id || ''}`;

  function syncContinents() {
    const list = continentsRef.current || [];
    const sig = terrainSig(list);
    if (sig !== terrainSigRef.current || continentDataRef.current.length !== list.length) {
      rebuildContinents();
      return;
    }
    list.forEach((c) => {
      const cd = continentDataRef.current.find((d) => d.continent.id === c.id);
      if (!cd) return;
      const prev = cd.continent;
      const moved = prev.globe_lat !== c.globe_lat || prev.globe_lng !== c.globe_lng
        || prev.globe_scale !== c.globe_scale || prev.globe_rotation !== c.globe_rotation
        || prev._lift !== c._lift; // a floating island changed level
      cd.continent = { ...c };
      cd.mesh.userData.continent = c;
      if (moved && cd.loaded) rebuildContinentGeometry(cd);
    });
  }

  function rebuildContinents() {
    const group = continentGroupRef.current;
    if (!group) return;
    terrainSigRef.current = terrainSig(continentsRef.current);
    const gen = ++buildGenRef.current;

    // Dispose old children
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.geometry?.dispose();
      if (child.material) {
        child.material.map?.dispose();
        child.material.dispose();
      }
    }
    continentDataRef.current = [];

    const list = continentsRef.current;
    if (!list || list.length === 0) return;

    list.forEach((c, i) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
      );
      // Fixed draw order — otherwise overlapping patches swap and flicker as the camera moves
      mesh.renderOrder = 1 + (c.order_index ?? i);
      mesh.userData = { continent: c };
      group.add(mesh);

      const cd = { mesh, continent: { ...c }, loaded: false, baseAspect: 1 };
      continentDataRef.current.push(cd);

      // Primary path: per-vertex colors sampled from terrain data.
      // No texture image → no UV distortion or pinching at any latitude.
      const applyTerrain = (rawTerrain, aspect) => {
        if (!mountRef.current || gen !== buildGenRef.current) return;
        // Land cut off by the map border gets the same open-ocean growth as the
        // 2D map; the patch grows to match so the land keeps its size.
        let terrainData = rawTerrain;
        cd.scaleBoost = 1;
        const g = growTerrain(rawTerrain.heightmap, rawTerrain.cols, rawTerrain.rows, rawTerrain.seaLevel);
        if (g) {
          const seed = c.seed || 'default';
          terrainData = {
            heightmap: g.grid, cols: g.cols, rows: g.rows, seaLevel: rawTerrain.seaLevel,
            moisture: generateMoisture(g.cols, g.rows, seed, g.grid, rawTerrain.seaLevel),
            temperature: generateTemperature(g.cols, g.rows, seed),
          };
          cd.scaleBoost = (g.cols - 1) / (g.cols - 1 - 2 * g.px);
          aspect = g.cols / g.rows;
        }
        cd.baseAspect = aspect || 1;
        // Same clean-up as the studio map — tiny dips must not paint as specks
        const cleaned = fillSmallLakes(
          terrainData.heightmap, terrainData.cols, terrainData.rows, terrainData.seaLevel,
          Math.max(4, Math.round(terrainData.cols * terrainData.rows * 0.0003))
        );
        const baseCanvas = buildContinentTexture({ ...terrainData, heightmap: cleaned }, Math.max(1, Math.min(2, 1400 / terrainData.cols)), themeRef.current);
        // Mountains on the globe follow this (smoothed) grid
        cd.relief = { heightmap: smoothGrid(cleaned, terrainData.cols, terrainData.rows, 2), cols: terrainData.cols, rows: terrainData.rows, seaLevel: terrainData.seaLevel };
        // Era kingdom borders, shifted into the ocean-padded texture when it grew
        const remap = g
          ? (u, v) => [(g.px + u * (rawTerrain.cols - 1) * g.kx) / (g.cols - 1), (g.py + v * (rawTerrain.rows - 1) * g.ky) / (g.rows - 1)]
          : null;
        // Texture = terrain, then painted biomes (shaded and snow-capped like the 2D map), then borders.
        const compose = (paint) => {
          const canvas = document.createElement('canvas');
          canvas.width = baseCanvas.width; canvas.height = baseCanvas.height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(baseCanvas, 0, 0);
          if (paint) {
            const [u0, v0] = remap ? remap(0, 0) : [0, 0];
            const [u1, v1] = remap ? remap(1, 1) : [1, 1];
            ctx.globalCompositeOperation = 'source-atop';
            ctx.drawImage(paint, u0 * canvas.width, v0 * canvas.height, (u1 - u0) * canvas.width, (v1 - v0) * canvas.height);
            ctx.globalCompositeOperation = 'source-over';
          }
          // Inked themes outline the coast on the globe too: a dark copy of the land,
          // nudged a pixel each way, slipped underneath it.
          const ink = themeRef.current?.coast && themeRef.current.id !== 'atlas' ? themeRef.current.coast.color : null;
          if (ink) {
            const sil = document.createElement('canvas');
            sil.width = canvas.width; sil.height = canvas.height;
            const sctx = sil.getContext('2d');
            sctx.drawImage(canvas, 0, 0);
            sctx.globalCompositeOperation = 'source-in';
            sctx.fillStyle = ink;
            sctx.fillRect(0, 0, sil.width, sil.height);
            ctx.globalCompositeOperation = 'destination-over';
            const d = Math.max(1, Math.round(canvas.width / 900));
            for (const [ox, oy] of [[-d, 0], [d, 0], [0, -d], [0, d], [-d, -d], [d, d], [-d, d], [d, -d]]) ctx.drawImage(sil, ox, oy);
            ctx.globalCompositeOperation = 'source-over';
          }
          drawTerritoriesOnTexture(canvas, terrsFor(c.id), c.width || 800, c.height || 600, remap);
          drawRoutesOnTexture(canvas, routesFor(c.id), c.width || 800, c.height || 600, remap);
          return canvas;
        };
        const canvas = compose(null);
        // A high-resolution texture instead of per-vertex colours, which could
        // only hold one colour per mesh vertex and looked blocky.
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = 8;
        tex.flipY = false; // the patch UVs already run top-down, like the 2D map
        cd.terrain = null;
        mesh.material.dispose();
        mesh.material = new THREE.MeshBasicMaterial({
          map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false,
        });
        const sources = paintSourcesRef.current?.[c.id] || [];
        if (sources.length) {
          loadPaintStack(sources, c.width || 800, c.height || 600).then((paint) => {
            if (!paint || !mountRef.current || gen !== buildGenRef.current) return;
            const smoothRaw = { ...rawTerrain, heightmap: smoothGrid(rawTerrain.heightmap, rawTerrain.cols, rawTerrain.rows, 3) };
            const lookup = biomeLookupRef.current;
            const finished = themePaint(lookup ? finishPaint(paint, smoothRaw, rawTerrain.seaLevel, lookup) : paint, themeRef.current || { paint: 'normal' }, 'globe');
            tex.image = compose(finished);
            tex.needsUpdate = true;
          }).catch((err) => console.error('Could not load painted terrain for the globe', err));
        }
        cd.loaded = true;
        rebuildContinentGeometry(cd);
      };

      // Fallback for legacy maps with only pre-rendered image data
      const applyTextureCanvas = (canvas) => {
        if (!canvas || !mountRef.current || gen !== buildGenRef.current) return;
        drawTerritoriesOnTexture(canvas, terrsFor(c.id), c.width || 800, c.height || 600, null);
        drawRoutesOnTexture(canvas, routesFor(c.id), c.width || 800, c.height || 600, null);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = 8;
        tex.needsUpdate = true;
        cd.baseAspect = canvas.width / canvas.height;
        cd.terrain = null;
        mesh.material.dispose();
        mesh.material = new THREE.MeshBasicMaterial({
          map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false,
        });
        cd.loaded = true;
        rebuildContinentGeometry(cd);
      };

      const showPlaceholder = () => {
        if (gen !== buildGenRef.current) return;
        cd.baseAspect = 1;
        cd.terrain = null;
        mesh.material.dispose();
        mesh.material = new THREE.MeshBasicMaterial({
          color: 0x8a7a5a, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false,
        });
        cd.loaded = true;
        rebuildContinentGeometry(cd);
      };

      let parsed = null;
      try {
        parsed = c.canvas_data ? JSON.parse(c.canvas_data) : null;
      } catch (e) {}

      const seaLevel = parsed?.seaLevel ?? 0.4;

      // Sculpted terrain stored as a heightmap file is the authoritative grid.
      if (c.heightmap_url && c.cols) {
        fetchHeightmapBytes(c.heightmap_url)
          .then((bytes) => {
            if (!mountRef.current) return;
            const seed = parsed?.seed || c.seed || 'default';
            const heightmap = bytesToHeightmap(bytes, c.cols, c.rows);
            const sl = parsed?.seaLevel ?? c.sea_level ?? 0.4;
            applyTerrain({
              heightmap,
              moisture: generateMoisture(c.cols, c.rows, seed, heightmap, sl),
              temperature: generateTemperature(c.cols, c.rows, seed),
              cols: c.cols,
              rows: c.rows,
              seaLevel: sl,
            }, c.cols / c.rows);
          })
          .catch(() => showPlaceholder());
      } else if ((parsed?.heightmap || parsed?.heightmapEncoded) && parsed?.cols) {
        const heightmap = parsed.heightmapEncoded
          ? decodeHeightmap(parsed.heightmapEncoded, parsed.cols, parsed.rows)
          : parsed.heightmap;
        const seed = parsed.seed || c.seed || 'default';
        // Regenerate from seed if not stored (new compact format omits these)
        const moisture = parsed.moisture || generateMoisture(parsed.cols, parsed.rows, seed, heightmap, seaLevel);
        const temperature = parsed.temperature || generateTemperature(parsed.cols, parsed.rows, seed);
        applyTerrain({
          heightmap,
          moisture,
          temperature,
          cols: parsed.cols, rows: parsed.rows,
          seaLevel,
        }, parsed.cols / parsed.rows);
      } else if (parsed?.imageData) {
        loadContinentTexture(parsed.imageData).then((canvas) => {
          if (canvas) applyTextureCanvas(canvas);
          else showPlaceholder();
        });
      } else if (c.seed) {
        const GRID_W = 400;
        const GRID_H = Math.round(GRID_W * 0.75);
        const hm = generateTerrain(GRID_W, GRID_H, c.seed);
        const mo = generateMoisture(GRID_W, GRID_H, c.seed, hm, 0.4);
        const tp = generateTemperature(GRID_W, GRID_H, c.seed);
        applyTerrain({
          heightmap: hm, moisture: mo, temperature: tp,
          cols: GRID_W, rows: GRID_H, seaLevel: 0.4,
        }, GRID_W / GRID_H);
      } else {
        showPlaceholder();
      }
    });
  }

  // A landform is drawn as it is on its own map, in the planet's map style, and named once it has a name of its own.
  function pictureOf(p) {
    const l = landformById(p.landform);
    return l ? { type: p.landform, state: p._state, themeId: themeRef.current?.id || 'atlas', name: p.label && p.label !== l.name ? p.label : '', size: Math.max(0.4, Math.min(2.5, p.size || 1)) } : null;
  }
  const firstOf = (pic) => pic.size + (pic.name ? 2 : 0) + (pic.type === 'volcano' ? 0.5 : 0);

  // Pins of every landmass, placed where their spot on the 2D map lands on the world.
  function flatPinItems() {
    const out = [];
    for (const p of pinsRef.current || []) {
      const cd = continentDataRef.current.find(d => d.continent.id === p.map_id);
      if (!cd?.loaded) continue;
      const { lat, lng } = mapPointToLatLng(cd.continent, cd, p.x, p.y);
      const picture = pictureOf(p);
      if (picture) { out.push({ id: p.id, lat, lng, picture, wide: ((cd.continent.globe_scale || 0.5) * 1.2 * (cd.baseAspect || 1) * 180) / Math.PI }); continue; }
      out.push({ id: p.id, lat, lng, label: p.label || '', color: p.color?.startsWith('#') ? p.color : '#f97316' });
    }
    const flat = flatRef.current;
    if (flat && mountRef.current) { // how large the landforms are, and which of them have room
      const px = 1 / flat.unitsPerPixel(mountRef.current.clientWidth), pics = out.filter((p) => p.picture);
      const free = withRoom(pics.map((p) => { p.scale = pictureScale(p.wide * px) * ((1 / px) * flat.view.zoom) / 0.22; return { id: p.id, x: p.lng * px, y: p.lat * px, r: 15 * p.picture.size * pictureScale(p.wide * px), first: firstOf(p.picture) }; }));
      pics.forEach((p) => { p.hidden = !free.has(p.id); });
    }
    return out;
  }

  // The same landforms on the round globe: standing up towards the eye, only on the side that faces it.
  const landformSpritesRef = useRef(new Map());
  function drawLandforms(sphere, camera, height) {
    const kept = landformSpritesRef.current, seen = new Set(), found = [], v = new THREE.Vector3(), eye = camera.position, px = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    sphere.updateMatrixWorld();
    for (const p of pinsRef.current || []) {
      const picture = pictureOf(p), cd = picture && continentDataRef.current.find((d) => d.continent.id === p.map_id); if (!cd?.loaded || cd.mesh.visible === false) continue; seen.add(p.id);
      const key = JSON.stringify(picture); let e = kept.get(p.id);
      if (e?.key !== key) { if (e) dropLandform(e); const made = landformSprite(picture), sprite = new THREE.Sprite(made.mat); sprite.center.set(...made.center); sprite.renderOrder = 99990; sprite.visible = false; sphere.add(sprite); e = { key, sprite, size: made.size }; kept.set(p.id, e); }
      const { lat, lng } = mapPointToLatLng(cd.continent, cd, p.x, p.y), a = (lat * Math.PI) / 180, b = (lng * Math.PI) / 180, r = RADIUS * (1.004 + (cd.continent._lift || 0));
      e.sprite.position.set(Math.cos(a) * Math.cos(b) * r, Math.sin(a) * r, Math.cos(a) * Math.sin(b) * r); e.sprite.visible = false; e.sprite.getWorldPosition(v);
      const deep = v.length(); if (v.dot(eye) < deep * deep * 1.02) continue; // behind the edge of the world
      const away = v.distanceTo(eye), k = pictureScale(((cd.continent.globe_scale || 0.5) * 1.2 * RADIUS * (cd.baseAspect || 1) * px) / away); v.project(camera); if (Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) continue;
      found.push({ id: p.id, e, x: ((v.x + 1) / 2) * height * camera.aspect, y: ((1 - v.y) / 2) * height, r: 15 * picture.size * k, first: firstOf(picture), scale: (k * away) / px / sphere.scale.x });
    }
    const free = withRoom(found); for (const f of found) { f.e.sprite.visible = free.has(f.id); f.e.sprite.scale.set(f.e.size[0] * f.scale, f.e.size[1] * f.scale, 1); }
    kept.forEach((e, id) => { if (!seen.has(id)) { dropLandform(e); kept.delete(id); } });
  }
  const dropLandform = (e) => { e.sprite.removeFromParent(); e.sprite.material.map.dispose(); e.sprite.material.dispose(); };

  function rebuildContinentGeometry(cd) {
    const c = cd.continent;
    const scale = (c.globe_scale || 0.5) * (cd.scaleBoost || 1);
    const aspect = cd.baseAspect || 1;
    cd.mesh.geometry.dispose();
    cd.mesh.geometry = createSpherePatchGeometry(
      RADIUS * (1.003 + (c._lift || 0)), // floating islands hover at their level
      c.globe_lat || 0, c.globe_lng || 0,
      1.2 * scale, 1.2 * scale * aspect,
      c.globe_rotation || 0,
      128,
      cd.terrain,
      cd.relief && reliefFracRef.current > 0 ? { ...cd.relief, scale: reliefFracRef.current } : null
    );
    updateFloatExtras(cd);
  }

  // A floating island's shadow on the ground below it and the rocky underside
  // hanging beneath it, both shaped from the island's own land.
  function updateFloatExtras(cd) {
    const group = continentGroupRef.current;
    (cd.extras || []).forEach((m) => { group?.remove(m); m.geometry.dispose(); m.material.dispose(); });
    cd.extras = [];
    const lift = cd.continent._lift || 0;
    if (!lift || !group || !cd.relief) return;
    const src = cd.mesh.geometry;
    const pos = src.attributes.position, uv = src.attributes.uv;
    const { heightmap, cols, rows, seaLevel } = cd.relief;
    // The rock hangs deepest under the heart of the island and rises to meet
    // its coast, so it closes onto the land with no gap to see through.
    // (Worked out once per terrain: dragging the island rebuilds this every frame.)
    if (cd.coast?.relief !== cd.relief) {
      const dist = coastDistance(cd.relief);
      let maxD = 1;
      for (const v of dist) if (v !== Infinity && v > maxD) maxD = v;
      cd.coast = { relief: cd.relief, dist, maxD, ocean: oceanCells(cd.relief) };
    }
    const { dist, maxD, ocean } = cd.coast;
    const n = pos.count;
    const lPos = new Float32Array(n * 3), lCol = new Float32Array(n * 4);
    // The rock is as deep as the island is wide (an upturned mountain), never
    // reaching the ground: one map cell in globe units, times the cells from
    // the coast to the island's heart.
    const cellR = (RADIUS * 1.2 * (cd.continent.globe_scale || 0.5) * (cd.scaleBoost || 1)) / Math.max(1, rows - 1);
    const keelDepth = Math.min(maxD * cellR * 1.3, RADIUS * lift * 0.85);
    const sPos = new Float32Array(n * 3), sCol = new Float32Array(n * 4);
    const kPos = new Float32Array(n * 3), kCol = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const len = Math.hypot(x, y, z) || 1;
      const ux = uv.getX(i), vy = uv.getY(i);
      const ci = Math.min(rows - 1, Math.round(vy * (rows - 1))) * cols + Math.min(cols - 1, Math.round(ux * (cols - 1)));
      // Part of the island: its land and its lakes (only the open sea is cut away).
      const land = ocean[ci] ? 0 : 1;
      const lake = land && bilinearSample(heightmap, cols, rows, ux * (cols - 1), vy * (rows - 1)) <= seaLevel ? 1 : 0;
      lPos.set([x, y, z], i * 3);
      lCol.set([0.24, 0.52, 0.78, lake], i * 4);
      // Shadow: straight down on the surface.
      const g = (RADIUS * 1.0034) / len;
      sPos.set([x * g, y * g, z * g], i * 3);
      sCol.set([0, 0, 0, land * 0.38], i * 4);
      // Underside: deepest under the heart of the land, meeting the coast.
      const t = Math.min(1, (dist[ci] || 0) / maxD);
      const depth = keelDepth * Math.pow(t, 0.6);
      const k = (len - depth) / len;
      kPos.set([x * k, y * k, z * k], i * 3);
      const shade = 0.78 - 0.38 * t;
      kCol.set([0.42 * shade, 0.34 * shade, 0.27 * shade, land], i * 4);
    }
    const make = (positions, colors, material, order) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
      geo.setIndex(src.index.clone());
      const mesh = new THREE.Mesh(geo, material);
      mesh.renderOrder = order;
      group.add(mesh);
      cd.extras.push(mesh);
    };
    make(sPos, sCol, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), 400);
    // Solid rock: cut to the land by its alpha, drawn opaque so nothing shows through it.
    make(kPos, kCol, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: false, alphaTest: 0.5, side: THREE.DoubleSide }), 401);
    // The island's lakes: water lying on the rock (the land texture leaves them clear).
    make(lPos, lCol, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: false, alphaTest: 0.5, side: THREE.DoubleSide }), 402);
    // The island itself (which writes no depth) is drawn after its shadow and
    // underside, so the rock below never shows through its land.
    cd.mesh.renderOrder = 450 + (cd.continent.order_index ?? 0);
  }

  function updateSelectionMesh() {
    const sel = selectionMeshRef.current;
    if (!sel) return;
    if (!selectedIdRef.current) { sel.visible = false; return; }
    const cd = continentDataRef.current.find(d => d.continent.id === selectedIdRef.current);
    if (!cd || !cd.loaded) { sel.visible = false; return; }
    sel.geometry = cd.mesh.geometry;
    sel.position.set(0, 0, 0);
    sel.rotation.set(0, 0, 0);
    sel.scale.setScalar(1.02);
    sel.visible = true;
  }

  // ── Initialize scene once on mount ────────────────────────────────────
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const start = (w, h) => {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 1000);
      camera.position.set(0, 2, 8);

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, byDetail(1.25, 2, 3)));
      renderer.setClearColor(0x050810, 1);
      mount.appendChild(renderer.domElement);

      const controls = new OrbitControls(camera, renderer.domElement);
      // No damping: the globe stops the moment you let go instead of drifting.
      controls.enableDamping = false;
      // The wheel is handled below: it slows down near the ground, which OrbitControls can't do for a ball.
      controls.enableZoom = false;
      controls.minDistance = 3;
      controls.maxDistance = 20;
      controls.enablePan = false;
      controls.enabled = !flatViewRef.current;
      controlsRef.current = controls;

      // Ocean sphere — paintable canvas texture (independent of planet color)
      const oceanCanvas = document.createElement('canvas');
      oceanCanvas.width = 1024;
      oceanCanvas.height = 512;
      const oceanCtx = oceanCanvas.getContext('2d');
      oceanCtx.fillStyle = themeRef.current?.ocean || '#1a5a8a';
      oceanCtx.fillRect(0, 0, oceanCanvas.width, oceanCanvas.height);
      oceanCanvasRef.current = oceanCanvas;
      oceanCtxRef.current = oceanCtx;

      if (oceanPaintDataRef.current) drawSavedOcean(oceanPaintDataRef.current);

      const oceanTexture = new THREE.CanvasTexture(oceanCanvas);
      oceanTexture.colorSpace = THREE.SRGBColorSpace;
      oceanTextureRef.current = oceanTexture;
      const flat = createFlatWorld(oceanTexture);
      flatRef.current = flat;
      flat.fit(w, h);

      const sphereGeo = new THREE.SphereGeometry(RADIUS, 96, 96);
      const sphereMat = new THREE.MeshBasicMaterial({
        map: oceanTexture,
        color: 0xffffff,
      });
      const sphere = new THREE.Mesh(sphereGeo, sphereMat);
      sphere.scale.setScalar(0.97 + oceanLevelRef.current * 0.06);
      sphereRef.current = sphere;
      scene.add(sphere);

      // Text labels: a transparent world-map canvas wrapped just over the planet,
      // drawn on top of the land (the far side is culled, so it never shows through).
      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 4096;
      labelCanvas.height = 2048;
      labelCanvasRef.current = labelCanvas;
      const labelTexture = new THREE.CanvasTexture(labelCanvas);
      labelTexture.colorSpace = THREE.SRGBColorSpace;
      labelTexture.anisotropy = 4;
      labelTextureRef.current = labelTexture;
      const labelSphere = new THREE.Mesh(
        new THREE.SphereGeometry(RADIUS * 1.002, 96, 96),
        new THREE.MeshBasicMaterial({ map: labelTexture, transparent: true, depthTest: false, depthWrite: false }),
      );
      labelSphere.renderOrder = 99998;
      sphere.add(labelSphere);
      flat.setLabelTexture?.(labelTexture);
      redrawLabels();

      // Atmosphere
      scene.add(new THREE.Mesh(
        new THREE.SphereGeometry(RADIUS * 1.04, 128, 64),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(oceanColor || '#3a6a9a'),
          transparent: true, opacity: 0.12, side: THREE.BackSide,
        })
      ));

      // Continent group — rebuilt on data change
      const group = new THREE.Group();
      continentGroupRef.current = group;
      sphere.add(group);

      // Selection outline
      const selectionMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({
          color: 0x00bbff, transparent: true, opacity: 0.3,
          side: THREE.DoubleSide, depthWrite: false,
        })
      );
      selectionMesh.visible = false;
      selectionMesh.renderOrder = 10000;
      selectionMeshRef.current = selectionMesh;
      sphere.add(selectionMesh);

      rebuildContinents();

      // Interaction
      const raycaster = new THREE.Raycaster();
      const mouse = new THREE.Vector2();
      let dragging = null;
      let pointerDownPos = null;

      const toNDC = (e) => {
        const rect = renderer.domElement.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      };

      // The flat map uses its own camera and meshes; everything else is shared.
      const flatOn = () => flatViewRef.current;
      const activeCam = () => (flatOn() ? flat.camera : camera);
      const continentTargets = () => (flatOn() ? flat.continentMeshes() : continentDataRef.current.filter(d => d.loaded).map(d => d.mesh));
      const cdOf = (mesh) => mesh.userData.cd || continentDataRef.current.find(d => d.mesh === mesh);
      const routeLines = () => (flatOn() ? [] : (tradeRouteGroupRef.current?.userData?.lines || []));
      const wrapLng = (l) => ((((l % 360) + 540) % 360) - 180);
      const flatLatLng = (hit) => ({ lat: hit.point.y, lng: wrapLng(-hit.point.x) });

      const getSphereIntersect = (e) => {
        toNDC(e);
        raycaster.setFromCamera(mouse, activeCam());
        return raycaster.intersectObjects(flatOn() ? flat.oceans : [sphere]);
      };

      const paintAtPoint = (e) => {
        const canvas = oceanCanvasRef.current;
        const ctx = oceanCtxRef.current;
        const texture = oceanTextureRef.current;
        if (!canvas || !ctx || !texture) return null;

        const hits = getSphereIntersect(e);
        if (hits.length === 0) return null;

        const uv = hits[0].uv;
        if (!uv) return null;

        const pt = { x: uv.x * canvas.width, y: (1 - uv.y) * canvas.height };
        if (e.altKey) { setPaintColor(pickOceanColor(ctx, pt.x, pt.y)); return pt; }
        strokeOcean(ctx, canvas.width, canvas.height, lastPaintPtRef.current, pt, brushOptsRef.current);
        lastPaintPtRef.current = pt;
        oceanDirtyRef.current = true; // texture uploads once per frame, not per pointer event
        return pt;
      };

      // Labels tool: click empty sea or land to add a label, drag a label to move it.
      const labelPoint = (e) => {
        // Only the planet itself (not the landmass patches on it), so the map position is exact.
        toNDC(e);
        raycaster.setFromCamera(mouse, activeCam());
        const hit = (flatOn() ? raycaster.intersectObjects(flat.oceans, false) : raycaster.intersectObject(sphere, false))[0];
        return hit?.uv ? { x: hit.uv.x, y: 1 - hit.uv.y } : null;
      };

      // Flat map: drag to pan (anywhere when just viewing; on open sea when
      // arranging, so landmasses can still be dragged), wheel to zoom.
      let flatPan = null;
      const startFlatPan = (e) => {
        flatPan = { x: e.clientX, y: e.clientY, vx: flat.view.x, vy: flat.view.y };
        renderer.domElement.setPointerCapture?.(e.pointerId);
        renderer.domElement.style.cursor = 'grabbing';
      };
      // ── Zooming, all the way down ──
      const TAN = Math.tan((camera.fov * Math.PI) / 360);
      const ground = () => RADIUS * sphere.scale.x, high = () => camera.position.length() - ground();
      const lowest = () => ground() * Math.max(0.066, reliefFracRef.current + Math.max(0, ...continentDataRef.current.map((d) => d.continent._lift || 0)) + 0.03); // always above the highest mountain
      const inSight = () => (flatOn() ? (((flat.camera.top - flat.camera.bottom) / flat.view.zoom) * Math.PI) / 180 : (2 * high() * TAN) / ground()); // radians of the planet from top to bottom of the view
      const stand = (h) => {
        camera.position.setLength(ground() + Math.max(lowest(), Math.min(17, h)));
        const now = high(); controls.rotateSpeed = Math.min(1, 0.044 * now * (1 + now * 0.7)); // the ground keeps up with the hand
        const near = Math.max(0.005, Math.min(0.1, now * 0.1)); if (near !== camera.near) { camera.near = near; camera.updateProjectionMatrix(); }
      };
      let zoomLeft = 0, zoomX = 0, zoomY = 0, dived = false, arrivedAt = 0;
      const under = new THREE.Vector3(), ball = new THREE.Sphere(new THREE.Vector3(), 1);
      const spotUnder = () => { camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); ball.radius = ground(); mouse.set(zoomX, zoomY); raycaster.setFromCamera(mouse, camera); return raycaster.ray.intersectSphere(ball, under) ? under.clone().normalize() : null; };
      const zoomBall = (k) => { // k > 0: nearer, towards what is under the pointer
        const aim = k > 0 && (zoomX || zoomY) ? spotUnder() : null; stand(high() * Math.exp(-k)); if (!aim) return;
        for (let i = 0; i < 3; i++) { const now = spotUnder(); if (!now) return; const far = camera.position.length(); camera.position.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(now, aim)); const lim = far * 0.996; if (Math.abs(camera.position.y) > lim) { camera.position.y = Math.sign(camera.position.y) * lim; camera.position.setLength(far); } }
      };
      zoomRef.current = (k, x = 0, y = 0) => { zoomLeft = Math.max(-3, Math.min(1.2, (zoomLeft * k < 0 ? 0 : zoomLeft) + k)); zoomX = x; zoomY = y; };
      // Low enough over a landmass: carry on in its own 3D view, from this very spot.
      const tryDive = () => {
        if (dived || arriveRef.current || editModeRef.current || !diveRef.current.onDive) return;
        const seen = inSight(), cam = activeCam(); cam.updateMatrixWorld(); mouse.set(0, 0); raycaster.setFromCamera(mouse, cam); const met = new Map();
        raycaster.intersectObjects(continentTargets(), false).forEach((h) => { const cd = cdOf(h.object); if (cd && h.uv && h.object.visible && !met.has(cd)) met.set(cd, h.uv); });
        const low = (3 * lowest() * TAN) / ground();
        const found = [...met].map(([cd, uv]) => {
          const boost = cd.scaleBoost || 1, r = cd.relief, fx = 0.5 + (uv.x - 0.5) * boost, fy = 0.5 + (uv.y - 0.5) * boost, tall = PATCH * (cd.continent.globe_scale || 0.5);
          const land = r ? bilinearSample(r.heightmap, r.cols, r.rows, uv.x * (r.cols - 1), uv.y * (r.rows - 1)) > r.seaLevel : true;
          const from = land ? Math.min(0.75, Math.max(tall * 0.7, Math.min(low, tall * 3.5))) : Math.max(tall * 0.25, Math.min(low, tall * 1.2)); // (over its sea: later, so an island further on can be reached first)
          return { cd, fx, fy, tall, land, ok: fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1 && seen <= from };
        }).filter((q) => q.ok).sort((a, b) => b.land - a.land || a.tall - b.tall)[0];
        if (!found) return;
        const c = found.cd.continent, x = found.fx * (c.width || 800), y = found.fy * (c.height || 600);
        dived = true; zoomLeft = 0;
        diveRef.current.onDive({ id: c.id, name: c.name, x, y, share: seen / found.tall, az: northOn(c, found.cd, x, y), flat: flatOn(), shot: takeShot(renderer, flatOn() ? flat.scene : scene, cam) });
      };
      controls.addEventListener('end', tryDive);
      // Back from a landmass: stand over the spot that was in view there.
      const comeUp = () => {
        const a = arriveRef.current, all = continentDataRef.current, cd = all.find((d) => d.continent.id === a.id); arrivedAt ||= performance.now(); const waited = performance.now() - arrivedAt;
        if (cd?.loaded) {
          const { lat, lng } = mapPointToLatLng(cd.continent, cd, a.x, a.y), wide = a.share * PATCH * (cd.continent.globe_scale || 0.5);
          if (a.flat) { flat.setView({ zoom: (((flat.camera.top - flat.camera.bottom) * Math.PI) / 180) / wide, x: -lng, y: lat }); setFlatZoom(flat.view.zoom); }
          camera.position.copy(latLngToVec3(Math.max(-85, Math.min(85, lat)), lng, 1)); stand((wide * ground()) / (2 * TAN));
        }
        if ((cd?.loaded && all.every((d) => d.loaded)) || waited > 6000) { arriveRef.current = null; requestAnimationFrame(() => requestAnimationFrame(() => diveRef.current.onShown?.())); }
      };
      // Two fingers: pinch
      const fingers = new Map(); let spread = 0;
      const pinch = (e) => {
        if (e.pointerType !== 'touch') return; if (e.type === 'pointerdown' || (e.type === 'pointermove' && fingers.has(e.pointerId))) fingers.set(e.pointerId, e); else if (e.type !== 'pointermove') fingers.delete(e.pointerId);
        if (fingers.size !== 2) { spread = 0; return; }
        const [a, b] = [...fingers.values()], wide = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (spread && wide && !flatOn()) zoomRef.current(Math.log(wide / spread)); else if (spread && wide) { flat.zoomAt(wide / spread); setFlatZoom(flat.view.zoom); if (wide > spread) tryDive(); } spread = wide;
      };
      const PINCH = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'];
      PINCH.forEach((t) => renderer.domElement.addEventListener(t, pinch));
      stand(high());
      if (import.meta.env.DEV) window.__globe = { camera, flat, high, inSight };

      const onWheel = (e) => {
        e.preventDefault();
        const lines = e.deltaMode ? 30 : 1;
        if (!flatOn()) { const r = renderer.domElement.getBoundingClientRect(); zoomRef.current(Math.max(-0.6, Math.min(0.6, -e.deltaY * lines * (e.ctrlKey ? 0.01 : 0.0018))), ((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); return; }
        const rect = renderer.domElement.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1, ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
        flat.zoomAt(Math.exp(-e.deltaY * 0.0015), nx, ny);
        setFlatZoom(flat.view.zoom);
        if (e.deltaY < 0) tryDive();
      };
      flat.dive = tryDive;
      renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

      const onPointerDown = (e) => {
        if (flatOn() && (e.button === 1 || (e.button === 0 && !editModeRef.current))) { startFlatPan(e); return; }
        if (flatOn() && e.button === 0 && editModeRef.current && ['move', 'scale', 'rotate', 'delete'].includes(transformModeRef.current || 'move')) {
          toNDC(e);
          raycaster.setFromCamera(mouse, activeCam());
          if (!raycaster.intersectObjects(continentTargets()).length) { startFlatPan(e); return; }
        }
        if (editModeRef.current && transformModeRef.current === 'label') {
          const p = labelPoint(e);
          if (!p) return;
          const c = labelCanvasRef.current;
          const lctx = c.getContext('2d');
          // A point (or "+") on the selected label's line: shape the line.
          const selLabel = labelsRef.current.find((l) => l.id === selectedLabelIdRef.current);
          const h = hitGlobeHandle(lctx, c.width, c.height, selLabel, p.x, p.y);
          if (h) {
            const pts = h.kind === 'point' ? [...h.ctrl] : [...h.ctrl.slice(0, h.index + 1), h.local, ...h.ctrl.slice(h.index + 1)];
            labelHandleRef.current = { id: selLabel.id, index: h.kind === 'point' ? h.index : h.index + 1, pts, moved: false };
            controls.enabled = false;
            renderer.domElement.setPointerCapture?.(e.pointerId);
            return;
          }
          const hit = hitGlobeLabel(lctx, c.width, c.height, labelsRef.current, p.x, p.y);
          if (hit) {
            labelCbRef.current.onSelectLabel?.(hit.id);
            labelDragRef.current = { id: hit.id, start: p, ox: hit.x ?? 0.5, oy: hit.y ?? 0.5, x: hit.x ?? 0.5, y: hit.y ?? 0.5, moved: false };
            controls.enabled = false;
            renderer.domElement.setPointerCapture?.(e.pointerId);
          } else {
            labelCbRef.current.onSelectLabel?.(null);
            labelCbRef.current.onAddLabelAt?.(p.x, p.y);
          }
          return;
        }
        if (editModeRef.current && transformModeRef.current === 'paint') {
          if (e.altKey) { paintAtPoint(e); return; }
          isPaintingRef.current = true;
          lastPaintPtRef.current = null;
          // Snapshot as a canvas copy — much faster than encoding an image on every stroke start
          const snap = document.createElement('canvas');
          snap.width = oceanCanvasRef.current.width;
          snap.height = oceanCanvasRef.current.height;
          snap.getContext('2d').drawImage(oceanCanvasRef.current, 0, 0);
          pushHistory({ type: 'paint', before: snap });
          oceanEditedRef.current = true;
          renderer.domElement.setPointerCapture?.(e.pointerId);
          controls.enabled = false;
          paintAtPoint(e);
          return;
        }
        if (editModeRef.current && transformModeRef.current === 'delete') {
          toNDC(e);
          raycaster.setFromCamera(mouse, activeCam());
          const landHits = raycaster.intersectObjects(continentTargets());
          if (landHits.length > 0) {
            const cd = cdOf(landHits[0].object);
            if (cd) {
              selectedIdRef.current = cd.continent.id;
              updateSelectionMesh();
              pushHistory({ type: 'hide', continent: cd.continent });
              onDeleteContinentRef.current?.(cd.continent);
            }
            return;
          }
          const lines = routeLines();
          if (lines.length > 0) {
            const prevThreshold = raycaster.params.Line.threshold;
            raycaster.params.Line.threshold = LINE_HIT_THRESHOLD;
            const routeHits = raycaster.intersectObjects(lines, false);
            raycaster.params.Line.threshold = prevThreshold;
            const route = routeHits[0]?.object?.userData?.route;
            if (route?.key) onDeleteTradeRouteRef.current?.(route.key);
          }
          return;
        }
        toNDC(e);
        raycaster.setFromCamera(mouse, activeCam());
        const hits = raycaster.intersectObjects(continentTargets());
        if (hits.length > 0) {
          const cd = cdOf(hits[0].object);
          if (!cd) return;
          const grabHit = flatOn() ? getSphereIntersect(e)[0] : null;
          selectedIdRef.current = cd.continent.id;
          updateSelectionMesh();
          if (editModeRef.current) {
            dragging = {
              cd,
              startPointerX: e.clientX,
              startPointerY: e.clientY,
              startScale: cd.continent.globe_scale || 0.5,
              startRotation: cd.continent.globe_rotation || 0,
              grab: grabHit ? flatLatLng(grabHit) : null,
              before: {
                globe_lat: cd.continent.globe_lat, globe_lng: cd.continent.globe_lng,
                globe_scale: cd.continent.globe_scale, globe_rotation: cd.continent.globe_rotation || 0,
              },
            };
            controls.enabled = false;
          }
          pointerDownPos = { x: e.clientX, y: e.clientY };
        } else {
          selectedIdRef.current = null;
          updateSelectionMesh();
        }
      };

      const onPointerMove = (e) => {
        if (flatPan) {
          const k = flat.unitsPerPixel(renderer.domElement.clientWidth);
          flat.setView({ x: flatPan.vx - (e.clientX - flatPan.x) * k, y: flatPan.vy + (e.clientY - flatPan.y) * k });
          return;
        }
        const hd = labelHandleRef.current;
        if (hd) {
          const p = labelPoint(e);
          const lab = labelsRef.current.find((l) => l.id === hd.id);
          if (p && lab) {
            const c = labelCanvasRef.current;
            hd.pts = hd.pts.map((q, i) => (i === hd.index ? toLabelLocal(lab, p.x, p.y, c.width, c.height) : q));
            hd.moved = true;
            redrawLabels();
          }
          return;
        }
        const ld = labelDragRef.current;
        if (ld) {
          const p = labelPoint(e);
          if (p) {
            let dx = p.x - ld.start.x;
            if (dx > 0.5) dx -= 1; if (dx < -0.5) dx += 1;
            ld.x = (((ld.ox + dx) % 1) + 1) % 1;
            ld.y = Math.max(0.03, Math.min(0.97, ld.oy + (p.y - ld.start.y)));
            ld.moved = true;
            redrawLabels();
          }
          return;
        }
        if (editModeRef.current && transformModeRef.current === 'label') {
          const p = labelPoint(e);
          const c = labelCanvasRef.current;
          const over = p && hitGlobeLabel(c.getContext('2d'), c.width, c.height, labelsRef.current, p.x, p.y);
          renderer.domElement.style.cursor = over ? 'move' : p ? 'text' : 'default';
          setHovered(null);
          return;
        }
        if (isPaintingRef.current) {
          // Off the globe: break the stroke so it doesn't streak across when it comes back
          if (!paintAtPoint(e)) lastPaintPtRef.current = null;
          return;
        }
        if (editModeRef.current && transformModeRef.current === 'paint') {
          renderer.domElement.style.cursor = 'crosshair';
          setHovered(null);
          return;
        }
        if (dragging) {
          const cd = dragging.cd;
          const tm = transformModeRef.current;
          if (tm === 'move') {
            const hits = getSphereIntersect(e);
            if (hits.length > 0) {
              let lat, lng;
              if (flatOn()) {
                // Flat map: move by how far the pointer travelled since grabbing
                const p = flatLatLng(hits[0]);
                const g = dragging.grab || p;
                lat = (dragging.before.globe_lat || 0) + (p.lat - g.lat);
                lng = wrapLng((dragging.before.globe_lng || 0) + wrapLng(p.lng - g.lng));
              } else {
                ({ lat, lng } = vec3ToLatLng(sphere.worldToLocal(hits[0].point.clone())));
              }
              cd.continent.globe_lat = Math.max(-85, Math.min(85, lat));
              cd.continent.globe_lng = lng;
              rebuildContinentGeometry(cd);
              updateSelectionMesh();
              setHovered({ ...cd.continent });
            }
          } else if (tm === 'scale') {
            const dy = e.clientY - dragging.startPointerY;
            cd.continent.globe_scale = Math.max(0.1, Math.min(3, dragging.startScale * (1 - dy * 0.005)));
            rebuildContinentGeometry(cd);
            updateSelectionMesh();
            setHovered({ ...cd.continent });
          } else if (tm === 'rotate') {
            const dx = e.clientX - dragging.startPointerX;
            let rot = dragging.startRotation + dx * 0.5;
            if (rot > 180) rot -= 360;
            if (rot < -180) rot += 360;
            cd.continent.globe_rotation = rot;
            rebuildContinentGeometry(cd);
            updateSelectionMesh();
            setHovered({ ...cd.continent });
          }
          return;
        }

        toNDC(e);
        raycaster.setFromCamera(mouse, activeCam());
        const hits = raycaster.intersectObjects(continentTargets());
        if (hits.length > 0) {
          const cd = cdOf(hits[0].object);
          setHovered(cd?.continent || null);
          renderer.domElement.style.cursor = (editModeRef.current && transformModeRef.current !== 'delete') ? 'grab' : 'pointer';
        } else if (editModeRef.current && transformModeRef.current === 'delete') {
          const lines = routeLines();
          let overRoute = false;
          if (lines.length > 0) {
            const prevThreshold = raycaster.params.Line.threshold;
            raycaster.params.Line.threshold = LINE_HIT_THRESHOLD;
            overRoute = raycaster.intersectObjects(lines, false).length > 0;
            raycaster.params.Line.threshold = prevThreshold;
          }
          setHovered(overRoute ? { isRoute: true, name: 'Trade route' } : null);
          renderer.domElement.style.cursor = overRoute ? 'pointer' : 'default';
        } else {
          setHovered(null);
          renderer.domElement.style.cursor = flatOn() ? 'grab' : 'default';
        }
      };

      const onPointerUp = (e) => {
        if (flatPan) {
          flatPan = null; tryDive();
          renderer.domElement.releasePointerCapture?.(e.pointerId);
          renderer.domElement.style.cursor = 'grab';
          return;
        }
        const hd = labelHandleRef.current;
        if (hd) {
          labelHandleRef.current = null;
          renderer.domElement.releasePointerCapture?.(e.pointerId);
          controls.enabled = !flatOn();
          if (hd.moved) {
            const path = JSON.stringify(hd.pts);
            labelsRef.current = labelsRef.current.map((l) => (l.id === hd.id ? { ...l, path } : l));
            labelCbRef.current.onUpdateLabel?.(hd.id, { path });
          }
          redrawLabels();
          return;
        }
        const ld = labelDragRef.current;
        if (ld) {
          labelDragRef.current = null;
          renderer.domElement.releasePointerCapture?.(e.pointerId);
          controls.enabled = !flatOn();
          if (ld.moved) {
            const id = ld.id, x = Math.round(ld.x * 10000) / 10000, y = Math.round(ld.y * 10000) / 10000;
            labelsRef.current = labelsRef.current.map((l) => (l.id === id ? { ...l, x, y } : l));
            labelCbRef.current.onMoveLabel?.(id, x, y);
          }
          redrawLabels();
          return;
        }
        if (isPaintingRef.current) {
          isPaintingRef.current = false;
          lastPaintPtRef.current = null;
          renderer.domElement.releasePointerCapture?.(e.pointerId);
          controls.enabled = !flatOn();
          if (onSaveOceanPaintRef.current && oceanCanvasRef.current) {
            try {
              const dataUrl = oceanCanvasRef.current.toDataURL('image/png');
              onSaveOceanPaintRef.current(dataUrl);
            } catch (err) {}
          }
          return;
        }
        if (!dragging) return;
        const wasDrag = pointerDownPos && (Math.abs(e.clientX - pointerDownPos.x) > 4 || Math.abs(e.clientY - pointerDownPos.y) > 4);
        controls.enabled = !flatOn();
        if (wasDrag && onUpdateContinentRef.current) {
          const c = dragging.cd.continent;
          pushHistory({ type: 'transform', id: c.id, before: dragging.before });
          onUpdateContinentRef.current(c.id, {
            globe_lat: c.globe_lat,
            globe_lng: c.globe_lng,
            globe_scale: c.globe_scale,
            globe_rotation: c.globe_rotation || 0,
          });
        } else if (!wasDrag && !editModeRef.current && onSelectContinentRef.current) {
          onSelectContinentRef.current(dragging.cd.continent);
        }
        dragging = null;
        pointerDownPos = null;
      };

      // Right-click a point on the selected label's line to remove it.
      const onContextMenu = (e) => {
        if (!(editModeRef.current && transformModeRef.current === 'label')) return;
        const p = labelPoint(e);
        const selLabel = labelsRef.current.find((l) => l.id === selectedLabelIdRef.current);
        if (!p || !selLabel) return;
        const c = labelCanvasRef.current;
        const h = hitGlobeHandle(c.getContext('2d'), c.width, c.height, selLabel, p.x, p.y);
        if (h?.kind !== 'point') return;
        e.preventDefault();
        if (h.ctrl.length <= 2) return;
        const path = JSON.stringify(h.ctrl.filter((_, i) => i !== h.index));
        labelsRef.current = labelsRef.current.map((l) => (l.id === selLabel.id ? { ...l, path } : l));
        labelCbRef.current.onUpdateLabel?.(selLabel.id, { path });
        redrawLabels();
      };
      renderer.domElement.addEventListener('contextmenu', onContextMenu);
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointercancel', onPointerUp);

      let raf, last = performance.now();
      const animate = () => {
        raf = requestAnimationFrame(animate);
        const nowT = performance.now(), dt = Math.min(0.1, (nowT - last) / 1000); last = nowT;
        if (arriveRef.current) comeUp();
        if (zoomLeft) { const some = still() || Math.abs(zoomLeft) < 0.002 ? zoomLeft : zoomLeft * (1 - Math.exp(-dt * 16)), part = Math.max(-0.4, Math.min(0.2, some)); /* never past the spot where the land takes over */ zoomLeft -= part; zoomBall(part); if (part > 0) tryDive(); }
        if (oceanDirtyRef.current && oceanTextureRef.current) {
          oceanTextureRef.current.needsUpdate = true;
          oceanDirtyRef.current = false;
        }
        // Animate trade route vehicles
        const trGroup = tradeRouteGroupRef.current;
        if (trGroup) {
          trGroup.children.forEach((child) => {
            if (child.userData && child.userData.curve) {
              child.userData.t += 0.003 * (child.userData.speed || 0.3);
              if (child.userData.t > 1) child.userData.t = 0;
              const pos = child.userData.curve.getPoint(child.userData.t);
              child.position.copy(pos);
            }
          });
        }
        if (flatViewRef.current) {
          flat.sync(continentDataRef.current);
          flat.setPins(flatPinItems());
          renderer.render(flat.scene, flat.camera);
          return;
        }
        updateSelectionMesh();
        controls.update();
        drawLandforms(sphere, camera, mount.clientHeight);
        renderer.render(scene, camera);
      };
      animate();

      const onResize = () => {
        const nw = mount.clientWidth, nh = mount.clientHeight;
        if (nw === 0 || nh === 0) return;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        flat.fit(nw, nh);
        renderer.setSize(nw, nh);
      };
      window.addEventListener('resize', onResize);

      return () => {
        cancelAnimationFrame(raf);
        landformSpritesRef.current.forEach(dropLandform); landformSpritesRef.current.clear();
        window.removeEventListener('resize', onResize);
        renderer.domElement.removeEventListener('contextmenu', onContextMenu);
        renderer.domElement.removeEventListener('wheel', onWheel);
        PINCH.forEach((t) => renderer.domElement.removeEventListener(t, pinch));
        controls.dispose(); zoomRef.current = null;
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointercancel', onPointerUp);
        if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
        flat.dispose();
        renderer.dispose(); renderer.forceContextLoss(); // (browsers only allow a few at once)
        continentGroupRef.current = null;
        sphereRef.current = null;
        selectionMeshRef.current = null;
      };
    };

    // Dimension guard
    let cleanup;
    const w = mount.clientWidth, h = mount.clientHeight;
    if (w > 0 && h > 0) {
      cleanup = start(w, h);
    } else {
      const ro = new ResizeObserver(() => {
        const nw = mount.clientWidth, nh = mount.clientHeight;
        if (nw > 0 && nh > 0) {
          ro.disconnect();
          cleanup = start(nw, nh);
        }
      });
      ro.observe(mount);
      cleanup = () => ro.disconnect();
    }

    return () => cleanup?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild continents when data changes
  useEffect(() => {
    syncContinents();
    rebuildTradeRoutes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [continents, territories, ownRoutes, paintSources, biomeLookup, theme?.id]);

  // Mountain height changes only reshape the patches.
  useEffect(() => {
    continentDataRef.current.forEach((cd) => { if (cd.loaded) rebuildContinentGeometry(cd); });
    updateSelectionMesh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reliefScale, planetRadiusKm, peakKm]);

  // Rebuild trade routes when route data changes
  useEffect(() => {
    rebuildTradeRoutes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tradeRoutes]);

  const routeSigRef = useRef(null);
  function rebuildTradeRoutes() {
    const sphere = sphereRef.current;
    if (!sphere) return;
    // Skip identical rebuilds — they reset every vehicle and made routes jump around
    const sig = (tradeRoutesRef.current || [])
      .map((r) => `${r.key}|${r.fromLat},${r.fromLng}|${r.toLat},${r.toLng}|${r.vehicle}`).join(';');
    if (sig === routeSigRef.current && (tradeRouteGroupRef.current || !sig)) return;
    routeSigRef.current = sig;

    // Remove old trade route group
    const oldGroup = tradeRouteGroupRef.current;
    if (oldGroup) {
      sphere.remove(oldGroup);
      oldGroup.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      });
    }

    const routes = tradeRoutesRef.current;
    if (!routes || routes.length === 0) {
      tradeRouteGroupRef.current = null;
      return;
    }

    const group = new THREE.Group();
    group.userData.lines = [];
    tradeRouteGroupRef.current = group;
    sphere.add(group);

    routes.forEach((route) => {
      const fromVec = latLngToVec3(route.fromLat, route.fromLng, RADIUS * 1.01);
      const toVec = latLngToVec3(route.toLat, route.toLng, RADIUS * 1.01);

      // Build a curved arc between the two points
      const distance = fromVec.distanceTo(toVec);
      const midPoint = fromVec.clone().add(toVec).multiplyScalar(0.5);
      const midLen = midPoint.length();
      if (midLen > 0) midPoint.multiplyScalar((RADIUS * 1.15 + distance * 0.1) / midLen);

      const curve = new THREE.QuadraticBezierCurve3(fromVec, midPoint, toVec);
      const points = curve.getPoints(50);
      const geo = new THREE.BufferGeometry().setFromPoints(points);
      const mat = new THREE.LineBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.6,
      });
      const line = new THREE.Line(geo, mat);
      line.userData = { route };
      group.add(line);
      group.userData.lines.push(line);

      // Settlement markers
      [fromVec, toVec].forEach((pos) => {
        const markerGeo = new THREE.SphereGeometry(0.05, 20, 14);
        const markerMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
        const marker = new THREE.Mesh(markerGeo, markerMat);
        marker.position.copy(pos);
        group.add(marker);
      });

      // Animated vehicle sprite
      const vehicleIcon = route.vehicle || '🐎';
      const sprite = makeVehicleSprite(vehicleIcon);
      sprite.userData = { curve, t: Math.random(), speed: route.speed || 0.3 };
      group.add(sprite);
    });
  }

  function makeVehicleSprite(emoji) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.font = '40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 32, 32);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.4, 0.4, 1);
    return sprite;
  }

  // Update ocean sphere scale + color
  useEffect(() => {
    if (sphereRef.current) {
      sphereRef.current.scale.setScalar(0.97 + oceanLevel * 0.06);
    }
  }, [oceanLevel]);

  // Ocean color is now controlled by the paintable canvas texture

  function undo() {
    const item = historyRef.current[historyRef.current.length - 1];
    if (!item) return;
    historyRef.current = historyRef.current.slice(0, -1);
    setUndoCount(historyRef.current.length);
    if (item.type === 'transform') {
      const cd = continentDataRef.current.find((d) => d.continent.id === item.id);
      if (cd) {
        Object.assign(cd.continent, item.before);
        if (cd.loaded) rebuildContinentGeometry(cd);
        updateSelectionMesh();
      }
      onUpdateContinentRef.current?.(item.id, item.before);
    } else if (item.type === 'paint') {
      const canvas = oceanCanvasRef.current;
      if (canvas) {
        oceanCtxRef.current.clearRect(0, 0, canvas.width, canvas.height);
        oceanCtxRef.current.drawImage(item.before, 0, 0, canvas.width, canvas.height);
        if (oceanTextureRef.current) oceanTextureRef.current.needsUpdate = true;
        onSaveOceanPaintRef.current?.(canvas.toDataURL('image/png'));
      }
    } else if (item.type === 'hide') {
      onRestoreContinentRef.current?.(item.continent);
    }
  }
  const undoRef = useRef(undo);
  undoRef.current = undo;

  // Ctrl/Cmd + Z undoes the last globe change while editing
  useEffect(() => {
    if (!editMode) return;
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z'
        && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        undoRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editMode]);

  // Redraw labels when they change, once their fonts have loaded.
  useEffect(() => {
    redrawLabels();
    const fonts = [...new Set(labels.map((l) => l.font).filter(Boolean))];
    if (fonts.length) Promise.all(fonts.map((f) => ensureFont(f, 48))).then(redrawLabels);
    // eslint-disable-next-line
  }, [labels, selectedLabelId, editMode]);

  const tm = editMode ? (transformMode || 'move') : 'move';
  const transformLabels = {
    move: 'Drag across the globe to reposition',
    scale: 'Drag up/down to scale',
    rotate: 'Drag left/right to rotate',
    delete: 'Click a continent or trade route to hide it from the globe',
    label: 'Click the sea or land to add a label · drag a label to move it · style it in the sidebar',
  };

  return (
    <div className="relative h-full w-full" style={{ background: 'radial-gradient(ellipse at center, #0d1424 0%, #050810 70%)' }}>
      <div ref={mountRef} className="h-full w-full" />

      {hovered && (
        <div className="pointer-events-none absolute left-1/2 top-6 -translate-x-1/2 rounded-lg px-4 py-2 text-sm font-medium backdrop-blur-md"
          style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', border: '1px solid hsl(var(--border))' }}>
          {hovered.name}
          {hovered.isRoute ? (
            <span className="ml-2 text-xs opacity-60">· click to hide</span>
          ) : editMode && (
            <span className="ml-2 text-xs opacity-60">
              · Lat: {Math.round(hovered.globe_lat || 0)}° · Lng: {Math.round(hovered.globe_lng || 0)}° · Scale: {(hovered.globe_scale || 0.5).toFixed(2)} · Rot: {Math.round(hovered.globe_rotation || 0)}°
            </span>
          )}
        </div>
      )}

      {editMode && (
        <div className="absolute top-4 left-4 flex gap-1 rounded-lg p-1 backdrop-blur-md"
          style={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))' }}>
          {[
            { mode: 'move', icon: Move, label: 'Move' },
            { mode: 'scale', icon: Maximize2, label: 'Scale' },
            { mode: 'rotate', icon: RotateCw, label: 'Rotate' },
            { mode: 'paint', icon: Paintbrush, label: 'Ocean' },
            { mode: 'label', icon: Type, label: 'Labels' },
            { mode: 'delete', icon: EyeOff, label: 'Hide' },
          ].map(({ mode, icon: Icon, label }) => (
            <button
              key={mode}
              onClick={() => onTransformModeChange?.(mode)}
              className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium"
              style={tm === mode
                ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                : { color: 'hsl(var(--muted-foreground))' }}
            >
              <Icon className="h-3 w-3" /> {label}
            </button>
          ))}
          <div className="mx-1 w-px self-stretch" style={{ background: 'hsl(var(--border))' }} />
          <button onClick={undo} disabled={!undoCount} title="Undo (Ctrl+Z)"
            className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium disabled:opacity-40"
            style={{ color: 'hsl(var(--muted-foreground))' }}>
            <Undo2 className="h-3 w-3" /> Undo
          </button>
        </div>
      )}

      {editMode && tm !== 'paint' && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs backdrop-blur-md"
          style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--muted-foreground))', border: '1px solid hsl(var(--border))' }}>
          {transformLabels[tm]}{tm !== 'delete' && tm !== 'label' && ' · Click a continent to select it'}
        </div>
      )}

      {editMode && tm === 'paint' && (
        <OceanPaintToolbar mode={brushMode} onMode={setBrushMode} color={paintColor} onColor={setPaintColor} size={brushSize} onSize={setBrushSize}
          strength={brushStrength} onStrength={setBrushStrength} softness={brushSoftness} onSoftness={setBrushSoftness} />
      )}

      <GlobeFlatToggle flat={flatView} onChange={setFlatView} />

      <div className="absolute bottom-16 right-4 flex flex-col items-center gap-1 rounded-lg p-1 backdrop-blur-md"
          style={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', color: 'hsl(var(--popover-foreground))' }}>
          <button type="button" onClick={() => { if (!flatView) { zoomRef.current?.(0.45); return; } flatRef.current?.zoomAt(1.4); setFlatZoom(flatRef.current?.view.zoom || 1); flatRef.current?.dive?.(); }}
            className="rounded p-1.5 hover:bg-[hsl(var(--muted))]" title="Zoom in (or scroll). Over a landmass it goes all the way down" aria-label="Zoom in"><Plus className="h-4 w-4" /></button>
          {flatView && <span className="text-[10px] tabular-nums opacity-70">{Math.round(flatZoom * 100)}%</span>}
          <button type="button" onClick={() => { if (!flatView) { zoomRef.current?.(-0.45); return; } flatRef.current?.zoomAt(1 / 1.4); setFlatZoom(flatRef.current?.view.zoom || 1); }}
            className="rounded p-1.5 hover:bg-[hsl(var(--muted))]" title="Zoom out (or scroll)" aria-label="Zoom out"><Minus className="h-4 w-4" /></button>
          <button type="button" onClick={() => { if (!flatView) { zoomRef.current?.(-Math.max(0, Math.log(5.25 / Math.max(0.01, controlsRef.current.object.position.length() - 3)))); return; } flatRef.current?.setView({ zoom: 1, x: 0, y: 0 }); setFlatZoom(1); }}
            className="rounded p-1.5 hover:bg-[hsl(var(--muted))]" title="Show the whole world" aria-label="Show the whole world"><Maximize className="h-4 w-4" /></button>
        </div>

      {onOceanLevelChange && !flatView && (
        <div className="absolute top-4 right-4 flex items-center gap-2 rounded-lg px-3 py-2 backdrop-blur-md"
          style={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))' }}>
          <Waves className="h-3.5 w-3.5" style={{ color: 'hsl(var(--muted-foreground))' }} />
          <span className="text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Ocean Level</span>
          <input type="range" min="0" max="1" step="0.05" value={oceanLevel}
            onChange={e => onOceanLevelChange(Number(e.target.value))}
            className="w-24" />
          {onReliefScaleChange && (
            <>
              <span className="ml-2 text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}
                title="How tall mountains stand off the globe. At 1× they're true to scale for this planet's size (almost flat); higher values exaggerate them so they can be seen.">
                Mountains
              </span>
              <input type="range" min="0" max="60" step="1" value={reliefScale}
                onChange={e => onReliefScaleChange(Number(e.target.value))} className="w-24" />
              <span className="w-8 text-xs tabular-nums" style={{ color: 'hsl(var(--muted-foreground))' }}>{reliefScale}×</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}