import React, { useState } from 'react';
import MadeOf from '@/components/map/MadeOf';
import { DoorOpen, House, ListX, LocateFixed, Move, PencilLine, Trash2, Undo2, Upload } from 'lucide-react';
import useOwnHouses from '@/hooks/useOwnHouses';
import FacadeDialog from '@/components/map/FacadeDialog';
import { ownFace } from '@/lib/landscape/buildingArt';
import { toast } from '@/components/ui/use-toast';
import { askRenameHouse, askRetireHouse, refitHouse, saveOwnBuilding } from '@/lib/saveHouseDialog';
import { houseShell, shellMap, variedLook } from '@/lib/landscape/houseShells';
import ShellList from '@/components/map/ShellList';
import { footprint } from '@/lib/landscape/buildingArt';
import { coloursOf, partsOf } from '@/lib/landscape/buildings';
import { PART_KEYS, partHues } from '@/lib/landscape/parts';
import HueSwatches, { BoatSwatches, huesFor } from '@/components/map/HueSwatches';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-40';
const metresOf = (m, metric) => (metric ? `${m < 10 ? m.toFixed(1) : Math.round(m)} m` : `${Math.round(m / 0.3048)} ft`);

// How the next house will look: { vary, turn, anyTurn, size, wall, roof, wood, trim, stone, glass, sail, boats, wm, rm } → the look of one
export const HOUSE_WAY = { vary: true, anyTurn: false, turn: 0, size: 1, wall: '', roof: '', ...Object.fromEntries(PART_KEYS.map((k) => [k, ''])) };
export const nextLook = (key, way) => {
  const l = way.vary ? variedLook(key) : { shell: key }, size = Math.round((l.size || 1) * way.size * 100) / 100, turn = way.anyTurn ? Math.floor(Math.random() * 24) * 15 : way.turn, { boats, ...hues } = partHues(way);
  return { ...l, ...(way.wall ? { wall: way.wall } : {}), ...(way.roof ? { roof: way.roof } : {}), ...hues, ...(boats && houseShell(key)?.type === 'dock' ? { boats } : {}), ...(way.wm ? { wm: way.wm } : {}), ...(way.rm ? { rm: way.rm } : {}), ...(size !== 1 ? { size } : { size: undefined }), ...(turn ? { turn } : {}) };
};

// Choose a ready-made house. way: how they are placed (see above) · onUndo: takes the last one placed away again
export function HousePicker({ chosen, onChoose, way, onWay, metric = true, placed = 0, onUndo }) {
  const groups = useOwnHouses(), size = chosen && footprint(shellMap(chosen), null), [facing, setFacing] = useState(null), own = chosen && houseShell(chosen)?.own ? houseShell(chosen) : null, face = own && ownFace(own.map);
  return (
    <div className="space-y-3">
      <button type="button" onClick={() => setFacing({})} className={`${btn} w-full`} style={line} title="A 3D model of your own (.glb, .obj, .fbx…), to place as often as you like"><Upload className="h-3.5 w-3.5" /> Upload a building of your own</button>
      {facing && <FacadeDialog map={facing.of?.map || null} value={facing.value} metric={metric} onCancel={() => setFacing(null)} onDone={async (v) => {
        if (!facing.of) { const h = await saveOwnBuilding(v); setFacing(null); onChoose(h.key); return; }
        setFacing(null); try { await refitHouse(facing.of, v); } catch (err) { console.error(err); toast({ title: 'It was not changed', description: 'Please check your connection and try again.', variant: 'destructive' }); }
      }} />}
      <ShellList groups={groups} isOn={(k) => k === chosen} onPick={(s) => onChoose(s.key === chosen ? null : s.key)} />
      {!groups.some(([, l]) => l[0]?.own) && <p style={muted}>Your own floorplans can be here too: open one, or click it on the map, and choose Save as ready-made.</p>}
      <div className="space-y-2 border-t pt-2" style={line}>
        {chosen && <p style={muted}><b style={{ color: 'hsl(var(--foreground))' }}>{houseShell(chosen).label}</b> · {metresOf(size.width, metric)} × {metresOf(size.depth, metric)}. Click to place one after another; scroll or R turns it, Esc stops.{houseShell(chosen).deep ? ' In open water it stands on the sea bed.' : ''}</p>}
        {chosen && houseShell(chosen).own && <div className="flex gap-1.5 [&>*]:flex-1"><button onClick={() => askRenameHouse(chosen)} className={btn} style={line}><PencilLine className="h-3.5 w-3.5" /> Rename</button><button onClick={async () => { if (await askRetireHouse(chosen)) onChoose(null); }} className={btn} style={line} title="Those already on your maps stay"><ListX className="h-3.5 w-3.5" /> Off the list</button></div>}
        {face && <button onClick={() => setFacing({ of: own, value: face })} className={`${btn} w-full`} style={line} title="Its size and its front door. Those already on your maps change too"><House className="h-3.5 w-3.5" /> Fit it again</button>}
        <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={way.vary} onChange={(e) => onWay({ vary: e.target.checked })} /> Each a little different</label>
        <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={way.anyTurn} onChange={(e) => onWay({ anyTurn: e.target.checked })} /> Turn each at random</label>
        {!way.anyTurn && <label className="block"><span className="flex justify-between">Turn <span style={muted}>{way.turn}°</span></span><input type="range" min="0" max="359" value={way.turn} onChange={(e) => onWay({ turn: Number(e.target.value) })} className="mt-1 w-full" /></label>}
        <label className="block"><span className="flex justify-between">Size <span style={muted}>{way.size === 1 ? 'usual' : `${way.size}×`}</span></span><input type="range" min="0.5" max="2" step="0.05" value={way.size} onChange={(e) => onWay({ size: Number(e.target.value) })} className="mt-1 w-full" /></label>
        {!face && <Hues look={way} map={shellMap(chosen || 'cottage')} onLook={onWay} />}
        {onUndo && <button onClick={onUndo} disabled={!placed} className={`${btn} w-full`} style={line}><Undo2 className="h-3.5 w-3.5" /> Take the last one away</button>}
      </div>
    </div>
  );
}
const Hues = ({ look, map, onLook }) => {
  const seen = partsOf(map);
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <HueSwatches list={huesFor(seen, { boat: !!houseShell(map.shell)?.boat })} look={look} usual={{ ...coloursOf(map), ...seen.parts }} onLook={onLook} />
      <BoatSwatches key={map.shell} seen={seen} look={look} onLook={onLook} />
      {(seen.walls || seen.roof) && <div className="w-full"><MadeOf look={look} onLook={onLook} /></div>}
    </div>);
};

