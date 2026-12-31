import React, { useState } from 'react';
import { BookmarkPlus, DoorOpen, House, Plus, MapPinOff } from 'lucide-react';
import { HouseCard, HousePicker } from '@/components/map/HousePicker';
import NewFloorplanDialog from '@/components/map/NewFloorplanDialog';
import { buildingType } from '@/lib/floorplan';
import { parseLook } from '@/lib/landscape/planBuilding';
import { mapKind } from '@/lib/mapKinds';
import TownFill from '@/components/town/TownFill';
import { drawnHouses, isBlank } from '@/lib/town/realHouses';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))]', main = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' };

// The Buildings tool of a town's map. b: see useTownBuildings
export default function TownBuildingsPanel({ b, maps, townName, metric, onOpenMap, onNew, onRemovePin, whereIs = null, onPlan, onSaveHouse, streets = [], doc, word = 'place', tab, onTab: setTab, only, onOnly }) {
  const [busy, setBusy] = useState(false), [said, setSaid] = useState(null), drawn = drawnHouses(doc).length, blank = isBlank(doc, b.list), real = async () => { setBusy(true); const r = await b.makeReal(); setBusy(false); setSaid(r); };
  const [making, setMaking] = useState(false), plans = maps.filter((m) => mapKind(m) === 'floorplan').sort((x, y) => (whereIs ? !!whereIs(x) - !!whereIs(y) : 0) || x.name.localeCompare(y.name)), { one } = b, look = one && parseLook(one.pin.building_look);
  if (one) return (
    <div className="space-y-3 p-3 text-xs">
      <div className="flex items-center justify-between gap-2"><h3 className="truncate text-sm font-bold">{one.pin.label || one.map.name}</h3><button onClick={() => b.setChosen(null)} className="underline" style={muted}>Done</button></div>
      {one.map.shell ? <HouseCard look={look} metric={metric} onLook={b.setLook} onRemove={() => b.remove()} onPlan={(full) => onPlan(one.pin, undefined, full)} /> : <>
        <button onClick={() => onOpenMap(one.map.id)} className={`${btn} w-full`} style={main}><DoorOpen className="h-3.5 w-3.5" /> Open floorplan</button>
        {onSaveHouse && <button onClick={() => onSaveHouse(one.map, look)} className={`${btn} w-full`} style={line} title="Puts it among the ready-made houses, to place as often as you like"><BookmarkPlus className="h-3.5 w-3.5" /> Save as ready-made</button>}
        <button onClick={() => { b.setChosen(null); onRemovePin(one.pin); }} className={`${btn} w-full`} style={line} title="Its floorplan is kept, so you can put it back whenever you like"><MapPinOff className="h-3.5 w-3.5" /> Take it off the map</button>
        <label className="block"><span className="flex justify-between">Turn <span style={muted}>{Math.round(look.turn)}°</span></span><input type="range" min="0" max="359" value={look.turn} onChange={(e) => b.setLook({ turn: Number(e.target.value) })} className="mt-1 w-full" /></label>
        <label className="block"><span className="flex justify-between">Size <span style={muted}>{look.size === 1 ? 'as drawn' : `${look.size}×`}</span></span><input type="range" min="0.5" max="5" step="0.05" value={look.size} onChange={(e) => b.setLook({ size: Number(e.target.value) })} className="mt-1 w-full" /></label></>}
      <p style={muted}>Drag it to move it. Q and E turn it.</p>
    </div>);
  return (
    <div className="space-y-3 p-3 text-xs">
      <div role="tablist" className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>{[['houses', 'Houses'], ['fill', 'Fill'], ['plans', 'Floorplans']].map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => { b.setHouse(null); setTab(k); }} className="h-7 flex-1 rounded-md font-medium" style={tab === k ? main : muted}>{label}</button>)}</div>
      {(drawn > 0 || blank) && !b.placing && <div className="space-y-2 rounded-lg border p-2" style={line}>
        <p>{blank ? `This map is still empty, so a plain ${word} stands on the 3D map. Start from that one: its houses, streets${word === 'city' ? ' and wall' : ''} become yours to change.` : `${drawn === 1 ? 'One house here is' : `${drawn} houses here are`} only part of the drawing. Made into ${drawn === 1 ? 'a real building, it' : 'real buildings, each one'} can be moved, recoloured, opened and walked up to.`}</p>
        <button onClick={real} disabled={busy} className={`${btn} w-full disabled:opacity-40`} style={main}><House className="h-3.5 w-3.5" /> {busy ? 'Building…' : blank ? `Start from the plain ${word}` : 'Make them real buildings'}</button></div>}
      {said && !b.placing && <p role="status">{`${said.houses} ${said.houses === 1 ? 'house' : 'houses'} made${said.roads ? `, and ${said.roads} painted ${said.roads === 1 ? 'road is a street' : 'roads are streets'} you can reshape` : ''}. ${said.kept ? `${said.kept} other ${said.kept === 1 ? 'thing stays' : 'things stay'} part of the drawing. ` : ''}Undo puts everything back.`}</p>}
      {!b.placing && tab !== 'fill' && <p style={muted}>Choose a building to place, or click one on the map to change it.</p>}
      {tab === 'houses' ? <HousePicker chosen={b.house} onChoose={b.setHouse} way={b.way} onWay={b.changeWay} metric={metric} /> : tab === 'fill' ? <TownFill b={b} streets={streets} only={only} onOnly={onOnly} metric={metric} /> : <>
        <button onClick={() => setMaking(true)} className={`${btn} w-full`} style={main}><Plus className="h-3.5 w-3.5" /> New building</button>
        {b.plan && <p>Click where <b>{b.plan.name}</b> should stand. <button onClick={() => b.setPlan(null)} className="underline">Cancel</button></p>}
        <ul className="space-y-0.5">{plans.map((m) => { const here = b.list.find((q) => q.map.id === m.id); return <li key={m.id}><button onClick={() => (here ? b.setChosen(here.pin.id) : b.setPlan(m))} className="w-full rounded-md px-1.5 py-1 text-left hover:bg-[hsl(var(--muted))]" style={b.plan?.id === m.id ? { background: 'hsl(var(--muted))' } : undefined}><b className="block truncate">{m.name}</b><span style={muted}>{buildingType(m.building_type).label}{here ? ' · here' : whereIs ? ` · ${whereIs(m) ? `in ${whereIs(m)}` : 'not on a map'}` : ''}</span></button></li>; })}</ul>
        {making && <NewFloorplanDialog placeName={townName} onCancel={() => setMaking(false)} onCreate={async (v) => { setMaking(false); const m = await onNew(v); if (m) b.setPlan(m); }} />}
      </>}
    </div>);
}
