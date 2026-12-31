import React, { useState } from 'react';
import { MapPinOff, Armchair, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookmarkPlus, DoorOpen, Footprints, House, LocateFixed, MapPin, Move, Plus, Redo2, RotateCcw, RotateCw, Undo2, ScrollText, Ship, Spline, Trash2, Users, X } from 'lucide-react';
import { WALLS } from '@/lib/town/townWall';
import { CrystalIcon } from '@/components/map/CrystalGlyph';
import { dockStyle } from '@/components/map/MapDock';
import { buildingType } from '@/lib/floorplan';
import BannerPicture from '@/components/room/BannerPicture';
import MadeOf from '@/components/map/MadeOf';
import HueSwatches, { BoatSwatches, huesFor } from '@/components/map/HueSwatches';
import OuterShape from '@/components/map/OuterShape';
import { PLAIN, outerIn, outerOn } from '@/lib/landscape/outerShape';
import NewFloorplanDialog from '@/components/map/NewFloorplanDialog';
import { KIND_INFO } from '@/lib/mapKinds';
import { KIND_WORD, PLACE_KINDS, isSettlement, placeKind } from '@/lib/landscape/places3d';
import { HouseCard } from '@/components/map/HousePicker';
import { SHELLS, shellOf } from '@/lib/landscape/biggerInside';
import { SEA_STYLES } from '@/lib/landscape/seaTown';

const box = 'absolute inset-x-2 bottom-24 z-20 max-h-[42vh] overflow-y-auto rounded-xl p-3 text-xs md:inset-x-auto md:bottom-auto md:left-4 md:top-16 md:max-h-[calc(100%-11rem)] md:w-72';
const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))]';
const length = (m, units) => (units === 'km' ? `${m < 10 ? m.toFixed(1) : Math.round(m)} m` : `${Math.round(m / 0.3048)} ft`);
const cap = (s) => s[0].toUpperCase() + s.slice(1), MANY = { floorplan: 'Buildings', hamlet: 'Hamlets', town: 'Towns', city: 'Cities', kingdom: 'Kingdoms' };
const what = (m) => (placeKind(m) === 'floorplan' ? buildingType(m.building_type).label : cap(KIND_WORD[placeKind(m)]));
const Within = ({ name, onBack }) => <button onClick={onBack} className="-mb-1.5 flex max-w-full items-center gap-1 underline-offset-2 hover:underline" style={muted}><ArrowLeft className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{name}</span></button>; // the town a building stands in
const Head = ({ title, sub, onClose }) => <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="truncate text-sm font-bold">{title}</h2>{sub && <p style={muted}>{sub}</p>}</div><button onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button></div>;

