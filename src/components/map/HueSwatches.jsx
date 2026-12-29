import React, { useState } from 'react';
import { itemDef } from '@/lib/floorplanItems';
import { PART_KEYS, PARTS, TOWN_BOATS, boatsAmong } from '@/lib/landscape/parts';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
// The colours a building has, to choose from: only those that change something on it.
//   seen: { walls, roof: whether it has any, parts: the usual colours of the rest } (see partsOf in lib/landscape/buildings) · first: more to choose, before these
export const huesFor = (seen, { roofs = 'Roof', boat = false, first = [] } = {}) => [...first, ...(seen?.walls === false ? [] : [['wall', 'Walls']]), ...(seen?.roof === false ? [] : [['roof', roofs]]), ...PARTS.filter(([k]) => seen?.parts?.[k]).map(([k, label]) => [k, boat && k === 'trim' ? 'Hull' : label])];
const NONE = Object.fromEntries(['wall', 'roof', 'flag', ...PART_KEYS].map((k) => [k, '']));

//   of: what they are the colours of, for those who hear the page read out
export default function HueSwatches({ list, look, usual, onLook, of = '' }) {
  return (
    <>
      {list.map(([k, label]) => <label key={k} className="flex items-center gap-2">{label}<input type="color" aria-label={of ? `${of}: ${label}` : label} value={look[k] || usual[k]} onChange={(e) => onLook({ [k]: e.target.value })} className="h-7 w-10 cursor-pointer rounded border bg-transparent" style={line} /></label>)}
      {list.some(([k]) => look[k]) && <button type="button" onClick={() => { const { flag, ...rest } = NONE; onLook(list.some(([k]) => k === 'flag') ? { ...rest, flag } : rest); }} className="underline" style={muted}>Reset</button>}
    </>);
}

// The boats moored at a dock, or those of a town: each in colours of its own, or all of them at once.
//   seen, look, onLook: as above
export function BoatSwatches({ seen, look, onLook }) {
  const [at, setAt] = useState(''), boats = boatsAmong(seen?.parts), names = Object.keys(boats), one = boats[at] ? at : names.length === 1 ? names[0] : ''; if (!names.length) return null;
  const picked = one ? [one] : names, all = (of) => Object.assign({}, ...picked.map((b) => of[b] || {}).reverse()), town = names[0] === TOWN_BOATS, label = (b) => { const [, kind, n] = b.match(/^(.*?)(\d*)$/); return `${itemDef(kind).label}${n || boats[`${kind}2`] ? ` ${n || 1}` : ''}`; };
  const change = (patch) => { const next = { ...look.boats }; for (const b of picked) { const h = { ...next[b] }; for (const [k, c] of Object.entries(patch)) if (!c) delete h[k]; else if (boats[b][k]) h[k] = c; if (Object.keys(h).length) next[b] = h; else delete next[b]; } onLook({ boats: Object.keys(next).length ? next : '' }); };
  return (
    <div className="w-full space-y-2">
      {names.length > 1 ? <label className="block">Moored boats
        <select value={one} onChange={(e) => setAt(e.target.value)} className="mt-1 h-8 w-full truncate rounded-md border px-2" style={{ ...line, background: 'hsl(var(--popover))' }}>
          <option value="">All {names.length} boats</option>{names.map((b) => <option key={b} value={b}>{label(b)}</option>)}
        </select></label> : <p>{town ? 'Its boats' : `Moored: ${label(names[0])}`}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <HueSwatches of={town ? 'Its boats' : one ? label(one) : 'All boats'} list={huesFor({ walls: false, roof: false, parts: all(boats) }, { boat: true })} look={all(look.boats || {})} usual={all(boats)} onLook={change} />
      </div>
    </div>);
}
