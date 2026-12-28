import LoadingTale from '@/components/LoadingTale';
import React, { Suspense, lazy, useState, useEffect } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { homePath, universeOf } from '@/lib/room/officeRef';
import { parseRef, roomPath } from '@/lib/room/officeRef';
import { base44 } from '@/api/base44Client';
import { untouched } from '@/lib/sea/cards';
import { newestDesign } from '@/hooks/useRoomDesign';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import { Globe2, BookOpen, Clock, Map as MapIcon, Network, Settings as SettingsIcon, Coins, Lock, LayoutDashboard, FileText, Briefcase, MonitorCog } from 'lucide-react';
import { useTheme } from '@/lib/ThemeContext';
import { applyWorldTheme } from '@/lib/applyWorldTheme';
import { FEATURE_UNLOCK_LEVELS, getNumericLevel, isFeatureUnlocked } from '@/lib/evolutionDefaults';
import RegistryNameTag from '@/components/RegistryNameTag';
import { buildRegistryNames, displayName } from '@/lib/registryNames';
import BackLink from '@/components/BackLink';
import { usePageLabel } from '@/lib/navHistory';
import { useAIEnabled } from '@/lib/aiSettings';
import LoreLibrarian from '@/components/LoreLibrarian';
import { markPlanetVisited } from '@/lib/recentPlanets';

import { parseOffice } from '@/lib/room/design';
import { inComputer } from '@/lib/room/computer';

const PlanetRoom = lazy(() => import('@/components/room/PlanetRoom'));

