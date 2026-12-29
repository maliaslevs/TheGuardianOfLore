import LoadingTale from '@/components/LoadingTale';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Hammer, LayoutGrid } from 'lucide-react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { RECORDS_ROLE, recordsSection, rememberDoor } from '@/lib/multiverse/records';
import PlanRoom from '@/components/room/PlanRoom';
import { SCREEN_ART } from '@/components/room/roomKinds';
import usePlanSaver, { newestPlan } from '@/hooks/usePlanSaver';
import { PLAN_FULL, parsePlan, serializePlan } from '@/lib/floorplan';
import { sidesOf, wayInto } from '@/lib/room/addRoom';
import { mergePlans, usePlanFeed } from '@/lib/planFeed';
import { byShelf } from '@/lib/room/shelf';
import LoreLibrarian from '@/components/LoreLibrarian';
import BuildOut from '@/components/room/BuildOut';
import RoomsPanel from '@/components/room/RoomsPanel';
import { planetSections, usePlanetCounts } from '@/components/room/planetSections';
import { bodiesOutside, groupShown, systemGroups, universeSections, useUniverseCounts } from '@/components/room/universeSections';
import { panel } from '@/components/room/RoomFrame';
import { toast } from '@/components/ui/use-toast';
import { useAIEnabled } from '@/lib/aiSettings';
import { newestDesign } from '@/hooks/useRoomDesign';
import { ROOM_NOUN as noun, parseDesign, parseOffice } from '@/lib/room/design';
import { comeBack, homePath, isMade, parseRef, universeOf } from '@/lib/room/officeRef';
import { homeOf } from '@/lib/room/homeOf';
import { hrefOf } from '@/lib/doorLinks';
import { wayIn } from '@/lib/boats';
import { planetsOnly } from '@/lib/pocketUniverses';

const safe = (p) => p.catch(() => []), NOTHING = { lore: [], docs: [], boards: [], events: [], taxa: [], goods: [] };

// A room of a floorplan in 3D: /world/:id/room/:mapId?floor=…&room=…
export default function PlanRoomPage() {
  const { id, mapId } = useParams(), { state } = useLocation(), [data, setData] = useState(null), [failed, setFailed] = useState('');
  useEffect(() => {
    let on = true; const e = base44.entities; setData(null); setFailed('');
    const of = universeOf(id); // the universe whose control room it is joined to
    Promise.all([homeOf(id), e.WorldMap.get(mapId), safe(e.WorldMap.filter({ world_id: id })), safe(e.World.filter({ parent_id: id })), safe(e.LoreEntry.filter(of ? { universe_id: of } : { world_id: id }, 'title', of ? 5000 : 1000)), of ? [] : safe(e.Document.filter({ world_id: id }, '-updated_date', 1000)), of && skyOf(of)])
      .then(([world, map, maps, near, lore, docs, sky]) => { if (on) setData({ world, map, maps: maps.some((m) => m.id === map.id) ? maps : [...maps, map], moons: near.filter((w) => w.planet_type === 'moon'), cards: new Map(lore.map((c) => [c.id, c])), docs, sky }); })
      .catch((err) => { console.error(err); if (on) setFailed('This floorplan could not be opened.'); });
    return () => { on = false; };
  }, [id, mapId]);
  if (failed) return <Sorry id={id} mapId={mapId} back={state?.back}>{failed}</Sorry>;
  return data ? <Building key={data.map.id} {...data} /> : <div className="flex h-screen items-center justify-center bg-black text-white">{state?.through ? <Falling to={state.through} glow={state.glow} /> : <LoadingTale />}</div>;
}

// On the way through a door to somewhere far away
function Falling({ to, glow }) {
  const c = glow || '#8f7bff';
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <style>{'@keyframes falling{to{transform:rotate(-360deg) scale(1.6)}}html[data-still] .falling{animation:none!important}'}</style>
      {[0, 1, 2].map((i) => <div key={i} aria-hidden="true" className="falling absolute rounded-full" style={{ width: `${130 - i * 38}vmax`, height: `${130 - i * 38}vmax`, opacity: 0.35, background: `conic-gradient(from ${i * 70}deg, transparent, ${c}, transparent 40%, ${c}99, transparent 75%)`, maskImage: 'radial-gradient(closest-side, transparent 25%, #000 60%, transparent)', WebkitMaskImage: 'radial-gradient(closest-side, transparent 25%, #000 60%, transparent)', animation: `falling ${9 - i * 2}s linear infinite` }} />)}
      <div className="relative rounded-2xl bg-black/50 py-6"><LoadingTale ring={false} label={`Through the door to ${to}`} /></div>
    </div>
  );
}

