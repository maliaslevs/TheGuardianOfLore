import React, { useState } from 'react';
import { Castle, Check, Crown, Spline, Undo2 } from 'lucide-react';
import { BORDER_KINDS, LEAST_M, MOST_M, kindFor } from '@/lib/placeBorders';
import { KIND_WORD } from '@/lib/landscape/places3d';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-40', main = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// Draw a border round buildings to make a hamlet, town or city of them, or round a stretch of land to make a kingdom of it.
//   ring: { pts, closed, realm (a kingdom's) } being drawn, or null · across: its width in metres · houses: how many buildings are inside
export default function BorderPanel({ ring, across = 0, houses = 0, metric = true, onStart, onRealm, onBack, onClose, onAgain, onCancel, onMake }) {
  const realm = !!ring?.realm, [name, setName] = useState(''), [picked, setPicked] = useState(null), [busy, setBusy] = useState(false), kind = realm ? 'kingdom' : picked || kindFor(across, houses);
  const size = (m) => (m >= 2000 ? `${(metric ? m / 1000 : m / 1609.34).toFixed(m < 20000 ? 1 : 0)} ${metric ? 'km' : 'mi'}` : metric ? `${Math.round(m)} m` : `${Math.round(m / 0.3048).toLocaleString()} ft`), wide = !realm && across > MOST_M, tiny = across < LEAST_M;
  if (!ring) return (
    <div className="space-y-2">
      <p style={muted}>Draw a line round some buildings, or round empty land. What is inside becomes a hamlet, town or city with a map of its own, and every building stays where it stands.</p>
      <button onClick={onStart} className={`${btn} w-full`} style={main}><Spline className="h-3.5 w-3.5" /> Draw a border</button>
      {onRealm && <><button onClick={onRealm} className={`${btn} w-full`} style={line}><Crown className="h-3.5 w-3.5" /> Draw a kingdom’s border</button>
      <p style={muted}>A kingdom’s border is drawn from high up, round land of any size. The hills, rivers and paint inside become its own map, and the towns in it are shown there too.</p></>}
      <p style={muted}>Or use Select, then Select several, choose the buildings, and make a town of them there.</p>
    </div>);
  const said = <p role="status" style={wide ? { color: 'hsl(var(--destructive))' } : muted}>{ring.pts.length > 1 ? `${size(across)} across` : 'No corners yet'}{ring.pts.length > 2 ? ` · ${houses} ${realm ? 'place' : 'building'}${houses === 1 ? '' : 's'} inside` : ''}{wide ? `. A town’s border can be up to ${size(MOST_M)} across. For more, draw a kingdom’s.` : ''}</p>;
  if (!ring.closed) return (
    <div className="space-y-2">
      <p>Click round the edge, corner by corner. Click the first corner again, or press Enter, to close it.</p><p style={muted}>{realm ? 'The view can still be turned and moved while you draw.' : 'From high up, the first click takes you down there.'}</p>{said}
      <div className="flex gap-1.5 [&>*]:flex-1"><button onClick={onBack} disabled={!ring.pts.length} className={btn} style={line}><Undo2 className="h-3.5 w-3.5" /> Last corner</button><button onClick={onClose} disabled={ring.pts.length < 3} className={btn} style={main}><Check className="h-3.5 w-3.5" /> Close it</button></div>
      <button onClick={onCancel} className={`${btn} w-full`} style={line}>Cancel</button>
    </div>);
  const go = async (e) => { e.preventDefault(); if (!name.trim() || wide || tiny || busy) return; setBusy(true); await onMake({ name: name.trim(), kind }); setBusy(false); };
  return (
    <form onSubmit={go} className="space-y-2">
      {said}{tiny && <p style={{ color: 'hsl(var(--destructive))' }}>That is too small. Draw it at least {size(LEAST_M)} across.</p>}
      <label className="block">Name<input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={realm ? 'e.g. The Reach' : 'e.g. Willowmere'} className="mt-1 h-8 w-full rounded-md border bg-transparent px-2" style={line} /></label>
      {!realm && <div role="group" aria-label="Kind of place" className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>{BORDER_KINDS.map((k) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setPicked(k)} className="h-7 flex-1 rounded-md font-medium" style={kind === k ? main : muted}>{cap(KIND_WORD[k])}</button>)}</div>}
      <button type="submit" disabled={!name.trim() || wide || tiny || busy} className={`${btn} w-full`} style={main}><Castle className="h-3.5 w-3.5" /> {busy ? 'Making it…' : `Make this ${kind}`}</button>
      <div className="flex gap-1.5 [&>*]:flex-1"><button type="button" onClick={onAgain} className={btn} style={line}>Draw it again</button><button type="button" onClick={onCancel} className={btn} style={line}>Cancel</button></div>
    </form>);
}
