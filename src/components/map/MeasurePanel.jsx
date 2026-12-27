import React, { useEffect, useState } from 'react';
import { Check, Mountain, MountainSnow, Pentagon, Ruler, Trash2, Undo2, X } from 'lucide-react';
import { dockStyle } from '@/components/map/MapDock';
import { formatArea, formatDistance, polygonAreaKm2 } from '@/lib/mapScale';
import { PEAK_KM, formatHeight, heightKm, heightUnit, heightValue } from '@/lib/climb';
import { rulerLength, rulerText } from '@/lib/rulers';

const muted = { color: 'hsl(var(--muted-foreground))' }, line = { borderColor: 'hsl(var(--border))' }, on = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' };
const WAYS = [['line', 'Distance', Ruler, 'Click from point to point. Double-click or press Enter to finish.'], ['climb', 'Climb', MountainSnow, 'Click from point to point to measure along the ground, up and down every slope. Double-click or press Enter to finish.'], ['area', 'Area', Pentagon, 'Click around an area. Click the first point again, or press Enter, to finish.'], ['land', 'Landmass', Mountain, 'Click any land to measure all of it: its area, coastline, length and width.']];
const Row = ({ label, children }) => <div className="flex justify-between gap-3"><dt style={muted}>{label}</dt><dd className="text-right font-semibold tabular-nums">{children}</dd></div>;

// How high the planet’s highest mountain can be: every climb is worked out from it.
function PeakHeight({ km, units, onSave }) {
  const [v, setV] = useState(''); useEffect(() => { setV(String(heightValue(km, units))); }, [km, units]);
  const save = () => { const n = Number(v); if (!(n > 0)) { setV(String(heightValue(km, units))); return; } if (Math.round(n) !== heightValue(km, units)) onSave(Math.min(1000, heightKm(n, units))); };
  return (
    <div className="border-t pt-2" style={line}>
      <label className="flex items-center gap-2"><span className="mr-auto">Tallest possible mountain</span><input type="number" min="1" value={v} disabled={!onSave} onChange={(e) => setV(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} className="h-8 w-24 rounded-md border px-2 text-right tabular-nums" style={{ ...line, background: 'hsl(var(--background))' }} /> {heightUnit(units)}</label>
      <p className="mt-1" style={muted}>For the whole planet: how high land raised as far as it goes would stand. {Math.abs(km - PEAK_KM) < 0.001 ? 'Now as high as Everest.' : onSave && <button onClick={() => onSave(PEAK_KM)} className="underline">Back to Everest’s height</button>}</p>
    </div>
  );
}

// The Measure tool’s panel, on the flat map and the 3D map alike (see useMeasure).
export default function MeasurePanel({ measure: m, kmPerUnit, units, peakKm = PEAK_KM, onPeak, onClose, className = '' }) {
  const far = (pts) => formatDistance(rulerLength(pts) * kmPerUnit, units), btn = 'flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-40', way = WAYS.find(([id]) => id === m.how), l = m.live, land = m.land && m.land !== 'sea' ? m.land : null;
  return (
    <div role="dialog" aria-label="Measure" className={`absolute inset-x-2 z-20 max-h-[38vh] space-y-3 md:max-h-[62vh] overflow-y-auto rounded-xl p-3 text-xs md:inset-x-auto md:left-4 md:w-[22rem] ${className}`} style={dockStyle}>
      <div className="flex items-center"><h2 className="mr-auto text-sm font-bold">Measure</h2><button onClick={onClose} aria-label="Close" className="rounded p-1.5 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button></div>
      <div role="group" aria-label="What to measure" className="flex flex-wrap gap-1 rounded-lg p-1" style={{ background: "hsl(var(--muted))" }}>{WAYS.map(([id, label, Icon]) => <button key={id} aria-pressed={m.how === id} onClick={() => m.setHow(id)} className="flex h-8 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 font-medium" style={m.how === id ? on : muted}><Icon className="h-3.5 w-3.5" /> {label}</button>)}</div>
      <p style={muted}>{way[3]}</p>
      <div aria-live="polite">
        {m.how === 'line' && l.length > 1 && <dl className="space-y-1"><Row label="Distance">{far(l)}</Row>{l.length > 2 && <Row label="Last stretch">{far(l.slice(-2))}</Row>}</dl>}
        {m.climbing && <dl className="space-y-1"><Row label="Along the ground">{formatDistance(m.climbing.over, units)}</Row><Row label="Straight across the map">{formatDistance(m.climbing.flat, units)}</Row><Row label="The slopes add">{formatDistance(m.climbing.over - m.climbing.flat, units)}</Row><Row label="Climb">↑ {formatHeight(m.climbing.up, units)}</Row><Row label="Descent">↓ {formatHeight(m.climbing.down, units)}</Row><Row label="Highest point">{formatHeight(m.climbing.high, units)}</Row></dl>}
        {m.how === 'area' && l.length > 2 && <dl className="space-y-1"><Row label="Area">{formatArea(polygonAreaKm2(l, kmPerUnit), units)}</Row><Row label="Way round it">{far([...l, l[0]])}</Row></dl>}
        {m.how === 'land' && m.land === 'sea' && <p className="font-medium">That is open water. Click on land.</p>}
        {land && <dl className="space-y-1"><Row label="Land area">{formatArea(land.area * kmPerUnit * kmPerUnit, units)}</Row><Row label="Coastline">{formatDistance(land.coast * kmPerUnit, units)}</Row><Row label="Length">{far(land.length)}</Row><Row label="Width">{far(land.width)}</Row>{land.cut && <p className="pt-1" style={muted}>This land runs off the edge of the map, so only the part shown here is counted.</p>}</dl>}
      </div>
      {m.how !== 'land' && m.pts.length > 0 && <div className="flex gap-2"><button onClick={m.step} className={btn} style={line} title="Take back the last point (Backspace)"><Undo2 className="h-3.5 w-3.5" /> Back a point</button><button onClick={m.keep} disabled={m.pts.length < (m.how === 'area' ? 3 : 2)} className={btn} style={line}><Check className="h-3.5 w-3.5" /> Finish</button></div>}
      {m.how === 'climb' && <PeakHeight km={peakKm} units={units} onSave={onPeak} />}
      {land && <div className="flex gap-2"><button onClick={m.keepLand} className={btn} style={line} title="Leave its length and width on the map"><Check className="h-3.5 w-3.5" /> Keep the lines</button><button onClick={m.clear} className={btn} style={line}><X className="h-3.5 w-3.5" /> Clear</button></div>}
      {m.rulers.length > 0 && (
        <div className="border-t pt-2" style={line}>
          <div className="mb-1 flex items-center"><h3 className="mr-auto font-semibold">On this map</h3><button onClick={m.removeAll} className="rounded px-1.5 py-1 hover:bg-[hsl(var(--muted))]" style={muted}>Delete all</button></div>
          <ul className="space-y-0.5">{m.rulers.map((r) => { const text = rulerText(r, kmPerUnit, units), Icon = r.closed ? Pentagon : r.climb ? MountainSnow : Ruler; return <li key={r.id} className="flex items-center gap-2"><Icon className="h-3.5 w-3.5 shrink-0 opacity-60" /><span className="mr-auto tabular-nums">{text}</span><button onClick={() => m.remove(r.id)} aria-label={`Delete ${text}`} title="Delete" className="rounded p-1.5 hover:bg-[hsl(var(--muted))]"><Trash2 className="h-3.5 w-3.5" /></button></li>; })}</ul>
        </div>
      )}
    </div>
  );
}
