import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { ChevronDown, ChevronRight, Sparkles, Rocket, ClipboardList, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DEFAULT_EVOLUTION_LEVELS } from '@/lib/evolutionDefaults';
import { formatUniversalStardate } from '@/lib/universalStardate';
import { planetSwatchCss } from '@/lib/planetStyle';

const CLASSIFIABLE_TYPES = ['habitable_planet', 'asteroid', 'comet'];

const parseHistory = (raw) => {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export default function RegistryPanel({ universeId }) {
  const [levels, setLevels] = useState([]);
  const [worlds, setWorlds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [collapsedLevels, setCollapsedLevels] = useState({});
  const [saving, setSaving] = useState(false);
  const [eventsById, setEventsById] = useState({});

  useEffect(() => { loadData(); }, [universeId]);

  const loadData = async () => {
    try {
      const [lvls, wlds, evs] = await Promise.all([
        base44.entities.EvolutionLevel.filter({ universe_id: universeId }),
        base44.entities.World.filter({ universe_id: universeId }),
        base44.entities.TimelineEvent.filter({ universe_id: universeId }),
      ]);
      setLevels(lvls.sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)));
      setWorlds(wlds.filter((w) => CLASSIFIABLE_TYPES.includes(w.planet_type)));
      setEventsById(Object.fromEntries(evs.map((e) => [e.id, e])));
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const sortedLevels = [...levels].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));

  const toggleLevel = (id) => setCollapsedLevels((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleSeedDefaults = async () => {
    setSaving(true);
    try {
      await base44.entities.EvolutionLevel.bulkCreate(
        DEFAULT_EVOLUTION_LEVELS.map((l) => ({ ...l, universe_id: universeId }))
      );
      loadData();
    } catch (err) { console.error(err); }
    setSaving(false);
  };

  // The event that marked this level for a planet (events drive the level now)
  const markFor = (world, level) => {
    const fromEvents = Object.values(eventsById)
      .filter((e) => e.world_id === world.id && e.level_id === level.id)
      .sort((a, b) => (a.universal_stardate ?? 0) - (b.universal_stardate ?? 0))[0];
    if (fromEvents) return { stardate: fromEvents.universal_stardate, title: fromEvents.title };
    // Legacy marks recorded before levels were tied to events
    const legacy = parseHistory(world.level_history).find((h) => h.level_id === level.id);
    if (!legacy) return null;
    return { stardate: legacy.stardate, title: eventsById[legacy.event_id]?.title || '' };
  };

  const handleAssignLevel = async (worldId, levelId) => {
    try {
      await base44.entities.World.update(worldId, { evolution_level_id: levelId || '' });
      setWorlds((prev) => prev.map((w) => (w.id === worldId ? { ...w, evolution_level_id: levelId || '' } : w)));
    } catch (err) { console.error(err); }
  };

  if (loading) {
    return <div className="py-8 text-center text-sm opacity-50">Loading registry...</div>;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Civilization levels for classifiable bodies (planets, asteroids, comets). Levels are system-defined and cannot be modified.
        </p>
        <div className="flex gap-2 shrink-0">
          {levels.length === 0 && (
            <Button variant="outline" size="sm" className="gap-1" onClick={handleSeedDefaults} disabled={saving}>
              <Sparkles className="h-3 w-3" /> Seed Defaults
            </Button>
          )}
        </div>
      </div>

      {sortedLevels.length === 0 ? (
        <div className="rounded-xl border-2 border-dashed p-8 text-center" style={{ borderColor: 'hsl(var(--border))' }}>
          <ClipboardList className="mx-auto h-10 w-10 opacity-30" style={{ color: 'hsl(var(--muted-foreground))' }} />
          <p className="mt-3 text-sm opacity-60">No civilization levels defined yet.</p>
          <Button className="mt-3 gap-1" size="sm" onClick={handleSeedDefaults} disabled={saving}>
            <Sparkles className="h-3 w-3" /> Seed Default Levels
          </Button>
        </div>
      ) : (
        sortedLevels.map((lvl) => {
          const planets = worlds.filter((w) => w.evolution_level_id === lvl.id);
          const isCollapsed = collapsedLevels[lvl.id];
          return (
            <div key={lvl.id} className="rounded-xl border" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
              <>
                  <div className="flex items-center gap-3 p-4">
                    <button
                      onClick={() => toggleLevel(lvl.id)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left"
                    >
                      {planets.length > 0 ? (
                        isCollapsed ? <ChevronRight className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />
                      ) : <span className="w-4 shrink-0" />}
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-lg font-bold text-white" style={{ background: lvl.color }}>
                        {lvl.level}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-medium truncate" style={{ color: 'hsl(var(--card-foreground))' }}>{lvl.name}</div>
                        <p className="text-xs truncate" style={{ color: 'hsl(var(--muted-foreground))' }}>
                          {planets.length} {planets.length !== 1 ? 'bodies' : 'body'} assigned
                        </p>
                      </div>
                    </button>
                    <Lock className="h-3.5 w-3.5 shrink-0 opacity-30" style={{ color: 'hsl(var(--muted-foreground))' }} />
                  </div>

                  {!isCollapsed && (
                    <div className="border-t px-4 pb-3 pt-3" style={{ borderColor: 'hsl(var(--border))' }}>
                      {lvl.description && (
                        <p className="mb-3 text-sm leading-relaxed" style={{ color: 'hsl(var(--muted-foreground))' }}>{lvl.description}</p>
                      )}
                      {planets.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {planets.map((p) => {
                            const mark = markFor(p, lvl);
                            return (
                              <Link key={p.id} to={`/world/${p.id}`}
                                onContextMenu={(e) => { e.preventDefault(); handleAssignLevel(p.id, ''); }}
                                className="flex items-start gap-2 rounded-lg border px-3 py-1.5 text-sm hover:opacity-70 transition-opacity"
                                style={{ borderColor: 'hsl(var(--border))' }}
                                title="Click to open hub · Right-click to remove from level">
                                <Rocket className="mt-0.5 h-3 w-3 shrink-0 opacity-50" />
                                <span className="flex flex-col">
                                  <span style={{ color: 'hsl(var(--foreground))' }}>{p.name}</span>
                                  {mark && (
                                    <span className="text-[10px] tabular-nums" style={{ color: 'hsl(var(--muted-foreground))' }}>
                                      Reached {formatUniversalStardate(mark.stardate)}{mark.title ? ` · ${mark.title}` : ''}
                                    </span>
                                  )}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs opacity-40">No bodies assigned to this level.</p>
                      )}
                    </div>
                  )}
                </>
            </div>
          );
        })
      )}

      {sortedLevels.length > 0 && worlds.filter((w) => !w.evolution_level_id).length > 0 && (
        <div className="mt-4 rounded-xl border p-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Assign Bodies
          </p>
          <div className="space-y-2">
            {worlds.filter((w) => !w.evolution_level_id).map((w) => (
              <div key={w.id} className="flex items-center gap-3">
                <div className="h-5 w-5 shrink-0 rounded-full border-2" style={{ background: planetSwatchCss(w, '#7C3AED'), borderColor: 'hsl(var(--border))' }} />
                <Link to={`/world/${w.id}`} className="flex-1 truncate text-sm font-medium hover:opacity-70" style={{ color: 'hsl(var(--foreground))' }}>
                  {w.name}
                </Link>
                <select
                  value={w.evolution_level_id || ''}
                  onChange={(e) => handleAssignLevel(w.id, e.target.value)}
                  className="rounded-md border bg-transparent px-2 py-1 text-xs"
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
        </div>
      )}

    </div>
  );
}