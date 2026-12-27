import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';
import { newestPlan } from '@/hooks/usePlanSaver';
import { addDoor, applyLinks, doorsOf, editFar, GLOW, landOf, linkOf, makeArrival, OUT, roomLabel, unlinkFar } from '@/lib/doorLinks';
import { buildingType, openingKind, parsePlan } from '@/lib/floorplan';
import { createPocketUniverse, isPocket, pocketMap } from '@/lib/pocketUniverses';
import { metresOf } from '@/lib/room/planLook';

const NEW = '+', muted = { color: 'hsl(var(--muted-foreground))' };
const field = 'mt-1 h-9 w-full rounded-md border bg-transparent px-2 text-sm', line = { borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' };
const isPlan = (m) => m.map_kind === 'floorplan';

// Links one side of a door to a door somewhere else, both ways.
//   world, map, plan: where this door is; the plan as it is now · at: { f: floor id, wall, o, side: a room's id or 'out' }
//   apply(fn): changes this plan with fn(plan) → false when it can't · onGo(link): through it
export default function DoorLinkDialog({ world, map, plan, at, apply, onGo, onClose }) {
  const now = linkOf(at.o, at.side), [worlds, setWorlds] = useState(null), [to, setTo] = useState(now?.w || ''), [name, setName] = useState('');
  const [maps, setMaps] = useState(null), [building, setBuilding] = useState(now?.m || ''), [door, setDoor] = useState(now ? `${now.d}|${now.r}` : ''), [glow, setGlow] = useState(now ? !!now.g : true), [hue, setHue] = useState(now?.g || GLOW), [busy, setBusy] = useState(false), [land, setLand] = useState(null), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { base44.entities.World.filter({ universe_id: world.universe_id }, 'name').then((l) => { if (!alive.current) return; setWorlds(l.some((w) => w.id === world.id) ? l : [world, ...l]); setTo((t) => t || l.find((w) => isPocket(w) && w.id !== world.id)?.id || NEW); }).catch((err) => { console.error(err); if (alive.current) { setWorlds([world]); setTo((t) => t || NEW); } }); }, [world.id]);
  useEffect(() => { if (!to || to === NEW) { setMaps(null); return undefined; } let on = true; setMaps(null); base44.entities.WorldMap.filter({ world_id: to }).then((l) => { if (!on) return; setMaps(l); const plans = l.filter(isPlan); setBuilding((b) => (plans.some((m) => m.id === b) ? b : (plans.find((m) => m.id !== map.id) || plans[0])?.id || NEW)); }).catch((err) => { console.error(err); if (on) setMaps([]); }); return () => { on = false; }; }, [to]);
  const pockets = (worlds || []).filter(isPocket), planets = (worlds || []).filter((w) => !isPocket(w)), place = (worlds || []).find((w) => w.id === to), plans = (maps || []).filter(isPlan).sort((a, b) => (a.name || '').localeCompare(b.name || '')), there = plans.find((m) => m.id === building) || null;
  const farPlan = useMemo(() => { if (!there) return null; if (there.id === map.id) return plan; try { return parsePlan(newestPlan(there), there.building_type); } catch (err) { console.error(err); return null; } }, [there, plan]);
  useEffect(() => { setLand(null); if (!there || !farPlan) return undefined; let on = true; landOf(there, farPlan, maps).then((l) => { if (on) setLand(l); }); return () => { on = false; }; }, [farPlan]);
  const doors = useMemo(() => (farPlan ? doorsOf(farPlan).filter((d) => !(there.id === map.id && d.o.id === at.o.id && d.side === at.side) && (d.side !== OUT || land || (now?.d === d.o.id && now.r === OUT))) : []), [farPlan, land]);
  const rooms = useMemo(() => (farPlan ? farPlan.floors.flatMap((f) => f.rooms.filter((r) => f._faces?.rooms.some((q) => q.roomId === r.id)).map((r) => ({ f, r }))) : []), [farPlan]);
  const valid = doors.some((d) => `${d.o.id}|${d.side}` === door) || (door.startsWith(NEW) && rooms.some(({ r }) => r.id === door.slice(1)));
  useEffect(() => { if (farPlan && !valid && doors.length + rooms.length) setDoor(rooms.length ? `${NEW}${rooms[0].r.id}` : `${doors[0].o.id}|${doors[0].side}`); }, [farPlan, doors, rooms, valid]);
  const many = (farPlan?.floors.filter((f) => f.rooms.length).length || 0) > 1;
  const says = (d) => `${openingKind(d.o.kind).label}${d.side === OUT ? `, from outside (into ${roomLabel(d.beyond)})` : d.other === OUT ? ' to the outside' : d.beyond ? ` to ${roomLabel(d.beyond)}` : ''}${linkOf(d.o, d.side) ? ` · leads to ${linkOf(d.o, d.side).n}` : ''}`;
  const groups = useMemo(() => { const by = new Map(); for (const { f, r } of rooms) by.set(r.id, { label: `${roomLabel(r)}${many ? ` · ${f.name}` : ''}`, room: r, list: [] }); const out = { label: `Outside, on ${land?.name || 'the map'}`, list: [] }; for (const d of doors) (d.side === OUT ? out : by.get(d.side))?.list.push(d); return [...by.values(), ...(out.list.length ? [out] : [])]; }, [doors, rooms, land, many]);
  const ready = !busy && (to === NEW ? !!name.trim() : maps && (building === NEW || (farPlan && valid)));

  const link = async () => {
    if (!ready) return; setBusy(true); let step = 'far';
    try {
      const M = metresOf(plan), like = { o: at.o, M }; let w = place, m = there, base = maps, target = null, left = null;
      if (to === NEW) { const made = await createPocketUniverse({ universeId: world.universe_id, name: name.trim() }); w = made.world; m = null; base = [made.map]; if (alive.current) { setWorlds((l) => [...(l || []), w]); setTo(w.id); } } // (kept if something after this fails: it can be chosen the next time)
      if (!m) { const ground = to === NEW ? base[0] : await pocketMap(w.id).catch(() => null); m = await makeArrival({ worldId: w.id, name: `The way into ${w.name}`, land: ground && !isPlan(ground) ? ground : null }); }
      const g = glow ? hue : '', same = m.id === map.id, here = { w: world.id, m: map.id, f: at.f, d: at.o.id, r: at.side, g };
      const floor = plan.floors.find((f) => f.id === at.f), my = floor?.rooms.find((r) => r.id === at.side); if (at.side === OUT) here.l = (await landOf(map, plan, await base44.entities.WorldMap.filter({ world_id: world.id })))?.id;
      const named = (r, side, mm, ww) => (side === OUT ? `outside ${mm.name || 'the building'}` : `${roomLabel(r)}${ww.id === world.id && mm.id === map.id && same ? '' : mm.name && !r?.name ? ` in ${mm.name}` : ''}`) + (w.id !== world.id ? `, ${ww.name}` : '');
      const theirs = (p) => { // the far door, made if need be, and the way back put on it
        let d; if (there && m.id === there.id && !door.startsWith(NEW)) d = doorsOf(p).find((q) => `${q.o.id}|${q.side}` === door); else { const id = there && m.id === there.id ? door.slice(1) : null, f = p.floors.find((q) => (id ? q.rooms.some((r) => r.id === id) : q.rooms.length)); d = f && addDoor(p, f, id || f.rooms[0].id, like); }
        if (!d) throw new Error('space'); const side = d.side, r = d.floor.rooms.find((q) => q.id === side); target = { link: { w: w.id, m: m.id, f: d.floor.id, d: d.o.id, r: side, n: named(r, side, m, w), g, ...(side === OUT ? { l: land?.id } : {}) } };
        const had = linkOf(d.o, side); left = had && !(had.m === map.id && had.d === here.d && had.r === here.r) ? { link: had, end: { m: m.id, d: d.o.id, r: side } } : null; // it led somewhere else until now
        applyLinks(p, [{ f: d.floor.id, wall: d.wall.id, id: d.o.id, side, link: { ...here, n: named(my, at.side, map, world) } }]);
      }, mine = (p) => applyLinks(p, [{ f: at.f, wall: at.wall, id: at.o.id, side: at.side, link: target.link }]);
      if (now && !(now.m === m.id && `${now.d}|${now.r}` === door) && now.m !== map.id) await unlinkFar(now, here).catch((err) => console.error('The old way back is still there', err));
      if (same) { if (!apply((p) => { theirs(p); mine(p); })) throw new Error('full-here'); } else { await editFar(m.id, theirs); step = 'here'; if (!apply(mine)) { await unlinkFar(target.link, here).catch(() => {}); throw new Error('full-here'); } }
      if (left) { // the door that used to be its partner is an ordinary one again
        const { link: l, end } = left, off = (p) => { const d = doorsOf(p).find((q) => q.o.id === l.d && q.side === l.r), back = d && linkOf(d.o, d.side); return back?.m === end.m && back.d === end.d && back.r === end.r ? applyLinks(p, [{ f: d.floor.id, wall: d.wall.id, id: d.o.id, side: d.side, link: null }]) > 0 : false; };
        if (l.m === map.id) apply(off); else await editFar(l.m, off).catch((err) => console.error('Its old partner still leads there', err));
      }
      toast({ title: 'The doors are linked', description: `This one leads to ${target.link.n}, and that one leads back here.` }); onClose();
    } catch (err) {
      console.error('The doors were not linked', step, err); const why = String(err?.message || '');
      toast({ title: 'The doors were not linked', description: why === 'space' ? 'There is no wall free for a new door in that room. Choose a door that is already there.' : why.startsWith('full') ? 'That floorplan is full.' : 'Nothing has changed at this door. Please try again.', variant: 'destructive' }); if (alive.current) setBusy(false);
    }
  };
  const unlink = async () => {
    setBusy(true); const here = { m: map.id, d: at.o.id, r: at.side };
    if (now.m === map.id) apply((p) => { const d = doorsOf(p).find((q) => q.o.id === now.d && q.side === now.r), back = d && linkOf(d.o, d.side); applyLinks(p, [{ f: at.f, wall: at.wall, id: at.o.id, side: at.side, link: null }, ...(back?.d === here.d && back.r === here.r ? [{ f: d.floor.id, wall: d.wall.id, id: d.o.id, side: d.side, link: null }] : [])]); });
    else { apply((p) => applyLinks(p, [{ f: at.f, wall: at.wall, id: at.o.id, side: at.side, link: null }])); await unlinkFar(now, here).catch((err) => { console.error(err); toast({ title: 'This door is an ordinary one again', description: 'The door at the other end could not be reached, and still leads here.' }); }); }
    onClose();
  };
  const dress = () => { const g = glow ? hue : ''; if (apply((p) => applyLinks(p, [{ f: at.f, wall: at.wall, id: at.o.id, side: at.side, link: { ...now, g } }]))) onClose(); }, unchanged = now && now.w === to && now.m === building && `${now.d}|${now.r}` === door;
  const from = at.side === OUT ? 'outside' : roomLabel(plan.floors.find((f) => f.id === at.f)?.rooms.find((r) => r.id === at.side));
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Sparkles className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} /> Where does this door lead?</DialogTitle>
          <DialogDescription>{openingKind(at.o.kind).label}, going through from {from}. It will lead to the door you choose, and that door will lead back here. From its other side it stays an ordinary door.</DialogDescription>
        </DialogHeader>
        {now && <div className="flex items-center gap-2 rounded-md border p-2 text-sm" style={line}><span className="min-w-0 flex-1">Leads to <b>{now.n}</b></span><Button size="sm" variant="outline" disabled={busy} onClick={() => onGo(now)}>Go through</Button><Button size="sm" variant="ghost" disabled={busy} onClick={unlink}>Unlink</Button></div>}
        <label className="block text-xs font-medium" style={muted}>Place
          <select value={to} onChange={(e) => { setTo(e.target.value); setDoor(''); }} disabled={!worlds || busy} className={field} style={line}>
            {!worlds && <option value={to}>Loading…</option>}
            <option value={NEW}>+ A new pocket dimension</option>
            {pockets.length > 0 && <optgroup label="Pocket dimensions">{pockets.map((w) => <option key={w.id} value={w.id}>{w.name}{w.id === world.id ? ' (here)' : ''}</option>)}</optgroup>}
            {planets.length > 0 && <optgroup label="The main universe">{planets.map((w) => <option key={w.id} value={w.id}>{w.name}{w.id === world.id ? ' (here)' : ''}</option>)}</optgroup>}
          </select></label>
        {to === NEW ? (
          <label className="block text-xs font-medium" style={muted}>Its name<Input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') link(); }} maxLength={80} placeholder="e.g. Wonderland" className="mt-1" autoFocus />
            <span className="mt-1 block font-normal">It is made with a small room to arrive in, which has a door like this one.</span></label>
        ) : !maps ? <p className="text-xs" style={muted}>Loading…</p> : <>
          <label className="block text-xs font-medium" style={muted}>Building
            <select value={building} onChange={(e) => { setBuilding(e.target.value); setDoor(''); }} disabled={busy} className={field} style={line}>
              <option value={NEW}>+ A new small building to arrive in</option>
              {plans.map((m) => <option key={m.id} value={m.id}>{m.name || 'Unnamed'} · {buildingType(m.building_type).label}{m.id === map.id ? ' (here)' : ''}</option>)}
            </select></label>
          {there && (groups.length ? <label className="block text-xs font-medium" style={muted}>Door
            <select value={door} onChange={(e) => setDoor(e.target.value)} disabled={busy} className={field} style={line}>
              {groups.map((g) => <optgroup key={g.room?.id || OUT} label={g.label}>{g.list.map((d) => <option key={`${d.o.id}|${d.side}`} value={`${d.o.id}|${d.side}`}>{says(d)}</option>)}{g.room && <option value={`${NEW}${g.room.id}`}>+ A new door like this one</option>}</optgroup>)}
            </select></label> : <p className="text-xs" style={muted}>This floorplan has no rooms yet. Choose another, or make a new one.</p>)}
        </>}
        <div className="flex items-center gap-3 text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={glow} onChange={(e) => setGlow(e.target.checked)} className="h-4 w-4" /> A glow in the doorway</label>
          {glow && <input type="color" aria-label="Colour of the glow" value={hue} onChange={(e) => setHue(e.target.value)} className="h-7 w-12 cursor-pointer rounded border bg-transparent" style={line} />}</div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          {unchanged ? <Button onClick={dress} disabled={busy}>Save</Button> : <Button onClick={link} disabled={!ready}>{busy ? 'Linking…' : 'Link the doors'}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