// Choose a building, town or kingdom to stand on the land, or make a new one.
//   tab: 'places', 'houses' or 'border' · houses, border: what those tabs show
export function BuildingList({ plans, placeOf, mapName, ownRoom = false, onChoose, onShow, onCreate, onCrystal, onClose, tab = 'places', onTab, houses = null, border = null }) {
  const [making, setMaking] = useState(null), [q, setQ] = useState(''), [only, setOnly] = useState(null);
  const kinds = PLACE_KINDS.filter((k) => plans.some((m) => placeKind(m) === k)), kind = kinds.includes(only) ? only : null;
  const lost = (m) => { const at = placeOf(m); return !at.here && !at.where; }, shown = plans.filter((m) => (!kind || placeKind(m) === kind) && m.name.toLowerCase().includes(q.trim().toLowerCase())), waiting = shown.filter(lost), order = [...waiting, ...shown.filter((m) => !waiting.includes(m))];
  return (
    <div role="dialog" aria-label="Place something on the map" className={`${box} space-y-3`} style={dockStyle}>
      <Head title="Place on the map" sub={{ places: 'Buildings, towns and kingdoms stand on the land just as their own maps are drawn. A hamlet, town or city put in the open sea lies at its bottom.', houses: 'Ready-made houses, docks and ships, to place one after another. Any of them can become a floorplan later.', border: 'Make a hamlet, town or city of the buildings inside it, or a kingdom of a whole stretch of land.' }[tab]} onClose={onClose} />
      {onTab && <div role="tablist" aria-label="What to place" className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>{[['places', 'Places'], ['houses', 'Ready-made'], ['border', 'Border']].map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => onTab(k)} className="h-7 flex-1 rounded-md font-medium" style={tab === k ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : muted}>{label}</button>)}</div>}
      {tab === 'houses' ? houses : tab === 'border' ? border : <>
      <div role="group" aria-label="Make a new one" className="grid grid-cols-6 gap-1.5">
        {PLACE_KINDS.map((k) => { const Icon = KIND_INFO[k].icon, main = k === 'floorplan'; return <button key={k} onClick={() => setMaking(k)} className={`${btn} ${main ? 'col-span-6' : 'col-span-3'}`} style={main ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' } : line}><Icon className="h-3.5 w-3.5" /> New {KIND_WORD[k]}</button>; })}
      </div>
      {ownRoom && <button className={`${btn} w-full`} style={line} title="Makes a building of it, furnished as it is now, then you click where it stands" onClick={async () => { const m = await onCreate({ name: '', from: 'mine' }); if (m) onChoose(m); }}><Armchair className="h-3.5 w-3.5" /> This planet’s control room</button>}
      {onCrystal && <button className={`${btn} w-full`} style={line} title="Stands by itself anywhere on the map. Walk up to it, or click it, to travel to any other crystal" onClick={onCrystal}><CrystalIcon className="h-3.5 w-3.5" /> New teleportation crystal</button>}
      {kinds.length > 1 && <div role="group" aria-label="Show" className="flex flex-wrap gap-1">{[null, ...kinds].map((k) => <button key={k || 'all'} onClick={() => setOnly(k)} aria-pressed={kind === k} className="rounded-full border px-2 py-0.5" style={kind === k ? { background: 'hsl(var(--muted))', borderColor: 'hsl(var(--primary))' } : line}>{k ? MANY[k] : 'All'}</button>)}</div>}
      {plans.length > 7 && <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a place…" aria-label="Find a place" className="h-8 w-full rounded-md border bg-transparent px-2" style={line} />}
      {!plans.length && <p style={muted}>Nothing to place on this planet yet. Make something new, put it on the map, then open it to draw what is inside.</p>}
      <ul className="space-y-1">
        {order.map((m, i) => {
          const at = placeOf(m), Icon = KIND_INFO[placeKind(m)].icon;
          return (<React.Fragment key={m.id}>
            {waiting.length > 0 && (i === 0 || i === waiting.length) && <li className="pt-1 font-semibold">{i ? 'On a map already' : 'Not on a map · click one to put it here'}</li>}
            <li className="flex items-center gap-1">
              <button onClick={() => (at.here ? onShow(at.here) : onChoose(m))} className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1.5 text-left hover:bg-[hsl(var(--muted))]">
                {m.preview_url ? <img src={m.preview_url} alt="" className="h-9 w-9 shrink-0 rounded object-cover" /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border" style={line}><Icon className="h-4 w-4" /></span>}
                <span className="min-w-0"><b className="block truncate">{m.name}</b><span style={muted}>{what(m)} · {at.here ? 'on this map' : at.where ? `in ${at.where}` : 'not on a map'}</span></span>
              </button>
              {at.here && placeKind(m) !== 'kingdom' && <button onClick={() => onChoose(m)} title={`Add another ${m.name}`} aria-label={`Add another ${m.name}`} className="rounded p-1.5 hover:bg-[hsl(var(--muted))]"><Plus className="h-4 w-4" /></button>}
            </li></React.Fragment>
          );
        })}
      </ul>
      </>}
      {making && <NewFloorplanDialog kind={making} placeName={mapName} ownRoom={ownRoom} onCancel={() => setMaking(null)} onCreate={async (v) => { setMaking(null); const m = await onCreate(v); if (m) onChoose(m); }} />}
    </div>
  );
}

// Several places chosen at once: move and turn them together.
export function BuildingGroup({ places, nameOf, chosen, onToggle, onAll, onNone, onNudge, onTurn, onVisit, onCrystals, onBorder, onRemove, canUndo, canRedo, onUndo, onRedo, onClose }) {
  const none = !chosen.length, tiny = 'flex h-8 w-8 items-center justify-center rounded-md border hover:bg-[hsl(var(--muted))] disabled:opacity-40';
  return (
    <div role="region" aria-label="Several places" className={`${box} space-y-3`} style={dockStyle}>
      <Head title={none ? 'Select several places' : `${chosen.length} place${chosen.length === 1 ? '' : 's'} selected`} sub="Click buildings, towns or kingdoms, or drag a box around them, then drag any one of them to move them all." onClose={onClose} />
      <div className="flex items-center gap-1.5">
        <button onClick={onAll} className={btn} style={line}>All {places.length}</button><button onClick={onNone} disabled={none} className={`${btn} disabled:opacity-40`} style={line}>None</button>
        <span className="flex-1" /><button onClick={onUndo} disabled={!canUndo} className={tiny} style={line} title="Undo (⌘Z)" aria-label="Undo the last move"><Undo2 className="h-3.5 w-3.5" /></button><button onClick={onRedo} disabled={!canRedo} className={tiny} style={line} title="Redo (⇧⌘Z)" aria-label="Redo"><Redo2 className="h-3.5 w-3.5" /></button>
      </div>
      <ul className="max-h-52 space-y-0.5 overflow-y-auto">{places.map((p) => <li key={p.id}><label className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 hover:bg-[hsl(var(--muted))]"><input type="checkbox" checked={chosen.includes(p.id)} onChange={() => onToggle(p.id)} /><span className="truncate">{nameOf(p)}</span></label></li>)}</ul>
      <div className="grid grid-cols-7 gap-1">
        {[['left', ArrowLeft, -1, 0], ['away', ArrowUp, 0, 1], ['closer', ArrowDown, 0, -1], ['right', ArrowRight, 1, 0]].map(([k, Icon, x, y]) => <button key={k} disabled={none} onClick={(e) => onNudge(x, y, e.shiftKey)} className={`${tiny} w-full`} style={line} title={`Move them a little ${k} (arrow keys; Shift for bigger steps)`} aria-label={`Move them a little ${k}`}><Icon className="h-3.5 w-3.5" /></button>)}
        {[['left', RotateCcw, -15], ['right', RotateCw, 15]].map(([k, Icon, d]) => <button key={k} disabled={none} onClick={() => onTurn(d)} className={`${tiny} w-full`} style={line} title={`Turn them together to the ${k}`} aria-label={`Turn them together to the ${k}`}><Icon className="h-3.5 w-3.5" /></button>)}
        <button onClick={onVisit} disabled={none} className={`${tiny} w-full`} style={line} title="Go to them" aria-label="Go to them"><LocateFixed className="h-3.5 w-3.5" /></button>
      </div>
      {onBorder && <button disabled={none} onClick={onBorder} className={`${btn} w-full disabled:opacity-40`} style={line} title="Draws a border round them: they become a hamlet, town or city with a map of its own"><Spline className="h-3.5 w-3.5" /> Make a town of them</button>}
      {onRemove && <button onClick={onRemove} className={`${btn} w-full`} style={{ ...line, color: 'hsl(var(--destructive))' }}><Trash2 className="h-3.5 w-3.5" /> Remove the ready-made houses</button>}
      {onCrystals && <div className="flex gap-1.5 [&>*]:flex-1"><button disabled={none} onClick={() => onCrystals(false)} className={`${btn} disabled:opacity-40`} style={line}><MapPin className="h-3.5 w-3.5" /> Show as pins</button><button disabled={none} onClick={() => onCrystals(true)} className={`${btn} disabled:opacity-40`} style={line}><CrystalIcon className="h-3.5 w-3.5" /> As crystals</button></div>}
    </div>
  );
}

// The chosen building, town or kingdom: turn, size, colours, a look inside, move, remove.
export function BuildingPanel({ pin, map, kind = 'floorplan', kmPerUnit = 1, size, look, colours, storey, units, onLook, onStorey, onMove, crystal = false, onCrystal, onTeleport, onVisit, onWalk, onLife, onOpen, onCard, onRemove, onBorder, wall = null, onWall = null, bordered = false, onUnborder, onPlan, onSaveHouse, onReal, drawn = 0, within = null, aboard = null, onAboard, onClose }) {
  const [busy, setBusy] = useState(false);
  if (map.shell) return <div role="dialog" aria-label={map.name} className={`${box} space-y-3`} style={dockStyle}>{within && <Within {...within} />}<Head title={map.name} onClose={onClose} /><HouseCard look={look} metric={units === 'km'} onLook={onLook} onMove={onMove} onVisit={onVisit} onRemove={onRemove} onPlan={onPlan} aboard={aboard} /></div>;
  const outside = kind === 'floorplan' ? outerOn(look, map.canvas_data) : null, floors = size?.storeys || [], word = KIND_WORD[kind], kingdom = kind === 'kingdom', far = (n) => { const v = n * kmPerUnit * (units === 'km' ? 1 : 0.621371); return v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString(); };
  const span = size && (kingdom ? `${far(size.across[0])} × ${far(size.across[1])} ${units === 'km' ? 'km' : 'mi'}` : `${length(size.width, units)} × ${length(size.depth, units)}`), seen = size?.seen, roofs = kind === 'floorplan' || kingdom ? 'Roof' : 'Roofs', first = kingdom ? [['flag', 'Banner']] : [], hues = kingdom && !seen ? first : huesFor(seen, { roofs, first });
  return (
    <div role="dialog" aria-label={`${cap(word)}: ${pin.label || map.name}`} className={`${box} space-y-3`} style={dockStyle}>
      {within && <Within {...within} />}
      <Head title={pin.label || map.name} sub={size && `${what(map)} · ${span}${floors.length > 1 ? ` · ${floors.length} floors` : ''}${size.kids ? ` · ${size.kids} place${size.kids === 1 ? '' : 's'} inside` : ''}`} onClose={onClose} />
      {!!size?.kids && kind !== 'kingdom' && !within && <p style={muted}>Click a building in it to choose that one.</p>}
      {size && !size.drawn && <p className="rounded-lg border p-2" style={{ ...line, ...muted }}>{kind === 'floorplan' ? 'Its floorplan is still empty, so a plain building stands here. Open it and draw some rooms: it takes their shape.' : `Its map is still empty, so a plain ${word} stands here. Open it and add streets and houses: it takes their shape.`}</p>}
      {onReal && <div className="space-y-2 rounded-lg border p-2" style={line}><p>{size?.under ? (drawn ? 'Its map was drawn for dry land. Drawn as it stands here, you can change each house and coral of it.' : `Or keep this plain ${word}: its houses, corals and lanes become yours to change.`) : drawn ? `${drawn === 1 ? 'One house here is' : `${drawn} houses here are`} only part of its drawing. Made real, you can choose, move and recolour ${drawn === 1 ? 'it' : 'each one'}.` : `Or keep this plain ${word}: its houses and streets become yours to change.`}</p><button disabled={busy} onClick={async () => { setBusy(true); await onReal(); setBusy(false); }} className={`${btn} w-full disabled:opacity-40`} style={line}><House className="h-3.5 w-3.5" /> {busy ? 'Building…' : drawn ? (size?.under ? 'Draw it as an undersea town' : 'Make them real buildings') : `Start from this ${word}`}</button></div>}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(6.9rem,1fr))] gap-1.5">
        <button onClick={onOpen} className={btn} style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' }}><DoorOpen className="h-3.5 w-3.5" /> {kind === 'floorplan' ? 'Open floorplan' : 'Open map'}</button>
        {onAboard && <button onClick={onAboard} className={btn} style={line} title="Straight in, without walking there"><Ship className="h-3.5 w-3.5" /> Go aboard</button>}
        <button onClick={onVisit} className={btn} style={line}><LocateFixed className="h-3.5 w-3.5" /> Go to it</button>
        {onWalk && <button onClick={onWalk} className={btn} style={line}><Footprints className="h-3.5 w-3.5" /> Walk there</button>}
        {onLife && <button onClick={onLife} disabled={!!size?.under} className={`${btn} disabled:opacity-40`} style={line} title={size?.under ? 'Towns under the sea cannot be lived in yet' : 'Who lives here, their fields and animals'}><Users className="h-3.5 w-3.5" /> Town life</button>}
        <button onClick={onMove} className={btn} style={line}><Move className="h-3.5 w-3.5" /> Move</button>
        <button onClick={onRemove} className={btn} style={line} title={`${kind === 'floorplan' ? 'Its floorplan' : 'Its own map'} is kept, so you can put it back whenever you like`}><MapPinOff className="h-3.5 w-3.5" /> Take off map</button>
        {onBorder && <button disabled={busy} onClick={async () => { setBusy(true); await onBorder(); setBusy(false); }} className={`${btn} col-span-full disabled:opacity-40`} style={line} title={bordered ? 'Move its corners, or put a wall on it' : 'Put a border round it, with a wall if you like'}><Spline className="h-3.5 w-3.5" /> {bordered ? 'Change its border and wall' : 'Give it a border'}</button>}
        {onUnborder && <button onClick={onUnborder} className={`${btn} col-span-full`} style={line} title="Its buildings stay where they stand, by themselves again"><Spline className="h-3.5 w-3.5" /> Take the border away</button>}
        {onSaveHouse && kind === 'floorplan' && <button onClick={onSaveHouse} className={`${btn} col-span-full`} style={line} title="Puts it among the ready-made houses, to place as often as you like"><BookmarkPlus className="h-3.5 w-3.5" /> Save as ready-made</button>}
        {onCard && <button onClick={onCard} className={`${btn} col-span-full`} style={line}><ScrollText className="h-3.5 w-3.5" /> Lore card</button>}
      </div>
      {onCrystal && <div><div role="group" aria-label="How it shows on the map" className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>{[[false, 'Pin', MapPin], [true, 'Crystal', CrystalIcon]].map(([k, label, Icon]) => <button key={label} aria-pressed={crystal === k} onClick={() => crystal !== k && onCrystal(k)} title={k ? 'A teleportation crystal stands beside it: walk up to it to travel to any other crystal' : 'A pin marks it'} className="flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md font-medium" style={crystal === k ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : muted}><Icon className="h-3.5 w-3.5" /> {label}</button>)}</div>
        {crystal && <button onClick={onTeleport} className={`${btn} mt-1.5 w-full`} style={line}>Teleport from here…</button>}</div>}
      {onWall && <label className="block">Round it stands
        <select value={wall?.kind || ''} disabled={busy} onChange={async (e) => { const k = e.target.value; setBusy(true); await onWall(k ? { ...(wall?.kind && wall.kind !== 'none' && k !== 'none' ? { tall: wall.tall } : {}), kind: k } : null); setBusy(false); }} className="mt-1 h-8 w-full rounded-md border px-2 disabled:opacity-40" style={{ ...line, background: 'hsl(var(--popover))' }}>
          {(bordered ? WALLS : [{ key: '', label: 'City wall' }, { key: 'none', label: 'No wall' }]).map((w) => <option key={w.key} value={w.key}>{w.label}</option>)}
        </select><span className="mt-1 block" style={muted}>It stays open where the sea is.</span></label>}
      {floors.length > 0 && <label className="block">Look inside
        <select value={storey ?? ''} onChange={(e) => onStorey(e.target.value === '' ? null : Number(e.target.value))} className="mt-1 h-8 w-full rounded-md border px-2" style={{ ...line, background: 'hsl(var(--popover))' }}>
          <option value="">Roof on</option>{floors.map((f, i) => ({ f, i })).reverse().map(({ f, i }) => <option key={i} value={i}>{f.name}</option>)}
        </select></label>}
      {isSettlement(map) && size?.under && <label className="block">Under the sea, built as
        <select value={look.sea || ''} onChange={(e) => onLook({ sea: e.target.value || undefined })} className="mt-1 h-8 w-full rounded-md border px-2" style={{ ...line, background: 'hsl(var(--popover))' }}>
          {SEA_STYLES.map((q) => <option key={q.key} value={q.key}>{q.label}</option>)}
        </select><span className="mt-1 block" style={muted}>It lies at the bottom of the sea, seen through clear water. Choose Walk to go down to it. Draw its own coral houses and palaces on its map, under Undersea, Merfolk and Atlantis.</span></label>}
      {kind === 'floorplan' && (size?.wet || look.deep) && !map.shell && <label className="flex cursor-pointer items-start gap-2"><input type="checkbox" checked={!!look.deep} onChange={(e) => onLook({ deep: e.target.checked || undefined })} className="mt-0.5" /><span>Stands on the sea bed<span className="block" style={muted}>{look.deep && !size?.under ? 'There is land too close by here. It sinks once it stands in open water.' : 'Lies under the sea, in clear water, instead of on top of it.'}</span></span></label>}
      {kingdom && <label className="block">Seat
        <select value={size?.castle ? 'castle' : 'banner'} onChange={(e) => onLook({ seat: e.target.value })} className="mt-1 h-8 w-full rounded-md border px-2" style={{ ...line, background: 'hsl(var(--popover))' }}>
          <option value="castle">Castle and banner</option><option value="banner">Banner only</option>
        </select></label>}
      {kingdom && <div>On its banner<BannerPicture className="mt-1" src={look.arms} button={btn} onPick={(arms) => onLook({ arms })} onRemove={() => onLook({ arms: '' })} /></div>}
      {kind === 'floorplan' && <label className="block">Bigger on the inside
        <select value={look.inner || ''} onChange={(e) => onLook({ inner: e.target.value })} className="mt-1 h-8 w-full rounded-md border px-2" style={{ ...line, background: 'hsl(var(--popover))' }}>
          <option value="">No, it looks as drawn</option>{SHELLS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        {look.inner && <span className="mt-1 block" style={muted}>Only this stands outside. Walk in by its door to reach the whole floorplan; leave by the floorplan’s front door to come back out of it.</span>}</label>}
      {kind === 'floorplan' && <OuterShape value={outside} big={false} metric={units === 'km'} map={() => map} mapKey={`${map.id}|${map.updated_date}|${(map.canvas_data || '').length}`} onChange={(outer) => onLook({ outer: outer || (outerIn(map.canvas_data) ? PLAIN : undefined) })} />}
      {kind === 'floorplan' && look.outer && outerIn(map.canvas_data) && JSON.stringify(look.outer) !== JSON.stringify(outerIn(map.canvas_data)) && <p className="rounded-lg border p-2" style={{ borderColor: 'hsl(var(--border))' }}>This one has an outside of its own, different from its floorplan’s. <button type="button" onClick={() => onLook({ outer: undefined })} className="underline">Use the floorplan’s</button></p>}
      <label className="block"><span className="flex justify-between">Turn <span style={muted}>{Math.round(look.turn)}°</span></span>
        <input type="range" min="0" max="359" step="1" value={look.turn} onChange={(e) => onLook({ turn: Number(e.target.value) })} className="mt-1 w-full" /></label>
      <label className="block"><span className="flex justify-between">Size <span style={muted}>{look.size === 1 ? 'as drawn' : `${look.size}×`}</span></span>
        <input type="range" min="0.5" max="5" step="0.1" value={look.size} onChange={(e) => onLook({ size: Number(e.target.value) })} className="mt-1 w-full" /></label>
      {!outside && !size?.bare && <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <HueSwatches list={hues} look={look} usual={{ ...(shellOf(look.inner) || colours), ...seen?.parts }} onLook={onLook} />
      </div>}
      {!outside && <BoatSwatches key={pin.id} seen={seen} look={look} onLook={onLook} />}
      {!outside && !size?.bare && (!kingdom || size?.castle) && (seen?.walls !== false || seen?.roof !== false) && <MadeOf look={look} onLook={onLook} roofs={roofs} />}
    </div>
  );
}