import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DoorOpen, Hammer } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import LoreLibrarian from '@/components/LoreLibrarian';
import ControlRoom from '@/components/room/ControlRoom';
import { BodyPanel, SystemPanel } from '@/components/room/PlanetPanels';
import { panel } from '@/components/room/RoomFrame';
import BuildOut from '@/components/room/BuildOut';
import { planetSections, usePlanetCounts } from '@/components/room/planetSections';
import RoomPicker from '@/components/room/RoomPicker';
import { recordsSection, rememberDoor } from '@/lib/multiverse/records';
import RoomsPanel from '@/components/room/RoomsPanel';
import { KINDS } from '@/components/room/roomKinds';
import useAnnex from '@/hooks/useAnnex';
import useMapSettings from '@/hooks/useMapSettings';
import useRoomDesign from '@/hooks/useRoomDesign';
import { isFeatureUnlocked } from '@/lib/evolutionDefaults';
import { ROOM_NOUN as noun, outsideOf, parseOffice, themeOf } from '@/lib/room/design';
import { viewFrom } from '@/lib/room/landView';
import { roomPath } from '@/lib/room/officeRef';
import { compass, findPlace, parseRef, seaMap } from '@/lib/room/place';

const HERE = 'gol-office-station';
// The view is only drawn again when something about the place has changed.
const samePlace = (p) => JSON.stringify([p.status, p.building?.name, p.room?.name, p.level, p.width, p.depth, p.heading, p.where, p.x, p.y, p.land?.id, p.land?.updated_date, p.town?.map.id, p.town?.map.updated_date, p.town?.x, p.town?.y]);

