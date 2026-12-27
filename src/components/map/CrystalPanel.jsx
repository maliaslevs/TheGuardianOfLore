import React, { useState } from 'react';
import { Footprints, Move, Pencil, Search, X } from 'lucide-react';
import { dockStyle } from '@/components/map/MapDock';
import CrystalGlyph from '@/components/map/CrystalGlyph';

const line = { borderColor: 'hsl(var(--border))' }, muted = { color: 'hsl(var(--muted-foreground))' };
const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))]';

// A teleportation crystal in use: choose where to go.
//   places: [{ id, name, note, color, map }] every other crystal (map: the name of the map it is on, if another)
export default function CrystalPanel({ name, color, places, walking, onGo, onColour, onWalk, onMove, onEdit, onClose }) {
  const [q, setQ] = useState(''), shown = places.filter((p) => `${p.name} ${p.map || ''}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div role="dialog" aria-label={`Teleportation crystal: ${name}`} className={`absolute inset-x-2 bottom-24 z-30 flex max-h-[46vh] flex-col gap-3 rounded-xl p-3 text-xs md:inset-x-auto md:bottom-auto md:w-72 ${walking ? 'md:left-1/2 md:top-1/2 md:max-h-[70%] md:-translate-x-1/2 md:-translate-y-1/2' : 'md:left-4 md:top-16 md:max-h-[calc(100%-11rem)]'}`} style={dockStyle}>
      <div className="flex items-start gap-2.5"><CrystalGlyph size={26} color={color} /><div className="min-w-0 flex-1"><h2 className="truncate text-sm font-bold">{name}</h2><p style={muted}>Teleportation crystal</p></div><button onClick={onClose} aria-label="Close" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button></div>
      {(onWalk || onMove || onEdit) && <div className="flex gap-1.5 [&>*]:flex-1">
        {onWalk && <button onClick={onWalk} className={btn} style={line}><Footprints className="h-3.5 w-3.5" /> Walk here</button>}
        {onMove && <button onClick={onMove} className={btn} style={line}><Move className="h-3.5 w-3.5" /> Move</button>}
        {onEdit && <button onClick={onEdit} className={btn} style={line} title="Its name, colour and lore card, or remove it"><Pencil className="h-3.5 w-3.5" /> Edit</button>}
      </div>}
      {!walking && onColour && <label className="flex items-center justify-between">Colour<input type="color" value={color} onChange={(e) => onColour(e.target.value)} className="h-7 w-10 cursor-pointer rounded border bg-transparent" style={line} /></label>}
      <h3 className="font-semibold">Teleport to</h3>
      {places.length > 7 && <label className="flex h-8 items-center gap-2 rounded-md border px-2" style={line}><Search className="h-3.5 w-3.5" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a place…" aria-label="Find a place" className="w-full bg-transparent outline-none" /></label>}
      {!places.length && <p style={muted}>There are no other crystals yet. Click a place on the map and choose “Crystal” to put one beside it.</p>}
      <ul className="min-h-0 space-y-0.5 overflow-y-auto">{shown.map((p) => <li key={p.id}><button onClick={() => onGo(p)} className="flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left hover:bg-[hsl(var(--muted))]"><CrystalGlyph size={18} color={p.color} /><span className="min-w-0 flex-1"><b className="block truncate">{p.name}</b><span style={muted}>{[p.map && `on ${p.map}`, p.note].filter(Boolean).join(' · ')}</span></span></button></li>)}</ul>
    </div>
  );
}
