import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Hammer, Home } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import LoreLibrarian from '@/components/LoreLibrarian';
import ControlRoom from '@/components/room/ControlRoom';
import BuildOut from '@/components/room/BuildOut';
import { BodyPanel, SystemPanel } from '@/components/room/PlanetPanels';
import { panel } from '@/components/room/RoomFrame';
import useRoomDesign, { newestDesign } from '@/hooks/useRoomDesign';
import { outsideOf, parseDesign, themeOf } from '@/lib/room/design';
import RoomsPanel from '@/components/room/RoomsPanel';
import { bodiesOutside, groupShown, systemGroups, universeSections, useUniverseCounts } from '@/components/room/universeSections';
import useAnnex from '@/hooks/useAnnex';
import useMapSettings from '@/hooks/useMapSettings';
import { RECORDS_NAME, recordsSection, rememberDoor } from '@/lib/multiverse/records';
import { ownerOf, roomPath } from '@/lib/room/officeRef';

const HERE = 'gol-ship-station'; // where you were, so Back puts you there again
const SIZE = { width: 9.5, depth: 9.5 };

// The universe's control room, a spaceship unless another kind is chosen: what
// stands in it opens a part of the library, and the planets are its own.
//   byDoor: one came through its door in the Akashic Records; the first time, the kind of control room is chosen
export default function UniverseRoom({ byDoor = false, universe, worlds, systems, worldMaps, aiEnabled, onUniverse, onRefresh, onClassic, onHatch, onNoGraphics }) {
  const id = universe.id;
  const navigate = useNavigate();
  const frame = useRef(null), [asking, setAsking] = useState(false);
  const [fresh, setFresh] = useState(() => byDoor && !newestDesign('Universe', universe)), [design, change] = useRoomDesign('Universe', universe, parseDesign, onUniverse);
  useEffect(() => { if (fresh) change({ view: 'ship' }); }, []); // (asked once: from now on it has settings of its own)
  const kind = themeOf(design), ship = kind === 'ship', out = outsideOf(design, 'universe'), landed = ship && out !== 'space'; // landed: the ship's windows look onto land, sea or sky
  const [table, setTable] = useState(false), [building, setBuilding] = useState(false);
  const [body, setBody] = useState(null);
  const [turn, setTurn] = useState(0);
  const reload = useRef(null); reload.current = onRefresh;
  const refresh = useCallback(() => { setTurn((t) => t + 1); reload.current?.(); }, []); // read again after using a computer

  // ── the rooms added to it ──
  const refKey = design.annex ? JSON.stringify(design.annex) : '', [plans, setPlans] = useState(refKey ? null : []); // plans: the floorplans that belong to the universe itself
  useEffect(() => { if (plans) return undefined; let on = true; base44.entities.WorldMap.filter({ world_id: ownerOf(id) }).then((l) => { if (on) setPlans(l); }).catch((err) => { console.error(err); if (on) setPlans([]); }); return () => { on = false; }; }, [id, plans]);
  const style = useMemo(() => ({ ...design, out }), [design, out]), wayTo = useCallback((ref, floor_id, room_id, door) => roomPath(ownerOf(id), { map_id: ref.map_id, floor_id, room_id, door }), [id]); // style: with what its windows look onto, for the other rooms
  const annex = useAnnex({ refKey, worldId: ownerOf(id), name: `${universe.name || 'The'} Control Room`, maps: plans, design: style, size: SIZE, metric: useMapSettings().units === 'km', spot: { key: HERE, id }, saveRef: async (ref) => change({ annex: ref }), path: wayTo, navigate });
  const plot = annex.panel ? { ...annex.tab, render: (close, look, f) => <RoomsPanel {...annex.panel} here={annex.panel.home} connect={annex.connect} go={annex.panel.go && ((fl, r) => annex.panel.go(fl, r, f))} open2d={annex.map && (() => f.leave(null, () => navigate(`/world/${ownerOf(id)}/map?map=${annex.map.id}`)))} onClose={close} style={look} /> } : annex.tab;

  // ── the door back to the Akashic Records, where every universe has one ──
  const [doors, setDoors] = useState(null); useEffect(() => { let on = true; import('@/lib/room/annex').then((m) => { if (on) setDoors(m); }).catch((err) => { console.error('The door could not be read', err); if (on) setDoors({}); }); return () => { on = false; }; }, []); // (without it, the Go to menu still leads there)
  const fit = (room) => { try { doors.addRecordsDoor?.(room, { design, name: RECORDS_NAME }); } catch (err) { console.error('The door to the Akashic Records could not be put in', err); } };

  // ── what's in the library, for the screens ──
  const counts = useUniverseCounts(id, { turn });
  const sections = useMemo(() => [...annex.sections, ...universeSections({ universe, worlds, counts, ship, aiEnabled }).map((x) => (x.key === 'door' && annex.main ? { ...x, key: 'leave' } : x)), recordsSection], [annex.sections, annex.main, counts, worlds, universe, aiEnabled, ship]);

  // ── planets: on the table, outside the windows and on the globe ──
  const groups = useMemo(() => systemGroups(systems, worlds), [systems, worlds]);
  const group = groupShown(groups, design.table_system); // remembered with the universe

  const mapsOf = useCallback((wid) => worldMaps[wid] || [], [worldMaps]);
  const system = useMemo(() => ({ worlds: group?.worlds || [] }), [group?.id, group?.worlds]);
  const outside = useMemo(() => bodiesOutside(worlds, design.window_world), [worlds, design.window_world]);

  // ── going places ──
  const onAct = async (s, f) => {
    setBody(null); setTable(false);
    if (s.act === 'hatch') { if (await f.room()?.leaveBy('hatch')) f.leave('hatch', onHatch); }
    else if (s.act === 'door') f.leave(null, () => navigate(`/universe/${id}/home`));
    else if (s.act === 'records') { rememberDoor(id); f.leave('way-records', () => navigate('/multiverse', { state: { hall: true } })); }
    else if (s.act === 'table') setTable(true);
    else if (s.act === 'librarian') setAsking(true);
  };
  const openWorld = (w) => frame.current?.leave('table', () => navigate(`/world/${w.id}`));

  const solid = useMemo(() => worlds.filter((w) => !['sun', 'nebula'].includes(w.planet_type)), [worlds]); // somewhere to build
  const pick = (w) => { setBody(w); setTable(false); };
  if (!plans || !annex.ready || !doors) return <div className="h-screen bg-black" />;
  return (
    <ControlRoom frame={frame} fresh={fresh} onFresh={() => setFresh(false)} scope="universe" owner={universe} design={design} change={change} sections={sections} label={`The control room of ${universe.name}. Use the Go to menu to open each part of the library.`} spot={{ key: HERE, id }}
      size={SIZE} annex={annex} fit={fit} plot={plot} globe={outside[0]} mapsOf={mapsOf} bodies={outside} system={system} onAct={onAct} onWorld={pick} onUsed={refresh}
      canBack={(m) => m.place === 'universe' && m.id === id} onBackTo={(m, f) => { if (m.place === 'universe') f.leave(null, () => navigate(`/universe/${m.id}`)); }}
      onNoGraphics={onNoGraphics} onClassic={onClassic} classicTitle="The original universe view with its side panel. The app remembers your choice."
      links={[{ label: 'Universe Home', icon: Home, run: () => navigate(`/universe/${id}/home`) }, ...(solid.length ? [{ label: 'Build out…', icon: Hammer, title: 'Make this control room a floorplan on one of your planets, or put it on a map', run: () => setBuilding(true) }] : [])]}
      extra={({ out, field }) => (out === 'space' || !ship) && (
        <label className="block">{out === 'space' ? 'Outside the front window' : 'Planet on the globe'}
          <select value={design.window_world} onChange={(e) => change({ window_world: e.target.value })} className={field}>
            <option value="">First planet in this universe</option>
            {worlds.filter((w) => !['sun', 'nebula'].includes(w.planet_type)).map((w) => <option key={w.id} value={w.id}>{w.name || 'Unnamed'}</option>)}
          </select>
        </label>)}>
      {building && <BuildOut worlds={solid} mine={false} design={design} size={SIZE} go={(path) => frame.current?.leave(null, () => navigate(path))} onClose={() => setBuilding(false)} style={{ ...panel, background: 'rgba(8,14,24,0.94)' }} />}
      {table && <SystemPanel title={ship ? 'Hologram Table' : 'Planets'} groups={groups} group={group} onGroup={(g) => change({ table_system: g })} onPick={pick} onClose={() => setTable(false)} />}
      {body && <BodyPanel body={body} main={design.holo || '#e8c77a'} onClose={() => setBody(null)} actions={[['Open', () => openWorld(body), true], !['sun', 'nebula'].includes(body.planet_type) && (design.window_world !== body.id || landed) && [landed ? 'Show outside, in space' : out === 'space' ? 'Show outside' : 'Show on the globe', () => change({ window_world: body.id, ...(landed ? { out: 'space' } : {}) })]]} />}
      {aiEnabled && <LoreLibrarian universeId={id} worldName="" shown={asking} onClose={() => setAsking(false)} />}
    </ControlRoom>
  );
}