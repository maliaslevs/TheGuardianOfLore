import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { Rocket, ChevronDown, ChevronRight, Loader2, Globe2, Boxes, Settings2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import AssignResourcesModal from '@/components/AssignResourcesModal';
import { isIngredientCategory } from '@/lib/resourceCategories';

const RARITY_COLORS = {
  common: '#9ca3af',
  uncommon: '#4ade80',
  rare: '#60a5fa',
  very_rare: '#a78bfa',
  legendary: '#fbbf24',
};

const PLANET_TYPE_ICONS = {
  habitable_planet: '🪐',
  gas_giant: '⛽',
  moon: '🌙',
  sun: '☀️',
  dead_planet: '🌑',
  asteroid: '☄️',
  comet: '🌠',
  black_hole: '🕳️',
  space_station: '🛰️',
};

export default function PlanetExportsPanel({ universeId }) {
  const [worlds, setWorlds] = useState([]);
  const [systems, setSystems] = useState([]);
  const [galaxies, setGalaxies] = useState([]);
  const [globalGoods, setGlobalGoods] = useState([]);
  const [worldGoods, setWorldGoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedPlanets, setExpandedPlanets] = useState({});
  const [managingWorld, setManagingWorld] = useState(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    loadData();
  }, [universeId]);

  const loadData = async () => {
    try {
      const [w, sys, glx, goods] = await Promise.all([
        base44.entities.World.filter({ universe_id: universeId }),
        base44.entities.SolarSystem.filter({ universe_id: universeId }),
        base44.entities.Galaxy.filter({ universe_id: universeId }),
        base44.entities.TradeGood.filter({ universe_id: universeId }),
      ]);
      setWorlds(w);
      setSystems(sys);
      setGalaxies(glx);
      setGlobalGoods(goods.filter(g => !g.world_id));
      setWorldGoods(goods.filter(g => g.world_id));
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const galaxyName = (gid) => galaxies.find(g => g.id === gid)?.name || '';
  const systemName = (sid) => systems.find(s => s.id === sid)?.name || '';

  const exportsByWorld = useMemo(() => {
    const map = {};
    worldGoods.forEach(g => {
      if (!map[g.world_id]) map[g.world_id] = [];
      map[g.world_id].push(g);
    });
    return map;
  }, [worldGoods]);

  const groupedPlanets = useMemo(() => {
    const filtered = worlds.filter(w => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return w.name?.toLowerCase().includes(q) ||
        systemName(w.system_id).toLowerCase().includes(q) ||
        galaxyName(systems.find(s => s.id === w.system_id)?.galaxy_id).toLowerCase().includes(q);
    });

    const byGalaxy = {};
    const independent = [];
    const unassigned = [];

    filtered.forEach(w => {
      if (!w.system_id) {
        unassigned.push(w);
        return;
      }
      const sys = systems.find(s => s.id === w.system_id);
      if (!sys || !sys.galaxy_id) {
        independent.push(w);
        return;
      }
      if (!byGalaxy[sys.galaxy_id]) byGalaxy[sys.galaxy_id] = {};
      if (!byGalaxy[sys.galaxy_id][sys.id]) byGalaxy[sys.galaxy_id][sys.id] = [];
      byGalaxy[sys.galaxy_id][sys.id].push(w);
    });

    return { byGalaxy, independent, unassigned };
  }, [worlds, systems, galaxies, search]);

  const togglePlanet = (id) => setExpandedPlanets(prev => ({ ...prev, [id]: !prev[id] }));

  const handleToggleExport = async (world, globalGood) => {
    const existing = exportsByWorld[world.id]?.find(g => g.name === globalGood.name && g.category === globalGood.category);
    try {
      if (existing) {
        await base44.entities.TradeGood.delete(existing.id);
      } else {
        await base44.entities.TradeGood.create({
          universe_id: universeId,
          world_id: world.id,
          name: globalGood.name,
          category: globalGood.category,
          subcategory: globalGood.subcategory || '',
          description: globalGood.description || '',
          base_value: globalGood.base_value ?? 1,
          unit: globalGood.unit || 'unit',
          rarity: globalGood.rarity || 'common',
          icon: globalGood.icon || '📦',
          is_custom: false,
          isIngredient: isIngredientCategory(globalGood.category),
        });
      }
      const refreshed = await base44.entities.TradeGood.filter({ universe_id: universeId });
      setWorldGoods(refreshed.filter(g => g.world_id));
    } catch (err) { console.error(err); }
  };

  const renderPlanet = (world) => {
    const exports = exportsByWorld[world.id] || [];
    const isExpanded = expandedPlanets[world.id];
    const icon = PLANET_TYPE_ICONS[world.planet_type] || '🪐';

    return (
      <div key={world.id} className="rounded-xl border" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))' }}>
        <div className="flex items-center gap-3 p-3">
          <button
            onClick={() => togglePlanet(world.id)}
            className="flex items-center gap-3 flex-1 min-w-0 text-left"
          >
            {globalGoods.length > 0 ? (
              isExpanded ? <ChevronDown className="h-4 w-4 shrink-0 opacity-50" /> : <ChevronRight className="h-4 w-4 shrink-0 opacity-50" />
            ) : <span className="w-4 shrink-0" />}
            <span className="text-xl shrink-0">{icon}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-medium truncate" style={{ color: 'hsl(var(--foreground))' }}>{world.name}</span>
                {world.parent_id && (
                  <span className="text-[10px] opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    orbits {worlds.find(w => w.id === world.parent_id)?.name || '?'}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1 mt-1">
                <span className="text-[10px] rounded-full px-1.5 py-0.5" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
                  {exports.length} export{exports.length !== 1 ? 's' : ''}
                </span>
                {exports.slice(0, 4).map(g => (
                  <span key={g.id} className="text-[10px] rounded-full px-1.5 py-0.5" style={{ background: `${RARITY_COLORS[g.rarity] || RARITY_COLORS.common}22`, color: RARITY_COLORS[g.rarity] || RARITY_COLORS.common }}>
                    {g.icon || '📦'} {g.name}
                  </span>
                ))}
                {exports.length > 4 && (
                  <span className="text-[10px] opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>+{exports.length - 4} more</span>
                )}
              </div>
            </div>
          </button>
          <Button variant="outline" size="sm" className="gap-1.5 shrink-0" onClick={() => setManagingWorld(world)}>
            <Settings2 className="h-3.5 w-3.5" /> Manage
          </Button>
        </div>

        {isExpanded && globalGoods.length > 0 && (
          <div className="border-t px-3 pb-3 pt-2" style={{ borderColor: 'hsl(var(--border))' }}>
            <div className="flex flex-wrap gap-1.5">
              {globalGoods.map(gg => {
                const isExported = exports.some(g => g.name === gg.name && g.category === gg.category);
                return (
                  <button
                    key={gg.id}
                    onClick={() => handleToggleExport(world, gg)}
                    className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-all"
                    style={isExported
                      ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                      : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}
                  >
                    {gg.icon || '📦'} {gg.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin" style={{ color: 'hsl(var(--muted-foreground))' }} />
      </div>
    );
  }

  if (globalGoods.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <Boxes className="mb-3 h-10 w-10 opacity-20" />
        <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>No global resources defined</p>
        <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Add or import resources in the Resources tab first, then assign them to planets here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" style={{ color: 'hsl(var(--foreground))' }} />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search planets, systems, galaxies..."
            className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm"
            style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }} />
        </div>
        <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          {worlds.length} bod{worlds.length !== 1 ? 'ies' : 'y'} · {worldGoods.length} export{worldGoods.length !== 1 ? 's' : ''} total
        </span>
      </div>

      {worlds.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Globe2 className="mb-3 h-10 w-10 opacity-20" />
          <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No celestial bodies in this universe yet.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {galaxies.map(glx => {
            const systemsInGalaxy = groupedPlanets.byGalaxy[glx.id];
            if (!systemsInGalaxy) return null;
            const planetCount = Object.values(systemsInGalaxy).reduce((sum, arr) => sum + arr.length, 0);
            if (planetCount === 0) return null;
            return (
              <div key={glx.id}>
                <div className="mb-2 flex items-center gap-2">
                  <div className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: glx.color }} />
                  <h3 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'hsl(var(--foreground))' }}>{glx.name}</h3>
                  <span className="text-xs opacity-40">{planetCount}</span>
                </div>
                <div className="space-y-3">
                  {Object.entries(systemsInGalaxy).map(([sid, planets]) => {
                    const sys = systems.find(s => s.id === sid);
                    return (
                      <div key={sid} className="ml-4 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>
                          <Rocket className="h-3 w-3" /> {sys?.name}
                        </div>
                        <div className="space-y-2">
                          {planets.map(renderPlanet)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {groupedPlanets.independent.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wider" style={{ color: 'hsl(var(--foreground))' }}>Independent Systems</h3>
              <div className="space-y-2">
                {groupedPlanets.independent.map(renderPlanet)}
              </div>
            </div>
          )}

          {groupedPlanets.unassigned.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wider" style={{ color: 'hsl(var(--foreground))' }}>Unassigned Bodies</h3>
              <div className="space-y-2">
                {groupedPlanets.unassigned.map(renderPlanet)}
              </div>
            </div>
          )}
        </div>
      )}

      {managingWorld && (
        <AssignResourcesModal
          world={managingWorld}
          onClose={() => setManagingWorld(null)}
          onAssigned={loadData}
        />
      )}
    </div>
  );
}