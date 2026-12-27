import LoadingTale from '@/components/LoadingTale';
import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import { Globe2, Plus, Pencil, Sparkles, Rocket, Clock, Settings as SettingsIcon, Leaf, ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/lib/ThemeContext';
import { applyUniverseTheme } from '@/lib/applyWorldTheme';
import { DEFAULT_EVOLUTION_LEVELS } from '@/lib/evolutionDefaults';
import EvolutionLevelEditor from '@/components/EvolutionLevelEditor';
import RegistryPlanets from '@/components/universe/RegistryPlanets';
import { formatUniversalStardate } from '@/lib/universalStardate';
import RegistryNameTag from '@/components/RegistryNameTag';
import { buildRegistryNames, displayName } from '@/lib/registryNames';
import BackLink from '@/components/BackLink';
import { usePageLabel } from '@/lib/navHistory';
import { bodyColor } from '@/lib/planetTextures';
import { canHaveLevel } from '@/lib/bodyRules';
import { askDeleteLevel } from '@/lib/planetLevels';

export default function PlanetaryRegistry() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { setThemeName, theme } = useTheme();
  const themeApi = useTheme();
  const [universe, setUniverse] = useState(null);
  const [levels, setLevels] = useState([]);
  const [worlds, setWorlds] = useState([]); // those that can have a level
  const [bodies, setBodies] = useState([]);
  const [systems, setSystems] = useState([]);
  const [params, setParams] = useSearchParams();
  const section = params.get('section') === 'levels' ? 'levels' : 'planets';
  const [registryNames, setRegistryNames] = useState({});
  const [levelEvents, setLevelEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingLevel, setEditingLevel] = useState(null);
  const [showEditor, setShowEditor] = useState(false);

  usePageLabel('Planetary Registry');
  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    try {
      const u = await base44.entities.Universe.get(id);
      setUniverse(u);
      applyUniverseTheme(themeApi, u);
      const [lvls, wlds, evs, syss] = await Promise.all([
        base44.entities.EvolutionLevel.filter({ universe_id: id }),
        base44.entities.World.filter({ universe_id: id }),
        base44.entities.TimelineEvent.filter({ universe_id: id }),
        base44.entities.SolarSystem.filter({ universe_id: id }),
      ]);
      setBodies(wlds);
      setSystems(syss);
      setLevelEvents(evs.filter((e) => e.level_id));
      setLevels(lvls.sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)));
      setRegistryNames(buildRegistryNames(wlds));
      setWorlds(wlds.filter(canHaveLevel));
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const sortedLevels = [...levels].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));

  // The event that marked this level for a planet, so the date it got there is visible
  const reachedMark = (world, level) => levelEvents
    .filter((e) => e.world_id === world.id && e.level_id === level.id)
    .sort((a, b) => (a.universal_stardate ?? 0) - (b.universal_stardate ?? 0))[0] || null;

  const handleSeedDefaults = async () => {
    try {
      await base44.entities.EvolutionLevel.bulkCreate(
        DEFAULT_EVOLUTION_LEVELS.map((l) => ({ ...l, universe_id: id }))
      );
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveLevel = async (data) => {
    try {
      if (editingLevel?.id) {
        await base44.entities.EvolutionLevel.update(editingLevel.id, data);
      } else {
        await base44.entities.EvolutionLevel.create({ ...data, universe_id: id });
      }
      setShowEditor(false);
      setEditingLevel(null);
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteLevel = async (level) => {
    try {
      if (!(await askDeleteLevel(level))) return;
      setShowEditor(false);
      setEditingLevel(null);
      loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAssignLevel = async (worldId, levelId) => {
    try {
      await base44.entities.World.update(worldId, { evolution_level_id: levelId || '' });
      setWorlds((prev) => prev.map((w) => (w.id === worldId ? { ...w, evolution_level_id: levelId || '' } : w)));
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingTale />
      </div>
    );
  }

  return (
    <div className="flex h-screen" style={{ background: theme.bgGradient }}>
      <aside className="app-rail fixed left-0 top-0 z-30 flex h-screen w-60 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 border-b px-5 py-5" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>The Guardian of Lore</span>
        </Link>
        <div className="p-4">
          <BackLink fallback={`/universe/${id}`} fallbackLabel={universe?.name} />
          <h2 className="mt-1 font-bold" style={{ color: 'hsl(var(--foreground))' }}>Planetary Registry</h2>
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-4">
          <p className="text-xs opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Every planet, moon and star in this universe, with its settings, appearance and orbit. The evolution levels have a section of their own.
          </p>
        </div>
        <div className="space-y-1 border-t p-3" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <Link to={`/universe/${id}`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
            <Globe2 className="h-4 w-4" /> Universe View
          </Link>
          <Link to={`/universe/${id}/timeline`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
            <Clock className="h-4 w-4" /> Timeline
          </Link>
          <Link to={`/universe/${id}/taxonomy`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
            <Leaf className="h-4 w-4" /> Taxonomy
          </Link>
          <Link to={`/universe/${id}/settings`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
            <SettingsIcon className="h-4 w-4" /> Settings
          </Link>
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="ml-60 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-4xl p-8">
          <div className="mb-8 flex items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>Intergalactic Planetary Registry</h1>
              <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {universe?.name}
              </p>
            </div>
          </div>

          <div role="tablist" className="mb-6 flex gap-1 border-b" style={{ borderColor: 'hsl(var(--border))' }}>
            {[['planets', 'Planets and other bodies'], ['levels', 'Evolution levels']].map(([k, label]) => (
              <button key={k} role="tab" aria-selected={section === k} onClick={() => setParams(k === 'levels' ? { section: k } : {}, { replace: true })} className="-mb-px border-b-2 px-4 py-2.5 text-sm font-medium"
                style={{ borderColor: section === k ? 'hsl(var(--primary))' : 'transparent', color: section === k ? 'hsl(var(--foreground))' : 'hsl(var(--muted-foreground))' }}>{label}</button>
            ))}
          </div>

          {section === 'planets' && <RegistryPlanets universeId={id} worlds={bodies} systems={systems} levels={sortedLevels} names={registryNames} onChanged={loadData} />}

          {section === 'levels' && (<>
          <div className="mb-6 flex items-start justify-between gap-4">
            <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>The scale civilizations climb in this universe. Each planet can be given a level, which decides the tools it has.</p>
            <div className="flex shrink-0 gap-2">
              {levels.length === 0 && (
                <Button variant="outline" className="gap-2" onClick={handleSeedDefaults}>
                  <Sparkles className="h-4 w-4" /> Seed Default Levels
                </Button>
              )}
              <Button className="gap-2" onClick={() => { setEditingLevel(null); setShowEditor(true); }}>
                <Plus className="h-4 w-4" /> Add Level
              </Button>
            </div>
          </div>

          {levels.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed p-12 text-center" style={{ borderColor: 'hsl(var(--border))' }}>
              <ClipboardList className="mx-auto h-12 w-12 opacity-30" style={{ color: 'hsl(var(--muted-foreground))' }} />
              <h3 className="mt-4 text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>No Evolution Levels Defined</h3>
              <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Create custom evolution levels or seed the standard 0–X scale to get started.
              </p>
              <Button className="mt-4 gap-2" onClick={handleSeedDefaults}>
                <Sparkles className="h-4 w-4" /> Seed Default Levels
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {sortedLevels.map((lvl) => {
                const planets = worlds.filter((w) => w.evolution_level_id === lvl.id);
                return (
                  <div key={lvl.id} className="rounded-xl border p-5" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
                    <div className="flex items-start gap-4">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-2xl font-bold text-white" style={{ background: lvl.color }}>
                        {lvl.level}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{lvl.name}</h3>
                          <Button variant="ghost" size="sm" className="gap-1" onClick={() => { setEditingLevel(lvl); setShowEditor(true); }}>
                            <Pencil className="h-3 w-3" /> Edit
                          </Button>
                        </div>
                        <p className="mt-1 text-sm leading-relaxed" style={{ color: 'hsl(var(--muted-foreground))' }}>{lvl.description}</p>

                        {planets.length > 0 && (
                          <div className="mt-3">
                            <p className="mb-1 text-xs uppercase tracking-wider opacity-50" style={{ color: 'hsl(var(--foreground))' }}>
                              Planets at this level ({planets.length})
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {planets.map((p) => {
                                const mark = reachedMark(p, lvl);
                                return (
                                <Link key={p.id} to={`/world/${p.id}`}
                                  onContextMenu={(e) => { e.preventDefault(); handleAssignLevel(p.id, ''); }}
                                  className="flex items-start gap-2 rounded-lg border px-3 py-1.5 text-sm hover:opacity-70 transition-opacity"
                                  style={{ borderColor: 'hsl(var(--border))' }}
                                  title="Click to open hub · Right-click to remove from level">
                                  <Rocket className="mt-0.5 h-3 w-3 shrink-0 opacity-50" />
                                  <span className="flex flex-col">
                                    <span style={{ color: 'hsl(var(--foreground))' }}>{displayName(p, registryNames)}</span>
                                    <RegistryNameTag designation={registryNames[p.id]} shownName={displayName(p, registryNames)} className="text-[10px]" />
                                    {mark && (
                                      <span className="text-[10px] tabular-nums" style={{ color: 'hsl(var(--muted-foreground))' }}>
                                        Reached {formatUniversalStardate(mark.universal_stardate, universe)} · {mark.title}
                                      </span>
                                    )}
                                  </span>
                                </Link>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {levels.length > 0 && worlds.filter((w) => !w.evolution_level_id).length > 0 && (
            <section className="mt-10">
              <h2 className="mb-4 text-xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>Planet Assignments</h2>
              <p className="mb-4 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                Assign each planet its current evolution level.
              </p>
              <div className="space-y-2">
                {worlds.filter((w) => !w.evolution_level_id).map((w) => (
                  <div key={w.id} className="flex items-center gap-3 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
                    <div className="h-6 w-6 shrink-0 rounded-full border-2" style={{ background: bodyColor(w), borderColor: 'hsl(var(--border))' }} />
                    <Link to={`/world/${w.id}`} className="flex flex-1 flex-col truncate text-sm font-medium hover:opacity-70" style={{ color: 'hsl(var(--foreground))' }}>
                      {displayName(w, registryNames)}
                      <RegistryNameTag designation={registryNames[w.id]} shownName={displayName(w, registryNames)} className="text-[10px] font-normal" />
                    </Link>
                    <select
                      value={w.evolution_level_id || ''}
                      onChange={(e) => handleAssignLevel(w.id, e.target.value)}
                      className="rounded-md border bg-transparent px-3 py-1.5 text-sm"
                      style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}
                    >
                      <option value="">— Unassigned —</option>
                      {sortedLevels.map((lvl) => (
                        <option key={lvl.id} value={lvl.id}>Level {lvl.level}: {lvl.name}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </section>
          )}
          </>)}
        </div>
      </main>

      {showEditor && (
        <EvolutionLevelEditor
          entry={editingLevel}
          onClose={() => { setShowEditor(false); setEditingLevel(null); }}
          onSave={handleSaveLevel}
          onDelete={editingLevel ? handleDeleteLevel : undefined}
        />
      )}
    </div>
  );
}