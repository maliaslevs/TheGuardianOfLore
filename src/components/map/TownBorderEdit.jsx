import React from 'react';
import { Check, Pencil, Spline, Undo2, X } from 'lucide-react';
import { LEAST_M, MOST_M } from '@/lib/placeBorders';
import { WallFields } from '@/components/town/TownBorderPanel';
import { dockStyle } from '@/components/map/MapDock';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' };
const btn = 'flex h-8 items-center justify-center gap-1.5 rounded-md border px-2 font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-40', main = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' };

// The border of a town that stands on the 3D map, being drawn or changed there (see Map3D).
//   ring: { pts, closed, past } · across: its width in metres, at the town's own size · joining: buildings on the land inside it · outside: buildings of the town beyond it
export default function TownBorderEdit({ name, word, ring, doc, across, joining, outside, metric, busy, chosen, changed, onWall, onRound, onAgain, onBack, onClose, onUndo, onRemove, onCancel, onSave }) {
  const size = (m) => (m >= 2000 ? `${(metric ? m / 1000 : m / 1609.34).toFixed(1)} ${metric ? 'km' : 'mi'}` : metric ? `${Math.round(m)} m` : `${Math.round(m / 0.3048).toLocaleString()} ft`), wide = across > MOST_M, tiny = across < LEAST_M, few = (n, w) => `${n === 1 ? `One ${w}` : `${n} ${w}s`}`, bad = { color: 'hsl(var(--destructive))' };
  return (
    <div role="dialog" aria-label={`Border of ${name}`} className="absolute inset-x-2 bottom-24 z-20 max-h-[42vh] space-y-3 overflow-y-auto rounded-xl p-3 text-xs md:inset-x-auto md:bottom-auto md:left-4 md:top-16 md:max-h-[calc(100%-11rem)] md:w-72" style={dockStyle}>
      <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">Border of {name}</p><p role="status" style={wide ? bad : muted}>{ring.pts.length > 1 ? `${size(across)} across` : 'No corners yet'}{wide ? `. It can be up to ${size(MOST_M)} across.` : ''}</p></div><button onClick={onCancel} disabled={busy} title="Leave it as it was" aria-label="Leave the border as it was" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button></div>
      {!ring.closed ? <>
        <p>Click round the edge of the {word}, corner by corner. Click the first corner again, or press Enter, to close it.</p>
        <div className="flex gap-1.5 [&>*]:flex-1"><button onClick={onBack} disabled={!ring.pts.length} className={btn} style={line}><Undo2 className="h-3.5 w-3.5" /> Last corner</button><button onClick={onClose} disabled={ring.pts.length < 3} className={btn} style={main}><Check className="h-3.5 w-3.5" /> Close it</button></div>
      </> : <>
        <p style={muted}>Drag a corner to move it, or a small dot to add one. Right-click a corner to take it away.</p>
        {tiny && <p style={bad}>That is too small. Make it at least {size(LEAST_M)} across.</p>}
        {joining > 0 && <p>{few(joining, 'building')} on the land {joining === 1 ? 'stands' : 'stand'} inside it and will belong to {name}.</p>}
        {outside > 0 && <p>{few(outside, 'building')} of {name} {outside === 1 ? 'stands' : 'stand'} beyond it. {outside === 1 ? 'It stays' : 'They stay'} part of the {word}.</p>}
        <div className="flex gap-1.5 [&>*]:flex-1"><button onClick={onUndo} disabled={!ring.past?.length || busy} className={btn} style={line} title="Undo (⌘Z)"><Undo2 className="h-3.5 w-3.5" /> Undo</button><button onClick={onRemove} disabled={chosen === null || ring.pts.length < 4 || busy} className={btn} style={line}>Remove corner</button></div>
        <WallFields doc={doc} metric={metric} onWall={onWall} /><p style={muted}>A wall is built along the line once you press Done.</p>
      </>}
      <div className="flex gap-1.5 [&>*]:flex-1"><button onClick={onRound} disabled={busy} className={btn} style={line} title="One that goes round everything in it"><Spline className="h-3.5 w-3.5" /> Fit it round</button><button onClick={onAgain} disabled={busy} className={btn} style={line}><Pencil className="h-3.5 w-3.5" /> Draw it anew</button></div>
      <div className="flex gap-1.5 [&>*]:flex-1"><button onClick={onCancel} disabled={busy} className={btn} style={line}>Cancel</button>{ring.closed && <button onClick={onSave} disabled={busy || wide || tiny || !changed} className={btn} style={main}><Check className="h-3.5 w-3.5" /> {busy ? 'Saving…' : 'Done'}</button>}</div>
    </div>);
}