// whether this browser can draw in 3D at all (so a room that fails for another reason says so)
const canDraw3D = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };

function Sorry({ id, mapId, back, children }) {
  const navigate = useNavigate();
  return <div className="flex h-screen flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white"><p>{children}</p>{back && <button className="rounded-lg border border-white/30 px-4 py-2 text-sm hover:bg-white/10" onClick={() => navigate(back)}>Back through the door</button>}<button className="rounded-lg border border-white/30 px-4 py-2 text-sm hover:bg-white/10" onClick={() => navigate(`/world/${id}/map?map=${mapId}`)}>Back to the floorplan</button></div>;
}

// What the windows and the tables of a universe's own rooms show: its planets
async function skyOf(of) {
  const [all, systems] = await Promise.all([safe(base44.entities.World.filter({ universe_id: of })), safe(base44.entities.SolarSystem.filter({ universe_id: of }))]), worlds = planetsOnly(all), ids = worlds.filter((w) => (w.planet_type || 'habitable_planet') === 'habitable_planet').map((w) => w.id), maps = ids.length ? await safe(base44.entities.WorldMap.filter({ world_id: { $in: ids } })) : [];
  return { worlds, systems, mapsOf: (w) => maps.filter((m) => m.world_id === w) };
}

function Building({ world, map, maps, moons, cards, docs, sky = null }) {
  const office_room = world.office_room || '', home = !!parseRef(office_room)?.plan && parseRef(office_room).map_id === map.id; // home: the planet's control room is in this building
  const navigate = useNavigate(), [q, setQ] = useSearchParams(), [flat, setFlat] = useState(false); // flat: this computer can't draw in 3D
  const [plan, setPlan] = useState(() => parsePlan(newestPlan(map), map.building_type)), { save, flush, busy, adopt, known } = usePlanSaver(map), planRef = useRef(plan); planRef.current = plan;
  usePlanFeed(map.id, (s) => {
    let next = parsePlan(s, map.building_type); if (busy()) { next = mergePlans(known(), planRef.current, next, map.building_type); adopt(s); save(serializePlan(next)); } else adopt(s); // (both changed: neither is lost)
    planRef.current = next; steps.current = [[], []]; setPlan(next);
  }); // changed on the 2D plan
  const floor = plan.floors.find((f) => f.id === q.get('floor')) || plan.floors.find((f) => f.rooms.some((r) => r.id === q.get('room'))) || plan.floors.find((f) => f.rooms.length) || plan.floors[0];
  const room = floor?.rooms.find((r) => r.id === q.get('room')) || floor?.rooms[0], from = q.get('from') || '';
  const at = useRef(null); at.current = { floor, room };
  const outside = useMemo(() => (q.get('on') ? { on: q.get('on'), pin: q.get('pin') || '', ...(q.get('boat') ? { boat: q.get('boat') } : {}), ...(q.get('deep') ? { deep: '1' } : {}) } : null), []); // the 3D map it was entered from; deep: at the bottom of the sea, boat: which of its boats this is inside of (see lib/boats.js)
  // the planet's ready-made control room is one of these rooms: it is walked into as it is
  const made = parseRef(office_room), toMade = useCallback(async (way, open = false) => { if (!(await flush())) return; if (!open) comeBack(universeOf(world.id) || world.id, way); navigate(homePath(world.id), { replace: open }); }, [world.id]), atMade = isMade(made, map.id, room?.id);
  useEffect(() => { if (atMade) toMade('', true); }, [atMade]);
  const go = useCallback((f, r, by) => { const way = by || wayInto(planRef.current.floors.find((q) => q.id === f), r, at.current.room?.id); if (isMade(made, map.id, r)) toMade(way); else setQ({ floor: f, room: r, ...(way ? { from: way } : {}), ...outside }, { replace: true }); }, [setQ, office_room]);
  const [plot, setPlot] = useState(false), [said, setSaid] = useState(''), steps = useRef([[], []]); // its floorplan, as a tab of Edit room · steps: to undo, and to do again
  // out of a door, onto the 3D map the building stands on
  const stepOut = useCallback(async (on, door) => { if (!(await flush())) return false; navigate(`/world/${world.id}/map?${new URLSearchParams({ map: outside?.on || on, walk: map.id, ...(door ? { door } : {}), ...(outside?.pin ? { pin: outside.pin } : {}), ...(outside?.boat ? { boat: outside.boat } : {}) })}`); return true; }, [world.id, map.id, outside]);
  // …and from the dock one stands on into a boat of it: m its inside
  const goAboard = useCallback(async (m, on, pin, boat) => { const way = wayIn(m); if (!(await flush())) return false; navigate(way ? `/world/${world.id}/room/${m.id}?${new URLSearchParams({ floor: way.floor, room: way.room, ...(way.id ? { from: way.id } : {}), on, pin, boat })}` : `/world/${world.id}/map?map=${m.id}`); return true; }, [world.id]);
  const cross = useCallback(async (link, door) => { if (!(await flush())) return false; const { floor: f, room: r } = at.current; navigate(hrefOf(link), { state: { through: link.n, glow: link.g, back: `/world/${world.id}/room/${map.id}?${new URLSearchParams({ floor: f.id, room: r.id, from: door })}` } }); return true; }, [world.id, map.id]);
  const leave = useCallback(async () => { if (!(await flush())) return false; const { floor: f, room: r } = at.current; navigate(`/world/${world.id}/map?map=${map.id}${f && r ? `&floor=${f.id}&room=${r.id}` : ''}`); return true; }, [world.id, map.id]);
  // ── the planet's library, for furniture that opens it ──
  const counts = usePlanetCounts(world.id, { on: home }), aiEnabled = useAIEnabled(), [asking, setAsking] = useState(false), [building, setBuilding] = useState(false);
  const shelves = useUniverseCounts(world.universe_id, { on: !!sky }), space = useMemo(() => { if (!sky) return null; const d = parseDesign(newestDesign('Universe', world.universe)); return { bodies: bodiesOutside(sky.worlds, d.window_world), mapsOf: sky.mapsOf, worlds: groupShown(systemGroups(sky.systems, sky.worlds), d.table_system)?.worlds || [] }; }, [sky, world]);
  const library = useMemo(() => [...(sky ? universeSections({ universe: world.universe, worlds: sky.worlds, counts: shelves }).filter((s) => s.to) : planetSections({ world, counts: counts || (home ? null : NOTHING), maps, can: (k) => world[`enable_${k}`] !== false, home: world.name || 'The planet' }))
    .map((s) => ({ ...s, id: s.key, role: s.key, lines: s.lines || [], kind: SCREEN_ART[s.key] || 'grid', quiet: !home, ...(home ? {} : { stat: 'Click to open' }), ...(s.docs && !counts ? { docs: [...docs].sort(byShelf) } : {}), ...(sky && s.docs ? { docs: s.docs } : {}) })), ...(aiEnabled ? [{ key: 'librarian', id: 'librarian', role: 'librarian', act: 'librarian', kind: 'grid', title: 'Lore Librarian', stat: home ? 'Ask about anything on this planet' : 'Click to ask', lines: [], quiet: !home }] : []), { ...recordsSection, id: RECORDS_ROLE, role: RECORDS_ROLE, kind: 'grid', lines: [], quiet: !home }], [world, docs, maps, counts, home, sky, shelves, aiEnabled]);
  const toRecords = async () => { if (!(await flush())) return; rememberDoor(world.universe_id); navigate('/multiverse', { state: { hall: true } }); };
  const undo = async () => { const { plan: _p, door: _d, ...ref } = parseRef(office_room), next = JSON.stringify(ref); setBuilding(false); try { const back = await base44.entities.World.update(world.id, { office_room: next }); if (back && 'id' in back && back.office_room !== next) throw new Error('office_room not kept (Publish needed?)'); if (await flush()) navigate(`/world/${world.id}?view=office`); } catch (err) { console.error(err); toast({ title: 'That wasn’t saved', description: 'Please try again in a moment.', variant: 'destructive' }); } };
  const classic = async () => { if (!(await flush())) return; try { await base44.entities.World.update(world.id, { room_design: JSON.stringify({ ...parseOffice(newestDesign('World', world)), view: 'classic' }) }); } catch (err) { console.error(err); } navigate(`/world/${world.id}`); };
  const office = useMemo(() => (!home ? null : {
    stations: [{ key: 'room', id: 'where', role: 'room', act: 'where', kind: 'grid', title: `Where the ${noun} is`, stat: map.name, plate: ['Control Room', map.name], lines: [] }, { key: 'universe', id: 'universe', act: 'universe', kind: 'grid', title: 'Leave for the universe', stat: '', lines: [] }],
    onAct: (s, f) => { if (s.act === 'where') setBuilding(true); else if (s.act === 'universe') f.leave(null, async () => { if (await flush()) navigate(`/universe/${world.universe_id}`); }); },
  }), [home, map.name, world.universe_id]);
  const dress = office && { ...office,
    links: [{ label: 'Build out…', icon: Hammer, title: `Draw on, or put this ${noun} on a map`, run: () => setBuilding(true) }, { label: 'Planet page', icon: LayoutGrid, title: 'The planet as an ordinary page', run: classic }],
    panels: <>{building && <BuildOut worlds={[world]} maps={maps} built={map} go={async (path) => { if (await flush()) navigate(path); }} onUndo={undo} onClose={() => setBuilding(false)} style={{ ...panel, background: 'rgba(8,14,24,0.94)' }} />}</> };
  const sides = useMemo(() => (plot && floor && room ? sidesOf(plan, floor) : []), [plot, plan, floor, room]);
  const redraw = (next) => { const text = serializePlan(next); if (text.length > PLAN_FULL) { setSaid('This floorplan is full. A building can only hold so much.'); return false; } planRef.current = next; setPlan(next); save(text); return true; };
  const rebuild = (next) => { const was = serializePlan(plan); if (!redraw(next)) return false; steps.current = [[...steps.current[0].slice(-29), was], []]; return true; };
  const step = (i) => { const from = steps.current[i], s = from.pop(); if (!s) return; const was = serializePlan(plan); if (redraw(parsePlan(s, map.building_type))) { steps.current[1 - i].push(was); setSaid(i ? 'Done again.' : 'Undone.'); } };
  const drawn = { open: plot, onOpen: (on) => { setPlot(on); setSaid(''); }, render: (close, style, f) => <RoomsPanel plan={plan} type={map.building_type || 'other'} floorId={floor.id} here={room.id} {...(made?.doors && !made.plan && made.map_id === map.id ? { home: made.room_id, homeDoor: made.door } : {})} kit={plan.kit || ''} sides={sides} said={said} onSay={setSaid} steps={steps.current.map((l) => l.length)} undo={() => step(0)} redo={() => step(1)} keep={async (next) => rebuild(next)} go={(fl, r) => f.leave(null, () => go(fl, r, ''))} open2d={() => f.leave(null, leave)} onClose={close} style={style} /> };
  if (atMade) return <div className="h-screen bg-black" />;
  if (flat && flat.room !== `${floor?.id}:${room?.id}`) setFlat(false);
  if (flat) return <Sorry id={world.id} mapId={map.id}>{canDraw3D() ? <>This room couldn’t be built in 3D: {flat.message || String(flat)}. <button className="underline" onClick={() => setFlat(false)}>Try again</button></> : 'This browser can’t show 3D rooms. Turning on hardware acceleration in its settings usually helps.'}</Sorry>;
  if (!room || !floor._faces?.rooms.some((f) => f.roomId === room.id)) return <Sorry id={world.id} mapId={map.id}>This floorplan has no rooms to go into yet. Draw walls that close a loop, and they become a room.</Sorry>;
  return <PlanRoom key={`${floor.id}:${room.id}`} {...{ toRecords, ask: () => setAsking(true), librarian: aiEnabled && <LoreLibrarian worldId={sky ? undefined : world.id} universeId={world.universe_id} worldName={sky ? '' : world.name} shown={asking} onClose={() => setAsking(false)} />, world, maps, moons, map, plan, floor, room, from, library, cards, go, leave, stepOut, cross, office: dress, plot: drawn, sky: space, sunk: !!outside?.deep, pin: outside?.pin || '', boat: outside?.boat || '', goAboard }} onPlan={(text) => { steps.current = [[], []]; save(text || serializePlan(plan)); }} onNoGraphics={(err) => setFlat({ message: err?.message || String(err || 'unknown error'), room: `${floor.id}:${room.id}` })} />;
}