import React, { useMemo, useRef, useState } from 'react';
import { Armchair, Paintbrush } from 'lucide-react';
import DecorPanel from '@/components/room/DecorPanel';
import PaintPanel from '@/components/room/PaintPanel';
import { EditTabs } from '@/components/room/EditHead';
import usePeople from '@/hooks/usePeople';
import { nameOf } from '@/lib/room/decor';

const NONE = [], TABS = [['decorate', 'Furnish', Armchair, 'Put furniture, plants, pictures and your own 3D models down here'], ['paint', 'Paint', Paintbrush, 'Change the colour, pattern and shine of what you put down']];
const dark = { background: 'rgba(8,14,24,0.93)', color: '#fff', border: '1px solid rgba(255,255,255,0.16)' };

// Decorating the land while walking about on the 3D map: the same two panels as in the rooms.
//   o: see useOutdoorDecor
export default function OutdoorDecor({ o, home }) {
  const [edit, setEdit] = useState('decorate'), [first, setFirst] = useState(null), [piece, setPiece] = useState(null), [surface, setSurface] = useState(null), moved = useRef(false), [people] = usePeople(true);
  const logs = useRef({ decor: { past: { current: [] }, future: { current: [] }, items: null }, paint: { past: [], future: [] } }).current, design = useMemo(() => o.design(o.skin), [o.design, o.skin]), { room, decor } = o.open;
  const go = (tab, id = null) => { setFirst(id); setPiece(null); setSurface(null); setEdit(tab); };
  const furnish = (list, paint) => { if (!o.save(list, paint)) return false; if (paint) logs.paint.past.length = logs.paint.future.length = 0; return true; };
  return (
    <>
      <EditTabs.Provider value={{ title: 'Decorate this spot', list: TABS, at: edit, moved, go: (id) => { moved.current = true; go(id); } }}>
        {edit === 'paint' ? <PaintPanel spot="spot" log={logs.paint} surfaces={room.surfaces} skin={o.skin} first={first} onSave={(all) => o.save(o.items, all)} onOver={setSurface} onClose={o.stop} style={dark} />
          : <DecorPanel spot="spot" decor={decor} items={o.items} skin={o.skin} design={design} theme={o.theme} sections={NONE} docs={NONE} people={people} home={home} first={first} onPaint={(id) => go('paint', id)} onBanner={null} others={NONE} onSave={furnish} onOver={setPiece} log={logs.decor} onClose={o.stop} style={dark} />}
      </EditTabs.Provider>
      <p className="pointer-events-none absolute bottom-6 left-4 right-[22rem] z-20 mx-auto w-fit rounded-2xl px-4 py-2 text-center text-xs max-sm:hidden" style={dark}>{edit === 'paint' ? (surface ? `${surface.label} · click to paint it` : 'Click something you put down to paint it · drag to look around') : piece ? `${nameOf(piece)} · drag to move it, scroll while dragging to turn it` : 'Click a piece to choose it, then drag it · drag anywhere else to look around · W A S D walks'}</p>
    </>
  );
}
