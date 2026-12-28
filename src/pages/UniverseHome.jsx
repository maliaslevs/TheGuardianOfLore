import LoadingTale from '@/components/LoadingTale';
import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Globe2, BookOpen, Clock, Network, Coins, LayoutDashboard, FileText, Languages, Images, Orbit, Settings as SettingsIcon,
  Layers, ClipboardList, ChevronDown, ChevronRight, Library, Maximize2, History, Wrench, Sparkles,
} from 'lucide-react';
import { base44 } from '@/api/base44Client';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import BackLink from '@/components/BackLink';
import LoreLibrarian from '@/components/LoreLibrarian';
import UniverseScene from '@/components/UniverseScene';
import UniverseBodies from '@/components/universe/UniverseBodies';
import PocketUniverseList from '@/components/universe/PocketUniverseList';
import { isPocket, planetsOnly } from '@/lib/pocketUniverses';
import WorldEditorModal from '@/components/WorldEditorModal';
import { moveBody } from '@/lib/moveBody';
import SolarSystemModal from '@/components/SolarSystemModal';
import GalaxyModal from '@/components/GalaxyModal';
import SpaceTemplatesModal from '@/components/SpaceTemplatesModal';
import BranchUniverseModal from '@/components/BranchUniverseModal';
import { useTheme } from '@/lib/ThemeContext';
import { applyUniverseTheme } from '@/lib/applyWorldTheme';
import { usePageLabel } from '@/lib/navHistory';
import { useAIEnabled } from '@/lib/aiSettings';
import { getNumericLevel, isFeatureUnlocked } from '@/lib/evolutionDefaults';
import { buildRegistryNames, displayName } from '@/lib/registryNames';
import { getCurrentStardate } from '@/lib/universalStardate';
import { recentPlanets } from '@/lib/recentPlanets';

const safe = (p) => p.catch(() => []);
const CLOSED_KEY = 'gol-universe-home-closed';
const SECTIONS = [
  { id: 'view', label: 'Universe View', icon: Orbit },
  { id: 'tools', label: 'Universe Tools', icon: Wrench },
  { id: 'bodies', label: 'Bodies in the Universe', icon: Globe2, hint: 'Manage galaxies, solar systems and bodies' },
  { id: 'pockets', label: 'Pocket Universes', icon: Sparkles, hint: 'Small worlds reached through portals' },
  { id: 'recent', label: 'Recently Opened', icon: History },
];
const habitable = (w) => (w.planet_type || 'habitable_planet') === 'habitable_planet';

