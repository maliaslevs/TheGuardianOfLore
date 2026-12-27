import React, { useEffect, useMemo, useState } from 'react';
import { DoorOpen, Loader2, MapPin, PencilRuler, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import useMapSettings from '@/hooks/useMapSettings';
import { ROOM_NOUN as noun } from '@/lib/room/design';
import { mapKind } from '@/lib/mapKinds';
import { themeOf } from '@/lib/room/design';

const field = 'mt-1 w-full rounded-md border border-white/20 bg-slate-900 px-2 py-1.5 text-white';
const big = 'flex w-full items-center gap-3 rounded-lg border border-white/20 px-3 py-2.5 text-left hover:bg-white/10 disabled:opacity-50';
const LAND = new Set(['floorplan', 'town', 'city', 'hamlet']), landsOf = (maps) => maps.filter((m) => !LAND.has(mapKind(m)));
const NEW = 'new';

// Turn a control room into a floorplan to build out from, or put it on a map.
//   worlds: the planets it can go on (one, for a planet's own control room) · mapsOf: that planet's maps, if they are known already
//   design, size: the control room as it is now · built: its floorplan (a map), when it has one · mine: it becomes that planet's control room
//   go(path): leave for there · onMade(office_room) · onUndo(): the ready-made room again
export default function BuildOut({ worlds, maps: given, design, size, built = null, mine = true, go, onMade, onUndo, onClose, style }) {
  const { units } = useMapSettings(), [wid, setWid] = useState(worlds[0]?.id || ''), world = worlds.find((w) => w.id === wid) || worlds[0];
  const [maps, setMaps] = useState(given || null), [name, setName] = useState(''), [land, setLand] = useState(''), [busy, setBusy] = useState(''), [said, setSaid] = useState(''), [decks, setDecks] = useState(1), afloat = !built && ['ship', 'sea'].includes(themeOf(design));
  useEffect(() => { if (given || !world) { setMaps(given || []); return undefined; } let on = true; setMaps(null); base44.entities.WorldMap.filter({ world_id: world.id }).then((m) => { if (on) setMaps(m); }).catch((err) => { console.error(err); if (on) { setMaps([]); setSaid('This planet’s maps could not be read. Please try again in a moment.'); } }); return () => { on = false; }; }, [given, world]);
  const lands = useMemo(() => landsOf(maps || []), [maps]), spot = land || lands[0]?.id || NEW, usual = `${world?.name || 'The'} Control Room`;
  const act = async (what) => {
    setBusy(what); setSaid('');
    try {
      let map = built, ref = null;
      if (!map) { const { buildControlRoom } = await import('@/lib/room/controlPlan'); const made = await buildControlRoom({ world, name: name.trim() || usual, design, size, metric: units === 'km', mine, decks: afloat ? decks : 1 }); map = made.map; ref = made.ref; if (mine) onMade?.(JSON.stringify(ref)); }
      if (what === 'draw') go(`/world/${world.id}/map?map=${map.id}`);
      else if (what === 'enter') go(`/world/${world.id}/room/${map.id}?${new URLSearchParams({ floor: ref.floor_id, room: ref.room_id, from: ref.door || '' })}`);
      else { // a planet with no land yet gets its first map
        const on = spot !== NEW ? spot : (await base44.entities.WorldMap.create({ world_id: world.id, name: `${world.name} World Map`, scale_type: 'world', width: 800, height: 600, seed: Math.random().toString(36).substring(7) })).id;
        go(`/world/${world.id}/map?${new URLSearchParams({ map: on, place: map.id })}`);
      }
    } catch (err) { console.error(err); setBusy(''); setSaid('That didn’t work. Please try again in a moment.'); }
  };
  const Icon = ({ of: I, is }) => (busy === is ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" /> : <I className="h-5 w-5 shrink-0" />);
  return (
    <div role="dialog" aria-label={`Build out this ${noun}`} className="absolute left-1/2 top-1/2 z-30 max-h-[88vh] w-[min(30rem,94vw)] -translate-x-1/2 -translate-y-1/2 space-y-4 overflow-y-auto rounded-xl p-5 text-sm shadow-2xl backdrop-blur-md" style={style}>
      <div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-bold">{built ? `Your ${noun}, as a building` : 'Build out from here'}</h2>
        <p className="mt-1 text-xs opacity-80">{built ? 'Draw on its floorplan to add rooms and floors, or stand it on a map. Its windows then look out over that land.' : `This ${noun} becomes a floorplan of its own: its walls, windows and door, and every piece of furniture where it stands now. Then add rooms, floors and stairs around it. You don’t need a map first.`}</p></div>
        <button aria-label="Close" onClick={onClose} className="rounded p-1 hover:bg-white/10"><X className="h-4 w-4" /></button></div>
      {worlds.length > 1 && <label className="block text-xs">Planet<select value={wid} disabled={!!busy} onChange={(e) => { setWid(e.target.value); setLand(''); }} className={field}>{worlds.map((w) => <option key={w.id} value={w.id}>{w.name || 'Unnamed'}</option>)}</select></label>}
      {!built && <label className="block text-xs">Name of the building<input value={name} disabled={!!busy} onChange={(e) => setName(e.target.value)} placeholder={usual} maxLength={80} className={field} /></label>}
      {afloat && <label className="block text-xs">Decks<select value={decks} disabled={!!busy} onChange={(e) => setDecks(Number(e.target.value))} className={field}>{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n === 1 ? 'Just this one' : `${n}, joined by ${themeOf(design) === 'sea' ? 'stairs' : 'a lift'}`}</option>)}</select>{decks > 1 && <span className="mt-1 block opacity-75">This {noun} is the top deck. The others are below it, with the same hull, ready for you to divide and furnish.</span>}</label>}
      <div className="space-y-2">
        <button className={big} disabled={!!busy || !world} onClick={() => act('draw')}><Icon of={PencilRuler} is="draw" /><span><b className="block">{built ? 'Open its floorplan' : 'Make the floorplan'}</b><span className="text-xs opacity-75">Move walls, add rooms, floors, doors and stairs</span></span></button>
        {!built && <button className={big} disabled={!!busy || !world} onClick={() => act('enter')}><Icon of={DoorOpen} is="enter" /><span><b className="block">Make it and walk in</b><span className="text-xs opacity-75">Change it in 3D, from inside</span></span></button>}
        <div className="rounded-lg border border-white/20 p-3">
          <label className="block text-xs">Map to put it on<select value={spot} disabled={!!busy || !maps} onChange={(e) => setLand(e.target.value)} className={field}>{lands.map((m) => <option key={m.id} value={m.id}>{m.name || 'Unnamed map'}</option>)}<option value={NEW}>{lands.length ? 'A new map' : 'This planet’s first map (it is made for you)'}</option></select></label>
          <button className={`${big} mt-2`} disabled={!!busy || !maps || !world} onClick={() => act('place')}><Icon of={MapPin} is="place" /><span><b className="block">Put it on this map</b><span className="text-xs opacity-75">Next, click where it should stand</span></span></button>
        </div>
      </div>
      {said && <p role="alert" className="text-xs" style={{ color: '#ffb4a8' }}>{said}</p>}
      {built && onUndo && <button disabled={!!busy} onClick={onUndo} className="text-xs underline opacity-80">Use the ready-made {noun} again (this floorplan is kept)</button>}
    </div>
  );
}
