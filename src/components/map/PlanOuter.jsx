import React, { useEffect, useRef, useState } from 'react';
import OuterShape from '@/components/map/OuterShape';
import { serializePlan } from '@/lib/floorplan';
import { parseOuter } from '@/lib/landscape/outerShape';

// The outside of a building, set in the floorplan maker: kept with the floorplan, so it
// looks the same wherever it stands. A slider being dragged is one change, not many.
export default function PlanOuter({ plan, type, onChange }) {
  const [draft, setDraft] = useState(null), timer = useRef(0), latest = useRef(onChange), [open, setOpen] = useState(!!plan.outer), waiting = useRef(null); latest.current = onChange;
  const send = () => { clearTimeout(timer.current); const w = waiting.current; waiting.current = null; if (w) latest.current(w.v); setDraft(null); };
  const sendNow = useRef(send); sendNow.current = send; useEffect(() => () => sendNow.current(), []);
  const set = (v) => { waiting.current = { v }; setDraft({ v }); clearTimeout(timer.current); timer.current = setTimeout(() => sendNow.current(), 450); };
  const value = draft ? draft.v : parseOuter(plan.outer);
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="mb-2 text-xs">
      <summary className="cursor-pointer py-1 font-medium">Outside of the building</summary>
      {open && <div className="pt-1"><OuterShape value={value} onChange={set} map={() => ({ canvas_data: serializePlan(plan), building_type: type })} mapKey={plan} metric={plan.unit_label === 'm'} /></div>}
    </details>
  );
}
