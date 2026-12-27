import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Armchair } from 'lucide-react';
import { ROOM_NOUN as noun } from '@/lib/room/design';
import { parseRef, universeOf } from '@/lib/room/officeRef';

// In a floorplan's room panel: make this room the planet's control room, or go in.
export default function OfficeHere({ map, floorId, room }) {
  const [office, setOffice] = useState(undefined);
  const [failed, setFailed] = useState(false);
  useEffect(() => { let on = true; if (map.world_id && !universeOf(map.world_id)) base44.entities.World.get(map.world_id).then((w) => { if (on) setOffice(parseRef(w.office_room)); }).catch((err) => console.error(err)); return () => { on = false; }; }, [map.world_id]);
  if (!map.world_id || office === undefined) return null;
  const here = office?.map_id === map.id && office.room_id === room.id;
  const choose = async (plan) => {
    const ref = { map_id: map.id, floor_id: floorId, room_id: room.id, ...(plan ? { plan: 1 } : {}) }, office_room = JSON.stringify(ref), was = office; setFailed(false); setOffice(ref);
    try { const back = await base44.entities.World.update(map.world_id, { office_room }); if (back && 'id' in back && back.office_room !== office_room) throw new Error('office_room not kept (Publish needed?)'); } catch (err) { console.error(err); setOffice(was); setFailed(true); }
  };
  const cls = 'mb-2 flex h-8 w-full items-center justify-center gap-1.5 rounded-md border text-xs font-medium hover:bg-[hsl(var(--muted))]';
  return (
    <>
      {here ? <Link to={`/world/${map.world_id}?view=office`} className={cls} style={{ borderColor: 'hsl(var(--primary))', color: 'hsl(var(--primary))' }}><Armchair className="h-3.5 w-3.5" /> The planet’s {noun} · go in</Link>
        : <button type="button" onClick={() => choose(true)} className={cls} style={{ borderColor: 'hsl(var(--border))' }} title={`This room itself, as you have drawn and furnished it, becomes the planet’s ${noun}`}><Armchair className="h-3.5 w-3.5" /> Make this the planet’s {noun}</button>}
      {(!here || office.plan) && <button type="button" onClick={() => choose(false)} className="-mt-1 mb-2 block w-full text-center text-xs underline" style={{ color: 'hsl(var(--muted-foreground))' }} title={`The ready-made ${noun} (its type is chosen in its Settings) stands here instead, and looks out from this room`}>Put the ready-made {noun} in here instead</button>}
      {failed && <p className="mb-2 text-xs" style={{ color: 'hsl(var(--destructive))' }}>That didn’t save. Please try again in a moment.</p>}
    </>
  );
}
