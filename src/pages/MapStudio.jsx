import LoadingTale from '@/components/LoadingTale';
import { parseRulers } from '@/lib/rulers';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import TradeRoutesToggle from '@/components/map/TradeRoutesToggle';
import LandmassEraList from '@/components/map/LandmassEraList';
import EraPicker from '@/components/map/EraPicker';
import GlobeEraPanel from '@/components/map/GlobeEraPanel';
import MapStudioSettings from '@/components/map/MapStudioSettings';
import useMapSettings from '@/hooks/useMapSettings';
import useKept from '@/hooks/useKept';
import useWorldRoutes from '@/hooks/useWorldRoutes';
import { kmPerMapUnit } from '@/lib/mapScale';
import { resolveTheme, themeFor } from '@/lib/mapThemes';
import TerritoryPanel from '@/components/map/TerritoryPanel';
import RoadsPanel from '@/components/map/RoadsPanel';
import LabelsPanel from '@/components/map/LabelsPanel';
import CoastNames from '@/components/map/CoastNames';
import useCoastNames from '@/hooks/useCoastNames';
import useMapLabels from '@/hooks/useMapLabels';
import useRoadHabits from '@/hooks/useRoadHabits';
import { isArea } from '@/lib/roadPath';
import { enclosed, pointsOf } from '@/lib/roadLinks';
import { canPave } from '@/lib/roadSurface';
import { inPoly } from '@/lib/floorplanGeom';
import MapPictureDialog from '@/components/map/MapPictureDialog';
import useRoads, { parseList } from '@/hooks/useRoads';
import { getVehicleType, VEHICLE_ICONS, VEHICLE_SPEEDS } from '@/lib/tradeRoutes';
import { parseBorderStyle } from '@/components/map/TerritoryLayer';
import { territoryArea, pointInPolygon } from '@/lib/borderSnap';
import { parsePoints } from '@/lib/territoryTexture';
import useEras from '@/hooks/useEras';
import useEraMap from '@/hooks/useEraMap';
import useBiomes from '@/hooks/useBiomes';
import { recolourUniversePaint } from '@/lib/biomeRecolour';
import { paintImageCanvas } from '@/lib/paintMask';
import { useLocation, useParams, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import WorldMapCanvas from '@/components/WorldMapCanvas';
import TownMapCanvas from '@/components/TownMapCanvas';
import steadySave from '@/lib/steadySave';
import { saveAll, useSaver } from '@/lib/saveHub';
import SaveButton from '@/components/SaveButton';
import { plansSaved } from '@/hooks/usePlanSaver';
import FloorplanCanvas from '@/components/map/FloorplanCanvas';
import { parseRect } from '@/components/map/SubMapOverlays';
import NewFloorplanDialog from '@/components/map/NewFloorplanDialog';
import { emptyPlan, parsePlan, serializePlan } from '@/lib/floorplan';
import { newestDesign } from '@/hooks/useRoomDesign';
import { parseOffice } from '@/lib/room/design';
import { homePath, isPlanRoom, parseRef, universeOf } from '@/lib/room/officeRef';
import { homeOf } from '@/lib/room/homeOf';
import { hrefOf, linkOf, OUT } from '@/lib/doorLinks';
import { LorePinModal } from '@/components/LorePinModal';
import LorePinEditor from '@/components/LorePinEditor';
import LoreEntryEditor from '@/components/LoreEntryEditor';
import { Download, Globe2, Eye, Plane, Plus, MapPin, Move, Mountain, Bookmark, Library, Link2, Settings2, Paintbrush, MoreHorizontal, Maximize2, Minimize2, ImagePlus } from 'lucide-react';
import { saveMapToLibrary } from '@/lib/mapSnapshot';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/ThemeContext';
import { applyWorldTheme } from '@/lib/applyWorldTheme';
import GlobeView from '@/components/GlobeView';
import WorldExplorer from '@/components/map/WorldExplorer';
import Crossing from '@/components/map/Crossing';
import { northOf } from '@/lib/globeDive';
import NameDialog from '@/components/NameDialog';
import MapBreadcrumb from '@/components/map/MapBreadcrumb';
import SaveMapTemplateModal from '@/components/SaveMapTemplateModal';
import MapTemplateGallery from '@/components/MapTemplateGallery';
import GlobeMapAdder from '@/components/map/GlobeMapAdder';
import ReliefToggle from '@/components/map/ReliefToggle';
import MapGroup from '@/components/map/MapGroup';
import { mapKind, isSettlement, subMapKind, LOOSE_GROUP, TOP_GROUPS } from '@/lib/mapKinds';
import { landformById, landformState, LANDFORM_SIZE } from '@/lib/landforms';
import { renamePlace, isPlaceCard } from '@/lib/placeSync';
import PinCardChooser from '@/components/map/PinCardChooser';
import PortalChooser from '@/components/map/PortalChooser';
import { createPocketUniverse, pocketCard } from '@/lib/pocketUniverses';
import ModeToolBar from '@/components/map/ModeToolBar';
import FloatingIslandPanel from '@/components/map/FloatingIslandPanel';
import { beachOf } from '@/lib/beach';
import { isFloating, floatLevel, withFloatLevel, footprintOn, DEFAULT_FLOAT_LEVEL } from '@/lib/floatingIslands';
import { ROUTE_COLORS } from '@/components/map/RoadsPanel';
import { withTemplate } from '@/lib/loreTemplates';
import PlacePicker from '@/components/map/PlacePicker';
import { parsePolylines, serializePolylines } from '@/lib/rivers';
import { storedPaint } from '@/lib/paintFile';
import { buildSubMapTerrain } from '@/lib/subMapRegion';
import { loadMapTerrain } from '@/lib/loadMapTerrain';
import useRealms from '@/hooks/useRealms';
import { intoRealm, seatSpot } from '@/lib/realms';
import { parseLook } from '@/lib/landscape/planBuilding';
import { KINGDOM_AREA, KIND_WORD, followRect, insideOf, placeKind as standsAs } from '@/lib/landscape/places3d';
import Map3D from '@/components/map/Map3D';
import { isHousePin } from '@/lib/housePins';
import usePlaceBorders from '@/hooks/usePlaceBorders';
import MapDock from '@/components/map/MapDock';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { deleteEventSnapshots } from '@/lib/cosmicDates';
import { useWorldTradeRoutes, useGlobeTradeRoutes } from '@/hooks/useTradeRoutes';
import { fillLocationContinent } from '@/lib/locationContinent';
import { rootLandmass, createLocationCard, setLocationFields, adoptExistingCard, findLocationCardByName } from '@/lib/locationCards';
import useMapKeybinds, { useMapHotkeys } from '@/hooks/useMapKeybinds';
import { formatCombo } from '@/lib/mapKeybinds';
import { MODES as LAND_MODES, TOWN_MODES } from '@/components/map/landModes';
import { mapSaving } from '@/hooks/useMapSave';
import BackLink from '@/components/BackLink';
import { usePageLabel } from '@/lib/navHistory';
import { cardDates, eraFinder, pinDates, placeSpan } from '@/lib/cardEras';
import { propagateCardUpdate } from '@/lib/linkedLore';
import useLoreDateContext from '@/hooks/useLoreDateContext';
import { confirmDelete, confirmDialog, alertDialog } from '@/lib/dialogs';
import { ToastAction } from '@/components/ui/toast';

// what this browser remembered before these choices moved to the account
const wasOff = (id) => { try { return localStorage.getItem(`tradeRoutes:${id}`) === 'off' ? [id] : []; } catch { return []; } };
const wasView = () => { try { return localStorage.getItem('gol-map-view') || '3d'; } catch { return '3d'; } };
const STUDIO_MODES = [
  { id: 'continents', label: 'Landmasses', icon: Mountain },
  { id: 'globe', label: 'Globe', icon: Globe2 },
];

// where a building's door leads for someone walking in from outside, if that is somewhere far away
const farDoor = (map, door) => { if (!map || !door.id) return null; try { return linkOf(parsePlan(map.canvas_data, map.building_type).floors.flatMap((f) => f.walls.flatMap((w) => w.openings || [])).find((o) => o.id === door.id), OUT); } catch { return null; } };

// Coming through a linked door to a land, from a map that is already open: the page starts afresh, at that door
export default function MapStudioPage() {
  const { state, key } = useLocation(), came = useRef(''); if (state?.through !== undefined) came.current = key;
  return <MapStudio key={came.current} />;
}

function MapStudio() {
  // On a phone the list of maps starts narrow, so the map has the room.
  const [narrowed] = useState(() => { const c = document.documentElement.classList, on = window.innerWidth < 768 && !c.contains('rail-collapsed'); if (on) c.add('rail-collapsed'); return on; });
  useEffect(() => () => { if (narrowed) document.documentElement.classList.remove('rail-collapsed'); }, [narrowed]);
  const { id } = useParams();
  const [world, setWorld] = useState(null);
  const [universe, setUniverse] = useState(null);
  const [maps, setMaps] = useState([]);
  const [activeMap, setActiveMap] = useState(null);
  const [pins, setPins] = useState([]);
  const [studioMode, setStudioMode] = useState('continents');
  const [continentMode, setContinentMode] = useState('review');
  // 3D or flat for looking around (remembered); every editing mode works on the flat map.
  const [arriving, setArriving] = useState(() => { const q = new URLSearchParams(window.location.search); return q.get('walk') ? { on: q.get('map'), map: q.get('walk'), door: q.get('door'), pin: q.get('pin'), boat: q.get('boat'), by: !!q.get('by'), at: q.get('at')?.split(',').map(Number).filter(Number.isFinite) } : null; }); // out of a building's door, onto the 3D map
  const [putting, setPutting] = useState(() => new URLSearchParams(window.location.search).get('place') || ''); // a building sent here to be put on this map
  const [mapView, keepMapView] = useKept('map_view', wasView()), [viewNow, setReliefRaw] = useState(() => (arriving || putting ? '3d' : null)), reliefView = viewNow || mapView; // (until something here changes it, the way you last looked at maps)
  const setReliefView = useCallback((v, remember = false) => { setReliefRaw(v); if (remember) keepMapView(v); }, [keepMapView]);
  const aboard = !!universeOf(id), [fullMap, setFullMap] = useState(aboard); // aboard: the floorplan of a universe's own control room, which belongs to no planet
  const [globeMode, setGlobeMode] = useState('review');
  const [crossing, setCrossing] = useState(null), fromFlat = useRef(false); // on the way between the globe and a landmass (globeDive.js)
  const [oceanLevel, setOceanLevel] = useState(0.5);
  const [reliefScale, setReliefScale] = useState(20);
  const [showStudioSettings, setShowStudioSettings] = useState(false);
  const { units } = useMapSettings();
  const [transformMode, setTransformMode] = useState('move');
  const [selectedPin, setSelectedPin] = useState(null);
  const [showPinEditor, setShowPinEditor] = useState(false);
  const [pinEntry, setPinEntry] = useState(null);
  const [showEditor, setShowEditor] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [newFloorplan, setNewFloorplan] = useState(null); // { parentId, pin? } while naming a new floorplan
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);
  const mapAreaRef = useRef(null), pictureRef = useRef(null), [picture, setPicture] = useState(false); // downloading the map as a picture
  const saveToImages = async () => {
    try {
      await saveMapToLibrary(mapAreaRef.current, activeMap, world);
      toast({ title: 'Saved to your Images', description: 'Hang it in a room or add it to a board.' });
    } catch (err) {
      toast({ title: 'Could not save the map', description: err?.message || 'Please try again.', variant: 'destructive' });
    }
  };
  const [showTemplateGallery, setShowTemplateGallery] = useState(false);
  const [loading, setLoading] = useState(true);
  const [evolutionLevels, setEvolutionLevels] = useState([]);
  const [hiddenRoutes, setHiddenRoutes] = useState([]);
  const [routesOff, keepRoutesOff] = useKept('trade_routes_off', wasOff(id)), showTradeRoutes = !routesOff.includes(id);
  const toggleTradeRoutes = (on) => keepRoutesOff((l) => (on ? l.filter((x) => x !== id) : [...l.filter((x) => x !== id), id]));
  const [placeKind, setPlaceKind] = useState('pin'); // Elements mode: 'pin' or a landform id
  const [elementsTool, setElementsTool] = useState('place'); // Elements mode: 'place' or 'paint' (biomes)
  // Size new landforms are placed at (each can be resized in its panel).
  const [landformSize, setLandformSize] = useState(() => {
    try { const v = Number(localStorage.getItem('gol-landform-size')); return v >= LANDFORM_SIZE.min && v <= LANDFORM_SIZE.max ? v : 1; } catch { return 1; }
  });
  const changeLandformSize = (v) => { setLandformSize(v); try { localStorage.setItem('gol-landform-size', String(v)); } catch { /* not saved */ } };
  const [areaKind, setAreaKind] = useState(null); // sub-map type being placed by dragging an area
  const [eraId, setEraId] = useState(''); // '' = base map
  const [drawingBorder, setDrawingBorder] = useState(false);
  const [selectedTerritoryId, setSelectedTerritoryId] = useState(null);
  // Roads tab
  const [roadTool, setRoadTool] = useState('select'); // 'select' | 'draw' | 'pick'
  const [roadStyle, setRoadStyle] = useState('dirt');
  const [followTerrain, setFollowTerrain] = useState(true);
  const [selectedRoadId, setSelectedRoadId] = useState(null);
  const [pickingRouteId, setPickingRouteId] = useState(null);
  const [suggesting, setSuggesting] = useState(false);
  const [ignoredSuggestions, setIgnoredSuggestions] = useState([]);
  // Labels tab (flat maps) and the globe's Labels tool
  const [labelTool, setLabelTool] = useState('select'); // 'select' | 'add' | 'path'
  const [selectedLabelId, setSelectedLabelId] = useState(null);
  // Landmasses list in the sidebar can be folded away (remembered on this device).
  // Each group in the list of maps (Landmasses, Islands, Cities…) folds away; remembered on this device.
  const [groupsClosed, setGroupsClosed] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('mapstudio_groups_closed') || 'null');
      if (saved) return saved;
      return localStorage.getItem('mapstudio_landmasses_open') === '0' ? { landmass: true } : {};
    } catch { return {}; }
  });
  // Landmasses whose sub-maps are folded out (the open one's folds out by itself).
  const [expandedLands, setExpandedLands] = useState({});
  const toggleGroup = (key) => setGroupsClosed((prev) => {
    const next = { ...prev, [key]: !prev[key] };
    try { localStorage.setItem('mapstudio_groups_closed', JSON.stringify(next)); } catch { /* storage unavailable */ }
    return next;
  });
  const [snapBorders, setSnapBorders] = useState(true);
  const [subMapRequest, setSubMapRequest] = useState(null); // { nonce, area, more } for "sub-map from territory"
  const eras = useEras(world?.universe_id, id);
  const [eraRangeMap, setEraRangeMap] = useState(null); // landmass whose eras are being edited
  const eraMap = useEraMap(id, eraId, eras);
  const biomeSet = useBiomes(world?.universe_id);
  const timeline = eraMap.timeline;
  const eraName = eras.find(e => e.id === eraId)?.name || 'Base map (no era)';
  const eraLabel = (eid) => (eid ? eras.find(e => e.id === eid)?.name || 'an earlier era' : 'the Base map');
  const navigate = useNavigate();
  const { setThemeName, setCustomAccent } = useTheme();
  const themeApi = useTheme();

  const goBack = (fallback) => {
    navigate(fallback);
  };

  usePageLabel('Map Studio');
  useEffect(() => { loadData(); }, [id]);

  // The dates on each card (Founding Date, Fall Date and the like): they say in
  // which eras its pins show. Reloaded when a card is saved.
  const [cardEras, setCardEras] = useState({});
  const [cardErasRev, setCardErasRev] = useState(0);
  useEffect(() => {
    if (!id) return;
    let live = true;
    base44.entities.LoreEntry.filter({ world_id: id }).then((list) => {
      if (!live) return;
      const out = {};
      for (const e of list) {
        out[e.id] = { dates: cardDates(e), place: isPlaceCard(e) };
      }
      setCardEras(out);
    }).catch((err) => console.error(err));
    return () => { live = false; };
  }, [id, cardErasRev]);
  const chosenCard = selectedPin?.lore_entry_id || '', cardKnown = !chosenCard || !!cardEras[chosenCard];
  useEffect(() => { if (!cardKnown) setCardErasRev((r) => r + 1); }, [chosenCard]); // a card that was only just made
  const { resolve: resolveDates } = useLoreDateContext(world?.universe_id, id);

  // Every pin in the world, for the flat world map in the globe view.
  const [worldPins, setWorldPins] = useState([]);
  const [landSaving, setLandSaving] = useState(null); // the map whose land, shaped in 3D, is still being saved
  const [pinsKnown, setPinsKnown] = useState(false);
  const loadWorldPins = useCallback(() => base44.entities.MapPin.filter({ world_id: id }).then((l) => { setWorldPins(l); setPinsKnown(true); }).catch(err => console.error(err)), [id]);
  useEffect(() => { loadWorldPins(); }, [studioMode, loadWorldPins]);
  // Places that stand on no map: made but never put down, or taken off again. (Rooms inside a boat stand in it.)
  const [stood, setStood] = useKept('taken_off', {}, `gol-kept:taken_off:${id}`), openMapId = useRef(null); openMapId.current = activeMap?.id;
  const placedMaps = useMemo(() => new Set(worldPins.flatMap((p) => [p.linked_map_id, ...((p.building_look || '').includes('"aboard"') ? Object.values(parseLook(p.building_look).aboard || {}) : [])]).filter(Boolean)), [worldPins]);
  const isLoose = useCallback((m) => pinsKnown && !!standsAs(m) && !placedMaps.has(m.id), [pinsKnown, placedMaps]);
  const lookOf = (m) => { try { return !placedMaps.has(m.id) && stood[m.id]?.look ? JSON.parse(stood[m.id].look) : null; } catch { return null; } };

  const loadData = async () => {
    try {
      const w = await homeOf(id);
      setWorld(w);
      try { setHiddenRoutes(w.hidden_trade_routes ? JSON.parse(w.hidden_trade_routes) : []); } catch (e) { setHiddenRoutes([]); }
      const u = await base44.entities.Universe.get(w.universe_id);
      setUniverse(u);
      applyWorldTheme(themeApi, w, u);
      try {
        const lvls = await base44.entities.EvolutionLevel.filter({ universe_id: w.universe_id });
        setEvolutionLevels(lvls);
      } catch (e) {}
      await plansSaved(); // a floorplan changed from inside one of its rooms
      const m = await base44.entities.WorldMap.filter({ world_id: id });
      if (m.length > 0) {
        setMaps(m);
        // ?map=<id> (e.g. from a board) opens that map; otherwise the first landmass.
        const wanted = new URLSearchParams(window.location.search).get('map');
        const firstContinent = (wanted && m.find(map => map.id === wanted)) || m.find(map => map.scale_type === 'world' || map.scale_type === 'continent') || m[0];
        setActiveMap(firstContinent);
        loadPins(firstContinent.id);
      } else if (!aboard) {
        const newMap = await base44.entities.WorldMap.create({
          world_id: id, name: `${w.name} World Map`, scale_type: 'world',
          width: 800, height: 600, seed: Math.random().toString(36).substring(7),
        });
        setMaps([newMap]);
        setActiveMap(newMap);
      }
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  // Only the latest request counts: switching maps quickly must not let an
  // earlier, slower load put the previous map's pins back.
  const pinsReqRef = useRef(0);
  const loadPins = async (mapId) => {
    const req = ++pinsReqRef.current;
    try {
      const p = await base44.entities.MapPin.filter({ map_id: mapId });
      if (req === pinsReqRef.current) setPins(p);
    } catch (err) { console.error(err); }
  };

  // `extra` carries sculpted-terrain fields (heightmap file, grid size, sea level)
  // alongside the canvas data.
  // `mapId` names the map being saved, so a save that finishes after switching
  // maps still lands on the map it came from.
  // Saves a map's drawing (and any other fields). Resolves true once saved,
  // false if it failed (quiet: the caller shows its own message).
  const handleMapChange = useCallback(async (dataStr, extra = {}, mapId, { quiet = false } = {}) => {
    const targetId = mapId || activeMap?.id;
    if (!targetId) return false;
    // Optimistic update — reflect changes in local state immediately so the
    // globe view and template modal see the data without waiting for the API.
    const updates = { canvas_data: dataStr, ...extra };
    setActiveMap(prev => (prev?.id === targetId ? { ...prev, ...updates } : prev));
    setMaps(prev => prev.map(m => (m.id === targetId ? { ...m, ...updates } : m)));
    try {
      await base44.entities.WorldMap.update(targetId, updates);
      return true;
    } catch (err) {
      console.error(err);
      if (!quiet) toast({ title: 'Map not saved', description: 'Your latest changes could not be saved. Try Save & Sync again.', variant: 'destructive' });
      return false;
    }
  }, [activeMap?.id]);

  // Lore pins: ask which card the pin is for (new or existing) first.
  const [pendingPin, setPendingPin] = useState(null); // map position waiting for a card
  const handlePinPlace = async (pos) => {
    if (!activeMap) return;
    if (placeKind === 'pin') { setPendingPin({ ...pos, mapId: activeMap.id }); return; }
    if (placeKind === 'portal') { setPendingPortal({ ...pos, mapId: activeMap.id }); return; }
    try {
      // A landform gets its own location card (its biome is filled in from the map shortly after).
      const continent = rootLandmass(maps, activeMap.id);
      // A landform stamp: named after its type; scenery (hills, ponds…) gets no card.
      const landform = placeKind !== 'pin' ? landformById(placeKind) : null;
      const title = landform ? landform.name : 'New Pin';
      const card = landform && !landform.card ? null : await createLocationCard({
        worldId: id, universeId: world?.universe_id, title,
        fields: { ...(landform ? { Type: landform.name.split(' / ')[0] } : {}), Continent: continent?.name || '' },
      }).catch((err) => { console.error(err); return null; });
      const newPin = await base44.entities.MapPin.create({
        map_id: activeMap.id, world_id: id, x: pos.x, y: pos.y, label: title,
        ...(landform ? { landform: landform.id, ...(landformSize !== 1 ? { size: landformSize } : {}) } : {}),
        ...(card ? { lore_entry_id: card.id } : {}),
        // A pin placed while viewing an era is founded in that era.
        ...(eraId ? { founded_era_id: eraId } : {}),
      });
      setPins(prev => [...prev, newPin]);
      setSelectedPin(newPin);
      setShowPinEditor(true);
    } catch (err) { console.error(err); toast({ title: 'Pin not added', description: 'Please check your connection and try again.', variant: 'destructive' }); }
  };

  // Sculpt › Add landforms: scenery placed where the terrain suits it (no
  // lore cards; the last batch can be taken off again).
  const [lastSprinkle, setLastSprinkle] = useState(null);
  const handleSprinkleLandforms = async (list) => {
    if (!activeMap) return;
    try {
      const created = await base44.entities.MapPin.bulkCreate(list.map(l => ({
        map_id: activeMap.id, world_id: id, x: l.x, y: l.y, label: landformById(l.landform)?.name || l.landform, landform: l.landform,
      })));
      setPins(prev => [...prev, ...created]);
      setLastSprinkle({ mapId: activeMap.id, ids: created.map(p => p.id) });
      toast({ title: `Added ${created.length} landforms`, description: 'See them in Review or Elements. Remove them again from Add landforms.' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Could not add landforms', description: 'Please try again.', variant: 'destructive' });
    }
  };
  const handleUndoSprinkle = async () => {
    const ids = lastSprinkle?.ids || [];
    setLastSprinkle(null);
    await Promise.all(ids.map(pid => base44.entities.MapPin.delete(pid).catch(() => {})));
    setPins(prev => prev.filter(p => !ids.includes(p.id)));
    toast({ title: `Removed ${ids.length} landforms` });
  };

  // A portal pin: to an existing pocket universe or a new one. It links to the
  // pocket universe's lore card and opens its map.
  const [pendingPortal, setPendingPortal] = useState(null);
  const handlePlacePortal = async (choice) => {
    const pos = pendingPortal;
    setPendingPortal(null);
    if (!pos || pos.mapId !== activeMap?.id) return;
    try {
      const pocket = choice.world || (await createPocketUniverse({ universeId: world?.universe_id, name: choice.newName })).world;
      const card = await pocketCard(pocket);
      const newPin = await base44.entities.MapPin.create({
        map_id: activeMap.id, world_id: id, x: pos.x, y: pos.y, label: pocket.name,
        portal_to: pocket.id, lore_entry_id: card.id,
        ...(eraId ? { founded_era_id: eraId } : {}),
      });
      setPins(prev => [...prev, newPin]);
      setSelectedPin(newPin);
      setShowPinEditor(true);
      toast({ title: `Portal to ${pocket.name} placed`, description: `${pocket.name} now shows in this planet\u2019s Lore Library.` });
    } catch (err) {
      console.error(err);
      toast({ title: 'Could not place the portal', description: 'Please try again.', variant: 'destructive' });
    }
  };

  // The chooser picked a card (or none): make the card if new, then the pin.
  // A location card shares the pin's name and gets its continent, region and
  // biome from the map; any other card keeps its own name.
  const handlePlaceLorePin = async (choice, label) => {
    const pos = pendingPin;
    setPendingPin(null);
    if (!pos || pos.mapId !== activeMap?.id) return;
    try {
      let card = choice?.card || null;
      if (choice?.newCard) {
        const { title, category } = choice.newCard;
        card = category === 'location'
          ? await createLocationCard({ worldId: id, universeId: world?.universe_id, title, fields: { Continent: rootLandmass(maps, activeMap.id)?.name || '' } })
          : await base44.entities.LoreEntry.create({ world_id: id, universe_id: world?.universe_id, title, category, structured_fields: JSON.stringify(withTemplate(category, {})) });
      }
      const newPin = await base44.entities.MapPin.create({
        map_id: activeMap.id, world_id: id, x: pos.x, y: pos.y,
        label: card ? (isPlaceCard(card) ? card.title : label || card.title) : 'New Pin',
        ...(card ? { lore_entry_id: card.id } : {}),
        ...(eraId ? { founded_era_id: eraId } : {}),
      });
      setPins(prev => [...prev, newPin]);
      setSelectedPin(newPin);
      setShowPinEditor(true);
      if (card) syncPinLocation(newPin);
    } catch (err) {
      console.error(err);
      toast({ title: 'Could not add the pin', description: 'Please try again.', variant: 'destructive' });
    }
  };

  // Where a point on a map sits on the map above it: through the sub-map's
  // area on its parent, or (floorplans and the like) the pin that opens it.
  const pointOnParent = async (m, point) => {
    const rect = parseRect(m.parent_rect);
    if (rect && point) return [rect.x + (point[0] / (m.width || 800)) * rect.w, rect.y + (point[1] / (m.height || 600)) * rect.h];
    const opener = (await base44.entities.MapPin.filter({ map_id: m.parent_map_id, linked_map_id: m.id }).catch(() => []))[0];
    return opener ? [opener.x, opener.y] : null;
  };
  // The region (country or kingdom) a pin is in: the kingdom whose map it is
  // on (or inside), else the largest border around it on its landmass, in
  // this era. Pins on towns, cities and floorplans are traced up to where
  // those sit on the landmass.
  const regionOfPin = async (pin) => {
    let m = maps.find(x => x.id === pin.map_id), point = [pin.x, pin.y], kingdom = null, guard = 0;
    while (m && guard++ < 20) {
      if (mapKind(m) === 'kingdom') kingdom = m; // the outermost kingdom wins
      const parent = m.parent_map_id ? maps.find(x => x.id === m.parent_map_id) : null;
      if (!parent) break;
      point = await pointOnParent(m, point);
      m = parent;
    }
    if (kingdom) return kingdom.name;
    if (!m || !point) return '';
    let best = null, bestArea = -1;
    for (const t of eraMap.territories.filter(x => x.map_id === m.id)) {
      const pts = parsePoints(t.points);
      if (!t.name || pts.length < 3 || !pointInPolygon(point, pts)) continue;
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      const area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
      if (area > bestArea) { best = t; bestArea = area; }
    }
    return best ? best.name : '';
  };
  // The biome of the settlement or building a map belongs to: the Biome on
  // the card of the pin that opens it (or of the place above that).
  const inheritedBiome = async (mapId) => {
    let m = maps.find(x => x.id === mapId), guard = 0;
    while (m?.parent_map_id && guard++ < 10) {
      const opener = (await base44.entities.MapPin.filter({ map_id: m.parent_map_id, linked_map_id: m.id }).catch(() => []))[0];
      if (opener?.lore_entry_id) {
        try {
          const card = await base44.entities.LoreEntry.get(opener.lore_entry_id);
          const biome = JSON.parse(card.structured_fields || '{}').Biome;
          if (biome) return biome;
        } catch { /* keep looking */ }
      }
      m = maps.find(x => x.id === m.parent_map_id);
    }
    return '';
  };
  const realms = useRealms({ maps, setPins, setWorldPins });
  const biomeProbeRef = useRef(null);
  // Keep a location card's map details in step with its pin (on placing,
  // linking and moving). The biome follows from the map's paint on its own.
  const syncPinLocation = async (pin) => {
    if (!pin?.lore_entry_id || pin.portal_to) return;
    try {
      const card = await base44.entities.LoreEntry.get(pin.lore_entry_id);
      if (!isPlaceCard(card)) return;
      let fields = {};
      try { fields = JSON.parse(card.structured_fields || '{}'); } catch { /* ignore */ }
      const patch = { Continent: rootLandmass(maps, pin.map_id)?.name || fields.Continent || '' };
      const region = await regionOfPin(pin);
      // The biome: read from the map's terrain and paint where the pin is, or
      // (towns, cities, floorplans) the biome of the place they belong to.
      // Viewing an older era, only an empty Biome is filled.
      const pinMap = maps.find(m => m.id === pin.map_id);
      const onTerrain = pinMap && ['landmass', 'island', 'floating_island', 'kingdom'].includes(mapKind(pinMap));
      const biome = onTerrain && pin.map_id === activeMap?.id && biomeProbeRef.current
        ? biomeProbeRef.current(pin.x, pin.y) || ''
        : !onTerrain ? await inheritedBiome(pin.map_id) : '';
      if (biome && (biomeIsCurrentRef.current || !fields.Biome)) patch.Biome = biome;
      // Moved out of every border: clear a region the map had filled in.
      const mapRegions = new Set([...activeTerritories.map(t => t.name), ...maps.filter(m => mapKind(m) === 'kingdom').map(m => m.name)]);
      if (region) patch.Region = region;
      else if (fields.Region && mapRegions.has(fields.Region)) patch.Region = '';
      await setLocationFields(card.id, patch);
    } catch (err) { console.error(err); }
  };

  // Pins mode: clicking a pin opens its editor (its lore card opens from there,
  // or by clicking the pin in Review mode).
  const handlePinClick = (pin) => {
    setPinEntry(null);
    setSelectedPin(pin);
    setShowPinEditor(true);
  };

  // Review mode: a pin opens its lore entry, or steps into the map it links to.
  const handleReviewPinClick = (pin) => {
    if (pin.portal_to) { navigate(`/world/${pin.portal_to}/map`); return; } // go through the portal
    if (pin.lore_entry_id) {
      base44.entities.LoreEntry.get(pin.lore_entry_id).then(setPinEntry).catch(err => console.error(err));
    } else if (pin.linked_map_id) {
      handleOpenMap(pin.linked_map_id);
    }
  };

  // Show names changed by a card, pin or border rename (see lib/placeSync).
  const applyPlaceSync = (res) => {
    if (!res) return;
    if (res.pins.length) {
      const name = new Map(res.pins.map(p => [p.id, p.label]));
      const relabel = p => (name.has(p.id) ? { ...p, label: name.get(p.id) } : p);
      setPins(prev => prev.map(relabel));
      setWorldPins(prev => prev.map(relabel));
      setSelectedPin(prev => (prev ? relabel(prev) : prev));
    }
    if (res.borders.length) eraMap.reload();
    if (res.card) setPinEntry(prev => (prev?.id === res.card.id ? { ...prev, title: res.card.title } : prev));
  };
  // Reload pins and borders after a card was edited (its name may have changed).
  const refreshPlaces = async () => {
    try {
      if (activeMap?.id) {
        const fresh = await base44.entities.MapPin.filter({ map_id: activeMap.id });
        setPins(fresh);
        setSelectedPin(prev => (prev ? fresh.find(p => p.id === prev.id) || prev : prev));
      }
      if (studioMode === 'globe') setWorldPins(await base44.entities.MapPin.filter({ world_id: id }));
      eraMap.reload();
    } catch (err) { console.error(err); }
  };

  const handleUpdatePin = async (pinId, updates) => {
    try {
      // Renaming a pin to a place that already has a card links the pin to that
      // card (dropping the blank card it was given) instead of making a twin.
      // Otherwise its card is renamed too, unless the card has its own name.
      const before = pins.find(p => p.id === pinId);
      if (updates.label && before?.lore_entry_id && !before.portal_to && !('lore_entry_id' in updates) && updates.label !== before.label) {
        const existing = await adoptExistingCard({ worldId: id, currentId: before.lore_entry_id, newName: updates.label }).catch(() => null);
        if (existing) {
          updates = { ...updates, lore_entry_id: existing.id };
          const relink = p => p.lore_entry_id === before.lore_entry_id ? { ...p, lore_entry_id: existing.id } : p;
          setPins(prev => prev.map(relink));
          setWorldPins(prev => prev.map(relink));
          eraMap.reload();
        }
        else applyPlaceSync(await renamePlace(before.lore_entry_id, before.label, updates.label).catch(err => { console.error(err); return null; }));
      }
      await base44.entities.MapPin.update(pinId, updates);
      if (updates.lore_entry_id) {
        const pin = pins.find(p => p.id === pinId);
        syncPinLocation({ ...pin, ...updates, map_id: pin?.map_id || activeMap?.id });
      }
      setPins(prev => prev.map(p => p.id === pinId ? { ...p, ...updates } : p));
      setWorldPins(prev => prev.map(p => p.id === pinId ? { ...p, ...updates } : p));
      setSelectedPin(prev => prev?.id === pinId ? { ...prev, ...updates } : prev);
    } catch (err) { console.error(err); toast({ title: 'Pin not saved', description: 'Your changes to this pin could not be saved. Please try again.', variant: 'destructive' }); }
  };

  // A custom biome's colour changed (or it was deleted with its paint): recolour
  // or erase it on every planet, map and era of the universe.
  const handlePaintRecolour = async ({ biomeId, lookup, toColor, skipBaseMapId }) => {
    const out = await recolourUniversePaint({ universeId: world?.universe_id, biomeId, lookup, toColor, skipBaseMapId });
    if (out.maps.length) setMaps(prev => prev.map(m => { const u = out.maps.find(x => x.id === m.id); return u ? { ...m, canvas_data: u.canvas_data } : m; }));
    if (out.layers.length) eraMap.patchLayers(out.layers);
    return out;
  };

  // A town's or kingdom's area moves along with its pin (a kingdom with a border
  // drawn on this map stays where that border is). Returns how to put them back.
  const moveAreas = (list) => {
    const moved = list.flatMap((q) => {
      const pin = pins.find(p => p.id === q.id), map = pin && maps.find(m => m.id === pin.linked_map_id), kind = standsAs(map);
      if (!kind || kind === 'floorplan' || q.x === undefined || (kind === 'kingdom' && insideOf(map, pin, { territories: activeTerritories }).bordered)) return [];
      const parent_rect = followRect(map, pin, q, pin.map_id);
      return parent_rect && parent_rect !== map.parent_rect ? [{ id: map.id, parent_rect, was: map.parent_rect }] : [];
    });
    const put = (k) => { if (moved.length) setMaps(prev => prev.map(m => { const q = moved.find(v => v.id === m.id); return q ? { ...m, parent_rect: q[k] } : m; })); };
    put('parent_rect');
    return { save: () => Promise.all(moved.map(q => base44.entities.WorldMap.update(q.id, { parent_rect: q.parent_rect }))), steady: () => moved.forEach(q => steadySave('WorldMap', q.id, { parent_rect: q.parent_rect }, 'The area’s new place')), back: () => put('was') };
  };
  const handlePinMove = (pin, x, y) => {
    const areas = moveAreas([{ id: pin.id, x, y }]); areas.steady();
    setPins(prev => prev.map(p => p.id === pin.id ? { ...p, x, y } : p));
    steadySave('MapPin', pin.id, { x, y }, 'The pin’s new place');
    syncPinLocation({ ...pin, x, y }); realms.moved({ ...pin, x, y }, pin); // its region may have changed
  };

  // Deleting a pin deletes its location card too, unless another pin or a
  // kingdom border still uses it. Board cards and document links to it go with
  // it. Any other card (a character born here, a battle) is always kept.
  const handleDeletePin = async (pin) => {
    const kind = standsAs(maps.find(m => m.id === pin.linked_map_id)), building = !!kind;
    const name = pin.label || 'this pin';
    try {
      const card = pin.lore_entry_id ? await base44.entities.LoreEntry.get(pin.lore_entry_id).catch(() => null) : null;
      let shared = false;
      if (card) {
        const [samePins, sameBorders] = await Promise.all([
          base44.entities.MapPin.filter({ lore_entry_id: card.id }).catch(() => []),
          base44.entities.Territory.filter({ lore_entry_id: card.id }).catch(() => []),
        ]);
        shared = samePins.some(p => p.id !== pin.id) || sameBorders.length > 0;
      }
      const keepCard = card && (building || !isPlaceCard(card) || !!pin.portal_to), what = kind === 'floorplan' ? 'floorplan' : 'map'; // (taking a building off the map never costs its card)
      const ok = await confirmDialog(building ? { title: `Take “${name}” off the map?`, message: `Its ${what}${card ? ` and its lore card “${card.title}” are` : ' is'} kept. To put it back, find it in the list of maps at the left, marked “Not on a map”, or under Build on the 3D map.`, confirmLabel: 'Take it off' } : !card
        ? { title: `Delete the pin “${name}”?`, danger: true }
        : keepCard
          ? { title: `Delete the pin “${name}”?`, message: pin.portal_to ? `The pocket universe “${card.title}” is kept. If no other portal leads to it, it leaves this planet\u2019s Lore Library.` : `Its lore card “${card.title}” is kept: only location cards are deleted with their pin.`, danger: true }
        : shared
          ? { title: `Delete the pin “${name}”?`, message: `Its lore card “${card.title}” will be kept, because another pin or a kingdom border still uses it.`, danger: true }
          : { title: `Delete the pin “${name}” and its lore card?`, message: `The lore card “${card.title}” is deleted too, and removed from boards and documents. This can't be undone.`, danger: true });
      if (!ok) return;

      await base44.entities.MapPin.delete(pin.id);
      if (card && !shared && !keepCard) {
        await base44.entities.LoreEntry.delete(card.id);
        await Promise.all([
          base44.entities.TimelineBoardCard.deleteMany({ lore_entry_id: card.id }).catch(() => {}),
          base44.entities.DocumentLink.deleteMany({ target_id: card.id }).catch(() => {}),
          (card.category === 'event' || card.category === 'history')
            ? base44.entities.TimelineEvent.filter({ source_lore_entry_id: card.id })
              .then(evs => Promise.all(evs.map(ev => base44.entities.TimelineEvent.delete(ev.id).then(() => deleteEventSnapshots(ev.id))))).catch(() => {})
            : null,
        ]);
        setPinEntry(prev => (prev?.id === card.id ? null : prev));
      }
      setPins(prev => prev.filter(p => p.id !== pin.id));
      setWorldPins(prev => prev.filter(p => p.id !== pin.id));
      realms.left(pin);
      setShowPinEditor(false);
      setSelectedPin(null);
      if (building) {
        const { id: _i, created_date: _c, updated_date: _u, created_by: _b, ...was } = pin, map = maps.find(m => m.id === pin.linked_map_id);
        if (!worldPins.some(p => p.id !== pin.id && p.linked_map_id === map.id)) setStood((s) => Object.fromEntries([...Object.entries(s || {}).filter(([k]) => k !== map.id).slice(-39), [map.id, { ...((pin.building_look || '').length < 3000 && pin.building_look ? { look: pin.building_look } : {}), ...(card ? { card: card.id } : {}) }]])); // (how it looked, for when it is put down again)
        const back = async () => {
          try { const made = await base44.entities.MapPin.create(was); if (openMapId.current === made.map_id) setPins(prev => [...prev, made]); setWorldPins(prev => [...prev, made]); realms.joined(made, map); }
          catch (err) { console.error(err); toast({ title: 'It was not put back', description: 'Please try again, or put it down again with Build.', variant: 'destructive' }); }
        };
        const { dismiss } = toast({ duration: 20000, title: `Took “${name}” off the map`, description: `Its ${what} is kept, marked “Not on a map” in the list of maps.`, action: <ToastAction altText="Put it back where it stood" onClick={() => { dismiss(); back(); }}>Undo</ToastAction> });
      } else toast({ title: card && !shared && !keepCard ? `Deleted “${name}” and its lore card` : `Deleted “${name}”` });
    } catch (err) {
      console.error(err);
      toast({ title: 'Couldn’t delete the pin', description: err.message, variant: 'destructive' });
    }
  };

  const handleViewEntry = (entry) => { setPinEntry(entry); };

  const handleCreateNewEntry = () => {
    setShowPinEditor(false);
    setShowEditor(true);
  };

  const handleEditorSave = async (savedEntry) => {
    setShowEditor(false);
    setCardErasRev((r) => r + 1); // its dates may have changed
    // The card editor has already given its pins and borders its name; link
    // the selected pin if it was not linked yet, then show the new names.
    if (selectedPin && savedEntry && selectedPin.lore_entry_id !== savedEntry.id) {
      await handleUpdatePin(selectedPin.id, { lore_entry_id: savedEntry.id, label: savedEntry.title });
    }
    await refreshPlaces();
    if (savedEntry?.id) {
      try {
        const entry = await base44.entities.LoreEntry.get(savedEntry.id);
        setPinEntry(entry);
        setShowPinEditor(true);
      } catch (err) { console.error(err); }
    }
  };

  const handleUpdateContinent = async (mapId, updates) => {
    // In an era, globe moves are saved to that era's arrangement, not the base map
    if (eraId) {
      try { await eraMap.savePosition(mapId, updates); } catch (err) { console.error(err); toast({ title: 'Not saved', description: 'The land’s place in this era could not be saved. Please try again.', variant: 'destructive' }); }
      return;
    }
    setMaps(prev => prev.map(m => m.id === mapId ? { ...m, ...updates } : m));
    setActiveMap(prev => (prev?.id === mapId ? { ...prev, ...updates } : prev));
    await steadySave('WorldMap', mapId, updates, 'The land’s place on the globe');
  };

  // Globe delete only takes a continent off the globe — the map itself stays in
  // the Continents list, where it can be put back or deleted for good.
  const handleRemoveFromGlobe = async (continent) => {
    if (!continent) return;
    setMaps(prev => prev.map(m => m.id === continent.id ? { ...m, on_globe: false } : m));
    await steadySave('WorldMap', continent.id, { on_globe: false }, `Taking ${continent.name} off the globe`);
  };

  // Ticks from the globe's era panel: a landmass exists (or not) from this era on.
  const savePresence = async (map, set) => {
    const era_presence = Object.keys(set).length ? JSON.stringify(set) : '';
    setMaps(prev => prev.map(m => m.id === map.id ? { ...m, era_presence } : m));
    try { await base44.entities.WorldMap.update(map.id, { era_presence }); }
    catch (err) { console.error(err); toast({ title: 'Not saved', description: `Could not save which eras ${map.name} exists in.`, variant: 'destructive' }); }
  };
  const handleSetPresence = (map, era, present) => savePresence(map, { ...timeline.presence(map), [era]: present });
  const handleClearPresence = (map, era) => {
    const set = { ...timeline.presence(map) };
    delete set[era];
    savePresence(map, set);
  };

  const handleToggleOnGlobe = async (map) => {
    const next = map.on_globe === false;
    setMaps(prev => prev.map(m => m.id === map.id ? { ...m, on_globe: next } : m));
    await steadySave('WorldMap', map.id, { on_globe: next }, `Showing or hiding ${map.name} on the globe`);
  };

  // Something drawn on a map (a label, road, border…): ask, then delete it.
  const askDelete = async (kind, list, rid, go, message) => {
    const r = list.find(x => x.id === rid), called = r?.name || r?.text;
    if (await confirmDelete(called ? `the ${kind} “${called}”` : `this ${kind}`, message)) go();
  };
  // Every map inside a map: its kingdoms and cities, and the ones inside those.
  const mapsInside = (mapId, seen = new Set([mapId])) => maps.filter(m => m.parent_map_id === mapId && !seen.has(m.id))
    .flatMap(m => { seen.add(m.id); return [m, ...mapsInside(m.id, seen)]; });
  // Everything drawn on a map goes with it, and the pins that open it.
  const deleteMapRecords = async (map) => {
    const on = { map_id: map.id }, E = base44.entities;
    const lists = await Promise.all([
      ['MapPin', on], ['MapPin', { linked_map_id: map.id }], ['River', { continent_id: map.id }], ['Road', on], ['TradeRoute', on], ['Territory', on], ['MapLabel', on], ['MapEraLayer', on],
    ].map(async ([type, q]) => (await E[type].filter(q)).map(r => [type, r.id])));
    const all = new Map(lists.flat().map(([type, rid]) => [`${type}:${rid}`, [type, rid]]));
    await Promise.all([...all.values()].map(([type, rid]) => E[type].delete(rid)));
    await E.WorldMap.delete(map.id);
  };
  // Deleting the map record itself also removes it from the globe.
  const handleDeleteMap = async (map) => {
    if (!map) return;
    const inside = mapsInside(map.id), direct = inside.filter(m => m.parent_map_id === map.id);
    const left = maps.filter(m => m.id !== map.id && !inside.includes(m)), home = left.find(m => m.id === map.parent_map_id) || left.find(m => !m.parent_map_id && (m.scale_type === 'world' || m.scale_type === 'continent')) || null; // the map above it, or another landmass
    const n = inside.length, names = inside.slice(0, 6).map(m => m.name).join(', ') + (n > 6 ? ` and ${n - 6} more` : '');
    const answer = await confirmDialog({
      title: `Delete “${map.name}”?`, danger: true, confirmLabel: 'Delete',
      message: `Its pins, roads, borders, rivers and labels are deleted too${map.parent_map_id ? ', and so is the pin that opens it' : ''}. Lore cards stay in the library. This cannot be undone.${n ? `\n\n${n === 1 ? 'There is a map' : `There are ${n} maps`} inside it: ${names}.` : ''}`,
      ...(n ? { tick: {
        label: n === 1 ? `Delete ${inside[0].name} too` : `Delete the ${n} maps inside it too`,
        hint: `Unticked, ${n === 1 ? 'it is' : 'they are'} kept${home ? ` and moved to “${home.name}”` : ' and listed under “Not on a landmass”'}.`,
      } } : {}),
    });
    if (!answer) return;
    const gone = [map, ...(answer.ticked ? inside : [])], goneIds = new Set(gone.map(m => m.id));
    try {
      // kept maps move up to the place this one was in; their outline was drawn on this map
      const moved = answer.ticked ? [] : direct.map(m => ({ id: m.id, parent_map_id: home?.id || '', parent_rect: '' }));
      if (moved.length) await base44.entities.WorldMap.bulkUpdate(moved);
      for (const m of [...gone].reverse()) await deleteMapRecords(m);
      setPins(prev => prev.filter(p => !goneIds.has(p.linked_map_id)));
      const remaining = maps.filter(m => !goneIds.has(m.id)).map(m => { const v = moved.find(x => x.id === m.id); return v ? { ...m, ...v } : m; });
      setMaps(remaining);
      if (activeMap && goneIds.has(activeMap.id)) {
        const next = remaining.find(m => m.id === home?.id) || remaining.find(m => m.scale_type === 'world' || m.scale_type === 'continent') || remaining[0] || null;
        setActiveMap(next);
        if (next) loadPins(next.id); else setPins([]);
      } else if (moved.length) setActiveMap(prev => (prev ? remaining.find(m => m.id === prev.id) && { ...prev, ...(moved.find(x => x.id === prev.id) || {}) } : prev));
      if (moved.length && home) toast({ title: `Deleted “${map.name}”`, description: `${direct.slice(0, 3).map(m => m.name).join(', ')}${direct.length > 3 ? '…' : ''} now belong${direct.length === 1 ? 's' : ''} to “${home.name}”. Place ${direct.length === 1 ? 'it' : 'them'} there with Build on the 3D map.` });
    } catch (err) {
      console.error(err);
      toast({ title: 'Not everything was deleted', description: 'Reload the page to see what is left, then try again.', variant: 'destructive' });
    }
  };

  const handleDeleteTradeRoute = async (routeKey) => {
    if (!routeKey || hiddenRoutes.includes(routeKey)) return;
    const was = hiddenRoutes, next = [...was, routeKey];
    setHiddenRoutes(next);
    try {
      await base44.entities.World.update(id, { hidden_trade_routes: JSON.stringify(next) });
      toast({ title: 'Trade line hidden', description: 'Bring hidden lines back with “Show hidden” at the top.' });
    } catch (err) { console.error(err); setHiddenRoutes(was); toast({ title: 'Not saved', description: 'Please try again.', variant: 'destructive' }); }
  };
  const showHiddenRoutes = async () => {
    const was = hiddenRoutes;
    setHiddenRoutes([]);
    try { await base44.entities.World.update(id, { hidden_trade_routes: '[]' }); }
    catch (err) { console.error(err); setHiddenRoutes(was); toast({ title: 'Not saved', description: 'Please try again.', variant: 'destructive' }); }
  };

  const handleSelectContinent = (continent) => {
    setActiveMap(continent);
    loadPins(continent.id);
    setStudioMode('continents');
    setContinentMode('review');
  };

  const handleSelectMap = (map) => {
    setActiveMap(map);
    loadPins(map.id);
  };

  // In-app replacement for window.prompt: resolves with the name or null.
  const [namePrompt, setNamePrompt] = useState(null);
  const askName = (label, opts = {}) => new Promise((resolve) => setNamePrompt({ label, resolve, ...opts }));

  const handleRenameMap = async (map) => {
    const name = await askName('Rename map', { initialValue: map.name, submitLabel: 'Rename' });
    if (!name || name === map.name) return;
    setMaps(prev => prev.map(m => m.id === map.id ? { ...m, name } : m));
    if (activeMap?.id === map.id) setActiveMap(prev => ({ ...prev, name }));
    try {
      if (!(await steadySave('WorldMap', map.id, { name }, 'The new name'))) return;
      // Locations pinned to this map show its landmass name in their Continent field.
      const mapPins = await base44.entities.MapPin.filter({ map_id: map.id });
      await Promise.all(mapPins.filter(p => p.lore_entry_id).map(p => fillLocationContinent(p.lore_entry_id, map.id, id)));
    } catch (err) { console.error(err); }
  };
  const closeNamePrompt = (value) => { namePrompt?.resolve(value); setNamePrompt(null); };

  const handleCreateSubMap = async (pin) => {
    const name = await askName('Sub-map name (kingdom, town, region)');
    if (!name) return;
    try {
      const newMap = await base44.entities.WorldMap.create({
        world_id: id, name, scale_type: 'region', parent_map_id: activeMap.id,
        width: 800, height: 600, seed: Math.random().toString(36).substring(7),
      });
      setMaps(prev => [...prev, newMap]);
      await handleUpdatePin(pin.id, { linked_map_id: newMap.id, label: pin.label === 'New Pin' ? name : pin.label });
    } catch (err) { console.error(err); }
  };

  // Floorplans: building maps that belong to a place. Made from a pin (it
  // becomes the pin's sub-map) or from New Map (a pin goes in the middle of
  // the open map, to be moved in Elements › Place).
  // from: a control room to start from ('theme/look', or 'mine': this planet's own, which then lives in it) · template: a ready-made building ({ key, furnished })
  const newFloorplanMap = async ({ name, building_type, from, template, ship, vehicle, outer }, parentId) => {
    let fields = { building_type }, room = null; const own = `${world?.name || 'The'} Control Room`;
    if (from) { const m = await import('@/lib/room/controlPlan'); room = m.controlPlan({ design: from === 'mine' ? parseOffice(newestDesign('World', world)) : m.designOf(from), metric: units === 'km', name: from === 'mine' ? 'Control room' : 'Main room' }); fields = m.controlFields(room); }
    if (template) { const { shellPlan } = await import('@/lib/landscape/houseShells'), t = shellPlan(template.key, units === 'km', !!template.furnished); fields = { building_type: t.building_type, canvas_data: serializePlan(t.plan) }; }
    if (ship) { const { shipPlan } = await import('@/lib/shipPlans'); fields = { building_type, canvas_data: serializePlan(shipPlan({ ...ship, metric: units === 'km' }).plan) }; }
    if (vehicle) { const { vehiclePlan } = await import('@/lib/vehicles'); fields = { building_type, canvas_data: serializePlan(vehiclePlan({ ...vehicle, metric: units === 'km' }).plan) }; }
    if (outer) { const type = fields.building_type || building_type; fields.canvas_data = serializePlan({ ...(fields.canvas_data ? parsePlan(fields.canvas_data, type) : emptyPlan(type, units === 'km')), outer }); } // its shape outside, kept with the plan
    const made = await base44.entities.WorldMap.create({
      world_id: id, name: name || own, scale_type: 'interior', map_kind: 'floorplan',
      parent_map_id: parentId, width: 800, height: 600, on_globe: false,
      canvas_data: serializePlan(emptyPlan(building_type, units === 'km')), ...fields,
    });
    if (from === 'mine') { const { setOffice } = await import('@/lib/room/controlPlan'), office_room = await setOffice(id, { map_id: made.id, floor_id: room.floor_id, room_id: room.room_id, door: room.door, plan: 1 }).catch((err) => { console.error(err); toast({ title: 'Your control room hasn’t moved in', description: `${made.name} is made. Open its room and choose “Make this the planet’s control room”.`, variant: 'destructive' }); return null; }); if (office_room) setWorld((w) => ({ ...w, office_room })); }
    return made;
  };
  // Buildings, towns and kingdoms on the 3D map: each stands wherever a pin links to it.
  const createFloorplanMap = async (v) => {
    const kind = v.kind || 'floorplan';
    try {
      const m = kind === 'floorplan' ? await newFloorplanMap(v, activeMap.id) : await base44.entities.WorldMap.create({
        world_id: id, name: v.name, scale_type: kind === 'kingdom' ? 'region' : 'town', map_kind: kind, parent_map_id: activeMap.id,
        width: 800, height: 600, on_globe: false, seed: Math.random().toString(36).substring(7), ...(activeMap.map_theme ? { map_theme: activeMap.map_theme } : {}),
      });
      setMaps(prev => [...prev, m]); return m;
    }
    catch (err) { console.error(err); toast({ title: `${KIND_WORD[kind][0].toUpperCase()}${KIND_WORD[kind].slice(1)} not created`, description: 'Please try again.', variant: 'destructive' }); return null; }
  };
  // A new kingdom's own map is the land around where it is put: its hills, rivers and paint.
  const cutLand = async (area) => {
    const W = activeMap.width || 800, H = activeMap.height || 600, terrain = await loadMapTerrain(activeMap);
    const lines = (await base44.entities.River.filter({ continent_id: activeMap.id })).filter(r => !r.hidden).flatMap(r => parsePolylines(r.points).map(points => ({ color: r.color, points })));
    const { rivers, ...land } = await buildSubMapTerrain({ terrain, area, kind: 'region', W, H, seaLevel: terrain.seaLevel, lines, name: activeMap.name || 'map' });
    return { terrain, rivers, land };
  };
  const landForKingdom = async (map, { x, y }) => {
    const W = activeMap.width || 800, H = activeMap.height || 600, w = Math.min(KINGDOM_AREA.w, W), h = Math.min(KINGDOM_AREA.h, H);
    const area = { x: Math.max(0, Math.min(W - w, x - w / 2)), y: Math.max(0, Math.min(H - h, y - h / 2)), w, h }, { rivers, land } = await cutLand(area);
    const patch = { parent_rect: JSON.stringify(area), parent_map_id: activeMap.id, ...land };
    await base44.entities.WorldMap.update(map.id, patch);
    const made = { ...map, ...patch };
    await carryPaint(made, area, land); await carryRivers(made, rivers);
    setMaps(prev => prev.map(m => (m.id === map.id ? { ...m, ...made } : m)));
  };
  // A border drawn round a stretch of land in 3D: a kingdom. The land inside becomes its own map,
  // the border is one of this map's territories, and the towns in it stand on both maps.
  const makeKingdom = async (name, ring, inside) => {
    const W = activeMap.width || 800, H = activeMap.height || 600, n1 = (v) => Math.round(v * 100) / 100, a = territoryArea(ring, W, H), area = { x: n1(a.x), y: n1(a.y), w: n1(a.w), h: n1(a.h) }, made = [];
    let map = null, border = null, pin = null;
    try {
      const { terrain: t, rivers, land } = await cutLand(area);
      map = await base44.entities.WorldMap.create({
        world_id: id, name, scale_type: 'region', map_kind: 'kingdom', parent_map_id: activeMap.id, width: 800, height: 600, on_globe: false, parent_rect: JSON.stringify(area), ...land,
        focus_outline: JSON.stringify(ring.map(([x, y]) => [n1((x - area.x) * (800 / area.w)), n1((y - area.y) * (600 / area.h))])), ...(activeMap.map_theme ? { map_theme: activeMap.map_theme } : {}),
      });
      const towns = inside.map(({ id: _i, created_date: _c, updated_date: _u, created_by: _b, ...p }) => ({ ...p, map_id: map.id, ...intoRealm(map, p) }));
      for (let i = 0; i < towns.length; i += 200) made.push(...await base44.entities.MapPin.bulkCreate(towns.slice(i, i + 200)));
      border = await eraMap.addTerritory(activeMap.id, ring.map(p => p.map(n1))); await eraMap.updateTerritory(border.id, { name });
      const dry = (x, y) => !t.heightmap || t.heightmap[Math.min(t.rows - 1, Math.max(0, Math.round((y / H) * (t.rows - 1)))) * t.cols + Math.min(t.cols - 1, Math.max(0, Math.round((x / W) * (t.cols - 1))))] > t.seaLevel + 0.005;
      pin = await base44.entities.MapPin.create({ map_id: activeMap.id, world_id: id, ...seatSpot(ring, pins.filter(p => p.linked_map_id || isHousePin(p)), dry, 0.5 / (kmPerUnit || 1)), label: name, linked_map_id: map.id, ...(eraId ? { founded_era_id: eraId } : {}) });
      await carryPaint(map, area, land); await carryRivers(map, rivers).catch(err => { console.error(err); toast({ title: 'Rivers not copied', description: `${name} is made, but its rivers could not be carried into its own map.`, variant: 'destructive' }); });
      await ensureTerritoryCard({ ...border, name }).catch(err => console.error(err));
      setMaps(prev => [...prev, map]); setPins(prev => [...prev, pin]); setWorldPins(prev => [...prev, pin, ...made]);
      toast({ title: `${name} is on the map`, description: `The land inside its border is its own map now.${inside.length ? ` ${inside.length === 1 ? 'The place' : `The ${inside.length} places`} in it ${inside.length === 1 ? 'is' : 'are'} shown there too.` : ''}` });
      return pin;
    } catch (err) {
      console.error(err);
      await Promise.all([pin && base44.entities.MapPin.delete(pin.id), border && eraMap.deleteTerritory(border.id), ...made.map(p => base44.entities.MapPin.delete(p.id)), map && base44.entities.WorldMap.delete(map.id)].filter(Boolean)).catch(e => console.error(e));
      toast({ title: 'Kingdom not made', description: 'Everything is as it was. Please try again in a moment.', variant: 'destructive' }); return null;
    }
  };
  // host: the bordered town it was put down in (see placeAt), whose own map it then stands on
  const handlePlaceBuilding = async (map, { x, y }, host = null) => {
    try {
      if (map.crystal) { const pin = await base44.entities.MapPin.create({ map_id: activeMap.id, world_id: id, x, y, label: 'Crystal', symbol: 'crystal', ...(eraId ? { founded_era_id: eraId } : {}) }); setPins(prev => [...prev, pin]); setWorldPins(prev => [...prev, pin]); return pin; } // a teleportation crystal by itself
      const elsewhere = await base44.entities.MapPin.filter({ linked_map_id: map.id });
      const on = host?.map.id || activeMap.id; if (host) ({ x, y } = host);
      const once = !elsewhere.length && stood[map.id], card = once?.card ? await base44.entities.LoreEntry.get(once.card).catch(() => null) : null; // (as it stood before it was taken off)
      const pin = await base44.entities.MapPin.create({ map_id: on, world_id: id, x, y, label: map.name, linked_map_id: map.id, ...(once?.look ? { building_look: once.look } : {}), ...(card ? { lore_entry_id: card.id } : {}), ...(eraId ? { founded_era_id: eraId } : {}) });
      if (standsAs(map) === 'kingdom' && !elsewhere.length && !map.parent_rect && !map.heightmap_url && !map.canvas_data) {
        await landForKingdom(map, { x, y }).catch(err => { console.error(err); toast({ title: 'Land not copied', description: `${map.name} is on the map, but the land around it could not be copied into its own map.`, variant: 'destructive' }); });
      }
      if (!host) setPins(prev => [...prev, pin]); setWorldPins(prev => [...prev, pin]);
      realms.joined(pin, map);
      // its first place is where “back” from its own map leads
      if (!elsewhere.length && map.parent_map_id !== on) handleUpdateMapFields(map.id, { parent_map_id: on });
      return pin;
    } catch (err) { console.error(err); toast({ title: `${map.name} was not placed`, description: 'Please try again.', variant: 'destructive' }); return null; }
  };
  // From the 3D map of one land to somewhere past its edge: the map of the land there, or of a stretch of open sea, made now.
  //   spot: { on, x, y } or { lat, lng, clear: radians of sea about it } · map: what is to stand there, as it was turned in `look`
  const [afar, setAfar] = useState(null), going = useRef(false);
  const handlePlaceAfar = async (spot, map = null, look = null) => {
    if (going.current) return; going.current = true;
    try {
      let land = spot.on && maps.find((m) => m.id === spot.on), { x, y } = spot; const radius = world?.planet_radius_km > 0 ? world.planet_radius_km : 6371;
      if (!land) {
        const name = map ? `Sea of ${map.name}` : await askName('Name this stretch of sea', { submitLabel: 'Open it' }); if (!name) return;
        toast({ title: `Opening ${name}…`, description: 'This stretch of sea gets a map of its own, listed with your landmasses.' });
        land = await (await import('@/lib/openSea')).makeSea({ worldId: id, name, lat: spot.lat, lng: spot.lng, clear: spot.clear, radius, kingdom: !map || standsAs(map) === 'kingdom', theme: activeMap?.map_theme });
        setMaps((prev) => [...prev, land]); x = (land.width || 800) / 2; y = (land.height || 600) / 2;
      }
      const W = land.width || 800, H = land.height || 600, deep = (40 * H) / W, tx = (x / W - 0.5) * 40, tz = (y / H - 0.5) * deep, far = 14; // (as the 3D map counts: see TABLE_WIDTH)
      try { localStorage.setItem(`gol-map3d-view:${land.id}`, JSON.stringify({ p: [tx, far * 0.8, tz + far * 0.6], t: [tx, 0, tz] })); } catch { /* storage unavailable */ }
      setActiveMap(land); setShowPinEditor(false); setSelectedPin(null); setStudioMode('continents'); setContinentMode('review'); setReliefView('3d'); setPins([]); await loadPins(land.id); setAfar(map ? { on: land.id, map, x, y, look } : null);
    } catch (err) { console.error(err); toast({ title: 'That map did not open', description: 'Nothing was changed. Please try again in a moment.', variant: 'destructive' }); } finally { going.current = false; }
  };
  useEffect(() => { // (once that map is the open one)
    if (!afar || activeMap?.id !== afar.on) return; setAfar(null);
    handlePlaceBuilding(afar.map, { x: afar.x, y: afar.y }).then(async (pin) => { if (!pin) return; if (afar.look) await handleBuildingChange(pin, { building_look: typeof afar.look === 'string' ? afar.look : JSON.stringify(afar.look) }); toast({ title: `${afar.map.name} stands on ${activeMap.name}`, description: 'Zoom in to see it. You can move it with Select.' }); });
  }, [afar, activeMap?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // From the list of maps: opens the map it belongs on, ready to be put down with one click
  const handlePutOnMap = (map) => {
    const inside = new Set([map.id, ...mapsInside(map.id).map(m => m.id)]), kind = standsAs(map), fits = (m) => { if (!m || inside.has(m.id)) return false; const k = standsAs(m); return !k || k === 'kingdom' ? k !== kind : k !== 'floorplan' && kind === 'floorplan'; };
    const on = [activeMap, maps.find(m => m.id === map.parent_map_id), rootLandmass(maps, map.id), ...maps].find(fits); if (!on) { toast({ title: 'There is no land to put it on yet', description: 'Make a landmass first, with + beside Landmasses.' }); return; }
    if (on.id !== activeMap?.id) handleOpenMap(on.id); setStudioMode('continents'); if (isSettlement(on)) landMode('edit'); else { landMode('review'); setReliefView('3d'); } setPutting(map.id);
    toast({ title: `Click where “${map.name}” should stand`, description: `On ${on.name}. Scroll turns it, Escape leaves it off the map.` });
  };
  const handleBuildingChange = async (pin, patch) => {
    const put = (v) => { const f = prev => prev.map(p => (p.id === pin.id ? { ...p, ...v } : p)); setPins(f); setWorldPins(f); };
    const was = Object.fromEntries(Object.keys(patch).map(k => [k, pin[k]])), areas = moveAreas([{ id: pin.id, ...patch }]); put(patch);
    try {
      const back = await base44.entities.MapPin.update(pin.id, patch);
      if (patch.building_look && back && 'id' in back && back.building_look !== patch.building_look) throw new Error('building_look not kept (Publish needed?)');
      if ('x' in patch) { await areas.save(); syncPinLocation({ ...pin, ...patch }); realms.moved({ ...pin, ...patch }, pin); }
    } catch (err) { console.error(err); if ('x' in patch) { put(was); areas.back(); } toast({ title: 'The changes weren’t saved', description: patch.building_look ? 'If the app was updated recently, it may still need publishing.' : 'Please try again in a moment.', variant: 'destructive' }); }
  };
  // Several buildings moved (or turned) together: [{ id, x, y, building_look? }]. quiet: shown at once, and saved by a later call
  const handleBuildingsChange = async (list, { quiet = false } = {}) => {
    const was = list.map((q) => { const p = pins.find(x => x.id === q.id) || worldPins.find(x => x.id === q.id) || {}; return { id: q.id, ...Object.fromEntries(Object.keys(q).filter(k => k !== 'id').map(k => [k, p[k] ?? ''])) }; });
    const put = (l) => { const by = new Map(l.map(q => [q.id, q])), f = prev => prev.map(p => (by.has(p.id) ? { ...p, ...by.get(p.id) } : p)); setPins(f); setWorldPins(f); };
    if (quiet) { put(list); return; } const areas = moveAreas(list); put(list);
    try {
      await base44.entities.MapPin.bulkUpdate(list); await areas.save();
      list.forEach((q) => { const p = pins.find(x => x.id === q.id); if (p) { syncPinLocation({ ...p, ...q }); if (q.x !== undefined) realms.moved({ ...p, ...q }, p); } });
    } catch (err) { console.error(err); put(was); areas.back(); toast({ ...(list.some((q) => q.x !== undefined) ? { title: 'They weren’t moved', description: 'They are back where they stood. Please try again in a moment.' } : { title: 'That change wasn’t saved', description: 'It is back as it was. Please try again in a moment.' }), variant: 'destructive' }); }
  };
  const handleCreateFloorplan = async (v) => {
    const { name } = v;
    const req = newFloorplan;
    setNewFloorplan(null);
    const parentMap = maps.find(m => m.id === req?.parentId);
    if (!parentMap) return;
    try {
      const newMap = await newFloorplanMap(v, parentMap.id);
      if (req.pin) {
        await handleUpdatePin(req.pin.id, { linked_map_id: newMap.id, ...(req.pin.label === 'New Pin' ? { label: name } : {}) });
      } else {
        await base44.entities.MapPin.create({
          map_id: parentMap.id, world_id: id, label: name, linked_map_id: newMap.id,
          x: (parentMap.width || 800) / 2, y: (parentMap.height || 600) / 2,
        });
      }
      setMaps(prev => [...prev, newMap]);
      setActiveMap(newMap);
      loadPins(newMap.id);
      setShowPinEditor(false);
      setSelectedPin(null);
      setStudioMode('continents');
      setContinentMode('review');
    } catch (err) {
      console.error(err);
      toast({ title: 'Floorplan not created', description: 'Please try again.', variant: 'destructive' });
    }
  };
  const startNewFloorplan = () => {
    setShowMapPicker(false);
    if (!activeMap) { alertDialog({ title: 'Open a map first', message: 'A floorplan belongs to a place: open the landmass, kingdom, city or town it is on, then add the floorplan.' }); return; }
    const parentId = mapKind(activeMap) === 'floorplan' ? activeMap.parent_map_id : activeMap.id;
    setNewFloorplan({ parentId });
  };
  // Other fields of a map (not its drawing), saved straight away.
  const handleUpdateMapFields = async (mapId, patch) => {
    setMaps(prev => prev.map(m => (m.id === mapId ? { ...m, ...patch } : m)));
    setActiveMap(prev => (prev?.id === mapId ? { ...prev, ...patch } : prev));
    try { await base44.entities.WorldMap.update(mapId, patch); }
    catch (err) { console.error(err); toast({ title: 'Not saved', description: 'Please try again.', variant: 'destructive' }); }
  };

  // Rulers on a map: fn takes the map's list and gives the new one.
  const handleRulers = (mapId, fn) => {
    const m = mapsRef.current.find((x) => x.id === mapId); if (!m) return;
    const was = parseRulers(m.rulers), next = fn(was); if (next === was) return; const rulers = JSON.stringify(next);
    mapsRef.current = mapsRef.current.map((x) => (x.id === mapId ? { ...x, rulers } : x)); handleUpdateMapFields(mapId, { rulers });
  };

  const handleOpenMap = (mapId) => {
    const map = maps.find(m => m.id === mapId);
    if (!map) return;
    setActiveMap(map);
    loadPins(mapId);
    setShowPinEditor(false);
    setSelectedPin(null);
    setStudioMode('continents');
    setContinentMode('review');
  };

  // Deep zoom: step into a linked sub-map, back out to the parent, or create a
  // kingdom / town / hamlet at the spot being viewed.
  const handleEnterSubMap = (pin) => handleOpenMap(pin.linked_map_id);

  const handleZoomOutToParent = () => {
    if (activeMap?.parent_map_id) handleOpenMap(activeMap.parent_map_id);
  };

  const SUBMAP_LABELS = { region: 'Kingdom / region', city: 'City', town: 'Town', hamlet: 'Hamlet' };
  // Cuts the part of a landmass's paint under a sub-map's area into a new image
  // the size of the sub-map.
  const cropPaint = async (src, area, parentW, parentH, outW = 800, outH = 600) => {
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
      const full = paintImageCanvas(img, src, parentW, parentH); // old JPEG paint: black back to clear
      const c = document.createElement('canvas');
      c.width = outW; c.height = outH;
      const cctx = c.getContext('2d');
      cctx.imageSmoothingEnabled = false; // keep biome colours exact
      cctx.drawImage(full, area.x, area.y, area.w, area.h, 0, 0, outW, outH);
      return c.toDataURL('image/png');
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  };

  // The painted biomes under an area come along to the map cut from it: the base paint, and each era's layer.
  const carryPaint = async (newMap, area, terrain) => {
    const parentW = activeMap.width || 800, parentH = activeMap.height || 600;
    try {
      let basePaint = null;
      try { basePaint = activeMap.canvas_data ? JSON.parse(activeMap.canvas_data).paintData || null : null; } catch (e) { basePaint = null; }
      if (basePaint) {
        const paintData = await storedPaint(await cropPaint(basePaint, area, parentW, parentH), newMap.name);
        const canvas_data = JSON.stringify({ paintData, seaLevel: terrain.sea_level, cols: terrain.cols, rows: terrain.rows, seed: newMap.seed });
        await base44.entities.WorldMap.update(newMap.id, { canvas_data });
        newMap.canvas_data = canvas_data;
      }
      for (const layer of eraMap.layersFor(activeMap.id, 'paint')) {
        const dataUrl = await cropPaint(layer.image_url, area, parentW, parentH);
        await eraMap.saveLayer('paint', newMap.id, dataUrl, layer.era_id, layer.snapshot ? { snapshot: true } : {});
      }
    } catch (err) {
      console.error(err);
      toast({ title: 'Painting not copied', description: 'The sub-map was created, but the painted biomes could not be carried over.', variant: 'destructive' });
    }
  };
  // Rivers running through the chosen area carry over into the new map
  const carryRivers = async (newMap, rivers) => {
    if (!rivers.length) return;
    await base44.entities.River.bulkCreate(rivers.map((r, i) => ({
      world_id: id, universe_id: world?.universe_id, continent_id: newMap.id,
      name: `${newMap.name} River ${i + 1}`, kind: 'auto', points: serializePolylines([r.points]),
      color: r.color || '#8fe0ff', order_index: i, hidden: false,
    })));
  };

  const handleCreateSubMapAt = async ({ kind, x, y, area, rivers = [], suggestedName, focusPoly, ...terrain }) => {
    const name = await askName(`${SUBMAP_LABELS[kind]} name`, suggestedName ? { initialValue: suggestedName, submitLabel: 'Create' } : {});
    if (!name || !activeMap) return;
    const round = (n) => Math.round(n * 10) / 10;
    const newMap = await base44.entities.WorldMap.create({
      world_id: id, name, scale_type: kind === 'region' ? 'region' : 'town', map_kind: subMapKind(kind),
      parent_map_id: activeMap.id, width: 800, height: 600, on_globe: false,
      // Where it sits on the landmass, so towns can be drawn right onto it
      ...(area ? { parent_rect: JSON.stringify({ x: round(area.x), y: round(area.y), w: round(area.w), h: round(area.h) }) } : {}),
      seed: terrain.seed || Math.random().toString(36).substring(7),
      ...terrain,
      // A territory's sub-map keeps its outline (in the sub-map's units) so the land outside is faded.
      ...(focusPoly && area ? { focus_outline: JSON.stringify(focusPoly.map(([px, py]) => [round((px - area.x) * (800 / area.w)), round((py - area.y) * (600 / area.h))])) } : {}),
      ...(activeMap.map_theme ? { map_theme: activeMap.map_theme } : {}),
    });
    if (area && kind === 'region') await carryPaint(newMap, area, terrain);
    await carryRivers(newMap, rivers);
    // Places inside the territory come along to its sub-map.
    if (focusPoly && area) {
      // Links to towns inside come along; links to other kingdom-sized sub-maps
      // (or to maps that no longer exist) don't.
      const linkOk = (p) => {
        if (!p.linked_map_id) return true;
        const target = maps.find(m => m.id === p.linked_map_id);
        return !!target && target.scale_type !== 'region';
      };
      const inside = pins.filter(p => linkOk(p) && pointInPolygon([p.x, p.y], focusPoly));
      if (inside.length) {
        const copies = inside.map(({ id: _id, created_date: _c, updated_date: _u, created_by: _b, map_id: _m, x: px, y: py, ...rest }) => ({
          ...rest, map_id: newMap.id, world_id: id,
          x: round((px - area.x) * (800 / area.w)), y: round((py - area.y) * (600 / area.h)),
        }));
        try { await base44.entities.MapPin.bulkCreate(copies); }
        catch (err) { console.error(err); toast({ title: 'Places not copied', description: 'The sub-map was created, but its places could not be copied.', variant: 'destructive' }); }
      }
    }
    const pin = await base44.entities.MapPin.create({
      map_id: activeMap.id, world_id: id, x, y, label: name, linked_map_id: newMap.id,
    });
    setPins(prev => [...prev, pin]);
    setMaps(prev => [...prev, newMap]);
    setActiveMap(newMap);
    loadPins(newMap.id);
    setContinentMode('edit');
  };

  // Moves a map to another group (landmass <-> island, city <-> town <-> hamlet).
  const handleSetMapKind = async (map, kind) => {
    setMaps(prev => prev.map(m => (m.id === map.id ? { ...m, map_kind: kind } : m)));
    setActiveMap(prev => (prev?.id === map.id ? { ...prev, map_kind: kind } : prev));
    await steadySave('WorldMap', map.id, { map_kind: kind }, `The group ${map.name} is in`);
  };

  // A landmass or island dragged in the sidebar: dropped before `beforeId` in a
  // group (or at its end), which can also move it to that group.
  const handleDropMap = async (mapId, groupKey, beforeId) => {
    const dragged = maps.find(m => m.id === mapId);
    if (!dragged) return;
    const group = TOP_GROUPS.find(g => g.key === groupKey);
    const kind = group.kinds.includes(mapKind(dragged)) ? mapKind(dragged) : group.kinds[0];
    const list = continents.filter(m => m.id !== mapId && group.kinds.includes(mapKind(m)));
    const at = beforeId ? list.findIndex(m => m.id === beforeId) : -1;
    list.splice(at < 0 ? list.length : at, 0, { ...dragged, map_kind: kind });
    const patches = list.map((m, i) => ({ id: m.id, sort_order: (i + 1) * 10, ...(m.id === mapId ? { map_kind: kind } : {}) }))
      .filter(p => { const m = maps.find(x => x.id === p.id); return m.sort_order !== p.sort_order || (p.map_kind && m.map_kind !== p.map_kind); });
    if (!patches.length) return;
    const apply = m => { const p = patches.find(x => x.id === m.id); return p ? { ...m, ...p } : m; };
    setMaps(prev => prev.map(apply));
    setActiveMap(prev => (prev ? apply(prev) : prev));
    try { await Promise.all(patches.map(({ id: mid, ...rest }) => base44.entities.WorldMap.update(mid, rest))); }
    catch (err) { console.error(err); toast({ title: 'Order not saved', description: 'Please try again.', variant: 'destructive' }); }
  };

  const handleCreateContinent = async (kind = 'landmass') => {
    setShowMapPicker(false);
    const name = await askName(kind === 'island' ? 'New island name' : kind === 'floating_island' ? 'New floating island name' : 'New landmass name');
    if (!name) return;
    // A floating island starts small, hovering over the landmass open now.
    const under = kind === 'floating_island' ? (activeMap ? rootLandmass(maps, activeMap.id) : null) || continents.find(m => !isFloating(m)) : null;
    try {
      const newMap = await base44.entities.WorldMap.create({
        world_id: id, name, scale_type: 'world', map_kind: kind, width: 800, height: 600,
        seed: Math.random().toString(36).substring(7),
        ...(kind === 'floating_island' ? {
          globe_scale: Math.max(0.03, (under?.globe_scale ?? 0.5) * 0.08), // about a hundredth of its area
          globe_lat: under?.globe_lat ?? 0, globe_lng: under?.globe_lng ?? 0,
          float_levels: JSON.stringify({ '': DEFAULT_FLOAT_LEVEL }),
        } : {}),
      });
      setMaps(prev => [...prev, newMap]);
      setActiveMap(newMap);
      loadPins(newMap.id);
      setStudioMode('continents');
      setContinentMode('edit');
    } catch (err) { console.error(err); }
  };

  // Sub-maps are always cut from a landmass: open one and drag out the area.
  const startAreaSelect = (kind) => {
    setShowMapPicker(false);
    const onLand = activeMap && !['town', 'interior'].includes(activeMap.scale_type);
    const target = onLand ? activeMap : maps.find(m => m.scale_type === 'world' || m.scale_type === 'continent');
    if (!target) { alertDialog({ title: 'No landmass yet', message: 'Create a landmass first, then select an area of it for the sub-map.' }); return; }
    if (target.id !== activeMap?.id) { setActiveMap(target); loadPins(target.id); }
    setStudioMode('continents');
    setContinentMode('review');
    setReliefView('2d');
    setAreaKind(kind);
  };

  const handleSubMapsShifted = (list) => setMaps(prev => prev.map(m => list.find(x => x.id === m.id) || m));

  // Links pins that have no card yet to the card with the same title. A pin
  // someone has already linked is left alone, whatever its label says.
  const handleAutoLinkPins = async () => {
    if (!activeMap || pins.length === 0) return;
    try {
      const entries = await base44.entities.LoreEntry.filter({ world_id: id });
      const byTitle = new Map(entries.map(e => [(e.title || '').toLowerCase().trim(), e]));
      const free = pins.filter(p => !p.lore_entry_id && !p.portal_to), linked = pins.filter(p => p.lore_entry_id).length;
      const found = free.flatMap(p => { const e = p.label?.trim() && byTitle.get(p.label.toLowerCase().trim()); return e ? [{ id: p.id, lore_entry_id: e.id, label: e.title }] : []; });
      if (found.length) {
        await base44.entities.MapPin.bulkUpdate(found);
        const put = prev => prev.map(p => { const v = found.find(x => x.id === p.id); return v ? { ...p, ...v } : p; });
        setPins(put); setWorldPins(put);
      }
      toast({
        title: found.length ? `Linked ${found.length} pin${found.length === 1 ? '' : 's'}` : 'No pins to link',
        description: [linked && `${linked} already had a card and ${linked === 1 ? 'was' : 'were'} left alone.`, free.length > found.length && `${free.length - found.length} had no card with the same title.`].filter(Boolean).join(' ') || undefined,
      });
    } catch (err) { console.error(err); toast({ title: 'Pins not linked', description: 'Please try again.', variant: 'destructive' }); }
  };

  // Puts a template's land and paint on the open map (true once it has).
  const putLand = async (map, updates) => {
    await mapSaving(map.id);
    await base44.entities.WorldMap.update(map.id, updates);
    const updated = { ...map, ...updates };
    setMaps(prev => prev.map(m => m.id === map.id ? updated : m));
    // Take the map away for a moment so the canvas loads the new land.
    setActiveMap(null);
    setTimeout(() => setActiveMap(updated), 0);
  };
  const handleApplyTemplate = async (template) => {
    if (!activeMap) return false;
    let map = activeMap; const flat = (m) => ['town', 'interior'].includes(m.scale_type);
    if (flat(template) !== flat(map)) { alertDialog({ title: 'This template is for another kind of map', message: flat(template) ? 'It is a town map. Open a town first, then use it there.' : 'It is a landscape. Open a landmass or kingdom first, then use it there.' }); return false; }
    if (!(await confirmDialog({ title: `Replace “${map.name}” with this template?`, message: `Its ${flat(map) ? 'streets and houses' : 'land and painting'} will be replaced by “${template.name}”. Pins, borders and roads stay where they are.`, confirmLabel: 'Replace it', danger: true }))) return false;
    try {
      // A stroke still being saved goes first, so it can't land on the template and Undo brings it back too.
      await mapSaving(map.id);
      map = { ...map, ...(await base44.entities.WorldMap.get(map.id)) };
      if (map.drawing_missing) throw new Error('part of this map did not arrive');
      const { land, ...drawing } = JSON.parse(template.canvas_data) || {};
      const was = Object.fromEntries(['canvas_data', 'heightmap_url', 'cols', 'rows', 'sea_level', 'seed', 'width', 'height'].map(k => [k, map[k] ?? (['heightmap_url', 'seed', 'canvas_data'].includes(k) ? '' : null)]));
      const updates = {
        canvas_data: JSON.stringify(drawing),
        seed: drawing.seed || map.seed,
        // the template's own land (none stored: the one its drawing or seed describes)
        ...(flat(map) ? {} : land ? { heightmap_url: land.heightmap_url, cols: land.cols, rows: land.rows, sea_level: land.sea_level ?? drawing.seaLevel ?? 0.4 } : { heightmap_url: '', ...(drawing.seaLevel !== undefined ? { sea_level: drawing.seaLevel } : {}) }),
        width: template.width || map.width,
        height: template.height || map.height,
      };
      await putLand(map, updates);
      const { dismiss } = toast({
        title: `“${template.name}” is on ${map.name}`, duration: 20000,
        action: <ToastAction altText="Put the old map back" onClick={() => { dismiss(); putLand({ ...map, ...updates }, was).catch(err => { console.error(err); toast({ title: 'Not undone', description: 'Please try again.', variant: 'destructive' }); }); }}>Undo</ToastAction>,
      });
      return true;
    } catch (err) { console.error(err); toast({ title: 'The template could not be used', description: 'Your map is unchanged. Please try again.', variant: 'destructive' }); return false; }
  };

  const handleStudioModeChange = (mode) => { setCrossing(null); setStudioMode(mode); };
  // One zoom from space to the ground: the globe goes over into a landmass's 3D view, and that back into the globe.
  const goDown = (at) => { if (!maps.some((m) => m.id === at.id)) return; handleOpenMap(at.id); setReliefView('3d'); setCrossing({ ...at, to: 'land' }); };
  const goUp = (at) => { setCrossing({ ...at, flat: !!fromFlat.current, to: 'globe' }); setStudioMode('globe'); setGlobeMode('review'); };
  if (crossing?.to === 'land') fromFlat.current = crossing.flat;
  const crossed = (to) => () => setCrossing((c) => (c?.to === to ? { ...c, gone: true } : c));

  const keyBinds = useMapKeybinds();
  useMapHotkeys({
    modeLandmasses: () => handleStudioModeChange('continents'),
    modeGlobe: () => handleStudioModeChange('globe'),
    pinPlace: studioMode === 'continents' && activeMap && mapKind(activeMap) !== 'floorplan' && continentMode !== 'edit' ? () => { setContinentMode('pins'); setReliefView('2d'); setElementsTool('place'); setPlaceKind('pin'); } : undefined,
    modePins: () => { setStudioMode('continents'); setContinentMode('pins'); setReliefView('2d'); },
    modeMeasure: studioMode === 'continents' && activeMap && mapKind(activeMap) !== 'floorplan' && !['town', 'interior'].includes(activeMap.scale_type) ? () => setContinentMode((m) => (m === 'measure' ? 'review' : 'measure')) : undefined,
    toggleEdit: studioMode === 'continents'
      ? () => { if (continentMode === 'edit') setContinentMode('review'); else { setContinentMode('edit'); setReliefView('2d'); } }
      : undefined,
  });

  // Ocean colours belong to the planet (World.ocean_paint_url, an uploaded
  // image). Older saves kept them inside the first landmass's canvas_data,
  // where any landmass save could wipe them; that copy is only a fallback.
  const legacyOceanPaint = (() => {
    const m = maps.find(mm => mm.scale_type === 'world' || mm.scale_type === 'continent') || maps[0];
    if (!m?.canvas_data) return null;
    try { return JSON.parse(m.canvas_data).oceanPaint || null; } catch (e) { return null; }
  })();
  const baseOceanPaint = world?.ocean_paint_url || legacyOceanPaint;
  // An era shows its own ocean, else the latest earlier era's, else the planet's base ocean.
  const oceanPaintData = (eraId && eraMap.oceanUrl) || baseOceanPaint;

  // Strokes arrive on every pointer-up; upload the latest picture per era once
  // they pause. The era is fixed when the stroke is made, so a delayed upload
  // can't land in another era.
  const oceanSaveRef = useRef({ timer: null, pending: new Map(), saving: false });
  const uploadOceanPaint = async () => {
    const st = oceanSaveRef.current;
    if (st.saving || !st.pending.size) return;
    st.saving = true;
    const jobs = [...st.pending.entries()];
    st.pending.clear();
    let failed = false;
    for (const [era, dataUrl] of jobs) {
      try {
        if (era) {
          await eraMap.saveLayer('ocean', '', dataUrl, era);
        } else {
          const blob = await (await fetch(dataUrl)).blob();
          const file = new File([blob], `ocean-${id}.png`, { type: 'image/png' });
          const { file_url } = await base44.integrations.Core.UploadFile({ file });
          await base44.entities.World.update(id, { ocean_paint_url: file_url });
          setWorld(prev => (prev ? { ...prev, ocean_paint_url: file_url } : prev));
        }
      } catch (err) {
        console.error(err);
        failed = true;
        if (!st.pending.has(era)) st.pending.set(era, dataUrl);
      }
    }
    st.saving = false;
    if (failed && !st.bad) toast({ title: 'Ocean colours not saved yet', description: 'They are sent again in a moment. Please keep this page open.', variant: 'destructive' });
    st.bad = failed;
    if (failed) { clearTimeout(st.timer); st.timer = setTimeout(uploadOceanPaint, 8000); }
    else if (st.pending.size) { clearTimeout(st.timer); st.timer = setTimeout(uploadOceanPaint, 1500); }
  };
  useSaver({ busy: () => oceanSaveRef.current.saving || oceanSaveRef.current.pending.size > 0, failed: () => !!oceanSaveRef.current.bad, flush: () => { clearTimeout(oceanSaveRef.current.timer); return uploadOceanPaint(); } });
  const handleSaveOceanPaint = (dataUrl, era = eraId) => {
    const st = oceanSaveRef.current;
    st.pending.set(era || '', dataUrl);
    clearTimeout(st.timer);
    st.timer = setTimeout(uploadOceanPaint, 1200);
  };

  // Move ocean colours saved the old way onto the planet, so landmass saves can't erase them.
  const migratedOceanRef = useRef(false);
  useEffect(() => {
    if (migratedOceanRef.current || !world || world.ocean_paint_url || !legacyOceanPaint) return;
    migratedOceanRef.current = true;
    handleSaveOceanPaint(legacyOceanPaint, '');
     
  }, [world, legacyOceanPaint]);

  const mapW = activeMap?.width || 800;
  const mapH = activeMap?.height || 600;
  const worldTradeRoutes = useWorldTradeRoutes(id, activeMap?.id, pins, mapW, mapH, world?.evolution_level_id, evolutionLevels, world?.enable_trade !== false);
  // Saved roads and trade routes for this map, filtered to the era being viewed.
  const roadsData = useRoads(id, activeMap?.id, timeline.existsIn, eraId), roadHabits = useRoadHabits(), roadSteps = useRef(null), [roadDrafting, setRoadDrafting] = useState(false);
  const makeRoundabout = async (at, r) => {
    try {
      const { road, joined, undo } = await roadsData.addRoundabout(at, r, roadHabits.skin); setRoadTool('select'); setSelectedRoadId(road.id);
      toast({ title: 'Roundabout made', description: joined ? `${joined} road${joined === 1 ? ' now ends' : 's now end'} on it. “Pave between” fills its middle.` : 'Draw roads up to it to join them.', action: <ToastAction altText="Undo" onClick={() => { setSelectedRoadId(null); undo().catch(console.error); }}>Undo</ToastAction> });
    } catch (err) { console.error(err); toast({ title: 'The roundabout was not saved', description: 'Please try again.', variant: 'destructive' }); }
  };
  // Paves what the roads enclose around that spot
  const paveBetween = async (at, zoom) => {
    const old = roadsData.eraRoads.find((r) => isArea(r) && inPoly(at, pointsOf(r))); if (old) { setRoadTool('select'); setSelectedRoadId(old.id); return; }
    const outline = enclosed(roadsData.eraWays, at, 8 / zoom) || enclosed(roadsData.eraWays, at, 20 / zoom);
    if (!outline) { toast({ title: 'Nothing encloses this spot', description: 'Click between roads that go all the way round it. Where one stops short, drag its end onto the next: they join by themselves.' }); return; }
    try { const rec = await roadsData.addRoad({ points: outline, style: 'area', ...roadHabits.skin }); setRoadTool('select'); setSelectedRoadId(rec.id); } catch (err) { console.error(err); toast({ title: 'The square was not saved', description: 'Please try again.', variant: 'destructive' }); }
  };
  // rivers flow in the eras they're set to (see WorldMapCanvas)
  const riverEras = useMemo(() => ({ eras: timeline.sorted, eraId, existsIn: timeline.existsIn }), [timeline, eraId]);
  const mapLabels = useMapLabels(id, activeMap?.id, timeline.existsIn, eraId, !!activeMap?.id);
  const globeLabels = useMapLabels(id, '', timeline.existsIn, eraId);
  // New labels start in colours that suit the map style.
  const labelStyleFor = (themeId) => (themeId === 'ancient'
    ? { color: '#4a3018', halo_color: '#ecdcb4', font: '"IM Fell English", Georgia, serif', italic: true }
    : themeId === 'political' ? { color: '#1f2937', halo_color: '#ffffff' }
    : themeId === 'satellite' ? { color: '#f8fafc', halo_color: '#0b1220' }
    : { color: '#1e3a5f', halo_color: '#ffffff', italic: true });
  const vehicle = getVehicleType(world?.evolution_level_id, evolutionLevels);
  // The old automatic routes are now only suggestions: settlement pairs not yet joined by a road.
  const routeSuggestions = useMemo(() => {
    const near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 10;
    const ends = roadsData.eraWays.map((r) => parseList(r.points)).filter((p) => p.length >= 2).map((p) => [p[0], p[p.length - 1]]);
    return worldTradeRoutes
      .map((r) => ({ key: [r.fromId, r.toId].sort().join('|'), from: [r.fromX, r.fromY], to: [r.toX, r.toY], fromName: r.fromName, toName: r.toName, fromId: r.fromId, toId: r.toId }))
      .filter((sg) => !ignoredSuggestions.includes(sg.key))
      .filter((sg) => !ends.some(([a, b]) => (near(a, sg.from) && near(b, sg.to)) || (near(a, sg.to) && near(b, sg.from))));
  }, [worldTradeRoutes, roadsData.eraWays, ignoredSuggestions]);
  const acceptSuggestion = async (sg, points) => {
    try {
      const road = await roadsData.addRoad({ points, style: 'dirt', name: `${sg.fromName}–${sg.toName} Road` });
      const goods = (await base44.entities.TradeGood.filter({ world_id: id })).filter((g) => g.settlement_id === sg.fromId || g.settlement_id === sg.toId);
      await roadsData.addRoute({ name: `${sg.fromName} – ${sg.toName}`, color: '#f59e0b', road_ids: [road.id], goods: goods.map((g) => g.id) });
      toast({ title: 'Trade route added', description: `${sg.fromName} – ${sg.toName}, with a road between them.` });
    } catch (err) {
      console.error(err);
      toast({ title: 'Not saved', description: 'Could not add that trade route.', variant: 'destructive' });
    }
  };
  // Only landmasses kept on the globe are rendered there (and carry trade routes).
  // Sub-maps are part of their landmass, never separate patches on the globe.
  // Memoized so the globe isn't handed a "new" list on every render (that rebuilt it constantly)
  const globeMaps = useMemo(
    () => maps
      .filter(m => (m.scale_type === 'world' || m.scale_type === 'continent') && m.on_globe !== false)
      .filter(m => timeline.landmassIn(m, eraId).present)
      .map(m => (eraId && eraMap.positions[m.id] ? { ...m, ...eraMap.positions[m.id] } : m))
      .map(m => (isFloating(m) ? { ...m, _lift: floatLevel(m, timeline.lookup(eraId)).lift } : m)),
    [maps, eraId, eraMap.positions, timeline]
  );
  // Globe sliders are saved with the planet.
  const globeSettingsLoaded = useRef(false);
  useEffect(() => {
    if (!world || globeSettingsLoaded.current) return;
    globeSettingsLoaded.current = true;
    if (world.globe_ocean_level != null) setOceanLevel(world.globe_ocean_level);
    if (world.globe_relief != null) setReliefScale(world.globe_relief);
  }, [world]);
  const globeSaveTimer = useRef(null);
  const globeUnsaved = useRef({}); // (both sliders: moving one never drops the other)
  const sendGlobe = () => { clearTimeout(globeSaveTimer.current); const patch = globeUnsaved.current; globeUnsaved.current = {}; if (Object.keys(patch).length) steadySave('World', id, patch, 'The globe’s settings'); };
  const saveGlobeSetting = (patch) => {
    globeUnsaved.current = { ...globeUnsaved.current, ...patch };
    clearTimeout(globeSaveTimer.current); globeSaveTimer.current = setTimeout(sendGlobe, 600);
  };
  const sendGlobeRef = useRef(sendGlobe); sendGlobeRef.current = sendGlobe;
  useSaver({ busy: () => Object.keys(globeUnsaved.current).length > 0, flush: () => sendGlobeRef.current() });
  useEffect(() => { const now = () => sendGlobeRef.current(); window.addEventListener('pagehide', now); return () => { window.removeEventListener('pagehide', now); now(); }; }, []);

  // Each landmass's painted biomes on the globe, for the shown era:
  // the base paint, then every era layer up to and including this one.
  const paintSources = useMemo(() => {
    const out = {};
    for (const m of maps) {
      if (m.scale_type !== 'world' && m.scale_type !== 'continent') continue;
      let base = null;
      try { base = m.canvas_data ? JSON.parse(m.canvas_data).paintData || null : null; } catch (e) { base = null; }
      const layers = eraId ? eraMap.paintLayers(m.id) : null;
      const list = [layers && !layers.includeBase ? null : base, ...(layers ? [...layers.underlayUrls, layers.ownUrl] : [])].filter(Boolean);
      if (list.length) out[m.id] = list;
    }
    return out;
     
  }, [maps, eraId, eraMap.paintLayers]);
  const paintSourcesKey = JSON.stringify(Object.entries(paintSources).map(([k, v]) => [k, v.map((x) => x.length + x.slice(-16))]));
  const stablePaintSources = useMemo(() => paintSources, [paintSourcesKey]);  

  // Real-world scale of the open map (from the planet's radius and the landmass's size on the globe).
  const kmPerUnit = useMemo(
    () => (activeMap ? kmPerMapUnit({ ...activeMap, ...(eraId ? eraMap.positions[activeMap.id] : null) }, maps, world?.planet_radius_km) : null),
    [activeMap, maps, world?.planet_radius_km, eraId, eraMap.positions],
  );
  const placeBorders = usePlaceBorders({ worldId: id, map: activeMap, setMaps, setPins, setWorldPins, eraId, metres: (kmPerUnit || 1) * 1000, metric: units === 'km', universeId: world?.universe_id, onMade: realms.joined });
  // more room on a town's own map; what was just drawn there is saved first
  const [widened, setWidened] = useState(0), widenTown = async () => {
    const town = activeMap; if (!(await saveAll()).ok) { toast({ title: 'Not made larger yet', description: 'Your latest changes have to be saved first. Please try again in a moment.', variant: 'destructive' }); return; }
    const patch = await placeBorders.widen(town); if (!patch) return; setActiveMap((m) => (m?.id === town.id ? { ...m, ...patch } : m)); setWidened((n) => n + 1); toast({ title: 'There is more room now', description: 'Everything is where it was. Under Border you can draw it further out.' });
  };
  // What its beaches are made of: the landmass decides, by its place on the globe unless it was chosen.
  const beachRoot = activeMap ? rootLandmass(maps, activeMap.id) || activeMap : null, beachLat = (eraId ? eraMap.positions[beachRoot?.id]?.globe_lat : null) ?? beachRoot?.globe_lat ?? 0;
  const beachKey = activeMap ? JSON.stringify(beachOf(activeMap, maps, beachLat)) : 'null', beach = useMemo(() => JSON.parse(beachKey), [beachKey]);
  const beachProps = { beach, beachKind: beachRoot?.beach || '', onBeach: (kind) => handleUpdateMapFields(beachRoot.id, { beach: kind }) };
  // Map style: this map's own, else the planet default.
  const mapTheme = useMemo(() => resolveTheme(activeMap, world), [activeMap?.map_theme, world?.map_theme]);  
  const planetTheme = useMemo(() => themeFor(world?.map_theme), [world?.map_theme]);
  const handleMapTheme = async (value) => {
    if (!activeMap) return;
    const id = activeMap.id;
    setActiveMap(prev => (prev?.id === id ? { ...prev, map_theme: value } : prev));
    setMaps(prev => prev.map(m => (m.id === id ? { ...m, map_theme: value } : m)));
    try { await base44.entities.WorldMap.update(id, { map_theme: value }); }
    catch (err) { console.error(err); toast({ title: 'Not saved', description: 'Could not save the map style.', variant: 'destructive' }); }
  };
  // Biome under pins -> their location cards. Only the "present" map is written:
  // the latest era, or the base map when there are no eras (or no era paint yet).
  const biomeIsCurrent = !timeline.sorted.length
    ? true
    : eraId
      ? eraId === timeline.sorted[timeline.sorted.length - 1]?.id
      : !eraMap.layersFor(activeMap?.id, 'paint').length;
  const biomeIsCurrentRef = useRef(biomeIsCurrent);
  biomeIsCurrentRef.current = biomeIsCurrent;
  const handlePinBiomes = useCallback(async (list) => {
    if (!biomeIsCurrentRef.current) return;
    for (const { pin, biome } of list) {
      try { await setLocationFields(pin.lore_entry_id, { Biome: biome }, { Continent: rootLandmass(mapsRef.current, pin.map_id)?.name || '' }); }
      catch (err) { console.error(err); }
    }
  }, []);
  const mapsRef = useRef(maps);
  mapsRef.current = maps;

  // A territory's location card: made when the border is drawn (or, for older
  // borders, the first time its label is clicked).
  const ensureTerritoryCard = async (t) => {
    if (t.lore_entry_id) return t.lore_entry_id;
    // The same kingdom in another era (or an older border) shares one card:
    // reuse the card of a same-named border on this landmass, or a location
    // card with that name, before making a new one.
    const name = (t.name || '').trim().toLowerCase();
    const sameName = name
      ? (await base44.entities.Territory.filter({ world_id: id, map_id: t.map_id }).catch(() => []))
          .filter(x => x.id !== t.id && (x.name || '').trim().toLowerCase() === name)
      : [];
    let cardId = sameName.find(x => x.lore_entry_id)?.lore_entry_id;
    if (!cardId && name) cardId = (await findLocationCardByName(id, t.name))?.id;
    if (!cardId) {
      const continent = rootLandmass(maps, t.map_id);
      const card = await createLocationCard({
        worldId: id, universeId: world?.universe_id, title: t.name || 'Kingdom',
        fields: { Type: 'Kingdom', Continent: continent?.name || '' },
      });
      cardId = card.id;
    }
    await eraMap.updateTerritory(t.id, { lore_entry_id: cardId });
    const unlinked = sameName.filter(x => !x.lore_entry_id);
    await Promise.all(unlinked.map(x => base44.entities.Territory.update(x.id, { lore_entry_id: cardId }).catch(() => {})));
    if (unlinked.length) eraMap.replaceTerritories(unlinked.map(x => ({ ...x, lore_entry_id: cardId })));
    return cardId;
  };
  const handleTerritoryDrawn = async (pts) => {
    setDrawingBorder(false);
    try {
      const rec = await eraMap.addTerritory(activeMap.id, pts);
      if (rec) await ensureTerritoryCard(rec);
    } catch (err) { console.error(err); }
  };
  const handleTerritoryUpdate = async (tid, patch) => {
    const t = eraMap.territories.find(x => x.id === tid);
    const oldCard = t?.lore_entry_id;
    if (patch.name && oldCard && patch.name !== t.name) {
      // Renamed to a kingdom that already has a card: every border (in every
      // era) using the old blank card switches to the existing one.
      const existing = await adoptExistingCard({ worldId: id, currentId: oldCard, newName: patch.name }).catch(() => null);
      if (existing) {
        await eraMap.updateTerritory(tid, { ...patch, lore_entry_id: existing.id });
        eraMap.reload();
        const relink = p => p.lore_entry_id === oldCard ? { ...p, lore_entry_id: existing.id } : p;
        setPins(prev => prev.map(relink));
        setWorldPins(prev => prev.map(relink));
        return;
      }
      await eraMap.updateTerritory(tid, patch);
      applyPlaceSync(await renamePlace(oldCard, t.name, patch.name).catch(err => { console.error(err); return null; }));
      return;
    }
    await eraMap.updateTerritory(tid, patch);
  };
  const handleTerritoryLabelClick = async (t) => {
    try {
      const entryId = await ensureTerritoryCard(t);
      setPinEntry(await base44.entities.LoreEntry.get(entryId));
    } catch (err) {
      console.error(err);
      toast({ title: 'Could not open the card', description: 'Please try again.', variant: 'destructive' });
    }
  };

  // Per-map border display: show/hide borders and names, name size, line thickness, fill strength.
  const borderStyle = useMemo(() => parseBorderStyle(activeMap?.border_style), [activeMap?.border_style]);
  const borderStyleTimer = useRef(null);
  const handleBorderStyle = (patch) => {
    if (!activeMap) return;
    const mapId = activeMap.id;
    const border_style = JSON.stringify({ ...borderStyle, ...patch });
    setActiveMap(prev => (prev?.id === mapId ? { ...prev, border_style } : prev));
    setMaps(prev => prev.map(m => (m.id === mapId ? { ...m, border_style } : m)));
    clearTimeout(borderStyleTimer.current);
    borderStyleTimer.current = setTimeout(() => {
      base44.entities.WorldMap.update(mapId, { border_style }).catch((err) => {
        console.error(err);
        toast({ title: 'Not saved', description: 'Could not save the border display settings.', variant: 'destructive' });
      });
    }, 400);
  };
  // Cut a sub-map around a territory: its bounding box at the map's proportions.
  const handleTerritorySubMap = (t) => {
    const pts = parsePoints(t.points);
    if (pts.length < 3 || !activeMap) return;
    const area = territoryArea(pts, activeMap.width || 800, activeMap.height || 600);
    setDrawingBorder(false);
    setSelectedTerritoryId(null);
    setReliefView('2d');
    setSubMapRequest({ nonce: Date.now(), area, more: { suggestedName: t.name, focusPoly: pts } });
  };

  const handlePlanetTheme = async (value) => {
    setWorld(prev => (prev ? { ...prev, map_theme: value } : prev));
    try { await base44.entities.World.update(id, { map_theme: value }); }
    catch (err) { console.error(err); toast({ title: 'Not saved', description: 'Could not save the planet\'s map style.', variant: 'destructive' }); }
  };

  const handleSavePeak = async (km) => {
    setWorld(prev => (prev ? { ...prev, peak_height_km: km } : prev));
    try { await base44.entities.World.update(id, { peak_height_km: km }); }
    catch (err) { console.error(err); toast({ title: 'The mountain height was not saved', description: 'Please try again.', variant: 'destructive' }); }
  };

  const handleSaveRadius = async (km) => {
    setWorld(prev => (prev ? { ...prev, planet_radius_km: km } : prev));
    try { await base44.entities.World.update(id, { planet_radius_km: km }); }
    catch (err) { console.error(err); toast({ title: 'Not saved', description: 'Could not save the planet radius.', variant: 'destructive' }); }
  };

  // Places only show from the era they were founded in until the era they fall.
  // Its dates decide (see cardEras.js), or the eras chosen by hand. A place
  // founded in any era isn't on the base map, which comes before every era.
  const findEra = useMemo(() => eraFinder({ timeline, worldId: id, resolve: resolveDates }), [timeline, id, resolveDates]);
  const spanOf = useCallback((p) => placeSpan(pinDates(p, cardEras[p.lore_entry_id]), timeline, findEra), [cardEras, timeline, findEra]);
  // A date set in the pin's panel: on the place's own card when it has one, else on the pin.
  const cardTurn = useRef(Promise.resolve());
  const handlePinDates = (pin, change) => {
    const card = cardEras[pin.lore_entry_id], own = Object.fromEntries(Object.entries(change).map(([k, v]) => [k === 'founded' ? 'founded_date' : 'fall_date', v]));
    if (!card?.place) { handleUpdatePin(pin.id, own); return; }
    setCardEras(prev => ({ ...prev, [pin.lore_entry_id]: { ...card, dates: { ...card.dates, ...change } } })); // (shown at once)
    if (Object.keys(own).some((k) => pin[k])) handleUpdatePin(pin.id, Object.fromEntries(Object.keys(own).map((k) => [k, '']))); // the card has it now
    cardTurn.current = cardTurn.current.then(async () => {
      const entry = await base44.entities.LoreEntry.get(pin.lore_entry_id), keys = cardDates(entry);
      let fields = {}; try { fields = JSON.parse(entry.structured_fields || '{}') || {}; } catch { /* starts afresh */ }
      for (const [k, v] of Object.entries(change)) fields[keys[`${k}Key`]] = v;
      const saved = await base44.entities.LoreEntry.update(entry.id, { structured_fields: JSON.stringify(fields) });
      await propagateCardUpdate({ ...entry, ...saved });
    }).catch((err) => { console.error(err); setCardErasRev((r) => r + 1); toast({ title: 'The date was not saved', description: 'Please check your connection and try again.', variant: 'destructive' }); });
  };
  const pinInEra = useCallback((p) => {
    const { from, until } = spanOf(p);
    if (!eraId) return !(from && timeline.index(from) >= 0);
    return timeline.existsIn(from, until, eraId);
  }, [timeline, eraId, spanOf]);
  // Pins shown in this era; landforms carry their state for it (a volcano erupting…).
  const eraPins = useMemo(() => {
    const lookup = timeline.lookup(eraId);
    return pins.filter(pinInEra).map(p => (p.landform ? { ...p, _state: landformState(p, lookup) } : p));
  }, [pins, pinInEra, timeline, eraId]);
  const eraWorldPins = useMemo(() => {
    const present = new Set(globeMaps.map(m => m.id));
    return worldPins.filter(p => !isHousePin(p) && pinInEra(p) && (!p.map_id || present.has(p.map_id) || !maps.some(m => m.id === p.map_id && (m.scale_type === 'world' || m.scale_type === 'continent')))).map((p) => (p.landform ? { ...p, _state: landformState(p, timeline.lookup(eraId)) } : p));
  }, [worldPins, pinInEra, globeMaps, maps, timeline, eraId]);
  // What the planet shows when it is explored in 3D: the houses too, and each landmass painted as it is in this era.
  const explorePins = useMemo(() => { const lookup = timeline.lookup(eraId); return worldPins.filter(pinInEra).map((p) => (p.landform ? { ...p, _state: landformState(p, lookup) } : p)); }, [worldPins, pinInEra, timeline, eraId]);
  const explorePaint = useCallback((m) => (eraId ? eraMap.paintLayers(m.id) : null), [eraId, eraMap.paintLayers]);
  const existsNow = useCallback((from, until) => timeline.existsIn(from, until, eraId), [timeline, eraId]);
  const eraPaint = useMemo(() => {
    if (!eraId || !activeMap || activeMap.scale_type === 'town' || activeMap.scale_type === 'interior') return null;
    const layers = eraMap.paintLayers(activeMap.id);
    return {
      ...layers,
      eraName: (eid) => eras.find(e => e.id === eid)?.name || 'an earlier era',
      onSave: (dataUrl, era, extra) => eraMap.saveLayer('paint', activeMap.id, dataUrl, era, extra),
      onSetSnapshot: (era, value) => eraMap.setPaintSnapshot(activeMap.id, era, value),
    };
     
  }, [eraId, activeMap?.id, activeMap?.scale_type, eraMap.paintLayers, eras]);
  const activeTerritories = useMemo(
    () => eraMap.territories.filter(t => t.map_id === activeMap?.id),
    [eraMap.territories, activeMap?.id]
  );
  const ownRoutes = useWorldRoutes(id, studioMode === 'globe', timeline.existsIn, eraId);
  const globeTradeRoutes = useGlobeTradeRoutes(id, globeMaps, maps, world?.evolution_level_id, evolutionLevels, hiddenRoutes, world?.enable_trade !== false);
  const NO_ROUTES = useMemo(() => [], []);
  // names for the bays, capes and straits of this map (Labels › Name the coast, Generate › Coast names)
  const landRef = useRef(null), placeNames = useMemo(() => pins.filter((p) => !p.landform || p.label !== landformById(p.landform)?.name).map((p) => ({ name: p.label || maps.find((m) => m.id === p.linked_map_id)?.name, x: p.x, y: p.y })), [pins, maps]);
  const coast = useCoastNames({ map: activeMap, landRef, places: placeNames, labels: mapLabels, style: labelStyleFor(mapTheme.id) });
  const findCoast = () => { setContinentMode('labels'); setReliefView('2d'); setLabelTool('select'); setSelectedLabelId(null); coast.find(); };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingTale />
      </div>
    );
  }

  // Landmasses and islands in the order they were arranged in the sidebar.
  const continents = maps
    .map((m, i) => [m, i])
    .filter(([m]) => m.scale_type === 'world' || m.scale_type === 'continent')
    .sort(([a, ai], [b, bi]) => (a.sort_order ?? 1e9 + ai) - (b.sort_order ?? 1e9 + bi))
    .map(([m]) => m);
  // Floating islands over the open landmass in this era, as shadows on its map.
  const skyIslands = (() => {
    if (!activeMap || isFloating(activeMap) || activeMap.parent_map_id) return [];
    const here = globeMaps.find(m => m.id === activeMap.id);
    if (!here) return [];
    const lookup = timeline.lookup(eraId);
    return globeMaps.filter(isFloating).map((isl) => {
      const fp = footprintOn(isl, here);
      return fp && { id: isl.id, name: isl.name, level: floatLevel(isl, lookup).name, ...fp };
    }).filter(Boolean);
  })();
  const subMapsOf = (land) => maps.filter(m => (m.scale_type === 'region' || m.scale_type === 'town' || m.scale_type === 'interior')
    && rootLandmass(maps, m.id)?.id === land.id);
  // Kingdoms, towns and buildings whose landmass is gone.
  const looseMaps = maps.filter(m => { const root = rootLandmass(maps, m.id); return root && root.scale_type !== 'world' && root.scale_type !== 'continent'; });
  const insideLoose = (m) => mapKind(m) === 'floorplan' && looseMaps.some(t => t.id === m.parent_map_id && isSettlement(t));
  // Sub-maps listed are only those of the landmass being viewed (or the one the open sub-map belongs to).
  const currentLandmassId = activeMap ? rootLandmass(maps, activeMap.id)?.id : null;
  const isFloorplanMap = mapKind(activeMap) === 'floorplan';
  const ownRoom = !!world && !(isPlanRoom(world.office_room) && maps.some(m => m.id === parseRef(world.office_room).map_id)); // its control room isn't a floorplan yet
  const isTownMap = !isFloorplanMap && (activeMap?.scale_type === 'town' || activeMap?.scale_type === 'interior');
  // Town maps and floorplans have no terrain: none of the landmass tools apply.
  const flatMap = isTownMap || isFloorplanMap, onGlobe = activeMap && globeMaps.find((m) => m.id === activeMap.id);
  const pinsMode = studioMode === 'continents' && continentMode === 'pins' && !isFloorplanMap;
  const bordersMode = studioMode === 'continents' && continentMode === 'borders' && !isFloorplanMap;
  const roadsMode = studioMode === 'continents' && continentMode === 'roads' && !isFloorplanMap;
  const labelsMode = studioMode === 'continents' && continentMode === 'labels' && !isFloorplanMap;
  const elementsPaint = pinsMode && elementsTool === 'paint' && !isTownMap;
  const canvasMode = continentMode === 'pins' ? (elementsPaint ? 'edit' : 'lore') : ['borders', 'roads', 'labels', 'measure'].includes(continentMode) ? 'review' : continentMode;
  const pickRoute = roadsData.routes.find((t) => t.id === pickingRouteId) || null;

  const landMode = (m) => { setContinentMode(m); if (m !== 'review') setReliefView('2d'); setSelectedTerritoryId(null); setSelectedRoadId(null); setRoadTool('select'); setPickingRouteId(null); setSelectedLabelId(null); setLabelTool('select'); if (m !== 'borders') setDrawingBorder(false); if (m !== 'review') setReliefView('2d'); };

  const canPicture = studioMode === 'continents' && !!activeMap && (reliefView === '2d' || flatMap), openPicture = () => { if (!isFloorplanMap) landMode('review'); setPicture(true); }; // (nothing chosen or half drawn gets into it)

  return (
    <div className="flex h-screen flex-col" style={{ background: 'hsl(var(--background))' }}>
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center gap-4">
          <BackLink fallback={aboard ? homePath(id) : `/world/${id}`} fallbackLabel={world?.name} className="text-sm opacity-60 hover:opacity-100" />
          <span className="opacity-30">/</span>
          <h1 className="font-bold" style={{ color: 'hsl(var(--foreground))' }}>
            {studioMode === 'globe' ? `${world?.name} Globe` : (activeMap?.name || 'Map Studio')}
          </h1>
        </div>

        <div className={aboard ? 'hidden' : 'flex gap-1 rounded-lg p-1'} style={{ background: 'hsl(var(--muted))' }}>
          {STUDIO_MODES.map(({ id: modeId, label, icon: Icon }) => (
            <button key={modeId} onClick={() => handleStudioModeChange(modeId)}
              className="flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-medium"
              style={studioMode === modeId
                ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                : { color: 'hsl(var(--muted-foreground))' }}>
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SaveButton className="flex items-center gap-1.5 whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-medium hover:opacity-80" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }} />
          <EraPicker eras={timeline.sorted} value={eraId} onChange={(v) => { setEraId(v); setDrawingBorder(false); }} />
          {studioMode === 'globe' && globeMode !== 'explore' && <TradeRoutesToggle on={showTradeRoutes} onChange={toggleTradeRoutes} />}
          {studioMode === 'globe' && globeMode !== 'explore' && showTradeRoutes && hiddenRoutes.length > 0 && (
            <button onClick={showHiddenRoutes} title="Show the trade lines hidden with the globe’s Delete tool" className="rounded-lg px-2 py-1.5 text-xs font-medium underline-offset-2 hover:underline" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Show hidden ({hiddenRoutes.length})
            </button>
          )}
          {studioMode === 'continents' && activeMap && !flatMap && (
            <ReliefToggle view={reliefView} onChange={(v) => { setReliefView(v, true); if (v === '3d') setContinentMode((m) => (m === 'measure' ? m : 'review')); }} />
          )}
          {studioMode === 'globe' && (
            <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
              <button onClick={() => setGlobeMode('review')} className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium"
                style={globeMode === 'review' ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
                <Eye className="h-3 w-3" /> View
              </button>
              <button onClick={() => setGlobeMode('arrange')} className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium"
                style={globeMode === 'arrange' ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
                <Move className="h-3 w-3" /> Arrange
              </button>
              <button onClick={() => setGlobeMode('explore')} title="The whole planet in 3D: fly between its lands, from space to the ground" className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium"
                style={globeMode === 'explore' ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
                <Plane className="h-3 w-3" /> Explore
              </button>
            </div>
          )}
          <Button variant="outline" size="sm" onClick={() => setShowMapPicker(true)} className={aboard ? 'hidden' : 'gap-1'}>
            <Plus className="h-3 w-3" /> New Map
          </Button>
          {canPicture && <Button variant="outline" size="sm" className="px-2" onClick={openPicture} title="Download the whole map as a picture (PNG or JPEG)" aria-label="Download the whole map as a picture"><Download className="h-3.5 w-3.5" /></Button>}
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="px-2" title="More" aria-label="More"><MoreHorizontal className="h-3.5 w-3.5" /></Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canPicture && <DropdownMenuItem onSelect={openPicture}><Download className="mr-2 h-3.5 w-3.5" /> Download as a picture (PNG or JPEG)</DropdownMenuItem>}
              {studioMode === 'continents' && activeMap && <DropdownMenuItem onSelect={saveToImages}><ImagePlus className="mr-2 h-3.5 w-3.5" /> Save to Images</DropdownMenuItem>}
              {studioMode === 'continents' && activeMap && !isFloorplanMap && <DropdownMenuItem onSelect={() => setShowSaveTemplate(true)}><Bookmark className="mr-2 h-3.5 w-3.5" /> Save as a template</DropdownMenuItem>}
              {studioMode === 'continents' && activeMap && !isFloorplanMap && <DropdownMenuItem onSelect={() => setShowTemplateGallery(true)}><Library className="mr-2 h-3.5 w-3.5" /> Templates</DropdownMenuItem>}
              <DropdownMenuItem onSelect={() => setShowStudioSettings(true)}><Settings2 className="mr-2 h-3.5 w-3.5" /> Units, your height, planet size and shortcuts</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" size="sm" onClick={() => setFullMap(f => !f)} className={aboard ? 'hidden' : 'px-2'} aria-pressed={fullMap} title={fullMap ? 'Show the list of maps' : 'Give the map the whole window'} aria-label={fullMap ? 'Show the list of maps' : 'Full map'}>
            {fullMap ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {studioMode === 'continents' && !fullMap && (
          <aside className="app-rail map-rail flex w-56 shrink-0 flex-col overflow-y-auto border-r transition-all duration-200"
            style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
            <SidebarRailToggle top />
            <div className="p-3">
              {TOP_GROUPS.map(g => (
                <MapGroup key={g.key} group={g} maps={continents.filter(m => g.kinds.includes(mapKind(m)))}
                  open={!groupsClosed[g.key]} onToggle={() => toggleGroup(g.key)}
                  activeId={activeMap?.id} onSelect={handleSelectMap} onNew={() => handleCreateContinent(g.key)}
                  onRename={handleRenameMap} onSetKind={handleSetMapKind}
                  onEraRange={eras.length > 0 ? setEraRangeMap : null} onToggleGlobe={handleToggleOnGlobe}
                  onDelete={handleDeleteMap} isPresent={(m) => timeline.landmassIn(m, eraId).present}
                  subMapsOf={subMapsOf}
                  expanded={{ ...expandedLands, ...(currentLandmassId && expandedLands[currentLandmassId] === undefined ? { [currentLandmassId]: true } : {}) }}
                  onToggleExpand={(lid) => setExpandedLands(prev => ({ ...prev, [lid]: !(prev[lid] ?? lid === currentLandmassId) }))}
                  closed={groupsClosed} onToggleClosed={toggleGroup} onDropMap={handleDropMap} isLoose={isLoose} onPutOnMap={handlePutOnMap} />
              ))}
              {looseMaps.length > 0 && (
                <MapGroup group={LOOSE_GROUP} maps={looseMaps.filter(m => !insideLoose(m))} subMapsOf={(t) => looseMaps.filter(m => m.parent_map_id === t.id && insideLoose(m))} expanded={expandedLands} onToggleExpand={(lid) => setExpandedLands(prev => ({ ...prev, [lid]: !prev[lid] }))} closed={groupsClosed} onToggleClosed={toggleGroup} open={!groupsClosed.loose} onToggle={() => toggleGroup('loose')}
                  activeId={activeMap?.id} onSelect={handleSelectMap} onRename={handleRenameMap} onSetKind={handleSetMapKind} onDelete={handleDeleteMap} isLoose={isLoose} onPutOnMap={handlePutOnMap} />
              )}
              {continents.length === 0 && <p className="px-2 py-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Add a landmass or an island with +</p>}
            </div>


            {studioMode === 'continents' && activeMap && isFloating(activeMap) && (
              <FloatingIslandPanel level={floatLevel(activeMap, timeline.lookup(eraId))} eraName={eraId ? eraName : 'the Base map'}
                over={globeMaps.filter(m => !isFloating(m) && footprintOn(globeMaps.find(g => g.id === activeMap.id) || activeMap, m)).map(m => m.name)}
                onLevel={async (levelId) => {
                  const float_levels = withFloatLevel(activeMap, eraId, levelId);
                  setMaps(prev => prev.map(m => (m.id === activeMap.id ? { ...m, float_levels } : m)));
                  setActiveMap(prev => (prev ? { ...prev, float_levels } : prev));
                  try { await base44.entities.WorldMap.update(activeMap.id, { float_levels }); }
                  catch (err) { console.error(err); toast({ title: 'Not saved', description: 'Could not save the island\'s height.', variant: 'destructive' }); }
                }} />
            )}

            {labelsMode && activeMap && !flatMap && (
              <CoastNames list={coast.list} busy={coast.busy} focus={coast.focus} onFocus={coast.setFocus} onFind={findCoast} onChange={coast.change} onDice={coast.dice} onAdd={coast.add} onClose={coast.close} undo={coast.undo} />
            )}
            {labelsMode && activeMap && !flatMap && (
              <LabelsPanel title="Map labels" hint="Labels can follow a coastline: select one and draw its line."
                labels={mapLabels.eraLabels} selectedId={selectedLabelId} onSelect={(lid) => { setLabelTool('select'); setSelectedLabelId(lid); }}
                adding={labelTool === 'add'}
                onUpdate={mapLabels.updateLabel}
                onDelete={(lid) => askDelete('label', mapLabels.labels, lid, () => { if (lid === selectedLabelId) setSelectedLabelId(null); mapLabels.deleteLabel(lid); })}
                eras={timeline.sorted} canDrawPath drawingPath={labelTool === 'path'}
                onDrawPath={() => setLabelTool(t => (t === 'path' ? 'select' : 'path'))} sizeMax={80} />
            )}

            {roadsMode && activeMap && !flatMap && (
              <RoadsPanel worldId={id} toolsOnTop eraName={eraName} eras={timeline.sorted} kmPerUnit={kmPerUnit} units={units}
                roads={roadsData.eraRoads} routes={roadsData.eraRoutes}
                drawStyle={roadStyle} onDrawStyle={setRoadStyle}
                drawing={roadTool === 'draw'}
                onDraw={() => { setReliefView('2d'); setSelectedRoadId(null); setPickingRouteId(null); setRoadTool(t => (t === 'draw' ? 'select' : 'draw')); }}
                selectedRoadId={selectedRoadId}
                onSelectRoad={(rid) => { setRoadTool('select'); setPickingRouteId(null); setSelectedRoadId(rid); }}
                onUpdateRoad={roadsData.updateRoad}
                onDeleteRoad={(rid) => askDelete('road', roadsData.roads, rid, () => { if (rid === selectedRoadId) setSelectedRoadId(null); roadsData.deleteRoad(rid); }, 'Trade routes that use it keep their other roads. Undo brings it back.')}
                onAddRoute={async (data) => { const rec = await roadsData.addRoute(data); setSelectedRoadId(null); setPickingRouteId(rec.id); setRoadTool('pick'); }}
                onUpdateRoute={roadsData.updateRoute}
                onDeleteRoute={(tid) => askDelete('trade route', roadsData.routes, tid, () => { if (tid === pickingRouteId) { setPickingRouteId(null); setRoadTool('select'); } roadsData.deleteRoute(tid); }, 'Its roads stay on the map. Undo brings it back.')}
                pickingRouteId={pickingRouteId}
                onPickRoads={(tid) => { setSelectedRoadId(null); setPickingRouteId(tid); setRoadTool(tid ? 'pick' : 'select'); }}
                showRoutes={showTradeRoutes} onShowRoutes={toggleTradeRoutes}
                suggestionCount={routeSuggestions.length} suggesting={suggesting}
                onSuggest={() => {
                  if (!suggesting && routeSuggestions.length === 0) {
                    toast({ title: 'No suggestions', description: 'Suggestions join settlements that have trade goods. Pin at least two settlements (linked to location lore entries with trade goods) on this map.' });
                    return;
                  }
                  setSuggesting(v => !v);
                }} />
            )}

            {bordersMode && activeMap && !flatMap && (
              <TerritoryPanel toolsOnTop
                eraName={eraName}
                inheritedFrom={eraMap.inheritedBorders[activeMap.id] !== undefined ? eraLabel(eraMap.inheritedBorders[activeMap.id]) : null}
                kmPerUnit={kmPerUnit} units={units}
                territories={activeTerritories}
                drawing={drawingBorder}
                onDraw={() => { setContinentMode('borders'); setReliefView('2d'); setDrawingBorder(d => !d); }}
                selectedId={selectedTerritoryId}
                onSelect={(tid) => { setContinentMode('borders'); setReliefView('2d'); setDrawingBorder(false); setSelectedTerritoryId(tid); }}
                onSubMap={handleTerritorySubMap}
                display={borderStyle} onDisplayChange={handleBorderStyle}
                onUpdate={handleTerritoryUpdate}
                onDelete={(tid) => askDelete('border', eraMap.territories, tid, () => { if (tid === selectedTerritoryId) setSelectedTerritoryId(null); eraMap.deleteTerritory(tid); }, 'Its lore card and any map made from it stay. This cannot be undone.')}
                copySources={[{ id: '', name: 'Base map' }, ...eras].filter(e => e.id !== eraId)}
                onCopy={async (from) => {
                  const n = await eraMap.copyTerritories(from, activeMap.id);
                  toast({ title: n ? `Copied ${n} border${n === 1 ? '' : 's'}` : 'No borders to copy from that era' });
                }}
              />
            )}
          </aside>
        )}

        {studioMode === 'globe' && globeMode === 'arrange' && transformMode === 'label' && (
          <aside className="flex w-60 shrink-0 flex-col overflow-y-auto border-r"
            style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
            <LabelsPanel title="Globe labels" hint="Name oceans, seas, straits and regions. Click the globe to place a label; drag it to move it."
              labels={globeLabels.eraLabels} selectedId={selectedLabelId} onSelect={setSelectedLabelId}
              adding={false} onAdd={() => toast({ title: 'Click the globe', description: 'Click the sea or land where the label should go.' })}
              onUpdate={globeLabels.updateLabel}
              onDelete={(lid) => askDelete('label', globeLabels.labels, lid, () => { if (lid === selectedLabelId) setSelectedLabelId(null); globeLabels.deleteLabel(lid); })}
              eras={timeline.sorted} sizeMax={240} />
          </aside>
        )}

        {studioMode === 'globe' && globeMode === 'arrange' && transformMode !== 'label' && (
          <GlobeEraPanel eras={timeline.sorted} eraId={eraId} onSelectEra={(v) => { setEraId(v); setDrawingBorder(false); }}
            landmasses={continents} timeline={timeline}
            onSetPresence={handleSetPresence} onClearPresence={handleClearPresence} />
        )}

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {pinsMode && (
            <div className="flex items-center justify-between flex-wrap gap-3 border-b p-3 text-xs" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
              <div className="flex flex-wrap items-center gap-2">
                {!isTownMap && (
                  <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
                    {[{ k: 'place', label: 'Place', icon: MapPin, title: `Place lore pins and landforms${keyBinds.pinPlace ? ` (${formatCombo(keyBinds.pinPlace)} for pins)` : ''}` }, { k: 'paint', label: 'Paint', icon: Paintbrush, title: 'Paint biomes onto the land' }].map(({ k, label, icon: Icon, title }) => (
                      <button key={k} onClick={() => setElementsTool(k)} title={title}
                        className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-medium"
                        style={elementsTool === k ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
                        <Icon className="h-4 w-4" /> {label}
                      </button>
                    ))}
                  </div>
                )}
                {elementsPaint ? 'Choose a biome below and brush it onto the land. In an era, paint shows in that era and the ones after it.' : <>
                <PlacePicker value={placeKind} onChange={setPlaceKind} themeId={mapTheme?.id} />
                {placeKind !== 'pin' && placeKind !== 'portal' && (
                  <label className="flex items-center gap-1.5 whitespace-nowrap" title="How big new landforms are placed (resize one later in its panel)">
                    Size
                    <input type="range" min={LANDFORM_SIZE.min} max={LANDFORM_SIZE.max} step={LANDFORM_SIZE.step} value={landformSize}
                      onChange={(e) => changeLandformSize(Number(e.target.value))} className="w-24" />
                    <span className="w-8 tabular-nums">{landformSize.toFixed(1)}×</span>
                  </label>
                )}
                <MapPin className="h-3 w-3" />
                {selectedPin ? 'Pin selected — use the panel to link a sub-map or lore entry'
                  : placeKind === 'pin' ? 'Click the map to add a lore pin (for a new or existing lore card), drag the map to pan, click a pin to edit it, or drag it to move it'
              : placeKind === 'portal' ? 'Click the map to place a portal to a pocket universe (in Review mode, clicking it goes through)'
                  : `Click to place a ${landformById(placeKind)?.name.toLowerCase()}, drag the map to pan, click one to edit it`}
                {pins.length > 0 && <span className="opacity-60">{pins.length} pins</span>}
                </>}
              </div>
              {!elementsPaint && pins.length > 0 && (
                <button onClick={handleAutoLinkPins} className="flex items-center gap-1 rounded-md px-2 py-1 hover:bg-[hsl(var(--muted))]" title="Match pin labels to lore entry titles">
                  <Link2 className="h-3 w-3" /> Auto-link by Title
                </button>
              )}
            </div>
          )}
          {(bordersMode || roadsMode || labelsMode) && activeMap && !flatMap && (
            <ModeToolBar mode={continentMode}
              borders={{
                drawing: drawingBorder,
                onDraw: (draw) => { setReliefView('2d'); setSelectedTerritoryId(null); setDrawingBorder(draw); },
                snap: snapBorders, onToggleSnap: () => setSnapBorders(v => !v),
                showBorders: borderStyle.showBorders !== false, showLabels: borderStyle.showLabels !== false, onDisplay: handleBorderStyle,
              }}
              roads={{
                tool: roadTool, style: roadStyle, onStyle: setRoadStyle, habits: roadHabits,
                history: { undo: () => roadSteps.current?.(-1), redo: () => roadSteps.current?.(1), canUndo: roadDrafting || roadsData.history.canUndo, canRedo: !roadDrafting && roadsData.history.canRedo },
                onTool: (k) => { setReliefView('2d'); setSelectedRoadId(null); setPickingRouteId(null); setRoadTool(k); },
                onAddRoute: async () => {
                  const n = roadsData.eraRoutes.length;
                  const rec = await roadsData.addRoute({ name: `Trade route ${n + 1}`, color: ROUTE_COLORS[n % ROUTE_COLORS.length] });
                  setSelectedRoadId(null); setPickingRouteId(rec.id); setRoadTool('pick');
                },
                suggesting, suggestionCount: routeSuggestions.length,
                onSuggest: () => {
                  if (!suggesting && routeSuggestions.length === 0) {
                    toast({ title: 'No suggestions', description: 'Suggestions join settlements that have trade goods. Pin at least two settlements (linked to location lore entries with trade goods) on this map.' });
                    return;
                  }
                  setSuggesting(v => !v);
                },
                showRoutes: showTradeRoutes, onShowRoutes: toggleTradeRoutes,
              }}
              labels={{
                tool: labelTool,
                onTool: (k) => { setReliefView('2d'); if (k === 'add') setSelectedLabelId(null); setLabelTool(k); },
              }} />
          )}
          <div ref={mapAreaRef} className="relative flex-1 overflow-hidden">
          {crossing?.shot && (crossing.to === 'globe' ? studioMode === 'globe' : studioMode === 'continents' && reliefView === '3d' && activeMap?.id === crossing.id) && (
            <Crossing key={crossing.to} shot={crossing.shot} sea={crossing.to === 'globe' ? planetTheme?.ocean || '#1a5a8a' : undefined} gone={!!crossing.gone} words={crossing.to === 'land' ? `Going down to ${crossing.name || 'the land'}…` : 'Back up to the globe…'} onEnd={() => setCrossing(null)} />
          )}
          {studioMode === 'globe' && globeMode === 'explore' ? (
            <WorldExplorer world={world} universe={universe} maps={globeMaps} allMaps={maps} territories={eraMap.territories} pins={explorePins} labels={globeLabels.eraLabels} theme={planetTheme} oceanSrc={oceanPaintData} reliefScale={reliefScale}
              radiusKm={world?.planet_radius_km || 6371} peakKm={world?.peak_height_km || undefined} biomeLookup={biomeSet.lookup} paintOf={explorePaint} eraKey={eraId || ''} existsIn={existsNow} units={units} showRoutes={showTradeRoutes} onShowRoutes={toggleTradeRoutes} onOpen={goDown} />
          ) : studioMode === 'globe' ? (
            <GlobeView
              onDive={goDown} arrive={crossing?.to === 'globe' ? crossing : null} onShown={crossed('globe')}
              continents={globeMaps}
              territories={eraMap.territories}
              oceanColor={universe?.accent_color || world?.planet_color}
              planetColor={world?.planet_color}
              oceanLevel={oceanLevel}
              onOceanLevelChange={(v) => { setOceanLevel(v); saveGlobeSetting({ globe_ocean_level: v }); }}
              reliefScale={reliefScale}
              onReliefScaleChange={(v) => { setReliefScale(v); saveGlobeSetting({ globe_relief: v }); }}
              planetRadiusKm={world?.planet_radius_km || 6371}
              peakKm={world?.peak_height_km || undefined}
              paintSources={stablePaintSources}
              biomeLookup={biomeSet.lookup}
              theme={planetTheme}
              editMode={globeMode === 'arrange'}
              transformMode={transformMode}
              onTransformModeChange={setTransformMode}
              onSelectContinent={handleSelectContinent}
              onUpdateContinent={handleUpdateContinent}
              onDeleteContinent={handleRemoveFromGlobe}
              onDeleteTradeRoute={handleDeleteTradeRoute}
              tradeRoutes={showTradeRoutes ? globeTradeRoutes : NO_ROUTES}
              ownRoutes={showTradeRoutes ? ownRoutes : NO_ROUTES}
              oceanPaintData={oceanPaintData}
              onSaveOceanPaint={handleSaveOceanPaint}
              onRestoreContinent={(c) => handleToggleOnGlobe({ id: c.id, on_globe: false })}
              pins={eraWorldPins}
              labels={globeLabels.eraLabels}
              selectedLabelId={selectedLabelId}
              onSelectLabel={setSelectedLabelId}
              onAddLabelAt={async (x, y) => {
                const text = await askName('Label text', { submitLabel: 'Add label' });
                if (!text) return;
                const look = planetTheme.id === 'ancient'
                  ? { color: '#4a3018', halo_color: '#ecdcb4', font: '"IM Fell English", Georgia, serif' }
                  : planetTheme.id === 'political' ? { color: '#1f2937', halo_color: '#ffffff' }
                  : { color: '#e0f2fe', halo_color: '#0b2a4a' };
                const rec = await globeLabels.addLabel({ text, x, y, size: 56, italic: true, spacing: 0.3, ...look });
                setSelectedLabelId(rec.id);
              }}
              onMoveLabel={(lid, x, y) => globeLabels.updateLabel(lid, { x, y })}
              onUpdateLabel={globeLabels.updateLabel}
              oceanKey={eraId}
            />
          ) : studioMode === 'continents' && reliefView === '3d' && activeMap && !flatMap ? (
            <Map3D key={activeMap.id} map={activeMap} dive={crossing?.to === 'land' && crossing.id === activeMap.id ? crossing : null} onLanded={crossed('land')}
              onSpace={onGlobe ? goUp : undefined} northAt={(x, y) => northOf(onGlobe, x, y)} world={world} universe={universe} onRulers={handleRulers} measuring={continentMode === 'measure'} peakKm={world?.peak_height_km || undefined} onPeak={handleSavePeak} {...beachProps} onMeasure={(on) => setContinentMode((m) => (on ? 'measure' : m === 'measure' ? 'review' : m))} maps={maps} riverEras={riverEras} floatHeight={isFloating(activeMap) ? floatLevel(activeMap, timeline.lookup(eraId)).relief3d : 0}
              pins={eraPins} labels={mapLabels.eraLabels} roads={roadsData.eraRoads} walls={roadsData.eraWalls} routes={roadsData.eraRoutes} onAddRoad={roadsData.addRoad} onAddRoundabout={roadsData.addRoundabout} roadHabits={roadHabits} roadHistory={roadsData.history} onUpdateRoad={roadsData.updateRoad} onDeleteRoad={(rid) => { if (rid === selectedRoadId) setSelectedRoadId(null); roadsData.deleteRoad(rid); }} roadStyle={roadStyle} onRoadStyle={setRoadStyle} showRoutes={showTradeRoutes} onShowRoutes={toggleTradeRoutes} territories={activeTerritories} borderStyle={borderStyle} onBorderStyle={handleBorderStyle}
              eraPaint={eraPaint} biomeLookup={biomeSet.lookup} kmPerUnit={kmPerUnit} units={units}
              onPin={(pin) => (pin.portal_to || pin.lore_entry_id || pin.linked_map_id ? handleReviewPinClick(pin) : handlePinClick(pin))}
              worldPins={worldPins} onBuildOpen={loadWorldPins} onOpenMap={handleOpenMap} onNewBuilding={createFloorplanMap} onPlaceBuilding={handlePlaceBuilding} onPlaceAfar={handlePlaceAfar} paintOf={explorePaint} eraKey={eraId || ''} onPinChange={handleBuildingChange} onPinsChange={handleBuildingsChange} onRemoveBuilding={handleDeletePin} houses={placeBorders} onRealm={makeKingdom}
              biomeSet={biomeSet} onMapChange={handleMapChange} onPaintRecolour={handlePaintRecolour} onLandBusy={(busy) => setLandSaving(busy ? activeMap.id : null)} onBaseMap={() => setEraId('')}
              lookBefore={lookOf} ownRoom={ownRoom} putHere={putting ? maps.find(m => m.id === putting) || null : null} onPutHere={() => { setPutting(''); window.history.replaceState(window.history.state, '', `${window.location.pathname}?map=${activeMap.id}`); }}
              arriving={arriving?.on === activeMap.id ? arriving : null} onArrived={() => { setArriving(null); window.history.replaceState(window.history.state, '', `${window.location.pathname}?map=${activeMap.id}`); }}
              onTeleport={(pin) => { setArriving({ on: pin.map_id, crystal: pin.id }); handleOpenMap(pin.map_id); }}
              leadsTo={(mapId, door) => farDoor(maps.find(m => m.id === mapId), door)?.n}
              onEnterBuilding={(mapId, door) => { const far = farDoor(maps.find(m => m.id === mapId), door); if (far) { navigate(hrefOf(far), { state: { through: far.n, glow: far.g } }); return true; } navigate(`/world/${id}/room/${mapId}?${new URLSearchParams({ floor: door.floor, room: door.room, ...(door.id ? { from: door.id } : {}), on: activeMap.id, pin: door.pin, ...(door.boat ? { boat: door.boat } : {}), ...(door.deep ? { deep: '1' } : {}) })}`); return true; }}
              onEdit={() => landMode('edit')} onFlat={() => setReliefView('2d', true)} ocean={{ src: oceanPaintData, theme: planetTheme?.ocean, lands: globeMaps }} />
          ) : landSaving && landSaving === activeMap?.id ? (
            // the flat map loads what is stored, so wait for the land just sculpted in 3D
            <div className="flex h-full items-center justify-center"><LoadingTale label="Saving the land…" /></div>
          ) : activeMap?.drawing_missing ? (
            // never opened empty: that could be drawn on and saved over the real one
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm"><p>Part of this map did not load, so it is not shown. Nothing has been lost.</p><button className="rounded-md px-3 py-1.5 font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }} onClick={() => window.location.reload()}>Load it again</button></div>
          ) : isFloorplanMap ? (
            <FloorplanCanvas pictureRef={pictureRef} map={activeMap} parent={maps.find(m => m.id === activeMap.parent_map_id)}
              onSave={(data) => handleMapChange(data, {}, activeMap.id, { quiet: true })}
              onRemote={(data) => { const id = activeMap.id; setActiveMap(prev => (prev?.id === id ? { ...prev, canvas_data: data } : prev)); setMaps(prev => prev.map(m => (m.id === id ? { ...m, canvas_data: data } : m))); }}
              onUpdateMap={(patch) => handleUpdateMapFields(activeMap.id, patch)}
              onBack={activeMap.parent_map_id ? handleZoomOutToParent : undefined}
              universeId={world?.universe_id} world={world} continentName={rootLandmass(maps, activeMap.id)?.name || ''}
              maps={maps} pins={worldPins} onPlace={handleBuildingChange}
              onOpenCard={async (cardId) => {
                try { setPinEntry(await base44.entities.LoreEntry.get(cardId)); }
                catch (err) { console.error(err); toast({ title: 'Could not open the card', description: 'It may have been deleted.', variant: 'destructive' }); }
              }}
              onPreview={(mapId, url) => {
                // the floorplan's snapshot for boards (not part of its own data)
                setMaps(prev => prev.map(mm => (mm.id === mapId ? { ...mm, preview_url: url } : mm)));
                base44.entities.WorldMap.update(mapId, { preview_url: url }).catch(() => {});
              }} />
          ) : isTownMap ? (
            <TownMapCanvas key={`town${widened}`} onWiden={widenTown} pictureRef={pictureRef} mapData={activeMap} onMapChange={handleMapChange} pins={eraPins} onPinPlace={handlePinPlace} mode={canvasMode} onPinClick={canvasMode === 'review' ? handleReviewPinClick : handlePinClick} onPinMove={handlePinMove} themeId={mapTheme?.id}
              maps={maps} houses={placeBorders} metric={units === 'km'} onOpenMap={handleOpenMap} onNewBuilding={createFloorplanMap} onPlaceBuilding={handlePlaceBuilding} onPinsChange={handleBuildingsChange} onRemovePin={handleDeletePin} whereIs={(m) => maps.find(q => q.id === worldPins.find(p => p.linked_map_id === m.id)?.map_id)?.name || (placedMaps.has(m.id) ? 'a boat' : '')} putHere={putting ? maps.find(m => m.id === putting) || null : null} onPutHere={() => setPutting('')} />
          ) : (
            <WorldMapCanvas pictureRef={pictureRef} mapData={activeMap} onRulers={handleRulers} measuring={continentMode === 'measure'} peakKm={world?.peak_height_km || undefined} onPeak={handleSavePeak} {...beachProps} onMeasureClose={() => setContinentMode('review')} riverEras={riverEras} onMapChange={handleMapChange} pins={bordersMode ? NO_ROUTES : eraPins} onPinPlace={handlePinPlace} mode={canvasMode} onPinClick={canvasMode === 'review' ? handleReviewPinClick : handlePinClick} onPinMove={handlePinMove} tradeRoutes={NO_ROUTES} universeId={world?.universe_id}
              maps={maps} onEnterSubMap={handleEnterSubMap} onCreateSubMap={handleCreateSubMapAt} onPinsChange={setPins}
              areaKind={areaKind} onAreaKind={setAreaKind} onSubMapsChange={handleSubMapsShifted}
              onZoomOut={activeMap?.parent_map_id ? handleZoomOutToParent : undefined}
              territories={activeTerritories} drawingTerritory={drawingBorder && studioMode === 'continents'}
              onTerritoryDrawn={handleTerritoryDrawn}
              onPinBiomes={handlePinBiomes} biomeProbeRef={biomeProbeRef}
              paintOnly={elementsPaint}
              onTerritoryLabelClick={continentMode === 'review' ? handleTerritoryLabelClick : null}
              onTerritoryNamePath={async (tid, pts) => {
                const own = await eraMap.updateTerritory(tid, { label_path: pts ? JSON.stringify(pts) : '' });
                if (own !== tid) setSelectedTerritoryId(own);
              }}
              onPreview={(mapId, url) => {
                // the map's snapshot for boards (not part of the map's own data)
                setMaps(prev => prev.map(mm => (mm.id === mapId ? { ...mm, preview_url: url } : mm)));
                base44.entities.WorldMap.update(mapId, { preview_url: url }).catch(() => {});
              }}
              borderEdit={bordersMode} borderStyle={borderStyle}
              selectedTerritoryId={selectedTerritoryId} onSelectTerritory={setSelectedTerritoryId}
              onTerritoryEdit={async (tid, pts) => { const own = await eraMap.updateTerritory(tid, { points: JSON.stringify(pts) }); if (own !== tid) setSelectedTerritoryId(own); }}
              snapBorders={snapBorders}
              subMapRequest={subMapRequest}
              landRef={landRef} onCoastNames={flatMap ? null : findCoast}
              labelsLayer={{
                previews: labelsMode ? coast.previews : NO_ROUTES, onPreview: coast.setFocus,
                labels: mapLabels.eraLabels, editing: labelsMode, tool: labelTool, selectedId: selectedLabelId,
                onSelect: setSelectedLabelId,
                onAdd: async (x, y) => {
                  const text = await askName('Label text', { submitLabel: 'Add label' });
                  setLabelTool('select');
                  if (!text) return;
                  const rec = await mapLabels.addLabel({ text, x, y, size: 16, ...labelStyleFor(mapTheme.id) });
                  setSelectedLabelId(rec.id);
                },
                onUpdate: mapLabels.updateLabel,
                onToolDone: () => setLabelTool('select'),
                // In Review, clicking a label opens it in the Labels tab.
                onOpen: continentMode === 'review' ? (lid) => { setContinentMode('labels'); setReliefView('2d'); setLabelTool('select'); setSelectedLabelId(lid); } : null,
                onRename: async (l) => {
                  const text = await askName('Label text', { initialValue: l.text, submitLabel: 'Save' });
                  if (text && text !== l.text) mapLabels.updateLabel(l.id, { text });
                },
              }}
              roadsLayer={{
                roads: roadsData.eraRoads, walls: roadsData.eraWalls, routes: roadsData.eraRoutes, showRoutes: showTradeRoutes,
                vehicleIcon: VEHICLE_ICONS[vehicle] || '🐎', speed: VEHICLE_SPEEDS[vehicle] || 0.3,
                editing: roadsMode, tool: roadTool, history: roadsData.history, stepper: roadSteps, onDrafting: setRoadDrafting,
                selectedRoadId, onSelectRoad: setSelectedRoadId,
                onRoadEdit: (rid, pts, trying, others) => roadsData.updateRoad(rid, { points: pts }, trying, others),
                together: roadHabits.together, onTogether: roadHabits.setTogether, onRoundabout: makeRoundabout, onFill: paveBetween,
                drawStyle: roadStyle, followTerrain, onToggleFollow: () => setFollowTerrain(v => !v),
                onRoadDrawn: async (pts) => {
                  const rec = await roadsData.addRoad({ points: pts, style: roadStyle, ...(canPave(roadStyle) ? roadHabits.skin : null) });
                  setRoadTool('select'); setSelectedRoadId(rec.id);
                },
                onCancelDraw: () => setRoadTool('select'),
                pickedIds: pickRoute ? parseList(pickRoute.road_ids) : [], pickRoute,
                onTogglePick: (rid) => {
                  if (!pickRoute) return;
                  const ids = parseList(pickRoute.road_ids);
                  roadsData.updateRoute(pickRoute.id, { road_ids: ids.includes(rid) ? ids.filter(x => x !== rid) : [...ids, rid] });
                },
                onDonePick: () => { setPickingRouteId(null); setRoadTool('select'); },
                suggestions: roadsMode && suggesting ? routeSuggestions : [],
                onAcceptSuggestion: acceptSuggestion,
                onIgnoreSuggestion: (sg) => setIgnoredSuggestions(prev => [...prev, sg.key]),
              }}
              onCancelTerritory={() => setDrawingBorder(false)}
              onTerritoriesShifted={eraMap.replaceTerritories}
              eraPaint={eraPaint} onEraLayersShifted={eraMap.replaceLayers} onPaintRecolour={handlePaintRecolour}
              skyIslands={skyIslands} onOpenSky={handleOpenMap}
              onSprinkleLandforms={handleSprinkleLandforms} onUndoSprinkle={lastSprinkle && lastSprinkle.mapId === activeMap?.id && lastSprinkle.ids.length ? handleUndoSprinkle : null}
              kmPerUnit={kmPerUnit} units={units}
              theme={mapTheme}
              themePicker={{ mapTheme: activeMap?.map_theme || '', planetTheme: world?.map_theme || 'atlas', onChange: handleMapTheme }} />
          )}
          {studioMode === 'globe' && globeMode === 'arrange' && (
            <GlobeMapAdder hiddenMaps={continents.filter(m => m.on_globe === false)}
              onAdd={handleToggleOnGlobe} onCreate={handleCreateContinent} />
          )}
          {studioMode === 'continents' && activeMap && !isFloorplanMap && (reliefView === '2d' || flatMap) && (
            <MapDock items={isTownMap ? TOWN_MODES : LAND_MODES} value={isTownMap && !TOWN_MODES.some((m) => m.id === continentMode) ? 'review' : continentMode} onChange={landMode} />
          )}
          {studioMode === 'continents' && activeMap && (
            <MapBreadcrumb activeMap={activeMap} maps={maps} onOpen={handleOpenMap} />
          )}
          </div>
        </div>
      </div>

      <MapStudioSettings open={showStudioSettings} onOpenChange={setShowStudioSettings} world={world} onSaveRadius={handleSaveRadius} onSaveTheme={handlePlanetTheme}
        onCardsCreated={() => { eraMap.reload(); if (activeMap) loadPins(activeMap.id); }} />

      {eraRangeMap && (
        <Dialog open onOpenChange={(o) => !o && setEraRangeMap(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>When does {eraRangeMap.name} exist?</DialogTitle>
            </DialogHeader>
            <LandmassEraList landmass={maps.find(mm => mm.id === eraRangeMap.id) || eraRangeMap} eras={timeline.sorted} timeline={timeline}
              onSetPresence={handleSetPresence} onClearPresence={handleClearPresence} />
          </DialogContent>
        </Dialog>
      )}

      {showPinEditor && selectedPin && (
        <LorePinEditor
          pin={selectedPin}
          worldId={id}
          maps={maps}
          eraId={eraId} eraName={eraName}
          when={{ dates: pinDates(selectedPin, cardEras[selectedPin.lore_entry_id]), span: spanOf(selectedPin), timeline, resolve: resolveDates, card: !!cardEras[selectedPin.lore_entry_id]?.place,
            onDates: (change) => handlePinDates(selectedPin, change), onEras: ({ from, until }) => handleUpdatePin(selectedPin.id, { founded_era_id: from, until_era_id: until }), onEra: (v) => { setEraId(v); setDrawingBorder(false); } }}
          landformState={selectedPin.landform ? landformState(selectedPin, timeline.lookup(eraId)) : null}
          onUpdatePin={handleUpdatePin}
          onDeletePin={handleDeletePin}
          onViewEntry={handleViewEntry}
          onCreateNew={handleCreateNewEntry}
          onCreateSubMap={handleCreateSubMap}
          onCreateFloorplan={(pin) => setNewFloorplan({ parentId: pin.map_id, pin })}
          onOpenMap={handleOpenMap}
          onClose={() => setShowPinEditor(false)}
        />
      )}

      {pinEntry && (
        <LorePinModal
          entry={pinEntry}
          onClose={() => setPinEntry(null)}
          onEdit={() => { setShowEditor(true); }}
        />
      )}

      <PinCardChooser open={!!pendingPin} worldId={id} onPlace={handlePlaceLorePin} onCancel={() => setPendingPin(null)} />
      <PortalChooser open={!!pendingPortal} universeId={world?.universe_id} onPlace={handlePlacePortal} onCancel={() => setPendingPortal(null)} />

      {showEditor && (
        <LoreEntryEditor
          entry={pinEntry}
          worldId={id}
          universeId={world?.universe_id}
          onClose={() => setShowEditor(false)}
          onSave={handleEditorSave}
        />
      )}

      {showSaveTemplate && (
        <SaveMapTemplateModal
          mapData={activeMap}
          universeId={world?.universe_id}
          worldId={id}
          onClose={() => setShowSaveTemplate(false)}
        />
      )}

      {showTemplateGallery && (
        <MapTemplateGallery
          universeId={world?.universe_id}
          worldId={id}
          onClose={() => setShowTemplateGallery(false)}
          onApply={handleApplyTemplate}
        />
      )}

      {showMapPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowMapPicker(false)} />
          <div className="relative z-10 w-full max-w-md rounded-2xl border p-6 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
            <h2 className="mb-4 text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Create New Map</h2>
            <div className="space-y-2">
              <button onClick={() => handleCreateContinent('landmass')} className="w-full rounded-lg border p-4 text-left hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>
                <h3 className="font-bold" style={{ color: 'hsl(var(--foreground))' }}>Landmass</h3>
                <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>A continent or world map: procedural terrain with paint tools</p>
              </button>
              <button onClick={() => handleCreateContinent('island')} className="w-full rounded-lg border p-4 text-left hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>
                <h3 className="font-bold" style={{ color: 'hsl(var(--foreground))' }}>Island</h3>
                <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>A landmass of its own, listed under Islands</p>
              </button>
              {[
                { kind: 'region', title: 'Kingdom / Region', text: 'Click a kingdom, duchy or province to use its borders, or drag a box over part of a landmass, for a detailed terrain map' },
                { kind: 'city', title: 'City', text: 'Click a territory to use its borders, or drag a box over part of a landmass, then build it with painted ground and elements' },
                { kind: 'town', title: 'Town / Settlement', text: 'Drag a box over part of a landmass, then build it with painted ground and elements' },
              ].map(o => (
                <button key={o.kind} onClick={() => startAreaSelect(o.kind)} className="w-full rounded-lg border p-4 text-left hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>
                  <h3 className="font-bold" style={{ color: 'hsl(var(--foreground))' }}>{o.title}</h3>
                  <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{o.text}</p>
                </button>
              ))}
              <button onClick={startNewFloorplan} className="w-full rounded-lg border p-4 text-left hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>
                <h3 className="font-bold" style={{ color: 'hsl(var(--foreground))' }}>Floorplan / Building</h3>
                <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Rooms and floors for a house, inn, castle, temple, sea ship, spaceship, train, carriage, bus or other vehicle, cave or dungeon on the open map</p>
              </button>
            </div>
          </div>
        </div>
      )}
      {newFloorplan && (
        <NewFloorplanDialog ownRoom={ownRoom} initialName={newFloorplan.pin && newFloorplan.pin.label !== 'New Pin' ? newFloorplan.pin.label : ''}
          placeName={maps.find(m => m.id === newFloorplan.parentId)?.name}
          onCreate={handleCreateFloorplan} onCancel={() => setNewFloorplan(null)} />
      )}
      {namePrompt && (
        <NameDialog label={namePrompt.label} initialValue={namePrompt.initialValue} submitLabel={namePrompt.submitLabel} onSubmit={closeNamePrompt} onCancel={() => closeNamePrompt(null)} />
      )}
      {picture && activeMap && <MapPictureDialog map={activeMap} maker={pictureRef} onClose={() => setPicture(false)} />}
    </div>
  );
}