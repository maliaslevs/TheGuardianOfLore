import React, { useEffect, useMemo, useRef, useState } from 'react';
import EditHead, { EDIT_DOCK } from '@/components/room/EditHead';
import { ClipboardPaste, Copy, CopyPlus, Scissors, Sparkles, Trash2 } from 'lucide-react';
import DoorColours from '@/components/map/DoorColours';
import { canLink } from '@/lib/doorLinks';
import useCopied from '@/hooks/useCopied';
import { copiedName, packOpening, pasteKey, setCopied, unpackOpening } from '@/lib/pasteboard';
import Catalogue from '@/components/map/Catalogue';
import usePicks from '@/hooks/usePicks';
import { OPENING_SECTIONS } from '@/lib/catalogue';
import useModelShelf from '@/hooks/useModelShelf';
import { openId, shelve } from '@/lib/models/shelf';
import OpeningIcon from '@/components/map/OpeningIcon';
import MetreSlider from '@/components/room/MetreSlider';
import { OPENING_GROUPS, OPENING_KINDS, isDoor, isWindow, openingBase, newSeed, openingHeights, openingKind } from '@/lib/floorplan';
import { createOpeningTool } from '@/lib/room/openingTool';

const field = 'mt-1 w-full rounded-md border border-white/20 bg-slate-900 px-2 py-1.5 text-white';
const small = 'flex items-center justify-center gap-1 rounded-md border border-white/20 px-2 py-1.5 hover:bg-white/10';
const metres = (v) => `${v.toFixed(2).replace(/0$/, '')} m`;
const WITH_WIDTHS = OPENING_SECTIONS.map((q) => ({ ...q, parts: q.parts.map(([g, l]) => [g, l.map((k) => ({ ...k, sub: metres(k.width) }))]) })); // with how wide each is

