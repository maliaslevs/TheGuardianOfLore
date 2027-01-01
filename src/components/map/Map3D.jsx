import { ToastAction } from '@/components/ui/toast';
import wheelTurn, { isZoom, turnBy, wheelOn } from '@/lib/wheelTurn';
import LoadingTale from '@/components/LoadingTale';
import { alongRuler, labelSpot, ringOf, rulerText } from '@/lib/rulers';
import { useMarkSpot } from '@/lib/tutorialSpot';
import { cleanLand } from '@/lib/landmass';
import useMeasure from '@/hooks/useMeasure';
import BeachPicker from '@/components/map/BeachPicker';
import MeasurePanel from '@/components/map/MeasurePanel';
import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from '@/lib/orbitControls';
import { Armchair, BrickWall, ArrowLeft, BoxSelect, Building2, DoorOpen, Fish, Footprints, Globe2, Hand, Layers, Maximize, Minus, Mountain, MousePointer2, Orbit, Paintbrush, Pause, PawPrint, Pencil, Play, Plus, Route, Ruler, Send, Ship, Trees, Users, X } from 'lucide-react';
import RoadDrawPanel from '@/components/map/RoadDrawPanel';
import WallPanel from '@/components/map/WallPanel';
import { undoKey } from '@/components/map/UndoRoads';
import RoadPoints, { BORDER, WALL } from '@/components/map/RoadPoints';
import TownBorderEdit from '@/components/map/TownBorderEdit';
import { borderRound } from '@/lib/town/borderRound';
import { ROAD_STYLES, curveRoad, isArea, isRing, neatRoad, onRoad, onlyWays, pulledPoint, roadBends, roadLine } from '@/lib/roadPath';
import { enclosed, followed, jointAt, moveJoint, pointsOf, ringMoved, ringWithout, snapRoad } from '@/lib/roadLinks';
import { canPave } from '@/lib/roadSurface';
import { inPoly } from '@/lib/floorplanGeom';
import { useNextCurve } from '@/components/map/RoadCurve';
import { readPoints } from '@/lib/landscape/tableMap';
import { base44 } from '@/api/base44Client';
import { loadLand, riverLines } from '@/lib/landscape/land';
import { createEditor } from '@/lib/landscape/landEditor';
import useLandSave from '@/hooks/useLandSave';
import { useSaver } from '@/lib/saveHub';
import { Link, useNavigate } from 'react-router-dom';
import { holdMapHotkeys, useMapHotkeys } from '@/hooks/useMapKeybinds';
import { BUILTIN_BIOMES } from '@/lib/biomes';
import { toast } from '@/components/ui/use-toast';
import { scaleCliff, USUAL_CLIFF } from '@/lib/cliffHeight';
import { MOST_LAKES } from '@/lib/landscape/lakes';
import LandBrushPanel, { LARGEST, OPPOSITE, SMALLEST } from '@/components/map/LandBrushPanel';
import { TREE_BRUSH, lookOf } from '@/components/map/TreePalette';
import { TREES, WILD } from '@/lib/landscape/trees';
import { MOST_SINGLE } from '@/lib/landscape/treeLayer';
import { buildTableMap, TABLE_WIDTH } from '@/lib/landscape/tableMap';
import { paintedSea, rootOf } from '@/lib/world3d/landSea';
import { ensureFont } from '@/lib/fonts';
import { formatDistance, scaleBar } from '@/lib/mapScale';
import { formatHeight } from '@/lib/climb';
import { parseLook } from '@/lib/landscape/planBuilding';
import { coloursOf, holdings } from '@/lib/landscape/buildings';
import { housesSig, insideSig, isSettlement, KIND_WORD, lookInside, placeAt, placeKind, standsOn, townSpots } from '@/lib/landscape/places3d';
import { houseShell, shellMap } from '@/lib/landscape/houseShells';
import { footprint } from '@/lib/landscape/buildingArt';
import { isHousePin } from '@/lib/housePins';
import useOutdoorDecor from './useOutdoorDecor';
import useAround, { AbroadBar } from './useAround';
import { useOwnVersion } from '@/hooks/useOwnHouses';
import { parseTownDoc, townEdge } from '@/lib/town/townDoc';
import { drawnHouses, isBlank } from '@/lib/town/realHouses';
import { pointInPolygon } from '@/lib/borderSnap';
import { acrossOf, LEAST_M, MOST_M, ringAround, within } from '@/lib/placeBorders';
import { HOUSE_WAY, HousePicker, nextLook } from '@/components/map/HousePicker';
import BorderPanel from '@/components/map/BorderPanel';
import { BuildingGroup, BuildingList, BuildingPanel } from '@/components/map/BuildingPanel';
import { createCaveBrush } from '@/lib/landscape/caveBrush';
import { createWalk } from '@/lib/landscape/streetWalk';
import FishingBar, { CatchBag } from './FishingBar';
import useFishing from './useFishing';
import FarmingBar from './FarmingBar';
import useFarming from './useFarming';
import { charmName, shoreOf } from '@/lib/character/merfolk';
import SwimBar, { swimWords } from './SwimBar';
import WalkAs, { useEyesKey, useWalkAs } from '@/components/room/WalkAs';
import { createWalker } from '@/lib/character/walker';
import { mapSky } from '@/lib/landscape/mapSky';
import { wayBack } from '@/lib/room/chart';
import MapDock, { dockStyle } from '@/components/map/MapDock';
import ClockChip from '@/components/clock/ClockChip';
import { Tick } from '@/components/clock/ClockPanel';
import useWorldClock from '@/hooks/useWorldClock';
import useMapYear from '@/components/map/useMapYear';
import PlacePin, { crystalColour, isCrystal } from '@/components/map/PlacePin';
import CrystalPanel from '@/components/map/CrystalPanel';
import CrystalGlyph from '@/components/map/CrystalGlyph';
import { createCrystals } from '@/lib/landscape/crystals';
import { createLandforms } from '@/lib/landscape/landforms3d';
import { landformById } from '@/lib/landforms';
import useTownLife from '@/components/life/useTownLife';
import TownLifePanel from '@/components/life/TownLifePanel';
import { DEFAULT_BORDER_STYLE } from '@/components/map/TerritoryLayer';
import { realmLabels, routeLines } from '@/lib/landscape/mapLines';
import useKept from '@/hooks/useKept';
import { takeShot } from '@/lib/globeDive';
import { still } from '@/lib/motion';
import { byDetail, useDetail } from '@/lib/detailSetting';
import DetailSetting from '@/components/DetailSetting';
import { setMapSky } from '@/lib/grain/glass';
import { followWaters } from '@/lib/sea/ours';
import useWildlife from '@/components/life/useWildlife';
import { lanesCut } from '@/lib/openSea';
import BoatCard, { Aboard } from '@/components/map/BoatCard';
import useBoarding from '@/components/map/useBoarding';
import { wayIn, wholeCraft } from '@/lib/boats';

const OutdoorDecor = lazy(() => import('./OutdoorDecor'));
const SeaLifeDialog = lazy(() => import('@/components/species/SeaLifeDialog'));

const TOOLS = [
  { id: 'pan', label: 'Pan', icon: Hand, hint: 'Drag to move the map · right-drag to turn it · click a pin to go there' },
  { id: 'orbit', label: 'Orbit', icon: Orbit, hint: 'Drag to turn and tilt · right-drag to move' },
  { id: 'select', label: 'Select', icon: MousePointer2, hint: 'Click a place or its pin to change it' },
  { id: 'travel', label: 'Travel', icon: Send, hint: 'Click anywhere to go down to that spot' },
  { id: 'walk', label: 'Walk', icon: Footprints, hint: 'W A S D walks, Shift runs · drag to look · walk into a door to go in · E fishes by the water' },
  { id: 'build', label: 'Build', icon: Building2, hint: 'Choose a building, town or kingdom, then click where it stands' },
  { id: 'roads', label: 'Roads', icon: Route, hint: 'Click a road to see its points and move them · draw new ones, make roundabouts or pave squares from the list on the right · drag to move the map' },
  { id: 'walls', label: 'Walls', icon: BrickWall, hint: 'Draw a great wall or a fence anywhere, point by point · click one to change it or move its points · drag to move the map' },
  { id: 'measure', label: 'Measure', icon: Ruler, hint: 'Click to measure · drag to move the map · right-drag to turn it' },
  { id: 'land', label: 'Land', icon: Mountain, hint: 'Sculpt, paint and plant the land' },
];
const laysLines = (t) => t === 'roads' || t === 'walls'; // tools that draw a line, point by point
const BRUSHES = [
  { id: 'sculpt', label: 'Sculpt', icon: Mountain, hint: 'Drag to shape · right-drag turns · W A S D moves' },
  { id: 'paint', label: 'Paint', icon: Paintbrush, hint: 'Drag to paint · right-drag turns · W A S D moves' },
  { id: 'trees', label: 'Trees', icon: Trees, hint: 'Drag to plant · right-drag turns · W A S D moves' },
];
const LAYERS = [['places', 'Places and pins'], ['labels', 'Labels'], ['roads', 'Roads'], ['walls', 'Walls and fences'], ['trade', 'Trade routes'], ['borders', 'Borders'], ['names', 'Kingdom names'], ['rivers', 'Rivers'], ['trees', 'Trees'], ['landforms', 'Landforms'], ['folk', 'Townspeople and farms'], ['wild', 'Wild creatures'], ['around', 'Other lands and the open sea']];
const YEAR = { seasons: true, days: true, falling: true }; // what the clock may change: the land, the light seen from above, what falls from the sky
const SHOWN = { places: true, labels: true, roads: true, walls: true, rivers: true, trees: true, landforms: true, folk: true, wild: true, around: true };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } };
const typing = (e) => e.target?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"]') || e.metaKey || e.ctrlKey || e.altKey;
const brushing = (t) => t === 'sculpt' || t === 'paint' || t === 'trees';
const BRUSH = { sculpt: { tool: 'raise', size: 40, strength: 0.03, hardness: 0.35, peaks: 0.5, density: 0.5, cover: true }, paint: { tool: 'paint', size: 40, mode: 'brush', colour: BUILTIN_BIOMES.find((b) => b.id === 'forest')?.color || '#2f6b3b' }, trees: TREE_BRUSH };
const RANK = { kingdom: 0, city: 1, town: 2, hamlet: 3, floorplan: 4 }, LONE = { id: 'crystal', name: 'Teleportation crystal', crystal: true };

