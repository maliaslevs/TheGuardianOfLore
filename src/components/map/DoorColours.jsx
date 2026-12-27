import React, { useEffect, useRef, useState } from 'react';
import { openingBase } from '@/lib/floorplan';
import { DOOR_PAINT, doorHue } from '@/lib/doors';

const SWATCHES = ['#6d4426', '#3b2a1e', '#a9713f', '#efe9dc', '#8b2f2b', '#2f5d43', '#2d4a73', '#d9a83b', '#5b3a6e', '#23252a'];

// One colour: ready-made ones, or any other. A colour being dragged about in the
// picker is passed on when it rests, since the room is built again from it.
function Hue({ label, value, usual, onChange }) {
  const [seen, setSeen] = useState(null), wait = useRef(0), send = useRef(onChange); send.current = onChange;
  useEffect(() => () => clearTimeout(wait.current), []);
  const drag = (v) => { setSeen(v); clearTimeout(wait.current); wait.current = setTimeout(() => { setSeen(null); send.current(v); }, 250); };
  return (
    <div role="group" aria-label={label}>
      <div className="mb-1 flex items-center justify-between gap-2"><span>{label}</span>
        <span className="flex items-center gap-1.5">{value ? <button type="button" className="underline opacity-80 hover:opacity-100" onClick={() => onChange(undefined)}>Usual colour</button> : <span className="opacity-60">usual colour</span>}
          <input type="color" aria-label={`${label}: any colour`} value={seen || value || usual} onChange={(e) => drag(e.target.value)} className="h-6 w-9 cursor-pointer rounded border border-current/20 bg-transparent" /></span></div>
      <div className="flex flex-wrap gap-1">{SWATCHES.map((c) => <button key={c} type="button" title={c} aria-label={`${label} ${c}`} aria-pressed={value === c} onClick={() => onChange(c)} className="h-5 w-5 rounded-full border" style={{ background: c, borderColor: value === c ? 'currentColor' : 'rgba(128,128,128,0.45)', boxShadow: value === c ? '0 0 0 1.5px currentColor' : 'none' }} />)}</div>
    </div>
  );
}

// The colours of a door, gate or archway, on the plan and in its room alike.
export default function DoorColours({ opening, update }) {
  const base = openingBase(opening.kind); if (!['door', 'double', 'gate', 'arch'].includes(base)) return null;
  return (
    <div className="space-y-2.5">
      {base !== 'arch' && base !== 'gate' && <Hue label="Door colour" value={doorHue(opening, 'door')} usual={DOOR_PAINT.door[1]} onChange={(c) => update({ c })} />}
      {base !== 'arch' && <Hue label="Metal colour" value={doorHue(opening, 'iron')} usual={DOOR_PAINT.iron[1]} onChange={(mc) => update({ mc })} />}
      <Hue label="Frame colour" value={doorHue(opening, 'frame')} usual="#8b7b61" onChange={(fc) => update({ fc })} />
    </div>
  );
}
