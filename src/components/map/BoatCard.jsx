import React, { useState } from 'react';
import { DoorOpen, LayoutGrid, MousePointer2, X } from 'lucide-react';
import { INSIDES, boatLabel, insideOf, lower, usualInside } from '@/lib/boats';
import { SHIP_SIZES } from '@/lib/shipPlans';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' }, field = { ...line, background: 'hsl(var(--popover))' };
const btn = 'flex h-8 w-full items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-40', main = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' };
const OWN = 'own', MAP = 'map:';

// Into a boat, and what is inside it. kind: which boat · own: it has decks of its own as it stands · inside: the floorplan that is inside it by now, or null
//   plans: the planet's floorplans · onGo(choice): { inside: true } | { own: true } | { map } | { key, size } → goes aboard · onOpen(map): its floorplan
export function Aboard({ kind, own = false, inside, plans, waiting = false, onGo, onOpen }) {
  const [pick, setPick] = useState(() => (own ? OWN : usualInside(kind))), [size, setSize] = useState(1), [other, setOther] = useState(false), [busy, setBusy] = useState(false);
  const what = insideOf(pick), choosing = !inside || other, go = async () => { setBusy(true); try { await onGo(!choosing ? { inside: true } : pick === OWN ? { own: true } : pick.startsWith(MAP) ? { map: plans.find((m) => m.id === pick.slice(MAP.length)) } : { key: pick, size: what.sized ? size : 1 }); } finally { setBusy(false); } };
  return (
    <div className="space-y-2">
      <button type="button" disabled={busy || waiting} onClick={go} className={btn} style={main}><DoorOpen className="h-3.5 w-3.5" /> {busy ? (choosing ? 'Making it ready…' : 'Going aboard…') : 'Go aboard'}</button>
      {inside && <p>Inside: <b>{inside.name}</b></p>}
      {choosing && <>
        <label className="block">What is inside it
          <select value={pick} onChange={(e) => setPick(e.target.value)} className="mt-1 h-8 w-full rounded-md border px-2" style={field}>
            {own && <option value={OWN}>Its own decks, as large as it looks</option>}
            {INSIDES.map(([g, l]) => <optgroup key={g} label={g}>{l.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</optgroup>)}
            {plans.length > 0 && <optgroup label="Your floorplans">{plans.map((m) => <option key={m.id} value={MAP + m.id}>{m.name}</option>)}</optgroup>}
          </select></label>
        {what?.sized && <label className="block">How large
          <select value={size} onChange={(e) => setSize(Number(e.target.value))} className="mt-1 h-8 w-full rounded-md border px-2" style={field}>{SHIP_SIZES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
        <p style={muted}>{what ? `${what.about}. ` : ''}{pick === OWN ? 'It becomes a floorplan you can furnish.' : 'It can be far bigger than the boat: outside, nothing changes.'}</p>
      </>}
      {inside && <div className="flex gap-1.5">
        <button type="button" onClick={() => onOpen(inside)} className={btn} style={line}><LayoutGrid className="h-3.5 w-3.5" /> Floorplan</button>
        <button type="button" onClick={() => setOther((v) => !v)} aria-pressed={other} className={btn} style={line} title="The floorplan that was inside is kept in your list of maps">{other ? 'Keep this one' : 'Change'}</button>
      </div>}
    </div>
  );
}

// The card of a boat that belongs to something else: a dock, a town, a harbour
export default function BoatCard({ boat, at, onAt, onClose, style, className, ...rest }) {
  const name = boat.whole || boatLabel(boat.kind);
  return (
    <div role="dialog" aria-label={name} className={`${className} space-y-3`} style={style}>
      <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="truncate text-sm font-bold">{name}</h2>{at && !boat.whole && <p style={muted}>At {at}</p>}</div><button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button></div>
      <Aboard key={`${boat.id}~${boat.key}`} kind={boat.kind} {...rest} />
      {onAt && <button type="button" onClick={onAt} className={btn} style={line}><MousePointer2 className="h-3.5 w-3.5" /> Choose {boat.whole ? `the ${lower(name)} itself` : at || 'what it belongs to'}</button>}
    </div>
  );
}