// A planet's control room, of any kind: what stands in it opens the planet's
// library, and the windows look out from wherever its building is on the map.
export default function PlanetRoom({ world, worlds, maps: given, level = 0, aiEnabled, onWorld, onRefresh, onClassic, onNoGraphics }) {
  const id = world.id, navigate = useNavigate();
  const frame = useRef(null), [asking, setAsking] = useState(false);
  const [design, change] = useRoomDesign('World', world, parseOffice, onWorld);
  const kind = themeOf(design), K = KINDS[kind], ship = kind === 'ship', out = outsideOf(design, 'world');
  const [place, setPlace] = useState(null); // where the office is, once worked out
  // the rooms added to it
  const refKey = world.office_room || '', keepRef = async (ref) => onWorld({ office_room: await (await import('@/lib/room/controlPlan')).setOffice(id, ref) }), wayTo = useCallback((ref, floor_id, room_id, door) => roomPath(id, { map_id: ref.map_id, floor_id, room_id, door }), [id]);
  const annex = useAnnex({ refKey, worldId: id, name: `${world.name || 'The'} Control Room`, maps: given, design, size: place, metric: useMapSettings().units === 'km', spot: { key: HERE, id }, saveRef: keepRef, path: wayTo, navigate }), { maps } = annex;
  const [picking, setPicking] = useState(false), [coast, setCoast] = useState(''); // coast: the land the ship is sailing past
  const [turn, setTurn] = useState(0);
  const [table, setTable] = useState(false), [body, setBody] = useState(null); // the planet and its moons
  const [last, setLast] = useState(0), late = useRef(0); // the documents once more, when what was being written has been saved
  const counts = usePlanetCounts(id, { turn, last }), [building, setBuilding] = useState(false);
  useEffect(() => () => clearTimeout(late.current), []);
  const reload = useRef(null); reload.current = onRefresh;
  const refresh = useCallback(() => { setTurn((t) => t + 1); reload.current?.(); clearTimeout(late.current); late.current = setTimeout(() => setLast((t) => t + 1), 2500); }, []); // read again after using a computer

  // ── where it is ──
  useEffect(() => { let on = true; findPlace(parseRef(refKey), maps).catch((err) => { console.error(err); return { status: 'none' }; }).then((p) => { if (on) setPlace((was) => (was && samePlace(was) === samePlace(p) ? was : p)); }); return () => { on = false; }; }, [refKey, maps]);
  const where = !place || place.status === 'none' ? 'Not in a building yet' : place.status === 'gone' ? 'Its room no longer exists' : `${place.room.name || 'A room'}, ${place.building.name}${place.where ? ` · ${place.where}` : ''}`;

  const sections = useMemo(() => {
    const can = (k) => world[`enable_${k}`] !== false && isFeatureUnlocked(k, level);
    return [
      ...planetSections({ world, counts, maps, can, home: K.home }),
      aiEnabled && { key: 'librarian', title: 'Lore Librarian', act: 'librarian', stat: `${K.ask} on this planet` },
      ship && { key: 'table', title: 'Hologram Table', act: 'table', stat: `${world.name} and its moons` },
      ship && { key: 'hatch', title: 'Space Hatch', act: 'hatch', stat: 'Step outside and fly through the universe' },
      (!ship || out === 'land') && { key: 'room', title: `Where the ${noun} is`, act: 'room', stat: where, plate: [place?.room?.name || 'Control Room', place?.building?.name || world.name] },
      ...annex.sections, recordsSection,
      { key: annex.main ? 'leave' : 'door', title: `Leave the ${ship ? 'ship' : noun} for the universe`, act: 'door', stat: 'Back to the universe' },
    ].filter(Boolean);
  }, [annex.sections, annex.main, counts, world, maps, level, aiEnabled, where, place, id, K, ship, out]);

  // ── the land outside, seen from where the building stands ──
  const atlas = useRef(maps), sea = useMemo(() => { atlas.current = maps; const m = seaMap(maps); return m ? `${m.id} ${m.updated_date}` : ''; }, [maps]); // drawn again only when that map has changed
  const showLand = useCallback(async (space, least, on, out) => {
    const sail = out === 'sea', chart = place?.land || (sail && place ? seaMap(atlas.current) : null); setCoast(''); if (!chart) return false;
    const view = await viewFrom({ place, chart, sail, maps, universeId: world.universe_id }); if (!on()) return true; if (!view) return false; if (sail) setCoast(chart.name || 'an unnamed coast');
    space.show({ heading: place.heading || [0, -1], ...view, up: Math.max(least, sail ? 3 : 1.2 + (place.level || 0) * 3.4) });
    return true;
  }, [place, sea]);
  // ── the planet and its moons, for the globe, the table and the windows ──
  const moons = useMemo(() => worlds.filter((w) => w.parent_id === id && w.planet_type === 'moon'), [worlds, id]);
  const bodies = useMemo(() => [world, ...moons].slice(0, 3), [world, moons]), system = useMemo(() => ({ worlds: [world, ...moons], centre: id }), [world, moons, id]);
  const mapsOf = useCallback((w) => (w === id ? maps : []), [id, maps]);

  const choose = async (ref) => {
    const office_room = ref ? JSON.stringify(ref) : ''; setPicking(false); const was = world.office_room || ''; onWorld({ office_room });
    try { const back = await base44.entities.World.update(id, { office_room }); if (back && 'id' in back && (back.office_room || '') !== office_room) throw new Error('office_room not kept (Publish needed?)'); } catch (err) { console.error(err); onWorld({ office_room: was }); toast({ title: `The ${noun}’s room wasn’t saved`, description: 'Please try again in a moment.', variant: 'destructive' }); }
  };
  const onAct = async (s, f) => {
    setTable(false); setBody(null);
    if (s.act === 'room') setPicking(true);
    else if (s.act === 'table') setTable(true);
    else if (s.act === 'hatch') { if (await f.room()?.leaveBy('hatch')) f.leave('hatch', () => navigate(`/universe/${world.universe_id}?view=space`)); }
    else if (s.act === 'door') f.leave(null, () => navigate(`/universe/${world.universe_id}`));
    else if (s.act === 'librarian') setAsking(true);
    else if (s.act === 'records') { rememberDoor(world.universe_id); f.leave(null, () => navigate('/multiverse', { state: { hall: true } })); }
  };
  const plot = annex.panel && { ...annex.tab, render: (close, style, f) => <RoomsPanel {...annex.panel} here={annex.panel.home} connect={annex.connect} go={annex.panel.go && ((fl, r) => annex.panel.go(fl, r, f))} open2d={annex.map && (() => f.leave(null, () => navigate(`/world/${id}/map?map=${annex.map.id}`)))} onClose={close} style={style} /> };
  if (!place || !annex.ready) return <div className="h-screen bg-black" />;

  return (
    <ControlRoom frame={frame} scope="world" owner={world} design={design} change={change} sections={sections} subtitle={ship && out === 'space' ? 'In orbit' : out === 'sea' ? `At sea${coast ? `, off ${coast}` : ''}` : where} label={`The ${noun} of ${world.name}. Use the Go to menu to open each part of the planet.`} spot={{ key: HERE, id }}
      size={place} annex={annex} plot={plot || annex.tab} world={world} moons={moons} globe={world} mapsOf={mapsOf} bodies={bodies} system={system} showLand={showLand} facing={compass(place.heading || [0, -1])} onAct={onAct} onUsed={refresh} onWorld={(w) => { setBody(w); setTable(false); }}
      canBack={(m) => m.place === 'office' && m.id === id} onBackTo={(m, f) => f.leave(null, () => navigate(m.place === 'universe' ? `/universe/${m.id}` : `/world/${m.id}`))}
      onNoGraphics={onNoGraphics} onClassic={onClassic} classicTitle="The planet as an ordinary page. The app remembers your choice for this planet."
      links={[{ label: 'Build out…', icon: Hammer, title: `Make this ${noun} a floorplan to build on, or put it on a map`, run: () => { setPicking(false); setBuilding(true); } }]}
      extra={() => (!ship || out === 'land') && <button className="flex w-full items-center gap-2 rounded-md border border-white/20 p-2 text-left hover:bg-white/10" onClick={() => { frame.current?.closePanels(); setBuilding(false); setPicking(true); }}><DoorOpen className="h-4 w-4 shrink-0" /><span><b className="block">Where the {noun} is</b>Choose a room on one of this planet’s floorplans</span></button>}>
      {building && <BuildOut worlds={[world]} maps={maps} design={design} size={place} built={annex.joined ? annex.map : null} go={(path) => { change({ view: 'office' }); frame.current?.leave(null, () => navigate(path)); }} onMade={(office_room) => onWorld({ office_room })} onClose={() => setBuilding(false)} style={{ ...panel, background: 'rgba(8,14,24,0.94)' }} />}
      {picking && <RoomPicker onBuild={() => { setPicking(false); setBuilding(true); }} noun={noun} world={world} maps={maps} onChoose={choose} onClose={() => setPicking(false)} style={{ ...panel, background: 'rgba(8,14,24,0.94)' }} />}
      {table && <SystemPanel title="Hologram Table" groups={[{ id, name: world.name, worlds: system.worlds }]} group={{ id, worlds: system.worlds }} onPick={(w) => { setBody(w); setTable(false); }} onClose={() => setTable(false)} />}
      {body && <BodyPanel body={body} main={design.holo || '#e8c77a'} onClose={() => setBody(null)} actions={[body.id === id ? ['Open', () => frame.current?.open({ key: 'home', id: 'registry', to: `/world/${id}` }), true] : ['Open', () => frame.current?.leave('table', () => navigate(`/world/${body.id}`)), true]]} />}
      {aiEnabled && <LoreLibrarian worldId={id} universeId={world.universe_id} worldName={world.name} shown={asking} onClose={() => setAsking(false)} />}
    </ControlRoom>
  );
}