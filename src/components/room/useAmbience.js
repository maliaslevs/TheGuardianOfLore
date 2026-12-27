import { useEffect, useRef } from 'react';
import { createAmbience, placeOf, underfoot } from '@/lib/room/ambience';

// The sounds of a running room.
//   air: { out: what is outside · type, floor, open: of a room in a floorplan } · night: it is dark outside · quiet: something is open before you
export default function useAmbience(room, { design, air = {}, night, quiet }) {
  const made = useRef(null), { out, type, floor, open } = air, place = placeOf(design, type, out), step = underfoot(design, floor), part = design.time;
  useEffect(() => {
    if (!room) return undefined; const a = createAmbience({ room }), w = room.space.weather; made.current = a; if (w) w.onStrike = (far) => a.thunder(far); if (import.meta.env.DEV) window.__air = a;
    return () => { a.stop(); if (w) w.onStrike = null; made.current = null; };
  }, [room]);
  useEffect(() => { made.current?.set(design, { place, step, out, night: !!night, part, open: !!open }); }, [room, design, place, step, out, night, part, open]);
  useEffect(() => { made.current?.duck(!!quiet); }, [room, quiet]);
}