// A universe's homepage: a preview of the universe, every universe tool (each
// opening in the universe's own theme), every body in the universe as a tree
// with the tools to manage it, and the planets opened most recently.
export default function UniverseHome() {
  const { id } = useParams();
  const themeApi = useTheme();
  const aiEnabled = useAIEnabled();
  const location = useLocation();
  const navigate = useNavigate();
  const [universe, setUniverse] = useState(null);
  const [worlds, setWorlds] = useState([]);
  const [pockets, setPockets] = useState([]);
  const [systems, setSystems] = useState([]);
  const [galaxies, setGalaxies] = useState([]);
  const [worldMaps, setWorldMaps] = useState({});
  const [levels, setLevels] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);
  const [dialog, setDialog] = useState(null); // 'body' | 'system' | 'galaxy' | 'templates' | 'branch'
  const [editingBody, setEditingBody] = useState(null);
  const [editingGalaxy, setEditingGalaxy] = useState(null);
  // Folded sections, remembered on this device.
  const [closed, setClosed] = useState(() => { try { return JSON.parse(localStorage.getItem(CLOSED_KEY) || '{}'); } catch { return {}; } });
  const toggle = (k) => setClosed((p) => {
    const n = { ...p, [k]: !p[k] };
    try { localStorage.setItem(CLOSED_KEY, JSON.stringify(n)); } catch { /* storage unavailable */ }
    return n;
  });
  usePageLabel(universe?.name);

  useEffect(() => {
    (async () => {
      try {
        const u = await base44.entities.Universe.get(id);
        setUniverse(u);
        applyUniverseTheme(themeApi, u);
        const everything = await safe(base44.entities.World.filter({ universe_id: id }, 'name', 500));
        setPockets(everything.filter(isPocket));
        const ws = planetsOnly(everything); // pocket universes aren't bodies
        setWorlds(ws);
        const wids = [...ws, ...everything.filter(isPocket)].map((w) => w.id);
        const inWorlds = wids.length ? { world_id: { $in: wids } } : { world_id: '__none' };
        const [lvls, lore, events, docs, boards, langs, goods, taxa, sys, glx, maps] = await Promise.all([
          safe(base44.entities.EvolutionLevel.filter({ universe_id: id })),
          safe(base44.entities.LoreEntry.filter({ universe_id: id }, '-updated_date', 5000)),
          safe(base44.entities.TimelineEvent.filter({ universe_id: id }, '-updated_date', 5000)),
          safe(base44.entities.Document.filter(inWorlds, '-updated_date', 3000)),
          safe(base44.entities.Board.filter(inWorlds, '-updated_date', 1000)),
          safe(base44.entities.Language.filter({ universe_id: id }, 'name', 500)),
          safe(base44.entities.TradeGood.filter({ universe_id: id }, 'name', 3000)),
          safe(base44.entities.Taxon.filter({ universe_id: id }, 'name', 3000)),
          safe(base44.entities.SolarSystem.filter({ universe_id: id })),
          safe(base44.entities.Galaxy.filter({ universe_id: id })),
          safe(base44.entities.WorldMap.filter(inWorlds)),
        ]);
        setLevels(lvls);
        setSystems(sys);
        setGalaxies(glx);
        const byWorld = {};
        maps.forEach((m) => { (byWorld[m.world_id] = byWorld[m.world_id] || []).push(m); });
        setWorldMaps(byWorld);
        const perWorld = (list) => list.reduce((m, x) => ({ ...m, [x.world_id]: (m[x.world_id] || 0) + 1 }), {});
        setCounts({
          lore: lore.length, events: events.length, docs: docs.length, boards: boards.length, languages: langs.length, goods: goods.length,
          taxa: taxa.filter((t) => !t.world_id).length, bodies: ws.length,
          loreBy: perWorld(lore), docsBy: perWorld(docs), boardsBy: perWorld(boards),
        });
      } catch (err) { console.error(err); }
      setLoading(false);
    })();
  }, [id, reloadKey]); // eslint-disable-line

  // "#bodies" (or the old "#manage") in the address: jump to that section.
  useEffect(() => {
    if (loading) return;
    const hash = location.hash === '#manage' ? '#bodies' : location.hash;
    if (hash) setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 150);
  }, [loading, location.hash]);

  const names = useMemo(() => buildRegistryNames(worlds), [worlds]);
  const recent = useMemo(
    () => recentPlanets(id, 6).map((r) => ({ ...r, world: worlds.find((w) => w.id === r.id) })).filter((r) => r.world),
    [id, worlds],
  );

  if (loading) {
    return <div className="flex h-screen items-center justify-center"><LoadingTale /></div>;
  }

  const fg = { color: 'hsl(var(--foreground))' };
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const side = { color: 'hsl(var(--sidebar-foreground))' };
  const card = { background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' };
  const plural = (n, one, many = `${one}s`) => `${n || 0} ${n === 1 ? one : many}`;
  const lib = (view) => `/universe/${id}/library${view ? `?view=${view}` : ''}`;
  const jump = (sid) => {
    if (closed[sid]) toggle(sid);
    setTimeout(() => document.getElementById(sid)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
  };

  const TOOLS = [
    { icon: BookOpen, title: 'Lore Library', desc: `${plural(counts.lore, 'lore card')} across every planet`, to: lib('') },
    { icon: Clock, title: 'Timeline', desc: `${plural(counts.events, 'event')}, from the whole universe and every planet`, to: `/universe/${id}/timeline` },
    { icon: Network, title: 'Taxonomy', desc: `${plural(counts.taxa, 'classification')}; filter by planet`, to: `/universe/${id}/taxonomy` },
    { icon: Coins, title: 'Resource Bank', desc: `${plural(counts.goods, 'resource')} and trade goods`, to: lib('economy') },
    { icon: Languages, title: 'Languages', desc: plural(counts.languages, 'language'), to: lib('languages') },
    { icon: LayoutDashboard, title: 'Boards', desc: `${plural(counts.boards, 'board')} across every planet`, to: lib('boards') },
    { icon: FileText, title: 'Documents', desc: `${plural(counts.docs, 'document')} across every planet`, to: lib('documents') },
    { icon: Library, title: 'Series & Misleads', desc: 'The plot across your books, and what readers should wrongly believe', to: `/universe/${id}/series` },
    { icon: ClipboardList, title: 'Planetary Registry', desc: `${plural(counts.bodies, 'body', 'bodies')} with their registry names`, to: `/universe/${id}/registry` },
    { icon: Images, title: 'Images', desc: 'Your picture library, shared by all universes', to: lib('images') },
  ];

  // Links to a planet's own tools (Map Studio is reached from the planet itself).
  const planetTools = (w) => {
    if (!habitable(w)) return null;
    const lvl = levels.find((l) => l.id === w.evolution_level_id);
    const n = lvl ? getNumericLevel(lvl.level) : 0;
    const ok = (gate) => w[`enable_${gate}`] !== false && isFeatureUnlocked(gate, n);
    const tools = [
      { icon: Globe2, label: 'Open', to: `/world/${w.id}` },
      ok('lore') && { icon: BookOpen, label: 'Lore', count: counts.loreBy?.[w.id], to: `/world/${w.id}/lore` },
      ok('lore') && { icon: LayoutDashboard, label: 'Boards', count: counts.boardsBy?.[w.id], to: `/world/${w.id}/boards` },
      ok('lore') && { icon: FileText, label: 'Documents', count: counts.docsBy?.[w.id], to: `/world/${w.id}/documents` },
      ok('timeline') && { icon: Clock, label: 'Timeline', to: `/world/${w.id}/timeline` },
      ok('taxonomy') && { icon: Network, label: 'Taxonomy', to: `/world/${w.id}/taxonomy` },
      ok('economy') && { icon: Coins, label: 'Resources', to: `/world/${w.id}/economy` },
    ].filter(Boolean);
    return (
      <div className="flex flex-wrap gap-1">
        {tools.map((t) => (
          <Link key={t.label} to={t.to} className="flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] hover:bg-[hsl(var(--muted))]"
            style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--card-foreground))' }}>
            <t.icon className="h-3 w-3" style={{ color: 'hsl(var(--primary))' }} /> {t.label}{t.count ? <span style={muted}> {t.count}</span> : null}
          </Link>
        ))}
      </div>
    );
  };

  // A foldable page section (a plain function, not a component, so its
  // contents keep their state between renders).
  const section = (sid, title, children) => (
    <section id={sid} className="mb-10 scroll-mt-6">
      <button onClick={() => toggle(sid)} className="mb-3 flex items-center gap-1.5 text-left text-lg font-bold uppercase tracking-wider hover:opacity-80" style={fg}>
        {closed[sid] ? <ChevronRight className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />} {title}
      </button>
      {!closed[sid] && children}
    </section>
  );

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <aside className="app-rail fixed left-0 top-0 z-30 flex h-screen w-60 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 border-b px-5 py-5" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold" style={fg}>The Guardian of Lore</span>
        </Link>
        <div className="flex-1 overflow-y-auto p-4">
          <BackLink fallback="/" fallbackLabel="Universes" />
          <h2 className="mt-1 font-bold" style={fg}>{universe?.name}</h2>
          <p className="mb-4 text-xs" style={muted}>{plural(worlds.length, 'body', 'bodies')}</p>
          {/* Quick navigation: scrolls to each section of this page */}
          <div className="space-y-0.5">
            {SECTIONS.map((s) => (
              <button key={s.id} onClick={() => jump(s.id)} title={s.hint || s.label}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-[hsl(var(--muted))]" style={side}>
                <s.icon className="h-4 w-4 shrink-0 opacity-70" /> <span className="truncate">{s.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1 border-t p-3" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <Link to="/multiversal" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={side}><Layers className="h-4 w-4" /> Multiversal Library</Link>
          <Link to={`/universe/${id}/settings`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={side}><SettingsIcon className="h-4 w-4" /> Settings</Link>
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="ml-60 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl p-8">
          <header className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-wider" style={muted}>Universe</p>
            <h1 className="text-4xl font-bold" style={fg}>{universe?.name}</h1>
            {universe?.description && <p className="mt-1 max-w-2xl text-sm" style={muted}>{universe.description}</p>}
          </header>

          {section('view', 'Universe View', (
            <div className="relative h-80 overflow-hidden rounded-2xl border" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))' }}>
              {/* a look, not a control panel: clicks and scrolling pass over it */}
              <div className="pointer-events-none absolute inset-0">
                <UniverseScene preview worlds={worlds} worldMaps={worldMaps} solarSystems={systems} galaxies={galaxies}
                  accentColor={themeApi.theme?.accent} initialSimTime={getCurrentStardate(universe)} />
              </div>
              <div className="absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black/50 to-transparent pb-4 pt-10">
                <button onClick={() => navigate(`/universe/${id}`)} className="flex items-center gap-1.5 rounded-lg px-5 py-2 text-sm font-semibold shadow-lg"
                  style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                  <Maximize2 className="h-4 w-4" /> Open
                </button>
              </div>
            </div>
          ))}

          {section('tools', 'Universe Tools', (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {TOOLS.map((t) => (
                <Link key={t.title} to={t.to} className="rounded-xl border p-5 transition-all hover:scale-[1.02] hover:shadow-lg" style={card}>
                  <t.icon className="mb-2 h-7 w-7" style={{ color: 'hsl(var(--primary))' }} />
                  <h3 className="font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{t.title}</h3>
                  <p className="mt-0.5 text-sm" style={muted}>{t.desc}</p>
                </Link>
              ))}
              {aiEnabled && (
                <LoreLibrarian universeId={id} worldName="" buttonLabel="Ask the Librarian"
                  buttonClassName="flex flex-col items-start gap-2 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5 text-left font-bold text-[hsl(var(--card-foreground))] transition-all hover:scale-[1.02] hover:shadow-lg [&>svg]:h-7 [&>svg]:w-7" />
              )}
            </div>
          ))}

          {section('bodies', 'Bodies in the Universe', (
            <UniverseBodies
              universeId={id}
              universeName={universe?.name}
              solarSystems={systems}
              worlds={worlds}
              galaxies={galaxies}
              onChanged={reload}
              onNewGalaxy={() => setDialog('galaxy')}
              onNewSystem={() => setDialog('system')}
              onNewBody={() => setDialog('body')}
              onEditBody={setEditingBody}
              onEditGalaxy={setEditingGalaxy}
              onBranch={() => setDialog('branch')}
              onTemplates={() => setDialog('templates')}
              renderBodyExtra={planetTools}
            />
          ))}

          {section('pockets', 'Pocket Universes', (
            <PocketUniverseList universeId={id} pockets={pockets} planets={worlds} worldMaps={worldMaps}
              onChanged={reload} onEdit={setEditingBody} />
          ))}

          {section('recent', 'Recently Opened', recent.length === 0 ? (
            <p className="text-sm" style={muted}>Planets you open will show up here.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map(({ world: w }) => {
                const lvl = levels.find((l) => l.id === w.evolution_level_id);
                return (
                  <Link key={w.id} to={`/world/${w.id}`} className="group flex items-center gap-3 rounded-xl border p-3 transition-all hover:scale-[1.02] hover:shadow-lg" style={card}>
                    {w.cover_image
                      ? <img src={w.cover_image} alt="" className="h-12 w-12 rounded-lg object-cover" />
                      : <div className="flex h-12 w-12 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--muted))' }}><Globe2 className="h-6 w-6" style={{ color: 'hsl(var(--primary))' }} /></div>}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold group-hover:underline" style={{ color: 'hsl(var(--card-foreground))' }}>{displayName(w, names)}</p>
                      <p className="truncate text-xs" style={muted}>{lvl ? `Level ${lvl.level}: ${lvl.name}` : (w.description || 'Planet')}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 opacity-50" style={fg} />
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
      </main>

      {dialog === 'body' && (
        <WorldEditorModal universeId={id} systemId={systems[0]?.id || null} availableSystems={systems}
          availableParents={worlds}
          onClose={() => setDialog(null)} onSave={reload} />
      )}
      {editingBody && (
        <WorldEditorModal entry={editingBody} universeId={id} systemId={editingBody.system_id} availableSystems={systems}
          availableParents={worlds.filter((w) => w.id !== editingBody.id)}
          onClose={() => setEditingBody(null)} onSave={reload} />
      )}
      {dialog === 'system' && (
        <SolarSystemModal universeId={id} galaxies={galaxies} universeBodies={worlds.filter((w) => !w.system_id)}
          onClose={() => setDialog(null)} onSave={createSystem} />
      )}
      {dialog === 'galaxy' && <GalaxyModal availableGalaxies={galaxies} onClose={() => setDialog(null)} onSave={createGalaxy} />}
      {editingGalaxy && (
        <GalaxyModal entry={editingGalaxy} availableGalaxies={galaxies} onClose={() => setEditingGalaxy(null)}
          onSave={updateGalaxy} onDelete={deleteGalaxy} />
      )}
      {dialog === 'templates' && (
        <SpaceTemplatesModal universeId={id} worlds={worlds} galaxies={galaxies} solarSystems={systems} onClose={() => setDialog(null)} onChanged={reload} />
      )}
      {dialog === 'branch' && universe && (
        <BranchUniverseModal sourceUniverse={universe} universe={universe} onClose={() => setDialog(null)}
          onBranched={(created) => { setDialog(null); navigate(`/universe/${created.id}/home`); }} />
      )}
    </div>
  );

  async function createSystem(data, center) {
    const sysData = { ...data, universe_id: id };
    if (!data.parent_body_id) { // spread new systems out on a golden-angle spiral, as the Universe View does
      const n = systems.length, r = 70 * Math.sqrt(n);
      sysData.position_x = r * Math.cos(n * 2.39996);
      sysData.position_z = r * Math.sin(n * 2.39996);
    }
    try { const sys = await base44.entities.SolarSystem.create(sysData); if (center) await moveBody(center, worlds, sys.id); } catch (err) { console.error(err); }
    setDialog(null);
    reload();
  }
  async function createGalaxy(data) {
    try { await base44.entities.Galaxy.create({ ...data, universe_id: id }); } catch (err) { console.error(err); }
    setDialog(null);
    reload();
  }
  async function updateGalaxy(data) {
    try { await base44.entities.Galaxy.update(editingGalaxy.id, data); } catch (err) { console.error(err); }
    setEditingGalaxy(null);
    reload();
  }
  async function deleteGalaxy(galaxyId) {
    try {
      const inside = systems.filter((s) => s.galaxy_id === galaxyId);
      if (inside.length) await base44.entities.SolarSystem.bulkUpdate(inside.map((s) => ({ id: s.id, galaxy_id: '' })));
      await base44.entities.Galaxy.delete(galaxyId);
    } catch (err) { console.error(err); }
    setEditingGalaxy(null);
    reload();
  }
}
