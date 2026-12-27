import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BUILDING_TYPES, isShip } from '@/lib/floorplan';
import { SHIPS, SHIP_SIZES, shipsOf } from '@/lib/shipPlans';
import { VEHICLES, VEHICLE_SIZES, WAYS, travelOf } from '@/lib/vehicles';
import { ROOM_TYPES } from '@/lib/room/design';

const OuterShape = React.lazy(() => import('@/components/map/OuterShape')), TemplatePicker = React.lazy(() => import('@/components/map/TemplatePicker'));

const TYPE_NAMES = Object.fromEntries(ROOM_TYPES);

const PLACES = { // what each kind of place is, and a name to start from
  hamlet: ['New hamlet', 'A few houses', 'e.g. Willowmere'], town: ['New town', 'A town with streets and houses', 'e.g. Southgate'],
  city: ['New city', 'A walled city', 'e.g. Highcourt'], kingdom: ['New kingdom', 'A stretch of land with its own border and map', 'e.g. The Reach of Harrow'],
};

// Name and kind of building for a new floorplan, or the name of a new hamlet, town,
// city or kingdom (`kind`). `placeName`: the map it goes on. A floorplan can start from a
// control room, furnished (`from`: 'theme/look', or 'mine' for the planet's own: `ownRoom`), or from one of
// the ready-made buildings of its kind (`template`: { key, furnished }).
export default function NewFloorplanDialog({ kind = 'floorplan', initialName = '', placeName, ownRoom = false, onCreate, onCancel }) {
  const [name, setName] = useState(initialName), place = PLACES[kind], [from, setFrom] = useState('');
  const [type, setType] = useState('house'), [ship, setShip] = useState({ design: '', decks: 1, size: 1, furnished: true }), hull = SHIPS.find((s) => s.key === ship.design && s.type === type);
  const [car, setCar] = useState({ design: 'steam_train', cars: 4, decks: 1, size: 1, furnished: true }), ride = type === 'vehicle' ? VEHICLES.find((v) => v.key === car.design) : null, travel = ride && travelOf({ vehicle: ride.key }, 'vehicle');
  const pickCar = (design) => { const v = VEHICLES.find((q) => q.key === design); setCar((s) => ({ ...s, design, cars: v?.cars?.usual || 0, decks: v?.decks?.usual || 1 })); };
  const pickShip = (design) => setShip((s) => ({ ...s, design, decks: SHIPS.find((q) => q.key === design)?.usual || 1 }));
  const [template, setTemplate] = useState({ key: '', furnished: true }), called = useRef(''), drawn = !place && !from && !isShip(type) && type !== 'vehicle' && !!template.key; // (called: the name a template gave it)
  const shell = useRef(null); useEffect(() => { if (drawn) import('@/lib/landscape/houseShells').then((m) => { shell.current = m.shellMap; }).catch(() => {}); }, [drawn]); // (for the pictures of its outside)
  const pickTemplate = (key, s) => { setTemplate((t) => ({ ...t, key })); if (!name.trim() || name === called.current) { called.current = s?.label || ''; setName(called.current); } };
  const [outer, setOuter] = useState(undefined), [facade, setFacade] = useState(false), [styles, setStyles] = useState([]);
  useEffect(() => { if (place) return undefined; let on = true; import('@/lib/room/controlPlan').then((m) => { if (on) setStyles(m.STYLES); }).catch((err) => console.error(err)); return () => { on = false; }; }, [place]);
  const submit = (e) => { e.preventDefault(); if (name.trim()) onCreate({ name: name.trim(), ...(place ? { kind } : { building_type: type, ...(facade && outer && !(type === 'vehicle' && !from) ? { outer } : {}), ...(from ? { from } : drawn ? { template: { ...template } } : ride ? { vehicle: { ...car } } : isShip(type) && hull ? { ship: { ...ship } } : {}) }) }); };
  const pick = 'mt-1 h-9 w-full rounded-md border bg-transparent px-2 text-sm font-normal', pickStyle = { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' };
  return createPortal( // (over the whole page, the map's own toolbar too)
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onCancel} />
      <form onSubmit={submit} className="relative z-10 max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border p-6 shadow-2xl" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <h2 className="mb-1 text-xl font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>{place ? place[0] : 'New floorplan'}</h2>
        <p className="mb-4 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
          {place ? place[1] : 'A building map with rooms and floors'}{placeName ? `, on ${placeName}` : ''}.
        </p>
        <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Name</label>
        <Input autoFocus onFocus={(e) => e.target.select()} value={name} onChange={(e) => setName(e.target.value)} placeholder={place ? place[2] : 'e.g. The Prancing Stag Inn'} style={{ color: 'hsl(var(--foreground))' }} />
        {!place && <label className="mt-3 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Start from
          <select value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-9 w-full rounded-md border bg-transparent px-2 text-sm" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
            <option value="">An empty sheet or a template</option>
            {ownRoom && <option value="mine">This planet’s control room, as you have it now</option>}
            {styles.map((t) => <optgroup key={t.theme} label={TYPE_NAMES[t.theme]}>{t.looks.map((l) => <option key={l.from} value={l.from}>{l.label}</option>)}</optgroup>)}
          </select>
          {from && <span className="mt-1 block font-normal">A furnished room with its walls, windows and door, to build out from.</span>}</label>}
        {!place && !from && <><label className="mb-1 mt-3 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Kind of building</label>
        <select value={type} onChange={(e) => { setType(e.target.value); if (template.key) pickTemplate(''); if (e.target.value === 'ship' || e.target.value === 'starship') pickShip(shipsOf(e.target.value)[e.target.value === 'ship' ? 1 : 0].key); }} className="h-9 w-full rounded-md border bg-transparent px-2 text-sm"
          style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
          {BUILDING_TYPES.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
        </select>
        {!isShip(type) && type !== 'vehicle' && <React.Suspense fallback={null}><TemplatePicker type={type} value={template.key} onChange={pickTemplate} furnished={template.furnished} onFurnished={(furnished) => setTemplate((t) => ({ ...t, furnished }))} /></React.Suspense>}
        {type === 'vehicle' && (
          <div className="mt-3 rounded-lg border p-3 text-xs" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
            <label className="block font-medium">Vehicle
              <select value={ride ? car.design : ''} onChange={(e) => pickCar(e.target.value)} className={pick} style={pickStyle}>
                {WAYS.filter(([w]) => VEHICLES.some((v) => v.on === w)).map(([w, l]) => <optgroup key={w} label={l}>{VEHICLES.filter((v) => v.on === w).map((v) => <option key={v.key} value={v.key}>{v.label}</option>)}</optgroup>)}
                <option value="">Draw my own</option>
              </select></label>
            {ride ? <>
              <p className="mt-1">{ride.about}. Moved by {travel.pull}, about {travel.speed} km/h.</p>
              <div className="mt-2 grid grid-cols-2 gap-3">
                {ride.cars && <label className="block font-medium">Cars behind the front
                  <select value={car.cars} onChange={(e) => setCar((s) => ({ ...s, cars: Number(e.target.value) }))} className={pick} style={pickStyle}>{Array.from({ length: ride.cars.most + 1 }, (_, i) => <option key={i} value={i}>{i || 'None'}</option>)}</select></label>}
                {ride.decks && <label className="block font-medium">Decks
                  <select value={car.decks} onChange={(e) => setCar((s) => ({ ...s, decks: Number(e.target.value) }))} className={pick} style={pickStyle}>{Array.from({ length: ride.decks.most }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>}
                <label className="block font-medium">Size
                  <select value={car.size} onChange={(e) => setCar((s) => ({ ...s, size: Number(e.target.value) }))} className={pick} style={pickStyle}>{VEHICLE_SIZES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              </div>
              <label className="mt-2 flex items-center gap-2"><input type="checkbox" checked={car.furnished} onChange={(e) => setCar((s) => ({ ...s, furnished: e.target.checked }))} /> Furnish the rooms</label>
            </> : <p className="mt-1">An empty floor. Draw the body with the Room tool, then choose its wheels, rails or balloon under Building.</p>}
          </div>)}
        {(type === 'ship' || type === 'starship') && (
          <div className="mt-3 rounded-lg border p-3 text-xs" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
            <label className="block font-medium">Ship
              <select value={hull ? ship.design : ''} onChange={(e) => pickShip(e.target.value)} className={pick} style={pickStyle}>
                {shipsOf(type).map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                <option value="">Draw my own hull</option>
              </select></label>
            {hull ? <>
              <p className="mt-1">{hull.about}.</p>
              <div className="mt-2 grid grid-cols-2 gap-3">
                <label className="block font-medium">Decks
                  <select value={ship.decks} onChange={(e) => setShip((s) => ({ ...s, decks: Number(e.target.value) }))} className={pick} style={pickStyle}>{Array.from({ length: hull.most }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
                <label className="block font-medium">Size
                  <select value={ship.size} onChange={(e) => setShip((s) => ({ ...s, size: Number(e.target.value) }))} className={pick} style={pickStyle}>{SHIP_SIZES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              </div>
              <label className="mt-2 flex items-center gap-2"><input type="checkbox" checked={ship.furnished} onChange={(e) => setShip((s) => ({ ...s, furnished: e.target.checked }))} /> Furnish the rooms</label>
            </> : <p className="mt-1">An empty deck. Draw the hull with the Room tool, then add decks above and below: each one starts with the same hull.</p>}
          </div>)}</>}
        {!place && (from || type !== 'vehicle') && (
          <div className="mt-3 text-xs" style={{ color: 'hsl(var(--foreground))' }}>
            <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={facade} onChange={(e) => setFacade(e.target.checked)} /> Give it a special outside</label>
            {facade && <div className="mt-2"><React.Suspense fallback={null}><OuterShape value={outer} onChange={setOuter} map={() => (drawn && shell.current ? shell.current(template.key) : { canvas_data: '', building_type: from ? 'house' : type })} mapKey={from ? 'house' : `${type}${drawn ? template.key : ''}`} /></React.Suspense></div>}
          </div>)}
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
          <Button type="submit" disabled={!name.trim()}>Create</Button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
