import React from 'react';
import PlanetaryDateInput from '@/components/lore/PlanetaryDateInput';

// When the place of a pin was founded and when it fell, and the eras that puts it in.
//   dates: see pinDates · span: see placeSpan · onDates({ founded } or { fell }) · onEras({ from, until }) · onEra(id): look at that era
export default function PinDates({ dates, span, timeline, eraId, worldId, resolve, card, onDates, onEras, onEra }) {
  const eras = timeline.sorted, muted = { color: 'hsl(var(--muted-foreground))' }, small = 'text-xs font-medium uppercase tracking-wider';
  const ctx = resolve(worldId), there = (id) => (id ? timeline.existsIn(span.from, span.until, id) : !(span.from && timeline.index(span.from) >= 0));
  const all = [{ id: '', name: 'Base map' }, ...eras], shown = all.filter((e) => there(e.id));
  const pick = (value, onChange, none, label) => (
    <select aria-label={label} value={timeline.index(value) >= 0 ? value : ''} onChange={(e) => onChange(e.target.value)} className="mt-1 h-9 w-full rounded-md border px-2 text-sm" style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))', background: 'hsl(var(--background))' }}>
      <option value="">{none}</option>{eras.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
    </select>
  );
  const end = (title, key, era) => (
    <div role="group" aria-label={title}>
      <p className={small} style={muted}>{title}</p>
      <div className="mt-1 flex"><PlanetaryDateInput value={dates[key]} onChange={(v) => onDates({ [key]: v })} calendar={ctx.calendar} worldId={worldId} eras={ctx.eras} resolve={resolve} /></div>
      {!dates[key] && eras.length > 0 && era}
    </div>
  );
  return (
    <section aria-label="When it existed" className="space-y-3 rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))' }}>
      {end('Founding date', 'founded', pick(dates.fromEra, (v) => onEras({ from: v, until: dates.untilEra }), 'No date? Choose an era: always there', 'Founded in the era'))}
      {end('Fall date', 'fell', pick(dates.untilEra, (v) => onEras({ from: dates.fromEra, until: v }), 'No date? Gone from era: still there', 'Gone from the era'))}
      {eras.length === 0 ? <p className="text-xs" style={muted}>Add eras in the Timeline to see this place come and go through history.</p> : <div aria-live="polite">
        <p className={small} style={muted}>Appears in</p>
        {span.wrong && <p className="mt-1 text-xs" style={{ color: 'hsl(var(--destructive))' }}>It falls before it is founded. Until you change one of them, its fall doesn’t count.</p>}
          <div className="mt-1 flex flex-wrap gap-1">
            {shown.map((e) => <button key={e.id} type="button" aria-pressed={e.id === eraId} onClick={() => onEra(e.id)} title={`Show the map in ${e.id ? e.name : 'the Base map'}`} className="rounded-full border px-2 py-0.5 text-xs" style={e.id === eraId ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'hsl(var(--primary))' } : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>{e.name}</button>)}
          </div>
          {!there(eraId) && <p className="mt-1.5 text-xs" style={{ color: 'hsl(var(--foreground))' }}>It is not on the map you are looking at now. Choose one of these to see it.</p>}
      </div>}
      <p className="text-[11px]" style={muted}>{card ? 'These are the dates on its lore card. ' : ''}A place shows from the era it was founded in through the era it fell in.</p>
    </section>
  );
}
