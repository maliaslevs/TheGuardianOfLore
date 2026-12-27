import React, { lazy, Suspense, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, Clock, FastForward, Leaf, Moon, Pause, Play, Power, Sun, Sunrise, Sunset } from 'lucide-react';
import NumberBox from '@/components/NumberBox';
import { useClockNow } from '@/hooks/useWorldClock';
import { LOOKS } from '@/lib/seasons';
import { PACES, timeWords } from '@/lib/worldClock';
import YearRing from './YearRing';

const CalendarEditor = lazy(() => import('@/components/PlanetaryCalendarEditor'));
const line = { borderColor: 'hsl(var(--border))' }, quiet = { color: 'hsl(var(--muted-foreground))' }, field = { background: 'hsl(var(--background))', ...line }, main = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' };
const Btn = ({ icon: Icon, children, ...rest }) => <button type="button" {...rest} className="flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 font-medium hover:bg-[hsl(var(--muted))] disabled:opacity-45" style={line}><Icon className="h-3.5 w-3.5 shrink-0" />{children}</button>;
export const Tick = ({ on, onChange, children, disabled }) => <label className={`flex items-center gap-2 py-0.5 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}><input type="checkbox" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /> {children}</label>;

// All there is to say and set about a planet's clock.
//   world, clock, calendar, reload: see useWorldClock · children: switches of the view it stands in
export default function ClockPanel({ world, clock, calendar, reload, children }) {
  const now = useClockNow(clock, 250), [editing, setEditing] = useState(false), name = world?.name || 'This planet', { year } = clock, { state } = clock, moves = clock.canJump, dated = !!now?.date;
  const editor = editing && createPortal(<Suspense fallback={null}><CalendarEditor worldId={world.id} universeId={world.universe_id} existingCalendar={calendar || undefined} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); reload(); }} /></Suspense>, document.body);
  const adrift = !!world?.adrift, seasons = adrift || calendar === undefined ? null : !calendar ? <p style={quiet}>{name} has no calendar yet, so the clock can only tell the time. With one, it has dates and seasons too. <button type="button" onClick={() => setEditing(true)} className="font-semibold underline" style={{ color: 'hsl(var(--primary))' }}>Make its calendar</button></p>
    : !year.any ? <p style={quiet}>The months of this calendar have no seasons yet. <button type="button" onClick={() => setEditing(true)} className="font-semibold underline" style={{ color: 'hsl(var(--primary))' }}>Set its seasons</button></p> : null;
  if (!now) return (
    <div className="space-y-3">
      <p className="text-sm font-semibold">A clock for {name}</p>
      <p style={quiet}>{adrift ? 'Day and night pass here: the light comes in from one side and goes round to the other. Time only passes while you are here.' : 'Days pass here as they do in its calendar. The sun rises and sets, and the land changes with the seasons you gave it. Time only passes while you are on this planet.'}</p>
      {seasons}
      <button type="button" onClick={() => clock.start()} className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold" style={main}><Clock className="h-4 w-4" /> Start the clock</button>{editor}
    </div>
  );
  const month = dated && year.months[now.date.month - 1], still = state.held && !state.follow, L = Math.max(1, Math.round(now.lit * 100)), a = Math.round(now.sun.rise * 100);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        {dated && <YearRing year={year} now={now} onDay={moves ? (d) => clock.toYearDay(d) : null} />}
        <div className="min-w-0 flex-1">
          {!dated && <p className="text-2xl font-bold tabular-nums">{now.time}</p>}
          <p className="text-sm font-semibold leading-snug [overflow-wrap:anywhere]">{now.when}</p>
          {now.season ? <><p className="mt-1.5 flex items-center gap-1.5 text-sm"><span className="h-3 w-3 shrink-0 rounded-full border" style={{ background: now.season.color, ...line }} />{now.season.name}</p><p className="mt-0.5" style={quiet}>{now.left === 1 ? 'Its last day' : `${now.left.toLocaleString('en-US')} days left`}{now.next?.season ? `, then ${now.next.season.name}` : ''}</p></> : dated && year.any && <p className="mt-1.5" style={quiet}>No season</p>}
          {dated && <p className="mt-1.5" style={quiet}>Light from {timeWords(now.sun.rise * year.hours)} to {timeWords(now.sun.set * year.hours)}</p>}
        </div>
      </div>
      {seasons}
      <label className="block"><span className="flex justify-between"><span>Time of day</span><span className="tabular-nums" style={quiet}>{now.time}{year.hours !== 24 ? ` of ${timeWords(year.hours)}` : ''}</span></span>
        <input type="range" min="0" max="0.999" step="0.002" value={now.share} disabled={!moves} onChange={(e) => clock.toShare(Number(e.target.value))} aria-valuetext={now.time} className="mt-1 h-2 w-full appearance-none rounded-full" style={{ background: `linear-gradient(90deg, #16213f, #16213f ${a - 3}%, #e9a06b ${a}%, #8ec1e6 ${a + 6}%, #8ec1e6 ${a + L - 6}%, #e9a06b ${a + L}%, #16213f ${a + L + 3}%, #16213f)`, accentColor: 'hsl(var(--primary))' }} /></label>
      {dated && <label className="block"><span className="flex justify-between"><span>Day of the year</span><span className="tabular-nums" style={quiet}>{now.day + 1} of {year.days}</span></span>
        <input type="range" min="0" max={year.days - 1} step="1" value={now.day} disabled={!moves} onChange={(e) => clock.toYearDay(Number(e.target.value))} aria-valuetext={now.when} className="mt-1 w-full" style={{ accentColor: 'hsl(var(--primary))' }} /></label>}
      {dated && <div className="flex gap-1.5">
        <NumberBox aria-label="Day" min={1} max={month.days} value={now.date.day} disabled={!moves} onChange={(d) => clock.toDate(now.date.year, now.date.month, Math.round(d))} className="h-8 w-14 px-2 text-xs" />
        <select aria-label="Month" value={now.date.month} disabled={!moves} onChange={(e) => { const m = Number(e.target.value); clock.toDate(now.date.year, m, Math.min(now.date.day, year.months[m - 1].days)); }} className="h-8 min-w-0 flex-1 rounded-md border px-1.5" style={field}>{year.months.map((m, i) => <option key={i} value={i + 1}>{m.name}</option>)}</select>
        <NumberBox aria-label="Year" value={now.date.year} disabled={!moves} onChange={(y) => clock.toDate(Math.round(y), now.date.month, now.date.day)} className={`h-8 px-2 text-xs ${Math.abs(now.date.year) > 99999 ? 'w-32' : 'w-20'}`} title={now.date.year.toLocaleString('en-US')} />
      </div>}
      {year.any && <div className="flex flex-wrap gap-1.5" role="group" aria-label="Go to a season">{year.runs.map((r) => r.season && <button type="button" key={r.start} disabled={!moves} onClick={() => clock.toRun(r)} title={LOOKS[r.season.look].name} aria-pressed={now.run === r} className="flex items-center gap-1.5 rounded-full border px-2 py-0.5 hover:bg-[hsl(var(--muted))] disabled:opacity-45" style={{ ...line, fontWeight: now.run === r ? 700 : 400 }}><span className="h-2.5 w-2.5 rounded-full" style={{ background: r.season.color }} />{r.season.name}</button>)}</div>}
      <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Go to a time of day">
        <Btn icon={Sunrise} disabled={!moves} onClick={() => clock.toSunrise()}>Sunrise</Btn><Btn icon={Sun} disabled={!moves} onClick={() => clock.toNoon()}>Noon</Btn>
        <Btn icon={Sunset} disabled={!moves} onClick={() => clock.toSunset()}>Sunset</Btn><Btn icon={Moon} disabled={!moves} onClick={() => clock.toNight()}>Night</Btn>
        <Btn icon={still ? Play : Pause} disabled={state.follow} onClick={() => clock.set({ held: !state.held })}>{still ? 'Go on' : 'Pause'}</Btn>
        <Btn icon={FastForward} disabled={!moves} aria-pressed={clock.watching} title="From now until this time tomorrow, in under a minute" onClick={() => clock.watchDay()}>{clock.watching ? 'Stop here' : 'Watch a day'}</Btn>
      </div>
      <label className="flex items-center gap-2"><span className="shrink-0">Speed</span><select value={String(state.pace)} disabled={state.follow} onChange={(e) => clock.set({ pace: e.target.value === 'real' ? 'real' : Number(e.target.value), held: false })} className="h-8 min-w-0 flex-1 rounded-md border px-1.5 disabled:opacity-45" style={field}>{PACES.map(([p, label]) => <option key={p} value={String(p)}>{label}</option>)}</select></label>
      <div className="border-t pt-2" style={line}>
        {children}
        {year.any && <Tick on={state.fields} onChange={(fields) => clock.set({ fields })}><span className="flex items-center gap-1.5">Fields grow with the seasons <Leaf className="h-3 w-3" /></span></Tick>}
        {!adrift && <Tick on={state.follow} onChange={(follow) => clock.set({ follow })}>Follow the universe’s star date</Tick>}
        {state.follow && <p className="pl-5" style={quiet}>It keeps the universe’s own time, day and night, also while you are away.</p>}
      </div>
      <div className="flex items-center justify-between gap-2 border-t pt-2" style={line}>
        {!adrift && <button type="button" onClick={() => setEditing(true)} className="flex items-center gap-1.5 font-medium underline-offset-2 hover:underline"><CalendarDays className="h-3.5 w-3.5" /> {calendar ? 'Calendar and seasons' : 'Make a calendar'}</button>}
        <button type="button" onClick={() => clock.stop()} className="flex items-center gap-1.5 underline-offset-2 hover:underline" style={quiet}><Power className="h-3.5 w-3.5" /> Turn off</button>
      </div>
      {!clock.kept && <p style={quiet}>The clock is kept on this device for now. Once the app is published in Base44 it is kept with the planet.</p>}{editor}
    </div>
  );
}
