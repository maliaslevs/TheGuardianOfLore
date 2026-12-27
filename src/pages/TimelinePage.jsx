import LoadingTale from '@/components/LoadingTale';
import ToolMenu from '@/components/ui/tool-menu';
import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import { Globe2, Plus, Clock, Orbit, Check, Star, Calendar, Activity, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { pullTimelineLore } from '@/lib/timelineLorePull';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTheme } from '@/lib/ThemeContext';
import { applyUniverseTheme } from '@/lib/applyWorldTheme';
import TimelineStream from '@/components/timeline/TimelineStream';
import LinearTimelineScale from '@/components/LinearTimelineScale';
import StarDateSetupModal from '@/components/StarDateSetupModal';
import { getStarCalendar, getWorldCalendarMap } from '@/lib/calendars';
import UniversalStardateSetup from '@/components/UniversalStardateSetup';
import { formatPlanetaryDate, computeSnapshotFromEvent } from '@/lib/planetaryCalendar';
import { getCurrentStardate, formatUniversalStardate, ensureStardateAnchor } from '@/lib/universalStardate';
import { computeCelestialState } from '@/lib/celestialSimulation';
import CosmicDateExplorer from '@/components/CosmicDateExplorer';
import EraManager from '@/components/EraManager';
import TimelineBoard from '@/components/board/TimelineBoard';
import { formatNumber } from '@/lib/formatNumber';
import { deleteTimelineEvent } from '@/lib/timelineLoreSync';
import SavedViewsMenu from '@/components/timeline/SavedViewsMenu';
import { dateToEraStardate, eraStardateToDate } from '@/lib/eraStardate';
import { stretchErasForEvent, insertEra } from '@/lib/eraStretch';
import DaySelect from '@/components/timeline/DaySelect';
import BackLink from '@/components/BackLink';
import LoreLibrarian from '@/components/LoreLibrarian';
import { useAIEnabled } from '@/lib/aiSettings';
import { usePageLabel } from '@/lib/navHistory';

