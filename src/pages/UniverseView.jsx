import LoadingTale from '@/components/LoadingTale';
import React, { lazy, Suspense, useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { newestDesign } from '@/hooks/useRoomDesign';
import { parseDesign } from '@/lib/room/design';
import { inComputer, tellRoom } from '@/lib/room/computer';
import UniverseScene from '@/components/UniverseScene';
import PlanetDetailsCard from '@/components/PlanetDetailsCard';
import WorldEditorModal from '@/components/WorldEditorModal';
import { moveBody } from '@/lib/moveBody';
import { findSystemCenter } from '@/lib/systemCenter';
import SolarSystemModal from '@/components/SolarSystemModal';
import GalaxyModal from '@/components/GalaxyModal';
import { Button } from '@/components/ui/button';
import { Plus, Globe2, Settings as SettingsIcon, Maximize2, Orbit, Rocket, Pause, Play, PanelLeftClose, PanelLeftOpen, ChevronDown, ChevronRight, Calendar, Gauge, Star, LayoutTemplate, Atom, SquareArrowOutUpRight, Home } from 'lucide-react';
import { openInNewTab } from '@/lib/newTab';
import { onDesktop } from '@/lib/desktop';
import CelestialDateSaver from '@/components/CelestialDateSaver';
import StardateControl from '@/components/StardateControl';
import GlobalTradeManager from '@/components/GlobalTradeManager';
import { useTheme } from '@/lib/ThemeContext';
import { applyUniverseTheme } from '@/lib/applyWorldTheme';
import UniverseSearchBar from '@/components/UniverseSearchBar';
import LoreLibrarian from '@/components/LoreLibrarian';
import GalaxyTreeItem from '@/components/GalaxyTreeItem';
import SystemTreeRow from '@/components/SystemTreeRow';
import SpaceTemplatesModal from '@/components/SpaceTemplatesModal';
import BranchUniverseModal from '@/components/BranchUniverseModal';
import { useUniverseTradeRoutes } from '@/hooks/useTradeRoutes';
import { buildRegistryNames } from '@/lib/registryNames';
import { moveUniverse } from '@/lib/worldTimeStore';
import { formatUniversalStardate, getCurrentStardate, ensureStardateAnchor, makeStardateAnchorUpdate } from '@/lib/universalStardate';
import { useAIEnabled } from '@/lib/aiSettings';
import { usePageLabel } from '@/lib/navHistory';
import { planetsOnly } from '@/lib/pocketUniverses';

const UniverseRoom = lazy(() => import('@/components/room/UniverseRoom'));
const VIEW_KEY = 'gol-universe-view'; // 'ship' or 'classic': the latest choice, for universes with none of their own
const chosenView = () => { try { return localStorage.getItem(VIEW_KEY) || 'ship'; } catch { return 'ship'; } };

export default function UniverseView() {
  const aiEnabled = useAIEnabled();
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // Out of the ship, through its space hatch.
  const outside = params.get('view') === 'space';
  const fromShip = useRef(false);
  const goOutside = () => { fromShip.current = true; setSidebarCollapsed(true); setFocusSystemId(null); setSelectedWorld(null); setParams({ view: 'space' }); };
  const backAboard = () => { if (fromShip.current) { fromShip.current = false; navigate(-1); } else chooseView('ship'); };
  const [universe, setUniverse] = useState(null);
  // Ship or Classic is remembered with the universe, so it is the same on every device.
  const byDoor = !!useLocation().state?.hall; // through its door in the Akashic Records, which leads into the control room
  const [picked, setView] = useState(byDoor ? 'ship' : null);
  const view = picked || parseDesign(universe?.room_design).view || chosenView();
  useEffect(() => { tellRoom('universe', id); }, [id]);
  const chooseView = (v) => {
    try { localStorage.setItem(VIEW_KEY, v); } catch { /* storage unavailable */ }
    setView(v); setParams({}, { replace: true });
    const design = parseDesign(newestDesign('Universe', universe));
    if (design.view === v || !universe) return;
    const room_design = JSON.stringify({ ...design, view: v });
    setUniverse((u) => ({ ...u, room_design }));
    base44.entities.Universe.update(universe.id, { room_design }).catch((err) => console.error('View choice not saved', err));
  };
  const [worlds, setWorlds] = useState([]);
  const [evolutionLevels, setEvolutionLevels] = useState([]);
  const [worldMaps, setWorldMaps] = useState({});
  const [solarSystems, setSolarSystems] = useState([]);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [galaxies, setGalaxies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editingWorld, setEditingWorld] = useState(null);
  const [showCreateSystem, setShowCreateSystem] = useState(false);
  const [showCreateGalaxy, setShowCreateGalaxy] = useState(false);
  const [editingGalaxy, setEditingGalaxy] = useState(null);
  const [focusSystemId, setFocusSystemId] = useState(null);
  const [paused, setPaused] = useState(false);
  const [showOrbits, setShowOrbits] = useState(true);
  const [selectedWorld, setSelectedWorld] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => new URLSearchParams(window.location.search).get('view') === 'space');
  const [frozenSnapshot, setFrozenSnapshot] = useState(null);
  const [manualStardate, setManualStardate] = useState(null);
  // Opened from an event's cosmic date: hold the sky as it stood then.
  const momentId = params.get('event');
  useEffect(() => {
    if (!momentId) return undefined;
    let on = true;
    (async () => {
      try {
        const ev = await base44.entities.TimelineEvent.get(momentId);
        const at = ev.universal_stardate ?? (await base44.entities.CelestialSnapshot.filter({ event_id: momentId }))[0]?.universal_stardate;
        if (on && at != null) { setManualStardate(null); setFrozenSnapshot({ id: `event-${ev.id}`, name: ev.title, universal_stardate: at, timestamp: at }); }
      } catch (err) { console.error(err); }
    })();
    return () => { on = false; };
  }, [momentId]);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);
  const [showTradeManager, setShowTradeManager] = useState(false);
  const [spaceTemplatesTab, setSpaceTemplatesTab] = useState(null);
  const [showBranch, setShowBranch] = useState(false);
  const [collapsedSections, setCollapsedSections] = useState({});
  const [collapsedGalaxies, setCollapsedGalaxies] = useState({});
  const simTimeRef = useRef(null);
  const simElapsedRef = useRef(0);
  const snapshotRef = useRef(null);
  const { setThemeName, theme } = useTheme();
  const themeApi = useTheme();

  const universeTradeRoutes = useUniverseTradeRoutes(id, worlds, evolutionLevels);

  const toggleSection = (key) => setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  const toggleGalaxy = (id) => setCollapsedGalaxies((prev) => ({ ...prev, [id]: !prev[id] }));

  usePageLabel(universe?.name);
  useEffect(() => {
    loadData();
  }, [id]);

  // Persist the stardate so it carries over to the next visit and the timeline.
  const reanchorStardate = async (val) => {
    setUniverse((prev) => ({ ...prev, ...makeStardateAnchorUpdate(val) }));
    const patch = await moveUniverse(universe, val);
    setUniverse((prev) => ({ ...prev, ...patch }));
  };

  const loadData = async () => {
    try {
      const u = await ensureStardateAnchor(await base44.entities.Universe.get(id), base44);
      setUniverse(u);
      applyUniverseTheme(themeApi, u);
      const [systems, glx] = await Promise.all([
        base44.entities.SolarSystem.filter({ universe_id: id }),
        base44.entities.Galaxy.filter({ universe_id: id }),
      ]);
      setSolarSystems(systems);
      setGalaxies(glx);
      const [w, lvls] = await Promise.all([
        base44.entities.World.filter({ universe_id: id }),
        base44.entities.EvolutionLevel.filter({ universe_id: id }),
      ]);
      setWorlds(planetsOnly(w)); // pocket universes aren't bodies
      setEvolutionLevels(lvls);

      const habitable = w.filter((world) => (world.planet_type || 'habitable_planet') === 'habitable_planet');
      const mapsByWorld = {};
      await Promise.all(
        habitable.map(async (world) => {
          try {
            const maps = await base44.entities.WorldMap.filter({ world_id: world.id });
            mapsByWorld[world.id] = maps;
          } catch (e) {}
        })
      );
      setWorldMaps(mapsByWorld);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const handleCreateSystem = async (data, center) => {
    try {
      const sysData = { ...data, universe_id: id };
      if (!data.parent_body_id) {
        const count = solarSystems.length;
        const goldenAngle = 2.39996;
        const spacing = 70;
        const radius = spacing * Math.sqrt(count);
        sysData.position_x = radius * Math.cos(count * goldenAngle);
        sysData.position_z = radius * Math.sin(count * goldenAngle);
      }
      const sys = await base44.entities.SolarSystem.create(sysData);
      if (center) { await moveBody(center, worlds, sys.id); await loadData(); } else setSolarSystems((prev) => [...prev, sys]);
      setFocusSystemId(sys.id);
      setShowCreateSystem(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateGalaxy = async (data) => {
    try {
      const galaxy = await base44.entities.Galaxy.create({ ...data, universe_id: id });
      setGalaxies((prev) => [...prev, galaxy]);
      setShowCreateGalaxy(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handlePlanetClick = (world) => {
    setSelectedWorld(world);
  };

  const handlePlanetDoubleClick = (world) => {
    navigate(`/world/${world.id}`);
  };

  const handleSystemClick = (system) => {
    setFocusSystemId(system?.id || null);
  };

  const handleGalaxyClick = (galaxy) => {
    setEditingGalaxy(galaxy);
  };

  const handleUpdateGalaxy = async (data) => {
    try {
      const updated = await base44.entities.Galaxy.update(editingGalaxy.id, data);
      setGalaxies((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      setEditingGalaxy(null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteGalaxy = async (galaxyId) => {
    try {
      // its solar systems stay in the universe, outside any galaxy
      const inside = solarSystems.filter((s) => s.galaxy_id === galaxyId);
      if (inside.length) await base44.entities.SolarSystem.bulkUpdate(inside.map((s) => ({ id: s.id, galaxy_id: '' })));
      const rings = galaxies.filter((g) => g.parent_galaxy_id === galaxyId);
      if (rings.length) await base44.entities.Galaxy.bulkUpdate(rings.map((g) => ({ id: g.id, parent_galaxy_id: '' })));
      await base44.entities.Galaxy.delete(galaxyId);
      setSolarSystems((prev) => prev.map((s) => (s.galaxy_id === galaxyId ? { ...s, galaxy_id: '' } : s)));
      setGalaxies((prev) => prev.filter((g) => g.id !== galaxyId).map((g) => (g.parent_galaxy_id === galaxyId ? { ...g, parent_galaxy_id: '' } : g)));
      setEditingGalaxy(null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateWorld = async (worldId, updates) => {
    try {
      await base44.entities.World.update(worldId, updates);
      setWorlds((prev) => prev.map((w) => (w.id === worldId ? { ...w, ...updates } : w)));
    } catch (err) {
      console.error(err);
    }
  };

  const registryNames = useMemo(() => buildRegistryNames(worlds), [worlds]);

  const systemsByGalaxy = useMemo(() => {
    const map = {};
    const unassigned = [];
    solarSystems.forEach((s) => {
      if (s.galaxy_id) {
        if (!map[s.galaxy_id]) map[s.galaxy_id] = [];
        map[s.galaxy_id].push(s);
      } else {
        unassigned.push(s);
      }
    });
    return { byGalaxy: map, unassigned };
  }, [solarSystems]);

  const worldCountBySystem = useMemo(() => {
    const map = {};
    worlds.forEach((w) => {
      const sid = w.system_id || '__unassigned__';
      map[sid] = (map[sid] || 0) + 1;
    });
    return map;
  }, [worlds]);

  const worldsBySystem = useMemo(() => {
    const map = {};
    worlds.forEach((w) => { if (w.system_id) (map[w.system_id] = map[w.system_id] || []).push(w); });
    return map;
  }, [worlds]);

  const selectWorldInTree = (w) => { setFocusSystemId(w.system_id || null); setSelectedWorld(w); };

  const galaxyTree = useMemo(() => {
    const byParent = {};
    const topLevel = [];
    const allIds = new Set(galaxies.map((g) => g.id));
    galaxies.forEach((g) => {
      if (g.parent_galaxy_id && allIds.has(g.parent_galaxy_id)) {
        if (!byParent[g.parent_galaxy_id]) byParent[g.parent_galaxy_id] = [];
        byParent[g.parent_galaxy_id].push(g);
      } else {
        topLevel.push(g);
      }
    });
    return { topLevel, childrenByParent: byParent };
  }, [galaxies]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingTale />
      </div>
    );
  }

  if (inComputer) return <div className="flex h-screen items-center justify-center bg-black text-white"><LoadingTale /></div>; // the room is already there

  // The control room (a spaceship, unless another kind is chosen) is the way in, unless Classic was chosen or its hatch was opened.
  if (universe && view === 'ship' && !outside) {
    return (
      <Suspense fallback={<div className="flex h-screen items-center justify-center bg-black text-white"><LoadingTale /></div>}>
        <UniverseRoom key={id} byDoor={byDoor} universe={universe} worlds={worlds} systems={solarSystems} worldMaps={worldMaps}
          aiEnabled={aiEnabled && universe.enable_lore_oracle !== false}
          onRefresh={loadData} onUniverse={(patch) => setUniverse((u) => ({ ...u, ...patch }))}
          onClassic={() => { try { localStorage.setItem(VIEW_KEY, 'classic'); } catch { /* storage unavailable */ } setView('classic'); setParams({}, { replace: true }); }} onHatch={goOutside} onNoGraphics={() => setView('classic')} />
      </Suspense>
    );
  }

  const defaultSystemId = focusSystemId && focusSystemId !== '__all__' ? focusSystemId : (solarSystems[0]?.id || null);

  return (
    <div className="flex h-screen" style={{ background: theme.bgGradient }}>
      <aside
        className={`fixed left-0 top-0 z-30 flex h-screen flex-col border-r transition-all duration-200 ${sidebarCollapsed ? 'w-14' : 'w-60'}`}
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}
      >
        <div className={`flex border-b ${sidebarCollapsed ? 'flex-col items-center gap-3 px-2 py-4' : 'items-center gap-2 px-5 py-5'}`} style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
              <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
            </div>
            {!sidebarCollapsed && <span className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>The Guardian of Lore</span>}
          </Link>
          <button onClick={() => openInNewTab()} title={`Open this page in a new ${onDesktop ? 'window' : 'tab'}`} className={`rounded p-1 hover:bg-[hsl(var(--muted))] ${sidebarCollapsed ? '' : 'ml-auto'}`} style={{ color: 'hsl(var(--sidebar-foreground))' }}>
            <SquareArrowOutUpRight className="h-4 w-4" />
          </button>
          <button onClick={() => setSidebarCollapsed(c => !c)} className="rounded p-1 hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
            {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <div className={sidebarCollapsed ? 'px-2 pt-4' : 'px-4 pt-4'}>
          <div className={`flex gap-2 ${sidebarCollapsed ? 'flex-col' : ''}`}>
            <button
              onClick={() => setPaused((p) => !p)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-lg border py-2 text-sm font-medium transition-colors hover:bg-[hsl(var(--muted))] ${sidebarCollapsed ? 'px-0' : 'px-3'}`}
              style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--sidebar-foreground))' }}
            >
              {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              {!sidebarCollapsed && (paused ? 'Resume' : 'Pause')}
            </button>
          </div>
        </div>

        {!sidebarCollapsed && (
          <div className="px-4 pt-3">
            <div className="mb-3 overflow-hidden rounded-lg border" style={{ borderColor: 'hsl(var(--border))' }}>
            <button onClick={() => setControlsCollapsed(c => !c)}
              className="flex w-full items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium hover:opacity-80 focus:outline-none"
              style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--sidebar-foreground))' }}>
              {controlsCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              <Gauge className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} />
              Speed & Stardate
              <span className="ml-auto tabular-nums opacity-60">{speedMultiplier.toFixed(1)}×</span>
            </button>
            {!controlsCollapsed && (<div className="space-y-2 border-t p-2" style={{ borderColor: 'hsl(var(--border))' }}>
            <div className="rounded-lg border p-2.5" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
                <Gauge className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} />
                Orbit Speed
                <span className="ml-auto tabular-nums opacity-60">{speedMultiplier.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min="0"
                max="5"
                step="0.1"
                value={speedMultiplier}
                onChange={(e) => setSpeedMultiplier(parseFloat(e.target.value))}
                className="w-full accent-[hsl(var(--primary))]"
              />
              <div className="mt-1 flex justify-between text-[10px] opacity-40" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
                <button onClick={() => setSpeedMultiplier(0)} className="hover:opacity-80">0×</button>
                <button onClick={() => setSpeedMultiplier(1)} className="hover:opacity-80">1×</button>
                <button onClick={() => setSpeedMultiplier(3)} className="hover:opacity-80">3×</button>
                <button onClick={() => setSpeedMultiplier(5)} className="hover:opacity-80">5×</button>
              </div>
            </div>
            <StardateControl
              universe={universe}
              frozenStardate={manualStardate}
              onJumpToStardate={(val) => { setManualStardate(val); setPaused(false); reanchorStardate(val); }}
              onResumeLive={() => { if (manualStardate != null) reanchorStardate(manualStardate); setManualStardate(null); setFrozenSnapshot(null); }}
            />
            </div>)}
            </div>
            <UniverseSearchBar
              universeId={id}
              worlds={worlds}
              onSelectWorld={(w) => { setFocusSystemId(w.system_id || null); setSelectedWorld(w); }}
              onSelectLore={(e) => navigate(`/world/${e.world_id}/lore/${e.id}`)}
            />
          </div>
        )}

        <div className={`flex-1 overflow-y-auto p-4 ${sidebarCollapsed ? 'hidden' : ''}`}>
          <h2 className="mb-1 text-xs uppercase tracking-wider opacity-50" style={{ color: 'hsl(var(--foreground))' }}>Universe</h2>
          <p className="mb-4 font-bold" style={{ color: 'hsl(var(--foreground))' }}>{universe?.name}</p>


          {galaxies.length > 0 && (
            <div className="mb-4">
              <div className="mb-2 flex items-center justify-between">
                <button onClick={() => toggleSection('galaxies')} className="flex items-center gap-1 text-xs uppercase tracking-wider opacity-50 hover:opacity-80" style={{ color: 'hsl(var(--foreground))' }}>
                  {collapsedSections.galaxies ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  Galaxies
                </button>
                <button onClick={() => setShowCreateGalaxy(true)} className="rounded p-1 hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              {!collapsedSections.galaxies && (
                <div className="space-y-1">
                  {galaxyTree.topLevel.map((g) => (
                    <GalaxyTreeItem
                      key={g.id}
                      galaxy={g}
                      childrenByParent={galaxyTree.childrenByParent}
                      systemsByGalaxy={systemsByGalaxy.byGalaxy}
                      worldCountBySystem={worldCountBySystem}
                      collapsedGalaxies={collapsedGalaxies}
                      toggleGalaxy={toggleGalaxy}
                      focusSystemId={focusSystemId}
                      onFocusSystem={setFocusSystemId}
                      onEditGalaxy={setEditingGalaxy}
                      worldsBySystem={worldsBySystem}
                      onSelectWorld={selectWorldInTree}
                      onOpenWorld={handlePlanetDoubleClick}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {galaxies.length === 0 && (
            <div className="mb-4">
              <button onClick={() => setShowCreateGalaxy(true)} className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
                <Plus className="h-3.5 w-3.5" /> Create Galaxy
              </button>
            </div>
          )}

          {(systemsByGalaxy.unassigned.length > 0 || galaxies.length === 0) && (
            <div className="mb-4">
              <button onClick={() => toggleSection('independent')} className="mb-2 flex items-center gap-1 text-xs uppercase tracking-wider opacity-50 hover:opacity-80" style={{ color: 'hsl(var(--foreground))' }}>
                {collapsedSections.independent ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                {galaxies.length > 0 ? 'Independent Systems' : 'Solar Systems'}
              </button>
              {!collapsedSections.independent && (
                <div className="space-y-0.5">
                  {systemsByGalaxy.unassigned.map((sys) => (
                    <SystemTreeRow key={sys.id} system={sys} worlds={worldsBySystem[sys.id] || []} active={focusSystemId === sys.id}
                      onFocus={() => setFocusSystemId(sys.id)} onSelectWorld={selectWorldInTree} onOpenWorld={handlePlanetDoubleClick} />
                  ))}
                </div>
              )}
            </div>
          )}

          {worlds.filter((w) => !w.system_id).length > 0 && (
            <div className="mb-4">
              <button onClick={() => toggleSection('unassigned')} className="mb-2 flex items-center gap-1 text-xs uppercase tracking-wider opacity-50 hover:opacity-80" style={{ color: 'hsl(var(--foreground))' }}>
                {collapsedSections.unassigned ? <ChevronRight className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                Unassigned Bodies
              </button>
              {!collapsedSections.unassigned && (
                <div className="space-y-0.5">
                  {worlds.filter((w) => !w.system_id).map((b) => (
                    <button
                      key={b.id}
                      onClick={() => setEditingWorld(b)}
                      className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-[hsl(var(--muted))]"
                      style={{ color: 'hsl(var(--sidebar-foreground))' }}
                    >
                      <Rocket className="h-3 w-3 shrink-0 opacity-50" />
                      <span className="truncate">{b.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className={`space-y-1 border-t p-3 ${sidebarCollapsed ? 'flex flex-col items-center' : ''}`} style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <button onClick={outside ? backAboard : () => chooseView('ship')} className={`flex w-full items-center gap-2 rounded-lg py-2 text-sm hover:bg-[hsl(var(--muted))] ${sidebarCollapsed ? 'justify-center px-0' : 'px-3'}`} style={{ color: 'hsl(var(--sidebar-foreground))' }} title="Go aboard the spaceship">
            <Rocket className="h-4 w-4" />{!sidebarCollapsed && ' Control room'}
          </button>
          <Link to={`/universe/${id}/home`} className={`flex items-center gap-2 rounded-lg py-2 text-sm hover:bg-[hsl(var(--muted))] w-full ${sidebarCollapsed ? 'justify-center px-0' : 'px-3'}`} style={{ color: 'hsl(var(--sidebar-foreground))' }} title="Universe Home: every tool for this universe, and where you manage its galaxies, systems and bodies">
            <Home className="h-4 w-4" />{!sidebarCollapsed && ' Universe Home'}
          </Link>
          <Link to={`/universe/${id}/settings`} className={`flex items-center gap-2 rounded-lg py-2 text-sm hover:bg-[hsl(var(--muted))] ${sidebarCollapsed ? 'justify-center px-0' : 'px-3'}`} style={{ color: 'hsl(var(--sidebar-foreground))' }} title="Settings">
            <SettingsIcon className="h-4 w-4" /> {!sidebarCollapsed && 'Settings'}
          </Link>
        </div>
      </aside>

      <main className={`relative h-screen flex-1 overflow-hidden transition-all duration-200 ${sidebarCollapsed ? 'ml-14' : 'ml-60'}`}>
        <div className="absolute inset-0">
          <UniverseScene
            worlds={worlds}
            worldMaps={worldMaps}
            solarSystems={solarSystems}
            galaxies={galaxies}
            onPlanetClick={handlePlanetClick}
            onPlanetDoubleClick={handlePlanetDoubleClick}
            onSystemClick={handleSystemClick}
            onGalaxyClick={handleGalaxyClick}
            accentColor={theme.accent}
            onUpdateWorld={handleUpdateWorld}
            focusSystemId={focusSystemId}
            paused={paused}
            showOrbits={showOrbits}
            frozenTimestamp={manualStardate ?? frozenSnapshot?.universal_stardate ?? frozenSnapshot?.timestamp ?? null}
            speedMultiplier={speedMultiplier}
            tradeRoutes={universeTradeRoutes}
            simTimeRef={simTimeRef}
            simElapsedRef={simElapsedRef}
            initialSimTime={getCurrentStardate(universe)}
            snapshotRef={snapshotRef}
            fly={outside}
            onFly={() => setFocusSystemId(null)}
          />

          {selectedWorld && (
            <PlanetDetailsCard
              world={selectedWorld}
              parentName={worlds.find((w) => w.id === selectedWorld.parent_id)?.name}
              systemName={solarSystems.find((s) => s.id === selectedWorld.system_id)?.name}
              isCenter={!!selectedWorld.system_id && findSystemCenter(worlds.filter((w) => w.system_id === selectedWorld.system_id))?.id === selectedWorld.id}
              registryName={registryNames[selectedWorld.id]}
              evolutionLevel={evolutionLevels.find((l) => l.id === selectedWorld.evolution_level_id)}
              onClose={() => setSelectedWorld(null)}
              onEdit={(w) => { setSelectedWorld(null); setEditingWorld(w); }}
              onUpdateWorld={handleUpdateWorld}
            />
          )}
        </div>

        <div className="pointer-events-none absolute left-0 top-0 p-8">
          <h1 className="text-4xl font-bold max-sm:mt-24 max-sm:text-xl" style={{ color: 'hsl(var(--foreground))' }}>{universe?.name}</h1>
          {universe?.description && (
            <p className="mt-2 max-w-md text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{universe.description}</p>
          )}
          {(manualStardate != null || frozenSnapshot) && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium backdrop-blur-md"
              style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', border: '1px solid hsl(var(--border))' }}>
              <Star className="h-3 w-3" style={{ color: 'hsl(var(--primary))' }} />
              {manualStardate != null ? `Manual · ${formatUniversalStardate(manualStardate, universe)}` : 'Frozen alignment'}
            </div>
          )}
          {frozenSnapshot && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium backdrop-blur-md"
              style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', border: '1px solid hsl(var(--border))' }}>
              <Calendar className="h-3 w-3" style={{ color: 'hsl(var(--primary))' }} />
              {frozenSnapshot.name}
              <span className="opacity-50">· Frozen alignment</span>
            </div>
          )}
        </div>

        {aiEnabled && universe?.enable_lore_oracle !== false && (
          <div className="absolute bottom-6 right-6 pointer-events-auto">
            {/* the Lore Librarian, reading the whole universe (it replaced the Lore Oracle) */}
            <LoreLibrarian universeId={id} worldName="" buttonLabel="Ask the Librarian" />
          </div>
        )}

        {worlds.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <p className="text-lg opacity-50" style={{ color: 'hsl(var(--foreground))' }}>No celestial bodies yet — add one to begin</p>
            <Button onClick={() => setShowCreate(true)} className="mt-4 gap-2 pointer-events-auto">
              <Plus className="h-4 w-4" /> Create First Body
            </Button>
          </div>
        )}

        <div className="absolute right-6 top-6 flex gap-1 rounded-lg p-1 max-sm:left-3 max-sm:right-3 max-sm:top-3 max-sm:flex-wrap backdrop-blur-md pointer-events-auto"
          style={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))' }}>
          {outside && view === 'ship' && (<>
            <button onClick={backAboard} className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
              <Rocket className="h-3 w-3" /> Back to the control room
            </button>
            <div className="w-px" style={{ background: 'hsl(var(--border))' }} />
          </>)}
          <button onClick={() => setFocusSystemId('__all__')} className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium"
            style={focusSystemId === '__all__' ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
            <Maximize2 className="h-3 w-3" /> Show All
          </button>
          <div className="w-px" style={{ background: 'hsl(var(--border))' }} />

          <button onClick={() => setShowOrbits((s) => !s)} className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium"
            style={showOrbits ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { color: 'hsl(var(--muted-foreground))' }}>
            <Orbit className="h-3 w-3" /> Orbits
          </button>
          <div className="w-px" style={{ background: 'hsl(var(--border))' }} />
          <button onClick={() => setSpaceTemplatesTab('system')} className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium"
            style={{ color: 'hsl(var(--muted-foreground))' }}>
            <LayoutTemplate className="h-3 w-3" /> Templates
          </button>
          <button onClick={() => setSpaceTemplatesTab('realism')} className="flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium"
            style={{ color: 'hsl(var(--muted-foreground))' }}>
            <Atom className="h-3 w-3" /> Realism Check
          </button>
        </div>

        <div className="absolute right-6 top-20 max-sm:right-3 max-sm:top-40 flex flex-col items-end gap-2 pointer-events-auto">
          <CelestialDateSaver
            universeId={id}
            universe={universe}
            frozenSnapshot={frozenSnapshot}
            simTimeRef={simTimeRef}
            simElapsedRef={simElapsedRef}
            snapshotRef={snapshotRef}
            worlds={worlds}
            solarSystems={solarSystems}
            galaxies={galaxies}
            onLoadSnapshot={(snap) => { setFrozenSnapshot(snap); setPaused(false); }}
            onClearSnapshot={() => setFrozenSnapshot(null)}
          />
        </div>

        {showTradeManager && (
          <GlobalTradeManager
            universeId={id}
            universeName={universe?.name}
            onClose={() => setShowTradeManager(false)}
          />
        )}
        {spaceTemplatesTab && (
          <SpaceTemplatesModal
            universeId={id}
            initialTab={spaceTemplatesTab}
            worlds={worlds}
            solarSystems={solarSystems}
            galaxies={galaxies}
            onClose={() => setSpaceTemplatesTab(null)}
            onChanged={loadData}
          />
        )}
        {showBranch && (
          <BranchUniverseModal
            sourceUniverse={universe}
            universe={universe}
            onClose={() => setShowBranch(false)}
            onBranched={(created) => { setShowBranch(false); navigate(`/universe/${created.id}`); }}
          />
        )}
      </main>


      {showCreate && (
        <WorldEditorModal
          universeId={id}
          systemId={defaultSystemId}
          availableSystems={solarSystems}
          availableParents={worlds}
          onClose={() => setShowCreate(false)}
          onSave={() => loadData()}
        />
      )}
      {editingWorld && (
        <WorldEditorModal
          entry={editingWorld}
          universeId={id}
          systemId={editingWorld.system_id}
          availableSystems={solarSystems}
          availableParents={worlds.filter((w) => w.id !== editingWorld.id)}
          onClose={() => setEditingWorld(null)}
          onSave={() => loadData()}
        />
      )}
      {showCreateSystem && (
        <SolarSystemModal
          universeId={id}
          galaxies={galaxies}
          universeBodies={worlds.filter((w) => !w.system_id)}
          onClose={() => setShowCreateSystem(false)}
          onSave={handleCreateSystem}
        />
      )}
      {showCreateGalaxy && (
        <GalaxyModal
          availableGalaxies={galaxies}
          onClose={() => setShowCreateGalaxy(false)}
          onSave={handleCreateGalaxy}
        />
      )}
      {editingGalaxy && (
        <GalaxyModal
          entry={editingGalaxy}
          availableGalaxies={galaxies}
          onClose={() => setEditingGalaxy(null)}
          onSave={handleUpdateGalaxy}
          onDelete={handleDeleteGalaxy}
        />
      )}
    </div>
  );
}