// The doors, archways and windows of a floorplan's room: click a wall to put one
// in, drag one along its wall, or choose one to change it. It is the plan's own,
// so it changes on the 2D plan too.
//   home: the kind of building · kind, onKind: what a click puts in · copy: or one to put in again · opening: the chosen one · M: metres in a square · H: how high the room is
//   leads: where the chosen one is linked to · act: { link, choose, place, move, update(patch), copying(copy or null), remove, undo, redo } · steps: [can undo, can redo] · say: a message
export default function OpeningsPanel({ room, home, kind, onKind, copy, opening, leads, M, H, act, steps, say, onSay, onClose, style }) {
  const tool = useRef(null), now = useRef(null), [over, setOver] = useState(null); const pasteable = useCopied(); now.current = { kind, copy, opening, act, onSay, onClose };
  const again = () => { const c = tool.current?.copy(now.current.opening?.id); if (c) now.current.act.copying(c); };
  const hand = { // copying and pasting, here or in another room (see lib/pasteboard.js)
    copy: (cut) => { const o = now.current.opening, c = tool.current?.copy(o?.id); if (!c) { onSay('Click a door or window first, then copy it.'); return; } setCopied(packOpening(c, M)); if (cut === true) act.remove(); onSay(`${openingKind(o.kind).label} ${cut === true ? 'cut' : 'copied'}. Paste it here, in another room or on a floorplan (⌘V or Ctrl V).${o.tp ? ' The copy won’t lead anywhere until you link it.' : ''}`); },
    cut: () => hand.copy(true),
    paste: () => { if (!pasteable) onSay('Nothing copied yet. Click a door or window, then Copy.'); else if (pasteable.kind !== 'opening') onSay(`You last copied furniture (${copiedName(pasteable)}). Open Decorate to paste it.`); else act.copying(unpackOpening(pasteable, M)); },
  }; now.current.hand = hand;
  useEffect(() => {
    const call = (k) => (...a) => now.current.act[k](...a);
    tool.current = createOpeningTool({ room, get: () => ({ kind: now.current.kind, copy: now.current.copy, pick: now.current.opening?.id }), on: { over: setOver, choose: call('choose'), place: call('place'), move: call('move'), remove: call('remove'), copy: again, full: () => now.current.onSay('There is no space for that here. Try a longer piece of wall, or something narrower.') } });
    const key = (e) => { if (e.defaultPrevented || e.target?.closest?.('[role="dialog"], textarea, input:not([type="range"])')) return; const does = pasteKey(e); if (does) { e.preventDefault(); now.current.hand[does](); return; } if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); now.current.act[e.shiftKey ? 'redo' : 'undo'](); } else if (e.key === 'Escape') { if (now.current.copy) now.current.act.copying(null); else now.current.onClose(); } };
    window.addEventListener('keydown', key); return () => { window.removeEventListener('keydown', key); tool.current.stop(); };
  }, [room]);
  useEffect(() => { tool.current?.chosen(); }, [opening?.id]);

  const o = opening, tall = Math.min(1.7, H / 2.8), [lo, hi] = o ? openingHeights(o, tall) : [0, 0], win = o && isWindow(o.kind), top = Math.max(0.6, H - 0.22);
  const picks = usePicks('openings'), { shelf } = useModelShelf(), offered = useMemo(() => shelve(WITH_WIDTHS, shelf, { idOf: (k) => openId(k.id) }), [shelf]);
  const kinds = OPENING_GROUPS.map((g) => [g, OPENING_KINDS.filter((k) => k.group === g)]);
  return (
    <section aria-label="Doors and windows" className={EDIT_DOCK} style={style}>
      <EditHead steps={steps} undo={act.undo} redo={act.redo} onClose={onClose} />
      <p aria-live="polite" className="px-3 pb-2 opacity-90">{say || (over === 'full' ? 'No space for that here.' : over === 'free' && !copy ? `Click to put in: ${openingKind(kind).label.toLowerCase()}` : over && over !== 'free' ? `${openingKind(over.kind).label} · click to choose it, or drag it ${isWindow(over.kind) ? 'anywhere on' : 'along'} the wall` : copy ? `Click a wall to put in another ${openingKind(copy.o.kind).label.toLowerCase()}, just as big. Esc to stop.` : 'Click a wall to put one in; a window goes at the height you click. It appears on the 2D floorplan too.')}{copy && <> <button className="underline" onClick={() => act.copying(null)}>Stop</button></>}</p>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
        {o && (
          <div className="space-y-3 rounded-lg border border-white/20 p-2.5">
            <label className="block">Chosen<select value={openingKind(o.kind).key} onChange={(e) => act.update({ kind: e.target.value, lo: undefined, hi: undefined })} className={field}>{kinds.map(([g, l]) => <optgroup key={g} label={g}>{l.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}</optgroup>)}</select></label>
            <MetreSlider label="Width" value={o.width * M} min={0.3} max={Math.max(5, o.width * M)} step={0.05} say={metres} onChange={(v) => act.update({ width: v / M })} />
            {win && <MetreSlider label="Bottom" value={lo} min={0} max={Math.max(0.2, hi - 0.2)} step={0.05} say={metres} onChange={(v) => act.update({ lo: v, hi })} />}
            {win && top - (hi - lo) > 0.05 && <MetreSlider label="How high up" value={Math.min(lo, top - (hi - lo))} min={0} max={top - (hi - lo)} step={0.05} say={metres} onChange={(v) => act.update({ lo: v, hi: v + hi - lo })} />}
            <MetreSlider label={win ? 'Top' : 'Height'} value={Math.min(hi, top)} min={win ? lo + 0.2 : 0.6} max={top} step={0.05} say={metres} onChange={(v) => act.update(win ? { lo, hi: v } : { hi: v })} />
            {(o.lo != null || o.hi != null) && <button className="underline opacity-80 hover:opacity-100" onClick={() => act.update({ lo: undefined, hi: undefined })}>Usual height</button>}
            {isDoor(o.kind) && openingBase(o.kind) === 'door' && <button className={`${small} w-full`} onClick={() => act.update({ flip: (o.flip || 0) ^ 2 })}>Hinge on the other side</button>}
            {openingKind(o.kind).form === 'cave' && <button className={`${small} w-full`} onClick={() => act.update({ sd: newSeed() })}>Another shape</button>}
            {canLink(o) && <button className={`${small} w-full`} onClick={act.link} title="To a door in another building, on another planet or in a pocket dimension"><Sparkles className="h-3.5 w-3.5" /> {leads ? `Leads to ${leads.n}` : 'Link to another door…'}</button>}
            <DoorColours key={o.id} opening={o} update={act.update} />
            <div className="grid grid-cols-2 gap-1.5">
              <button className={small} onClick={hand.copy} title="Copy it, to paste here, in another room or on a floorplan (⌘C or Ctrl C)"><Copy className="h-3.5 w-3.5" /> Copy</button>
              <button className={small} onClick={hand.cut} title="Take it out here, to paste it somewhere else (⌘X or Ctrl X)"><Scissors className="h-3.5 w-3.5" /> Cut</button>
              <button className={small} onClick={again} title="Copy it with its size, then click the walls where the copies should go (⌘D)"><CopyPlus className="h-3.5 w-3.5" /> Duplicate</button>
              <button className={small} onClick={act.remove}><Trash2 className="h-3.5 w-3.5" /> Take it out</button>
            </div>
          </div>)}
        {pasteable?.kind === 'opening' && <button className={`${small} w-full`} onClick={hand.paste} title="Then click the walls where it should go (⌘V or Ctrl V)"><ClipboardPaste className="h-3.5 w-3.5" /> Paste {copiedName(pasteable)}</button>}
        <Catalogue dark name="kinds" sections={offered} picks={picks} value={copy?.o.kind || kind} onPick={(k) => onKind(k.id)} placeholder="Search doors and windows…" cols="grid-cols-2" picture={(k) => <OpeningIcon kind={k.id} w={104} h={96} home={home} />} />
      </div>
    </section>
  );
}