export default function TimelinePage() {
  const { id } = useParams();
  const aiEnabled = useAIEnabled();
  const [universe, setUniverse] = useState(null);
  const [worlds, setWorlds] = useState([]);
  const [allWorlds, setAllWorlds] = useState([]);
  const [solarSystems, setSolarSystems] = useState([]);
  const [galaxies, setGalaxies] = useState([]);
  const [eras, setEras] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [showEraManager, setShowEraManager] = useState(false);
  const [filterEra, setFilterEra] = useState('all');
  const [viewMode, setViewMode] = useState('cards');
  const [showPlanetaryEvents, setShowPlanetaryEvents] = useState(true);
  const [showUniversal, setShowUniversal] = useState(true);
  const [visibleWorldIds, setVisibleWorldIds] = useState({});
  const [starCalendar, setStarCalendar] = useState(null);
  const [worldCalendars, setWorldCalendars] = useState({});
  const [showStarDateSetup, setShowStarDateSetup] = useState(false);
  const [showStardateConfig, setShowStardateConfig] = useState(false);
  const [cosmicDateEvent, setCosmicDateEvent] = useState(null);
  const [liveStardate, setLiveStardate] = useState(0);
  const { setThemeName } = useTheme();
  const themeApi = useTheme();

  usePageLabel('Universe Timeline');
  useEffect(() => {
    loadData();
  }, [id]);

  useEffect(() => {
    const interval = setInterval(() => setLiveStardate(getCurrentStardate(universe)), 500);
    return () => clearInterval(interval);
  }, [universe]);

  const loadData = async () => {
    try {
      const u = await ensureStardateAnchor(await base44.entities.Universe.get(id), base44);
      setUniverse(u);
      applyUniverseTheme(themeApi, u);
      setLiveStardate(getCurrentStardate(u));
      const [w, systems, glx] = await Promise.all([
        base44.entities.World.filter({ universe_id: id }),
        base44.entities.SolarSystem.filter({ universe_id: id }),
        base44.entities.Galaxy.filter({ universe_id: id }),
      ]);
      setAllWorlds(w);
      setWorlds(w.filter(wd => wd.enable_timeline !== false));
      // Every planet's events show by default; switch planets off as needed.
      setVisibleWorldIds(prev => ({ ...Object.fromEntries(w.map(wd => [wd.id, true])), ...prev }));
      setSolarSystems(systems);
      setGalaxies(glx);
      const e = await base44.entities.Era.filter({ universe_id: id });
      const sortedEras = [...e].sort((a, b) => (a.order_index || 0) - (b.order_index || 0));
      setEras(sortedEras);
      const ev = await base44.entities.TimelineEvent.filter({ universe_id: id });
      setEvents(ev);
      setStarCalendar(await getStarCalendar(id));
      setWorldCalendars(await getWorldCalendarMap(id));
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const getEraIndex = (eraId) => {
    const idx = eras.findIndex(e => e.id === eraId);
    return idx >= 0 ? idx : 999;
  };

  const getWorldName = (wid) => allWorlds.find(w => w.id === wid)?.name || 'Unknown';

  // Restore a saved storyline setup (view, era, planets on the timeline)
  const applyView = (view) => {
    setViewMode(view.view_mode || 'cards');
    setFilterEra(view.era_filter || 'all');
    setShowPlanetaryEvents(!!view.show_planetary_events);
    setShowUniversal(view.show_universal_events !== false);
    setVisibleWorldIds(view.visible_world_ids || {});
  };

  const getEventStardate = (ev) => {
    if (ev.universal_stardate != null) return ev.universal_stardate;
    if (starCalendar && ev.year != null) {
      return computeSnapshotFromEvent(ev.year, ev.month, ev.day, starCalendar).timestamp;
    }
    return 0;
  };

  const validWorldIds = new Set(worlds.map(w => w.id));
  const togglePlanetVisible = (worldId) => {
    setVisibleWorldIds(prev => ({ ...prev, [worldId]: !prev[worldId] }));
  };
  const filtered = events.filter(e => {
    const matchEra = filterEra === 'all' || e.era_id === filterEra;
    const matchTimelineEnabled = !e.world_id || validWorldIds.has(e.world_id);
    if (!matchEra || !matchTimelineEnabled) return false;
    if (!e.world_id) return showUniversal;
    if (!showPlanetaryEvents) return false;
    return visibleWorldIds[e.world_id];
  });

  const sorted = [...filtered].sort((a, b) => getEventStardate(a) - getEventStardate(b));

  const grouped = {};
  sorted.forEach(e => {
    const eraName = eras.find(er => er.id === e.era_id)?.name || 'Uncategorized';
    if (!grouped[eraName]) grouped[eraName] = [];
    grouped[eraName].push(e);
  });

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <LoadingTale />
      </div>
    );
  }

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
        <div className="p-4">
          <BackLink fallback={`/universe/${id}`} fallbackLabel={universe?.name} />
          <h2 className="mt-1 font-bold" style={{ color: 'hsl(var(--foreground))' }}>Universe Timeline</h2>
        </div>

        {/* Live Stardate Display */}
        <div className="mx-3 mb-3 rounded-xl border p-3" style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--muted))' }}>
          <div className="flex items-center gap-1.5 text-xs font-medium mb-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
            <Activity className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} />
            Universal Stardate
          </div>
          <p className="text-lg font-bold tabular-nums" style={{ color: 'hsl(var(--primary))' }}>
            {formatUniversalStardate(liveStardate, universe)}
          </p>
          <p className="text-[10px] mt-0.5" style={{ color: 'hsl(var(--muted-foreground))' }}>
            Persistent · {universe?.stardate_speed ?? 1}× speed
          </p>
        </div>

        <div className="space-y-1 border-t p-3" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <Button onClick={() => setShowCreate(true)} className="w-full gap-2">
            <Plus className="h-4 w-4" /> Add Event
          </Button>
          <ToolMenu trigger={<Button variant="outline" className="mt-1 w-full gap-2"><Clock className="h-4 w-4" /> Eras and calendar <ChevronDown className="h-3 w-3 opacity-60" /></Button>} items={[
            { label: `Eras (${eras.length})`, hint: 'Create, reorder and colour them', icon: Clock, run: () => setShowEraManager(true) },
            { label: 'Stardate', hint: 'Where it starts and how fast it runs', icon: Star, run: () => setShowStardateConfig(true) },
            { label: 'Calendar format', hint: starCalendar ? 'How dates are written' : 'Optional: how dates are written', icon: Calendar, run: () => setShowStarDateSetup(true) },
          ]} />
        </div>
        {worlds.length > 0 && (
          <div className="flex-1 overflow-y-auto border-t p-3" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
            <h3 className="mb-2 text-xs uppercase tracking-wider opacity-50" style={{ color: 'hsl(var(--foreground))' }}>Timeline Filters</h3>
            <div className="space-y-1">
              <button aria-pressed={showUniversal} onClick={() => setShowUniversal(!showUniversal)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
                <div className="flex h-4 w-4 items-center justify-center rounded border-2" style={{ borderColor: showUniversal ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: showUniversal ? 'hsl(var(--primary))' : 'transparent' }}>
                  {showUniversal && <Check className="h-3 w-3" style={{ color: 'hsl(var(--primary-foreground))' }} />}
                </div>
                <Star className="h-3.5 w-3.5 shrink-0" style={{ color: 'hsl(var(--primary))' }} />
                <span className="font-medium">Universal Events</span>
                <span className="ml-auto text-xs opacity-50">{formatNumber(events.filter(e => !e.world_id).length)}</span>
              </button>
              <button onClick={() => setShowPlanetaryEvents(!showPlanetaryEvents)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
                <div className="flex h-4 w-4 items-center justify-center rounded border-2" style={{ borderColor: showPlanetaryEvents ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: showPlanetaryEvents ? 'hsl(var(--primary))' : 'transparent' }}>
                  {showPlanetaryEvents && <Check className="h-3 w-3" style={{ color: 'hsl(var(--primary-foreground))' }} />}
                </div>
                <Orbit className="h-3.5 w-3.5 shrink-0 opacity-60" />
                <span className="font-medium">Show Planetary Events</span>
              </button>
              {showPlanetaryEvents && (
                <div className="mt-2 space-y-0.5 border-l-2 pl-3" style={{ borderColor: 'hsl(var(--border))' }}>
                  {worlds.map(w => {
                    const isVisible = visibleWorldIds[w.id];
                    const count = events.filter(e => e.world_id === w.id).length;
                    return (
                      <button key={w.id} onClick={() => togglePlanetVisible(w.id)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))', opacity: isVisible ? 1 : 0.5 }}>
                        <div className="flex h-4 w-4 items-center justify-center rounded border-2" style={{ borderColor: isVisible ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: isVisible ? 'hsl(var(--primary))' : 'transparent' }}>
                          {isVisible && <Check className="h-3 w-3" style={{ color: 'hsl(var(--primary-foreground))' }} />}
                        </div>
                        <span className="flex-1 truncate text-left">{w.name}</span>
                        {count > 0 && <span className="text-xs opacity-50">{formatNumber(count)}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
        <SidebarRailToggle />
      </aside>

      <main className="ml-60 min-w-0 flex-1 overflow-y-auto">
        <div className={viewMode === 'board' ? 'p-6' : 'flex h-full flex-col px-6 pb-4 pt-6'}>
          <header className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-3xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>Universe Timeline</h1>
              <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {formatNumber(sorted.length)} events · Stardate {formatUniversalStardate(liveStardate, universe)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {aiEnabled && <LoreLibrarian universeId={id} worldName="" buttonLabel="Ask the Librarian" />}
              <SavedViewsMenu
                universeId={id}
                config={{ viewMode, filterEra, showPlanetaryEvents, showUniversal, visibleWorldIds }}
                onApply={applyView}
              />
              <div className="flex overflow-hidden rounded-lg border" style={{ borderColor: 'hsl(var(--border))' }}>
                <button onClick={() => setViewMode('cards')} className="px-3 py-1.5 text-xs font-medium transition-colors"
                  style={{ background: viewMode === 'cards' ? 'hsl(var(--primary))' : 'transparent', color: viewMode === 'cards' ? 'hsl(var(--primary-foreground))' : 'hsl(var(--muted-foreground))' }}>
                  Stream
                </button>
                <button onClick={() => setViewMode('linear')} className="px-3 py-1.5 text-xs font-medium transition-colors"
                  style={{ background: viewMode === 'linear' ? 'hsl(var(--primary))' : 'transparent', color: viewMode === 'linear' ? 'hsl(var(--primary-foreground))' : 'hsl(var(--muted-foreground))' }}>
                  Linear Scale
                </button>
                <button onClick={() => setViewMode('board')} className="px-3 py-1.5 text-xs font-medium transition-colors"
                  style={{ background: viewMode === 'board' ? 'hsl(var(--primary))' : 'transparent', color: viewMode === 'board' ? 'hsl(var(--primary-foreground))' : 'hsl(var(--muted-foreground))' }}>
                  Board
                </button>
              </div>
              <Select value={filterEra} onValueChange={setFilterEra}>
                <SelectTrigger className="w-36"><SelectValue placeholder="All Eras" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Eras</SelectItem>
                  {eras.map(e => <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </header>

          {viewMode === 'board' ? (
            <TimelineBoard universeId={id} universe={universe} />
          ) : sorted.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-24" style={{ borderColor: 'hsl(var(--border))' }}>
              <Clock className="mb-4 h-12 w-12 opacity-20" />
              <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No timeline events yet.</p>
              <Button onClick={() => setShowCreate(true)} className="mt-4 gap-2">
                <Plus className="h-4 w-4" /> Add First Event
              </Button>
            </div>
          ) : viewMode === 'linear' ? (
            <div className="flex min-h-0 flex-1 flex-col rounded-2xl border p-4" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
              <LinearTimelineScale events={sorted} eras={eras} worlds={worlds} starCalendar={starCalendar} worldCalendars={worldCalendars} onEventClick={(ev) => setEditingEvent(ev)} />
            </div>
          ) : (
            <TimelineStream
              items={sorted.map((ev) => {
                const era = eras.find((e) => e.id === ev.era_id), at = getEventStardate(ev), calendar = ev.world_id && worldCalendars[ev.world_id], day = calendar && eraStardateToDate(at, era, calendar);
                return {
                  event: ev, color: era?.color || 'hsl(var(--primary))', place: ev.world_id ? getWorldName(ev.world_id) : 'Whole universe', to: worlds.some((w) => w.id === ev.world_id) ? `/world/${ev.world_id}/timeline` : null,
                  date: formatUniversalStardate(at, universe), localDate: day && formatPlanetaryDate(day.year, day.month, day.day, calendar, allWorlds.find((w) => w.id === ev.world_id)?.name),
                };
              })}
              onEdit={setEditingEvent} onCosmic={setCosmicDateEvent} onDelete={(ev) => deleteTimelineEvent(ev).then(loadData)}
              onCopy={(ev) => { const { id: _o, created_date: _cd, updated_date: _ud, created_by_id: _cbi, ...rest } = ev; base44.entities.TimelineEvent.create({ ...rest, source_lore_entry_id: '', title: `${ev.title} (Copy)` }).then(loadData); }} />
          )}
        </div>
      </main>

      {showCreate && (
        <EventFormModal
          universeId={id}
          universe={universe}
          worlds={worlds}
          allWorlds={allWorlds}
          solarSystems={solarSystems}
          galaxies={galaxies}
          eras={eras}
          events={events}
          starCalendar={starCalendar}
          currentStardate={liveStardate}
          onClose={() => setShowCreate(false)}
          onSave={loadData}
        />
      )}
      {editingEvent && (
        <EventFormModal
          universeId={id}
          universe={universe}
          worlds={worlds}
          allWorlds={allWorlds}
          solarSystems={solarSystems}
          galaxies={galaxies}
          eras={eras}
          events={events}
          starCalendar={starCalendar}
          currentStardate={liveStardate}
          event={editingEvent}
          onClose={() => setEditingEvent(null)}
          onSave={loadData}
        />
      )}
      {showEraManager && <EraManager universeId={id} eras={eras} worlds={worlds} onClose={() => setShowEraManager(false)} onUpdate={loadData} />}
      {showStarDateSetup && <StarDateSetupModal universeId={id} existingCalendar={starCalendar} onClose={() => setShowStarDateSetup(false)} onCreated={() => loadData()} />}
      {showStardateConfig && <UniversalStardateSetup universe={universe} onClose={() => setShowStardateConfig(false)} onSaved={() => loadData()} />}
      {cosmicDateEvent && (
        <CosmicDateExplorer event={cosmicDateEvent} stardate={getEventStardate(cosmicDateEvent)} universe={universe} universeId={id} onClose={() => setCosmicDateEvent(null)} />
      )}
    </div>
  );
}

function EventFormModal({ universeId, universe, worlds, allWorlds, solarSystems, galaxies, eras, starCalendar, currentStardate, event, onClose, onSave }) {
  const [title, setTitle] = useState(event?.title || '');
  const [description, setDescription] = useState(event?.description || '');
  // 'universal' = an event for the whole universe, not tied to one planet
  const [worldId, setWorldId] = useState(event ? (event.world_id || 'universal') : 'universal');
  const [eraId, setEraId] = useState(event?.era_id || eras[0]?.id || '');
  const [universalStardate, setUniversalStardate] = useState(() => {
    if (event?.universal_stardate != null) return event.universal_stardate;
    if (event && starCalendar) {
      const era = eras.find(e => e.id === (event.era_id || eraId));
      return dateToEraStardate(event.year ?? 0, event.month ?? 1, event.day ?? 1, era, starCalendar);
    }
    return universe?.default_event_stardate ?? currentStardate;
  });
  const planetId = worldId === 'universal' ? null : worldId;
  const [year, setYear] = useState(event?.year ?? 0);
  const [month, setMonth] = useState(event?.month ?? 1);
  const [day, setDay] = useState(event?.day ?? 1);
  const [saving, setSaving] = useState(false);
  const [localEras, setLocalEras] = useState(eras);
  const [newEraName, setNewEraName] = useState('');
  const [creatingEra, setCreatingEra] = useState(false);
  const starMonths = starCalendar ? (() => { try { return JSON.parse(starCalendar.months); } catch { return []; } })() : [];
  const monthOptions = starMonths.length > 0 ? starMonths : Array.from({ length: 12 }, (_, i) => ({ name: `Month ${i + 1}`, days: 30 }));
  const effectiveMonth = Math.min(Math.max(1, month), monthOptions.length);

  const activeEra = localEras.find(e => e.id === eraId);

  const handleStardateChange = (val) => {
    setUniversalStardate(val);
    if (starCalendar) {
      const d = eraStardateToDate(Number(val) || 0, activeEra, starCalendar);
      setYear(d.year);
      setMonth(d.month);
      setDay(d.day);
    }
  };

  const handleDateChange = (newYear, newMonth, newDay) => {
    setYear(newYear);
    setMonth(newMonth);
    setDay(newDay);
    if (starCalendar) {
      setUniversalStardate(dateToEraStardate(newYear, newMonth, newDay, activeEra, starCalendar));
    }
  };

  // An era that stores its own start stardate restarts its years at 0
  const handleEraChange = (nextEraId) => {
    setEraId(nextEraId);
    const nextEra = localEras.find(e => e.id === nextEraId);
    if (nextEra?.start_stardate != null && starCalendar) {
      setYear(0);
      setMonth(1);
      setDay(1);
      setUniversalStardate(dateToEraStardate(0, 1, 1, nextEra, starCalendar));
    }
  };

  const handleCreateEra = async () => {
    if (!newEraName.trim()) return;
    setCreatingEra(true);
    try {
      // added after the last era, a year after its last event
      const era = await insertEra({ universeId, worldId: planetId || null, position: 'end', data: { name: newEraName.trim(), color: '#7C3AED' } });
      setLocalEras([...localEras, era]);
      setEraId(era.id);
      setNewEraName('');
    } catch (err) { console.error(err); }
    setCreatingEra(false);
  };

  const handleSubmit = async () => {
    if (!title.trim()) return;
    setSaving(true);
    let savedOk = false;
    try {
      const stardate = Number(universalStardate);
      const payload = {
        universe_id: universeId, title, description,
        world_id: planetId, era_id: eraId,
        year, month, day,
        universal_stardate: stardate,
      };

      // Compute the complete celestial state at this Stardate
      const celestialState = JSON.stringify(
        computeCelestialState(stardate, allWorlds, solarSystems, galaxies)
      );
      const starDateLabel = formatUniversalStardate(stardate, universe);

      let savedEventId = event?.id;
      if (event?.id) {
        await base44.entities.TimelineEvent.update(event.id, payload);
        savedOk = true;
        const existing = await base44.entities.CelestialSnapshot.filter({ event_id: event.id });
        if (existing.length > 0) {
          await base44.entities.CelestialSnapshot.update(existing[0].id, {
            timestamp: stardate,
            star_date: starDateLabel,
            universal_stardate: stardate,
            celestial_state: celestialState,
          });
        } else {
          await base44.entities.CelestialSnapshot.create({
            universe_id: universeId,
            name: `${title} — Cosmic Snapshot`,
            description: `Auto-saved celestial alignment for event "${title}".`,
            timestamp: stardate,
            star_date: starDateLabel,
            universal_stardate: stardate,
            celestial_state: celestialState,
            is_permanent: true,
            event_id: event.id,
          });
        }
      } else {
        const created = await base44.entities.TimelineEvent.create(payload);
        savedEventId = created.id;
        savedOk = true;
        await base44.entities.CelestialSnapshot.create({
          universe_id: universeId,
          name: `${title} — Cosmic Snapshot`,
          description: `Auto-saved celestial alignment for event "${title}".`,
          timestamp: stardate,
          star_date: starDateLabel,
          universal_stardate: stardate,
          celestial_state: celestialState,
          is_permanent: true,
          event_id: created.id,
        });
      }
      await stretchErasForEvent({ universeId, eraId, stardate });
      if (planetId) {
        await pullTimelineLore({ universeId, worldId: planetId, events: [{ id: savedEventId, world_id: planetId, title, description, linked_entry_ids: event?.linked_entry_ids }] })
          .catch((err) => console.error(err));
      }
    } catch (err) { console.error(err); }
    setSaving(false);
    if (!savedOk) { toast({ title: 'Could not save this event', description: 'Please try again.', variant: 'destructive' }); return; }
    toast({ title: 'Event saved' });
    onSave();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md rounded-2xl border p-6 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <h2 className="mb-4 text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{event?.id ? 'Edit Event' : 'Add Timeline Event'}</h2>
        <div className="space-y-4">
          <div><Label>Title</Label><Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Event title..." className="mt-1" autoFocus /></div>
          <div><Label>Description</Label><Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="What happened..." className="mt-1" rows={2} /></div>

          {/* Universal Stardate — the authoritative timestamp */}
          <div className="rounded-lg border p-3" style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--muted))' }}>
            <Label className="flex items-center gap-1.5"><Star className="h-3.5 w-3.5" /> Universal Stardate</Label>
            <Input type="number" step="0.01" value={universalStardate} onChange={e => handleStardateChange(e.target.value)} className="mt-1 tabular-nums" />
            <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {formatUniversalStardate(Number(universalStardate) || 0, universe)} · A permanent celestial snapshot will be saved at this Stardate.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Applies to</Label>
              <Select value={worldId} onValueChange={setWorldId}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="universal">Universal (all planets)</SelectItem>
                  {worlds.map(w => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Era</Label>
              <Select value={eraId} onValueChange={handleEraChange}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>{localEras.filter(e => !e.world_id || e.world_id === planetId).map(e => <SelectItem key={e.id} value={e.id}>{e.name}{e.world_id ? '' : ' (universe-wide)'}</SelectItem>)}</SelectContent>
              </Select>
              <div className="mt-1 flex gap-1">
                <Input value={newEraName} onChange={e => setNewEraName(e.target.value)} placeholder="New era name..." className="text-xs" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleCreateEra(); } }} />
                <Button size="sm" variant="outline" onClick={handleCreateEra} disabled={creatingEra || !newEraName.trim()} className="shrink-0 px-2">
                  <Plus className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>

          {starCalendar && (
            <details className="rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
              <summary className="text-xs cursor-pointer" style={{ color: 'hsl(var(--muted-foreground))' }}>Star-date calendar date (another way to set the same moment)</summary>
              <div className="mt-3 grid grid-cols-3 gap-3">
                <div><Label>Year{starCalendar.epoch_name ? ` (${starCalendar.epoch_name})` : ''}</Label><Input type="number" value={year} onChange={e => handleDateChange(Number(e.target.value), month, day)} className="mt-1" /></div>
                <div><Label>Month</Label>
                  {starMonths.length > 0 ? (
                    <Select value={String(effectiveMonth)} onValueChange={v => handleDateChange(year, Number(v), day)}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>{monthOptions.map((m, i) => <SelectItem key={i} value={String(i + 1)}>{m.name}</SelectItem>)}</SelectContent>
                    </Select>
                  ) : (
                    <Input type="number" min="1" max="12" value={month} onChange={e => handleDateChange(year, Number(e.target.value), day)} className="mt-1" />
                  )}
                </div>
                <div><Label>Day</Label><DaySelect value={day} days={monthOptions[effectiveMonth - 1]?.days} onChange={d => handleDateChange(year, month, d)} /></div>
              </div>
            </details>
          )}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || !title.trim()}>{saving ? 'Saving...' : (event?.id ? 'Save Changes' : 'Add Event')}</Button>
        </div>
      </div>
    </div>
  );
}