// The map as a model on a table. Your view, layers and tool are remembered.
export default function Map3D({ dive = null, onLanded, onSpace, northAt, map, world = null, universe = null, onRulers, measuring = false, onMeasure, peakKm, onPeak, beach = null, beachKind = '', onBeach, maps = [], pins = [], labels: written = [], roads = [], walls = [], routes = [], showRoutes = true, onShowRoutes, territories = [], borderStyle = null, onBorderStyle, riverEras = null, eraPaint = null, biomeLookup = null, kmPerUnit = 1, units = 'mi', floatHeight = 0, worldPins = [], onBuildOpen, onPin, onEdit, onFlat, onOpenMap, onNewBuilding, onPlaceBuilding, onPinChange, onPinsChange, houses = null, onRemoveBuilding, biomeSet = null, onMapChange, onPaintRecolour, onLandBusy, onEnterBuilding, leadsTo, arriving = null, onArrived, onPlaceAfar = null, paintOf = null, eraKey = '', onBaseMap, ownRoom = false, putHere = null, onPutHere, lookBefore = null, onTeleport, onAddRoad, onUpdateRoad, onDeleteRoad, onAddRoundabout, roadHistory = null, roadHabits = null, roadStyle = 'dirt', onRoadStyle, onRealm, ocean = null }) { // ocean: the sea as painted on the globe, { src, theme, lands: the landmasses there }
  const above = useRef({}), divedTo = useRef(dive); above.current = { onSpace, northAt, onLanded }; // the globe this land is on (see globeDive.js)
  useMarkSpot('map3d'); const mount = useRef(null), core = useRef(null), tags = useRef(new Map()), needle = useRef(null);
  const [ready, setReady] = useState(false), [seaOpen, setSeaOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tool, setToolRaw] = useState(() => { const t = load('gol-map3d-tool', 'pan'); return arriving ? 'walk' : measuring ? 'measure' : t === 'measure' || t === 'build' || t === 'walk' || brushing(t) ? 'pan' : t; });
  const [height, setHeight] = useKept('map3d_height', 1, 'gol-map3d-height');
  const [keptLayers, keepShown] = useKept('map3d_layers', SHOWN, 'gol-map3d-layers'), shown = useMemo(() => ({ ...SHOWN, ...keptLayers }), [keptLayers]);
  // borders, kingdom names and trade routes are shown or hidden for the map itself, the same here as on the flat map
  const lines3 = { ...DEFAULT_BORDER_STYLE, ...borderStyle }, view = { ...shown, trade: showRoutes, borders: lines3.showBorders !== false, names: lines3.showLabels !== false }, viewSig = JSON.stringify(view);
  const setLayer = (k, on) => { if (k === 'trade') onShowRoutes?.(on); else if (k === 'borders') onBorderStyle?.({ showBorders: on }); else if (k === 'names') onBorderStyle?.({ showLabels: on }); else keepShown((n) => ({ ...n, [k]: on })); };
  const nameSig = JSON.stringify([view.names, lines3.labelFont, lines3.labelSize, lines3.labelColor, lines3.labelCase, lines3.labelOpacity, lines3.labelHalo]), realmNames = useMemo(() => (view.names ? realmLabels(territories, lines3) : []), [territories, nameSig]);
  const labels = useMemo(() => [...(shown.labels ? written : []), ...realmNames], [written, realmNames, shown.labels]);
  const trades = useMemo(() => routeLines(routes, roads), [routes, roads]);
  const [layersOpen, setLayersOpen] = useState(false);
  // the planet's clock: its seasons on the land, its day and night
  const time = useWorldClock(world, universe), [keptYear, keepYear] = useKept('map3d_year', YEAR, 'gol-map3d-year'), yearly = useMemo(() => ({ ...YEAR, ...keptYear }), [keptYear]);
  const folkTags = useRef(null), life = useTownLife({ core, ready, clock: time.clock, world, labels: folkTags, shown: shown.folk, nameOf: (b) => pins.find((p) => p.id === b.id)?.label }), fishing = useFishing({ core, world, life }), farming = useFarming({ core, life, clock: time.clock, walking: ready && tool === 'walk' }), wildTag = useRef(null), wildlife = useWildlife({ core, ready, worldId: world?.id || map.world_id, shown: shown.wild, tag: wildTag }); // the people, fields and animals of its towns
  useMapYear({ core, ready, clock: time.clock, shown: yearly, brushing: brushing(tool), still });
  const [bar, setBar] = useState(null);
  const [placing, setPlacing] = useState(null); // { map } while finding a spot for a building; { map, pin } while moving one
  const [chosen, setChosen] = useState(null), [draft, setDraft] = useState(null), [storey, setStorey] = useState(null), saving = useRef(null);
  const [several, setSeveral] = useState(false), [group, setGroup] = useState([]), boxEl = useRef(null); // choosing several buildings to move together
  const [road, setRoad] = useState(null); // the road being drawn: its points, in map units
  const [bent, setBent] = useState(null); // the road whose points are being moved: { id, pts }
  const [atPoint, setAtPoint] = useState(null); // which of its points was touched last
  const [act, setAct] = useState(null), [ringDots, setRingDots] = useState(36), [square, setSquare] = useState(null), knot = useRef(null); // what a click does: 'ring' makes a roundabout, 'fill' paves what roads enclose · the square chosen · the roads that move along with the point being dragged
  const [saved, setSaved] = useState(null); // a road on its way to being saved, so that it does not vanish meanwhile
  const onto = useRef(null); // the road that is being drawn further, if it isn't a new one
  const setTool = (t) => { setToolRaw(t); if (t !== tool || !laysLines(t)) { setRoad(null); setBent(null); setAct(null); setSquare(null); setRingAt(null); setAtPoint(null); onto.current = null; } if (t !== 'select') { setSeveral(false); setGroup([]); } if (t !== 'build') { setPlacing(null); setHouse(null); setRing(null); } store('gol-map3d-tool', t); };
  const [buildTab, setBuildTab] = useState('places'), [house, setHouse] = useState(null), [way, setWay] = useState(() => ({ ...HOUSE_WAY, ...load('gol-map3d-houses', {}) })), laid = useRef([]), [laidN, setLaidN] = useState(0); // ready-made houses: the kind being placed, how, and those placed just now
  const [ring, setRing] = useState(null), [ringAt, setRingAt] = useState(null), metres = kmPerUnit * 1000; // a border being drawn: { pts, closed }, and where the pointer is · of a town that stands here already also { town, at, wall … } (see openBorder)
  const pickTool = (t) => { if (midBorder()) return; if (t === 'build' || t === 'measure' || brushing(t)) { choose(null); setPortal(null); } if (brushing(t)) store('gol-map3d-land', t); for (const k of ['trees', 'roads', 'walls']) if (t === k && !shown[k]) keepShown((n) => ({ ...n, [k]: true })); setTool(t); };
  const named = useMemo(() => pins.filter((p) => (p.linked_map_id || (p.landform ? shown.landforms && p.label && p.label !== landformById(p.landform)?.name : p.label)) && !isHousePin(p)), [pins, shown.landforms]); // (a landform is named once it has a name of its own)
  const crystals = useMemo(() => pins.filter(isCrystal), [pins]), [gem, setGem] = useState(null), [portal, setPortal] = useState(null), [flash, setFlash] = useState(0); // gem: the crystal you walked up to · portal: the one being used
  const [kidPins, setKidPins] = useState([]); // the places of a kingdom, which show once you come near it
  // the brushes: what each is set to is remembered
  const [brushes, setBrushes] = useState(() => { const was = load('gol-map3d-brush', {}); return { sculpt: { ...BRUSH.sculpt, ...was.sculpt }, paint: { ...BRUSH.paint, ...was.paint }, trees: { ...BRUSH.trees, ...was.trees, mode: was.trees?.mode === 'one' ? 'one' : 'paint' } }; });
  const [follow, setFollow] = useKept('trees_follow_paint', true); // painting a biome replaces the trees planted there
  const [steps, setSteps] = useState({ undo: false, redo: false }), [reload, setReload] = useState(0);
  const saver = useLandSave({ map, onMapChange, onBusy: onLandBusy }), landVersion = saver.version(map, eraPaint);
  const wilding = tool === 'trees' && brushes.trees.mode === 'wild'; // (nothing to drag then, so the map moves)
  const locked = (tool === 'sculpt' || tool === 'trees') && !!eraPaint, brush = brushing(tool) && !locked && !wilding ? { ...brushes[tool], follow, ...(tool === 'sculpt' ? {} : { tool }) } : null;
  const dice = useRef([0.5, 0.2]), rollDice = () => { dice.current = [Math.random(), Math.random()]; }; // the next tree's own size and turn
  if (brush?.tool === 'trees') { const { kinds, one, thick, scale, vary } = brush; brush.wood = { mix: kinds.map((k) => lookOf(brush, k)), thick, size: scale, vary, ...(brush.rows && { rows: brush.way || 0, ...(brush.grown < 1 && { grown: brush.grown }) }) }; brush.next = () => ({ look: lookOf(brush, one), vary, size: scale * (1 + (dice.current[0] - 0.5) * vary), turn: dice.current[1] * Math.PI * 2 }); }
  const setBrush = (patch) => setBrushes((b) => { const n = { ...b, [tool]: { ...b[tool], ...patch } }; store('gol-map3d-brush', n); return n; });
  // measured here or on the flat map: both show the same
  const measure = useMeasure({ map, on: tool === 'measure', onRulers, onClose: () => setTool('pan'), kmPerUnit, units, peakKm, landKey: ready ? steps : null, terrain: () => { const { terrain: t, sea } = core.current?.editor?.land || {}; return t && { heightmap: cleanLand(t.heightmap, t.cols, t.rows, sea), cols: t.cols, rows: t.rows, seaLevel: sea }; } }), lines = useRef(new Map());
  const onWalls = tool === 'walls', mine = onWalls ? walls : roads, [wallLook, setWallLook] = useState(() => load('gol-map3d-wall', {})), lookWall = (patch) => setWallLook((w) => { const n = { ...w, ...patch }; store('gol-map3d-wall', n); return n; }); // walls are drawn and bent just like roads · mine: those being worked on
  const roadKind = onWalls ? 'wall' : (bent || (road && onto.current)) ? roads.find((r) => r.id === (bent?.id || onto.current))?.style : roadStyle, nextCurve = useNextCurve(roadKind), straightWay = !!ROAD_STYLES[roadKind]?.straight;
  const bending = (at) => (nextCurve.own === null ? at : [...at, nextCurve.own]); // a new point, as curved as asked for
  const handles = useMemo(() => { // the points of that road, and the places between them where it can be bent
    if (ring?.closed) return ring.pts.flatMap((at, i) => { const b = ring.pts[(i + 1) % ring.pts.length]; return [{ key: `h${i}`, i, at }, { key: `hm${i + 1}`, i: i + 1, between: true, at: [(at[0] + b[0]) / 2, (at[1] + b[1]) / 2] }]; });
    const pts = bent?.pts || road; if (!pts) return []; const kind = roadBends(pts, ROAD_STYLES[roadKind]?.straight);
    return [...pts.slice(0, isRing(pts) ? -1 : undefined).map((at, i) => ({ key: `h${i}`, i, at })), ...(kind.pts.length === pts.length ? pts.slice(1).map((_, i) => ({ key: `hm${i + 1}`, i: i + 1, between: true, at: onRoad(kind, i, 0.5) })) : [])];
  }, [road, bent, roadKind, ring]);
  const ringSize = act === 'ring' && ringAt?.[2] ? ringDots / ringAt[2] : 0, ringShown = ringSize ? Array.from({ length: 49 }, (_, i) => [ringAt[0] + Math.cos((i / 24) * Math.PI) * ringSize, ringAt[1] + Math.sin((i / 24) * Math.PI) * ringSize]) : null; // (a third number: how many dots a map unit is there)
  const rulers = [...measure.rulers, ...measure.drafts, ...(ring?.pts.length ? [{ id: 'border', pts: ring.closed || !ringAt ? ring.pts : [...ring.pts, ringAt], closed: ring.closed, bare: true }] : []), ...(road?.length || bent ? [{ id: 'road', pts: roadLine(bent ? bent.pts : ringAt ? [...road, bending(ringAt)] : road, ROAD_STYLES[roadKind]?.straight, 28), bare: true, thin: true }] : ringShown ? [{ id: 'road', pts: ringShown, bare: true, thin: true }] : [])], rulerSig = JSON.stringify(rulers), before = useRef(measuring);
  useEffect(() => { onMeasure?.(tool === 'measure'); }, [tool]);
  useEffect(() => { if (before.current === measuring) return; before.current = measuring; if (measuring !== (tool === 'measure')) pickTool(measuring ? 'measure' : 'pan'); }, [measuring]);
  const live = useRef({}); live.current = { spotting: life.spotting, beach, ring, rulers, handles, measure, tool, onPin, pins, kmPerUnit, units, placing, brush, eraPaint, named, labels, several, group, kidPins, chosen, kindOf: (p) => placeKind(planOf(p)) };

  const fineness = useDetail(), sharpness = () => Math.min(window.devicePixelRatio || 1, byDetail(1.25, 1.75, 2.5));
  // ── the scene ──
  useEffect(() => {
    const el = mount.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (err) { console.error(err); setFailed(true); return undefined; }
    renderer.setPixelRatio(sharpness()); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
    renderer.domElement.style.cssText = 'display:block;touch-action:none'; el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.1, 300), controls = new OrbitControls(camera, renderer.domElement);
    Object.assign(controls, { enableDamping: !still(), dampingFactor: 0.12, minDistance: 0.0015, maxDistance: 95, maxPolarAngle: Math.PI * 0.485, screenSpacePanning: false, zoomToCursor: true, zoomSpeed: 1.6 });
    const hemi = new THREE.HemisphereLight('#dfeaff', '#8b7c5e', 1.35); scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff1d6', 3.1); const from = new THREE.Vector3(-22, 26, -14); sun.position.copy(from); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; scene.add(sun, sun.target);
    // h: the sky at some time of day (see skyAt in lib/sky), or null for the usual light
    const usual = from.clone(), aimed = from.clone(); let turned = false; const light = (h) => {
      if (h) { hemi.color.set(h.low).lerp(new THREE.Color(h.night > 0.5 ? '#93a3cf' : '#e8f0ff'), 0.45); hemi.groundColor.set('#8b7c5e').lerp(new THREE.Color('#2b3348'), h.night); const low = (1 - h.night) * Math.max(0, 1 - h.path[1] / 0.42); hemi.intensity = 1.08 * h.sky + h.night * 0.8; sun.color.set(h.sun); sun.intensity = (0.91 + h.night * 0.9 + low * 0.7) * h.light; from.set(...h.path).multiplyScalar(usual.length()); } else { hemi.color.set('#dfeaff'); hemi.groundColor.set('#8b7c5e'); hemi.intensity = 1.35; sun.color.set('#fff1d6'); sun.intensity = 3.1; from.copy(usual); }
      setMapSky(h); if (from.angleTo(aimed) > 0.016) { aimed.copy(from); turned = true; }
    };
    let lit = { half: 26, x: 0, z: 0 }; // the shadows follow what is being looked at
    const shade = (d, t, force) => { if (turned) { turned = false; force = true; } const half = d > 16 ? 26 : Math.min(26, d * 1.7), x = half === 26 ? 0 : t.x, z = half === 26 ? 0 : t.z; if (!force && Math.abs(Math.log(half / lit.half)) < 0.16 && Math.hypot(x - lit.x, z - lit.z) < half * 0.2) return; lit = { half, x, z }; const k = half / 26, y = half === 26 ? 0 : t.y; sun.target.position.set(x, y, z); sun.position.set(x, y, z).addScaledVector(aimed, k * (k < 1 ? 1.6 : 1)); Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: k * 0.5, far: 110 * k }); sun.shadow.camera.updateProjectionMatrix(); const fine = k < 1 ? (aimed.equals(usual) ? 2.4e-7 : 4.2e-7) * Math.max(Math.abs(x), Math.abs(z), 1) : 0; /* the smallest step the graphics card can tell apart out here */ sun.shadow.normalBias = 0.03 * k + fine; sun.shadow.bias = (k < 1 ? -0.00025 : -0.0006) - fine / (110 * k); /* (over two dots of the shadow picture and two of those steps, or surfaces shade themselves in stripes) */ renderer.shadowMap.needsUpdate = true; };
    // what listens to the canvas is all taken off it at the end: textures the whole app shares remember the canvas, and it would keep the land with it
    const deaf = new AbortController(), ears = { add: (n, f, o) => renderer.domElement.addEventListener(n, f, { ...o, signal: deaf.signal }) };
    const s = { scene, camera, controls, renderer, built: null, trip: null, dirty: 3, held: new Set(), spots: new Map() };
    const sky = mapSky(scene, renderer), bask = () => { if (sky.around(s.night || 0)) { hemi.intensity *= 0.62; sun.intensity *= 1.08; } }; s.sky = sky; s.light = (h) => { light(h); s.night = h?.night || 0; sky.light(h); bask(); }; bask(); // (half of what the sky gives comes from every side of it)
    core.current = s; if (import.meta.env.DEV) window.__map3d = s;
    const wake = () => { s.dirty = Math.max(s.dirty, 2); }; controls.addEventListener('change', wake); s.wake = wake; const back = () => { sky.again(); renderer.shadowMap.needsUpdate = true; s.dirty = 4; }; ears.add('webglcontextrestored', back); // (it only draws when something changes)
    s.go = (pos, target) => { if (still()) { camera.position.copy(pos); controls.target.copy(target); controls.update(); wake(); return; } s.trip = { p0: camera.position.clone(), t0: controls.target.clone(), pos, target, k: 0 }; };
    s.fit = () => { const d = s.built?.depth || 30, far = Math.max(d * 1.15, (TABLE_WIDTH * 1.15) / Math.max(0.6, camera.aspect)); return [new THREE.Vector3(0, far * 1.0, far * 1.02), new THREE.Vector3(0, 0, d * 0.03)]; };
    // Between the globe and here: the same spot from the same height, straight down with north up. The view leans over as you come nearer.
    const TAN = Math.tan((camera.fov * Math.PI) / 360), tall = () => Math.abs(s.built.onMap(0, map.height || 600).z - s.built.onMap(0, 0).z) || 30;
    const over = (t, d, az, lean = 0.02) => new THREE.Vector3(Math.sin(az) * Math.sin(lean), Math.cos(lean), Math.cos(az) * Math.sin(lean)).multiplyScalar(d).add(t);
    s.land = (a) => { const t = s.built.onMap(a.x, a.y).setY(0), d = Math.max(s.built.near.closest * 4, Math.min(72, (a.share * tall()) / (2 * TAN))); s.leaning = { d, last: null }; s.leaveAt = Math.max(d, (0.7 * tall()) / (2 * TAN)) * 1.12; return [over(t, d, a.az), t]; };
    s.leaveAt = 90; s.farthest = () => Math.max(s.leaveAt, s.around?.shown ? s.around.wide * 1.3 : 0); s.canLeave = () => !!above.current.onSpace && !live.current.ring?.town && !s.walk && !s.stroke && !s.drag && !live.current.placing && !live.current.several && ['pan', 'orbit', 'select', 'travel'].includes(live.current.tool);
    s.leave = () => { if (s.leaving) return; const t = controls.target, clampTo = (v, m) => Math.max(0, Math.min(m, v)), at = s.built.fromTable(t.x, t.z), x = clampTo(at[0], map.width || 800), y = clampTo(at[1], map.height || 600), d = camera.position.distanceTo(t); s.leaving = { x, y, share: Math.min(s.around?.shown ? 3 : 99, (d * 2 * TAN) / tall()) }; s.leaning = null; controls.enabled = false; s.go(over(t, d, above.current.northAt?.(x, y) || 0), t.clone()); };
    const lean = (d) => { const q = s.leaning, now = controls.getPolarAngle(); if (s.trip || s.walk || (q.last !== null && Math.abs(now - q.last) > 0.01)) { s.leaning = null; return; } // turned by hand: leave it so
      const k = Math.max(0, Math.min(1, Math.log(q.d / d) / Math.log(8))), want = 0.02 + 0.93 * k * k * (3 - 2 * k); q.last = want; if (Math.abs(want - now) < 1e-4) return; camera.position.copy(over(controls.target, d, controls.getAzimuthalAngle(), want)); camera.lookAt(controls.target); wake(); };
    const size = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); wake(); };
    const ro = new ResizeObserver(size); ro.observe(el); size();

    const ray = new THREE.Raycaster(), at = new THREE.Vector2(); let press = null;
    const down = (e) => {
      if (s.walk) { if (!s.outdoor?.down(e)) s.walk.down(e); return; }
      press = [e.clientX, e.clientY]; s.trip = null; const { brush } = live.current;
      if (live.current.several) {
        if (s.drag) { if (e.pointerId !== s.drag.id) dropDrag(); return; } if (e.button || !s.built || (e.pointerType === 'touch' && !e.isPrimary)) return; // (two fingers move the map)
        s.drag = { id: e.pointerId, hit: s.hit(e), x: e.clientX, y: e.clientY, begun: false }; try { renderer.domElement.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ } return;
      }
      if (!brush || !s.built || !s.editor) return;
      if (e.pointerType === 'touch' && !e.isPrimary) { s.endStroke(performance.now() - s.strokeAt < 260); return; } // a second finger moves the map instead
      if (e.button || s.stroke) return; s.aimAt = e; s.stroke = { id: e.pointerId, begun: false, at: 0, brush: brushFor(e), trail: [e] }; s.strokeAt = performance.now(); try { renderer.domElement.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ } wake();
    };
    // several buildings: drag one to move them all, drag from an empty spot to draw a box around some
    const hideBox = () => { if (boxEl.current) boxEl.current.style.display = 'none'; };
    const moveTo = (dx, dz) => { s.drag.by = [dx, dz]; const d = s.drag, W = TABLE_WIDTH / 2, D = s.built.depth / 2, l = [...d.was.values()], in1 = (v, k, lim) => Math.max(-lim - Math.min(...l.map((q) => q[k])), Math.min(lim - Math.max(...l.map((q) => q[k])), v)); const x = in1(dx, 0, W), z = in1(dz, 1, D); d.was.forEach((q, id) => s.built.near.buildings.set(id, { x: q[0] + x, z: q[1] + z })); wake(); };
    const dropDrag = () => { const d = s.drag; if (d?.was) { if (d.start) d.was = d.start; moveTo(0, 0); d.looks?.forEach((look, id) => s.built.near.buildings.set(id, { look })); } s.drag = null; hideBox(); };
    const dragging = (e) => {
      const d = s.drag; if (e.pointerId !== d.id || (!d.begun && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5)) return; const { buildings: all, flat } = s.built.near;
      if (!d.begun) { d.begun = true; const b = d.hit && all.all.get(d.hit); if (b) { d.high = b.y * flat; d.from = s.level({ clientX: d.x, clientY: d.y }, d.high); d.was = new Map(live.current.lift(d.hit).map((id) => all.all.get(id)).filter(Boolean).map((q) => [q.id, [q.x, q.z]])); d.start = new Map(d.was); } }
      if (d.was) { const p = d.from && s.level(e, d.high); if (p) moveTo(p.x - d.from.x, p.z - d.from.z); return; }
      const r = el.getBoundingClientRect(), n = boxEl.current; if (n) Object.assign(n.style, { display: 'block', left: `${Math.min(d.x, e.clientX) - r.left}px`, top: `${Math.min(d.y, e.clientY) - r.top}px`, width: `${Math.abs(e.clientX - d.x)}px`, height: `${Math.abs(e.clientY - d.y)}px` });
    };
    const letGo = (e) => {
      const d = s.drag; if (e.pointerId !== d.id) return; if (e.type === 'pointercancel') { dropDrag(); return; } s.drag = null; hideBox();
      if (!d.begun) { live.current.toggle(d.hit); return; } if (d.was) { live.current.moved([...d.was.keys()], d.spun || 0); return; }
      const r = renderer.domElement.getBoundingClientRect(), q = new THREE.Vector3(), { flat } = s.built.near, got = [];
      s.built.near.buildings.all.forEach((b) => { if (b.ghost || b.owner) return; q.set(b.x, b.y * flat + (b.model.height * b.s) / 2, b.z).project(camera); const x = r.left + ((q.x + 1) / 2) * r.width, y = r.top + ((1 - q.y) / 2) * r.height; if (q.z < 1 && x >= Math.min(d.x, e.clientX) && x <= Math.max(d.x, e.clientX) && y >= Math.min(d.y, e.clientY) && y <= Math.max(d.y, e.clientY)) got.push(b.id); }); live.current.addAll(got);
    };
    const up = (e) => {
      if (s.walk) { if (!s.outdoor?.up(e)) s.walk.up(e); return; }
      if (s.drag) { letGo(e); return; }
      if (s.stroke) { if (e.pointerId === s.stroke.id) { if (e.type !== 'pointercancel' && s.built && s.editor) { if (s.stroke.trail.length || !s.stroke.begun) s.brushWork(performance.now()); } // (what the last frame has not seen yet)
        s.endStroke(e.type === 'pointercancel'); } return; } if (brushing(live.current.tool)) return;
      if (!press || Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5 || e.button) return;
      if (!s.built) return; const { placing: plan } = live.current; if (live.current.spotting && s.folk?.click(e)) return;
      if (live.current.tool === 'measure') { const p = s.mapSpot(e); if (p) live.current.measure.click(p, ((camera.position.distanceTo(controls.target) * 2 * Math.tan((camera.fov * Math.PI) / 360)) / el.clientHeight / TABLE_WIDTH) * (map.width || 800) * 5); return; }
      if (live.current.ring && !live.current.ring.closed) { live.current.corner(e); return; } if (live.current.ring?.town) return; // (a border is being changed: only its corners are touched)
      if (laysLines(live.current.tool)) { if (live.current.road) live.current.roadPoint(e); else if (live.current.act) live.current.roadAct(e); else live.current.pickRoad(e); return; }
      const ground = s.ground(e); const afar = ground ? null : s.beyond(e); if (plan) { if (ground) live.current.putDown(ground.point.x, ground.point.z); else if (afar) live.current.putAfar(afar.x, afar.z); return; }
      if (live.current.tool === 'travel') { if (ground) s.travel(ground.point); else if (afar) s.travel(new THREE.Vector3(afar.x, 0, afar.z), 12); return; }
      if (s.folk?.click(e) || s.wild?.click(e)) return;
      const gemHit = s.gemHit(e); if (gemHit) { live.current.pickCrystal(gemHit); return; }
      const form = s.formHit(e), hit = s.hit(e); if (form && (!hit || !s.lastHit || form.distance < s.lastHit.distanceTo(ray.ray.origin))) { live.current.pickForm(form.id); return; }
      const boat = !e.shiftKey && !e.metaKey && !e.ctrlKey && s.boats?.hit(e); if (boat) { live.current.pickBoat(boat); return; }
      if (hit && (e.shiftKey || e.metaKey || e.ctrlKey) && live.current.startSeveral) { live.current.startSeveral(hit); return; } if (hit && hit === live.current.chosen && live.current.pickKid(s.lastKid)) return; live.current.choose(hit);
    };
    s.rayAt = (e) => { const r = renderer.domElement.getBoundingClientRect(); at.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(at, camera); return ray.ray.clone(); };
    s.ground = (e) => { const r = renderer.domElement.getBoundingClientRect(); at.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(at, camera); const { caves } = s.built.near, flat = s.built.near.flat, wall = caves.shown && ray.intersectObject(caves.mesh, false)[0]; for (const m of s.walk?.under ? s.built.near.seaFloor.meshes() : s.built.near.meshes()) { const hit = ray.intersectObject(m, false).find((q) => !caves.any || !caves.open(q.point.x, q.point.z, q.point.y / flat)); if (wall && (!hit || wall.distance < hit.distance)) return wall; if (!hit) continue; if (hit.point.y < 0 && !s.walk?.under && s.built.near.buildings.sea && ray.ray.direction.y < 0) hit.point.copy(ray.ray.origin).addScaledVector(ray.ray.direction, -ray.ray.origin.y / ray.ray.direction.y); return hit; } return null; }; // (on the sea: its surface, not the coarse ground far below it)
    // the building under the pointer; where the pointer meets a level sheet at some height
    s.hit = (e) => { const ground = s.ground(e), hit = s.built.layers.places.visible && ray.intersectObjects(s.built.near.buildings.meshes(), false)[0]; s.lastHit = hit?.point; s.lastKid = hit?.object.userData.kid || null; const deep = ground && !s.walk?.under && s.built.layers.places.visible && s.built.near.buildings.sea?.bed(ground.point.x, ground.point.z), over = hit && s.built.near.buildings.sunkAt(hit.object.userData.building); if (deep && deep.k < 0.72 && !(hit && (over || hit.distance < ground.distance))) return deep.q.id; return hit && (!ground || over || hit.distance < ground.distance * 1.02) ? hit.object.userData.building : null; }; // (a town under the sea can be chosen by the clear water above it)
    // the ground that landforms, fields and paddocks take up, where no trees grow
    s.still = still; s.scenery = () => { if (!s.built) return; const { near } = s.built, sig = () => JSON.stringify(s.folk?.cover() || []); near.setScenery((grow) => [...(s.landforms?.group.visible ? s.landforms.cover(grow) : []), ...(s.folk?.cover() || [])]); const now = `${!!s.landforms?.group.visible}|${s.landforms?.all.size || 0}|${sig()}`; if (now !== s.coverSig || s.coverOf !== near) { s.coverSig = now; s.coverOf = near; near.clearAgain(); s.dirty = 4; } };
    s.formHit = (e) => { if (!s.landforms) return null; const ground = s.ground(e), hit = s.landforms.hit(ray); return hit && (!ground || hit.distance < ground.distance * 1.02) ? hit : null; };
    s.gemHit = (e) => { if (!s.crystals || !s.built.layers.places.visible) return null; const ground = s.ground(e), hit = s.crystals.hit(ray); return hit && (!ground || hit.distance < ground.distance * 1.02) ? hit.id : null; };
    // several at once: a pin can be dragged like the building it stands for
    s.pinDown = (e, id) => { if (e.button || !s.built || s.drag) return; s.trip = null; s.drag = { id: e.pointerId, hit: id, x: e.clientX, y: e.clientY, begun: false }; try { renderer.domElement.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ } };
    s.wheelOn = (e) => renderer.domElement.dispatchEvent(new WheelEvent('wheel', e)); // (over a pin, the wheel still zooms the map)
    s.level = (e, y) => { const r = renderer.domElement.getBoundingClientRect(); at.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(at, camera); const { origin: o, direction: d } = ray.ray, t = (y - o.y) / d.y; return t > 0 && t < 400 ? { x: o.x + d.x * t, z: o.z + d.z * t } : null; };
    // where the pointer meets the land: walks along the line of sight, which stays quick while the land changes
    const eye = new THREE.Vector3(), way = new THREE.Vector3();
    s.aim = (e) => {
      const r = renderer.domElement.getBoundingClientRect(), { near } = s.built; at.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(at, camera); eye.copy(ray.ray.origin); way.copy(ray.ray.direction); if (way.y > -1e-4) return null;
      // (during a stroke: the land as it was before it, so what rises or sinks doesn't pull the brush along)
      const { editor } = s, still = s.stroke?.begun && editor?.risen, risen = (x, z) => editor.risen(...s.built.fromTable(x, z)) * 4.6, over = (t) => { const x = eye.x + way.x * t, z = eye.z + way.z * t; return eye.y + way.y * t - (still ? near.heightBefore(x, z, risen) : near.heightHere(x, z)) * near.flat; }, top = 16 * near.flat, far = eye.y / -way.y; let a = Math.max(0, (eye.y - top) / -way.y), b = far; const step = (far - a) / 420;
      for (let t = a + step; t < far; t += step) { if (over(t) < 0) { b = t; break; } a = t; } if (b < far) for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (over(m) < 0) b = m; else a = m; }
      const x = eye.x + way.x * b, z = eye.z + way.z * b; return Math.abs(x) > TABLE_WIDTH / 2 || Math.abs(z) > s.built.depth / 2 ? null : { x, z };
    };
    // past the edge of the map: where the pointer meets the open sea or another land there
    s.beyond = (e) => { if (!s.around?.shown || s.walk) return null; const { origin: o, direction: d } = s.rayAt(e), t = -o.y / d.y; if (!(t > 0)) return null; const x = o.x + d.x * t, z = o.z + d.z * t; return s.around.within(x, z) || Math.hypot(x, z) > s.around.out.rim ? null : { x, z }; };
    s.mapSpot = (e, far = false) => { const c = s.aim(e) || (far ? s.beyond(e) : null); return c && s.built.fromTable(c.x, c.z); }; // the same, in the map's own units · far: past its edge too
    const twice = () => { if (live.current.tool === 'measure') live.current.measure.keep(); else if (laysLines(live.current.tool) && live.current.road) live.current.finishRoad(); }; ears.add('dblclick', twice);
    // Shift smooths with any sculpting brush, Alt does the opposite
    const inView = (share) => camera.position.distanceTo(controls.target) * share * ((map.width || 800) / TABLE_WIDTH); // a share of what is in view, in map units: how finely a cliff follows the hand
    const brushFor = (e) => { const b = live.current.brush; if (!b || b.tool === 'paint' || b.tool === 'trees') return b; if (b.tool === 'cave') return { ...b, size: b.bore || inView(0.05), fill: !!b.fill !== !!e?.altKey }; if (e?.shiftKey) return { ...b, tool: 'smooth', strength: Math.max(0.05, b.strength) }; if (b.tool === 'cliff') return { ...b, size: inView(0.04) }; if (b.tool === 'lake') return e?.altKey ? { ...b, pour: 'drain' } : b; return e?.altKey && OPPOSITE[b.tool] ? { ...b, tool: OPPOSITE[b.tool] } : b; };
    // digging caves has a way of its own (see caveBrush)
    const digger = createCaveBrush(s), pointed = (e) => { const r = renderer.domElement.getBoundingClientRect(); at.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(at, camera); return ray.ray; }, wideOf = (brush) => (brush.size / 2 / (map.width || 800)) * TABLE_WIDTH;
    const digAt = (e) => { const b = s.stroke?.brush || brushFor(e), p = digger.head || digger.meets(pointed(e)); hoop.visible = post.visible = false; ball.visible = !!p; if (!p) return; ball.scale.setScalar(wideOf(b)); ball.position.set(p.x, p.y, p.z); ball.material.color.set(b.fill ? '#7cc4ff' : '#ff9a7c'); };
    s.dig = (e, now) => { const k = s.stroke, { brush } = k, line = pointed(e).clone(), r = wideOf(brush); let more = []; if (brush.fill) { const p = digger.meets(line); if (!p) return null; k.begun = true; return s.editor.dig([], digger.around(p, r)); } if (!digger.head) { more = digger.begin(line, r, Math.sqrt(brush.strength / 0.3), now); if (!more) return null; k.begun = true; } else more = digger.step(line, now); return more.length ? s.editor.dig(more) : null; };
    // the ball that shows what the brush covers (the top, the face and the foot of a cliff alike), and the ring where it meets the ground
    s.brushFor = brushFor;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.2, depthWrite: false })); ball.renderOrder = 9; ball.visible = false; scene.add(ball);
    const RING = 72, hoop = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#fff4c2', transparent: true, opacity: 0.95, depthTest: false, side: THREE.DoubleSide })); { const ix = []; for (let i = 0; i < RING; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); hoop.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((RING + 1) * 6), 3)); hoop.geometry.setIndex(ix); } hoop.frustumCulled = false; hoop.renderOrder = 10; hoop.visible = false; scene.add(hoop);
    const post = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#fff4c2', transparent: true, opacity: 0.95, depthTest: false })); post.renderOrder = 10; post.visible = false; scene.add(post); // how tall the cliff will be
    const ringAt = (c) => {
      post.visible = false;
      const brush = s.stroke?.brush || brushFor(s.aimAt); hoop.visible = !!(c && brush); ball.visible = false; const { near } = s.built, one = brush?.tool === 'trees' && brush.mode === 'one'; const next = c && one ? brush.next() : null; near.ghost(next && ((near.heightHere(c.x, c.z) > 0.0005 && !near.inLake(c.x, c.z)) || TREES[next.look[0]].wet) ? { ...next, x: c.x, z: c.z } : null); if (!hoop.visible) return; const R = one ? 0.075 * brush.scale * near.grow : brush.tool === 'cliff' ? camera.position.distanceTo(controls.target) * 0.008 : (brush.size / 2 / (map.width || 800)) * TABLE_WIDTH, thick = Math.min(R * 0.4, camera.position.distanceTo(eye.set(c.x, 0, c.z)) * 0.0022), q = hoop.geometry.attributes.position;
      if (brush.tool === 'cliff') { const tall = (brush.drop ?? USUAL_CLIFF) * 4.6 * near.flat, w = thick * 1.4; post.visible = true; post.scale.set(w, tall, w); post.position.set(c.x, near.heightHere(c.x, c.z) * near.flat + tall / 2, c.z); }
      else if (!one && brush.tool !== 'paint' && brush.tool !== 'trees') { ball.visible = true; ball.scale.setScalar(R); ball.position.set(c.x, near.heightHere(c.x, c.z) * near.flat, c.z); ball.material.color.set(brush.tool === 'smooth' ? '#7cc4ff' : brush.tool === 'lower' || brush.tool === 'remove' ? '#ff9a7c' : '#fff4c2'); }
      for (let i = 0; i <= RING; i++) { const a = (i / RING) * Math.PI * 2, x = c.x + Math.cos(a) * R, z = c.z + Math.sin(a) * R, y = near.heightHere(x, z) * near.flat + thick; q.setXYZ(i * 2, x + Math.cos(a) * thick, y, z + Math.sin(a) * thick); q.setXYZ(i * 2 + 1, x - Math.cos(a) * thick, y, z - Math.sin(a) * thick); } q.needsUpdate = true;
    };
    const drawn = (done, lift) => { if (!done?.area) return; s.built.touch(done.area, { shape: done.shape, trees: done.trees, caved: done.caved, fine: done.fine, live: !lift }); wake(); };
    // One step of a stroke, to where the pointer was at `e`.
    const step = (e, now) => {
      if (s.stroke.brush.tool === 'cave') return s.dig(e, now); const k = s.stroke, c = s.aim(e); if (!c) { k.x = null; return null; }
      const [x, y] = s.built.fromTable(c.x, c.z), { brush } = k; let done = null; s.editor.press = e.pointerType === 'pen' && e.pressure > 0 ? 0.2 + e.pressure * 1.6 : 1;
      if (!k.begun) { k.begun = true; s.built.near.hold(true); if (live.current.eraPaint && brush.mode === 'erase') k.own = live.current.ownEra(); done = s.editor.begin(brush, x, y); k.at = now; } else if (k.x === null || Math.hypot(x - k.x, y - k.y) > Math.max(Math.min(0.4, brush.size * 0.25), brush.size * 0.015)) { done = s.editor.move(x, y); k.at = now; } else if (now - k.at > 70) { done = s.editor.hold(); k.at = now; }
      if (done) { k.x = x; k.y = y; } return done;
    };
    // Each frame, the brush goes past every place the pointer has been since the last one: however slow the map is, the
    // whole stroke counts. (Thinned out to at most MOST_STEPS, evenly.)
    const MOST_STEPS = 16;
    s.brushWork = (now) => {
      const k = s.stroke; const caving = (k?.brush || live.current.brush)?.tool === 'cave'; if (!s.aimAt) { ringAt(null); return; } if (!k && caving) { digAt(s.aimAt); return; } if (!k) { ringAt(s.aim(s.aimAt)); return; }
      const way = k.trail.splice(0), every = Math.max(1, way.length / MOST_STEPS); let area = null, shape = false, trees = false, caved = false;
      for (let i = 0; i < way.length || i === 0; i += every) { const last = i + every >= way.length, d = step(last ? s.aimAt : way[Math.floor(i)], now); if (d) { shape ||= d.shape; trees ||= d.trees; caved ||= d.caved; if (d.area) area = area ? { x0: Math.min(area.x0, d.area.x0), y0: Math.min(area.y0, d.area.y0), x1: Math.max(area.x1, d.area.x1), y1: Math.max(area.y1, d.area.y1) } : { ...d.area }; } if (last) break; }
      if (caving) digAt(s.aimAt); else ringAt(s.aim(s.aimAt)); drawn({ area, shape, trees, caved }, false);
    };
    s.endStroke = (undo) => { const k = s.stroke; s.stroke = null; digger.end(); if (!k?.begun) return; s.built.near.hold(false); const done = undo ? s.editor.cancel() : s.editor.end(); drawn(done, true); live.current.strokeDone(done, !undo, k.own); };
    s.visit = (id) => { const { buildings, closest, from: far } = s.built.near, b = buildings.all.get(id); if (!b) { const form = s.landforms?.all.get(id); if (form) { const { across } = form.shape, far2 = Math.max(closest, across * form.size * Math.max(1, form.high) * 4.2 * s.built.near.metre), t = new THREE.Vector3(form.x, s.built.near.heightHere(form.x, form.z) * s.built.near.flatAt(far2), form.z), o = form.shape.face ? new THREE.Vector3(Math.sin(form.yaw), 0, Math.cos(form.yaw)) : camera.position.clone().sub(controls.target).setY(0).normalize(); s.go(t.clone().addScaledVector(o.lengthSq() ? o : o.set(0, 0, 1), far2 * 0.88).add(new THREE.Vector3(0, far2 * 0.48, 0)), t); return; } const c = s.crystals?.all.get(id); if (c) { const t = new THREE.Vector3(c.x, s.built.near.heightHere(c.x, c.z) * s.built.near.flatAt(closest), c.z), o = camera.position.clone().sub(controls.target).setY(0).normalize(), far2 = Math.max(closest, 22 * s.built.near.metre); s.go(t.clone().addScaledVector(o.lengthSq() ? o : o.set(0, 0, 1), far2 * 0.88).add(new THREE.Vector3(0, far2 * 0.48, 0)), t); } return; } const d = buildings.standOff(id, closest, far), back = camera.position.clone().sub(controls.target).setY(0).normalize(); if (!back.lengthSq()) back.set(0, 0, 1); const t = new THREE.Vector3(b.x, b.y * s.built.near.flatAt(d), b.z); s.go(t.clone().addScaledVector(back, d * 0.88).add(new THREE.Vector3(0, d * 0.48, 0)), t); };
    const leave = () => { live.current.measure.point(null); if (!s.stroke) { s.aimAt = null; hoop.visible = ball.visible = post.visible = false; s.built?.near.ghost(null); wake(); } };
    let ghostAt = null; const hover = (e) => { if (s.walk) { if (!s.outdoor?.move(e)) s.walk.move(e); return; } if (s.drag) { dragging(e); return; } if (live.current.brush && (e.isPrimary || !s.stroke)) { if (s.stroke && Math.hypot(e.clientX - s.aimAt.clientX, e.clientY - s.aimAt.clientY) > 0.5) s.stroke.trail.push(e); s.aimAt = e; s.aimed = true; wake(); } if (live.current.tool === 'measure' && s.built && !e.buttons && e.pointerType !== 'touch') live.current.measure.point(s.mapSpot(e)); if (((live.current.ring && !live.current.ring.closed) || (live.current.tool === 'roads' && (live.current.road || live.current.act === 'ring'))) && s.built && !e.buttons && e.pointerType !== 'touch') setRingAt(live.current.tool === 'roads' ? live.current.roadSpot(e) : s.mapSpot(e)); if (live.current.placing && e.pointerType !== 'touch') { ghostAt = e; wake(); } };
    ears.add('pointermove', hover);
    // down to a spot, seeing about so many metres
    s.down = (x, z, wide) => { const { near } = s.built, back = camera.position.clone().sub(controls.target).setY(0).normalize(), far = Math.max(near.closest * 1.5, wide * near.metre), t = new THREE.Vector3(x, near.heightHere(x, z) * near.flatAt(far), z); if (!back.lengthSq()) back.set(0, 0, 1); s.go(t.clone().addScaledVector(back, far * 0.66).add(new THREE.Vector3(0, far * 0.75, 0)), t); };
    s.high = () => !s.trip && camera.position.distanceTo(controls.target) > 2600 * s.built.near.metre;
    s.onScreen = (x, y) => { const p = s.built.onMap(x, y), r = renderer.domElement.getBoundingClientRect(); p.y = s.built.near.heightHere(p.x, p.z) * s.built.near.flat; p.project(camera); return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height]; };
    s.travel = (pt, least = 0) => { const back = camera.position.clone().sub(controls.target).setY(0).normalize(), far = Math.max(least, controls.minDistance * 2, Math.min(3.4, camera.position.distanceTo(controls.target) * 0.3)), y = Math.max(0, pt.y), pos = pt.clone().addScaledVector(back, far); pos.y = y + far * 0.45; s.go(pos, new THREE.Vector3(pt.x, y, pt.z)); };
    ears.add('pointerdown', down); for (const k of ['pointerup', 'pointercancel']) ears.add(k, up); ears.add('pointerleave', leave);
    const KEYS = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
    // A building being moved or put down turns with the wheel (a pinch, or Ctrl or ⌘ with the wheel, still zooms)
    const turning = wheelTurn(), onChosen = wheelOn(), wheel = (e) => {
      if (s.walk) { if (s.outdoor?.wheel(e, turning)) { e.preventDefault(); e.stopImmediatePropagation(); } else s.walk.wheel(e); return; } if (isZoom(e) || !s.built) return; const d = s.drag, held = d?.begun && d.was; if (!held && !(live.current.placing && !live.current.placing.map.crystal && !(live.current.placing.house && s.high()))) { if (d || live.current.placing || !live.current.canSpin() || !onChosen(e, () => live.current.isChosen(s.hit(e), s.lastKid))) return; e.preventDefault(); e.stopImmediatePropagation(); const by = turning(e); if (by) live.current.spinChosen(by); return; } // (the chosen one, with the pointer on it)
      e.preventDefault(); e.stopImmediatePropagation(); const by = turning(e); if (!by) return; if (!held) { live.current.spin(by); return; }
      const all = s.built.near.buildings, l = [...d.was.values()], mid = (k) => (Math.min(...l.map((q) => q[k])) + Math.max(...l.map((q) => q[k]))) / 2, cx = mid(0), cz = mid(1), a = (by * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a); d.looks ||= new Map([...d.was.keys()].map((id) => [id, all.all.get(id).look])); d.spun = (d.spun || 0) + by;
      d.was.forEach((q, id) => { const x = q[0] - cx, z = q[1] - cz; d.was.set(id, [cx + x * c - z * n, cz + x * n + z * c]); const b = all.all.get(id); all.set(id, { look: { ...b.look, turn: turnBy(b.look.turn, by) } }); }); moveTo(...(d.by || [0, 0]));
    }; ears.add('wheel', wheel, { passive: false, capture: true });
    const kd = (e) => { s.fast = e.shiftKey; if (s.walk) { if (!typing(e) && (s.outdoor?.key(e) || (!(s.outdoor?.busy && (e.key === 'Enter' || e.key.toLowerCase() === 'e')) && s.walk.key(e)))) e.preventDefault(); return; } const k = e.key.toLowerCase(); if (typing(e) || !(KEYS[k] || k === 'q' || k === 'e') || (k.startsWith('arrow') && live.current.several && live.current.group.length)) return; e.preventDefault(); s.held.add(k); s.trip = null; }, ku = (e) => { s.fast = e.shiftKey; s.walk?.keyup(e); s.held.delete(e.key.toLowerCase()); }, blur = () => { s.walk?.letGo(); s.held.clear(); };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);

    let raf, last = performance.now(), saveAt = 0; const v = new THREE.Vector3(), side = new THREE.Vector3();
    const frame = (now) => {
      raf = requestAnimationFrame(frame); const dt = Math.min(0.08, (now - last) / 1000); last = now;
      if (s.walk && s.built) { const d = s.walk.update(dt), { near } = s.built, { me } = s.walk; v.set(me.x, near.heightHere(me.x, me.z) * near.flat, me.z); const more = near.look(me.x, me.z, d); if (more) wake(); shade(d, v, more && now - (s.shadeAt || 0) > 250 && (s.shadeAt = now)); if (s.wasBusy && !more) shade(d, v, true); s.wasBusy = more; s.fall?.run(dt, camera, near.metre, renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360))); paint(now); return; }
      if (s.trip) { const t = s.trip; if (!t.o0) { t.o0 = t.p0.clone().sub(t.t0); t.o1 = t.pos.clone().sub(t.target); t.L = [t.o0.length(), t.o1.length()]; t.o0.normalize(); t.o1.normalize(); } const [L0, L1] = t.L, far = Math.abs(Math.log(L0 / L1)); t.k = Math.min(1, t.k + (dt * 1.1) / Math.max(1, far / 4)); const e = t.k * t.k * (3 - 2 * t.k), L = L0 * (L1 / L0) ** e; /* nearer by the same share each moment, so a long way down feels even */ controls.target.lerpVectors(t.target, t.t0, far > 0.02 ? (L - L1) / (L0 - L1) : 1 - e); camera.position.lerpVectors(t.o0, t.o1, e).setLength(L).add(controls.target); if (t.k >= 1) s.trip = null; wake(); }
      if (s.held.size) {
        const far = camera.position.distanceTo(controls.target) * dt * (s.fast ? 4 : 1.6); camera.getWorldDirection(v).setY(0).normalize(); side.set(-v.z, 0, v.x);
        s.held.forEach((k) => { if (KEYS[k]) { const m = side.clone().multiplyScalar(KEYS[k][0] * far).addScaledVector(v, -KEYS[k][1] * far); camera.position.add(m); controls.target.add(m); } else { const o = camera.position.clone().sub(controls.target).applyAxisAngle(camera.up, (k === 'q' ? 1 : -1) * dt * 1.2); camera.position.copy(controls.target).add(o); } }); wake();
      }
      const half = s.around?.shown ? s.around.out.rim : TABLE_WIDTH * 0.6; controls.maxDistance = Math.max(95, s.around?.shown ? s.around.wide * 1.45 : 0); controls.target.set(Math.max(-half, Math.min(half, controls.target.x)), controls.target.y, Math.max(-half, Math.min(half, controls.target.z)));
      controls.update();
      if (s.built) {
        const { near } = s.built, t = controls.target; let d = camera.position.distanceTo(t); const abroad = s.around?.shown && !s.around.within(t.x, t.z); controls.minDistance = abroad ? 3 : near.closest; /* (other lands are only seen from afar here: each has a map of its own) */
        if (s.leaving && !s.trip) { const going = s.leaving; s.leaving = null; s.leaveAt = Infinity; above.current.onSpace?.({ id: map.id, name: map.name, ...going, shot: takeShot(renderer, scene, camera, null) }); return; }
        if (!s.trip && !s.leaving && d > s.farthest() && d > (s.wasFar ?? d) + d * 1e-4 && s.canLeave()) s.leave(); s.wasFar = d;
        if (s.leaning) lean(d);
        // close by, look at the ground itself: keep the point you turn about on it, and your eye above it
        if (!s.trip && !s.stroke) { const want = (near.caves.any && d < 4 ? near.caves.stand(t.x, t.z, t.y / near.flat, (d * 0.15) / near.flat, 0)?.[0] ?? near.heightHere(t.x, t.z) : near.heightHere(t.x, t.z)) * near.flat * Math.max(0, Math.min(1, (18 - d) / 10)), gap = want - t.y, dy = gap * (Math.abs(gap) > d * 0.5 ? 1 : 0.35); if (d < 18 && Math.abs(dy) > d * 0.0004) { t.y += dy; camera.position.y += dy; wake(); } }
        const o = camera.position, floor = () => near.heightHere(o.x, o.z) * near.flat + Math.min(0.3, d * 0.09);
        const within = near.caves.any && o.y < floor() && near.caves.inside(o.x, o.y / near.flat, o.z); near.caves.lamp.value = within ? d : 0; if (within) { const low = near.caves.stand(o.x, o.z, o.y / near.flat, (d * 0.3) / near.flat, 0)?.[0]; if (low !== undefined && o.y < low * near.flat + d * 0.03) { o.y = low * near.flat + d * 0.04; camera.lookAt(t); wake(); } }
        if (!floatHeight && !within && o.y < floor()) { for (let i = 0; i < 6 && o.y < floor(); i++) { o.y = floor() + d * 0.02; o.sub(t).setLength(d).add(t); } if (o.y < floor()) o.y = floor(); camera.lookAt(t); wake(); } // up the hillside, no further away
        d = camera.position.distanceTo(t); const n = Math.max(Math.min(0.1, d * 0.03), d > 20 ? d * 0.005 : 0), end = s.around?.shown ? Math.max(300, Math.min(s.around.out.rim * 2.6 + d * 1.5, d * 30)) : 300; if (Math.abs(n - camera.near) > camera.near * 0.05 || Math.abs(end - camera.far) > camera.far * 0.05) { camera.near = n; camera.far = end; camera.updateProjectionMatrix(); }
        const more = near.look(t.x, t.z, d); if (more) wake(); shade(d, t, more && now - (s.shadeAt || 0) > 250 && (s.shadeAt = now)); if (s.wasBusy && !more) shade(d, t, true); if (s.landforms && s.landforms.place((s.wasBusy && !more) || (more && now - (s.seatedAt || 0) > 600 && (s.seatedAt = now)) ? 'ground' : false)) { renderer.shadowMap.needsUpdate = true; wake(); } s.wasBusy = more;
      }
      if (ghostAt && s.built && live.current.placing) { const hit = s.ground(ghostAt); if (hit) { const { x, z } = hit.point, id = (!live.current.placing.kid && live.current.placing.pin?.id) || 'ghost'; s.built.near.buildings.set(id, { x, z }); s.ghostSpot = { x, z }; s.spots.set(`p${id}`, new THREE.Vector3(x, s.built.near.heightHere(x, z), z)); } else { const q = s.beyond(ghostAt); if (q && !live.current.placing.pin) s.spots.set('pghost', new THREE.Vector3(q.x, 0, q.z)); } } ghostAt = null;
      if (s.built && s.editor && live.current.brush && (s.stroke || s.aimed || s.dirty > 0)) { s.aimed = false; if (s.stroke) wake(); s.brushWork(now); } else if (!live.current.brush && hoop.visible) ringAt(null);
      paint(now);
    };
    const paint = (now) => {
      if (s.built) { s.around?.frame(s.built.near.flat, s.built.near.sunk || !!s.walk?.under); const cut = s.built.cut ||= s.built.group.getObjectByName('cut') || {}; cut.visible = !(s.around?.shown && camera.position.distanceTo(controls.target) > 90); } // (from so far off, the edge it was cut along would show through the sea)
      s.outdoor?.frame(Math.min(0.08, (now - (s.outdoorAt || now)) / 1000), now, still()); s.outdoorAt = now;
      if (s.landforms?.group.visible && !still()) { const on = s.landforms.lively(camera.position, renderer.domElement.clientHeight / (2 * Math.tan((camera.fov * Math.PI) / 360))); if (on.size) { s.dirty = Math.max(1, s.dirty); s.landforms.stir(now / 1000, on); } } // smoke, steam and spray
      if (s.folk?.frame(now)) s.dirty = Math.max(1, s.dirty);
      if (s.wild?.frame(now)) s.dirty = Math.max(1, s.dirty); // the creatures that roam the land
      if (s.crystals?.all.size && s.built) { const m = s.built.near.metre, p = s.walk ? s.walk.me : controls.target, far = s.walk ? 40 * m : camera.position.distanceTo(p); if (far < 400 * m && !still() && s.crystals.nearest(p.x, p.z).far < 250) s.dirty = Math.max(1, s.dirty); if (s.dirty > 0) { s.crystals.place(far); if (!still()) s.crystals.turn(now / 1000); } }
      { const deep = s.built?.near.buildings.sea; if (deep?.all.size) { const m = s.built.near.metre, p = s.walk ? s.walk.me : controls.target, far = s.walk ? 0 : camera.position.distanceTo(p); if (!still() && far < 2600 * m && deep.live(p.x, p.z, far * 1.2 + 200 * m)) s.dirty = Math.max(1, s.dirty); if (s.dirty > 0) deep.run(now / 1000, still(), renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360)), p.x, p.z); } }
      if (s.built?.near.seaFloor) { const { seaFloor, metre } = s.built.near, w = s.walk?.seaAt, p = w || controls.target; if (seaFloor.frame(now / 1000, { x: p.x, z: p.z, y: w ? w.y : camera.position.y, down: !!w?.down, wet: !!w?.wet, still: still(), far: w ? 0 : camera.position.distanceTo(p) / metre, tall: renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360)) }) && !still()) s.dirty = Math.max(1, s.dirty); } // the bed of the sea and what swims there
      if (s.built) { // the waves; they stand still seen from high above, where they are too small to follow
        const { waters, metre, wavy } = s.built.near, far = (s.walk ? 0 : camera.position.distanceTo(controls.target)) / metre; if (!still() && wavy && far < 3000 && now - (s.waveAt || 0) > 30) { s.waveAt = now; s.dirty = Math.max(1, s.dirty); }
        if (s.dirty > 0) { if (!still()) waters.waveTime.value = (now / 1000) % 7200; waters.waveLow.value.copy(sky.hues.low); waters.waveTop.value.copy(sky.hues.top); }
      }
      if (s.dirty <= 0) return; s.dirty--;
      sky.show(camera, camera.position.distanceTo(controls.target), s.built?.near.metre || 1, !s.walk && !!s.built); renderer.render(scene, camera);
      const w = el.clientWidth, h = el.clientHeight, dist = camera.position.distanceTo(controls.target);
      const { near } = s.built || {}, pixel = h / (2 * Math.tan((camera.fov * Math.PI) / 360)), taken = [], at2 = new Map(), { chosen: picked } = live.current;
      const show = (pt, id) => {
        const tag = tags.current.get(id); if (!tag) return; const pin = id[0] === 'p', key = id.slice(1), b = pin && near?.buildings.all.get(key), gem = pin && !b && s.crystals?.all.get(key), form = pin && !b && !gem && s.landforms?.group.visible && s.landforms.top(key); let big = 0;
        if (b) { const roof = near.buildings.top(key); v.set(roof.x, roof.y, roof.z); big = Math.max(b.model.height, b.model.extent * 0.7) * b.s; } else if (gem) { v.set(gem.x, near.heightHere(gem.x, gem.z) * near.flat + 3.3 * near.metre, gem.z); big = 3 * near.metre; } else if (form) { v.set(form.x, form.y, form.z); big = form.big; } else { v.copy(pt); v.y = v.y * (near?.flat ?? 1) + (pin ? 0.004 : 0.12) * (near?.grow ?? 1); if (id[0] === 'h' && near) v.y = near.heightHere(v.x, v.z) * near.flat; }
        const away = v.distanceTo(camera.position), lost = s.walk && (!pin || Math.hypot(v.x - camera.position.x, v.z - camera.position.z) > 1200 * near.metre);
        v.project(camera); let off = lost || (s.around?.shown && (id[0] === 'a' && key === map.id ? dist < 110 : dist > 110 && !'ath'.includes(id[0]) && key !== 'ghost')) || v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1; const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h;
        if (pin && !off) at2.set(key, [x, y]); if (!off && b?.owner) { const o = at2.get(b.owner.id); if (!s.walk && o && Math.hypot(o[0] - x, o[1] - y) < 42) off = true; } // a kingdom's own places, once there is room for them
        const vis = off ? 'hidden' : 'visible'; if (tag.style.visibility !== vis) tag.style.visibility = vis; if (off) return; tag.style.transform = `translate(${x}px, ${y}px)`; if (!pin) return;
        // once a place is large enough to see, its pin gives way; a name that would lie over another waits until you point at it
        const close = (big * pixel) / away > (form ? 9 : gem ? 44 : 62) ? '1' : '0'; if (tag.dataset.close !== close) { tag.dataset.close = close; tag.box = null; } const box = tag.box ||= { w: tag.querySelector('[data-name]').offsetWidth, h: tag.firstChild.offsetHeight }, r = [x - box.w / 2 - 3, y - box.h, x + box.w / 2 + 3, y - box.h + 17], pinR = [x - 12, y - box.h + 17, x + 12, y];
        const quiet = key !== picked && taken.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]) ? '1' : '0'; if (tag.dataset.quiet !== quiet) tag.dataset.quiet = quiet; if (quiet === '0') taken.push(r); if (close === '0') taken.push(pinR);
      };
      const mine = picked && s.spots.get(`p${picked}`); if (mine) show(mine, `p${picked}`); s.spots.forEach((pt, id) => { if (id !== `p${picked}`) show(pt, id); });
      s.rulers?.forEach((line, id) => { const el2 = lines.current.get(id); if (!el2) return; let d = '', pen = false; for (const pt of s.walk ? [] : line) { v.copy(pt); if (id === 'road' && s.built) v.y = s.built.near.heightHere(v.x, v.z) * s.built.near.flat; else v.y = v.y * (s.built?.near.flat ?? 1) + 0.03 * (s.built?.near.grow ?? 1); v.project(camera); if (v.z > 1 || Math.abs(v.x) > 8 || Math.abs(v.y) > 8) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${(((v.x + 1) / 2) * w).toFixed(1)},${(((1 - v.y) / 2) * h).toFixed(1)}`; pen = true; } if (d && line.length === 1) d += 'h0.01'; /* a first point shows as a dot */ el2.querySelectorAll('path').forEach((q) => q.setAttribute('d', d)); });
      if (needle.current) needle.current.style.transform = `rotate(${((s.walk ? s.walk.me.yaw : controls.getAzimuthalAngle()) * 180) / Math.PI}deg)`;
      if (s.walk) { setBar(null); return; }
      const span = (2 * Math.tan((camera.fov * Math.PI) / 360) * dist) / h; // table units in a screen pixel
      setBar((b) => { const kmPx = span * ((map.width || 800) / TABLE_WIDTH) * live.current.kmPerUnit; const n = scaleBar(kmPx, live.current.units); return b && b.label === n.label && Math.abs(b.px - n.px) < 1 ? b : n; });
      if (s.built && now - saveAt > 400) { saveAt = now; store(`gol-map3d-view:${map.id}`, { p: camera.position.toArray(), t: controls.target.toArray() }); }
    };
    raf = requestAnimationFrame(frame);
    if (import.meta.env.DEV) s.frame = frame;
    return () => {
      cancelAnimationFrame(raf); s.outdoor?.dispose(); s.outdoor = null; s.walk?.stop(); deaf.abort(); if (s.built && !s.walk) store(`gol-map3d-view:${map.id}`, { p: camera.position.toArray(), t: controls.target.toArray() });
      sky.dispose(); hoop.geometry.dispose(); hoop.material.dispose(); ball.geometry.dispose(); ball.material.dispose(); post.geometry.dispose(); post.material.dispose(); ro.disconnect(); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur);
      controls.dispose(); s.built?.dispose(); sun.shadow.map?.dispose(); renderer.dispose(); renderer.domElement.remove(); renderer.forceContextLoss(); core.current = null;
    };
  }, [map.id]);

  useEffect(() => { const c = core.current?.controls; if (!c) return; const { PAN, ROTATE, DOLLY } = THREE.MOUSE, turn = tool === 'orbit'; if ((brushing(tool) && !wilding) || several) { c.mouseButtons = { LEFT: null, MIDDLE: PAN, RIGHT: ROTATE }; c.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_PAN }; core.current.renderer.domElement.style.cursor = several ? 'default' : locked ? 'not-allowed' : 'crosshair'; core.current.wake(); return; } c.mouseButtons = { LEFT: turn ? ROTATE : PAN, MIDDLE: DOLLY, RIGHT: turn ? PAN : ROTATE }; c.touches = { ONE: turn ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }; core.current.renderer.domElement.style.cursor = { pan: 'grab', orbit: 'move', select: 'default', travel: 'crosshair', measure: 'crosshair', roads: 'crosshair', build: 'grab', trees: 'grab' }[tool]; }, [tool, map.id, locked, several, wilding]);

  // ── what stands on it ──
  // buildings, hamlets, towns, cities and kingdoms: whatever a pin links to that can stand here
  const ownHousesNow = useOwnVersion(), byId = useMemo(() => new Map(maps.map((m) => [m.id, m])), [maps]), planOf = (p) => { const m = standsOn(p, byId); return m && placeKind(m) ? m : null; };
  const hold = (m, p = null) => holdings(m, p, { pins: worldPins, maps, here: pins, territories });
  const standSig = useMemo(() => pins.filter((p) => !isHousePin(p)).map((p) => { const m = planOf(p); return [p.id, p.x, p.y, p.linked_map_id, m && [placeKind(m), (m.canvas_data || '').length, m.building_type, m.updated_date, parseLook(p.building_look).size, ...(placeKind(m) === 'floorplan' ? [] : [insideSig(hold(m, p))])]]; }), [pins, byId, worldPins, territories]);
  const holds = pins.some((p) => { const m = planOf(p); return m && placeKind(m) !== 'floorplan'; }); useEffect(() => { if (holds) onBuildOpen?.(); }, [holds, onBuildOpen]); // what stands inside them
  const seaPlace = useMemo(() => (ocean?.src && !floatHeight ? rootOf(map, maps, ocean.lands) : null), [ocean?.src, ocean?.lands, map, maps, floatHeight]), seaSig = seaPlace && [ocean.theme, ...['globe_lat', 'globe_lng', 'globe_rotation', 'globe_scale'].map((k) => seaPlace.root[k]), seaPlace.at(0, 0), seaPlace.at(1, 1)], [seaCame, setSeaCame] = useState(0);
  const around = useAround({ core, ready, map, maps, ocean, floats: !!floatHeight, shown: view.around, paintOf, eraKey, riverEras, biomeLookup, height, worldPins, onNeedPins: onBuildOpen, retag: () => live.current.retag?.() }); // the open sea and the other landmasses in it
  const landSig = `${map.id}|${landVersion}|${eraPaint?.key || ''}|${reload}`, sig = JSON.stringify([landSig, riverEras?.eraId, standSig, trades.map((r) => [r.points, r.color, r.nth]), territories.map((t) => [t.id, t.points, t.color]), lines3.lineWidth, lines3.lineOpacity, height, floatHeight, kmPerUnit, beach, fineness, seaSig]);
  useEffect(() => { const s = core.current; if (!s) return; s.renderer.setPixelRatio(sharpness()); s.wake(); }, [fineness]);
  useEffect(() => {
    let on = true; const alive = () => on && !!core.current;
    setReady(false);
    const t = setTimeout(async () => {
      try {
        const painted = paintedSea({ src: ocean?.src, theme: ocean?.theme, place: seaPlace }), [all, hueOf] = await Promise.all([base44.entities.River.filter({ continent_id: map.id }), Promise.race([painted, new Promise((go) => setTimeout(go, 8000, 'late'))])]);
        if (hueOf === 'late') painted.then((got) => got && on && setSeaCame((n) => n + 1)); // (the land is not kept waiting for the colours of the sea)
        const rivers = all.filter((r) => !r.hidden && (!riverEras?.existsIn || riverEras.existsIn(r.founded_era_id, r.until_era_id, riverEras.eraId)));
        const kept = core.current; // the land in memory may be newer than what is stored
        if (!alive()) return; const same = kept.editor && kept.landSig === landSig; const land = same ? kept.editor.land : await loadLand(map, { eraPaint, biomeLookup, rivers, beach: live.current.beach, kmPerUnit: live.current.kmPerUnit }); Object.assign(land, { beach: live.current.beach, kmPerUnit: live.current.kmPerUnit }); land.rivers = riverLines(rivers); kept.late = [];
        const built = await buildTableMap(land, { exaggeration: height, floatHeight, pins, maps, worldPins, roads, walls, trades, territories, borders: lines3, kmPerUnit: live.current.kmPerUnit, alive, hue: typeof hueOf === 'function' ? hueOf(land) : null });
        while (built && alive() && (core.current.stroke || core.current.drag)) await new Promise((go) => setTimeout(go, 80)); // never in the middle of a stroke or a move
        if (!alive() || !built) { built?.dispose(); return; }
        const s = core.current, first = !s.built;
        if (s.built) { s.scene.remove(s.built.group); s.built.dispose(); }
        if (!same) { s.editor = createEditor(land, { biomes: live.current.biomes }); s.landSig = landSig; setSteps({ undo: false, redo: false }); }
        s.built = built; if (same) s.late.forEach((d) => built.touch(d.area, { shape: d.shape, trees: d.trees, caved: d.caved })); s.late = []; if (s.waters) built.near.seaFloor?.live(...s.waters); s.scene.add(built.group); s.renderer.shadowMap.needsUpdate = true;
        if (first) { const from = divedTo.current, was = load(`gol-map3d-view:${map.id}`, null), [p, tt] = from ? s.land(from) : was ? [new THREE.Vector3(...was.p), new THREE.Vector3(...was.t)] : s.fit(); s.camera.position.copy(p); s.controls.target.copy(tt); s.controls.update(); }
        setReady(true); s.dirty = 4; if (first) requestAnimationFrame(() => requestAnimationFrame(() => above.current.onLanded?.()));
      } catch (err) { console.error('3D map', err); if (on) { setFailed(true); above.current.onLanded?.(); } }
    }, 60);
    return () => { on = false; clearTimeout(t); };
    // rebuilt only when something it shows has changed
  }, [sig, ocean?.src, seaCame]);
  useEffect(() => {
    const s = core.current; if (!s?.built) return;
    placeTags(); s.built.near.show(view);
    s.renderer.shadowMap.needsUpdate = true; s.dirty = 4;
  }, [ready, viewSig, named, labels, kidPins]);
  useEffect(() => { labels.forEach((l) => l.font && ensureFont(l.font)); }, [labels]);
  // what lives in this planet's waters, as its species cards have it
  useEffect(() => followWaters(world?.id || map.world_id, (sea, kinds) => { const s = core.current; if (!s) return; s.waters = [sea, kinds]; s.built?.near.seaFloor?.live(sea, kinds); }), [world?.id, map.world_id]);

  // Ready-made houses come and go while the land stays as it is.
  useEffect(() => {
    const s = core.current; if (!ready || !s?.built) return; const b = s.built.near.buildings, want = new Map(pins.filter(isHousePin).map((p) => [p.id, p])); let any = false;
    for (const q of [...b.all.values()]) if (q.map.shell && !q.owner && !q.ghost && !want.has(q.id)) { b.remove(q.id); any = true; }
    want.forEach((p) => { const m = planOf(p), q = b.all.get(p.id), at = s.built.onMap(p.x, p.y); if (!m) return; if (!q || q.map !== m) { b.add(p.id, m, at.x, at.z, p.building_look); any = true; } else if (placing?.pin?.id !== p.id && Math.hypot(q.x - at.x, q.z - at.z) > 1e-7) { b.set(p.id, { x: at.x, z: at.z }); any = true; } });
    for (const p of pins) { const q = b.all.get(p.id), m = q && !q.map.shell && placeKind(q.map) !== 'floorplan' ? planOf(p) : null; if (!m) continue; const inside = hold(m, p); if (housesSig(inside) === housesSig(q.inside)) continue; b.add(p.id, m, q.x, q.z, p.building_look, { inside }); any = true; }
    if (any) { s.built.near.clearAgain(); s.renderer.shadowMap.needsUpdate = true; s.dirty = 4; }
  }, [ready, pins, worldPins, byId, ownHousesNow]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── teleportation crystals ──
  const gemSig = JSON.stringify(crystals.map((p) => [p.id, p.x, p.y, p.color, !!planOf(p)]));
  useEffect(() => {
    const s = core.current; if (!ready || !s?.built) return undefined;
    setKidPins([...s.built.near.buildings.all.values()].filter((b) => !b.ghost && !b.map.shell && b.owner?.model.kingdom).map((b) => ({ id: b.id, name: b.map.name, kind: placeKind(b.map) })));
    if (!crystals.length) return undefined; const made = s.crystals = createCrystals({ near: s.built.near, layer: s.built.layers.places, list: crystals.map((p) => ({ id: p.id, color: crystalColour(p), at: s.built.onMap(p.x, p.y), on: planOf(p) ? p.id : null })) }); s.dirty = 4;
    return () => { made.dispose(); if (s.crystals === made) s.crystals = null; s.dirty = 4; };
  }, [ready, gemSig]);
  // ── landforms ── volcanoes, arches, geysers and the rest, as they are in this era
  const forms = useMemo(() => pins.filter((p) => landformById(p.landform) && !isCrystal(p) && !isHousePin(p) && !p.linked_map_id), [pins]), formSig = JSON.stringify(forms.map((p) => [p.id, p.landform, p._state, p.x, p.y, p.size]));
  useEffect(() => {
    const s = core.current; if (!ready || !s?.built || !forms.length) return undefined; const { land } = s.editor;
    const made = s.landforms = createLandforms({ near: s.built.near, group: s.built.group, list: forms.map((p) => ({ id: p.id, type: p.landform, state: p._state, size: Math.max(0.4, Math.min(6, p.size || 1)), at: s.built.onMap(p.x, p.y), soil: (land.sand(...land.cell(p.x, p.y))?.[3] > 0.4 ? [205, 189, 143] : land.ground(...land.cell(p.x, p.y)).rgb).map((v) => v * 0.94) })) });
    s.scenery(); s.renderer.shadowMap.needsUpdate = true; s.dirty = 4;
    return () => { made.dispose(); if (s.landforms === made) s.landforms = null; s.scenery?.(); s.dirty = 4; };
  }, [ready, formSig]);
  useEffect(() => { const s = core.current; if (!s?.landforms) return; s.landforms.group.visible = shown.landforms; s.scenery(); s.renderer.shadowMap.needsUpdate = true; s.dirty = 4; }, [ready, formSig, shown.landforms]);
  live.current.pickForm = (id) => { const p = pins.find((q) => q.id === id); if (p) pickPin(p); };
  const nameOfPin = (p) => p?.label || byId.get(p?.linked_map_id)?.name || 'Crystal', portalPin = portal && pins.find((p) => p.id === portal);
  useEffect(() => { if (portal) onBuildOpen?.(); }, [portal, onBuildOpen]); // the crystals of other maps
  const beyond = useMemo(() => worldPins.filter((p) => isCrystal(p) && p.map_id !== map.id && onTeleport).map((p) => ({ p, m: byId.get(p.map_id) })).filter(({ m }) => m && !placeKind(m)), [worldPins, byId, map.id, onTeleport]);
  const ways = !portalPin ? [] : [...crystals.filter((p) => p.id !== portal).map((p) => { const km = Math.hypot(p.x - portalPin.x, p.y - portalPin.y) * kmPerUnit * (units === 'km' ? 1 : 0.621371); return { id: p.id, name: nameOfPin(p), color: crystalColour(p), km, note: `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString()} ${units === 'km' ? 'km' : 'mi'} away` }; }).sort((a, b) => a.km - b.km), ...beyond.map(({ p, m }) => ({ id: p.id, name: nameOfPin(p), color: crystalColour(p), map: m.name, pin: p }))];
  const teleport = (to) => {
    const s = core.current; setPortal(null); setGem(null); if (to.pin) { setFlash((n) => n + 1); setTimeout(() => onTeleport(to.pin), still() ? 0 : 260); return; }
    if (s.walk) { setFlash((n) => n + 1); setTimeout(() => { const q = s.crystals?.before(to.id); if (q && s.walk) s.walk.stand(q.x, q.z, q.yaw); }, still() ? 0 : 260); return; }
    pickPin(pins.find((p) => p.id === to.id));
  };
  // a pin on the map is the way to its place
  const pickPin = (p, e = {}) => {
    if (ring && !ring.closed && ring.town) return; if (midBorder()) return;
    const s = core.current, plan2 = planOf(p), kid = p.id.includes('/'); if (!s) return;
    if (s.walk) { if (plan2 || kid) s.walk.walkTo(p.id); else if (isCrystal(p)) s.walk.toCrystal(p.id); return; }
    if (kid) { s.visit(p.id); return; }
    if (plan2 && onPinsChange && (several || e.shiftKey || e.metaKey || e.ctrlKey)) { if (!several) startSeveral(p.id); else if (!e.detail) toggle(p.id); /* (with the pointer: see pinDown) */ return; }
    if (plan2) { setPortal(null); choose(p.id); if (tool !== 'select') s.visit(p.id); return; }
    if (isCrystal(p)) { choose(null); setPortal(p.id); if (tool !== 'select') s.visit(p.id); return; }
    if (s.landforms?.all.has(p.id)) { choose(null); setPortal(null); if (tool !== 'select') s.visit(p.id); if (tool !== 'travel') onPin?.(p); return; }
    if (tool !== 'select' && !p.portal_to) s.travel(s.built.onMap(p.x, p.y)); if (tool !== 'travel') onPin?.(p);
  };
  live.current.pickCrystal = (id) => { const p = pins.find((q) => q.id === id); if (!p) return; if (planOf(p)) choose(null); setPortal(id); };

  // ── walking about ──
  const navigate = useNavigate(), [home] = useState(() => wayBack()); // the map table you travelled from
  // somebody with a tail and nothing that gives them legs stays in the water (see lib/character/merfolk.js)
  const clockNow = useRef(null); clockNow.current = time.clock;
  const tails = useRef(null); tails.current ||= { ashore: null, shore: () => tails.current.ashore, hour: () => { const c = clockNow.current; if (!c?.on) return null; const r = c.read(); return (r.abs + r.share) * 24; }, tail: (what, far) => {
    const { name, a } = asNow.current, who = name || 'This character', gift = charmName(a?.charm); if (what === 'moved' && a?.charm?.on) return; // (told already: it has worn off)
    if (what === 'moved') toast({ title: `${who} is in the water`, description: `They have a tail, so they can swim but not walk. The nearest water is ${far < 1000 ? formatHeight(Math.max(1, far) / 1000, live.current.units) : formatDistance(far / 1000, live.current.units)} from where you were.` });
    else if (what === 'dry') toast({ title: 'No water near here', description: `${who} has a tail and can’t walk on land. You can look around, start walking nearer the sea or a lake, or give them something that grants legs under Features in the Character Creator.` });
    else if (what === 'worn') toast({ title: `${gift} has worn off`, description: `${who} has their tail back and is in the nearest water. After a swim it works again.` });
    else toast({ title: `${who} can’t walk on land`, description: a?.charm?.on ? 'Swim for a moment, and their legs come back at the shore.' : 'To let them, open the Character Creator, Features, and turn on Legs on land.' });
  } };
  // boats can be gone aboard (see useBoarding)
  const boatTag = useRef(null), boarding = useBoarding({ core, ready, tag: boatTag, maps, houses, onOpenMap, pinOf: (id) => { const own = id.split('/').at(-1); return worldPins.find((p) => p.id === own) || pins.find((p) => p.id === own) || null; }, onEnter: (mapId, d) => (onEnterBuilding ? onEnterBuilding(mapId, d) : false),
    busy: () => !!(live.current.placing || live.current.brush || live.current.several || live.current.spotting || (live.current.ring && (!live.current.ring.closed || live.current.ring.town)) || ['measure', 'roads', 'walls', 'travel', 'build'].includes(live.current.tool)) });
  const [water, setWater] = useState(null), [door, setDoor] = useState(null), [near, setNear] = useState([]), came = useRef(arriving);
  const doorTo = useMemo(() => (door?.door && leadsTo?.(door.map.id, door.door)) || null, [door]); // a door linked to one somewhere else
  useEffect(() => {
    const s = core.current; if (!ready || !s?.built || tool !== 'walk') return undefined; const { camera, controls } = s, all = s.built.near.buildings.all;
    const labelOf = (b) => live.current.pins.find((p) => p.id === b.id)?.label || b.map.name, enter = (w) => { if (s.outdoor?.busy || !live.current.enter?.(w)) s.walk?.free(); }; // (no walking in by mistake while decorating)
    const eye = camera.position.clone(), aim = controls.target.clone(), chosenNow = live.current.chosen; s.trip = null; s.held.clear(); controls.enabled = false; const walk = createWalk(s, { door: setDoor, enter, name: labelOf, crystal: (id) => { setGem(id); if (!id) setPortal(null); }, use: (id) => setPortal(id), under: () => {}, water: setWater, ...tails.current, ...fishing.on, ...farming.on }, still()); s.walk = walk;
    s.built.near.look(aim.x, aim.z, Math.max(s.built.near.closest, 40 * s.built.near.metre)); // true size, before finding a spot beside something
    const from0 = came.current && all.get(came.current.pin); if (from0) s.built.near.look(from0.x, from0.z, Math.max(s.built.near.closest, 40 * s.built.near.metre)); // (the ground there too)
    const from = came.current || (s.walkFrom && { crystal: s.walkFrom }), back = from && ([...all.values()].find((b) => b.id === from.pin && b.map.id === from.map) || [...all.values()].find((b) => b.map.id === from.map) || all.get(from.pin)), hull = from && !from.crystal && ((from.boat && s.boats?.find(from.pin, from.boat)) || (from.map !== 'spot' && back?.map.id !== from.map && s.boats?.holding(from.map))); if (came.current) onArrived?.(); came.current = s.walkFrom = null;
    const list = [...all.values()].filter((b) => !b.ghost), closest = list.sort((p, q) => Math.hypot(p.x - aim.x, p.z - aim.z) - Math.hypot(q.x - aim.x, q.z - aim.z))[0], m = s.built.near.metre, close = eye.distanceTo(aim) < 1500 * m, by = closest && Math.hypot(closest.x - aim.x, closest.z - aim.z) < closest.model.extent * closest.s;
    const kept = s.walkedTo; s.walkedTo = null; // (the land was drawn again meanwhile)
    const [ax, ay] = from?.at || [], spot = Number.isFinite(ay); let open = spot; const gemAt = from?.crystal && s.crystals?.before(from.crystal); if (gemAt) { open = false; walk.stand(gemAt.x, gemAt.z, gemAt.yaw); } else if (hull && walk.standByBoat(hull)) { open = false; } else if (spot && from.map === 'spot') { const q = s.built.onMap(ax, ay); walk.stand(q.x, q.z, 0); } else if (spot && back) open = walk.standIn(back.id, ax, ay); else if (back) walk.standBy(back.id, from.door, !from.by); else if (kept) { walk.stand(kept.x, kept.z, kept.yaw); walk.me.pitch = kept.pitch; } else if (chosenNow && all.get(chosenNow)) walk.standBy(chosenNow); else if (closest && (!close || by || s.built.near.heightHere(aim.x, aim.z) < 0.0002)) walk.standBy(closest.id); else walk.stand(aim.x, aim.z, Math.atan2(eye.x - aim.x, eye.z - aim.z), aim.y / s.built.near.flat);
    const landed = open ? { ...walk.me } : null, till = performance.now() + 9000, clear = landed && setInterval(() => { if (walk.settle(landed) || performance.now() > till) clearInterval(clear); }, 200);
    // a boat that is not there yet (a town still being drawn, a ship of its harbour): beside it as soon as it is, unless one has walked on
    const waits = from?.boat && !hull ? { ...walk.me } : null, seek = waits && setInterval(() => { const q = s.boats?.find(from.pin, from.boat); if (Math.hypot(walk.me.x - waits.x, walk.me.z - waits.z) > 4 * m || performance.now() > till || (q && walk.standByBoat(q))) clearInterval(seek); }, 250);
    const tell = () => setNear(walk.list()); tell(); const t = setInterval(tell, 1500); s.renderer.domElement.style.cursor = 'grab'; s.dirty = 4;
    return () => { clearInterval(t); clearInterval(clear); clearInterval(seek); s.walk = null; setPortal(null); const { x, z, yaw } = walk.me; if (live.current.tool === 'walk') s.walkedTo = { ...walk.me }; if (!s.renderer.domElement.isConnected || !s.built) { walk.stop(); return; } const y = s.built.near.heightHere(x, z) * s.built.near.flat, d = Math.max(s.built.near.closest * 1.5, 90 * s.built.near.metre); walk.stop(); controls.enabled = true; controls.target.set(x, y, z); camera.position.set(x + Math.sin(yaw) * d * 0.85, y + d * 0.5, z + Math.cos(yaw) * d * 0.85); controls.update(); s.renderer.domElement.style.cursor = ''; s.dirty = 4; };
  }, [ready, tool]);
  useEffect(() => (tool === 'walk' ? holdMapHotkeys() : undefined), [tool]); // (Shift+E and the like are for whoever walks, not for the studio)
  const outdoors = useOutdoorDecor({ core, ready, walking: tool === 'walk' && ready, pins, houses, still: still() }); // furniture put down out of doors
  // who you walk about as (the same as in the rooms)
  const as = useWalkAs(), asNow = useRef(as); asNow.current = as; useEyesKey(as, tool === 'walk' && ready); const whose = useMemo(() => ({ world: world?.id, universe: world?.universe_id }), [world?.id, world?.universe_id]);
  useEffect(() => { const walk = core.current?.walk; if (!walk) return undefined; tails.current.ashore = shoreOf(asNow.current.who); walk.walkAs(as.a ? (parent) => createWalker({ parent, a: asNow.current.a, assets: asNow.current.assets, blob: true, onReady: () => core.current?.wake(), onFail: (why) => toast({ title: asNow.current.name, description: why }) }) : null); return () => walk.walkAs(null); }, [ready, tool, as.look, !!as.a]);
  useEffect(() => { core.current?.walk?.follow(as.behind); }, [ready, tool, as.behind]);

  // ── shaping and painting ──
  const placeTags = () => { const s = core.current; if (!s?.built) return; const { named: n, labels: ls } = live.current; s.spots = new Map([...[...n].sort((p, q) => (RANK[live.current.kindOf(p)] ?? 5) - (RANK[live.current.kindOf(q)] ?? 5)).map((p) => [`p${p.id}`, s.built.onMap(p.x, p.y)]), ...live.current.kidPins.map((k) => [`p${k.id}`, new THREE.Vector3()]), ...ls.map((l) => [`l${l.id}`, s.built.onMap(l.x, l.y)]), ...live.current.afar() ]); placeRulers(); };
  const placeRulers = () => { const s = core.current; if (!s?.built) return; for (const k of [...s.spots.keys()]) if (k[0] === 'r' || k[0] === 'h') s.spots.delete(k); live.current.handles.forEach((h) => s.spots.set(h.key, s.built.onMap(...h.at))); live.current.rulers.forEach((r) => { if (!r.bare) s.spots.set(`r${r.id}`, s.built.onMap(...labelSpot(r))); }); s.rulers = new Map(live.current.rulers.map((r) => [r.id, alongRuler(ringOf(r), (map.width || 800) / 160).map((p) => { const q = s.built.onMap(...p); if (r.id === 'border' || r.id === 'road') q.y = s.built.near.heightHere(q.x, q.z); return q; })])); s.dirty = Math.max(2, s.dirty); };
  Object.assign(live.current, { retag: () => placeTags(), afar: around.marks });
  useEffect(placeRulers, [ready, rulerSig, handles]);
  const edgeTold = useRef(false);
  const strokeDone = (done, kept = true, own = false) => {
    const s = core.current; if (!s?.editor) return; if (done?.shape) { placeTags(); s.landforms?.place(true); } if (tool === 'trees') toldTrees(s, done); s.renderer.shadowMap.needsUpdate = true; setSteps({ undo: s.editor.canUndo, redo: s.editor.canRedo }); if (!done && !own) return; if (done) s.late?.push(done); if (s.editor.said === 'caves') { s.editor.said = null; toast({ title: 'No room for more caves', description: 'This map holds as many hollows as it can. Fill in some of them, or dig wider ones.' }); }
    if (tool === 'sculpt') {
      if (s.editor.said === 'finer') tellLand('finer', 'No room for more fine detail', 'This map holds as much small shaping as it can. Even some of it out with a large Smooth or Level brush, or use a larger brush here.');
      else if (s.editor.said === 'high' && done) tellLand('high', 'Too high above the sea for water', 'A small brush digs a dry hollow here. Use the Lake brush for water high up.');
      else if (s.editor.said === 'dry') tellLand('dry', 'Nothing here would hold water', 'Click lower down in a hollow or valley, use a larger brush to look for a larger one, or dig a lake with Dig.');
      else if (s.editor.said === 'nolake') tellLand('nolake', 'There is no lake here', 'Click on the water of a lake that lies above the sea.');
      else if (s.editor.said === 'steep') tellLand('steep', 'The lake ends where the land falls away', 'Water would run out there. Start again further down for another, lower lake.');
      else if (s.editor.said === 'lakes') tellLand('lakes', 'No room for more lakes', `A map can have ${MOST_LAKES} lakes above the sea. Drain some you don’t need.`);
      if (s.editor.land.trees.fine.failed) tellLand('lost', 'Some fine detail could not be loaded', 'What you shaped with small brushes is safe, but doesn’t show and can’t be added to right now. Please reload the page.');
      s.editor.said = null;
    }
    if (done?.edged && !edgeTold.current) { edgeTold.current = true; toast({ title: 'Land stays clear of the edge', description: 'The 3D map keeps some sea around the land. To make the map itself bigger, draw past its edge with Edit in 2D.' }); }
    saver.changed(s.editor, eraPaint, { snapshot: own });
  };
  const landTold = useRef({}), tellLand = (key, title, description) => { if (Date.now() - (landTold.current[key] || 0) < 20000) return; landTold.current[key] = Date.now(); toast({ title, description }); };
  const treesTold = useRef({}), [treesAt, setTreesAt] = useState(0); // treesAt: counts changes to the trees, for the panel
  const toldTrees = (s, done) => {
    rollDice(); if (done) setTreesAt((n) => n + 1); const { said } = s.editor, once = (k, title, description) => { if (Date.now() - (treesTold.current[k] || 0) < 20000) return; treesTold.current[k] = Date.now(); toast({ title, description }); };
    if (s.editor.land.trees.failed) once('failed', 'The trees could not be loaded', 'The ones you planted before are safe, but new ones won’t be kept. Please reload the page.');
    if (said === 'water') once('water', 'That is open water', 'Most trees need dry land. Reeds, mangroves and willows also stand in the shallows.'); else if (said === 'full') once('full', 'No room for more single trees', `A map can have ${MOST_SINGLE.toLocaleString()} trees placed one by one. Use the brush for woods, or erase some.`); else if (said === 'same') once('same', 'Nothing to blend here', 'Drag along an edge: where two woods meet, or where a wood meets open land.'); else if (said === 'mixes') once('mixes', 'Too many different woods', 'This map already has 250 different mixes of trees. Use the settings of one of them again, or erase some.'); s.editor.said = null;
  };
  const changeTrees = (change) => { const s = core.current; if (!s?.built || !s.editor) return; const done = change(s.editor); if (!done) return; s.built.touch(done.area, { trees: true }); s.wake(); strokeDone(done); };
  const ownEra = () => { // the first time earlier eras' paint is erased
    if (!core.current.editor.flatten()) return false; toast({ title: 'This era now has its own painting', description: 'You can erase paint from earlier eras here. Later changes to earlier eras (or the Base map) won’t show in this era or after it.' }); return true;
  };
  const back = (way) => { const s = core.current; if (!s?.built || !s.editor) return; const done = s.editor[way](); if (!done) return; s.built.touch(done.area, { shape: done.shape, trees: done.trees, caved: done.caved, fine: done.fine }); s.wake(); strokeDone(done); };
  const inMiddle = () => { const s = core.current; if (!s?.built || !s.editor || !brush) return; const own = eraPaint && brush.mode === 'erase' && ownEra(), t = s.controls.target, [x, y] = s.built.fromTable(t.x, t.z); s.editor.press = 1; if (brush.tool === 'cave') { const r = s.renderer.domElement.getBoundingClientRect(), e = { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }; s.stroke = { brush: s.brushFor(null), trail: [] }; for (let i = 0; i < (brush.fill ? 1 : 24); i++) s.dig(e, 1000 + i * 100); s.endStroke(false); return; } if (brush.tool === 'cliff') { const w = s.camera.position.distanceTo(t) * 0.25, e = s.camera.matrixWorld.elements, l = Math.hypot(e[0], e[2]) || 1, spot = (k) => s.built.fromTable(t.x + (e[0] / l) * w * k, t.z + (e[2] / l) * w * k); s.editor.begin(s.brushFor(null), ...spot(-1)); for (let i = -9; i <= 10; i++) s.editor.move(...spot(i / 10)); } else { s.editor.begin(brush, x, y); for (let i = 0; i < 4; i++) s.editor.hold(); } const done = s.editor.end(); if (done) s.built.touch(done.area, { shape: done.shape, trees: done.trees, fine: done.fine }); s.wake(); strokeDone(done, true, own); };
  Object.assign(live.current, { strokeDone, ownEra, biomes: biomeSet?.biomes || BUILTIN_BIOMES });
  useEffect(() => { const e = core.current?.editor; if (e) { e.land.biomes = biomeLookup; e.biomes = biomeSet?.biomes || BUILTIN_BIOMES; } }, [ready, biomeLookup, biomeSet?.biomes]);
  const grows = biomeLookup?.plantsKey, grown = useRef(grows); // a biome was told to grow something else: plant it anew
  useEffect(() => { const s = core.current; if (grown.current === grows || !s?.built || !s.editor) return; grown.current = grows; s.built.touch({ x0: 0, y0: 0, x1: s.editor.land.cols - 1, y1: s.editor.land.rows - 1 }, { trees: true }); s.wake(); }, [ready, grows]);
  const wild = useMemo(() => { const s = core.current, seen = s?.built?.near.wild; return tool === 'trees' && seen ? { kinds: Object.keys(WILD).filter((k) => seen.has(k)), looks: s.editor.land.trees.wild, onLook: (k, look) => changeTrees((e) => e.setWild({ [k]: look })) } : { kinds: [], looks: {} }; }, [tool, ready, treesAt, brushes.trees.mode]);
  const resize = (k) => brush && setBrush(brush.tool === 'trees' && brush.mode === 'one' ? { scale: Math.max(0.4, Math.min(2.5, Math.round(brush.scale * k * 20) / 20)) } : brush.tool === 'cliff' ? { drop: scaleCliff(brush.drop ?? USUAL_CLIFF, k) } : { size: Math.max(SMALLEST, Math.min(LARGEST, Number((brush.size * k).toPrecision(3)))) });
  useMapHotkeys(brushing(tool) ? { undo: () => back('undo'), redo: () => back('redo'), brushSmaller: () => resize(0.8), brushBigger: () => resize(1.25) } : {});
  const boreNow = tool === 'sculpt' && brush?.tool === 'cave' ? brush.bore || core.current?.brushFor?.(null)?.size || 1 : 0;
  const across = brush ? (() => { const km = (boreNow || brush.size) * kmPerUnit, v = units === 'km' ? km : km * 0.621371; if (v < 1) return units === 'km' ? `${Math.round(km * 1000)} m` : `${Math.round(km * 3280.84).toLocaleString()} ft`; return `${v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString()} ${units === 'km' ? 'km' : 'mi'}`; })() : '';

  // ── buildings ──
  const buildings = () => core.current?.built?.near.buildings, redrawn = () => { const s = core.current; if (s) { s.renderer.shadowMap.needsUpdate = true; s.dirty = 4; } };
  const pin = pins.find((p) => p.id === chosen), plan = pin && planOf(pin), look = parseLook(draft || pin?.building_look), plans = useMemo(() => { const above = new Set(); for (let m = map; m && !above.has(m.id); m = byId.get(m.parent_map_id)) above.add(m.id); return maps.filter((m) => placeKind(m) && !above.has(m.id)).sort((a, b) => a.name.localeCompare(b.name)); }, [maps, byId, map]);
  const saveLook = () => { const q = saving.current; if (!q) return undefined; clearTimeout(q.t); saving.current = null; return onPinChange?.(q.pin, { building_look: JSON.stringify(q.look) }); };
  const saveNow = useRef(saveLook); saveNow.current = saveLook;
  useEffect(() => () => saveNow.current(), []);
  // one building of a chosen town: its own pin stands on the town's map
  const [kidId, setKidId] = useState(null), [kidDraft, setKidDraft] = useState(null), kidSaving = useRef(null), kidPin = (kidId && pin && plan && isSettlement(plan) && worldPins.find((p) => p.id === kidId && p.map_id === plan.id)) || null, kidPlan = kidPin && planOf(kidPin), kidLook = parseLook(kidDraft || kidPin?.building_look), kidKey = kidPlan ? `${chosen}/${kidId}` : null;
  const saveKid = () => { const q = kidSaving.current; if (!q) return undefined; clearTimeout(q.t); kidSaving.current = null; const done = onPinsChange?.([{ id: q.id, building_look: JSON.stringify(q.look) }]); setKidDraft(null); return done; };
  const saveKidNow = useRef(saveKid); saveKidNow.current = saveKid; useEffect(() => () => saveKidNow.current(), []);
  const pickKid = (id) => { saveKidNow.current(); setKidDraft(null); setKidId(id || null); return !!(id && houses && onPinsChange); };
  const setKidLook = (patch) => { const n = { ...kidLook, ...patch }; for (const k of Object.keys(n)) if (!n[k]) delete n[k]; setKidDraft(n); clearTimeout(kidSaving.current?.t); kidSaving.current = { id: kidId, look: n }; if (patch.shell || 'outer' in patch || 'inner' in patch) { saveKid(); return; } buildings()?.set(kidKey, { look: n }); redrawn(); kidSaving.current.t = setTimeout(() => saveKidNow.current(), 500); };
  const choose = (id) => { saveNow.current(); pickKid(null); if (id) setPortal(null); if (id !== chosen) { if (chosen) buildings()?.set(chosen, { storey: null }); setStorey(null); setDraft(null); } if (id) boarding.close(); setChosen(id); };
  // a boat that was clicked: one that stands by itself shows its own panel, any other a card of its own
  const pickBoat = (q) => { if (q.whole && !q.b.owner) { choose(q.b.id); return; } choose(null); setPortal(null); boarding.show(q); };
  // the way aboard in the panel of a ready-made boat. p: its pin · now: its look as it is here · save: what still has to be saved
  const aboardCard = (p, m, id, now, save, keep) => { const s = wholeCraft(m) && houses && onEnterBuilding && houseShell(m.shell); if (!s) return null; const of = { id, key: 'hull', kind: s.boat || s.design, whole: s.label.split(',')[0] }; return <Aboard key={p.id} kind={of.kind} own={!!s.design} inside={boarding.insideAt(id, 'hull')} plans={plans} waiting={p.id.startsWith('tmp-')} onOpen={(to) => { save(); onOpenMap?.(to.id); }} onGo={async (choice) => { await save(); keep(); return boarding.go(choice, of, { ...p, building_look: JSON.stringify(now) }); }} />; };
  const craftDoor = (m) => (['ship', 'starship', 'vehicle'].includes(m.building_type) && !m.shell && onEnterBuilding ? wayIn(m) : null);
  const setLook = (patch) => { const n = { ...look, ...patch }; for (const k of Object.keys(n)) if (!n[k]) delete n[k]; setDraft(n); if (patch.shell) { const q = buildings()?.all.get(pin.id); if (q) buildings().add(pin.id, shellMap(patch.shell), q.x, q.z, n); } else buildings()?.set(pin.id, { look: n }); if (patch.shell || patch.size || 'outer' in patch) core.current.built.near.clearAgain(); redrawn(); clearTimeout(saving.current?.t); saving.current = { pin, look: n, t: setTimeout(() => saveNow.current(), 500) }; };
  // turned with the wheel while it is being put down: kept with it once it stands
  const spun = useRef(null); useEffect(() => { spun.current = null; }, [placing]);
  const spin = (by) => { if (!placing) return; const was = parseLook(spun.current || placing.look || placing.pin?.building_look), n = { ...was, turn: turnBy(was.turn, by) }; for (const k of Object.keys(n)) if (!n[k]) delete n[k]; spun.current = n; buildings()?.set((!placing.kid && placing.pin?.id) || 'ghost', { look: n }); redrawn(); };
  const putDown = async (x, z) => {
    const s = core.current, at = s?.built?.fromTable(x, z); if (!at || !placing) return; const turned = spun.current, look = turned || placing.look, { map: m, pin: moved } = placing; if (placing.house && s.high()) { s.down(x, z, 260); return; } const p = { x: Math.max(0, Math.min(map.width || 800, at[0])), y: Math.max(0, Math.min(map.height || 600, at[1])) };
    if (placeKind(m) !== 'floorplan' && !isCrystal(moved) && s.built.near.inLake(x, z)) { toast({ title: 'That is a lake', description: `${moved?.label || m.name} needs dry land to stand on.` }); return; }
    if (placeKind(m) !== 'floorplan' && s.built.near.heightHere(x, z) < 0.0005 && (floatHeight || !s.built.near.buildings.sunkAt(moved?.id || 'ghost'))) { toast({ title: 'That is open water', description: floatHeight ? `${moved?.label || m.name} needs dry land to stand on.` : `${moved?.label || m.name} needs dry land to stand on, or open sea all round it to lie at the bottom of.` }); return; }
    const host = placeKind(m) === 'floorplan' && !isCrystal(moved) && houses && placeAt(p.x, p.y, pins, byId, metres); // inside a border it belongs to that place
    if (placing.house) {
      const q = host ? { x: host.x, y: host.y, mapId: host.map.id, look: lookInside(look, host) } : { ...p, look }; laid.current.push(houses.add(q)); setLaidN(laid.current.length);
      setPlacing({ ...placing, look: nextLook(house, way) }); return;
    }
    setPlacing(null); buildings()?.set(moved?.id || 'ghost', { x, z }); redrawn();
    if (placing.kid) { // a building of a town: to another spot there, into another town, or out on the land
      buildings()?.remove('ghost'); redrawn(); if (host?.map.id === moved.map_id) { onPinsChange([{ id: moved.id, x: host.x, y: host.y, ...(turned ? { building_look: JSON.stringify(lookInside(look, host)) } : {}) }]); return; }
      if (host ? await houses.join(moved, host, lookInside(look, host)) : await houses.leave(moved, { ...p, look: lookInside(look, { turn: 0, size: 1 }) })) { forget(); choose(host ? host.pin.id : moved.id); } return;
    }
    if (moved && host) { if (await houses.join(moved, host, lookInside(turned || moved.building_look, host))) { forget(); choose(host.pin.id); } return; }
    if (!moved && placeKind(m) === 'kingdom') await saver.done(); // its map is cut from the land as it is now
    if (moved) { onPinChange?.(moved, { ...p, ...(turned ? { building_look: JSON.stringify(turned) } : {}) }); return; } const made = await onPlaceBuilding?.(m, p, host || null); if (made && turned) onPinsChange?.([{ id: made.id, building_look: JSON.stringify(host ? lookInside(turned, host) : turned) }]); if (made && host) { buildings()?.remove('ghost'); choose(host.pin.id); } else if (made && m.crystal) { setTool('pan'); setPortal(made.id); } else if (made) choose(made.id); else { buildings()?.remove('ghost'); redrawn(); }
  };
  // past the edge of the map: on another land, or in the open sea, which gets a map of its own there
  const putAfar = (x, z) => {
    if (!placing) return; const { map: m, pin: moved } = placing; if (!onPlaceAfar || placing.house || moved || m.crystal) { toast({ title: 'That is past the edge of this map', description: `${placing.house ? 'Houses are' : moved ? `${moved.label || m.name} can only be moved` : 'This is'} put down on the map that is open. Move there and press the button at the bottom to open the map of that place.` }); return; }
    const look = spun.current || placing.look; buildings()?.remove('ghost'); setPlacing(null); saver.done().then(() => onPlaceAfar(around.at(x, z), m, look || null)).catch(console.error);
  };
  live.current.putAfar = putAfar;
  // several at once: where they stood and stand is kept, to undo
  const placed = useMemo(() => pins.filter((p) => planOf(p) && !p.id.startsWith('tmp-')), [pins, byId]), waiting = useRef(null), past = useRef({ list: [], at: 0 }), [trail, setTrail] = useState({ undo: false, redo: false });
  const told = () => setTrail({ undo: past.current.at > 0, redo: past.current.at < past.current.list.length });
  const keep = (ids, looks = null) => {
    const s = core.current, b = buildings(), by = new Map(pins.map((p) => [p.id, p])), before = [], after = [];
    for (const id of ids) { const q = b?.all.get(id), p = by.get(id); if (!q || !p) continue; const [x, y] = s.built.fromTable(q.x, q.z); before.push({ id, x: p.x, y: p.y, ...(looks ? { building_look: p.building_look || '' } : {}) }); after.push({ id, x: Math.max(0, Math.min(map.width || 800, x)), y: Math.max(0, Math.min(map.height || 600, y)), ...(looks ? { building_look: JSON.stringify(looks.get(id)) } : {}) }); }
    if (!after.length) return; const h = past.current; h.list = [...h.list.slice(0, h.at), { before, after }].slice(-40); h.at = h.list.length; told(); redrawn(); onPinsChange?.(after);
  };
  const forget = () => { past.current = { list: [], at: 0 }; told(); }; // some buildings belong to another map now: earlier moves can't be undone any more
  const flush = () => { const q = waiting.current; if (!q) return; clearTimeout(q.t); waiting.current = null; keep([...q.at.keys()], q.looks || null); };
  const flushNow = useRef(flush); flushNow.current = flush; useEffect(() => () => flushNow.current(), []);
  const startSeveral = (id) => { const first = [...new Set([chosen, id])].filter((q) => q && placed.some((p) => p.id === q)); choose(null); setTool('select'); setSeveral(true); setGroup(first); };
  const endSeveral = () => { flush(); setSeveral(false); setGroup([]); };
  const toggle = (id) => { flush(); setGroup((g) => (!id ? [] : g.includes(id) ? g.filter((q) => q !== id) : [...g, id])); };
  const lift = (id) => { flush(); if (group.includes(id)) return group; const g = [...group, id]; setGroup(g); return g; };
  // a small step, seen from where you look (saved once you stop)
  const nudge = (right, away, big) => {
    if (waiting.current?.looks) flush();
    const s = core.current, b = buildings(); if (!b || !group.length) return; const o = s.controls.target.clone().sub(s.camera.position), step = o.length() * (big ? 0.05 : 0.01), f = o.setY(0).normalize(), dx = (-f.z * right + f.x * away) * step, dz = (f.x * right + f.z * away) * step;
    const l = group.map((id) => b.all.get(id)).filter(Boolean), W = TABLE_WIDTH / 2, D = s.built.depth / 2; if (l.some((q) => Math.abs(q.x + dx) > W || Math.abs(q.z + dz) > D)) return;
    const at = waiting.current?.at || new Map(); l.forEach((q) => { const p = { x: q.x + dx, z: q.z + dz }; at.set(q.id, p); b.set(q.id, p); }); clearTimeout(waiting.current?.t); waiting.current = { at, t: setTimeout(() => flushNow.current(), 700) }; redrawn();
  };
  const turnAll = (deg, more = false) => { // about their shared middle, keeping their places towards each other · more: with the wheel, saved once it stops
    if (!more || !waiting.current?.looks) flush(); const s = core.current, b = buildings(), l = group.map((id) => b?.all.get(id)).filter(Boolean); if (!l.length) return; const mid = (k) => (Math.min(...l.map((q) => q[k])) + Math.max(...l.map((q) => q[k]))) / 2, [cx, cz] = waiting.current?.mid || [mid('x'), mid('z')], a = (deg * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), W = TABLE_WIDTH / 2, D = s.built.depth / 2, looks = new Map();
    for (const q of l) { const x = q.x - cx, z = q.z - cz, look2 = { ...parseLook(pins.find((p) => p.id === q.id)?.building_look), turn: (((q.look.turn + deg) % 360) + 360) % 360 }; for (const k of Object.keys(look2)) if (!look2[k]) delete look2[k]; looks.set(q.id, look2); b.set(q.id, { x: Math.max(-W, Math.min(W, cx + x * c - z * n)), z: Math.max(-D, Math.min(D, cz + x * n + z * c)), look: look2 }); }
    if (!more) { keep(l.map((q) => q.id), looks); return; } clearTimeout(waiting.current?.t); waiting.current = { at: new Map(l.map((q) => [q.id, q])), looks, mid: [cx, cz], t: setTimeout(() => flushNow.current(), 700) }; redrawn();
  };
  const stepMoves = (way) => { flush(); const h = past.current, q = h.list[way < 0 ? h.at - 1 : h.at]; if (!q) return; h.at += way; told(); onPinsChange?.(way < 0 ? q.before : q.after); };
  useSaver({ busy: () => !!(saving.current || kidSaving.current || waiting.current), flush: () => { saveNow.current(); saveKidNow.current(); flushNow.current(); } });
  const seeGroup = () => { const s = core.current, b = buildings(), l = group.map((id) => b?.all.get(id)).filter(Boolean); if (!l.length) return; if (l.length === 1) { s.visit(l[0].id); return; } const mid = (k) => (Math.min(...l.map((q) => q[k])) + Math.max(...l.map((q) => q[k]))) / 2, t = new THREE.Vector3(mid('x'), 0, mid('z')), far = Math.max(1.5, ...l.map((q) => Math.hypot(q.x - t.x, q.z - t.z))) * 3.6, o = s.camera.position.clone().sub(s.controls.target).setY(0).normalize(); if (!o.lengthSq()) o.set(0, 0, 1); s.go(t.clone().addScaledVector(o, far * 0.75).add(new THREE.Vector3(0, far * 0.66, 0)), t); };
  useEffect(() => {
    if (!several) return undefined; const key = (e) => {
      if (e.target?.closest?.('input:not([type="checkbox"]), textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"]')) return; const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
      if (mod && (k === 'z' || k === 'y')) { e.preventDefault(); e.stopPropagation(); stepMoves(k === 'y' || e.shiftKey ? 1 : -1); return; } if (mod && k === 'a') { e.preventDefault(); setGroup(placed.map((p) => p.id)); return; } if (mod || e.altKey) return;
      if (k === 'escape') { if (group.length) { flush(); setGroup([]); } else endSeveral(); return; } const go = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, 1], arrowdown: [0, -1] }[k]; if (go && group.length) { e.preventDefault(); nudge(...go, e.shiftKey); }
    }; window.addEventListener('keydown', key, true); return () => window.removeEventListener('keydown', key, true);
  });
  // the wheel over what is chosen: several, one building of a town, or one place
  const canSpin = () => !!(onPinsChange && !brush && !['walk', 'measure', 'roads', 'walls', 'travel'].includes(tool) && !(ring && (!ring.closed || ring.town)) && (several ? group.length : pin && plan && placeKind(plan) !== 'kingdom'));
  const isChosen = (id, kid) => !!id && (several ? group.includes(id) : id === chosen && (!kidPlan || kid === kidId));
  const spinChosen = (by) => { if (several) { turnAll(by, true); return; } const q = kidPlan ? kidSaving.current : saving.current, now = (kidPlan ? q?.id === kidId : q?.pin.id === pin.id) ? q.look : kidPlan ? kidLook : look; (kidPlan ? setKidLook : setLook)({ turn: turnBy(now.turn, by) }); };
  Object.assign(live.current, { canSpin, isChosen, spinChosen, chosen, pickKid, pickBoat, enter: (w) => { if (w.boat) { saveLook(); saveKid(); return !!onEnterBuilding && boarding.board(w.boat); } if (!w.door?.room) { onOpenMap?.(w.map.id); return !!onOpenMap; } saveLook(); return onEnterBuilding?.(w.map.id, { ...w.door, pin: w.id, deep: !!core.current?.walk?.under }) !== false && !!onEnterBuilding; }, choose, putDown, toggle, lift, moved: (ids, by) => keep(ids, by ? new Map(ids.map((id) => { const look = { ...parseLook(pins.find((p) => p.id === id)?.building_look) }; look.turn = turnBy(look.turn, by); for (const k of Object.keys(look)) if (!look[k]) delete look[k]; return [id, look]; })) : null), spin, addAll: (ids) => { flush(); setGroup((g) => [...new Set([...g, ...ids])]); }, startSeveral: onPinsChange && startSeveral });
  // ready-made houses, one after another
  const changeWay = (patch) => setWay((w) => { const n = { ...w, ...patch }; store('gol-map3d-houses', n); return n; });
  useEffect(() => { if (house) setPlacing({ map: shellMap(house), look: nextLook(house, way), house: true }); else setPlacing((q) => (q?.house ? null : q)); }, [house, way]);
  const unlay = async () => { const last = laid.current.pop(); setLaidN(laid.current.length); const p = await last; if (p) houses.remove([p]); };
  const pickTab = (t) => { setHouse(null); setRing(null); setBuildTab(t); };
  // a border, corner by corner
  const closeRing = () => { setRingAt(null); setRing((r) => (r?.pts.length > 2 ? { ...r, closed: true } : r)); };
  const corner = (e) => {
    const s = core.current, at = s.mapSpot(e); if (!at || !ring) return; if (!ring.realm && s.high()) { const p = s.built.onMap(...at); s.down(p.x, p.z, 420); return; }
    const near = (p, px) => { const [x, y] = s.onScreen(...p); return Math.hypot(x - e.clientX, y - e.clientY) < px; }; if (ring.pts.length > 2 && near(ring.pts[0], 14)) { closeRing(); return; } if (ring.pts.length && near(ring.pts[ring.pts.length - 1], 4)) return;
    setRing({ ...ring, pts: [...ring.pts, at], closed: false });
  };
  const inRing = useMemo(() => (ring?.pts.length > 2 ? (ring.realm ? pins.filter((p) => { const k = placeKind(planOf(p)); return k && k !== 'kingdom' && p.linked_map_id && pointInPolygon([p.x, p.y], ring.pts); }) : within(ring.pts, pins.filter((p) => !p.id.startsWith('tmp-')), maps)) : []), [ring, pins, maps]);
  const ringRound = () => { const spots = group.map((id) => pins.find((p) => p.id === id)).filter((p) => p && placeKind(planOf(p)) === 'floorplan').map((p) => { const f = footprint(planOf(p), p.building_look); return { x: p.x, y: p.y, r: (Math.hypot(f.width, f.depth) / 2 + 12) / metres }; }); if (!spots.length) return; flush(); setTool('build'); setBuildTab('border'); setRing({ pts: ringAround(spots), closed: true }); };
  const makePlace = async (v) => { const made = ring.realm ? await onRealm(v.name, ring.pts, inRing) : await houses.border({ ...v, ring: ring.pts, inside: inRing }); if (made) { forget(); setRing(null); setTool('select'); setChosen(made.id); } };
  useEffect(() => {
    if (!ring || ring.closed) return undefined; const cv = core.current?.renderer.domElement; if (cv) cv.style.cursor = 'crosshair';
    const key = (e) => { if (e.target?.closest?.('input, textarea, select')) return; if (e.key === 'Enter') { e.preventDefault(); closeRing(); } else if (e.key === 'Escape') setRing((r) => (r?.was ? { ...r, pts: r.was, was: null, closed: true, past: r.past.slice(0, -1) } : null)); else if (e.key === 'Backspace') { e.preventDefault(); setRing((r) => ({ ...r, pts: r.pts.slice(0, -1) })); } };
    window.addEventListener('keydown', key); return () => { window.removeEventListener('keydown', key); if (cv) cv.style.cursor = 'grab'; setRingAt(null); };
  }, [!!ring, ring?.closed]);
  live.current.corner = corner;
  // The corners of a closed border can be moved, whether it is a new one or that of a town that stands here.
  const stepped = (r, pts) => ({ ...r, pts, past: [...(r.past || []), { pts: r.pts, wall: r.wall }].slice(-80) });
  const moveCorner = (h, e, begun) => { const at = core.current?.mapSpot(e); if (!at) return null; setRing((r) => r && (begun ? { ...r, pts: r.pts.map((p, i) => (i === h.i ? at : p)) } : stepped(r, h.between ? [...r.pts.slice(0, h.i), at, ...r.pts.slice(h.i)] : r.pts.map((p, i) => (i === h.i ? at : p))))); setAtPoint(h.i); return h.i; };
  const dropCorner = (i) => { if (i === null || !ring || ring.pts.length < 4) return; setRing((r) => stepped(r, r.pts.filter((_, k) => k !== i))); setAtPoint(null); };
  const undoCorner = () => { setAtPoint(null); setRing((r) => (r?.past?.length ? { ...r, ...r.past[r.past.length - 1], past: r.past.slice(0, -1), closed: true, was: null } : r)); };
  // …of a town: { town: its pin, at: the spot of its own map that stands on that pin, wall, had: it has a border now, from: what that was, past, was: the line before it is drawn anew }
  const townRing = ring?.town && pin?.id === ring.town ? ring : null, [bordering, setBordering] = useState(false), wantsBorder = useRef(null);
  const townDoc = useMemo(() => (townRing && plan ? parseTownDoc(plan.canvas_data, plan.seed || plan.id) : null), [townRing?.town, plan?.canvas_data]); // eslint-disable-line react-hooks/exhaustive-deps
  const spotsFor = (at) => townSpots({ ...pin, building_look: JSON.stringify(look) }, at, metres), ringSpots = townRing && spotsFor(townRing.at);
  const lineOf = (r) => JSON.stringify([r.pts, r.wall?.kind ? r.wall : null]), borderChanged = !!townRing && (!townRing.had || lineOf(townRing) !== townRing.from);
  const midBorder = () => { if (!ring?.town || !(borderChanged || bordering)) return false; toast({ title: 'The border is not finished', description: 'Press Done to keep it, or Cancel to leave it as it was.' }); return true; };
  const roundIt = (doc) => { const own = worldPins.filter((p) => p.map_id === plan.id).map((p) => ({ pin: p, map: standsOn(p, byId) })).filter((q) => q.map && placeKind(q.map) === 'floorplan'); return borderRound(plan, doc, own, placeKind(plan)); };
  const openBorder = (fresh = false) => {
    const e = townEdge(plan), doc = parseTownDoc(plan.canvas_data, plan.seed || plan.id), old = !e && doc.ring, t = e || roundIt(doc), { out } = spotsFor(t.at); saveLook(); pickKid(null); setTool('select'); setAtPoint(null);
    const edge = old ? Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * Math.PI * 2 + 0.1; return [old.x + Math.cos(a) * old.rx, old.y + Math.sin(a) * old.ry]; }) : t.edge, r = { town: pin.id, at: t.at, wall: doc.wall?.kind ? doc.wall : old ? { kind: 'stone' } : null, pts: edge.map((p) => out(...p)), closed: true, past: [] };
    setRing({ ...r, had: !!e && !fresh, from: lineOf(r) }); if (core.current?.high?.()) core.current.visit(pin.id);
  };
  const giveBorder = async () => { // (one with nothing on its map shows houses that are not really there: they are made real first, or they would vanish)
    if (oldTown.onReal && !oldTown.drawn && !townEdge(plan)) { wantsBorder.current = { id: plan.id, was: plan.canvas_data }; if (!await oldTown.onReal()) wantsBorder.current = null; } else openBorder();
  };
  useEffect(() => { const w = wantsBorder.current; if (!w || !plan) return; if (plan.id !== w.id) { wantsBorder.current = null; return; } if (plan.canvas_data !== w.was) { wantsBorder.current = null; openBorder(true); } }, [plan?.id, plan?.canvas_data]); // eslint-disable-line react-hooks/exhaustive-deps
  const townAcross = townRing ? acrossOf(townRing.pts, metres) / (look.size || 1) : 0, wallTold = useRef(0);
  const setWall = (wall) => { const soon = Date.now() - wallTold.current < 900; wallTold.current = Date.now(); setRing((r) => r && { ...(soon ? r : stepped(r, r.pts)), wall }); };
  const endBorder = () => { setRing(null); setAtPoint(null); };
  const saveBorder = async () => {
    if (!townRing?.closed || !borderChanged || bordering || townAcross > MOST_M || townAcross < LEAST_M) return; setBordering(true); await saveLook();
    const done = await houses.reborder({ ...pin, building_look: JSON.stringify(look) }, plan, { ring: townRing.pts, at: townRing.at, wall: townRing.wall, joins: inRing }); setBordering(false); if (!done) return; if (inRing.length || done.grew) forget(); endBorder();
    toast({ title: `${pin.label || plan.name} has its border`, description: !done.kept ? 'Its map was cut out of a landmass and can’t grow, so the border stops at the edge of that map.' : inRing.length ? `${inRing.length === 1 ? 'One building belongs' : `${inRing.length} buildings belong`} to it now.` : 'Its own map shows the same one.' });
  };
  useSaver({ busy: () => bordering, flush: saveBorder });
  useEffect(() => { if (ring?.town && ring.town !== chosen && !bordering) endBorder(); }, [chosen, ring?.town]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!ring?.closed) return undefined; const key = (e) => {
      if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"]')) return; if (undoKey(e) < 0) { e.preventDefault(); e.stopPropagation(); undoCorner(); return; }
      if (e.key === 'Escape' && ring.town && !borderChanged && !typing(e)) endBorder();
    }; window.addEventListener('keydown', key, true); return () => window.removeEventListener('keydown', key, true);
  });
  // a road, point by point
  const streets = onWalls ? walls : onlyWays(roads), dotsAt = (at) => { const s = core.current, a = s.onScreen(...at), b = s.onScreen(at[0] + 1, at[1]); return Math.max(1e-3, Math.hypot(b[0] - a[0], b[1] - a[1])); }; // (how large a map unit looks there)
  const snapped = (at, skip = [], more = []) => snapRoad(streets, at, 13 / dotsAt(at), { skip, more: [...pins.map((p) => [p.x, p.y]), ...(seaWay ? around.spots : []), ...more] }) || at; // onto places and other roads: that is how roads are joined
  const seaWay = !onWalls && !act && roadKind === 'sea'; // (only a sea lane may leave the map)
  const roadSpot = (e) => { const at = core.current?.mapSpot(e, seaWay); if (!at) return null; if (act === 'ring') { const q = snapped(at); return [q[0], q[1], dotsAt(at)]; } return snapped(at, onto.current ? [onto.current] : [], road?.length > 2 ? [road[0]] : []); };
  const roadPoint = (e) => { const s = core.current, at = roadSpot(e); if (!at) { if (!seaWay && s.beyond(e)) sayRoad(onWalls ? 'Walls end where the map does' : 'Only a sea lane can leave this map', onWalls ? 'Open the map of the other land to build there.' : 'Choose “Sea lane” in the list on the right to draw across the open sea.'); return; } setAtPoint(null); if (road?.length > 2 && Math.hypot(at[0] - road[0][0], at[1] - road[0][1]) < 1e-9) { finishRoad([...road, [...road[0]]]); return; } /* (round, back to where it began) */ setRoad((r) => { if (!r) return r; const last = r[r.length - 1]; if (last) { const [x, y] = s.onScreen(...last); if (Math.hypot(x - e.clientX, y - e.clientY) < 4 || (last[0] === at[0] && last[1] === at[1])) return r; } return [...r, bending(at)]; }); };
  const sayRoad = (title, description, more = {}) => toast({ title, description, ...more });
  const roadAct = async (e) => {
    const at = roadSpot(e); if (!at) return;
    if (act === 'ring') { const r = ringDots / at[2]; setAct(null); setRingAt(null); try { const { road: made, joined, undo } = await onAddRoundabout([at[0], at[1]], r, roadHabits?.skin); setBent({ id: made.id, pts: pointsOf(made) }); sayRoad('Roundabout made', joined ? `${joined} road${joined === 1 ? ' now ends' : 's now end'} on it. Choose “Pave between roads” to fill its middle.` : 'Draw roads up to it to join them.', { action: <ToastAction altText="Undo" onClick={() => { setBent(null); undo().catch(console.error); }}>Undo</ToastAction> }); } catch (err) { console.error(err); sayRoad('The roundabout was not saved', 'Please try again.', { variant: 'destructive' }); } return; }
    const old = squareAt(at); if (old) { setSquare(old.id); setAct(null); return; } const dots = dotsAt(at), l = enclosed(streets, at, 8 / dots) || enclosed(streets, at, 20 / dots); if (!l) { sayRoad('Nothing encloses this spot', 'Click between roads that go all the way round it. Where one stops short, drag its end onto the next: they join by themselves.'); return; }
    setAct(null); try { const rec = await onAddRoad({ points: l, style: 'area', ...roadHabits?.skin }); setSquare(rec.id); } catch (err) { console.error(err); sayRoad('The square was not saved', 'Please try again.', { variant: 'destructive' }); }
  };
  const squareAt = (at) => roads.find((r) => isArea(r) && inPoly(at, pointsOf(r)));
  const endRoad = () => { setRoad(null); setRingAt(null); setAtPoint(null); onto.current = null; };
  const finishRoad = async (whole) => { const pts = Array.isArray(whole) ? whole : road, id = onto.current; if (!pts || pts.length < 2) return; if (id) { endRoad(); setBent({ id, pts: neatRoad(pts) }); await onUpdateRoad(id, { points: neatRoad(pts) }); return; } const made = { points: neatRoad(pts), style: onWalls ? 'wall' : roadStyle, ...(onWalls ? wallLook : canPave(roadStyle) ? roadHabits?.skin : null) }; setSaved(made); endRoad(); try { const r = await onAddRoad(made); if (r?.id) setBent((b) => b || (live.current.road ? null : { id: r.id, pts: made.points })); } catch (err) { console.error(err); setRoad((r) => r || pts); toast({ title: onWalls ? 'The wall was not saved' : 'The road was not saved', description: 'It is still here: press Finish to try again.', variant: 'destructive' }); } finally { setSaved(null); } }; // (its points stay in sight, to be put right)
  // a road that is there already: its points can be moved, and more of them put in
  const openRoad = (id) => { const r = mine.find((q) => q.id === id); endRoad(); setAct(null); setSquare(r && isArea(r) ? id : null); setBent(r && !isArea(r) ? { id, pts: readPoints(r.points) } : null); };
  const pickRoad = (e) => {
    const s = core.current; let best = null, near = 14; const far = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t); };
    const at = s.mapSpot(e, true); if (!at) return; const one = s.onScreen(...at), two = s.onScreen(at[0] + 1, at[1]), px = Math.max(1e-3, Math.hypot(two[0] - one[0], two[1] - one[1])); // (how large a map unit looks there)
    const half = (s.built.near.roadWide() / 2) * ((map.width || 800) / TABLE_WIDTH) * px;
    for (const r of streets) { const l = roadLine(readPoints(r.points), ROAD_STYLES[r.style]?.straight); for (let i = 1; i < l.length; i++) { const d = far(at, l[i - 1], l[i]) * px - half * (r.width || 1); if (d < near) { near = d; best = r.id; } } }
    openRoad(best || squareAt(at)?.id || null);
  };
  const setPoints = (change) => (road ? setRoad((r) => r && change(r)) : setBent((b) => b && { ...b, pts: change(b.pts) }));
  // h: a point, or the place between two where another can be pulled out · → which point it is from now on
  const movePoint = (h, e, begun) => {
    const spot = core.current?.mapSpot(e, seaWay); if (!spot) return null; const i = h.i, add = h.between && !begun, pts = live.current.bent?.pts || live.current.road, own = live.current.bent?.id || onto.current;
    if (!begun) knot.current = !h.between && own && roadHabits?.together !== false ? jointAt(streets.filter((r) => r.id !== own), pts[i]) : []; const at = snapped(spot, [own, ...knot.current.map((j) => j.id)].filter(Boolean));
    setPoints((p) => (add ? [...p.slice(0, i), pulledPoint(p, i, at, straightWay), ...p.slice(i)] : ringMoved(p, i, at))); if (bent) setBent((b) => b && { ...b, others: moveJoint(streets, knot.current, at) }); setAtPoint(i); return i;
  };
  const dropPoint = () => { const { bent: b } = live.current; if (b) { onUpdateRoad(b.id, { points: neatRoad(b.pts) }, false, (b.others || []).map((o) => ({ ...o, points: neatRoad(o.points) }))); setBent((q) => q && { id: q.id, pts: q.pts }); } };
  const bendRoad = (c, i, trying) => { if (!bent) return; const pts = curveRoad(bent.pts, c, i); setPoints(() => pts); if (!trying) onUpdateRoad(bent.id, { points: neatRoad(pts) }); };
  const curveNext = (c) => { nextCurve.set(c); if (road) setRoad((r) => r && curveRoad(r, c)); };
  const removePoint = (i) => { const pts = road || bent?.pts; if (i === null || !pts?.[i] || (bent && pts.length < 3)) return; const left = ringWithout(pts, i); setPoints(() => left); setAtPoint(null); if (bent) onUpdateRoad(bent.id, { points: neatRoad(left) }); };
  Object.assign(live.current, { road, bent, roadPoint, pickRoad, finishRoad, act, roadAct, roadSpot });
  // back and forth through what was done to the roads; while one is being drawn its last point goes first
  const roadsBack = roadHistory && (() => {
    const go = (way) => { const now = way < 0 ? roadHistory.undo() : roadHistory.redo(); if (!now) return; setAtPoint(null); setBent((b) => { const r = b && now.find((q) => q.id === b.id); return r ? { id: r.id, pts: readPoints(r.points) } : null; }); setSquare((id) => (now.some((r) => r.id === id) ? id : null)); };
    const point = () => setRoad((r) => r && r.slice(0, -1)); return road?.length ? { undo: point, redo: () => {}, canUndo: true, canRedo: false } : { undo: () => go(-1), redo: () => go(1), canUndo: roadHistory.canUndo, canRedo: roadHistory.canRedo };
  })();
  live.current.roadsBack = roadsBack;
  useEffect(() => {
    if (!laysLines(tool)) return undefined; const key = (e) => { const way = undoKey(e), h = live.current.roadsBack; if (!way || !h || document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"]')) return; e.preventDefault(); e.stopPropagation(); if (way < 0) h.undo(); else h.redo(); };
    window.addEventListener('keydown', key, true); return () => window.removeEventListener('keydown', key, true);
  }, [tool]);
  const onRoads = laysLines(tool) && (!!road || !!bent || !!act || !!square);
  useEffect(() => {
    if (!onRoads) return undefined;
    const key = (e) => { if (typing(e)) return; const { road: r } = live.current; if (e.key === 'Enter' && r) { e.preventDefault(); live.current.finishRoad(); } else if (e.key === 'Escape') { endRoad(); setBent(null); setAct(null); setSquare(null); } else if (r && e.key === 'Backspace' && !e.target.closest?.('[data-road-point]')) { e.preventDefault(); setRoad((q) => q && q.slice(0, -1)); } };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [onRoads]);
  useEffect(() => { if (bent && !mine.some((r) => r.id === bent.id)) { setBent(null); setAtPoint(null); } }, [mine, bent]); // (it was deleted, or belongs to another era)
  // roads change while the land stays as it is; the one being drawn or moved shows at once
  const roadsHere = useMemo(() => (around.on ? roads : lanesCut(roads, map)), [around.on, roads, map.width, map.height]); // eslint-disable-line react-hooks/exhaustive-deps -- without the open sea around it, sea lanes end at the edge of the map
  const laidSig = JSON.stringify([...roadsHere, ...around.lanes].map((r) => [r.id, r.points, r.width, r.style, r.surface, r.color])), laidOf = useRef(null), trying = onWalls ? '' : JSON.stringify([road, bent, roadKind, saved, road && roadHabits?.skin]);
  useEffect(() => { const s = core.current; if (!ready || !s?.built) return; s.built.near.holdRoads(tool === 'roads'); s.wake(); s.dirty = 4; }, [ready, tool === 'roads']); // while one works on them they stay in sight, however far off
  useEffect(() => {
    const s = core.current; if (!ready || !s?.built) return; if (onWalls) { if (laidOf.current?.built !== s.built || laidOf.current.sig !== laidSig || laidOf.current.now !== `${laidSig}|`) { laidOf.current = { built: s.built, now: `${laidSig}|`, sig: laidSig }; s.built.setRoads([...roadsHere, ...around.lanes], false); s.wake(); s.dirty = 4; } return; } const list = roadsHere.filter((r) => { const id = String(r.id).split('~')[0]; return id !== bent?.id && !(road && id === onto.current); }); const skin = canPave(roadKind) ? roadHabits?.skin : null; if (road?.length > 1) list.push({ ...(onto.current ? roads.find((r) => r.id === onto.current) : skin), points: road, style: roadKind });
    if (bent) { list.push({ ...roads.find((r) => r.id === bent.id), points: bent.pts }); for (const o of bent.others || []) { const k = list.findIndex((r) => r.id === o.id); if (k >= 0) list[k] = { ...list[k], points: o.points }; } for (const f of roads.some(isArea) ? followed(roads, list) : []) { const k = list.findIndex((r) => r.id === f.id); if (k >= 0) list[k] = { ...list[k], points: f.points }; } } // (squares show their new edges at once)
    if (saved) list.push(saved); list.push(...around.lanes); const now = `${laidSig}|${trying}`, first = laidOf.current?.built !== s.built; if (!first && laidOf.current.now === now) return; const settled = first || laidOf.current.sig !== laidSig; laidOf.current = { built: s.built, now, sig: laidSig }; s.built.setRoads(list, !settled); s.wake(); s.dirty = 4;
  }, [ready, laidSig, trying]); // eslint-disable-line react-hooks/exhaustive-deps
  // great walls and fences: the same for them
  const wallSig = JSON.stringify(walls.map((r) => [r.id, r.points, r.width, r.surface, r.color])), wallsOf = useRef(null), wallTry = onWalls ? JSON.stringify([road, bent, saved, road && wallLook]) : '';
  useEffect(() => { const s = core.current; if (!ready || !s?.built) return; s.built.near.holdWalls(onWalls); s.wake(); s.dirty = 4; }, [ready, onWalls]);
  useEffect(() => {
    const s = core.current; if (!ready || !s?.built) return; const now = `${wallSig}|${wallTry}`, first = wallsOf.current?.built !== s.built; if (!first && wallsOf.current.now === now) return; const list = onWalls ? walls.filter((r) => r.id !== bent?.id && !(road && r.id === onto.current)) : [...walls];
    if (onWalls) { if (road?.length > 1) list.push({ ...(onto.current ? walls.find((r) => r.id === onto.current) : wallLook), points: road, style: 'wall' }); if (bent) { list.push({ ...walls.find((r) => r.id === bent.id), points: bent.pts }); for (const o of bent.others || []) { const k = list.findIndex((r) => r.id === o.id); if (k >= 0) list[k] = { ...list[k], points: o.points }; } } if (saved) list.push(saved); }
    const settled = first || wallsOf.current.sig !== wallSig; wallsOf.current = { built: s.built, now, sig: wallSig }; s.built.setWalls(list, !settled); s.wake(); s.dirty = 4;
  }, [ready, wallSig, wallTry]); // eslint-disable-line react-hooks/exhaustive-deps
  const townWallNow = useMemo(() => (plan && isSettlement(plan) && !plan.drawing_missing ? parseTownDoc(plan.canvas_data, plan.id).wall || null : null), [plan?.id, plan?.canvas_data]); // eslint-disable-line react-hooks/exhaustive-deps
  // a town whose houses are only part of its drawing, or that has nothing on its map yet
  const oldTown = useMemo(() => {
    if (!houses?.real || !plan || !isSettlement(plan) || plan.drawing_missing) return {}; const doc = parseTownDoc(plan.canvas_data, plan.seed || plan.id), drawn = drawnHouses(doc).length, blank = !drawn && isBlank(doc, worldPins.filter((p) => p.map_id === plan.id));
    return drawn || blank ? { drawn, onReal: () => { saveLook(); return houses.real(plan, placeKind(plan), maps, core.current?.built?.near.buildings.sunkAt(pin?.id) ? look?.sea || 'auto' : null); } } : {};
  }, [plan?.id, plan?.canvas_data, worldPins, !!houses]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // the building being placed follows the pointer
    const b = buildings(), s = core.current; if (!placing || !b) return undefined; const t = (placing.house && s.ghostSpot) || s.controls.target, id = !placing.kid && placing.pin?.id;
    s.spots.set('pghost', new THREE.Vector3(t.x, s.built.near.heightHere(t.x, t.z), t.z)); if (!id && !placing.map.crystal) b.add('ghost', placing.map, t.x, t.z, placing.look || null, { ghost: true, inside: hold(placing.map) }); redrawn(); s.renderer.domElement.style.cursor = 'copy';
    const esc = (e) => { if (e.key === 'Escape') cancel(); else if (placing.house && e.key.toLowerCase() === 'r' && !typing(e)) changeWay({ anyTurn: false, turn: (way.turn + (e.shiftKey ? 345 : 15)) % 360 }); }; window.addEventListener('keydown', esc); return () => { window.removeEventListener('keydown', esc); s.spots.delete('pghost'); placeTags(); if (s.renderer) s.renderer.domElement.style.cursor = ''; };
  }, [placing, ready]);
  useEffect(() => { if (tool === 'build') onBuildOpen?.(); }, [tool, onBuildOpen]);
  // a building sent here from somewhere else, to be put down: click where it stands
  useEffect(() => { if (!ready || !putHere) return; setTool('build'); choose(null); setPlacing({ map: putHere, look: lookBefore?.(putHere) || null }); onPutHere?.(); }, [ready, putHere]);
  const cancel = () => { const s = core.current, b = buildings(), q = !placing?.kid && placing?.pin; if (q && s?.built) { const at = s.built.onMap(q.x, q.y); b.set(q.id, { x: at.x, z: at.z, ...(spun.current ? { look: parseLook(q.building_look) } : {}) }); } b?.remove('ghost'); if (s) s.ghostSpot = null; setPlacing(null); setHouse(null); redrawn(); };
  useEffect(() => { const b = buildings(); if (!b) return; pins.forEach((p) => { if (planOf(p) && !(p.id === chosen && saving.current)) b.set(p.id, { look: p.building_look }); }); if (chosen) b.set(chosen, { storey }); if (kidKey && !kidSaving.current) b.set(kidKey, { look: kidPin.building_look }); b.mark(ring?.town ? [] : several ? group : kidKey ? [chosen, kidKey] : chosen); if (waiting.current) waiting.current.at.forEach((q, id) => b.set(id, { x: q.x, z: q.z })); if (ring?.town) b.all.get(ring.town)?.band.forEach((m) => { m.visible = false; }); redrawn(); }, [ready, pins, worldPins, chosen, kidKey, storey, several, group, ring?.town]); // (while a border is changed its old line is hidden)
  const placeOf = (m) => { const here = pins.find((p) => p.linked_map_id === m.id), away = !here && worldPins.find((p) => p.linked_map_id === m.id && p.map_id !== map.id); return { here, where: away && maps.find((q) => q.id === away.map_id)?.name }; };

  const zoom = (k) => { const s = core.current; if (!s) return; if (k > 1 && s.built && s.canLeave() && s.camera.position.distanceTo(s.controls.target) * k > s.farthest()) { s.leave(); return; } const o = s.camera.position.clone().sub(s.controls.target); s.go(s.controls.target.clone().add(o.setLength(Math.max(s.controls.minDistance, Math.min(s.controls.maxDistance, o.length() * k)))), s.controls.target.clone()); };
  const north = () => { const s = core.current; if (!s) return; if (s.walk) { s.walk.north(); return; } const o = s.camera.position.clone().sub(s.controls.target); s.go(s.controls.target.clone().add(new THREE.Vector3(0, o.y, Math.hypot(o.x, o.z))), s.controls.target.clone()); };
  const round = 'flex h-9 w-9 items-center justify-center rounded-lg hover:bg-[hsl(var(--muted))]';
  if (failed) return <div className="flex h-full items-center justify-center p-8 text-center text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}><div>The 3D map can’t be shown on this device.<br /><button className="mt-3 underline" onClick={onFlat}>Open the 2D map</button></div></div>;

  return (
    <div className="absolute inset-0 select-none overflow-hidden" style={{ background: 'radial-gradient(ellipse at 50% 35%, hsl(var(--muted)), hsl(var(--background)) 85%)' }}>
      <div ref={mount} className="absolute inset-0" role="img" aria-label={`${map.name} in 3D`} />
      <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ opacity: ready ? 1 : 0 }}>
        {rulers.length > 0 && <svg className="absolute inset-0 h-full w-full">{rulers.map((r) => <g key={r.id} ref={(n) => { if (n) lines.current.set(r.id, n); else lines.current.delete(r.id); }} fill="none" strokeLinecap="round" strokeLinejoin="round"><path stroke="#1f2937" strokeOpacity={0.6} strokeWidth={r.pts.length === 1 ? 12 : r.thin ? 3 : 5} fill={r.closed ? 'rgba(253,224,71,0.16)' : 'none'} /><path stroke="#fde047" strokeWidth={r.pts.length === 1 ? 8 : r.thin ? 1.5 : 2.5} strokeDasharray={r.bare ? undefined : '6 5'} /></g>)}</svg>}
        {rulers.filter((r) => !r.bare).map((r) => { const text = rulerText(r, kmPerUnit, units); return (
          <span key={r.id} ref={(n) => { if (n) tags.current.set(`r${r.id}`, n); else tags.current.delete(`r${r.id}`); }} className="absolute left-0 top-0" style={{ visibility: 'hidden' }}>
            <span className="absolute bottom-1 left-2 flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-[13px] font-semibold" style={{ background: 'rgba(17,24,39,0.88)', color: '#fde047' }}>{text}
              {onRulers && !r.draft && <button onClick={() => measure.remove(r.id)} title="Delete this ruler" aria-label={`Delete this ruler${text ? ` (${text})` : ''}`} className="pointer-events-auto -mr-1 rounded-full px-1 leading-none hover:bg-white/20">✕</button>}</span>
          </span>); })}
        {handles.length > 0 && <RoadPoints handles={handles} tags={tags} chosen={atPoint} drawing={!!road} onChoose={setAtPoint} {...(ring ? { words: BORDER, onMove: moveCorner, onDrop: () => {}, onRemove: dropCorner } : { ...(onWalls && { words: WALL }), onMove: movePoint, onDrop: dropPoint, onRemove: removePoint })} onFinish={finishRoad} onWheel={(e) => core.current?.wheelOn(e.nativeEvent)} />}
        {tool !== 'walk' && around.tags(tags, laysLines(tool) || !!placing || !!ring || brushing(tool))}
        {labels.map((l) => (
          <span key={l.id} ref={(n) => { if (n) tags.current.set(`l${l.id}`, n); else tags.current.delete(`l${l.id}`); }} className="absolute left-0 top-0" style={{ visibility: 'hidden' }}>
            <span className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-semibold" style={{ fontSize: Math.max(12, Math.min(26, (l.size || 16) * 0.95)), fontFamily: l.font || 'Georgia, serif', fontStyle: l.italic ? 'italic' : 'normal', letterSpacing: `${l.spacing || 0}em`, color: l.color || '#1f2937', opacity: l.opacity ?? 1, textTransform: l.text_case === 'upper' ? 'uppercase' : undefined, textShadow: l.halo === false ? undefined : `0 0 4px ${l.halo_color || '#fff'}, 0 0 4px ${l.halo_color || '#fff'}, 0 0 7px ${l.halo_color || '#fff'}` }}>{l.text}</span>
          </span>
        ))}
        {shown.places && [...named, ...kidPins].map((p) => { const plan2 = planOf(p), kid = p.kind, name = p.name || p.label || byId.get(p.linked_map_id)?.name; return (
          <PlacePin key={p.id} ref={(n) => { if (n) tags.current.set(`p${p.id}`, n); else tags.current.delete(`p${p.id}`); }} pin={p} kind={kid || placeKind(plan2)} small={!!kid} name={name} chosen={several ? group.includes(p.id) : chosen === p.id || portal === p.id} still={!!placing || brushing(tool) || tool === 'measure'}
            title={tool === 'walk' ? `Walk to ${name}` : several ? name : tool === 'select' ? `Open ${name}` : `Go to ${name}`} onClick={(e) => pickPin(p, e)} onPointerDown={several && plan2 ? (e) => core.current?.pinDown(e.nativeEvent, p.id) : undefined} onWheel={(e) => core.current?.wheelOn(e.nativeEvent)} />); })}
        {placing && !placing.pin && !placing.house && <PlacePin key="ghost" ref={(n) => { if (n) tags.current.set('pghost', n); else tags.current.delete('pghost'); }} pin={{ id: 'ghost', symbol: placing.map.crystal ? 'crystal' : undefined }} kind={placeKind(placing.map)} name={placing.map.name} chosen still />}
      </div>
      {!ready && <div className="pointer-events-none absolute inset-0 flex items-center justify-center"><div className="rounded-2xl py-6" style={dockStyle}><LoadingTale label="Building the land…" /></div></div>}

      <div className="pointer-events-none absolute left-4 right-16 top-4 flex flex-wrap items-start gap-2 [&>*]:pointer-events-auto">
        <div className="relative">
          <button onClick={() => setLayersOpen((o) => !o)} aria-expanded={layersOpen} className="flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-medium" style={dockStyle}><Layers className="h-4 w-4" /> Layers</button>
          {layersOpen && (
            <div className="absolute left-0 top-11 z-10 max-h-[calc(100dvh-17rem)] w-56 space-y-1 overflow-y-auto rounded-xl p-3 text-xs" style={dockStyle}>
              {LAYERS.map(([k, label]) => <label key={k} className="flex cursor-pointer items-center gap-2 py-0.5"><input type="checkbox" checked={view[k]} onChange={(e) => setLayer(k, e.target.checked)} /> {label}</label>)}
              {view.wild && tool !== 'walk' && wildlife.kinds.length > 0 && <div className="border-t pt-2" style={{ borderColor: 'hsl(var(--border))' }}><p>Creatures that roam here</p>{wildlife.kinds.map((k) => <button key={k.id} type="button" onClick={() => { if (!wildlife.find(k.id)) toast({ title: `No place for ${k.name} on this map`, description: 'There is no dry land here of the kind it lives in. You can choose others on its species card, under 3D look, On land.' }); }} title={`Go to the nearest ${k.name}`} className="flex w-full items-center gap-2 rounded px-1 py-1 text-left hover:bg-black/10 dark:hover:bg-white/10"><PawPrint className="h-3.5 w-3.5 shrink-0" /><span className="min-w-0 flex-1 truncate">{k.name}</span><span className="opacity-70">Find</span></button>)}</div>}
              <label className="block border-t pt-2" style={{ borderColor: 'hsl(var(--border))' }}>Mountain height {height}×
                <input type="range" min="0.5" max="2.5" step="0.25" value={height} onChange={(e) => setHeight(Number(e.target.value))} className="mt-1 w-full" /></label>
              {onBeach && !floatHeight && <div className="border-t pt-2" style={{ borderColor: 'hsl(var(--border))' }}><BeachPicker value={beachKind} onChange={onBeach} /></div>}
              {world?.id && <button type="button" onClick={() => { setLayersOpen(false); setSeaOpen(true); }} className="flex w-full items-center gap-2 border-t pt-2 text-left hover:underline" style={{ borderColor: 'hsl(var(--border))' }}><Fish className="h-3.5 w-3.5" /> Sea life…</button>}
              <div className="border-t pt-2" style={{ borderColor: 'hsl(var(--border))' }}><DetailSetting /></div>
            </div>
          )}
        </div>
        {time.clock && <ClockChip world={world} {...time} className="flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-medium" style={dockStyle} panel={{ className: 'absolute left-0 top-11 z-40 max-h-[calc(100dvh-13rem)] w-[min(21rem,calc(100vw-2rem))] overflow-y-auto rounded-xl p-3 text-xs', style: dockStyle }}>
          <Tick on={yearly.seasons} onChange={(seasons) => keepYear((y) => ({ ...y, seasons }))}>Show the seasons on the land</Tick>
          <Tick on={yearly.days} onChange={(days) => keepYear((y) => ({ ...y, days }))}>Day and night from above too</Tick>
          <Tick on={yearly.falling && yearly.seasons} disabled={!yearly.seasons} onChange={(falling) => keepYear((y) => ({ ...y, falling }))}>Falling snow, leaves and rain on walks</Tick>
          {brushing(tool) && <p className="pl-5" style={{ color: 'hsl(var(--muted-foreground))' }}>The seasons wait while you shape or plant the land.</p>}
        </ClockChip>}
        {life.awake && !life.open && !placing && !several && !!life.keeper?.life?.people.length && <div className="flex gap-1"><button onClick={() => life.show(life.awake.id, life.awake.map)} className="flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-medium" style={dockStyle} title="Who lives here, their fields and animals"><Users className="h-4 w-4" /> Life in {pins.find((p) => p.id === life.awake.id)?.label || life.awake.map.name}{life.keeper.life.halt ? ' (paused)' : ''}</button>{time.clock?.on && <button type="button" onClick={() => life.keeper.pause(!life.keeper.life.halt)} aria-pressed={!!life.keeper.life.halt} aria-label={life.keeper.life.halt ? 'Let time go on in this town' : 'Pause time in this town'} title={life.keeper.life.halt ? 'Let time go on in this town' : 'Pause time in this town only'} className="flex h-9 w-9 items-center justify-center rounded-xl" style={dockStyle}>{life.keeper.life.halt ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}</button>}</div>}
        {onEdit && <button onClick={onEdit} className="flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-medium" style={dockStyle} title="Add places, borders, roads and names on the flat map"><Pencil className="h-4 w-4" /> Edit in 2D</button>}
        {onPinsChange && placed.length > 1 && (tool === 'select' || several) && <button onClick={() => (several ? endSeveral() : startSeveral(null))} aria-pressed={several} className="flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-medium" style={several ? { ...dockStyle, background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : dockStyle} title="Choose several buildings, towns or kingdoms and move them together"><BoxSelect className="h-4 w-4" /> Select several</button>}
      </div>
      <button onClick={north} title="Face north" aria-label="Face north" className="absolute right-4 top-4 h-11 w-11 rounded-full" style={dockStyle}>
        <span ref={needle} className="absolute inset-0 flex flex-col items-center justify-center text-[9px] font-bold leading-none"><span>N</span><span className="mt-0.5" style={{ borderLeft: '4px solid transparent', borderRight: '4px solid transparent', borderBottom: '11px solid #c0503c' }} /><span style={{ borderLeft: '4px solid transparent', borderRight: '4px solid transparent', borderTop: '7px solid currentColor', opacity: 0.4 }} /></span>
      </button>
      {tool !== 'walk' && <div className="absolute bottom-20 right-4 flex flex-col items-center rounded-xl p-1 sm:bottom-4" style={dockStyle}>
        <button onClick={() => zoom(0.5)} className={round} title="Zoom in" aria-label="Zoom in"><Plus className="h-4 w-4" /></button>
        <button onClick={() => zoom(2)} className={round} title="Zoom out" aria-label="Zoom out"><Minus className="h-4 w-4" /></button>
        <button onClick={() => { const s = core.current; if (s) s.go(...s.fit()); }} className={round} title="See the whole map" aria-label="See the whole map"><Maximize className="h-4 w-4" /></button>
        {around.on && <button onClick={around.seeAll} className={round} title="See all landmasses and the sea between them" aria-label="See all landmasses and the sea between them"><Globe2 className="h-4 w-4" /></button>}
      </div>}
      <div className="pointer-events-none absolute bottom-4 left-4 hidden space-y-2 md:block max-w-[calc(50%-13.5rem)]">
        {tool !== 'walk' && <p className="w-fit rounded-lg px-3 py-1.5 text-xs" style={dockStyle}>{several ? 'Drag a box to choose · drag a building to move them all · right-drag turns · W A S D moves' : ring?.closed ? 'Drag a corner or a small dot · drag to move the map' : ring ? 'Click corner by corner · Enter closes the border · drag to move the map' : placing?.house ? 'Click to place · scroll or R turns it · Esc stops · drag to move the map' : [...TOOLS, ...BRUSHES].find((t) => t.id === tool)?.hint}{placing && !placing.map.crystal ? `${placing.house ? '' : ' · scroll turns it'} · pinch, or ${/Mac/.test(navigator.platform || '') ? '⌘' : 'Ctrl'} + scroll, zooms` : several ? ' · scroll zooms, or turns what you are dragging' : ' · scroll zooms'}</p>}
        {bar && <div className="w-max rounded-lg px-3 py-1.5 text-xs" style={dockStyle}>{bar.label}<div className="mt-1 h-1.5 border-x-2 border-b-2 border-current" style={{ width: bar.px }} /></div>}
      </div>
      {tool === 'walk' && ready && outdoors.open && <Suspense fallback={null}><OutdoorDecor o={outdoors} home={whose} /></Suspense>}
      {tool === 'walk' && ready && !outdoors.open && (
        <div className="pointer-events-none absolute inset-x-4 bottom-24 z-10 flex flex-col items-center gap-2 [&>*]:pointer-events-auto">
          {door && !fishing.busy && <button onClick={() => { if (!live.current.enter(door)) core.current?.walk?.free(); }} className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold" style={{ ...dockStyle, background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>{door.boat ? <Ship className="h-4 w-4" /> : <DoorOpen className="h-4 w-4" />} {door.boat ? `Go aboard the ${door.name}` : doorTo ? `Go through to ${doorTo}` : `Go into ${door.name}`} <span className="opacity-70">(E)</span></button>}
          {gem && !door && !portal && <button onClick={() => setPortal(gem)} className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold" style={{ ...dockStyle, background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}><CrystalGlyph size={18} color={crystalColour(pins.find((p) => p.id === gem))} /> Use the crystal <span className="opacity-70">(E)</span></button>}
          {home && <button onClick={() => navigate(home.to)} title={`Back to the map table in ${home.name}`} className="flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-medium" style={dockStyle}><ArrowLeft className="h-3.5 w-3.5" /> Back to the map table</button>}
          {!fishing.busy && !fishing.got && !farming.here && <p className="hidden rounded-lg px-3 py-1.5 text-xs md:block" style={dockStyle}>{swimWords(water) || TOOLS.find((t) => t.id === 'walk').hint}</p>}
          <FishingBar f={fishing} keyed={!door || fishing.busy} onUse={() => core.current?.walk?.fish()} metric={units === 'km'} style={dockStyle} />
          {!fishing.busy && <FarmingBar f={farming} aside={!!life.open} style={dockStyle} />}
          {!fishing.busy && <SwimBar w={water} units={units} onRise={(k) => core.current?.walk?.rise(k)} style={dockStyle} />}
          <div className={fishing.busy || farming.doing ? 'hidden' : 'flex flex-wrap items-center justify-center gap-2'}>{outdoors.can && <button onClick={outdoors.start} disabled={outdoors.busy} title="Put furniture, plants, pictures and your own 3D models down here, as in the rooms" className="flex h-10 items-center gap-2 rounded-xl px-3 text-xs font-medium disabled:opacity-60" style={dockStyle}><Armchair className="h-4 w-4" /> Decorate</button>}<WalkAs as={as} home={whose} btn="flex h-10 items-center gap-2 rounded-xl px-3 text-xs font-medium" style={dockStyle} up /><CatchBag f={fishing} metric={units === 'km'} worldId={world?.id} btn="flex h-10 items-center gap-2 rounded-xl px-3 text-xs font-medium" style={dockStyle} />
          {near.length > 0 && <label className="flex h-10 items-center gap-2 rounded-xl px-3 text-xs" style={dockStyle}>Walk to<select value="" onChange={(e) => { core.current?.walk?.walkTo(e.target.value); e.target.blur(); }} className="h-7 max-w-52 rounded-md border px-1" style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))' }}><option value="">a place…</option>{near.map((n) => <option key={n.id} value={n.id}>{n.name} · {n.far < 1000 ? (units === 'km' ? `${Math.round(n.far / 5) * 5} m` : `${Math.round((n.far * 3.281) / 10) * 10} ft`) : `${+(n.far / (units === 'km' ? 1000 : 1609)).toFixed(1)} ${units === 'km' ? 'km' : 'mi'}`}</option>)}</select></label>}</div>
        </div>
      )}
      {placing && (
        <div role="status" className="absolute left-1/2 top-4 z-30 flex -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs" style={dockStyle}>
          <span>{placing.house ? <>Click to place: <b>{placing.map.name}</b></> : <>Click where <b>{placing.pin?.label || placing.map.name}</b> should stand</>}</span>
          <button onClick={() => { const t = core.current.controls.target; putDown(t.x, t.z); }} className="rounded-md border px-2 py-1 hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>Put it in the middle</button>
          <button onClick={cancel} className="rounded-md border px-2 py-1 hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>{placing.house ? 'Done' : 'Cancel'}</button>
        </div>
      )}
      {around.here && ready && tool !== 'walk' && !placing && !several && !ring && !laysLines(tool) && tool !== 'measure' && !brushing(tool) && !(pin && plan) && <AbroadBar here={around.here} style={dockStyle} onOpen={onPlaceAfar && ((spot) => saver.done().then(() => onPlaceAfar(spot)).catch(console.error))} onBack={() => { const s = core.current; s.go(...s.fit()); }} />}
      {portalPin && !placing && !several && <CrystalPanel name={nameOfPin(portalPin)} color={crystalColour(portalPin)} places={ways} walking={tool === 'walk'} onGo={teleport} onClose={() => setPortal(null)}
        {...(tool === 'walk' ? {} : { onWalk: () => { core.current.walkFrom = portal; setPortal(null); setTool('walk'); }, ...(planOf(portalPin) ? {} : { onMove: onPinChange && (() => { setPortal(null); setTool('build'); setPlacing({ map: LONE, pin: portalPin }); }), onEdit: () => onPin?.(portalPin) }) })} onColour={onPinChange && ((color) => onPinChange(portalPin, { color }))} />}
      {seaOpen && <Suspense fallback={null}><SeaLifeDialog world={world} onClose={() => setSeaOpen(false)} /></Suspense>}
      {flash > 0 && <div key={flash} className="gol-teleport pointer-events-none absolute inset-0 z-40" aria-hidden="true" />}
      <div ref={folkTags} className="pointer-events-none absolute inset-0 z-[5] overflow-hidden" aria-hidden="true" />
      <div ref={wildTag} className="pointer-events-none absolute left-0 top-0 z-[5] whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium shadow" style={{ display: 'none', background: 'hsl(var(--popover) / .88)', color: 'hsl(var(--popover-foreground))' }} aria-hidden="true" />
      <div ref={boatTag} className="pointer-events-none absolute left-0 top-0 z-[5] whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium shadow" style={{ display: 'none', background: 'hsl(var(--popover) / .92)', color: 'hsl(var(--popover-foreground))' }} aria-hidden="true" />
      {boarding.boat && boarding.pin && !placing && !several && !(pin && plan) && (tool === 'walk' || !['build', 'roads', 'walls', 'measure', 'travel'].includes(tool)) && !brushing(tool) && (() => { const q = boarding.boat, p = boarding.pin, s = q.key === 'hull' && houseShell(planOf(p)?.shell); return <BoatCard boat={q} at={p.label || planOf(p)?.name} own={!!s?.design} inside={boarding.inside} plans={plans} waiting={!houses || !onEnterBuilding || p.id.startsWith('tmp-')} className="absolute inset-x-2 bottom-24 z-20 max-h-[42vh] overflow-y-auto rounded-xl p-3 text-xs md:inset-x-auto md:bottom-auto md:left-4 md:top-16 md:max-h-[calc(100%-11rem)] md:w-72" style={dockStyle}
        onGo={(choice) => boarding.go(choice, q, p)} onOpen={(m) => onOpenMap?.(m.id)} onClose={boarding.close} onAt={tool === 'walk' ? null : () => { const [top, own] = q.id.split('/'); boarding.close(); choose(top); if (own) pickKid(own); }} />; })()}
      {wildlife.chosen && !life.open && !placing && !several && tool !== 'walk' && <div className="absolute bottom-20 left-1/2 z-10 flex max-w-[calc(100vw-8rem)] -translate-x-1/2 items-center gap-3 rounded-xl px-3 py-2 text-xs" style={dockStyle} role="status"><PawPrint className="h-4 w-4 shrink-0" /><span className="min-w-0"><b className="block truncate text-sm">{wildlife.chosen.kind.name}</b>{wildlife.chosen.together > 1 ? `One of ${wildlife.chosen.together} that live here` : 'Lives here alone'}</span><Link to={`/world/${world?.id || map.world_id}/lore/${wildlife.chosen.kind.card}`} className="shrink-0 rounded-lg border px-2.5 py-1.5 font-medium" style={{ borderColor: 'hsl(var(--border))' }}>Species card</Link>{ready && <button type="button" onClick={() => { if (wildlife.approach()) setTool('walk'); }} className="shrink-0 rounded-lg border px-2.5 py-1.5 font-medium" style={{ borderColor: 'hsl(var(--border))' }}>Walk there</button>}<button type="button" onClick={wildlife.close} aria-label="Close" className="shrink-0"><X className="h-4 w-4" /></button></div>}
      {life.open && !placing && !several && !(pin && plan) && !brushing(tool) && !['build', 'roads', 'walls', 'measure'].includes(tool) && <TownLifePanel t={life} name={pins.find((p) => p.id === life.open.id)?.label || life.open.map.name} clock={time.clock} worldId={world?.id} />}
      <div ref={boxEl} className="pointer-events-none absolute z-10 rounded-sm" style={{ display: 'none', border: '1.5px dashed #ffd166', background: 'rgba(255,209,102,0.16)' }} />
      {several && <BuildingGroup places={placed} nameOf={(p) => p.label || planOf(p)?.name || 'Place'} chosen={group} onToggle={toggle} onAll={() => { flush(); setGroup(placed.map((p) => p.id)); }} onNone={() => toggle(null)} onNudge={nudge} onTurn={turnAll} onVisit={seeGroup} onBorder={houses && pins.some((p) => group.includes(p.id) && placeKind(planOf(p)) === 'floorplan') ? ringRound : null} onRemove={houses && pins.some((p) => group.includes(p.id) && isHousePin(p)) ? () => { flush(); houses.remove(pins.filter((p) => group.includes(p.id) && isHousePin(p))); setGroup((g) => g.filter((q) => !isHousePin(pins.find((p) => p.id === q)))); } : null} onCrystals={(on) => onPinsChange?.(group.map((id) => ({ id, symbol: on ? 'crystal' : 'dot' })))} canUndo={trail.undo} canRedo={trail.redo} onUndo={() => stepMoves(-1)} onRedo={() => stepMoves(1)} onClose={endSeveral} />}
      {!placing && !several && tool !== 'walk' && kidPlan && <BuildingPanel pin={kidPin} map={kidPlan} size={ready && (() => { const q = buildings()?.trueSize(kidKey); return q && { ...q, storeys: [] }; })()} look={kidLook} kind={placeKind(kidPlan)} colours={coloursOf(kidPlan)} units={units} within={{ name: pin.label || plan.name, onBack: () => pickKid(null) }} onLook={setKidLook}
        onMove={() => { saveKid(); setTool('build'); setPlacing({ map: kidPlan, pin: kidPin, kid: true, look: { ...kidLook, turn: (kidLook.turn + look.turn) % 360, size: kidLook.size * look.size } }); }} onVisit={() => core.current?.visit(kidKey)} onOpen={() => { saveKid(); onOpenMap?.(kidPlan.id); }} onCard={kidPin.lore_entry_id ? () => onPin?.(kidPin) : null}
        onRemove={() => { if (isHousePin(kidPin)) { clearTimeout(kidSaving.current?.t); kidSaving.current = null; pickKid(null); houses.remove([kidPin]); } else onRemoveBuilding?.(kidPin); }} onPlan={async (full) => { saveKid(); await houses.toPlan({ ...kidPin, building_look: JSON.stringify(kidLook) }, undefined, full); }} onSaveHouse={houses && (() => houses.save(kidPlan, kidLook))} aboard={aboardCard(kidPin, kidPlan, kidKey, kidLook, saveKid, () => setKidDraft(null))} onAboard={craftDoor(kidPlan) ? () => { saveKid(); onEnterBuilding(kidPlan.id, { ...craftDoor(kidPlan), pin: kidKey }); } : null} onClose={() => choose(null)} />}
      {townRing && plan && <TownBorderEdit name={pin.label || plan.name} word={KIND_WORD[placeKind(plan)] || 'town'} ring={townRing} doc={{ ...townDoc, wall: townRing.wall, edge: townRing.pts.map((p) => ringSpots.into(...p)) }} across={townAcross} joining={inRing.length} metric={units === 'km'} busy={bordering} chosen={atPoint} changed={borderChanged}
        outside={townRing.closed ? worldPins.filter((p) => p.map_id === plan.id && standsOn(p, byId) && !pointInPolygon(ringSpots.out(p.x, p.y), townRing.pts)).length : 0} onWall={setWall} onBack={() => setRing((r) => ({ ...r, pts: r.pts.slice(0, -1) }))} onClose={closeRing} onUndo={undoCorner} onRemove={() => dropCorner(atPoint)} onCancel={endBorder} onSave={saveBorder}
        onRound={() => { setAtPoint(null); setRing((r) => ({ ...stepped(r, roundIt(townDoc).edge.map((p) => ringSpots.out(...p))), closed: true, was: null })); }} onAgain={() => { setAtPoint(null); setRing((r) => ({ ...(r.closed ? { ...stepped(r, []), was: r.pts } : { ...r, pts: [] }), closed: false })); }} />}
      {!placing && !several && !townRing && tool !== 'walk' && pin && plan && !kidPlan && <BuildingPanel pin={pin} map={plan} size={ready && buildings()?.trueSize(pin.id)} look={look} kind={placeKind(plan)} kmPerUnit={kmPerUnit} colours={coloursOf(plan)} storey={storey} units={units} onLook={setLook} onStorey={setStorey}
        onMove={() => { setTool('build'); setPlacing({ map: plan, pin }); }} crystal={isCrystal(pin)} onCrystal={(on) => onPinChange?.(pin, { symbol: on ? 'crystal' : 'dot' })} onTeleport={() => { setPortal(pin.id); setChosen(null); }} onVisit={() => core.current?.visit(pin.id)} onWalk={() => setTool('walk')} onLife={isSettlement(plan) && world?.id ? () => { life.show(pin.id, plan); choose(null); } : null} onOpen={() => { saveLook(); onOpenMap?.(plan.id); }} onCard={pin.lore_entry_id ? () => onPin?.(pin) : null}
        onRemove={() => { if (isHousePin(pin)) { clearTimeout(saving.current?.t); saving.current = null; choose(null); houses.remove([pin]); } else onRemoveBuilding?.(pin); }} onPlan={async (full) => { saveLook(); await houses.toPlan({ ...pin, building_look: JSON.stringify(look) }, undefined, full); }}
        aboard={aboardCard(pin, plan, pin.id, look, saveLook, () => setDraft(null))} onAboard={craftDoor(plan) ? () => { saveLook(); onEnterBuilding(plan.id, { ...craftDoor(plan), pin: pin.id }); } : null}
        onSaveHouse={houses && (() => houses.save(plan, look))} {...oldTown} onBorder={houses?.reborder && isSettlement(plan) && !plan.drawing_missing && !pin.id.startsWith('tmp-') ? giveBorder : null} wall={townWallNow} onWall={houses?.wall && isSettlement(plan) && !plan.drawing_missing && !pin.id.startsWith('tmp-') && (townEdge(plan) || (placeKind(plan) === 'city' && oldTown.onReal && !oldTown.drawn)) ? (w) => { saveLook(); return houses.wall(plan, w); } : null} bordered={!!townEdge(plan)} onUnborder={houses && townEdge(plan) ? async () => { saveLook(); if (await houses.unborder(pin, plan)) { forget(); choose(null); } } : null} onClose={() => choose(null)} />}
      {(!placing || placing.house) && !portalPin && !(pin && plan) && tool === 'build' && <BuildingList tab={buildTab} onTab={houses && pickTab}
        houses={<HousePicker chosen={house} onChoose={setHouse} way={way} onWay={changeWay} metric={units === 'km'} placed={laidN} onUndo={unlay} />}
        border={<BorderPanel ring={ring} across={ring ? acrossOf(ring.pts, metres) : 0} houses={inRing.length} metric={units === 'km'} onStart={() => setRing({ pts: [], closed: false })} onBack={() => setRing((r) => ({ ...r, pts: r.pts.slice(0, -1) }))} onClose={closeRing} onAgain={() => setRing({ pts: [], closed: false, realm: ring?.realm })} onRealm={onRealm && (() => setRing({ pts: [], closed: false, realm: true }))} onCancel={() => setRing(null)} onMake={makePlace} />}
        onCrystal={() => setPlacing({ map: LONE })} ownRoom={ownRoom} plans={plans} placeOf={placeOf} mapName={map.name} onChoose={(m) => setPlacing({ map: m, look: lookBefore?.(m) || null })} onShow={(p) => { choose(p.id); core.current?.visit(p.id); }} onCreate={onNewBuilding} onClose={() => setTool('pan')} />}
      {brushing(tool) && <LandBrushPanel follow={follow} onFollow={setFollow} inEra={!!eraPaint} kind={tool} tabs={BRUSHES} onKind={pickTool} brush={brushes[tool]} onBrush={setBrush} across={across} boreNow={boreNow} units={units} peakKm={peakKm} wild={wild} onClearTrees={() => changeTrees((e) => e.clearTrees())} biomeSet={biomeSet} state={saver.state} locked={locked} onUnlock={onBaseMap}
        onRecolour={onPaintRecolour && (async (biomeId, lookup, toColor) => { await saver.done(); await onPaintRecolour({ biomeId, lookup, toColor }); setReload((n) => n + 1); })}
        canUndo={steps.undo} canRedo={steps.redo} onUndo={() => back('undo')} onRedo={() => back('redo')} onMiddle={inMiddle} onClose={() => setTool('pan')} />}
      {tool === 'roads' && onAddRoad && <RoadDrawPanel draft={road} further={!!onto.current} style={roadStyle} onStyle={onRoadStyle} onStart={() => { setBent(null); setAtPoint(null); setRoad([]); }} onBack={() => setRoad((r) => r.slice(0, -1))} onFinish={finishRoad} onCancel={endRoad} open={bent?.id || null} onOpen={openRoad} way={bent?.pts || []} onBend={bendRoad} curve={nextCurve.shown} onCurve={curveNext} points={bent?.pts.length || 0} chosen={atPoint} onRemovePoint={() => removePoint(atPoint)}
        onFurther={() => { const b = bent; setBent(null); setAtPoint(null); onto.current = b.id; setRoad(b.pts); }} roads={roads} onUpdate={onUpdateRoad} onDelete={onDeleteRoad} onClose={() => setTool('pan')}
        act={act} onAct={onAddRoundabout ? (k) => { endRoad(); setBent(null); setSquare(null); setAct((a) => (a === k ? null : k)); } : null} ringDots={ringDots} onRingDots={setRingDots} ringWide={ringSize ? formatDistance(ringSize * 2 * kmPerUnit, units) : ''} square={square} habits={roadHabits} history={roadsBack} joined={bent && atPoint !== null && bent.pts[atPoint] ? jointAt(streets, bent.pts[atPoint]).filter((j) => j.id !== bent.id).length : 0} />}
      {onWalls && onAddRoad && <WallPanel draft={road} further={!!onto.current} look={wallLook} onLook={lookWall} onStart={() => { setBent(null); setAtPoint(null); setRoad([]); }} onBack={() => setRoad((r) => r.slice(0, -1))} onFinish={finishRoad} onCancel={endRoad} open={bent?.id || null} onOpen={openRoad} way={bent?.pts || []} onBend={bendRoad} curve={nextCurve.shown} onCurve={curveNext} points={bent?.pts.length || 0} chosen={atPoint} onRemovePoint={() => removePoint(atPoint)}
        onFurther={() => { const b = bent; setBent(null); setAtPoint(null); onto.current = b.id; setRoad(b.pts); }} walls={walls} onUpdate={onUpdateRoad} onDelete={onDeleteRoad} onClose={() => setTool('pan')} units={units} history={roadsBack} />}
      {tool === 'measure' && <MeasurePanel measure={measure} peakKm={peakKm} onPeak={onPeak} kmPerUnit={kmPerUnit} units={units} onClose={() => setTool('pan')} className="top-16" />}
      {!outdoors.open && <MapDock items={TOOLS.filter((t) => (t.id !== 'build' || onPlaceBuilding) && (t.id !== 'land' || onMapChange) && (!laysLines(t.id) || onAddRoad))} value={brushing(tool) ? 'land' : tool} onChange={(t) => pickTool(t === 'land' ? (brushing(tool) ? tool : load('gol-map3d-land', 'sculpt')) : t)} />}
    </div>
  );
}