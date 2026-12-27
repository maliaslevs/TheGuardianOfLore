import { useEffect, useRef, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';
import { useSaver } from '@/lib/saveHub';

const keyOf = (entity, id) => `gol-room:${entity}:${id}`;
const kept = (entity, id) => { try { return JSON.parse(localStorage.getItem(keyOf(entity, id)) || 'null'); } catch { return null; } };
const keep = (entity, id, s, base) => { try { if (s) localStorage.setItem(keyOf(entity, id), JSON.stringify({ s, base: base || '' })); else localStorage.removeItem(keyOf(entity, id)); } catch { /* storage unavailable */ } };

// A room's settings, the same every time you come back. They live on the
// universe or planet itself (field `room_design`), so every device shows the
// same room. Until the server confirms a change it is also kept on this
// device, and sent again the next time the room opens.
// Unsent changes, unless the settings have since been changed somewhere else.
const unsent = (entity, record) => {
  const k = kept(entity, record.id); if (!k) return null;
  if ((record.room_design || '') === k.base) return k.s;
  keep(entity, record.id, null); return null;
};

// The settings as they are now, with anything that hasn't reached the server
export const newestDesign = (entity, record) => (record && unsent(entity, record)) || record?.room_design;

export default function useRoomDesign(entity, record, parse, onSaved) {
  const id = record.id;
  const [design, setDesign] = useState(() => parse(unsent(entity, record) || record.room_design));
  const now = useRef(design), saved = useRef(JSON.stringify(parse(record.room_design))), base = useRef(record.room_design || ''), timer = useRef(null), warned = useRef(false);
  const queue = useRef(Promise.resolve()), gone = useRef(false), bad = useRef(false);

  // One at a time, so an older save never lands after a newer one; tried again while the room is open.
  const send = () => { clearTimeout(timer.current); timer.current = null; queue.current = queue.current.then(sendNow); };
  const sendNow = async () => {
    const s = JSON.stringify(now.current);
    if (s === saved.current) { if (!timer.current) keep(entity, id, null); return; }
    saved.current = s; onSaved?.({ room_design: s });
    try {
      const back = await base44.entities[entity].update(id, { room_design: s });
      if (back && 'id' in back && back.room_design !== s) throw new Error('the server did not keep room_design (Publish needed?)');
      base.current = s; bad.current = false;
      if (JSON.stringify(now.current) === s) keep(entity, id, null); else keep(entity, id, JSON.stringify(now.current), s);
    } catch (err) {
      console.error('Room settings not saved', err); saved.current = null; bad.current = true;
      if (!gone.current && !timer.current) timer.current = setTimeout(() => sendRef.current(), 8000);
      if (!warned.current) { warned.current = true; toast({ title: 'Room settings not saved online yet', description: 'They are kept on this device and are sent again in a moment.', variant: 'destructive' }); }
    }
  };
  const sendRef = useRef(send); sendRef.current = send;
  const change = (patch, whole) => { // whole: these are all the settings, not just the ones that changed
    const next = whole ? patch : { ...now.current, ...patch };
    now.current = next; setDesign(next); keep(entity, id, JSON.stringify(next), base.current);
    clearTimeout(timer.current); timer.current = setTimeout(() => sendRef.current(), 600);
  };
  useEffect(() => {
    gone.current = false; if (kept(entity, id)) sendRef.current(); // left over from last time
    const flush = () => { if (timer.current) sendRef.current(); };
    const hidden = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush); document.addEventListener('visibilitychange', hidden);
    return () => { gone.current = true; window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', hidden); flush(); };
  }, [entity, id]);
  useSaver({ busy: () => !!timer.current, failed: () => bad.current, flush: () => { if (timer.current || bad.current) sendRef.current(); } });
  return [design, change];
}
