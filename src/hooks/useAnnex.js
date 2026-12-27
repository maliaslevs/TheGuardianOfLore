import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { newestPlan } from '@/hooks/usePlanSaver';
import { PLAN_FULL, parsePlan, serializePlan } from '@/lib/floorplan';
import { markSent, usePlanFeed } from '@/lib/planFeed';
import { boxOfRoom, doorAt, sidesOf, wayInto, waysFrom } from '@/lib/room/addRoom';
import { WAY_IN, parseRef } from '@/lib/room/officeRef';

// The rooms added to a ready-made control room. They are on a floorplan of their own, where one room
// stands for the control room; its doors there are real doors here (see lib/room/annex.js).
//   refKey: where that is, as kept (World.office_room, or `annex` of a universe's settings): with doors: 1 the two are one,
//     with made: 1 the floorplan was made for this room and size is how large the room is
//   worldId: what a new floorplan belongs to · saveRef(ref) → true when it was kept · maps: the floorplans known already
//   path(ref, floor, room, way): where one of its rooms is · spot: { key, id }, see RoomFrame
export default function useAnnex({ refKey, worldId, name, maps, design, size, metric, spot, saveRef, path, navigate }) {
  const ref = useMemo(() => parseRef(refKey), [refKey]), [own, setOwn] = useState(null), [busy, setBusy] = useState(false), [said, setSaid] = useState(''), [open, setOpen] = useState(false), [live, setLive] = useState(null), [picked, setPicked] = useState(null);
  const map = !ref || ref.plan ? null : own?.id === ref.map_id ? own : maps?.find((m) => m.id === ref.map_id) || null; // own: as it was last saved from here
  const all = useMemo(() => (!own ? maps : maps?.some((m) => m.id === own.id) ? maps.map((m) => (m.id === own.id ? own : m)) : [...(maps || []), own]), [maps, own]);
  const [mod, setMod] = useState(null), past = useRef([]), future = useRef([]), working = useRef(false);
  const text = map && newestPlan(map), type = map?.building_type || 'other', plan = useMemo(() => (text ? parsePlan(text, type) : null), [text, type]);
  usePlanFeed(map?.id, (s) => { if (working.current) return false; past.current = []; future.current = []; setOwn({ ...map, canvas_data: s }); return true; });
  const floor = plan && (plan.floors.find((f) => f.id === ref.floor_id) || plan.floors.find((f) => f.rooms.some((r) => r.id === ref.room_id))), room = floor?.rooms.find((r) => r.id === ref.room_id) || null, joined = !!(ref?.doors && room);
  const ways = useMemo(() => (joined ? waysFrom(floor, room.id) : []), [joined, floor, room]), rooms = useMemo(() => (joined ? plan.floors.flatMap((f) => f.rooms.filter((r) => r !== room && !r.void && f._faces?.rooms.some((q) => q.roomId === r.id)).map((r) => ({ f, r }))) : []), [joined, plan, room]);
  const need = ways.length > 0 || open; useEffect(() => { if (!need || mod) return undefined; let on = true; Promise.all([import('@/lib/room/annex'), import('@/lib/room/controlPlan')]).then(([a, c]) => { if (on) setMod({ ...a, ...c }); }).catch((err) => { console.error('The doors could not be read', err); if (on) setMod({ addWays: () => new Set(), failed: true }); }); return () => { on = false; }; }, [need, mod]);

  // ── the room itself ──
  const main = joined && ref.door ? ways.find((w) => w.id === ref.door) : null;
  const fit = useCallback((r) => { // (while the room is being built)
    if (!joined || !mod) return; const M = plan.unit * (plan.unit_label === 'm' ? 1 : 0.3048); try { mod.addWays(r, ways, { design, box: boxOfRoom(floor, room.id), M, main: ref.door }); } catch (err) { console.error('The doors could not be put in', err); }
    try { const s = JSON.parse(sessionStorage.getItem(WAY_IN) || 'null'); if (s) sessionStorage.removeItem(WAY_IN); if (s?.u === spot.id) mod.comeIn?.(r, s.at); } catch { /* storage unavailable */ }
  }, [joined, mod, ways, plan, floor, room, design, ref, spot.id]);
  const key = joined ? ways.map((w) => `${w.id}${w.id === ref.door ? '' : w.to.name}${w.o.kind}${w.o.width || ''}${w.at.map((n) => n.toFixed(1))}`).join() : '';
  const goTo = useCallback((f, floorId, roomId, way, at = null) => f.leave(at, () => navigate(path(ref, floorId, roomId, way))), [navigate, path, ref]);
  const sections = useMemo(() => (joined ? [
    ...ways.map((w) => ({ key: w === main ? 'door' : `way-${w.id}`, act: 'way', quiet: true, title: `Door to ${w.to.name || 'the next room'}`, stat: 'Click to go through', way: w })),
    ...rooms.map(({ f, r }) => ({ key: `to-${r.id}`, act: 'way', title: plan.floors.length > 1 ? `${r.name || 'Room'} · ${f.name}` : r.name || 'Room', stat: '', into: [f.id, r.id] })),
  ] : []), [joined, ways, rooms, main, plan]);
  const into = (floorId, id) => wayInto(plan.floors.find((q) => q.id === floorId), id, room?.id);
  const onAct = (s, f) => { if (s.act !== 'way') return false; if (s.into) goTo(f, ...s.into, into(...s.into)); else goTo(f, floor.id, s.way.to.id, s.way.id, s.way === main ? 'door' : `way-${s.way.id}`); return true; };

  // ── adding to it ──
  // the floorplan it would have, until there is one
  const [draft, setDraft] = useState(null), wants = open && !!mod && !mod.failed && !room, draftKey = wants ? JSON.stringify([mod.kitOf(design), design.wide, design.deep, size?.width, size?.depth]) : '';
  useEffect(() => { if (!wants) return; try { const made = mod.controlPlan({ design, size, metric, bare: true }), p = parsePlan(made.plan, made.building_type); setDraft({ ...made, parsed: p }); } catch (err) { console.error(err); setSaid('The floorplan of this room could not be drawn.'); } }, [draftKey]);
  const at = room ? { plan, type, floor: floor.id, room: room.id, door: ref.door } : draft && { plan: draft.parsed, type: draft.building_type, floor: draft.floor_id, room: draft.room_id, door: draft.door };
  const kit = mod?.kitOf?.(design) || '', dress = useMemo(() => (mod?.dressOf && live ? mod.dressOf(design, live.ship.bounds, at?.type || 'other') : null), [mod, live, design, at?.type]);
  const sides = useMemo(() => { // the walls something can be built against: here only where a door has space
    if (!open || !at || !live || !mod?.sidesWithDoors) return []; const f = at.plan.floors.find((q) => q.id === at.floor), here = sidesOf(at.plan, f, at.room), had = at.door && doorAt(f, at.door);
    try { return [...mod.sidesWithDoors(live.ship, here, { design, box: boxOfRoom(f, at.room), main: had }), ...sidesOf(at.plan, f).filter((s) => s.room !== at.room)]; } catch (err) { console.error(err); return sidesOf(at.plan, f); }
  }, [open, at?.plan, at?.floor, at?.room, live, mod, design.look, design.theme]);

  // keeps a changed plan, making the building the first time → true when it was kept. start: the door to stand at once the room is built again
  const keep = async (next, start = '', step = true) => {
    if (working.current) return false; const s = serializePlan(next); if (s.length > PLAN_FULL) { setSaid('This floorplan is full. A building can only hold so much.'); return false; } working.current = true; setBusy(true); setSaid('');
    const face = () => { if (start) try { sessionStorage.setItem(spot.key, JSON.stringify({ u: spot.id, at: start })); } catch { /* storage unavailable */ } };
    try {
      const before = room ? text : serializePlan(draft.parsed);
      if (room) {
        if (map.canvas_data !== text) markSent(map.id, text, map.canvas_data); markSent(map.id, s, text); const back = await base44.entities.WorldMap.update(map.id, { canvas_data: s }); if (back && 'id' in back && back.canvas_data !== s) throw new Error('the server did not keep the plan');
        face(); setOwn({ ...map, canvas_data: s }); if (!ref.doors) await saveRef({ ...ref, doors: 1 });
      } else {
        const { width, depth } = mod.sizeOfRoom(design, size), now = await base44.entities.WorldMap.create({ world_id: worldId, name, scale_type: 'interior', map_kind: 'floorplan', width: 800, height: 600, on_globe: false, building_type: draft.building_type, canvas_data: s });
        face(); setOwn({ ...now, canvas_data: s }); try { await saveRef({ map_id: now.id, floor_id: draft.floor_id, room_id: draft.room_id, door: draft.door, made: 1, doors: 1, size: [width, depth] }); } catch (err) { setOwn(null); await base44.entities.WorldMap.delete(now.id).catch((e) => console.error(e)); throw err; } // (nothing half made is left behind)
      }
      if (step) { past.current.push(before); if (past.current.length > 30) past.current.shift(); future.current = []; }
      return true;
    } catch (err) { console.error('The rooms were not saved', err); try { sessionStorage.removeItem(spot.key); } catch { /* storage unavailable */ } toast({ title: 'That wasn’t saved', description: 'Please try again in a moment.', variant: 'destructive' }); return false; } finally { working.current = false; setBusy(false); }
  };
  const walk = async (from, to) => { const s = from.current.pop(); if (!s) return; const now = text; if (await keep(parsePlan(s, type), '', false)) to.current.push(now); else from.current.push(s); };
  const connect = async () => { if (busy) return; setBusy(true); try { await saveRef({ ...ref, doors: 1 }); } catch (err) { console.error(err); toast({ title: 'That wasn’t saved', description: 'Please try again in a moment.', variant: 'destructive' }); } setBusy(false); };
  return {
    ready: !ways.length || !!mod, maps: all, joined, map, ref, plan, room, main, ways, rooms, key, fit, sections, onAct, onRoom: setLive, connect: map && room && !joined ? connect : null,
    tab: { open, onOpen: (on) => { setOpen(on); if (!on) setPicked(null); } }, panel: at && { picked, onPick: setPicked, stale: joined && !!plan.kit && !!kit && plan.kit !== kit, plan: at.plan, type: at.type, floorId: at.floor, home: at.room, homeDoor: at.door, kit, dress, sides, busy, said, onSay: setSaid, steps: [past.current.length, future.current.length], undo: () => walk(past, future), redo: () => walk(future, past), keep: (next, info = {}) => keep(next, info.door && info.beside === at.room ? (info.door === at.door ? 'door' : `way-${info.door}`) : ''), go: joined ? (floorId, roomId, frame) => goTo(frame, floorId, roomId, into(floorId, roomId)) : null },
  };
}
