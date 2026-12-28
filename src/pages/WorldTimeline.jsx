import LoadingTale from '@/components/LoadingTale';
import ToolMenu from '@/components/ui/tool-menu';
import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import { Globe2, Plus, Clock, Route, AlertTriangle, ArrowUpRight, Calendar, Star, Check, ChevronsUp, ChevronDown, ChevronRight, LayoutTemplate, Sparkles, Link2, Hourglass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import { pullTimelineLore } from '@/lib/timelineLorePull';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTheme } from '@/lib/ThemeContext';
import { applyWorldTheme } from '@/lib/applyWorldTheme';
import PlanetaryCalendarEditor from '@/components/PlanetaryCalendarEditor';
import { formatStarDate, formatPlanetaryDate, computeSnapshotFromEvent, stardateToDate } from '@/lib/planetaryCalendar';
import { getCurrentStardate, formatUniversalStardate, ensureStardateAnchor } from '@/lib/universalStardate';
import { createTimes, moveStardate, timeOf } from '@/lib/worldTime';
import { computeCelestialState } from '@/lib/celestialSimulation';
import CosmicDateExplorer from '@/components/CosmicDateExplorer';
import EraManager from '@/components/EraManager';
import TimelineBoard from '@/components/board/TimelineBoard';
import { formatNumber } from '@/lib/formatNumber';
import { getStarCalendar, getWorldCalendar } from '@/lib/calendars';
import { askDeleteEvent } from '@/lib/timelineLoreSync';
import EventActionsMenu from '@/components/timeline/EventActionsMenu';
import LinkedDocuments, { useDocumentLinks, AttachDocumentDialog } from '@/components/documents/LinkedDocuments';
import HoverTip from '@/components/HoverTip';
import { eraStardateToDate } from '@/lib/eraStardate';
import useEventDate from '@/hooks/useEventDate';
import { stretchErasForEvent, insertEra } from '@/lib/eraStretch';
import DaySelect from '@/components/timeline/DaySelect';
import { levelEventAt, syncLevelToMark } from '@/lib/planetLevels';
import PlanetLevelChip from '@/components/timeline/PlanetLevelChip';
import TemplateEventPicker from '@/components/timeline/TemplateEventPicker';
import CrossPlanetLinkDialog from '@/components/timeline/CrossPlanetLinkDialog';
import EventQuestionnaire from '@/components/timeline/EventQuestionnaire';
import StorylinesPanel from '@/components/timeline/StorylinesPanel';
import { useAIEnabled } from '@/lib/aiSettings';
import BackLink from '@/components/BackLink';
import LoreLibrarian from '@/components/LoreLibrarian';
import { usePageLabel } from '@/lib/navHistory';
import { timelineWorldId } from '@/lib/pocketUniverses';
import useKept from '@/hooks/useKept';
import { openHolesOf } from '@/lib/plotHoles';

// what this browser remembered before the choice moved to the account
const wasHidden = (id) => { try { return localStorage.getItem(`timeline-show-universal-${id}`) === 'false' ? [id] : []; } catch { return []; } };

