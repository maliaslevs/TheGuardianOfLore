import RulerMarks from '@/components/map/RulerMarks';
import { breathe, layOver, pictureScale, sheetFor } from '@/lib/mapPicture';
import ToolMenu from '@/components/ui/tool-menu';
import { cleanLand } from '@/lib/landmass';
import { drawBeach } from '@/lib/beachPaint';
import BeachPicker from '@/components/map/BeachPicker';
import useMeasure from '@/hooks/useMeasure';
import MeasurePanel from '@/components/map/MeasurePanel';
import React, { useRef, useEffect, useMemo, useState, useCallback } from 'react';
import { useMarkSpot } from '@/lib/tutorialSpot';
import { Waves, Undo2, Redo2, Sparkles, Save, Check, MountainSnow, Waypoints, Loader2, SlidersHorizontal, RefreshCw } from 'lucide-react';
import { generateTerrain, applyTectonicRanges } from '@/lib/tectonics';
import RangeBrushControls from '@/components/map/RangeBrushControls';
import TerrainToolBar, { SCULPT_TOOLS, PAINT_TOOLS } from '@/components/map/TerrainToolBar';
import { savedCliff, savedStep, saveCliff, saveStep, scaleCliff } from '@/lib/cliffHeight';
import { cliffReach, SHAPE_BRUSHES, SHAPE_BIOME, SHAPE_COVER, snapshotHeights, sculptShape, mesaTop } from '@/lib/shapeBrushes';
import { sprinkleLandforms } from '@/lib/landformSprinkle';
import { drawPaintDetail } from '@/lib/paintDetail';
import { hexToRgb } from '@/lib/biomes';
import { blendPaint, layPaint } from '@/lib/paintSoft';
import { paintShading } from '@/lib/paintFinish';
import useBiomes from '@/hooks/useBiomes';
import useKept from '@/hooks/useKept';
import { finishPaint } from '@/lib/paintFinish';
import { scaleBar, formatArea } from '@/lib/mapScale';
import AncientMapDecor from '@/components/map/AncientMapDecor';
import MapThemePicker from '@/components/map/MapThemePicker';
import { MAP_THEMES, themedShade, themePaint, drawAncientGlyphs, drawPaper } from '@/lib/mapThemes';
import BrushSliders from '@/components/map/BrushSliders';
import { LAYERS } from '@/components/map/mapLayers';
import { drawContours, territoryCells } from '@/lib/mapOverlays';
import { renderCrisp, drawCoastline, borderColor, EDGE_FADE } from '@/lib/mapStyle';
import { renderDetail } from '@/lib/detailRender';
import useStrokeRender from '@/hooks/useStrokeRender';
import { addCliff, addTerraces, goodCliff } from '@/lib/landscape/cliffs';
import { terraceDab, terraceLines } from '@/lib/terraces';
import { moveLake, unpackLake } from '@/lib/landscape/lakes';
import CliffMarks, { CaveMarks, LakeMarks } from '@/components/map/CliffMarks';
import BrushCursor, { cliffCursor } from '@/components/map/BrushCursor';
import { generateMoisture, generateTemperature, generateRivers, getBiome, computeShade, clamp, BIOMES, fillSmallLakes } from '@/lib/noise';
import { sculptMountainRange, adjustRanges } from '@/lib/mountainBrush';
import { stampTerrain } from '@/lib/terrainBrush';
import { decodeHeightmap } from '@/lib/heightmapCodec';
import { fetchHeightmapBytes, bytesToHeightmap } from '@/lib/heightmapFile';
import useMapSave, { mapSaving } from '@/hooks/useMapSave';
import { toast } from '@/components/ui/use-toast';
import steadySave from '@/lib/steadySave';
import { confirmDelete, confirmDialog } from '@/lib/dialogs';
import { buildSubMapTerrain } from '@/lib/subMapRegion';
import AreaSelectOverlay from '@/components/map/AreaSelectOverlay';
import SubMapOverlays from '@/components/map/SubMapOverlays';
import { growTerrain, resampleGrid, TARGET_COLS } from '@/lib/mapGrowth';
import useTerrainHistory from '@/hooks/useTerrainHistory';
import { shiftMapContent } from '@/lib/mapGrowthSync';
import ZoomControls from '@/components/map/ZoomControls';
import SubMapMarkers from '@/components/map/SubMapMarkers';
import MapGridAndPins from '@/components/map/MapGridAndPins';
import SkyIslandMarkers from '@/components/map/SkyIslandMarkers';
import TerritoryLayer from '@/components/map/TerritoryLayer';
import { SHORE, openLines, seaOf } from '@/lib/openCoast';
import TerritoryDrawOverlay from '@/components/map/TerritoryDrawOverlay';
import BorderEditOverlay from '@/components/map/BorderEditOverlay';
import RoadsOverlay from '@/components/map/RoadsOverlay';
import MapLabelsLayer from '@/components/map/MapLabelsLayer';
import { findRoadPath } from '@/lib/roadPath';
import { coastPoints, riverPoints, makeSnapper, territoryArea } from '@/lib/borderSnap';
import { parsePoints } from '@/lib/territoryTexture';
import PaintPalette from '@/components/map/PaintPalette';
import { recolourCanvas } from '@/lib/biomeRecolour';
import { traceRivers, followsRiver, riversFromPaths, serializePolylines, parsePolylines, heightSignature, drawRiverRibbon } from '@/lib/rivers';
import RiverPanel from '@/components/map/RiverPanel';
import { snapRiverToWater } from '@/lib/riverSnap';
import { tributariesFor, drawTributaries } from '@/lib/tributaries';
import TradeRouteOverlay from '@/components/TradeRouteOverlay';
import useMapKeybinds, { useMapHotkeys } from '@/hooks/useMapKeybinds';
import useKeyPan from '@/hooks/useKeyPan';
import { base44 } from '@/api/base44Client';
import { landMask, clipToLand, drawPaintOnLand, paintImageCanvas } from '@/lib/paintMask';
import { parseRiverLines } from '@/lib/mapCanvasHelpers';

const LIGHT_DIR = (() => {
  const dir = [-0.4, -0.4, 0.8];
  const len = Math.sqrt(dir[0] ** 2 + dir[1] ** 2 + dir[2] ** 2);
  return dir.map(d => d / len);
})();

// Land brushes edit the terrain grid; the rest edit the paint overlay only.
const BRUSH_TOOLS = ['raise', 'lower', 'add', 'remove', 'mountain', 'ranges', 'smooth', 'level', 'weather', 'terrace', 'rugged', 'paint', ...SHAPE_BRUSHES];
// Width (river w) a hand-drawn river is drawn at.
export const RIVER_SIZES = { stream: 0.22, river: 0.5, great: 1.1 };

const MAX_ZOOM = 40; // when the map has no real-world scale
// How close you can zoom: down to this many feet across 100 screen pixels
// (about the size of a house on a landmass; closer still on a sub-map).
const CLOSEST_FT = { landmass: 50, submap: 10 };
// Browsers mis-draw a layer past about 16 million pixels, so the zoomed
// map (its size × zoom) has to stay under that; huge continents stop a little
// short of 50 ft (zoom into a sub-map to get closer).
const MAX_LAYER_PX = 16e6;
const MAX_UNDO = 50; // terrain edits kept for undo/redo
const DIVE_ZOOM = 16; // zooming this far onto a settlement opens it