// A house that stands on the map: turn, size, colours, move, remove, or make a floorplan of it.
export function HouseCard({ look, metric = true, onLook, onMove, onVisit, onRemove, onPlan, aboard = null }) {
  const groups = useOwnHouses(), kind = houseShell(look.shell), map = shellMap(look.shell), size = footprint(map, look), [busy, setBusy] = useState(false), [full, setFull] = useState(true), rooms = !kind.own && !kind.boat && !kind.design;
  return (
    <div className="space-y-3">
      <p style={muted}>Ready-made · {metresOf(size.width, metric)} × {metresOf(size.depth, metric)}</p>
      {aboard}
      <button disabled={busy} onClick={async () => { setBusy(true); await onPlan(rooms && full); setBusy(false); }} className={`${btn} w-full`} style={aboard ? line : { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' }} title="Gives it rooms you can open, furnish and walk through"><DoorOpen className="h-3.5 w-3.5" /> Make it a floorplan</button>
      {rooms && <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={full} onChange={(e) => setFull(e.target.checked)} /> With furniture in its rooms</label>}
      <div className="flex gap-1.5 [&>*]:flex-1">
        {onVisit && <button onClick={onVisit} className={btn} style={line}><LocateFixed className="h-3.5 w-3.5" /> Go to it</button>}
        {onMove && <button onClick={onMove} className={btn} style={line}><Move className="h-3.5 w-3.5" /> Move</button>}
        <button onClick={onRemove} className={btn} style={{ ...line, color: 'hsl(var(--destructive))' }}><Trash2 className="h-3.5 w-3.5" /> Remove</button>
      </div>
      <label className="block">What it is
        <select value={look.shell} onChange={(e) => onLook({ shell: e.target.value })} className="mt-1 h-8 w-full truncate rounded-md border px-2" style={{ ...line, background: 'hsl(var(--popover))' }}>{!groups.some(([, l]) => l.some((s) => s.key === kind.key)) && <option value={kind.key}>{kind.label}</option>}{groups.map(([g, list]) => <optgroup key={g} label={g}>{list.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</optgroup>)}</select></label>
      <label className="block"><span className="flex justify-between">Turn <span style={muted}>{Math.round(look.turn)}°</span></span><input type="range" min="0" max="359" value={look.turn} onChange={(e) => onLook({ turn: Number(e.target.value) })} className="mt-1 w-full" /></label>
      <label className="block"><span className="flex justify-between">Size <span style={muted}>{look.size === 1 ? 'usual' : `${look.size}×`}</span></span><input type="range" min="0.5" max="5" step="0.05" value={look.size} onChange={(e) => onLook({ size: Number(e.target.value) })} className="mt-1 w-full" /></label>
      {!ownFace(map, look) && <Hues look={look} map={map} onLook={onLook} />}
    </div>
  );
}