export default function WorldTimeline() {
  const aiEnabled = useAIEnabled();
  const { id } = useParams();
  const [world, setWorld] = useState(null);
  const [universe, setUniverse] = useState(null);
  const [eras, setEras] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [attachingTo, setAttachingTo] = useState(null); // event to attach PDFs to
  const eventDocs = useDocumentLinks({ world_id: id, target_type: 'event' });
  const [showCreate, setShowCreate] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [startFromEvent, setStartFromEvent] = useState(null);
  const [starCalendar, setStarCalendar] = useState(null);
  const [planetaryCalendar, setPlanetaryCalendar] = useState(null);
  const [showCalendarEditor, setShowCalendarEditor] = useState(false);
  const [cosmicDateEvent, setCosmicDateEvent] = useState(null);
  const [allWorlds, setAllWorlds] = useState([]);
  const [solarSystems, setSolarSystems] = useState([]);
  const [galaxies, setGalaxies] = useState([]);
  const [liveStardate, setLiveStardate] = useState(0);
  const [boardView, setBoardView] = useState(false);
  // Remembered per planet so the choice sticks between visits
  const [universalOff, keepUniversalOff] = useKept('timeline_universal_off', wasHidden(id)), showUniversalEvents = !universalOff.includes(id);
  usePageLabel('Timeline');
  const toggleUniversalEvents = () => keepUniversalOff((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const [showEraManager, setShowEraManager] = useState(false);
  const [showCrossLinks, setShowCrossLinks] = useState(false);
  const [showQuestionnaire, setShowQuestionnaire] = useState(false);
  const [questionnaireInitial, setQuestionnaireInitial] = useState(null);
  // The Timeline Oracle panel: storylines and plot holes.
  const [oracleTab, setOracleTab] = useState(null); // null = closed | 'storylines' | 'holes'
  const [focusHole, setFocusHole] = useState(null);
  const [highlight, setHighlight] = useState(null); // { ids, color, scrollTo }
  const [holes, setHoles] = useState([]);
  useEffect(() => { if (world?.id) setHoles(openHolesOf(world)); }, [world?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (highlight?.scrollTo) document.getElementById(`ev-${highlight.scrollTo}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlight]);
  const [collapsedEras, setCollapsedEras] = useState({});
  const toggleEra = (eraName) => setCollapsedEras((prev) => ({ ...prev, [eraName]: !prev[eraName] }));
  const [evolutionLevels, setEvolutionLevels] = useState([]);
  const navigate = useNavigate();
  const { setThemeName, setCustomAccent } = useTheme();
  const themeApi = useTheme();

  const goBack = (fallback) => {
    navigate(fallback);
  };

  useEffect(() => { loadData(); }, [id]);

  // A planet tied to another world has a star date of its own. (A pocket universe goes by the planet it follows.)
  const clockWorld = world && timelineWorldId(world) !== id ? allWorlds.find((w) => w.id === timelineWorldId(world)) || world : world;
  const ownTime = useMemo(() => timeOf(clockWorld, universe), [clockWorld, universe]);
  useEffect(() => {
    setLiveStardate(getCurrentStardate(ownTime));
    const interval = setInterval(() => setLiveStardate(getCurrentStardate(ownTime)), 500);
    return () => clearInterval(interval);
  }, [ownTime]);

  const loadData = async () => {
    try {
      const w = await base44.entities.World.get(id);
      setWorld(w);
      const u = await ensureStardateAnchor(await base44.entities.Universe.get(w.universe_id), base44);
      setUniverse(u);
      applyWorldTheme(themeApi, w, u);
      const [allW, systems, glx] = await Promise.all([
        base44.entities.World.filter({ universe_id: w.universe_id }),
        base44.entities.SolarSystem.filter({ universe_id: w.universe_id }),
        base44.entities.Galaxy.filter({ universe_id: w.universe_id }),
      ]);
      setAllWorlds(allW);
      setSolarSystems(systems);
      setGalaxies(glx);
      const e = await base44.entities.Era.filter({ universe_id: w.universe_id });
      // Only universe-wide eras plus this planet's own eras
      setEras(e.filter(er => !er.world_id || er.world_id === id).sort((a, b) => (a.order_index || 0) - (b.order_index || 0)));
      const lvls = await base44.entities.EvolutionLevel.filter({ universe_id: w.universe_id });
      setEvolutionLevels([...lvls].sort((a, b) => (a.order_index || 0) - (b.order_index || 0)));
      const ev = await base44.entities.TimelineEvent.filter({ universe_id: w.universe_id });
      setEvents(ev);
      // Lore cards named in this planet's events join its Lore Library
      pullTimelineLore({ universeId: w.universe_id, worldId: id, events: ev })
        .then((n) => { if (n) toast({ title: `Added ${n} lore card${n === 1 ? '' : 's'} from the timeline to the Lore Library` }); })
        .catch((err) => console.error(err));
      // Load star-date calendar (universe-level)
      setStarCalendar(await getStarCalendar(w.universe_id));
      // Load planetary calendar for this world
      setPlanetaryCalendar(await getWorldCalendar(timelineWorldId(w)));
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const getEraIndex = (eraId) => {
    const idx = eras.findIndex(e => e.id === eraId);
    return idx >= 0 ? idx : 999;
  };

  // On a planet tied to another world, events of the whole universe are told in the planet's own time, and its own events in the universe's where the sky is meant
  const toUniverse = (at) => moveStardate(at, universe, clockWorld, null);
  const getEventStardate = (ev) => {
    const at = ev.universal_stardate != null ? ev.universal_stardate : starCalendar && ev.year != null ? computeSnapshotFromEvent(ev.year, ev.month, ev.day, starCalendar).timestamp : 0;
    return ev.world_id ? at : moveStardate(at, universe, null, clockWorld);
  };
  const editEvent = (ev) => setEditingEvent(ev.world_id || !ownTime?.tied ? ev : { ...ev, universal_stardate: getEventStardate(ev) });

  // A pocket universe following a planet's timeline shows that planet's events too.
  // the day it is there now, in its own calendar and eras
  const today = (() => {
    const calendar = planetaryCalendar || starCalendar; if (!universe || !world || !calendar) return '';
    const t = createTimes({ universes: [ownTime], worlds: [{ id, name: world.name, universe_id: universe.id }], calendars: [{ ...calendar, world_id: id }], eras: eras.map((e) => ({ ...e, universe_id: universe.id })) }); return t.say(id, t.now(id));
  })();
  const followId = world && timelineWorldId(world) !== id ? timelineWorldId(world) : null;
  const displayEvents = events.filter(e => e.world_id === id || (followId && e.world_id === followId) || (showUniversalEvents && !e.world_id));
  // Only this planet's events decide its level (stardate filled in for older events)
  const planetEvents = events
    .filter(e => e.world_id === id)
    .map(e => ({ ...e, universal_stardate: getEventStardate(e) }));
  const sorted = [...displayEvents].sort((a, b) => {
    const eraA = getEraIndex(a.era_id);
    const eraB = getEraIndex(b.era_id);
    if (eraA !== eraB) return eraA - eraB;
    return getEventStardate(a) - getEventStardate(b);
  });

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
        <div className="px-4 pt-4 pb-2">
          <BackLink fallback={`/world/${id}`} fallbackLabel={world?.name} />
          <h2 className="mt-1 font-bold" style={{ color: 'hsl(var(--foreground))' }}>Planet Timeline</h2>
        </div>
        {/* The timeline's tools sit right under its name; the space below stays empty. */}
        <div className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
          <div className="rounded-lg border p-2 text-xs" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
            <span style={{ color: 'hsl(var(--muted-foreground))' }}>Stardate:</span>
            <span className="font-medium tabular-nums" style={{ color: 'hsl(var(--primary))' }}> {formatUniversalStardate(liveStardate, universe)}</span>
            {today && <p data-today className="mt-1" style={{ color: 'hsl(var(--foreground))' }}>Today: {today}</p>}
            <Link to={`/multiverse/time?place=${clockWorld?.id || id}`} className="mt-1 flex items-center gap-1 underline" style={{ color: 'hsl(var(--muted-foreground))' }}><Hourglass className="h-3 w-3" /> {ownTime?.tied ? 'Tied to another world' : 'Time across worlds'}</Link>
          </div>
          <HoverTip side="right" label="Show or hide universe-wide events on this planet's timeline">
          <button onClick={toggleUniversalEvents} className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-xs hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))', color: showUniversalEvents ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))' }}>
            <div className="flex h-4 w-4 items-center justify-center rounded border-2" style={{ borderColor: showUniversalEvents ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: showUniversalEvents ? 'hsl(var(--primary))' : 'transparent' }}>
              {showUniversalEvents && <Check className="h-3 w-3" style={{ color: 'hsl(var(--primary-foreground))' }} />}
            </div>
            <Star className="h-3.5 w-3.5" />
            Show Universal Events
          </button>
          </HoverTip>
          <HoverTip side="right" label="Create a new event on this planet">
          <Button onClick={() => setShowCreate(true)} className="mt-2 w-full gap-2">
            <Plus className="h-4 w-4" /> Add Event
          </Button>
          </HoverTip>
          <ToolMenu trigger={<Button variant="outline" className="mt-1 w-full gap-2"><Sparkles className="h-4 w-4" /> Lore Oracle <ChevronDown className="h-3 w-3 opacity-60" /></Button>} items={[
            { label: 'New event', hint: 'Answer eight questions to make its lore card and place it on the timeline', icon: Plus, run: () => setShowQuestionnaire(true) },
            { label: 'Storylines and plot holes', hint: 'Move whole storylines, and find gaps to fill', icon: Route, run: () => { setFocusHole(null); setOracleTab('storylines'); } },
            aiEnabled && { label: 'Link other planets', hint: 'Copy events that name another planet onto its timeline', icon: Link2, run: () => setShowCrossLinks(true) },
          ]} />
          <ToolMenu trigger={<Button variant="outline" className="mt-1 w-full gap-2"><Clock className="h-4 w-4" /> Eras and calendar <ChevronDown className="h-3 w-3 opacity-60" /></Button>} items={[
            { label: 'Eras', hint: 'Create, reorder and colour them', icon: Clock, run: () => setShowEraManager(true) },
            { label: planetaryCalendar ? planetaryCalendar.name : 'Set up a calendar', hint: planetaryCalendar ? 'This planet’s calendar' : 'Months, days and seasons of its own', icon: Calendar, run: () => setShowCalendarEditor(true) },
          ]} />
          <HoverTip side="right" label="Open the timeline for the whole universe">
          <Link to={`/universe/${world?.universe_id}/timeline`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--sidebar-foreground))' }}>
            <ArrowUpRight className="h-4 w-4" /> Universal Timeline
          </Link>
          </HoverTip>
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="flex-1 ml-60 overflow-y-auto" style={oracleTab ? { marginRight: 420 } : undefined}>
        <div className={boardView ? 'p-6' : 'px-6 pb-8 pt-6'}>
          <header className="mb-6 flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>{world?.name} Timeline</h1>
              {followId && (
                <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  Follows {allWorlds.find(x => x.id === followId)?.name || 'a planet'}&rsquo;s timeline: its calendar and events show here. Change this on the universe&rsquo;s home page.
                </p>
              )}
              <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {formatNumber(sorted.length)} events{showUniversalEvents ? ' (incl. universal)' : ''}
              </p>
            </div>
            {aiEnabled && <div className="ml-auto mr-2"><LoreLibrarian worldId={id} universeId={world?.universe_id} worldName={world?.name} buttonLabel="Ask the Librarian" /></div>}
            <div className="flex overflow-hidden rounded-lg border border-border">
              {[['List', false], ['Board', true]].map(([label, val]) => (
                <HoverTip key={label} label={val ? 'Arrange events as cards on a free-form board' : 'Show events as a list grouped by era'}>
                <button onClick={() => setBoardView(val)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors ${boardView === val ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`}>
                  {label}
                </button>
                </HoverTip>
              ))}
            </div>
          </header>

          {boardView ? (
            <TimelineBoard universeId={world?.universe_id} worldId={id} universe={universe} />
          ) : sorted.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-24" style={{ borderColor: 'hsl(var(--border))' }}>
              <Clock className="mb-4 h-12 w-12 opacity-20" />
              <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No events for this planet yet.</p>
              <Button onClick={() => setShowCreate(true)} className="mt-4 gap-2">
                <Plus className="h-4 w-4" /> Add First Event
              </Button>
            </div>
          ) : (
            <div className="space-y-8">
              {Object.entries(grouped).map(([eraName, eraEvents]) => {
                const era = eras.find(e => e.name === eraName);
                return (
                  <div key={eraName}>
                    <button onClick={() => toggleEra(eraName)} className="mb-3 flex w-full items-center gap-3 text-left hover:opacity-80">
                      {collapsedEras[eraName] ? <ChevronRight className="h-4 w-4 shrink-0 opacity-60" /> : <ChevronDown className="h-4 w-4 shrink-0 opacity-60" />}
                      <div className="h-3 w-3 shrink-0 rounded-full" style={{ background: era?.color || 'hsl(var(--primary))' }} />
                      <h2 className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>{eraName}</h2>
                      {era?.abbreviation && (
                        <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>{era.abbreviation}</span>
                      )}
                      <span className="text-xs opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>{eraEvents.length} events</span>
                      {era?.start_stardate != null && (
                        <span className="ml-auto text-[10px] tabular-nums opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>
                          starts {formatUniversalStardate(era.start_stardate, universe)}
                        </span>
                      )}
                    </button>
                    {!collapsedEras[eraName] && (
                    <div className="relative ml-1.5 border-l-2 pl-6" style={{ borderColor: era?.color || 'hsl(var(--border))' }}>
                      {eraEvents.map((ev) => (
                        <div key={ev.id} id={`ev-${ev.id}`} className="relative mb-5 transition-opacity"
                          style={highlight?.ids && !highlight.ids.includes(ev.id) ? { opacity: 0.3 } : undefined}>
                          <div className="absolute -left-[31px] top-1 h-3.5 w-3.5 rounded-full border-2" style={{ background: 'hsl(var(--card))', borderColor: era?.color || 'hsl(var(--primary))' }} />
                          <div className="rounded-lg border p-3" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
                            <div className="flex items-center justify-between">
                              <h3 className="flex items-center gap-1.5 text-sm font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
                                {highlight?.ids?.includes(ev.id) && <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: highlight.color }} />}
                                {ev.title}
                                {(() => {
                                  const mine = holes.filter((h) => h.eventIds?.includes(ev.id));
                                  if (!mine.length) return null;
                                  return (
                                    <button onClick={() => { setFocusHole(mine[0].key); setOracleTab('holes'); }} title={mine.map((h) => h.title).join('\n')}
                                      className="flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold" style={{ background: 'rgba(245,158,11,0.15)', color: '#d97706' }}>
                                      <AlertTriangle className="h-3 w-3" /> {mine.length === 1 ? 'Plot hole' : `${mine.length} plot holes`}
                                    </button>
                                  );
                                })()}
                              </h3>
                              <div className="flex items-center gap-1">
                                {(() => {
                                  // Primary date: compute from the event's stardate using the planet's calendar
                                  const evStardate = getEventStardate(ev);
                                  if (planetaryCalendar) {
                                    const pDate = eraStardateToDate(evStardate, era, planetaryCalendar);
                                    // Show a single era marker: the era's abbreviation when it adds something,
                                    // otherwise the calendar's own epoch tag (never both, e.g. "BE AH").
                                    const eraAbbr = (era?.abbreviation || '').trim();
                                    const epochName = (planetaryCalendar.epoch_name || '').trim();
                                    const showEraAbbr = eraAbbr && eraAbbr.toUpperCase() !== epochName.toUpperCase();
                                    const dateCal = showEraAbbr ? { ...planetaryCalendar, epoch_name: '' } : planetaryCalendar;
                                    return <span className="text-xs font-medium" style={{ color: 'hsl(var(--primary))' }}>{formatPlanetaryDate(pDate.year, pDate.month, pDate.day, dateCal, null)}{showEraAbbr ? ` ${eraAbbr}` : ''}</span>;
                                  }
                                  if (starCalendar) {
                                    return <span className="text-xs font-medium" style={{ color: 'hsl(var(--primary))' }}>{formatStarDate(ev.year, ev.month, ev.day, starCalendar)}</span>;
                                  }
                                  return <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Year {ev.year}, M{ev.month}, D{ev.day}</span>;
                                })()}
                                <EventActionsMenu extras={['pdf']} onAction={async (action) => {
                                  if (action === 'pdf') setAttachingTo(ev);
                                  if (action === 'cosmic') setCosmicDateEvent(ev);
                                  if (action === 'startFrom') setStartFromEvent({ era_id: ev.era_id, year: ev.year, month: ev.month, day: ev.day, universal_stardate: getEventStardate(ev) });
                                  if (action === 'edit') editEvent(ev);
                                  if (action === 'duplicate') { const { id: _o, created_date: _cd, updated_date: _ud, created_by_id: _cbi, ...rest } = ev; await base44.entities.TimelineEvent.create({ ...rest, source_lore_entry_id: '', title: `${ev.title} (Copy)` }); loadData(); }
                                  if (action === 'delete' && await askDeleteEvent(ev)) loadData();
                                }} />
                              </div>
                            </div>
                            <p className="mt-1 text-[10px] font-bold tabular-nums" style={{ color: 'hsl(var(--primary))' }}>
                              {formatUniversalStardate(getEventStardate(ev), universe)}
                            </p>
                            {ev.cross_link_id && (
                              <p className="mt-0.5 flex items-center gap-1 text-[10px] opacity-60" style={{ color: 'hsl(var(--muted-foreground))' }}>
                                <Link2 className="h-2.5 w-2.5" /> linked from another planet
                              </p>
                            )}
                            {ev.world_id === id && (() => {
                              const levelEvent = levelEventAt(planetEvents, getEventStardate(ev));
                              const level = evolutionLevels.find(l => l.id === levelEvent?.level_id);
                              if (!level) return null;
                              return (
                                <div className="mt-1.5">
                                  <PlanetLevelChip level={level} marking={levelEvent.id === ev.id} />
                                </div>
                              );
                            })()}
                            {ev.description && <p className="mt-1 max-w-[110ch] text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{ev.description}</p>}
                            <LinkedDocuments compact className="mt-1.5" targetType="event" targetId={ev.id} worldId={id} universeId={world?.universe_id} data={eventDocs} />
                          </div>
                        </div>
                      ))}
                    </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {showCreate && <EventFormModal universeId={world?.universe_id} universe={ownTime} toUniverse={toUniverse} worldId={id} world={world} evolutionLevels={evolutionLevels} eras={eras} events={events} starCalendar={starCalendar} planetaryCalendar={planetaryCalendar} allWorlds={allWorlds} solarSystems={solarSystems} galaxies={galaxies} currentStardate={liveStardate} onClose={() => setShowCreate(false)} onSave={loadData} />}
      {startFromEvent && <EventFormModal universeId={world?.universe_id} universe={ownTime} toUniverse={toUniverse} worldId={id} world={world} evolutionLevels={evolutionLevels} eras={eras} events={events} starCalendar={starCalendar} planetaryCalendar={planetaryCalendar} allWorlds={allWorlds} solarSystems={solarSystems} galaxies={galaxies} currentStardate={liveStardate} event={startFromEvent} onClose={() => setStartFromEvent(null)} onSave={loadData} />}
      {editingEvent && <EventFormModal universeId={world?.universe_id} universe={ownTime} toUniverse={toUniverse} worldId={id} world={world} evolutionLevels={evolutionLevels} eras={eras} events={events} starCalendar={starCalendar} planetaryCalendar={planetaryCalendar} allWorlds={allWorlds} solarSystems={solarSystems} galaxies={galaxies} currentStardate={liveStardate} event={editingEvent} onClose={() => setEditingEvent(null)} onSave={loadData} />}
      {attachingTo && (
        <AttachDocumentDialog targetType="event" targetId={attachingTo.id} worldId={id} universeId={world?.universe_id}
          onDone={eventDocs.reload} onClose={() => setAttachingTo(null)} />
      )}
      {showEraManager && <EraManager universeId={world?.universe_id} worldId={id} eras={eras} onClose={() => setShowEraManager(false)} onUpdate={loadData} />}
      {showQuestionnaire && world && (
        <EventQuestionnaire world={world} calendar={planetaryCalendar} eras={eras} events={ownTime?.tied ? displayEvents.filter((e) => e.world_id) : displayEvents} aiEnabled={aiEnabled} initial={questionnaireInitial}
          onClose={() => { setShowQuestionnaire(false); setQuestionnaireInitial(null); }} onCreated={loadData} />
      )}
      {oracleTab && world && (
        <StorylinesPanel world={world} calendar={planetaryCalendar} eras={eras} events={ownTime?.tied ? displayEvents.filter((e) => e.world_id) : displayEvents} aiEnabled={aiEnabled}
          tab={oracleTab} focusHole={focusHole}
          onClose={() => { setOracleTab(null); setHighlight(null); }}
          onChanged={loadData} onHighlight={setHighlight} onHoles={setHoles}
          onNewEvent={(init) => { setQuestionnaireInitial(init); setShowQuestionnaire(true); }}
          onEditEvent={editEvent} />
      )}
      {showCrossLinks && (
        <CrossPlanetLinkDialog world={world} universe={universe} events={planetEvents} allWorlds={allWorlds}
          onClose={() => setShowCrossLinks(false)} onCreated={loadData} />
      )}
      {showCalendarEditor && (
        <PlanetaryCalendarEditor
          worldId={id}
          universeId={world?.universe_id}
          existingCalendar={planetaryCalendar}
          onClose={() => setShowCalendarEditor(false)}
          onSaved={() => { setShowCalendarEditor(false); loadData(); }}
        />
      )}
      {cosmicDateEvent && (
        <CosmicDateExplorer event={cosmicDateEvent} stardate={toUniverse(getEventStardate(cosmicDateEvent))} universe={universe} universeId={world?.universe_id} onClose={() => setCosmicDateEvent(null)} />
      )}
    </div>
  );
}

function EventFormModal({ universeId, universe, toUniverse, worldId, world, evolutionLevels, eras, events, starCalendar, planetaryCalendar, allWorlds, solarSystems, galaxies, currentStardate, event, onClose, onSave }) {
  const [title, setTitle] = useState(event?.title || '');
  const [description, setDescription] = useState(event?.description || '');
  const [saving, setSaving] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [localEras, setLocalEras] = useState(eras);
  const activeCalendar = planetaryCalendar || starCalendar;
  const when = useEventDate({ event, eras: localEras, calendar: activeCalendar, now: universe?.default_event_stardate ?? currentStardate, worldId });
  const { eraId, year, month, day, stardate: universalStardate, setStardate: handleStardateChange, setDate: handleDateChange } = when;
  const [newEraName, setNewEraName] = useState('');
  const [creatingEra, setCreatingEra] = useState(false);
  // An event marks the level the planet reaches; later events keep it until the next mark
  const markedLevelId = (() => {
    if (event?.level_id) return event.level_id;
    try {
      return (JSON.parse(world?.level_history || '[]') || []).find(h => h.event_id === event?.id)?.level_id || '';
    } catch { return ''; }
  })();
  const [levelId, setLevelId] = useState(markedLevelId);
  const [advanceLevel, setAdvanceLevel] = useState(!!markedLevelId);
  const otherPlanetEvents = events.filter(e => e.world_id === worldId && e.id !== event?.id);
  const levelBeforeIdx = evolutionLevels.findIndex(l => l.id === levelEventAt(otherPlanetEvents, Number(universalStardate) || 0)?.level_id);
  const suggestedLevel = evolutionLevels[levelBeforeIdx + 1] || evolutionLevels[0] || null;
  const toggleAdvance = () => {
    const next = !advanceLevel;
    setAdvanceLevel(next);
    if (next && !levelId) setLevelId(suggestedLevel?.id || '');
  };
  const activeMonths = activeCalendar ? (() => { try { return JSON.parse(activeCalendar.months); } catch { return []; } })() : [];
  const monthOptions = activeMonths.length > 0 ? activeMonths : Array.from({ length: 12 }, (_, i) => ({ name: `Month ${i + 1}`, days: 30 }));
  const effectiveMonth = Math.min(Math.max(1, month), monthOptions.length);
  const handleEraChange = (id) => when.setEra(localEras.find(e => e.id === id) || null);

  // A template only fills the form; the date and any edits stay yours
  const handlePickTemplate = (template) => {
    setTitle(template.title);
    setDescription(template.description);
    setLevelId(template.level.id);
    setAdvanceLevel(true);
    setShowTemplates(false);
  };

  const handleCreateEra = async () => {
    if (!newEraName.trim()) return;
    setCreatingEra(true);
    try {
      // added after the last era, a year after its last event
      const era = await insertEra({ universeId, worldId: worldId, position: 'end', data: { name: newEraName.trim(), color: '#7C3AED' } });
      setLocalEras([...localEras, era]);
      when.setEra(era);
      setNewEraName('');
    } catch (err) { console.error(err); }
    setCreatingEra(false);
  };

  const handleSubmit = async () => {
    if (!title.trim()) return;
    setSaving(true);
    let savedOk = false;
    try {
      const stardate = Number(universalStardate), sky = Number(Number(toUniverse(stardate)).toFixed(2)); // sky: the same moment in the universe's time
      const payload = {
        // Editing a universal event here must not turn it into a planet event
        universe_id: universeId, world_id: event?.id ? (event.world_id || null) : worldId,
        title, description, era_id: eraId,
        year, month, day,
        universal_stardate: event?.id && !event.world_id && universe?.tied ? sky : stardate,
        level_id: advanceLevel ? levelId : '',
      };
      const celestialState = JSON.stringify(computeCelestialState(sky, allWorlds, solarSystems, galaxies));
      const starDateLabel = formatUniversalStardate(stardate, universe);
      let savedEventId = event?.id;
      if (event?.id) {
        await base44.entities.TimelineEvent.update(event.id, payload);
        // Event is saved — from here on, extras must not keep the form open.
        savedOk = true;
        const existing = await base44.entities.CelestialSnapshot.filter({ event_id: event.id });
        if (existing.length > 0) {
          await base44.entities.CelestialSnapshot.update(existing[0].id, { timestamp: sky, star_date: starDateLabel, universal_stardate: sky, celestial_state: celestialState });
        } else {
          await base44.entities.CelestialSnapshot.create({ universe_id: universeId, name: `${title} — Cosmic Snapshot`, description: `Auto-saved celestial alignment for event "${title}".`, timestamp: sky, star_date: starDateLabel, universal_stardate: sky, celestial_state: celestialState, is_permanent: true, event_id: event.id });
        }
      } else {
        const created = await base44.entities.TimelineEvent.create(payload);
        savedEventId = created.id;
        savedOk = true;
        await base44.entities.CelestialSnapshot.create({ universe_id: universeId, name: `${title} — Cosmic Snapshot`, description: `Auto-saved celestial alignment for event "${title}".`, timestamp: sky, star_date: starDateLabel, universal_stardate: sky, celestial_state: celestialState, is_permanent: true, event_id: created.id });
      }
      await stretchErasForEvent({ universeId, eraId, stardate });
      try {
        await pullTimelineLore({ universeId, worldId, events: [{ id: savedEventId, world_id: payload.world_id, title, description, linked_entry_ids: event?.linked_entry_ids }] });
      } catch (err) { console.error(err); }
      try {
        const others = events.filter(e => e.world_id === worldId && e.id !== savedEventId);
        await syncLevelToMark(worldId, others, event?.id ? { ...event, level_id: markedLevelId } : null, { ...payload, id: savedEventId });
      } catch (err) { console.error(err); }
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
      <div className="relative z-10 max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border p-6 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <h2 className="mb-4 text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{event?.id ? 'Edit Event' : 'Add Planet Event'}</h2>
        {!event?.id && evolutionLevels.length > 0 && (
          <div className="mb-4">
            <Button variant="outline" size="sm" onClick={() => setShowTemplates(v => !v)} className="w-full gap-2">
              <LayoutTemplate className="h-3.5 w-3.5" />
              {showTemplates ? 'Hide template events' : 'Start from a template event'}
            </Button>
            {showTemplates && (
              <div className="mt-2">
                <TemplateEventPicker evolutionLevels={evolutionLevels} onPick={handlePickTemplate} />
              </div>
            )}
          </div>
        )}
        <div className="space-y-4">
          <div><Label>Title</Label><Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Event title..." className="mt-1" autoFocus /></div>
          <div><Label>Description</Label><Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="What happened..." className="mt-1" rows={2} /></div>
          <div className="rounded-lg border p-3" style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--muted))' }}>
            <Label className="flex items-center gap-1.5"><Star className="h-3.5 w-3.5" /> Universal Stardate</Label>
            <Input type="number" step="0.01" value={universalStardate} onChange={e => handleStardateChange(e.target.value)} className="mt-1 tabular-nums" />
            <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{formatUniversalStardate(Number(universalStardate) || 0, universe)}</p>
            {activeCalendar && (
              <p className="mt-0.5 text-xs font-medium" style={{ color: 'hsl(var(--primary))' }}>
                {(() => {
                  const pDate = stardateToDate(Number(universalStardate) || 0, activeCalendar);
                  return formatPlanetaryDate(pDate.year, pDate.month, pDate.day, activeCalendar, null);
                })()}
              </p>
            )}
          </div>
          <div>
            <Label>Era</Label>
            <Select value={eraId || 'none'} onValueChange={handleEraChange}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="none">No era</SelectItem>{localEras.map(e => <SelectItem key={e.id} value={e.id}>{e.name}{e.abbreviation ? ` (${e.abbreviation})` : ''}{!e.world_id ? ' — universe-wide' : ''}</SelectItem>)}</SelectContent>
            </Select>
            <div className="mt-1 flex gap-1">
              <Input value={newEraName} onChange={e => setNewEraName(e.target.value)} placeholder="New era name..." className="text-xs" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleCreateEra(); } }} />
              <Button size="sm" variant="outline" onClick={handleCreateEra} disabled={creatingEra || !newEraName.trim()} className="shrink-0 px-2">
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
            {when.note && <p role="status" className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>{when.note}</p>}
          </div>
          {activeCalendar && (
          <div className="grid grid-cols-3 gap-3">
            <div><Label>Year{activeCalendar?.epoch_name ? ` (${activeCalendar.epoch_name})` : ''}</Label><Input type="number" value={year} onChange={e => handleDateChange(Number(e.target.value), month, day)} className="mt-1" /></div>
            <div><Label>Month</Label>
              {activeMonths.length > 0 ? (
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
          )}
          {evolutionLevels.length > 0 && (
            <div className="rounded-lg border p-3 transition-colors"
              style={{ borderColor: advanceLevel ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: advanceLevel ? 'hsl(var(--primary) / 0.08)' : 'hsl(var(--muted))' }}>
              <button type="button" onClick={toggleAdvance} className="flex w-full items-center gap-3 text-left">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded border-2" style={{ borderColor: advanceLevel ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: advanceLevel ? 'hsl(var(--primary))' : 'transparent' }}>
                  {advanceLevel && <Check className="h-3 w-3" style={{ color: 'hsl(var(--primary-foreground))' }} />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }}>
                    <ChevronsUp className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} /> This event advances the planet's level
                  </div>
                  <p className="mt-0.5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    The planet keeps this level for every following event until the next event you mark.
                  </p>
                </div>
              </button>
              {advanceLevel && (
                <div className="mt-3 pl-8">
                  <Label className="text-xs">Level reached at this event</Label>
                  <Select value={levelId} onValueChange={setLevelId}>
                    <SelectTrigger className="mt-1 h-9"><SelectValue placeholder="Choose a level" /></SelectTrigger>
                    <SelectContent>
                      {evolutionLevels.map(l => (
                        <SelectItem key={l.id} value={l.id}>{l.level} · {l.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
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