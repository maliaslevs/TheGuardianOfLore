import React, { useEffect, useRef, useState } from 'react';
import FencePicker from '@/components/map/FencePicker';
import { NO_RAIL } from '@/lib/stairs';

const UP = { up: true };

// The railing of a flight of stairs, chosen like a fence: its kind, height and colour.
//   value: the railing's style (empty = the stairs' own) · onChange(rl): undefined goes back to their own · dark: in a 3D room
//   bare: they come without one, but going down they have one round the opening · down: they do go down · stage: it is a raised floor's (whether it has one is chosen there)
export default function StairRailFields({ value, onChange, dark = false, bare = false, down = false, stage = false, className = '' }) {
  const [draft, setDraft] = useState(null), now = useRef(null);
  useEffect(() => { now.current = null; setDraft(null); }, [value]);
  const live = (patch) => { now.current = { ...now.current, ...patch }; setDraft(now.current); };
  const commit = () => { const p = now.current; if (!p) return; now.current = null; const next = Object.fromEntries(Object.entries({ ...(none ? null : value), ...p }).filter(([, v]) => v !== undefined)); onChange(next); };
  const none = value?.fence === NO_RAIL, plain = !value || none, border = dark ? 'border-white/20 hover:bg-white/10' : 'hover:bg-[hsl(var(--muted))]', on = { outline: `2px solid ${dark ? '#fff' : 'hsl(var(--primary))'}` };
  const ways = bare && !down ? [[plain, 'No railing', undefined]] : [[!value, 'The usual one', undefined], ...(stage ? [] : [[none, 'No railing', { fence: NO_RAIL }]])];
  return (
    <div className={className}>
      <h3 className="mb-1 font-bold">Railing</h3>
      <div role="group" aria-label="Railing" className="mb-1.5 flex gap-1.5">{ways.map(([is, label, rl]) => <button key={label} type="button" aria-pressed={is} onClick={() => !is && onChange(rl)} className={`flex-1 rounded-md border px-2 py-1 ${border}`} style={is ? on : undefined}>{label}</button>)}</div>
      <FencePicker dark={dark} colour at={UP} unset={plain && !draft} value={none ? { ...draft } : { ...value, ...draft }} onLive={live} onCommit={commit} />
      {plain && <p className="mt-1 opacity-70">{none && 'There is nothing at the edges now. '}Pick a kind of fence to have it as the railing. Its height and colour can be changed then.</p>}
    </div>
  );
}