export default function WorldMapCanvas({ pictureRef = null, landRef = null, onCoastNames = null, mapData, onRulers, measuring = false, onMeasureClose, peakKm, onPeak, beach = null, beachKind = '', onBeach, onMapChange, pins = [], onPinPlace, mode = 'review', onPinClick, onPinMove, tradeRoutes = [], universeId, onRiversChange, maps = [], onEnterSubMap, onZoomOut, onCreateSubMap, onPinsChange, areaKind, onAreaKind, onSubMapsChange, territories = [], drawingTerritory = false, onTerritoryDrawn, onCancelTerritory, onTerritoriesShifted, eraPaint = null, onEraLayersShifted, kmPerUnit = null, units = 'mi', theme = MAP_THEMES.atlas, themePicker = null, borderEdit = false, borderStyle, selectedTerritoryId = null, onSelectTerritory, onTerritoryEdit, snapBorders = true, onToggleSnap, onDrawBorder, subMapRequest = null, roadsLayer = null, labelsLayer = null, onPreview = null, onTerritoryNamePath = null, onPinBiomes = null, onTerritoryLabelClick = null, onPaintRecolour = null, paintOnly = false, skyIslands = [], onOpenSky = null, riverEras = null, onSprinkleLandforms = null, onUndoSprinkle = null, biomeProbeRef = null }) {
  useMarkSpot('map2d');
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [tool, setTool] = useState('pan');
  const [brushSize, setBrushSize] = useState(30);
  const [brushStrength, setBrushStrength] = useState(0.08);
  const [cliffDrop, setDrop] = useState(savedCliff), setCliffDrop = (v) => { setDrop(v); saveCliff(v); };
  const [terraceStep, setStep] = useState(savedStep), setTerraceStep = (v) => { setStep(v); saveStep(v); };
  const [brushHardness, setBrushHardness] = useState(0.5);
  const [seaLevel, setSeaLevel] = useState(0.4);
  const [brushCursor, setBrushCursor] = useState(false);
  const brushPosRef = useRef(null);
  const cursorElRef = useRef(null);
  const [showRivers, setShowRivers] = useState(true);

  const [isDrawing, setIsDrawing] = useState(false);
  const [showHillshade, setShowHillshade] = useState(true);
  const [showContours, setShowContours] = useState(false);
  const [paintColor, setPaintColor] = useState(`rgb(${BIOMES.forest.color.join(',')})`);
  const [isErasing, setIsErasing] = useState(false);
  const [activeLayer, setActiveLayer] = useState('terrain');
  const territoriesRef = useRef(territories); territoriesRef.current = territories;
  const [zoom, setZoom] = useState(1);
  const [landStep, setLandStep] = useState(0); // counts redrawings of the land, so climbs are measured again
  const [landFrac, setLandFrac] = useState(0); // land share of the map, for the area readout
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [awaiting, setAwaiting] = useState(false);
  const [savedAgain, setSavedAgain] = useState(0); // counts waits for this map's own save
  const [rivers, setRivers] = useState([]);
  // Rivers through the eras: a river can start in one era (founded_era_id) and
  // be gone from a later one (until_era_id). riverEras = { eras, eraId, existsIn }.
  const riverErasRef = useRef(riverEras);
  riverErasRef.current = riverEras;
  const hasStoredRiversRef = useRef(false); // stored rivers (in any era) replace the procedural ones
  const courseRef = useRef(null); // a river's new course being drawn: { name, color }
  const [riverTool, setRiverTool] = useState(false);
  const [riverColor, setRiverColor] = useState('#8fe0ff');
  const [showRiverPanel, setShowRiverPanel] = useState(false);
  const [autoBusy, setAutoBusy] = useState(false);
  const [rangeHeight, setRangeHeight] = useState(0.5);
  const [rangeDensity, setRangeDensity] = useState(0.5);
  const strokeRef = useRef(false); // a terrain stroke is in progress
  const procRiversRef = useRef(null); // last procedural river set, reused mid-stroke
  const panStart = useRef({ x: 0, y: 0, px: 0, py: 0 });

  const terrainRef = useRef(null); // { heightmap, moisture, temperature, cols, rows, seed }
  const history = useTerrainHistory(terrainRef, MAX_UNDO);
  const { histState } = history;
  const saveToHistory = history.save;
  const paintCanvasRef = useRef(null);
  const offscreenRef = useRef(null);
  const crispCacheRef = useRef({});
  const displayRef = useRef(null); // cleaned terrain the map is drawn from
  const detailCanvasRef = useRef(null);
  const detailTimerRef = useRef(null);
  const [detailRect, setDetailRect] = useState(null);
  const lastPos = useRef({ x: 0, y: 0 });
  const levelTargetRef = useRef(0); // height the Level brush evens toward
  const shapeOrigRef = useRef(null); // the heightmap as a shaping stroke began
  const shapeStrokeRef = useRef({}); // a shaping stroke's own state (dune wind, mesa top)
  const [shapePaint, setShapePaint] = useState(true); // Glacier and Dunes also paint ice and sand
  const [follow, setFollow] = useKept('trees_follow_paint', true), followRef = useRef(follow); followRef.current = follow; // painting a biome replaces the trees planted there
  const [blending, setBlending] = useState(false); // paint mode Blend: biomes run softly into each other (see paintSoft)
  const [blendAmount, setBlendAmount] = useState(0.8);
  const blendRef = useRef(null); // this stroke's: the paint before it, how strongly each spot was blended, and where land is
  const [riverSize, setRiverSize] = useState('river'); // size a hand-drawn river is drawn at
  const riverSizeRef = useRef(RIVER_SIZES.river);
  riverSizeRef.current = RIVER_SIZES[riverSize] || RIVER_SIZES.river;
  const pendingPosRef = useRef(null);
  const strokeFrameRef = useRef(0);
  const paintDirtyRef = useRef(false);
  const terrainDirtyRef = useRef(false);
  const drawingRiverRef = useRef(null); // in-progress polyline, grid coordinates
  const riverDrawingRef = useRef(false);
  const riverLinesRef = useRef([]); // parsed polylines for the renderer
  const riversRef = useRef([]); // river records (toolbar + naming)
  const riverColorRef = useRef('#8fe0ff');
  const paintDataRef = useRef(null); // last encoded paint layer, kept so terrain saves never drop it
  const autoSigRef = useRef('');
  const paintRectRef = useRef(null); // where the stored paint layer sits (map units)
  const paintLoadedRef = useRef(false);
  // Era mode: the paint canvas holds only this era's own strokes; the base map's
  // paint and earlier eras' layers are composited into an underlay beneath it.
  // paintDataRef always keeps the base map's paint, which landmass saves store.
  const eraPaintRef = useRef(eraPaint);
  eraPaintRef.current = eraPaint;
  const eraModeRef = useRef(!!eraPaint);
  // Painted biomes: colour -> biome, and a counter bumped whenever paint changes
  // so the finished (shaded, snow-capped) paint is only rebuilt when needed.
  const biomeSet = useBiomes(universeId);
  const biomeLookupRef = useRef(biomeSet.lookup);
  biomeLookupRef.current = biomeSet.lookup;
  const paintRevRef = useRef(0);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  // Which biome is painted at a map point (for the ancient map's drawn forests).
  const paintSampleRef = useRef({ key: null, data: null, w: 0, h: 0 });
  const biomeAt = (src) => {
    if (!src) return null;
    const key = `${paintRevRef.current}|${src.width}`;
    const cache = paintSampleRef.current;
    if (cache.key !== key) {
      try {
        cache.data = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, src.width, src.height).data;
        cache.w = src.width; cache.h = src.height; cache.key = key;
      } catch { return null; }
    }
    return (x, y) => {
      const px = Math.min(cache.w - 1, Math.max(0, Math.round((x / W) * cache.w)));
      const py = Math.min(cache.h - 1, Math.max(0, Math.round((y / H) * cache.h)));
      const i = (py * cache.w + px) * 4;
      if (cache.data[i + 3] < 128) return null;
      return biomeLookupRef.current(cache.data[i], cache.data[i + 1], cache.data[i + 2]).id;
    };
  };
  const mergedPaintRef = useRef(null);
  const underlayCanvasRef = useRef(null);
  const snapshotPendingRef = useRef(false); // this era's layer is becoming a snapshot (not saved yet)
  const eraLoadedSigRef = useRef(null);
  const eraOwnUrlRef = useRef(null);
  const pendingExtraRef = useRef({}); // record fields to send with the next save
  const treeMovesRef = useRef(null); // trees planted on the 3D map, and how this map has grown since they were loaded
  const seaLevelRef = useRef(0.4);
  // Saves always target the map the terrain was loaded for — never whichever
  // map happens to be open when an older callback or upload finishes.
  const mapDataRef = useRef(mapData);
  const onMapChangeRef = useRef(onMapChange);
  const terrainOwnerRef = useRef(null); // id of the map the terrain in terrainRef belongs to
  mapDataRef.current = mapData;
  onMapChangeRef.current = onMapChange;
  riverColorRef.current = riverColor;
  seaLevelRef.current = seaLevel;

  const W = mapData?.width || 800;
  const H = mapData?.height || 600;
  const RENDER_SCALE = 2; // 2× internal resolution — browser downscales to CSS size for supersampled sharpness
  const RW = W * RENDER_SCALE;
  const RH = H * RENDER_SCALE;

  // Grid resolution — high enough for sharp output, low enough for instant rendering
  const GRID_W = TARGET_COLS;
  const GRID_H = Math.round(GRID_W * (H / W));

  // The paint overlay lives in canvas_data; the terrain grid may live in a file.
  const loadPaintLayer = (data) => {
    const canvas = paintCanvasRef.current;
    paintDataRef.current = data?.paintData || null;
    if (eraPaintRef.current) { eraLoadedSigRef.current = null; loadEraPaint(eraPaintRef.current); return; }
    canvasEraKeyRef.current = null; // the canvas now holds the base map's paint, not an era's
    paintDirtyRef.current = false;
    paintRectRef.current = null;
    paintLoadedRef.current = false;
    if (!canvas) return;
    const pctx = canvas.getContext('2d');
    pctx.clearRect(0, 0, W, H);
    if (!data?.paintData) { paintLoadedRef.current = true; return; }
    const { paintData } = data, mapId = mapDataRef.current?.id;
    loadImage(paintData).then((img) => {
      if (paintDataRef.current !== paintData || mapDataRef.current?.id !== mapId || eraModeRef.current) return; // another map or era was opened meanwhile
      const early = paintDirtyRef.current; // strokes made before it arrived stay on top of it
      const r = paintRectRef.current || { x: 0, y: 0, w: W, h: H };
      if (early) pctx.globalCompositeOperation = 'destination-over'; else pctx.clearRect(0, 0, W, H);
      pctx.imageSmoothingEnabled = false; // keep biome colours exact
      pctx.drawImage(img, r.x, r.y, r.w, r.h);
      pctx.globalCompositeOperation = 'source-over';
      // Older saves were JPEGs, which turn unpainted (transparent) areas black — clear that back out.
      if (data.paintData.startsWith('data:image/jpeg')) {
        const id = pctx.getImageData(0, 0, W, H), d = id.data;
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 40) d[i + 3] = 0;
        pctx.putImageData(id, 0, 0);
        paintDirtyRef.current = true;
      }
      paintLoadedRef.current = true;
      paintRevRef.current++;
      const grew = !!paintRectRef.current; if (grew) paintDirtyRef.current = true; // map grew before it loaded
      renderMap();
      if (early || grew) persistMap();
    }).catch((err) => { console.error(err); toast({ title: 'The painting could not be loaded', description: 'It is safe. Reload the page to see it; until then, new painting on this map is not kept.', variant: 'destructive' }); });
  };

  // Loads an image from a data URL or an uploaded file (fetched as a blob so the
  // canvas stays exportable).
  const loadImage = async (src) => {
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
      return img;
    } finally {
      if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    }
  };

  // Shows a landmass as it is in an era: base paint and earlier eras underneath,
  // this era's own strokes on the editable paint canvas.
  // Era paint this canvas saved itself, and which era the canvas holds: a layer
  // coming back from our own save must not be reloaded over the canvas (strokes
  // painted while it uploaded would be wiped and never saved).
  const savedEraUrlsRef = useRef(new Set());
  const canvasEraKeyRef = useRef(null);
  const loadEraPaint = async (ep) => {
    const sig = `${ep.key}|${ep.ownUrl || ''}|${ep.underlayUrls.join(',')}|${ep.includeBase !== false && paintDataRef.current ? paintDataRef.current.length : 0}`;
    if (eraLoadedSigRef.current === sig) return;
    eraLoadedSigRef.current = sig;
    const canvas = paintCanvasRef.current;
    if (!canvas) return;
    const under = underlayCanvasRef.current || (underlayCanvasRef.current = document.createElement('canvas'));
    under.width = W; under.height = H;
    const uctx = under.getContext('2d');
    try {
      // Under a snapshot (this era's or an earlier one's) the base map's paint doesn't show.
      const sources = [ep.includeBase !== false ? paintDataRef.current : null, ...ep.underlayUrls].filter(Boolean);
      const imgs = (await Promise.all(sources.map(loadImage))).map((img, i) => paintImageCanvas(img, sources[i], W, H));
      // Same era, and its layer is one we saved (or there are unsaved strokes):
      // keep the canvas as it is and only refresh what shows underneath.
      const keepOwn = canvasEraKeyRef.current === ep.key && (savedEraUrlsRef.current.has(ep.ownUrl) || paintDirtyRef.current);
      const own = !keepOwn && ep.ownUrl ? await loadImage(ep.ownUrl) : null;
      if (eraLoadedSigRef.current !== sig) return; // a newer era was chosen meanwhile
      uctx.clearRect(0, 0, W, H);
      imgs.forEach((img) => layPaint(uctx, img));
      if (keepOwn) { paintRevRef.current++; renderMap(); return; }
      const pctx = canvas.getContext('2d');
      pctx.clearRect(0, 0, W, H);
      pctx.imageSmoothingEnabled = false;
      if (own) pctx.drawImage(own, 0, 0, W, H);
      eraOwnUrlRef.current = ep.ownUrl;
      canvasEraKeyRef.current = ep.key;
      paintRevRef.current++;
      paintDirtyRef.current = false;
      paintLoadedRef.current = true;
      renderMap();
    } catch (e) {
      console.error('Could not load era paint', e);
      toast({ title: 'Could not load this era\'s painting', description: 'Reload the page to try again.', variant: 'destructive' });
    }
  };

  // Saves this era's own strokes as its layer.
  const saveEraPaint = () => {
    const ep = eraPaintRef.current;
    const canvas = paintCanvasRef.current;
    if (!ep || !canvas || !paintDirtyRef.current) return;
    paintDirtyRef.current = false;
    let dataUrl;
    try { dataUrl = canvas.toDataURL('image/png'); } catch (e) { return; } // lossless: colours name the biome
    const snap = snapshotPendingRef.current;
    ep.onSave(dataUrl, ep.key, snap ? { snapshot: true } : undefined)
      .then((url) => {
        savedEraUrlsRef.current.add(url);
        if (snap) snapshotPendingRef.current = false;
        if (eraPaintRef.current?.key === ep.key) {
          eraOwnUrlRef.current = url;
          eraLoadedSigRef.current = `${ep.key}|${url}|${ep.underlayUrls.join(',')}|${ep.includeBase !== false && paintDataRef.current ? paintDataRef.current.length : 0}`;
        }
      })
      .catch((err) => {
        console.error(err);
        if (eraPaintRef.current?.key === ep.key) paintDirtyRef.current = true;
        toast({ title: 'Era painting not saved', description: 'It will be saved again with your next stroke.', variant: 'destructive' });
      });
  };

  // Switching eras (or back to the base map) swaps the paint layers without reloading terrain.
  useEffect(() => {
    const wasEra = eraModeRef.current;
    eraModeRef.current = !!eraPaint;
    if (!mapData?.id || terrainOwnerRef.current !== mapData.id) return; // the terrain load handles it
    if (eraPaint) { loadEraPaint(eraPaint); return; }
    if (wasEra) {
      eraLoadedSigRef.current = null;
      if (underlayCanvasRef.current) underlayCanvasRef.current.getContext('2d').clearRect(0, 0, W, H);
      loadPaintLayer({ paintData: paintDataRef.current });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eraPaint?.key, eraPaint?.ownUrl, eraPaint?.underlayUrls?.join(','), eraPaint?.includeBase]);

  // Initialize or load terrain
  useEffect(() => {
    // Load only when the landmass itself changes. Re-seeding the grid on every
    // map record update would reload the last saved snapshot and silently wipe
    // every stroke drawn since that save.
    if (!mapData?.id) return;
    // Nothing may be saved into this map until its own terrain has loaded.
    terrainOwnerRef.current = null;
    const busy = mapSaving(mapData.id); // you were just here, and it is still being saved: wait for that copy
    if (busy) {
      let here = true; setAwaiting(true);
      busy.then(() => setTimeout(() => { if (here) setSavedAgain((n) => n + 1); }, 60));
      return () => { here = false; setAwaiting(false); };
    }
    history.reset();
    terrainDirtyRef.current = false;
    pendingExtraRef.current = {};
    treeMovesRef.current = null;
    let cancelled = false;
    let inline = null;
    try { inline = mapData?.canvas_data ? JSON.parse(mapData.canvas_data) : null; } catch (e) { inline = null; }
    if (inline?.trees) treeMovesRef.current = { from: inline.trees, moves: [] };

    // Sculpted terrain in a stored heightmap file is the authoritative grid.
    if (mapData?.heightmap_url && mapData.cols) {
      (async () => {
        try {
          const bytes = await fetchHeightmapBytes(mapData.heightmap_url);
          if (cancelled) return;
          const seed = mapData.seed || inline?.seed || 'default';
          const heightmap = bytesToHeightmap(bytes, mapData.cols, mapData.rows);
          const sl = mapData.sea_level ?? inline?.seaLevel ?? 0.4;
          terrainRef.current = {
            heightmap,
            moisture: generateMoisture(mapData.cols, mapData.rows, seed, heightmap, sl),
            temperature: generateTemperature(mapData.cols, mapData.rows, seed),
            cols: mapData.cols, rows: mapData.rows, seed,
          };
          terrainDirtyRef.current = false;
          setSeaLevel(sl);
          seaLevelRef.current = sl;
          doRender();
          saveToHistory();
          loadPaintLayer(inline);
          terrainOwnerRef.current = mapData.id;
          const grown = eraModeRef.current ? null : growTerrain(heightmap, mapData.cols, mapData.rows, sl);
          if (grown) applyGrowth(grown, sl);
        } catch (e) {
          console.error('heightmap load failed', e);
          // Show procedural terrain, but keep saving blocked so the stored grid is never overwritten.
          if (!cancelled) {
            generateMap(mapData?.seed || 'cosmolore', { save: false, paint: inline?.paintData });
            toast({ title: 'Could not load this map', description: 'Your saved terrain is safe. Edits are disabled. Reload the page to try again.', variant: 'destructive' });
          }
        }
      })();
      return () => { cancelled = true; };
    }

    if (inline && (inline.heightmap || inline.heightmapEncoded) && inline.cols) {
      const heightmap = inline.heightmapEncoded
        ? decodeHeightmap(inline.heightmapEncoded, inline.cols, inline.rows)
        : inline.heightmap;
      const seed = inline.seed || mapData.seed || 'default';
      // Regenerate moisture/temperature from seed — not persisted to save ~66% payload
      terrainRef.current = {
        heightmap,
        moisture: inline.moisture || generateMoisture(inline.cols, inline.rows, seed, heightmap, inline.seaLevel ?? 0.4),
        temperature: inline.temperature || generateTemperature(inline.cols, inline.rows, seed),
        cols: inline.cols, rows: inline.rows, seed,
      };
      const sl = inline.seaLevel ?? 0.4;
      setSeaLevel(sl);
      seaLevelRef.current = sl;
      renderMap();
      saveToHistory();
      loadPaintLayer(inline);
      terrainOwnerRef.current = mapData.id;
      const grown = eraModeRef.current ? null : growTerrain(heightmap, inline.cols, inline.rows, sl);
      if (grown) applyGrowth(grown, sl);
      return;
    }
    generateMap(mapData?.seed || 'cosmolore', { paint: inline?.paintData });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapData?.id, savedAgain]);

  const riverInEra = (r) => { const e = riverErasRef.current; return !e?.existsIn || e.existsIn(r.founded_era_id, r.until_era_id, e.eraId); };
  const setRiverLines = (list) => {
    hasStoredRiversRef.current = list.some((r) => !r.hidden);
    riverLinesRef.current = parseRiverLines(list.filter(riverInEra), riverColorRef.current);
  };

  // This landmass's rivers — auto-traced and hand-drawn.
  useEffect(() => {
    let cancelled = false;
    drawingRiverRef.current = null;
    riverDrawingRef.current = false;
    autoSigRef.current = '';
    if (!mapData?.id) {
      setRivers([]); riversRef.current = []; riverLinesRef.current = []; hasStoredRiversRef.current = false;
      return;
    }
    base44.entities.River.filter({ continent_id: mapData.id })
      .then((list) => {
        if (cancelled) return;
        setRivers(list);
        riversRef.current = list;
        setRiverLines(list);
        onRiversChange?.(list);
        renderMap();
      })
      .catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapData?.id]);

  // Another era: show the rivers that flow in it.
  useEffect(() => {
    setRiverLines(riversRef.current);
    renderMap();
  }, [riverEras?.eraId, riverEras?.existsIn]);

  // River drawing is a tool of its own — picking a brush leaves it.
  useEffect(() => { if (tool !== 'pan') setRiverTool(false); }, [tool]);
  // leaving the river tool drops a new course that wasn't drawn
  useEffect(() => { if (!riverTool) courseRef.current = null; }, [riverTool]);

  // ── Deep zoom ───────────────────────────────────────────────────────────
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  zoomRef.current = zoom;
  panRef.current = pan;
  const divedRef = useRef(false);
  const lastZoomOutRef = useRef(0);
  const [addBusy, setAddBusy] = useState(false);

  // The closest zoom for this map, from its real-world scale (one map unit is
  // one screen pixel at zoom 1).
  const maxZoomRef = useRef(MAX_ZOOM);
  maxZoomRef.current = kmPerUnit > 0
    ? clamp(kmPerUnit / (((mapData?.parent_map_id ? CLOSEST_FT.submap : CLOSEST_FT.landmass) * 0.0003048) / 100), MAX_ZOOM, MAX_LAYER_PX / Math.max(W, H))
    : MAX_ZOOM;
  // Each map opens fitted to the view.
  useEffect(() => { setZoom(1); setPan({ x: 0, y: 0 }); divedRef.current = false; }, [mapData?.id]);

  // Zoom by `factor` keeping the point (sx, sy) — relative to the map's
  // unzoomed origin — fixed on screen.
  const zoomAt = (factor, sx, sy) => {
    const prev = zoomRef.current;
    const next = clamp(prev * factor, 1, maxZoomRef.current);
    const p = panRef.current;
    const ratio = next / prev;
    const np = next <= 1 ? { x: 0, y: 0 } : { x: sx - (sx - p.x) * ratio, y: sy - (sy - p.y) * ratio };
    zoomRef.current = next; panRef.current = np;
    setZoom(next); setPan(np);
  };

  // Map coordinates at the centre of the view.
  const viewCenter = () => ({
    x: (W / 2 - panRef.current.x) / zoomRef.current,
    y: (H / 2 - panRef.current.y) / zoomRef.current,
  });

  // Zooming far enough onto a settlement or kingdom steps inside it.
  useEffect(() => {
    if (!onEnterSubMap || zoom < DIVE_ZOOM || divedRef.current) return;
    const c = viewCenter();
    const reach = (W / zoom) * 0.3;
    let best = null, bestD = reach;
    for (const p of pins) {
      if (!p.linked_map_id) continue;
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) { divedRef.current = true; onEnterSubMap(best); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, pan]);

  // Create a kingdom / town / hamlet from a dragged area of this landmass. The
  // area's terrain is carried over at full resolution with finer relief, and
  // the rivers running through it come along, so mountains, coasts and rivers
  // are already in place in the new map.
  const handleAddHere = async (kind, area, more = {}) => {
    if (!onCreateSubMap) return;
    const c = { x: area.x + area.w / 2, y: area.y + area.h / 2 };
    const t = terrainRef.current;
    setAddBusy(true);
    try {
      const lines = hasStoredRiversRef.current ? riverLinesRef.current : (procRiversRef.current || []);
      const extra = t ? await buildSubMapTerrain({ terrain: t, area, kind, W, H, seaLevel, lines, name: mapData?.name || 'map' }) : {};
      await onCreateSubMap({ kind, x: c.x, y: c.y, area, ...extra, ...more });
    } finally {
      setAddBusy(false);
    }
  };

  // Snap targets for border points: shoreline, rivers and other borders' corners.
  const getSnapper = (excludeId = null) => {
    const d = displayRef.current;
    const lines = hasStoredRiversRef.current ? riverLinesRef.current : (procRiversRef.current || []);
    const corners = territories.filter((t) => t.id !== excludeId).flatMap((t) => parsePoints(t.points));
    return makeSnapper({
      coast: coastPoints(d, seaLevel, W, H),
      river: showRivers && d ? riverPoints(lines, d.cols, d.rows, W, H) : [],
      corners,
    });
  };

  // "Create sub-map from this territory": cut the requested area once the terrain is ready.
  const doneRequestRef = useRef(null);
  useEffect(() => {
    if (!subMapRequest || doneRequestRef.current === subMapRequest.nonce) return;
    let tries = 0, timer = null;
    const go = () => {
      if (!terrainRef.current && tries++ < 25) { timer = setTimeout(go, 200); return; }
      doneRequestRef.current = subMapRequest.nonce;
      handleAddHere(subMapRequest.kind || 'region', subMapRequest.area, subMapRequest.more || {});
    };
    go();
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subMapRequest?.nonce]);

  const [barEl, setBarEl] = useState(null);

  // A small snapshot of the map for boards: saved a few seconds after the map
  // finishes drawing, and only when it actually changed.
  const previewTimerRef = useRef(null);
  const lastPreviewRef = useRef({});
  const onPreviewRef = useRef(onPreview);
  onPreviewRef.current = onPreview;
  function schedulePreview() {
    if (!onPreviewRef.current) return;
    clearTimeout(previewTimerRef.current);
    previewTimerRef.current = setTimeout(() => {
      const src = canvasRef.current, mapId = mapDataRef.current?.id;
      if (!src || !mapId || strokeRef.current) return;
      try {
        const c = document.createElement('canvas');
        c.width = 400; c.height = Math.round(400 * (src.height / src.width));
        c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
        const url = c.toDataURL('image/jpeg', 0.72);
        if (lastPreviewRef.current[mapId] === url) return;
        lastPreviewRef.current[mapId] = url;
        onPreviewRef.current(mapId, url);
      } catch { /* canvas unavailable */ }
    }, 4000);
  }
  useEffect(() => () => clearTimeout(previewTimerRef.current), []);

  // Biome under each pin that has a lore card: the painted biome there, else
  // the terrain's own. Checked every few seconds and reported only when it
  // changes, so cards follow along as the map is painted or sculpted.
  const isDrawingRef = useRef(false);
  isDrawingRef.current = isDrawing;
  const pinBiomesRef = useRef({});
  const pinsRef = useRef(pins);
  pinsRef.current = pins;
  const onPinBiomesRef = useRef(onPinBiomes);
  onPinBiomesRef.current = onPinBiomes;
  useEffect(() => { pinBiomesRef.current = {}; }, [mapData?.id, eraPaint?.key]);
  // The biome at a map point: the painted biome there, else the terrain's own.
  const biomeNameAt = (x, y) => {
    const d = displayRef.current;
    if (!d || x < 0 || y < 0 || x > W || y > H) return null;
    const gx = clamp(Math.round((x / W) * (d.cols - 1)), 0, d.cols - 1);
    const gy = clamp(Math.round((y / H) * (d.rows - 1)), 0, d.rows - 1);
    const h = d.heightmap[gy][gx];
    const paintSrc = rawPaint();
    const painted = paintSrc ? biomeAt(paintSrc) : null;
    const names = Object.fromEntries((biomeSet.biomes || []).map((b) => [b.id, b.name]));
    let name = null;
    if (h > seaLevelRef.current && painted) { const id = painted(x, y); if (id) name = names[id] || null; }
    return name || getBiome(h, d.moisture?.[gy]?.[gx] ?? 0.5, d.temperature?.[gy]?.[gx] ?? 0.5, seaLevelRef.current)?.name || null;
  };
  // The page can ask for the biome at a spot (when a place is pinned or moved).
  useEffect(() => {
    if (!biomeProbeRef) return undefined;
    biomeProbeRef.current = (x, y) => biomeNameAt(x, y);
    return () => { if (biomeProbeRef) biomeProbeRef.current = null; };
  });
  useEffect(() => {
    const check = () => {
      const report = onPinBiomesRef.current;
      const d = displayRef.current;
      if (!report || !d || strokeRef.current || isDrawingRef.current) return;
      const paintSrc = rawPaint();
      const painted = paintSrc ? biomeAt(paintSrc) : null;
      const names = Object.fromEntries((biomeSet.biomes || []).map((b) => [b.id, b.name]));
      const changed = [];
      for (const pin of pinsRef.current) {
        if (!pin.lore_entry_id || pin.x < 0 || pin.y < 0 || pin.x > W || pin.y > H) continue;
        const gx = clamp(Math.round((pin.x / W) * (d.cols - 1)), 0, d.cols - 1);
        const gy = clamp(Math.round((pin.y / H) * (d.rows - 1)), 0, d.rows - 1);
        const h = d.heightmap[gy][gx];
        let name = null;
        if (h > seaLevelRef.current && painted) { const id = painted(pin.x, pin.y); if (id) name = names[id] || null; }
        if (!name) name = getBiome(h, d.moisture?.[gy]?.[gx] ?? 0.5, d.temperature?.[gy]?.[gx] ?? 0.5, seaLevelRef.current)?.name || null;
        const key = `${pin.id}|${pin.lore_entry_id}`; // a pin linked to another card reports again
        if (name && pinBiomesRef.current[key] !== name) { pinBiomesRef.current[key] = name; changed.push({ pin, biome: name }); }
      }
      if (changed.length) report(changed);
    };
    const id = setInterval(check, 2500);
    return () => clearInterval(id);
    // eslint-disable-next-line
  }, [W, H, biomeSet.biomes]);

  // Roads: terrain-following segments.
  const roadPlaces = useMemo(() => pins.map((p) => [p.x, p.y]), [pins]); // where roads like to start and end
  const getRoadPath = (a, b, style) => findRoadPath(displayRef.current, seaLevel, W, H, a, b, style);
  const focusOutline = (() => { try { return mapData?.focus_outline ? JSON.parse(mapData.focus_outline) : null; } catch (e) { return null; } })();

  // The base map's paint and the land's seed, kept with a Regenerate so it can be undone.
  const lookNow = () => {
    const c = eraModeRef.current ? null : paintCanvasRef.current; // in an era the canvas holds that era's own paint
    let paint = null;
    if (c) { paint = document.createElement('canvas'); paint.width = c.width; paint.height = c.height; paint.getContext('2d').drawImage(c, 0, 0); }
    return { seed: terrainRef.current?.seed, paint, data: paintDataRef.current, dirty: paintDirtyRef.current };
  };
  // Puts a look back (null: no paint at all).
  const putPaint = (look) => {
    paintDataRef.current = look?.data || null;
    paintRectRef.current = null;
    if (eraModeRef.current) { eraLoadedSigRef.current = null; loadEraPaint(eraPaintRef.current); return; } // redraw what shows underneath
    const c = paintCanvasRef.current;
    if (c) {
      const pctx = c.getContext('2d');
      pctx.clearRect(0, 0, W, H);
      if (look?.paint) { pctx.imageSmoothingEnabled = false; pctx.drawImage(look.paint, 0, 0, W, H); }
      paintRevRef.current++;
    }
    canvasEraKeyRef.current = null;
    paintLoadedRef.current = true;
    paintDirtyRef.current = !!look?.paint && (look.dirty || !look.data);
  };

  const generateMap = useCallback((seed, { save = true, paint = null, again = false } = {}) => {
    // Another go at an open map keeps its grid size, so it can be undone.
    const was = again && terrainRef.current ? { ...lookNow(), cols: terrainRef.current.cols, rows: terrainRef.current.rows } : null;
    const cols = was?.cols || GRID_W, rows = was?.rows || GRID_H;
    let heightmap = generateTerrain(GRID_W, GRID_H, seed);
    if (cols !== GRID_W || rows !== GRID_H) heightmap = resampleGrid(heightmap, GRID_W, GRID_H, cols, rows);
    const moisture = generateMoisture(cols, rows, seed, heightmap, seaLevel);
    const temperature = generateTemperature(cols, rows, seed);
    terrainRef.current = { heightmap, moisture, temperature, cols, rows, seed };
    terrainOwnerRef.current = save ? (mapDataRef.current?.id || null) : null;
    // Its own stored painting, if it has one; new land starts without any (and never with the last map's).
    loadPaintLayer({ paintData: paint });
    paintRevRef.current++;
    terrainDirtyRef.current = save;
    doRender(); // immediate render on generate, no throttle
    saveToHistory(was);
    // Generated land that reaches the border gets open ocean around it too.
    const grown = save ? growTerrain(heightmap, cols, rows, seaLevel) : null;
    if (grown) { applyGrowth(grown, seaLevel); return; }
    if (save) persistMap(seed);
  }, [seaLevel, W, H]); // eslint-disable-line react-hooks/exhaustive-deps

  // Render full canvas from terrain grid with bilinear interpolation
  const renderScheduled = useRef(false);
  const doRenderRef = useRef(null);
  // A beach along the sea is only there when asked for, and drawn on its own; the lowest land keeps the colour of the lowland.
  const beachRef = useRef(beach); beachRef.current = beach && kmPerUnit > 0 ? { beach, kmPerUnit } : null;
  const lowOf = () => (themeRef.current.id === 'atlas' ? 0.03 * (1 - seaLevel) : 0);
  const renderMap = useCallback(() => {
    // Throttle: if a render is already scheduled, skip and let the scheduled one pick up latest state
    if (renderScheduled.current) return;
    renderScheduled.current = true;
    requestAnimationFrame(() => {
      renderScheduled.current = false;
      doRenderRef.current(); // with the settings as they are now
    });
  }, []);

  // After a stroke the whole map is drawn in full once the hand rests: what the brush changed is on it already,
  // and drawing it all takes long enough to hold up the next stroke.
  const restRef = useRef(0);
  const renderAtRest = () => { clearTimeout(restRef.current); restRef.current = setTimeout(() => { restRef.current = 0; if (!strokeRef.current) renderMap(); }, 350); };
  useEffect(() => () => clearTimeout(restRef.current), []);

  // The paint as it should look: base (or, in an era, earlier eras' layers
  // under this era's strokes) with relief shading, biome texture and snow.
  // While a sculpt stroke is running the raw paint is used to keep it smooth.
  const rawPaint = () => {
    const own = paintCanvasRef.current;
    if (!own) return null;
    return eraModeRef.current && underlayCanvasRef.current ? mergedPaintRef.current || own : own;
  };
  // The paint as stored: in an era, its own strokes over the earlier eras'.
  const mergedRawPaint = () => {
    const own = paintCanvasRef.current;
    if (!own) return null;
    if (!(eraModeRef.current && underlayCanvasRef.current)) return own;
    const m = mergedPaintRef.current || (mergedPaintRef.current = document.createElement('canvas'));
    if (m.width !== W || m.height !== H) { m.width = W; m.height = H; }
    const mctx = m.getContext('2d');
    mctx.clearRect(0, 0, W, H);
    mctx.drawImage(underlayCanvasRef.current, 0, 0);
    layPaint(mctx, own);
    return m;
  };
  const finishedPaint = (terrain) => {
    const src = mergedRawPaint();
    if (!src) return null;
    if (strokeRef.current) return src;
    const done = finishPaint(src, terrain, seaLevel, biomeLookupRef.current, { version: paintRevRef.current, shade: showHillshade });
    return themePaint(done, themeRef.current, `${paintRevRef.current}|${seaLevel}|${showHillshade}`);
  };

  const seaAt = useMemo(() => { const d = landStep ? displayRef.current : null; return d ? seaOf(d.heightmap, d.cols, d.rows, seaLevel, W, H) : null; }, [landStep, seaLevel, W, H]); // (borders stay open to the sea)

  const doRender = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !terrainRef.current) return;
    const ctx = canvas.getContext('2d');
    const t = terrainRef.current;
    const { moisture, temperature, cols, rows } = t;
    // Sculpted terrain carries thousands of one-cell dips; painted as water they
    // read as specks dashed across the land, so the render works from a cleaned
    // grid and the stored terrain is left untouched.
    // Two soft passes round off the cell-sized steps brushes leave along coasts
    // and plateaus, so shorelines draw as natural curves.
    const heightmap = cleanLand(t.heightmap, cols, rows, seaLevel);
    const display = { ...t, heightmap };
    displayRef.current = display;
    if (!strokeRef.current) {
      setLandStep((n) => n + 1);
      let land = 0;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (heightmap[y][x] > seaLevel) land++;
      const f = land / (cols * rows);
      setLandFrac((prev) => (Math.abs(prev - f) > 0.0005 ? f : prev));
    }

    // Precompute smooth shade grid at terrain resolution, then interpolate in the pixel loop
    const shadeGrid = [];
    if (showHillshade) {
      for (let y = 0; y < rows; y++) {
        const srow = new Float32Array(cols);
        for (let x = 0; x < cols; x++) {
          srow[x] = computeShade(heightmap, x, y, LIGHT_DIR);
        }
        shadeGrid.push(srow);
      }
    }

    // the land each kingdom holds, from its own borders
    const realms = activeLayer === 'kingdoms' ? territoryCells(territoriesRef.current, cols, rows, W, H) : null;

    // Render terrain at grid resolution to offscreen canvas, then scale up with
    // browser-native bilinear interpolation — 20×+ faster than per-pixel sampling.
    if (!offscreenRef.current) offscreenRef.current = document.createElement('canvas');
    const off = offscreenRef.current;
    off.width = cols;
    off.height = rows;
    const offCtx = off.getContext('2d');
    const offImg = offCtx.createImageData(cols, rows);
    rememberColors(offImg, !!strokeRef.current); // the fast path below copies it to the offscreen
    const offData = offImg.data;

    const low = lowOf(), plain = activeLayer === 'terrain';
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const h = heightmap[y][x];
        const m = moisture[y][x];
        const tp = temperature[y][x];
        const biome = plain ? null : getBiome(h, m, tp, seaLevel); // (only some layers colour by it)
        // Continuous hypsometric ramp for the base terrain — hard biome bands
        // are what made procedural maps look synthetic.
        let [r, g, b] = themeRef.current.color(h < seaLevel ? h : Math.max(h, seaLevel + low), m, tp, seaLevel);

        if (activeLayer === 'climate' && h >= seaLevel) {
          if (tp < 0.2) [r, g, b] = [40, 60, 130];
          else if (tp < 0.35) [r, g, b] = [70, 130, 180];
          else if (tp < 0.5) [r, g, b] = [90, 170, 110];
          else if (tp < 0.65) [r, g, b] = [200, 190, 80];
          else if (tp < 0.8) [r, g, b] = [210, 140, 50];
          else [r, g, b] = [190, 70, 50];
          const mod = 0.7 + m * 0.3;
          r = clamp(r * mod, 0, 255); g = clamp(g * mod, 0, 255); b = clamp(b * mod, 0, 255);
        } else if (realms && h >= seaLevel) {
          const q = (y * cols + x) * 4, a = realms[q + 3] / 255, own = (c) => biome.color[c] * 0.35 + realms[q + c] * 0.65, bare = (c) => biome.color[c] * 0.45 + 45; // no one's land is pale
          r = clamp(bare(0) + (own(0) - bare(0)) * a, 0, 255);
          g = clamp(bare(1) + (own(1) - bare(1)) * a, 0, 255);
          b = clamp(bare(2) + (own(2) - bare(2)) * a, 0, 255);
        } else if (activeLayer === 'trade') {
          r = clamp(biome.color[0] * 0.45, 0, 255);
          g = clamp(biome.color[1] * 0.45, 0, 255);
          b = clamp(biome.color[2] * 0.45, 0, 255);
        }

        if (h > seaLevel && showHillshade && (activeLayer === 'terrain' || activeLayer === 'trade')) {
          const shade = themedShade(themeRef.current, shadeGrid[y][x]);
          r = clamp(r * shade, 0, 255);
          g = clamp(g * shade, 0, 255);
          b = clamp(b * shade, 0, 255);
        }

        if (h < seaLevel && themeRef.current.depthDarken) {
          const depth = clamp((seaLevel - h) / 0.15, 0, 1);
          r = clamp(r * (1 - depth * 0.4), 0, 255);
          g = clamp(g * (1 - depth * 0.4), 0, 255);
          b = clamp(b * (1 - depth * 0.3), 0, 255);
        }

        const idx = (y * cols + x) * 4;
        offData[idx] = r;
        offData[idx + 1] = g;
        offData[idx + 2] = b;
        offData[idx + 3] = 255;
      }
    }
    // Mid-stroke a fast upscale keeps brushing smooth; at rest the map is drawn
    // at full resolution with a crisp shoreline.
    if (strokeRef.current) {
      offCtx.putImageData(offImg, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(off, 0, 0, cols, rows, 0, 0, RW, RH);
    } else {
      renderCrisp(ctx, offData, heightmap, cols, rows, seaLevel, RW, RH, crispCacheRef.current);
    }

    // Painted terrain colours sit on the land only, beneath rivers, borders and coastline ink.
    if (activeLayer === 'terrain') {
      drawPaintOnLand(ctx, finishedPaint(display), landMask(display, seaLevel, W, H), { x: 0, y: 0, w: W, h: H }, { x: 0, y: 0, w: RW, h: RH });
      if (beachRef.current && !strokeRef.current) drawBeach(ctx, display, { ...beachRef.current, rect: { x0: 0, y0: 0, x1: W, y1: H }, W, H, pxW: RW, pxH: RH, seaLevel, theme: themeRef.current });
    }

    // Layer-specific overlays
    const view = { RW, RH, scale: RENDER_SCALE };

    // Rivers — this landmass's stored rivers when it has any (auto-traced or
    // hand-drawn), otherwise the procedural layer traced from the terrain.
    if (showRivers && activeLayer === 'terrain') {
      if (hasStoredRiversRef.current) {
        drawRiverNetwork(ctx, display, riverLinesRef.current);
      } else {
        // Procedural layer — the same tracer the Auto Rivers action stores,
        // filtered to real channels so nothing draws as a loose dash.
        // Tracing is too heavy to redo every frame of a stroke; the network is
        // re-traced once the stroke ends.
        if (!strokeRef.current || !procRiversRef.current) {
          const { paths } = generateRivers(heightmap, cols, rows, seaLevel, t.seed);
          procRiversRef.current = riversFromPaths(paths, cols, rows).map((r) => ({ ...r, color: '#3a7ca5' }));
        }
        drawRiverNetwork(ctx, display, procRiversRef.current);
      }
    }
    if (drawingRiverRef.current) drawDrawingRiver(ctx);

    // Contour lines
    if (showContours) drawContours(ctx, display, seaLevel, view);

    // Inked coastline (theme style), then the ancient map's drawn mountains,
    // forests and paper
    drawCoastline(ctx, display, seaLevel, view, themeRef.current.coast);
    if (themeRef.current.glyphs && activeLayer === 'terrain' && !strokeRef.current) {
      drawAncientGlyphs(ctx, display, seaLevel, W, H, { x: 0, y: 0, w: W, h: H }, { w: RW, h: RH }, biomeAt(rawPaint()), themeRef.current.glyphs);
    }
    if (themeRef.current.paper) drawPaper(ctx, RW, RH);
    scheduleDetail();
    // The surrounding area takes the open-sea colour at the map's border, so the
    // ocean runs on seamlessly instead of looking like a cropped rectangle.
    if (!strokeRef.current && containerRef.current) containerRef.current.style.background = borderColor(ctx, RW, RH);
    if (!strokeRef.current) schedulePreview();
  }, [seaLevel, showRivers, showHillshade, showContours, activeLayer, W, H, theme.id]); // eslint-disable-line react-hooks/exhaustive-deps
  doRenderRef.current = doRender;

  // One renderer for every river layer: small channels first so trunks sit on
  // top, widths tapering from source to mouth, round ends so junctions read as
  // a single continuous network rather than loose dashes.
  const drawRiverNetwork = (ctx, terrain, lines) => {
    if (!terrain || !lines || lines.length === 0) return;
    const sx = RW / (terrain.cols - 1);
    const sy = RH / (terrain.rows - 1);
    const cell = RW / terrain.cols;
    const ordered = lines
      .filter((r) => r.points && r.points.length >= 2)
      .slice()
      .sort((a, b) => a.points.length - b.points.length);
    for (const r of ordered) {
      const pts = r.points.map((p) => ({ x: p.x * sx, y: p.y * sy }));
      const stream = r.points.every((p) => (p.w ?? 0.5) <= 0.3); // a stream may be thinner than a river
      const widths = r.points.map((p) => Math.max(stream ? 0.8 : 1.4, (p.w ?? 0.5) * 1.8 * cell));
      const rs = themeRef.current.river;
      drawRiverRibbon(ctx, pts, widths, rs ? { color: rs.color, outline: rs.outline } : { color: r.color || '#8fe0ff', outline: 'rgba(12,40,66,0.45)' });
    }
  };

  // The polyline currently being drawn by hand.
  const drawDrawingRiver = (ctx) => {
    const d = drawingRiverRef.current;
    const t = terrainRef.current;
    if (!d || !t || d.points.length < 2) return;
    const sx = RW / (t.cols - 1), sy = RH / (t.rows - 1);
    const pts = d.points.map(p => ({ x: p.x * sx, y: p.y * sy }));
    const widths = pts.map(() => Math.max(riverSizeRef.current < 0.3 ? 0.8 : 1.5, riverSizeRef.current * 1.6 * (RW / t.cols)));
    drawRiverRibbon(ctx, pts, widths, { color: riverColorRef.current, outline: 'rgba(255,255,255,0.65)' });
  };

  // Re-render when sea level or display toggles change
  useEffect(() => { renderMap(); }, [seaLevel, showRivers, showHillshade, showContours, activeLayer, theme.id]);
  // Editing a custom biome (snow, texture) changes how painted areas look.
  useEffect(() => { renderMap(); }, [biomeSet.lookup, beach, kmPerUnit]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (activeLayer === 'kingdoms') renderMap(); }, [territories]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Close-up detail: once zoomed in, the visible window is redrawn at screen
  // resolution so the terrain stays sharp instead of showing enlarged cells.
  const scheduleDetail = () => {
    clearTimeout(detailTimerRef.current);
    // Live edits draw on the base map; hide the close-up until they finish.
    if (strokeRef.current || riverDrawingRef.current) setDetailRect(null);
    detailTimerRef.current = setTimeout(drawDetail, 140);
  };

  const drawDetail = () => {
    const canvas = detailCanvasRef.current;
    const t = displayRef.current;
    const box = containerRef.current;
    if (!canvas || !t || !box) return;
    const z = zoomRef.current, p = panRef.current;
    if (z < 1.5 || activeLayer !== 'terrain' || strokeRef.current || riverDrawingRef.current) {
      setDetailRect(null);
      return;
    }
    const cw = box.clientWidth, ch = box.clientHeight;
    const rect = {
      x0: clamp((W / 2 - cw / 2 - p.x) / z, 0, W), x1: clamp((W / 2 + cw / 2 - p.x) / z, 0, W),
      y0: clamp((H / 2 - ch / 2 - p.y) / z, 0, H), y1: clamp((H / 2 + ch / 2 - p.y) / z, 0, H),
    };
    if (!(rect.x1 > rect.x0) || !(rect.y1 > rect.y0)) return; // (can be far less than one map pixel when zoomed right in)
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const pxW = Math.round((rect.x1 - rect.x0) * z * dpr), pxH = Math.round((rect.y1 - rect.y0) * z * dpr);
    canvas.width = pxW; canvas.height = pxH;
    const ctx = canvas.getContext('2d');
    const th = themeRef.current;
    const detail = renderDetail(ctx, t, { low: lowOf(), rect, W, H, pxW, pxH, seaLevel, hillshade: showHillshade, color: th.color, shadeAmt: th.shade, depthDarken: th.depthDarken });
    const detailSrc = { x: rect.x0, y: rect.y0, w: rect.x1 - rect.x0, h: rect.y1 - rect.y0 };
    // Paint drawn sharp at screen resolution (stretching the stored paint showed
    // blocks); a stroke in progress still shows the quick stretched version.
    const paintSrc = !strokeRef.current && mergedRawPaint();
    if (paintSrc) {
      const sh = showHillshade ? paintShading(displayRef.current || t, seaLevel) : null;
      drawPaintDetail(ctx, paintSrc, displayRef.current || t, {
        rect, pxW, pxH, seaLevel, lookup: biomeLookupRef.current, theme: th,
        shadeGrid: sh?.shadeGrid || null, flatShade: sh?.flatShade || 1, relief: sh?.relief || 1.8,
        version: `${paintRevRef.current}|${eraPaint?.key || ''}|${eraLoadedSigRef.current || ''}`,
      });
    } else {
      drawPaintOnLand(ctx, finishedPaint(displayRef.current || t), landMask(t, seaLevel, W, H), detailSrc, { x: 0, y: 0, w: pxW, h: pxH });
    }
    if (beachRef.current) drawBeach(ctx, t, { ...beachRef.current, rect, W, H, pxW, pxH, seaLevel, theme: th, detail });
    // Rivers on top, in the same coordinates the full map uses
    if (showRivers) {
      const lines = hasStoredRiversRef.current ? riverLinesRef.current : procRiversRef.current;
      const s = pxW / (rect.x1 - rect.x0);
      ctx.setTransform(s / RENDER_SCALE, 0, 0, s / RENDER_SCALE, -rect.x0 * s, -rect.y0 * s);
      // Smaller streams and tributaries come in as you zoom closer
      drawTributaries(ctx, tributariesFor(t, seaLevel, z, lines), t, RW, RH, (dpr * RENDER_SCALE) / s, th.river?.color || lines?.[0]?.color || '#3a7ca5');
      drawRiverNetwork(ctx, t, lines);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
    if (th.glyphs) drawAncientGlyphs(ctx, displayRef.current || t, seaLevel, W, H, detailSrc, { w: pxW, h: pxH }, biomeAt(rawPaint()), th.glyphs);
    if (th.paper) drawPaper(ctx, pxW, pxH, { vignette: false });
    setDetailRect({ ...rect, z });
  };

  // The whole map as a picture (see mapPicture): the ground in tiles as fine as a close-up, then what the page lays on it.
  const layersEl = useRef(null), [picturing, setPicturing] = useState(false);
  const drawPicture = async ({ dots, names = 1.6 }) => {
    const k = pictureScale(W, H, dots), out = sheetFor(W * k, H * k), ctx = out.getContext('2d'), t = displayRef.current, th = themeRef.current, was = { zoom: zoomRef.current, pan: panRef.current };
    setPicturing(true); setZoom(names); setPan({ x: 0, y: 0 }); // names and pins are sized for the zoom they are seen at
    try {
      if (!t || activeLayer !== 'terrain') ctx.drawImage(canvasRef.current, 0, 0, out.width, out.height);
      else {
        const size = 900, rim = 48, paint = mergedRawPaint(), sh = paint && showHillshade ? paintShading(t, seaLevel) : null; // (each tile is drawn a little larger, so that no edge shows)
        for (let y = 0; y < out.height; y += size) for (let x = 0; x < out.width; x += size) {
          const a = Math.max(0, x - rim), b = Math.max(0, y - rim), pxW = Math.min(out.width, x + size + rim) - a, pxH = Math.min(out.height, y + size + rim) - b, w = Math.min(size, out.width - x), h = Math.min(size, out.height - y), tile = sheetFor(pxW, pxH), c = tile.getContext('2d'), rect = { x0: a / k, y0: b / k, x1: (a + pxW) / k, y1: (b + pxH) / k };
          const detail = renderDetail(c, t, { low: lowOf(), rect, W, H, pxW, pxH, seaLevel, hillshade: showHillshade, color: th.color, shadeAmt: th.shade, depthDarken: th.depthDarken });
          if (paint) drawPaintDetail(c, paint, t, { rect, pxW, pxH, seaLevel, lookup: biomeLookupRef.current, theme: th, shadeGrid: sh?.shadeGrid || null, flatShade: sh?.flatShade || 1, relief: sh?.relief || 1.8, version: `picture|${paintRevRef.current}|${eraPaint?.key || ''}|${eraLoadedSigRef.current || ''}` });
          if (beachRef.current) drawBeach(c, t, { ...beachRef.current, rect, W, H, pxW, pxH, seaLevel, theme: th, detail });
          ctx.drawImage(tile, x - a, y - b, w, h, x, y, w, h); await breathe();
        }
        const lines = hasStoredRiversRef.current ? riverLinesRef.current : procRiversRef.current, view = { RW, RH, scale: RENDER_SCALE }; ctx.setTransform(k / RENDER_SCALE, 0, 0, k / RENDER_SCALE, 0, 0);
        if (showRivers) { drawTributaries(ctx, tributariesFor(t, seaLevel, 3, lines), t, RW, RH, RENDER_SCALE / k, th.river?.color || lines?.[0]?.color || '#3a7ca5'); drawRiverNetwork(ctx, t, lines); }
        if (showContours) drawContours(ctx, t, seaLevel, view); drawCoastline(ctx, t, seaLevel, view, th.coast); ctx.setTransform(1, 0, 0, 1, 0, 0);
        if (th.glyphs) drawAncientGlyphs(ctx, t, seaLevel, W, H, { x: 0, y: 0, w: W, h: H }, { w: out.width, h: out.height }, biomeAt(rawPaint()), th.glyphs);
        if (th.paper) drawPaper(ctx, out.width, out.height);
      }
      await new Promise((r) => { setTimeout(r, 120); }); await layOver(ctx, layersEl.current, W, H, k);
    } finally { setPicturing(false); setZoom(was.zoom); setPan(was.pan); }
    return out;
  };
  useEffect(() => { if (!pictureRef) return undefined; const own = { make: drawPicture }; pictureRef.current = own; return () => { if (pictureRef.current === own) pictureRef.current = null; }; });

  useEffect(() => { scheduleDetail(); }, [zoom, pan]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearTimeout(detailTimerRef.current), []);

  // Saves run one at a time: a stroke finishes long before its heightmap
  // upload does, so without this an older snapshot can land last and silently
  // drop the newest stroke.
  const persistMap = useMapSave({
    terrainRef, mapDataRef, onMapChangeRef, terrainOwnerRef, terrainDirtyRef, pendingExtraRef,
    seaLevelRef, paintDirtyRef, paintCanvasRef, paintDataRef, paintRectRef, eraModeRef, paintLoadedRef,
    treesRef: { current: () => { settlePainted(); const t = treeMovesRef.current; const cliffs = terrainRef.current?.cliffs; return t?.moves.length || cliffs ? { from: t?.from, moves: [...(t?.moves || [])], cliffs, cliffNear: (2.7 * W) / (terrainRef.current.cols - 1 || 1) } : null; } },
  });

  const handleSaveMap = () => {
    if (!persistMap(terrainRef.current?.seed || mapData?.seed || 'default', (ok) => {
      if (ok) { setJustSaved(true); setTimeout(() => setJustSaved(false), 2000); }
      else toast({ title: 'Not everything was saved', description: 'Please press Save & Sync again in a moment.', variant: 'destructive' });
    })) {
      toast({ title: 'Map still loading', description: 'Wait for the map to finish loading, then save again.' });
    }
  };

  const refreshRivers = async () => {
    if (!mapData?.id) return;
    try {
      const list = await base44.entities.River.filter({ continent_id: mapData.id });
      setRivers(list);
      riversRef.current = list;
      setRiverLines(list);
      onRiversChange?.(list);
      renderMap();
    } catch (e) { console.error(e); }
  };

  // Swap in a grown terrain grid (finer resolution and/or extra ocean around the
  // land) and move everything drawn on the map so it stays where it was.
  const applyGrowth = async (g, sl) => {
    const t = terrainRef.current;
    if (!t) return;
    const seed = t.seed;
    terrainRef.current = {
      heightmap: g.grid, cols: g.cols, rows: g.rows, seed,
      moisture: generateMoisture(g.cols, g.rows, seed, g.grid, sl),
      temperature: generateTemperature(g.cols, g.rows, seed),
    };
    procRiversRef.current = null;
    crispCacheRef.current = {};
    history.grow(t.cols, t.rows, { ...g, W, H }, sl);
    if (t.cliffs) terrainRef.current.cliffs = t.cliffs;
    const moveGrid = (p) => ({ x: p.x * g.kx + g.px, y: p.y * g.ky + g.py, w: (p.w ?? 0.5) * g.kx });
    riverLinesRef.current = riverLinesRef.current.map((l) => ({ ...l, points: l.points.map(moveGrid) }));
    let moveMap = null;
    let paintShift = null;
    if (g.px || g.py) {
      const s = (g.cols - 1 - 2 * g.px) / (g.cols - 1), sy = (g.rows - 1 - 2 * g.py) / (g.rows - 1);
      const ox = (g.px / (g.cols - 1)) * W, oy = (g.py / (g.rows - 1)) * H;
      moveMap = (x, y) => ({ x: x * s + ox, y: y * sy + oy });
      paintShift = { W, H, s, sy, ox, oy };
      settlePainted(); if (treeMovesRef.current) treeMovesRef.current.painted = null;
      treeMovesRef.current?.moves.push({ s, sy, ox, oy });
      if (t.cliffs) terrainRef.current.cliffs = t.cliffs.map((l) => l.map((v, i) => (i % 2 ? v * sy + oy : v * s + ox)));
      const pc = paintCanvasRef.current;
      const shrink = (c) => {
        const tmp = document.createElement('canvas');
        tmp.width = c.width; tmp.height = c.height;
        tmp.getContext('2d').drawImage(c, 0, 0);
        const pctx = c.getContext('2d');
        pctx.clearRect(0, 0, W, H);
        pctx.imageSmoothingEnabled = false;
        pctx.drawImage(tmp, ox, oy, W * s, H * sy);
      };
      history.eachLook((l) => { if (l.paint) { shrink(l.paint); l.dirty = true; } });
      if (pc) {
        shrink(pc);
        const r = paintRectRef.current || { x: 0, y: 0, w: W, h: H };
        paintRectRef.current = { x: r.x * s + ox, y: r.y * sy + oy, w: r.w * s, h: r.h * sy };
        if (paintDataRef.current && paintLoadedRef.current) paintDirtyRef.current = true;
        paintRevRef.current++;
      }
      // Land now covers less of the patch, so the globe patch grows to match
      pendingExtraRef.current.globe_scale = (mapDataRef.current?.globe_scale ?? 0.5) / s;
    }
    terrainDirtyRef.current = true;
    doRender();
    persistMap(seed);
    if (!mapData?.id) return;
    try {
      if (moveMap) onRulers?.(mapData.id, (l) => (l.length ? l.map((r) => ({ ...r, pts: r.pts.map(([x, y]) => { const q = moveMap(x, y); return [q.x, q.y]; }) })) : l));
      const moved = await shiftMapContent(mapData.id, moveGrid, moveMap, paintShift);
      if (moved.pins) onPinsChange?.(moved.pins);
      if (moved.eraLayers) onEraLayersShifted?.(moved.eraLayers);
      if (moved.subMaps) onSubMapsChange?.(moved.subMaps);
      if (moved.territories) onTerritoriesShifted?.(moved.territories);
      await refreshRivers();
    } catch (e) { console.error(e); }
  };

  // Trace rivers from the terrain, replacing this landmass's previous auto set.
  // Rivers you drew, or changed in any way, stay, and none is traced on top of them.
  const handleAutoRivers = async () => {
    const t = terrainRef.current;
    if (!t || !mapData?.id || autoBusy) return;
    setAutoBusy(true);
    try {
      const sl = seaLevel;
      const sig = heightSignature(t, sl);
      const existing = await base44.entities.River.filter({ continent_id: mapData.id, kind: 'auto' });
      if (!(existing.length > 0 && autoSigRef.current === sig)) {
        autoSigRef.current = sig;
        const mine = riversRef.current.filter((r) => r.kind !== 'auto');
        const lines = mine.flatMap((r) => parsePolylines(r.points)), names = new Set(mine.map((r) => r.name));
        const traced = traceRivers(t, sl).filter((r) => !followsRiver(r.points, lines));
        let n = 0; const nextName = () => { let v; do v = `${mapData.name} River ${++n}`; while (names.has(v)); return v; };
        for (const r of existing) { try { await base44.entities.River.delete(r.id); } catch (e) {} }
        for (let i = 0; i < traced.length; i++) {
          try {
            await base44.entities.River.create({
              world_id: mapData.world_id, universe_id: universeId, continent_id: mapData.id,
              name: nextName(), kind: 'auto',
              points: serializePolylines([traced[i].points]), color: riverColor, order_index: i, hidden: false,
            });
          } catch (e) { console.error(e); }
        }
        if (mine.length) toast({ title: 'Rivers traced again', description: `${mine.length === 1 ? 'The river' : `The ${mine.length} rivers`} you drew or changed stayed as ${mine.length === 1 ? 'it was' : 'they were'}.` });
      }
      await refreshRivers();
    } catch (e) { console.error(e); }
    setAutoBusy(false);
  };

  // A river's size: stream, river or great river (rescales its widths).
  const handleRiverSize = async (r, size) => {
    const lines = parsePolylines(r.points);
    const max = Math.max(0.01, ...lines.flat().map((p) => p.w ?? 0.5));
    const k = (RIVER_SIZES[size] || RIVER_SIZES.river) / max;
    const next = lines.map((pts) => pts.map((p) => ({ ...p, w: +((p.w ?? 0.5) * k).toFixed(3) })));
    try {
      await handleUpdateRiver(r, { points: serializePolylines(next) });
    } catch (err) { console.error(err); }
  };

  // Change a river: its name, color, size or eras. An auto-traced river changed in
  // any way becomes a hand-kept one, so tracing again doesn't replace it.
  const handleUpdateRiver = async (r, patch) => {
    const p = r.kind === 'auto' ? { ...patch, kind: 'manual' } : patch;
    const list = riversRef.current.map((x) => (x.id === r.id ? { ...x, ...p } : x));
    setRivers(list); riversRef.current = list; setRiverLines(list); renderMap();
    onRiversChange?.(list);
    await steadySave('River', r.id, p, `Your change to “${r.name || 'the river'}”`);
  };
  // Change course in this era: the river ends here, and the next river drawn
  // is its new course (same name and colour, starting in this era).
  const handleChangeCourse = async (r, size) => {
    const eraId = riverErasRef.current?.eraId;
    if (!eraId) return;
    await handleUpdateRiver(r, { until_era_id: eraId });
    courseRef.current = { name: r.name, color: r.color };
    if (size) setRiverSize(size);
    setRiverTool(true);
    setShowRiverPanel(false);
  };

  const handleDeleteRiver = async (r) => {
    if (!(await confirmDelete(r.name ? `the river “${r.name}”` : 'this river'))) return;
    setRivers(prev => prev.filter(x => x.id !== r.id));
    riversRef.current = riversRef.current.filter(x => x.id !== r.id);
    setRiverLines(riversRef.current);
    renderMap();
    try {
      await base44.entities.River.delete(r.id);
      onRiversChange?.(riversRef.current);
    } catch (e) { console.error(e); }
  };

  const restoreHistory = (dir) => {
    if (!terrainRef.current) return;
    const back = history.step(dir, lookNow);
    if (!back) return;
    const t = terrainRef.current;
    t.heightmap = back.grid;
    if (t.cliffs || back.cliffs) t.cliffs = back.cliffs || [];
    if (back.look) {
      t.seed = back.look.seed;
      t.moisture = generateMoisture(t.cols, t.rows, t.seed, t.heightmap, seaLevelRef.current);
      t.temperature = generateTemperature(t.cols, t.rows, t.seed);
      putPaint(back.look);
    }
    terrainDirtyRef.current = true;
    renderMap();
    persistMap();
  };
  const handleUndo = () => restoreHistory(-1);
  const handleRedo = () => restoreHistory(1);

  // Elements mode paints biomes (paint and pan only); Sculpt shapes the land.
  useEffect(() => {
    if (mode !== 'edit') return;
    if (paintOnly) { setTool('paint'); setRiverTool(false); }
    else setTool(t => (t === 'paint' ? 'pan' : t));
  }, [paintOnly, mode]);
  const inEdit = (fn) => (mode === 'edit' ? fn : undefined);
  const toolKeys = paintOnly ? PAINT_TOOLS : SCULPT_TOOLS;
  useMapHotkeys({
    pan: inEdit(() => { setTool('pan'); setRiverTool(false); }),
    ...Object.fromEntries(['raise', 'lower', 'add', 'remove', 'mountain', 'ranges', 'smooth', 'level', 'paint']
      .map(k => [k, toolKeys.includes(k) ? inEdit(() => setTool(k)) : undefined])),
    river: paintOnly ? undefined : inEdit(() => { setTool('pan'); setRiverTool(v => !v); }),
    brushSmaller: inEdit(() => (tool === 'cliff' ? setCliffDrop(scaleCliff(cliffDrop, 0.8)) : setBrushSize(s => Math.max(2, s - 5)))),
    brushBigger: inEdit(() => (tool === 'cliff' ? setCliffDrop(scaleCliff(cliffDrop, 1.25)) : setBrushSize(s => Math.min(200, s + 5)))),
    toggleErase: paintOnly ? inEdit(() => { setTool('paint'); setIsErasing(v => !v); }) : undefined,
    undo: inEdit(handleUndo),
    redo: inEdit(handleRedo),
    save: inEdit(() => handleSaveMap()),
    toggleRivers: inEdit(() => setShowRivers(v => !v)),
    toggleRelief: inEdit(() => setShowHillshade(v => !v)),
    toggleContours: inEdit(() => setShowContours(v => !v)),
    zoomIn: () => zoomAt(1.25, W / 2, H / 2),
    zoomOut: () => zoomAt(0.8, W / 2, H / 2),
    zoomReset: () => zoomAt(0, 0, 0),
  });
  // W A S D move the map; while editing, a letter that is a tool's shortcut stays the shortcut
  const keyBinds = useMapKeybinds();
  useKeyPan(setPan, (k) => mode === 'edit' && Object.values(keyBinds).includes(k));
  // the land as it is now, for whoever needs to read its shape
  useEffect(() => { if (!landRef) return undefined; const read = () => (terrainRef.current ? { terrain: terrainRef.current, seaLevel } : null); landRef.current = read; return () => { if (landRef.current === read) landRef.current = null; }; }, [landRef, seaLevel]);
  const handleRegenerate = async () => {
    if (!(await confirmDialog({
      title: 'Replace this land with new random land?', danger: true, confirmLabel: 'Regenerate',
      message: 'Its shape and the biomes painted on it are replaced. Pins, roads, borders and drawn rivers stay where they are, even if that is now sea.\n\nUndo brings the old land and paint back for as long as this map stays open.',
    }))) return;
    generateMap(Math.random().toString(36).substring(7), { again: true });
  };

  // Add landforms where the terrain suits them (Few / Some / Many).
  const [showSprinkle, setShowSprinkle] = useState(false);
  const handleSprinkle = async (density) => {
    setShowSprinkle(false);
    const t = terrainRef.current;
    if (!t || !onSprinkleLandforms) return;
    const rivers = hasStoredRiversRef.current ? riverLinesRef.current : (procRiversRef.current || []);
    const list = sprinkleLandforms({ terrain: t, seaLevel, rivers, W, H, existing: pins, density, seed: t.seed || 'map' });
    if (!list.length) { toast({ title: 'No good spots found', description: 'There is too little land here for landforms.' }); return; }
    await onSprinkleLandforms(list);
  };

  // Raise ranges along this landmass's plate collisions.
  const handleTectonicRanges = () => {
    const t = terrainRef.current;
    if (!t) return;
    applyTectonicRanges(t.heightmap, t.cols, t.rows, t.seed || mapData?.seed || 'default', seaLevel);
    terrainDirtyRef.current = true;
    doRender();
    saveToHistory();
    persistMap();
  };

  // The trees planted on the 3D map make way where a biome is painted here. `painted` keeps, for each spot, the colour laid there
  // (+1); which of them still have it is looked up when the map is saved, so paint that was erased again leaves the trees standing.
  const treesYield = (r, rgb, on) => {
    const t = treeMovesRef.current; if (!t || !followRef.current || eraModeRef.current) return; const all = t.painted ||= new Uint32Array(W * H), key = ((rgb[0] << 16) | (rgb[1] << 8) | rgb[2]) + 1;
    for (let y = Math.max(0, r.y0); y <= Math.min(H - 1, r.y1); y++) for (let x = Math.max(0, r.x0); x <= Math.min(W - 1, r.x1); x++) if (on(x, y)) all[y * W + x] = key;
  };
  const settlePainted = () => {
    const t = treeMovesRef.current, pc = paintCanvasRef.current; if (!t?.painted || !pc || eraModeRef.current) return;
    const d = pc.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, gone = new Uint8Array(W * H); let any = false;
    t.painted.forEach((key, i) => { if (!key || d[i * 4 + 3] <= 90) return; const c = key - 1; if (Math.abs(d[i * 4] - (c >> 16)) + Math.abs(d[i * 4 + 1] - ((c >> 8) & 255)) + Math.abs(d[i * 4 + 2] - (c & 255)) < 25) { gone[i] = 1; any = true; } });
    const last = t.moves[t.moves.length - 1]; if (last?.gone && last.of === t.painted) t.moves.pop(); if (any) t.moves.push({ gone, of: t.painted });
  };

  // Paint terrain colors directly onto the paint overlay canvas
  const paintAt = (pos, { color = null, size = brushSize } = {}) => {
    const canvas = paintCanvasRef.current;
    if (!canvas) return;
    const erasing = isErasing && !color;
    const fill = color || paintColor;
    const ctx = canvas.getContext('2d');
    const lx = lastPos.current.x, ly = lastPos.current.y;
    const dist = Math.sqrt((pos.x - lx) ** 2 + (pos.y - ly) ** 2);
    if (blending && !erasing && !color) {
      if (!blendRef.current) {
        const read = (c) => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H), img = read(canvas), mask = landMask(displayRef.current, seaLevel, W, H), land = mask && read(mask).data;
        blendRef.current = { img, was: img.data.slice(), done: new Float32Array(W * H), dry: (x, y) => !land || land[(y * W + x) * 4 + 3] > 200 };
      }
      const { img, ...stroke } = blendRef.current;
      const r = blendPaint({ data: img.data, w: W, h: H }, { ...stroke, x0: lx, y0: ly, x1: pos.x, y1: pos.y, radius: size / 2, colour: hexToRgb(fill), amount: blendAmount });
      if (!r) return;
      const mine = hexToRgb(fill), { data } = img, { done } = blendRef.current; treesYield(r, mine, (x, y) => { const i = y * W + x; return done[i] > 0.4 && data[i * 4] === mine[0] && data[i * 4 + 1] === mine[1] && data[i * 4 + 2] === mine[2]; });
      ctx.putImageData(img, 0, 0, r.x0, r.y0, r.x1 - r.x0 + 1, r.y1 - r.y0 + 1);
      paintDirtyRef.current = true;
      paintRevRef.current++;
      return;
    }
    const step = Math.max(1, size * 0.3);
    const steps = Math.max(1, Math.ceil(dist / step));

    ctx.save();
    if (erasing) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,1)';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = fill;
      ctx.strokeStyle = fill;
    }
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      const x = lx + (pos.x - lx) * f;
      const y = ly + (pos.y - ly) * f;
      ctx.beginPath();
      ctx.arc(x, y, size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (!erasing) { const R = size / 2, dx = pos.x - lx, dy = pos.y - ly, l2 = dx * dx + dy * dy; treesYield({ x0: Math.floor(Math.min(lx, pos.x) - R), y0: Math.floor(Math.min(ly, pos.y) - R), x1: Math.ceil(Math.max(lx, pos.x) + R), y1: Math.ceil(Math.max(ly, pos.y) + R) }, hexToRgb(fill), (x, y) => { const k = l2 ? Math.max(0, Math.min(1, ((x + 0.5 - lx) * dx + (y + 0.5 - ly) * dy) / l2)) : 0; return Math.hypot(x + 0.5 - lx - dx * k, y + 0.5 - ly - dy * k) <= R; }); }
    // Paint never lands on the ocean
    clipToLand(canvas, landMask(displayRef.current, seaLevel, W, H));
    paintDirtyRef.current = true;
    paintRevRef.current++;
  };

  // A custom biome was recoloured (toColor) or deleted with its paint (null):
  // every stored copy is updated, then the paint open here, which is saved.
  const handleBiomeRecolour = async (biomeId, lookup, toColor) => {
    const busy = toast({ title: toColor ? 'Recolouring painted areas…' : 'Erasing painted areas…', description: 'Updating every planet, map and era in this universe.' });
    try {
      const era = eraModeRef.current;
      const out = onPaintRecolour
        ? await onPaintRecolour({ biomeId, lookup, toColor, skipBaseMapId: era ? null : mapData?.id })
        : { maps: [], layers: [], failed: 0 };
      const pc = paintCanvasRef.current;
      if (era) {
        // The base paint shows under the era's strokes: take the recoloured copy.
        const mine = out.maps.find((m) => m.id === mapData?.id);
        if (mine) { try { paintDataRef.current = JSON.parse(mine.canvas_data).paintData || null; } catch { /* keep */ } }
        eraLoadedSigRef.current = null;
        if (eraPaintRef.current) loadEraPaint(eraPaintRef.current);
      } else if (pc && recolourCanvas(pc, lookup, biomeId, toColor)) {
        paintDirtyRef.current = true;
        paintRevRef.current++;
        persistMap();
      }
      renderMap();
      busy.dismiss?.();
      toast(out.failed
        ? { title: 'Some painting was not updated', description: `${out.failed} layer${out.failed === 1 ? '' : 's'} could not be changed. Try again.`, variant: 'destructive' }
        : { title: toColor ? 'Painted areas recoloured' : 'Painted areas erased' });
    } catch (err) {
      console.error(err);
      busy.dismiss?.();
      toast({ title: 'Could not update the painting', description: 'Please try again.', variant: 'destructive' });
    }
  };

  // Erasing in an era can remove paint from earlier eras too: the first time,
  // this era takes its own copy of the whole painting (earlier eras' paint
  // under its strokes) and from then on stands on its own.
  const flattenEraForErase = () => {
    const ep = eraPaintRef.current, own = paintCanvasRef.current, under = underlayCanvasRef.current;
    if (!ep || ep.ownSnapshot || snapshotPendingRef.current || !own || !under) return;
    if (!ep.underlayUrls.length && !(ep.includeBase !== false && paintDataRef.current)) return; // nothing underneath
    const tmp = document.createElement('canvas');
    tmp.width = W; tmp.height = H;
    const t = tmp.getContext('2d');
    t.drawImage(under, 0, 0);
    layPaint(t, own);
    const o = own.getContext('2d');
    o.clearRect(0, 0, W, H);
    o.drawImage(tmp, 0, 0);
    under.getContext('2d').clearRect(0, 0, W, H);
    snapshotPendingRef.current = true;
    paintDirtyRef.current = true;
    paintRevRef.current++;
    toast({
      title: 'This era now has its own painting',
      description: 'You can erase paint from earlier eras here. Later changes to earlier eras (or the Base map) won\'t show in this era or after it.',
    });
  };

  // The Measure tool. Rulers belong to the map (WorldMap.rulers): they show in every mode, and in 3D, until they are deleted.
  // every cliff on this map: those saved with it (moved along when the map grew), and those carved here since
  const treesUrl = treeMovesRef.current?.from?.url || '', [farCliffs, setFarCliffs] = useState(null); // (a map with many trees keeps them in a file)
  useEffect(() => {
    if (!treesUrl) return undefined; let here = true;
    fetch(treesUrl).then((r) => r.json()).then((s) => here && setFarCliffs({ url: treesUrl, cliffs: s.cliffs, caves: s.caves, lakes: s.lakes })).catch((e) => console.error('cliffs not loaded', e));
    return () => { here = false; };
  }, [treesUrl]);
  const cliffLines = useMemo(() => {
    const t = treeMovesRef.current, kept = treesUrl ? farCliffs?.url === treesUrl && farCliffs.cliffs : t?.from?.cliffs, saved = (Array.isArray(kept) ? kept : []).map((l) => (t.moves || []).filter((g) => !g.gone).reduce((a, g) => a.map((v, i) => (i % 2 ? v * g.sy + g.oy : v * g.s + g.ox)), l));
    return (terrainRef.current?.cliffs || []).filter(goodCliff).reduce((all, l) => addCliff(all, l, (2.7 * W) / (terrainRef.current.cols - 1)), saved.filter(goodCliff));
  }, [landStep, mapData?.id, treesUrl, farCliffs]); // eslint-disable-line react-hooks/exhaustive-deps
  const caves = useMemo(() => { // the caves dug on the 3D map, moved along likewise
    const t = treeMovesRef.current, kept = treesUrl ? farCliffs?.url === treesUrl && farCliffs.caves : t?.from?.caves;
    return (Array.isArray(kept) ? kept : []).map((q) => (t.moves || []).reduce(([x, y, r, ...up], g) => [x * g.s + g.ox, y * g.sy + g.oy, r * g.s, ...up], q));
  }, [landStep, mapData?.id, treesUrl, farCliffs]); // eslint-disable-line react-hooks/exhaustive-deps
  const lakes = useMemo(() => { // and its lakes above the sea
    const t = treeMovesRef.current, kept = treesUrl ? farCliffs?.url === treesUrl && farCliffs.lakes : t?.from?.lakes;
    return (Array.isArray(kept) ? kept : []).map(unpackLake).filter(Boolean).map((q) => (t.moves || []).filter((g) => !g.gone).reduce((l, g) => moveLake(l, g.s, g.sy, g.ox, g.oy), q));
  }, [landStep, mapData?.id, treesUrl, farCliffs]); // eslint-disable-line react-hooks/exhaustive-deps
  const measure = useMeasure({ map: mapData, on: measuring, onRulers, onClose: onMeasureClose, kmPerUnit, units, peakKm, landKey: landStep, terrain: () => displayRef.current && { ...displayRef.current, seaLevel } });
  const measureDrag = useRef(null), measurePos = (e) => { const p = getCanvasPos(e); return [p.x, p.y]; };

  const getCanvasPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  // Brush modifies the heightmap grid with hardness-controlled falloff
  const applyBrushAt = (gx, gy) => {
    if (!terrainRef.current) return;
    const t = terrainRef.current;
    if (tool === 'terrace') { // from the land as the stroke began, unless that grew at the border since
      const o = shapeOrigRef.current; if (!o || o.length !== t.rows || o[0].length !== t.cols) { shapeOrigRef.current = snapshotHeights(t.heightmap); shapeStrokeRef.current = {}; }
      terraceDab(t.heightmap, t.cols, t.rows, { gx, gy, radius: (brushSize / W) * t.cols, strength: brushStrength, hardness: brushHardness, seaLevel, orig: shapeOrigRef.current, stroke: shapeStrokeRef.current, step: terraceStep });
    } else stampTerrain(t.heightmap, t.cols, t.rows, {
      tool, gx, gy, radius: (brushSize / W) * t.cols, strength: brushStrength,
      hardness: brushHardness, seaLevel, levelTarget: levelTargetRef.current,
    });
    if (tool !== 'paint') terrainDirtyRef.current = true;
  };

  // Interpolate brush between two points for continuous strokes
  const applyBrush = (pos) => {
    if (!terrainRef.current) return;
    if (SHAPE_BRUSHES.includes(tool)) {
      const t = terrainRef.current;
      // Land grown at the border mid-stroke resizes the grid: start afresh from here.
      const o = shapeOrigRef.current;
      if (!o || o.length !== t.rows || o[0].length !== t.cols) shapeOrigRef.current = snapshotHeights(t.heightmap);
      const seg = {
        x0: (lastPos.current.x / W) * (t.cols - 1), y0: (lastPos.current.y / H) * (t.rows - 1),
        x1: (pos.x / W) * (t.cols - 1), y1: (pos.y / H) * (t.rows - 1),
      };
      const radius = tool === 'cliff' ? (10 / zoom / W) * t.cols : Math.max(1.5, (brushSize / W) * t.cols / 2);
      if (tool === 'cliff') { // its line is kept, for the 3D map to draw it sheer
        const l = shapeStrokeRef.current.line ||= [lastPos.current.x, lastPos.current.y], n = l.length;
        if (Math.hypot(pos.x - l[n - 2], pos.y - l[n - 1]) > Math.min(W / t.cols, 3 / zoom)) l.push(pos.x, pos.y);
      }
      sculptShape(t.heightmap, t.cols, t.rows, {
        tool, seg, radius, strength: brushStrength, seaLevel,
        orig: shapeOrigRef.current, stroke: shapeStrokeRef.current, hardness: brushHardness, drop: cliffDrop, seed: t.seed || 'map',
      });
      terrainDirtyRef.current = true;
      const biome = shapePaint && SHAPE_BIOME[tool] && (biomeSet.biomes || []).find((b) => b.id === SHAPE_BIOME[tool]);
      if (biome) paintAt(pos, { color: biome.color, size: brushSize * SHAPE_COVER[tool].width });
      const reach = (tool === 'cliff' ? cliffReach(cliffDrop, radius) : radius) + 2;
      renderStroke(Math.min(seg.x0, seg.x1) - reach, Math.min(seg.y0, seg.y1) - reach, Math.max(seg.x0, seg.x1) + reach, Math.max(seg.y0, seg.y1) + reach);
      return;
    }
    // Mountain ranges sweep one ridged crest along the whole stroke rather than
    // stamping point by point, so peaks, passes and foothills stay coherent.
    if (tool === 'mountain') {
      const t = terrainRef.current;
      sculptMountainRange(t.heightmap, t.cols, t.rows, {
        x0: (lastPos.current.x / W) * (t.cols - 1),
        y0: (lastPos.current.y / H) * (t.rows - 1),
        x1: (pos.x / W) * (t.cols - 1),
        y1: (pos.y / H) * (t.rows - 1),
        radius: (brushSize / W) * t.cols,
        strength: brushStrength,
        hardness: brushHardness,
        seed: `${t.seed || 'map'}-range`,
        seaLevel,
      });
      terrainDirtyRef.current = true;
      const gx0 = (lastPos.current.x / W) * (t.cols - 1), gy0 = (lastPos.current.y / H) * (t.rows - 1);
      const gx1 = (pos.x / W) * (t.cols - 1), gy1 = (pos.y / H) * (t.rows - 1);
      const reach = (brushSize / W) * t.cols * 2.5 + 2;
      renderStroke(Math.min(gx0, gx1) - reach, Math.min(gy0, gy1) - reach, Math.max(gx0, gx1) + reach, Math.max(gy0, gy1) + reach);
      return;
    }
    if (tool === 'ranges') {
      const t = terrainRef.current;
      const gx = (pos.x / W) * (t.cols - 1), gy = (pos.y / H) * (t.rows - 1);
      const lx = (lastPos.current.x / W) * (t.cols - 1), ly = (lastPos.current.y / H) * (t.rows - 1);
      const radius = (brushSize / W) * t.cols;
      const steps = Math.max(1, Math.ceil(Math.hypot(gx - lx, gy - ly) / Math.max(0.5, radius * 0.3)));
      for (let i = 1; i <= steps; i++) {
        const f = i / steps;
        adjustRanges(t.heightmap, t.cols, t.rows, {
          gx: lx + (gx - lx) * f, gy: ly + (gy - ly) * f, radius,
          strength: brushStrength, hardness: brushHardness,
          height: rangeHeight, density: rangeDensity,
          seed: t.seed || 'map', seaLevel,
        });
      }
      terrainDirtyRef.current = true;
      const reach = radius + 2;
      renderStroke(Math.min(lx, gx) - reach, Math.min(ly, gy) - reach, Math.max(lx, gx) + reach, Math.max(ly, gy) + reach);
      return;
    }
    const { cols, rows } = terrainRef.current;
    const gx = (pos.x / W) * (cols - 1);
    const gy = (pos.y / H) * (rows - 1);
    const lastGx = (lastPos.current.x / W) * (cols - 1);
    const lastGy = (lastPos.current.y / H) * (rows - 1);
    const dist = Math.sqrt((gx - lastGx) ** 2 + (gy - lastGy) ** 2);
    const brushGrid = (brushSize / W) * cols;
    const step = Math.max(0.5, brushGrid * 0.3);
    const steps = Math.max(1, Math.ceil(dist / step));
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      applyBrushAt(lastGx + (gx - lastGx) * f, lastGy + (gy - lastGy) * f);
    }
    const reach = brushGrid + 2;
    renderStroke(Math.min(lastGx, gx) - reach, Math.min(lastGy, gy) - reach, Math.max(lastGx, gx) + reach, Math.max(lastGy, gy) + reach);
  };

  const { remember: rememberColors, renderStroke } = useStrokeRender({
    terrainRef, canvasRef, offscreenRef, fallback: renderMap,
    getOpts: () => ({ terrainLayer: activeLayer === 'terrain', seaLevel, hillshade: showHillshade, lightDir: LIGHT_DIR, RW, RH }),
  });

  const handleWheel = (e) => {
    e.preventDefault();
    // Scrolling out past the fitted view climbs back to the parent map.
    if (e.deltaY > 0 && zoomRef.current <= 1.0001) {
      if (onZoomOut && Date.now() - lastZoomOutRef.current > 900) {
        lastZoomOutRef.current = Date.now();
        onZoomOut();
      }
      return;
    }
    // Zoom about the cursor, measured from the map's unzoomed origin (the
    // centre of the frame, which zooming never moves). Reading the canvas's
    // on-screen position instead lags behind fast scrolling, and the drift
    // grows with the zoom.
    const box = containerRef.current.getBoundingClientRect();
    const sx = e.clientX - (box.left + box.width / 2 - W / 2);
    const sy = e.clientY - (box.top + box.height / 2 - H / 2);
    zoomAt(Math.exp(-e.deltaY * 0.0015), sx, sy);
  };

  const handleMouseDown = (e) => {
    if (mode === 'review' || mode === 'lore') {
      // Dragging pans; in pins mode a click without dragging places a pin.
      if (e.button !== 0) return;
      setIsPanning(true);
      const p = getCanvasPos(e);
      const onMap = p.x >= 0 && p.y >= 0 && p.x <= W && p.y <= H;
      panStart.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, place: mode === 'lore' && onMap ? p : null };
      return;
    }
    // River drawing runs on top of the pan tool, so it must be checked first.
    if (riverTool) {
      const t = terrainRef.current;
      const p = getCanvasPos(e);
      if (!t) return;
      drawingRiverRef.current = {
        points: [{ x: (p.x / W) * (t.cols - 1), y: (p.y / H) * (t.rows - 1), w: riverSizeRef.current }],
      };
      riverDrawingRef.current = true;
      setIsDrawing(true);
      return;
    }
    if (tool === 'pan') {
      setIsPanning(true);
      panStart.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
      return;
    }
    if (eraModeRef.current && tool !== 'paint') {
      toast({ title: 'Sculpt on the Base map', description: 'Terrain shape is shared by every era. Switch the era picker to "Base map" to sculpt. To paint biomes in this era, use Elements mode.' });
      return;
    }
    if (eraModeRef.current && tool === 'paint' && isErasing) flattenEraForErase();
    setIsDrawing(true); clearTimeout(restRef.current);
    strokeRef.current = tool !== 'paint';
    blendRef.current = null;
    if (strokeRef.current) setDetailRect(null); // live edits draw on the base map
    lastPos.current = getCanvasPos(e);
    if ((SHAPE_BRUSHES.includes(tool) || tool === 'terrace') && terrainRef.current) {
      const t = terrainRef.current;
      shapeOrigRef.current = snapshotHeights(t.heightmap);
      shapeStrokeRef.current = tool === 'mesa'
        ? { top: mesaTop(shapeOrigRef.current, t.cols, t.rows, (lastPos.current.x / W) * (t.cols - 1), (lastPos.current.y / H) * (t.rows - 1), brushStrength, seaLevel) }
        : {};
    }
    if (tool === 'level' && terrainRef.current) {
      const t = terrainRef.current;
      const gx = clamp(Math.round((lastPos.current.x / W) * (t.cols - 1)), 0, t.cols - 1);
      const gy = clamp(Math.round((lastPos.current.y / H) * (t.rows - 1)), 0, t.rows - 1);
      levelTargetRef.current = t.heightmap[gy][gx];
    }
    if (tool === 'paint') {
      paintAt(lastPos.current);
    } else {
      applyBrush(lastPos.current);
    }
  };

  const handleMouseMove = (e) => {
    if (isPanning) {
      setPan({
        x: panStart.current.px + (e.clientX - panStart.current.x),
        y: panStart.current.py + (e.clientY - panStart.current.y),
      });
      return;
    }
    const pos = getCanvasPos(e);
    if (BRUSH_TOOLS.includes(tool) && mode === 'edit') {
      // Move the brush ring directly — re-rendering the whole editor on every
      // mouse move was a big part of the stroke lag.
      brushPosRef.current = pos;
      const el = cursorElRef.current;
      if (el) { const half = (tool === 'cliff' ? cliffCursor(zoom) : brushSize) / 2; el.style.left = `${pos.x - half}px`; el.style.top = `${pos.y - half}px`; }
      setBrushCursor(true);
    }
    if (riverDrawingRef.current) {
      const t = terrainRef.current;
      if (t && drawingRiverRef.current) {
        const gx = (pos.x / W) * (t.cols - 1), gy = (pos.y / H) * (t.rows - 1);
        const pts = drawingRiverRef.current.points;
        const last = pts[pts.length - 1];
        if (!last || Math.hypot(gx - last.x, gy - last.y) > 1.2) {
          pts.push({ x: gx, y: gy, w: riverSizeRef.current });
          renderMap();
        }
      }
      return;
    }
    if (!isDrawing) return;
    // Mouse moves can fire several times per frame; do the brush work once per
    // frame along the whole path travelled since the last frame.
    pendingPosRef.current = pos;
    if (!strokeFrameRef.current) strokeFrameRef.current = requestAnimationFrame(flushStroke);
  };

  const flushStroke = () => {
    strokeFrameRef.current = 0;
    const pos = pendingPosRef.current;
    pendingPosRef.current = null;
    if (!pos) return;
    if (tool === 'paint') {
      paintAt(pos);
    } else {
      applyBrush(pos);
    }
    lastPos.current = pos;
    // Land drawn toward the border grows the ocean right away, mid-stroke.
    const t = terrainRef.current;
    const grown = tool !== 'paint' && t ? growTerrain(t.heightmap, t.cols, t.rows, seaLevel) : null;
    if (grown) {
      const s = (grown.cols - 1 - 2 * grown.px) / (grown.cols - 1);
      const sy = (grown.rows - 1 - 2 * grown.py) / (grown.rows - 1);
      lastPos.current = {
        x: pos.x * s + (grown.px / (grown.cols - 1)) * W,
        y: pos.y * sy + (grown.py / (grown.rows - 1)) * H,
      };
      applyGrowth(grown, seaLevel);
    }
  };

  const handleMouseUp = (e) => {
    if (isPanning && panStart.current.place) {
      const s = panStart.current;
      setIsPanning(false);
      s.place = null;
      if (e && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 5 && onPinPlace) onPinPlace(getCanvasPos(e));
      return;
    }
    if (riverDrawingRef.current) {
      riverDrawingRef.current = false;
      setIsDrawing(false);
      const t = terrainRef.current;
      const drawn = drawingRiverRef.current?.points || [];
      // Snap against the same cleaned grid the map renders, so rivers meet real
      // lakes and coasts rather than one-cell specks.
      const pts = t
        ? snapRiverToWater(drawn,
            fillSmallLakes(t.heightmap, t.cols, t.rows, seaLevel, Math.max(4, Math.round(t.cols * t.rows * 0.0003))),
            t.cols, t.rows, seaLevel, Math.max(6, Math.round(t.cols * 0.035)))
        : drawn;
      drawingRiverRef.current = null;
      renderMap();
      if (pts.length >= 2 && mapData?.id) {
        const manualCount = riversRef.current.filter(r => r.kind === 'manual').length;
        const course = courseRef.current; // a river's new course keeps its name and colour
        courseRef.current = null;
        const eraId = riverErasRef.current?.eraId;
        base44.entities.River.create({
          world_id: mapData.world_id, universe_id: universeId, continent_id: mapData.id,
          name: course?.name || `${mapData.name} River ${manualCount + 1}`, kind: 'manual',
          points: serializePolylines([pts]), color: course?.color || riverColorRef.current,
          order_index: riversRef.current.length, hidden: false,
          // drawn in an era, it starts in that era
          ...(eraId ? { founded_era_id: eraId } : {}),
        }).then(refreshRivers).catch(e => console.error(e));
      }
      return;
    }
    if (isPanning) { setIsPanning(false); return; }
    if (isDrawing) {
      if (strokeFrameRef.current) { cancelAnimationFrame(strokeFrameRef.current); flushStroke(); }
      setIsDrawing(false);
      blendRef.current = null;
      const wasStroke = strokeRef.current;
      strokeRef.current = false;
      // Land pushed up against the border gets open ocean added around it.
      const t = terrainRef.current;
      if (tool === 'cliff' && t && shapeStrokeRef.current.line?.length >= 4) t.cliffs = addCliff(t.cliffs || [], shapeStrokeRef.current.line, (2.7 * W) / (t.cols - 1));
      if (tool === 'terrace' && t && shapeStrokeRef.current.mask?.length === t.cols * t.rows) { const edges = terraceLines(shapeStrokeRef.current, t.cols, t.rows, W, H, seaLevel); if (edges.length) t.cliffs = addTerraces(t.cliffs || [], edges, (2.7 * W) / (t.cols - 1)); }
      const grown = tool !== 'paint' && t ? growTerrain(t.heightmap, t.cols, t.rows, seaLevel) : null;
      if (grown) {
        applyGrowth(grown, seaLevel);
        saveToHistory();
      } else if (eraModeRef.current && tool === 'paint') {
        saveEraPaint();
        renderAtRest();
      } else {
        if (tool !== 'paint') saveToHistory();
        persistMap();
        if (wasStroke || tool === 'paint') renderAtRest();
      }
    }
  };

  return (
    <div className="flex h-full flex-col">
      {mode === 'edit' && (
        <div className="flex flex-wrap items-center gap-3 border-b p-3" style={{ borderColor: 'hsl(var(--border))' }}>
          <TerrainToolBar tool={tool} keys={toolKeys} onTool={(t) => {
            if (eraPaint && t !== 'paint' && t !== 'pan') {
              toast({ title: 'Sculpt on the Base map', description: 'Terrain shape is shared by every era. Switch the era picker to "Base map" to sculpt. To paint biomes in this era, use Elements mode.' });
              return;
            }
            setTool(t);
          }} />
          {eraPaint && !paintOnly && (
            <span className="rounded-md px-2 py-1 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
              Terrain shape is shared by every era: switch to the Base map to sculpt
            </span>
          )}
          {eraPaint && paintOnly && (
            <span className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}
              title={eraPaint.ownSnapshot
                ? 'This era keeps its own copy of the painting: earlier eras and the Base map no longer show under it. Later eras build on it.'
                : 'Strokes painted here appear in this era and every later era; erasing here can remove paint from earlier eras too. Terrain shape is shared by all eras.'}>
              {eraPaint.ownSnapshot
                ? 'This era has its own painting'
                : eraPaint.snapshotEra
                  ? `Painting on top of ${eraPaint.eraName?.(eraPaint.snapshotEra)}`
                  : "Painting this era's biomes"}
              {eraPaint.ownSnapshot && eraPaint.onSetSnapshot && (
                <button className="underline hover:opacity-80" style={{ color: 'hsl(var(--foreground))' }}
                  title="Show earlier eras' paint under this era again (areas you erased here come back)"
                  onClick={async () => {
                    if (!(await confirmDialog({ title: 'Build on earlier eras again?', message: 'Earlier eras and the Base map will show under this era again, so paint you erased here comes back. Your strokes in this era stay.', confirmLabel: 'Build on earlier eras' }))) return;
                    try { await eraPaint.onSetSnapshot(eraPaint.key, false); } catch (err) { console.error(err); toast({ title: 'Could not change this era', description: 'Please try again.', variant: 'destructive' }); }
                  }}>
                  Build on earlier eras
                </button>
              )}
            </span>
          )}

          {/* Paint Palette */}
          {tool === 'paint' && (
            <PaintPalette paintColor={paintColor} isErasing={isErasing} biomeSet={universeId ? biomeSet : null} onRecolour={handleBiomeRecolour}
              onColor={(c) => { setPaintColor(c); setIsErasing(false); }}
              onToggleErase={() => setIsErasing(!isErasing)}
              follow={follow} onFollow={setFollow} inEra={!!eraPaint}
              mode={isErasing ? 'erase' : blending ? 'blend' : 'brush'} amount={blendAmount} onAmount={setBlendAmount}
              onMode={(m) => { setIsErasing(m === 'erase'); setBlending(m === 'blend'); }} />
          )}

          {SHAPE_BIOME[tool] && (
            <label className="flex items-center gap-1.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}
              title={SHAPE_COVER[tool].title}>
              <input type="checkbox" checked={shapePaint} onChange={(e) => setShapePaint(e.target.checked)} className="accent-[hsl(var(--primary))]" />
              {SHAPE_COVER[tool].label}
            </label>
          )}

          {tool === 'ranges' && (
            <RangeBrushControls height={rangeHeight} density={rangeDensity}
              onHeightChange={setRangeHeight} onDensityChange={setRangeDensity} />
          )}

          {/* Brush Controls */}
          {(BRUSH_TOOLS.includes(tool)) && (
            <BrushSliders size={brushSize} strength={brushStrength} hardness={brushHardness}
              onSize={setBrushSize} onStrength={setBrushStrength} onHardness={setBrushHardness} sizeOnly={tool === 'paint'} steady={tool === 'beach'}
              cliff={tool === 'cliff' ? { drop: cliffDrop, onDrop: setCliffDrop, peakKm, units } : null}
              steps={tool === 'terrace' ? { drop: terraceStep, onDrop: setTerraceStep, peakKm, units } : null} />
          )}

          {/* Sea level is part of the terrain, shared by every era */}
          {!eraPaint && !paintOnly && (
            <label className="flex items-center gap-2 text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}
              title="Raise to flood the coasts, lower to reveal more land. Saved with the landmass.">
              Sea level
              <input type="range" min="0.2" max="0.7" step="0.01" value={seaLevel}
                onChange={(e) => { const v = Number(e.target.value); setSeaLevel(v); seaLevelRef.current = v; }}
                onPointerUp={() => persistMap()} onKeyUp={() => persistMap()}
                className="w-20" />
              <span className="w-8 tabular-nums">{Math.round(seaLevel * 100)}%</span>
            </label>
          )}

          <div className="ml-auto flex items-center gap-2">
            {/* rivers can be drawn and changed in any era (they flow in the eras they're set to) */}
            {!paintOnly && <div className="relative">
              <button onClick={() => setShowRiverPanel(!showRiverPanel)} title="Rivers"
                className="flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium"
                style={riverTool ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
                <Waves className="h-4 w-4" /> Rivers
              </button>
              {showRiverPanel && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowRiverPanel(false)} />
                  <div className="absolute left-0 top-full z-20 mt-1 w-72 rounded-lg shadow-xl" style={{ background: 'hsl(var(--popover))' }}>
                    <RiverPanel
                      rivers={rivers}
                      riverTool={riverTool ? 'draw' : null}
                      onToolChange={(next) => { setRiverTool(!!next); setShowRiverPanel(false); }}
                      onAuto={eraPaint ? null : handleAutoRivers}
                      autoBusy={autoBusy}
                      onDelete={handleDeleteRiver}
                      riverColor={riverColor}
                      onColorChange={setRiverColor}
                      drawSize={riverSize} onDrawSize={setRiverSize}
                      onResize={handleRiverSize}
                      eras={riverEras?.eras || []} eraId={riverEras?.eraId || ''} inEra={riverInEra}
                      onUpdate={handleUpdateRiver} onChangeCourse={handleChangeCourse}
                    />
                  </div>
                </>
              )}
            </div>}
            {!eraPaint && !paintOnly && <>
            <button onClick={handleUndo} title="Undo" aria-label="Undo" disabled={!histState.canUndo} className="rounded-md p-2 disabled:opacity-30 hover:bg-[hsl(var(--muted))]"><Undo2 className="h-4 w-4" /></button>
            <button onClick={handleRedo} title="Redo" aria-label="Redo" disabled={!histState.canRedo} className="rounded-md p-2 disabled:opacity-30 hover:bg-[hsl(var(--muted))]"><Redo2 className="h-4 w-4" /></button>
            </>}
            <ToolMenu label="Display" icon={SlidersHorizontal} title="What the map shows" align="end" style={{ color: 'hsl(var(--muted-foreground))' }} items={[
              { title: 'Colour the map by' }, ...LAYERS.map((l) => ({ label: l.label, hint: l.hint, icon: l.icon, chosen: activeLayer === l.key, run: () => setActiveLayer(l.key) })),
              { title: 'Show' }, { label: 'Rivers', on: showRivers, run: () => setShowRivers(!showRivers) }, { label: 'Relief shading', on: showHillshade, run: () => setShowHillshade(!showHillshade) }, { label: 'Contour lines', on: showContours, run: () => setShowContours(!showContours) },
            ]} />
            {!eraPaint && !paintOnly && <>
            <ToolMenu label="Generate" icon={Sparkles} title="Let the app shape land for you" align="end" style={{ color: 'hsl(var(--muted-foreground))' }} items={[
              { label: 'Mountain ranges', hint: 'Raised where tectonic plates collide', icon: Waypoints, run: handleTectonicRanges },
              onSprinkleLandforms && { label: 'Landforms…', hint: 'Volcanoes, caves, waterfalls and others where the land suits them', icon: MountainSnow, run: () => setTimeout(() => setShowSprinkle(true)) },
              onCoastNames && { label: 'Coast names…', hint: 'Finds the bays, straits, capes and islands, and suggests names for them', icon: Waves, run: onCoastNames },
              '-', { label: 'New random land…', hint: 'Replaces the whole landmass', icon: RefreshCw, danger: true, run: handleRegenerate },
            ]} />
            {onSprinkleLandforms && <div className="relative">
              {showSprinkle && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowSprinkle(false)} />
                  <div className="absolute right-0 top-full z-20 mt-1 w-64 rounded-lg border p-2 shadow-xl" style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--popover-foreground))' }}>
                    <p className="px-1 pb-2 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      Volcanoes on the high peaks, caves in steep slopes, oases in deserts, waterfalls on rivers, sea stacks off the coast… They come in as scenery; give any of them a lore card from its panel.
                    </p>
                    <div className="flex gap-1">
                      {[['few', 'A few'], ['some', 'Some'], ['many', 'Many']].map(([k, label]) => (
                        <button key={k} onClick={() => handleSprinkle(k)} className="flex-1 rounded-md px-2 py-1.5 text-xs font-medium"
                          style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>{label}</button>
                      ))}
                    </div>
                    {onUndoSprinkle && (
                      <button onClick={() => { setShowSprinkle(false); onUndoSprinkle(); }} className="mt-2 w-full rounded-md px-2 py-1.5 text-xs"
                        style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>Remove the last ones added</button>
                    )}
                  </div>
                </>
              )}
            </div>}
            </>}
            <button onClick={handleSaveMap} title="Save & sync to globe"
              className="flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium"
              style={justSaved
                ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                : { background: 'hsl(var(--accent))', color: 'hsl(var(--accent-foreground))' }}>
              {justSaved ? <Check className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
              {justSaved ? 'Saved & Synced' : 'Save & Sync'}
            </button>
          </div>
        </div>
      )}

      <div ref={containerRef} className="relative flex-1 overflow-hidden" style={{ background: '#13283f' }}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => { setBrushCursor(null); handleMouseUp(); }}>
        {awaiting && (
          <div role="status" className="absolute inset-0 z-20 flex items-center justify-center" style={{ background: 'rgba(11,24,40,0.7)' }}>
            <span className="flex items-center gap-2 rounded-lg px-4 py-2 text-sm" style={{ background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}>
              <Loader2 className="h-4 w-4 animate-spin" /> Finishing your last save…
            </span>
          </div>
        )}
        {/* The open sea around the map is drawable too: strokes can start out
            here, and land pushed toward the border grows the map outward. */}
        <div className="absolute inset-0"
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onWheel={handleWheel}
          style={{ cursor: isPanning ? 'grabbing' : mode === 'review' || mode === 'lore' || tool === 'pan' ? 'grab' : mode === 'edit' ? 'none' : 'default' }} />
        <div
          ref={layersEl}
          className="absolute"
          style={{
            width: W, height: H,
            transformOrigin: '0 0',
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            left: '50%',
            top: '50%',
            marginLeft: -W / 2,
            marginTop: -H / 2,
          }}
        >
          <canvas
            ref={canvasRef} data-ground=""
            width={RW}
            height={RH}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onWheel={handleWheel}
            onContextMenu={(e) => { e.preventDefault(); if (mode === 'lore' && onPinPlace) onPinPlace(getCanvasPos(e)); }}
            style={{ cursor: isPanning ? 'grabbing' : mode === 'review' ? 'grab' : mode === 'lore' ? 'crosshair' : tool === 'pan' ? 'grab' : 'none', width: W, height: H, imageRendering: 'auto', display: 'block', ...EDGE_FADE }}
          />
          <canvas
            ref={detailCanvasRef} data-ground=""
            className="pointer-events-none absolute"
            // Sized in screen pixels and placed with a transform: left/top are rounded to 1/64 px,
            // which zoomed tens of thousands of times would throw the close-up far off.
            style={detailRect
              ? { left: 0, top: 0, transformOrigin: '0 0', width: (detailRect.x1 - detailRect.x0) * detailRect.z, height: (detailRect.y1 - detailRect.y0) * detailRect.z,
                  transform: `translate(${detailRect.x0}px, ${detailRect.y0}px) scale(${1 / detailRect.z})` }
              : { display: 'none' }}
          />
          <canvas
            ref={paintCanvasRef} data-ground=""
            width={W}
            height={H}
            className="pointer-events-none absolute inset-0"
            // Shown only as live feedback mid-stroke; at rest the paint is drawn into the map under its rivers and ink.
            style={{ width: W, height: H, opacity: isDrawing && tool === 'paint' ? 1 : 0 }}
          />
          <SubMapOverlays maps={maps} parentId={mapData?.id} />
          {focusOutline?.length >= 3 && (
            // A territory's sub-map: everything outside the territory is faded.
            <svg className="pointer-events-none absolute inset-0" width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ overflow: 'visible' }}>
              <path fillRule="evenodd" fill={theme.id === 'ancient' ? 'rgba(214,196,152,0.8)' : theme.id === 'political' ? 'rgba(255,255,255,0.65)' : 'rgba(8,12,22,0.55)'}
                d={`M${-W},${-H}H${2 * W}V${2 * H}H${-W}Z M${focusOutline.map((p) => p.join(',')).join('L')}Z`} />
              <path d={openLines(focusOutline, seaAt, SHORE).map((l) => `M${l.map((p) => p.join(',')).join('L')}`).join('')} fill="none"
                stroke={theme.id === 'ancient' ? '#5a3c1c' : 'rgba(255,255,255,0.75)'} strokeWidth={2} strokeDasharray="6 4" />
            </svg>
          )}
          {activeLayer === 'terrain' && lakes.length > 0 && <LakeMarks lakes={lakes} width={W} height={H} />}
          {activeLayer === 'terrain' && <CliffMarks lines={cliffLines} terrain={displayRef.current} width={W} height={H} zoom={zoom} seaLevel={seaLevel} step={landStep} />}
          {activeLayer === 'terrain' && caves.length > 0 && <CaveMarks caves={caves} width={W} height={H} zoom={zoom} />}
          <TerritoryLayer territories={territories} width={W} height={H} theme={theme.territories} display={borderStyle} hiddenId={borderEdit ? selectedTerritoryId : null} zoom={zoom} seaAt={seaAt}
            onLabelClick={borderEdit ? null : onTerritoryLabelClick} />
          {labelsLayer && (
            <MapLabelsLayer {...labelsLayer} width={W} height={H} zoom={zoom} getSnapper={getSnapper}
              panHandlers={{ onMouseDown: handleMouseDown, onMouseMove: handleMouseMove, onWheel: handleWheel }}
              barTarget={labelsLayer.editing ? barEl : null} />
          )}
          {roadsLayer && (
            <RoadsOverlay {...roadsLayer} everything={picturing} showRoutes={roadsLayer.showRoutes || activeLayer === 'trade'} width={W} height={H} zoom={zoom} themeId={theme.id}
              getPath={getRoadPath} places={roadPlaces} kmPerUnit={kmPerUnit} units={units}
              onAcceptSuggestion={(sg) => roadsLayer.onAcceptSuggestion?.(sg, getRoadPath(sg.from, sg.to, 'dirt') || [sg.from, sg.to])}
              panHandlers={{ onMouseDown: handleMouseDown, onMouseMove: handleMouseMove, onWheel: handleWheel }}
              barTarget={barEl} />
          )}
          {borderEdit && !drawingTerritory && (
            <BorderEditOverlay territories={territories} width={W} height={H} zoom={zoom}
              selectedId={selectedTerritoryId} onSelect={onSelectTerritory} onChange={onTerritoryEdit}
              getSnapper={getSnapper} snapOn={snapBorders} onToggleSnap={onToggleSnap} onDrawNew={onDrawBorder} onNamePath={onTerritoryNamePath}
              panHandlers={{ onMouseDown: handleMouseDown, onMouseMove: handleMouseMove, onWheel: handleWheel }}
              barTarget={barEl} />
          )}
          {theme.id === 'ancient' && <AncientMapDecor width={W} height={H} title={mapData?.name} />}
          {drawingTerritory && onTerritoryDrawn && (
            <TerritoryDrawOverlay width={W} height={H} zoom={zoom} onFinish={onTerritoryDrawn} onCancel={onCancelTerritory}
              getSnapper={snapBorders ? getSnapper : null} onWheel={handleWheel} />
          )}
          {brushCursor && (BRUSH_TOOLS.includes(tool)) && mode === 'edit' && (
            <BrushCursor tool={tool} size={tool === 'cliff' ? cliffCursor(zoom) : brushSize} posRef={brushPosRef} elRef={cursorElRef} />
          )}
          {mode === 'edit' && riverTool && (
            <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full px-3 py-1 text-xs"
              style={{ background: 'rgba(10,10,20,0.75)', color: 'rgba(220,230,245,0.9)' }}>
              Drag on the map to draw a river · ends snap to nearby lakes and coasts
            </div>
          )}
          {/* While painting, pins show but let strokes pass through them. */}
          <div className={paintOnly ? 'pointer-events-none absolute inset-0' : 'contents'}>
            <MapGridAndPins showPins={mode === 'lore' || mode === 'review' || paintOnly}
              pins={pins} maps={maps} width={W} height={H} zoom={zoom} onPinClick={onPinClick} onPinMove={mode === 'lore' ? onPinMove : undefined} /* pins move only in Elements > Place; in Review a click opens the lore card */  themeId={theme.id} />
          </div>
          {/* Floating islands overhead sit above the pins (only their label takes clicks). */}
          <SkyIslandMarkers islands={skyIslands} width={W} height={H} zoom={zoom} onOpen={onOpenSky} />
          {tradeRoutes.length > 0 && (
            <TradeRouteOverlay routes={tradeRoutes} width={W} height={H} />
          )}
          {areaKind && onAreaKind && (
            <AreaSelectOverlay width={W} height={H} zoom={zoom} onWheel={handleWheel}
              label={areaKind === 'region' ? 'kingdom / region' : areaKind}
              territories={territories} getSnapper={snapBorders ? getSnapper : null}
              onSelectOutline={(pts) => {
                // Cut to the outline's bounds; the outline is kept so the land outside is faded.
                const k = areaKind; onAreaKind(null);
                handleAddHere(k, territoryArea(pts, W, H), { focusPoly: pts });
              }}
              onSelectTerritory={(t) => {
                // Cut to the territory's bounds; its outline is kept so the land outside is faded.
                const k = areaKind; onAreaKind(null);
                const pts = parsePoints(t.points);
                handleAddHere(k, territoryArea(pts, W, H), { suggestedName: t.name, focusPoly: pts });
              }}
              onCancel={() => onAreaKind(null)}
 />
          )}
          {mode === 'edit' && onEnterSubMap && (
            <SubMapMarkers pins={pins} maps={maps} width={W} height={H} zoom={zoom} onEnter={onEnterSubMap} />
          )}
        </div>
          {(measure.rulers.length > 0 || measure.drafts.length > 0) && (
            <svg className="pointer-events-none absolute" width={W} height={H} viewBox={`0 0 ${W} ${H}`}
              style={{ left: '50%', top: '50%', marginLeft: -W / 2, marginTop: -H / 2, transformOrigin: '0 0', transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, overflow: 'visible', zIndex: 15 }}>
              <RulerMarks rulers={measure.rulers} draft={measure.drafts} zoom={zoom} kmPerUnit={kmPerUnit} units={units} onRemove={measure.remove} />
            </svg>
          )}
          {measuring && (
            <div className="absolute inset-0" style={{ cursor: 'crosshair', zIndex: 14, touchAction: 'none' }}
              // a click measures, a drag moves the map
              onPointerDown={(e) => { if (e.button || !e.isPrimary) return; measureDrag.current = { x: e.clientX, y: e.clientY, pan, moved: false }; e.currentTarget.setPointerCapture?.(e.pointerId); }}
              onPointerMove={(e) => { const d = measureDrag.current; if (!d) { if (e.pointerType !== 'touch') measure.point(measurePos(e)); return; } if (!e.isPrimary || (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5)) return; d.moved = true; setPan({ x: d.pan.x + e.clientX - d.x, y: d.pan.y + e.clientY - d.y }); }}
              onPointerUp={(e) => { const d = measureDrag.current; if (!e.isPrimary) return; measureDrag.current = null; if (d && !d.moved) measure.click(measurePos(e), 4 / zoom); }}
              onPointerCancel={() => { measureDrag.current = null; }} onPointerLeave={() => measure.point(null)}
              onDoubleClick={measure.keep} onWheel={handleWheel} />
          )}
          {measuring && <MeasurePanel measure={measure} peakKm={peakKm} onPeak={onPeak} kmPerUnit={kmPerUnit} units={units} onClose={onMeasureClose} className="top-16" />}
          {themePicker && (
            <div className="absolute left-4 top-4 z-10 flex items-start gap-2">
              <MapThemePicker {...themePicker}>{onBeach && <BeachPicker value={beachKind} onChange={onBeach} />}</MapThemePicker>
            </div>
          )}
          <div ref={setBarEl} className="pointer-events-none absolute inset-x-0 top-0 z-20 [&>*]:pointer-events-auto" />
          {kmPerUnit > 0 && (() => {
            const bar = scaleBar(kmPerUnit / zoom, units);
            const area = landFrac * W * H * kmPerUnit * kmPerUnit;
            return (
              <div className="pointer-events-none absolute bottom-4 left-4 z-10 rounded-lg px-3 py-2 text-xs backdrop-blur-md"
                style={{ background: 'hsl(var(--popover) / 0.85)', border: '1px solid hsl(var(--border))', color: 'hsl(var(--popover-foreground))' }}>
                {bar && (
                  <div className="mb-1">
                    <div style={{ width: bar.px, height: 6, borderLeft: '2px solid currentColor', borderRight: '2px solid currentColor', borderBottom: '2px solid currentColor' }} />
                    <span className="font-medium">{bar.label}</span>
                  </div>
                )}
                <div style={{ color: 'hsl(var(--muted-foreground))' }}>Land area ≈ {formatArea(area, units)}</div>
              </div>
            );
          })()}
        {(
          <ZoomControls zoom={zoom} busy={addBusy}
            onZoom={(f) => zoomAt(f, W / 2, H / 2)}
            onReset={() => zoomAt(0, 0, 0)}
            onAddHere={onCreateSubMap && onAreaKind && mode !== 'edit' ? onAreaKind : null} />
        )}
      </div>
    </div>
  );
}