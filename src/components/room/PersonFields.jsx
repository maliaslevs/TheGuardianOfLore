import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Armchair, PersonStanding, Undo2 } from 'lucide-react';
import PosePanel from '@/components/character/panels/PosePanel';
import { nameOf } from '@/lib/room/decor';
import { appearanceOf, trimPose } from '@/lib/room/decor/person';

// One of your characters in the room: what they sit on, and how they stand. Their lore card keeps its own pose.
//   small, field: how the panel's buttons and lists look · say(words) · stir: changes when they have arrived
export default function PersonFields({ it, decor, small, field, say, stir }) {
  const [dots, setDots] = useState(false), [open, setOpen] = useState(false), [part, setPart] = useState(null), a = useMemo(() => appearanceOf(it), [it, stir]), man = decor.man(it.i), stiff = man?.stiff || null, rig = !!man?.rig();
  const now = useRef({}); now.current = { a, it, part, free: a?.free };
  const set = (patch) => {
    const { a: was, it: me } = now.current, ps = trimPose({ ...was, ...patch }); if ('pose' in patch && me.sat && decor.has(me.sat) && decor.sit(me.i, me.sat, ps)) return; decor.edit(me.i, { ps }, `ps:${me.i}`);
  };
  useEffect(() => (dots && rig ? decor.posing(it.i, { options: () => ({ on: true, joint: now.current.part, free: now.current.free }), onPick: (id) => { setPart(id); setOpen(true); }, onPose: (pose) => decor.posed(it.i, pose) }) : undefined), [dots, rig, it.i, decor]);
  if (!a) return null;
  const seats = decor.seats(it.i), on = it.sat && decor.has(it.sat) ? it.sat : '';
  const sit = (id) => { if (!id) { decor.stand(it.i); return; } if (!decor.sit(it.i, id)) say(`${nameOf(it)} can’t sit there.`); };
  return (
    <div className="space-y-2">
      {stiff ? <p className="opacity-80">“{stiff.name}” isn’t shaped like a person with joints the app knows, so it can be moved and turned but not posed.</p> : !rig ? <p className="opacity-80">On their way…</p> : <>
        <label className="block"><span className="flex items-center gap-1.5"><Armchair className="h-3.5 w-3.5 opacity-70" /> Sits or lies on</span>
          <select value={on} onChange={(e) => sit(e.target.value)} className={`${field} mt-1`}>
            <option value="">{seats.length ? 'Nothing' : 'Nothing (there is no seat or bed here)'}</option>
            {seats.map((s) => <option key={s.it.i} value={s.it.i}>{nameOf(s.it)}{s.it.i === on ? '' : ` · ${s.d.toFixed(1)} m away`}</option>)}
          </select></label>
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" className={`${small} ${dots ? 'bg-white/20 font-bold' : ''}`} aria-pressed={dots} onClick={() => setDots(!dots)} title="Dots on the hands, feet, head and hips, to pull them where you want them"><PersonStanding className="h-3.5 w-3.5" /> Pose by hand</button>
          <button type="button" className={small} disabled={!it.ps || !!on} onClick={() => decor.edit(it.i, { ps: undefined }, `ps0:${it.i}`)} title="Stand the way they do on their lore card"><Undo2 className="h-3.5 w-3.5" /> As on their card</button>
        </div>
        {dots && <p className="opacity-80">Pull a dot to move that part. Click one, then drag a coloured ring to turn the joint. Drag anywhere else to look around.</p>}
        <button type="button" className={`${small} w-full`} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide the poses' : 'Choose a pose'}</button>
        {open && <div className="dark rounded-lg border border-border bg-background p-2.5 text-foreground"><PosePanel a={a} set={set} part={part} setPart={setPart} body={null} /></div>}
      </>}
    </div>
  );
}
