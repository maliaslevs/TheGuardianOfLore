import React from 'react';
import { ArrowDownToLine } from 'lucide-react';
import { setRoomVoid } from '@/lib/floorplan';
import { stoneHome } from '@/lib/fences';

// "Open to below": the room is an opening in the floor down to the storey beneath, with a railing
// where it meets the other rooms of this floor (like a gallery round a two-storey hall).
//   change(fn(plan, floor), opts): edits the plan · home: the building type's key
export default function OpenBelowToggle({ plan, floor, room, home, change, style }) {
  if (!plan.floors.some((f) => f.level < floor.level && f.rooms.length)) return null;
  const set = (on) => change((p, fl) => { const r = fl.rooms.find((x) => x.id === room.id); if (r) setRoomVoid(fl, r, on, stoneHome(home) ? 'balustrade' : 'rail'); }, { tidy: false });
  return (
    <label className="mb-2 flex items-center gap-2 text-xs" style={style} title="No floor here: the room below goes up through it, and a railing goes round it where it meets the other rooms on this floor">
      <input type="checkbox" checked={!!room.void} onChange={(e) => set(e.target.checked)} />
      <ArrowDownToLine className="h-3.5 w-3.5" /> Open to below (gallery or balcony)
    </label>
  );
}