export default function WorldHub() {
  const { id } = useParams();
  const [world, setWorld] = useState(null);
  const [worlds, setWorlds] = useState([]);
  // Office or ordinary page: remembered with the planet, so it is the same on every device.
  const [params, setParams] = useSearchParams();
  const [noGraphics, setNoGraphics] = useState(false);
  const enterRoom = () => { const room_design = JSON.stringify({ ...parseOffice(newestDesign('World', world)), view: 'office' }); setWorld((w) => ({ ...w, room_design })); setNoGraphics(false); base44.entities.World.update(id, { room_design }).catch((err) => console.error('View choice not saved', err)); };
  usePageLabel(world?.name);
  const [universe, setUniverse] = useState(null);
  const [loreCount, setLoreCount] = useState(0);
  const [maps, setMaps] = useState([]);
  const [recentEntries, setRecentEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const aiEnabled = useAIEnabled();
  const [evolutionLevels, setEvolutionLevels] = useState([]);
  const { setThemeName, setCustomAccent } = useTheme();
  const themeApi = useTheme();

  const [registryName, setRegistryName] = useState('');

  const navigate = useNavigate(), of = universeOf(id); // a universe standing in for a planet: its own page
  useEffect(() => {
    if (of) navigate(homePath(id), { replace: true }); else loadData();
  }, [id]);

  const loadData = async () => {
    try {
      const w = await base44.entities.World.get(id);
      setWorld(w);
      markPlanetVisited(w);
      const u = await base44.entities.Universe.get(w.universe_id);
      setUniverse(u);
      const universeWorlds = await base44.entities.World.filter({ universe_id: w.universe_id });
      setWorlds(universeWorlds);
      setRegistryName(buildRegistryNames(universeWorlds)[w.id] || '');
      applyWorldTheme(themeApi, w, u);
      const allLore = await base44.entities.LoreEntry.filter({ world_id: id }, '-created_date');
      setRecentEntries(allLore.filter((e) => !untouched(e)).slice(0, 5)); // (not the sea creatures every planet is given)
      setLoreCount(allLore.length);
      const m = await base44.entities.WorldMap.filter({ world_id: id });
      setMaps(m);
      const lvls = await base44.entities.EvolutionLevel.filter({ universe_id: w.universe_id });
      setEvolutionLevels(lvls);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingTale />
      </div>
    );
  }

  const worldLevel = evolutionLevels.find((l) => l.id === world?.evolution_level_id);
  const numericLevel = worldLevel ? getNumericLevel(worldLevel.level) : 0;

  if (world && !inComputer && !noGraphics && (params.get('view') === 'office' || parseOffice(world.room_design).view === 'office')) {
    const ref = parseRef(world.office_room); if (ref?.plan && maps.some((m) => m.id === ref.map_id)) return <Navigate to={roomPath(id, ref)} replace />; // its control room is a room of a floorplan
    return (
      <Suspense fallback={<div className="flex h-screen items-center justify-center bg-black text-white"><LoadingTale /></div>}>
        <PlanetRoom key={id} world={world} worlds={worlds} maps={maps} level={numericLevel} aiEnabled={aiEnabled}
          onWorld={(patch) => setWorld((w) => ({ ...w, ...patch }))} onRefresh={loadData} onNoGraphics={() => setNoGraphics(true)}
          onClassic={() => { setParams({}, { replace: true }); setWorld((w) => ({ ...w, room_design: JSON.stringify({ ...parseOffice(w.room_design), view: 'classic' }) })); }} />
      </Suspense>
    );
  }

  const categoryCounts = {};
  recentEntries.forEach(e => { categoryCounts[e.category] = (categoryCounts[e.category] || 0) + 1; });

  return (
    <div className="flex h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <aside className="app-rail fixed left-0 top-0 z-30 flex h-screen w-60 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 px-5 py-5 border-b" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>The Guardian of Lore</span>
        </Link>
        <div className="flex-1 overflow-y-auto p-4">
          <BackLink fallback={`/universe/${world?.universe_id}/home`} fallbackLabel={universe?.name} />
          <h2 className="mt-1 font-bold" style={{ color: 'hsl(var(--foreground))' }}>{world?.name}</h2>
        </div>
        <div className="space-y-1 border-t p-3" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          {world?.enable_map !== false && isFeatureUnlocked('map', numericLevel) && (
            <Link to={`/world/${id}/map`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <MapIcon className="h-4 w-4" /> Map Studio
            </Link>
          )}
          {world?.enable_lore !== false && isFeatureUnlocked('lore', numericLevel) && (
            <Link to={`/world/${id}/lore`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <BookOpen className="h-4 w-4" /> Lore Library
            </Link>
          )}
          {world?.enable_lore !== false && isFeatureUnlocked('lore', numericLevel) && (
            <Link to={`/world/${id}/boards`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <LayoutDashboard className="h-4 w-4" /> Boards
            </Link>
          )}
          {world?.enable_lore !== false && isFeatureUnlocked('lore', numericLevel) && (
            <Link to={`/world/${id}/documents`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <FileText className="h-4 w-4" /> Documents
            </Link>
          )}
          {world?.enable_timeline !== false && isFeatureUnlocked('timeline', numericLevel) && (
            <Link to={`/world/${id}/timeline`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <Clock className="h-4 w-4" /> Timeline
            </Link>
          )}
          {world?.enable_taxonomy !== false && isFeatureUnlocked('taxonomy', numericLevel) && (
            <Link to={`/world/${id}/taxonomy`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <Network className="h-4 w-4" /> Taxonomy
            </Link>
          )}
          {world?.enable_economy !== false && isFeatureUnlocked('economy', numericLevel) && (
            <Link to={`/world/${id}/economy`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
              <Coins className="h-4 w-4" /> Resource Bank
            </Link>
          )}
          <Link to={`/world/${id}/settings`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
            <SettingsIcon className="h-4 w-4" /> Settings
          </Link>
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="flex-1 ml-60 overflow-y-auto">
        <div className="mx-auto max-w-5xl p-8">
          <div className="mb-8">
            <div className="flex items-center gap-3">
              {aiEnabled && (
                <div className="order-last ml-auto self-start">
                  <LoreLibrarian worldId={id} universeId={world?.universe_id} worldName={world?.name} buttonLabel="Ask the Librarian" />
                </div>
              )}
              {world?.cover_image && <img src={world.cover_image} alt="" className="h-16 w-16 rounded-xl object-cover" />}
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-4xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>{displayName(world, { [world?.id]: registryName })}</h1>
                  {worldLevel && (
                    <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium" style={{ background: worldLevel.color || 'hsl(var(--primary))', color: 'white' }}>
                      Level {worldLevel.level}: {worldLevel.name}
                    </span>
                  )}
                </div>
                <RegistryNameTag designation={registryName} shownName={displayName(world, { [world?.id]: registryName })} className="text-sm" />
                {world?.description && <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{world.description}</p>}
              </div>
            </div>
          </div>

          {!inComputer && world && (
            <button onClick={enterRoom} className="mb-4 flex w-full items-center gap-4 rounded-xl border p-6 text-left transition-all hover:shadow-lg" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--primary))' }}>
              <MonitorCog className="h-9 w-9 shrink-0" style={{ color: 'hsl(var(--primary))' }} />
              <span><span className="block text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>Planetary Control Room</span>
                <span className="block text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Step inside a 3D room where everything on this planet is close at hand, and the windows look out from its place on your map. Under Edit room, choose from 20 kinds of room, from an office to a dragon’s hoard.</span></span>
            </button>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              { key: 'map', icon: MapIcon, title: 'Map Studio', desc: 'Generate, paint, and annotate world maps', to: `/world/${id}/map` },
              { key: 'lore', icon: BookOpen, title: 'Lore Library', desc: `${loreCount} entries across all categories`, to: `/world/${id}/lore` },
              { key: 'timeline', icon: Clock, title: 'Timeline', desc: 'Chronological events for this planet', to: `/world/${id}/timeline` },
              { key: 'taxonomy', icon: Network, title: 'Taxonomy', desc: 'Custom biological classifications for this world', to: `/world/${id}/taxonomy` },
              { key: 'economy', icon: Coins, title: 'Resource Bank', desc: 'Resources, trade goods, currencies, and commodities', to: `/world/${id}/economy` },
              { key: 'careers', gate: 'economy', icon: Briefcase, title: 'Careers', desc: 'Jobs and job groups, with duties and descriptions', to: `/world/${id}/economy?tab=careers` },
              { key: 'boards', gate: 'lore', icon: LayoutDashboard, title: 'Boards', desc: 'Arrange and connect lore, pictures, notes, links and maps', to: `/world/${id}/boards` },
              { key: 'documents', gate: 'lore', icon: FileText, title: 'Documents', desc: 'Write documents, keep spreadsheets, mark up PDFs, and link them to lore, events and boards', to: `/world/${id}/documents` },
            ].filter((f) => world?.[`enable_${f.gate || f.key}`] !== false).map((f) => {
              const unlocked = isFeatureUnlocked(f.gate || f.key, numericLevel);
              if (!unlocked) {
                return (
                  <div key={f.key} className="rounded-xl border p-6 opacity-50" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
                    <Lock className="mb-3 h-8 w-8" style={{ color: 'hsl(var(--muted-foreground))' }} />
                    <h3 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{f.title}</h3>
                    <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Unlocks at Level {FEATURE_UNLOCK_LEVELS[f.gate || f.key]}</p>
                  </div>
                );
              }
              return (
                <Link key={f.key} to={f.to} className="group rounded-xl border p-6 transition-all hover:scale-[1.02] hover:shadow-lg" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
                  <f.icon className="mb-3 h-8 w-8" style={{ color: 'hsl(var(--primary))' }} />
                  <h3 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{f.title}</h3>
                  <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{f.desc}</p>
                </Link>
              );
            })}
          </div>

          {recentEntries.length > 0 && (
            <div className="mt-8">
              <h2 className="mb-4 text-xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>Recent Lore Entries</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {recentEntries.map(e => (
                  <Link key={e.id} to={`/world/${id}/lore/${e.id}`} className="flex items-center gap-3 rounded-lg border p-3 hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>
                    {e.cover_image && <img src={e.cover_image} alt="" className="h-12 w-12 rounded-lg object-cover" />}
                    <div>
                      <h4 className="font-medium" style={{ color: 'hsl(var(--foreground))' }}>{e.title}</h4>
                      <span className="text-xs capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>{e.custom_category || e.category}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

    </div>
  );
}