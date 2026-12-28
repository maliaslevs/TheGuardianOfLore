import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, Hourglass, Link2, Search, Undo2, Unlink, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import BackLink from '@/components/BackLink';
import LoadingTale from '@/components/LoadingTale';
import LoreLibrarian from '@/components/LoreLibrarian';
import MomentInput from '@/components/MomentInput';
import NumberBox from '@/components/NumberBox';
import { useAIEnabled } from '@/lib/aiSettings';
import { planWords, rateWords, tieWords } from '@/lib/ai/librarianTime';
import { usePageLabel } from '@/lib/navHistory';
import { useTheme } from '@/lib/ThemeContext';
import { longName, planTie, saySpan } from '@/lib/worldTime';
import { dropTie, loadTimes, saveTie } from '@/lib/worldTimeStore';

const line = { borderColor: 'hsl(var(--border))' }, muted = { color: 'hsl(var(--muted-foreground))' }, front = { color: 'hsl(var(--foreground))' };
const box = { ...line, background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' };

// Every place as a choice, under the universe it is in
function PlaceSelect({ times, value, onChange, label, not }) {
  return (
    <select aria-label={label} value={value || ''} onChange={(e) => onChange(e.target.value)} className="h-9 max-w-full rounded-md border px-2 text-sm" style={box}>
      {!value && <option value="">Choose a planet or universe…</option>}
      {times.places.filter((p) => p.kind === 'universe').map((u) => (
        <optgroup key={u.id} label={u.name}>
          {times.places.filter((p) => p.universe.id === u.id && p.id !== not && !times.isAlias(p.id)).map((p) => <option key={p.id} value={p.id}>{p.kind === 'universe' ? `${p.name} (the whole universe)` : p.name}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

// Ties the time of one place to another's. start: { place, to }
export function TieEditor({ times, start, onSaved, onClose }) {
  const first = times.get(start.place)?.tie;
  const [place, setPlace] = useState(start.place || ''), [to, setTo] = useState((first && times.get(first.to)?.id) || start.to || '');
  const [years, setYears] = useState(first?.years ?? 100), [per, setPer] = useState(first?.per ?? 1);
  const [meet, setMeet] = useState(null), [busy, setBusy] = useState(false), [error, setError] = useState(''); // meet: { here, there }, or null for today
  const pick = (set) => (id) => { set(id); setMeet(null); setError(''); };
  const plan = useMemo(() => { if (!place || !to) return {}; try { return { ok: planTie(times, { place, to, years, per, ...meet }) }; } catch (err) { return { stop: err.message }; } }, [times, place, to, years, per, meet]);
  const save = async () => {
    setBusy(true); setError('');
    try { const done = await saveTie(plan.ok); await onSaved(done, plan.ok); } catch (err) { console.error(err); setError(err?.message || 'That could not be saved. Please try again.'); setBusy(false); }
  };
  return (
    <section data-tie-editor className="mb-6 rounded-2xl border p-5" style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold"><Link2 className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} /> Tie the time of two worlds</h2>
        <button onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        For every <NumberBox aria-label="Years there" value={per} onChange={setPer} step="any" className="h-9 w-24" /> {per === 1 ? 'year' : 'years'} on <PlaceSelect times={times} value={to} onChange={pick(setTo)} label="Compared with" not={place} />
        <ArrowRight className="h-4 w-4 opacity-50" />
        <NumberBox aria-label="Years here" value={years} onChange={setYears} step="any" className="h-9 w-28" /> {years === 1 ? 'year passes' : 'years pass'} on <PlaceSelect times={times} value={place} onChange={pick(setPlace)} label="Planet or universe to set" not={to} />
      </div>
      {place && to && (
        <div className="mt-4 text-sm">
          <label className="flex items-center gap-2"><input type="radio" name="meet" checked={!meet} onChange={() => setMeet(null)} className="accent-[hsl(var(--primary))]" /> From today on. No date changes now.</label>
          <label className="mt-1 flex items-center gap-2"><input type="radio" name="meet" checked={!!meet} onChange={() => setMeet({ here: times.now(place), there: times.now(to) })} className="accent-[hsl(var(--primary))]" /> Two dates that fall together</label>
          {meet && (
            <div className="ml-6 mt-2 grid gap-2 sm:grid-cols-[auto_1fr] sm:items-center">
              <span style={muted}>When it is, on {longName(times.get(to), times)}</span><MomentInput times={times} id={to} value={meet.there} onChange={(there) => setMeet({ ...meet, there })} label="Date there" />
              <span style={muted}>it is, on {longName(times.get(place), times)}</span><MomentInput times={times} id={place} value={meet.here} onChange={(here) => setMeet({ ...meet, here })} label="Date here" />
            </div>
          )}
        </div>
      )}
      {plan.ok && <div data-plan className="mt-4 space-y-1 rounded-lg px-3 py-2 text-sm" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>{planWords(plan.ok).map((w) => <p key={w}>{w}</p>)}</div>}
      {(plan.stop || error) && <p role="alert" className="mt-3 text-sm" style={{ color: 'hsl(var(--destructive))' }}>{error || plan.stop}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>Cancel</Button>
        <Button onClick={save} disabled={busy || !plan.ok}>{busy ? 'Saving…' : 'Tie them'}</Button>
      </div>
    </section>
  );
}

// Time across worlds: one moment, seen from every planet of every universe.
export default function TimeAcross() {
  usePageLabel('Time across worlds');
  const [params, setParams] = useSearchParams(), { setThemeName, theme } = useTheme(), { toast } = useToast(), aiEnabled = useAIEnabled();
  const [times, setTimes] = useState(null), [failed, setFailed] = useState(false), [when, setWhen] = useState(null), [years, setYears] = useState(1); // when: a moment, or null for now
  const [tying, setTying] = useState(null), [all, setAll] = useState(false), [find, setFind] = useState(''), [, tick] = useState(0);
  const load = useCallback(async () => { try { setTimes(await loadTimes()); setFailed(false); } catch (err) { console.error(err); setFailed(true); } }, []);
  useEffect(() => { setThemeName('cosmic'); load(); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => { if (!when && document.visibilityState !== 'hidden') tick((n) => n + 1); }, 2000); return () => clearInterval(t); }, [when]);

  // to begin with: the place in the address, else Earth, else a planet with a calendar of its own
  const from = useMemo(() => { if (!times) return null; const real = times.places.filter((p) => p.kind === 'world' && !times.isAlias(p.id)); return times.get(params.get('place')) || real.find((p) => p.name === 'Earth' && p.yearFrom === 'calendar') || real.find((p) => p.name === 'Earth') || real.find((p) => p.yearFrom === 'calendar') || times.places[0] || null; }, [times, params]);
  const choose = (id) => { setWhen(null); setParams({ place: id }, { replace: true }); };
  const undo = async (done) => { try { await done.undo(); await load(); toast({ title: 'Undone' }); } catch (err) { console.error(err); toast({ title: 'Nothing was undone', description: err?.message, variant: 'destructive' }); } };
  const told = async (done, title) => { await load(); toast({ title, action: <button onClick={() => undo(done)} className="flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-xs" style={line}><Undo2 className="h-3 w-3" /> Undo</button> }); };
  const untie = async (p) => { try { await told(await dropTie(times, p.id), `${p.name} keeps its own time again`); } catch (err) { console.error(err); toast({ title: 'That didn’t work', description: err?.message, variant: 'destructive' }); } };

  const rows = (u) => {
    const l = times.places.filter((p) => p.universe.id === u.id && !times.isAlias(p.id)), q = find.trim().toLowerCase();
    if (q) return { list: l.filter((p) => p.name.toLowerCase().includes(q) || u.name.toLowerCase().includes(q)), more: 0 };
    const main = l.filter((p) => all || l.length <= 8 || p.kind === 'universe' || p.tie || p.yearFrom === 'calendar' || p.id === from.id); return { list: main, more: l.length - main.length };
  };
  // how long ago (or how long until) the two dates met, on both
  const since = (p, there) => {
    const q = times.get(p.tie.to), other = q && there && times.convert(p.id, there, q.id); if (!other) return '';
    const n = times.yearsBetween(p.id, there, p.tie.here), k = times.yearsBetween(q.id, other, p.tie.there); return ` ${n < 0 ? 'Until then' : 'Since then'}: ${saySpan(p, n)} here, ${saySpan(q, k)} there.`;
  };
  const at = from && (when || times.now(from.id)), hidden = times ? times.places.filter((p) => p.kind === 'universe').reduce((n, u) => n + rows(u).more, 0) : 0;

  return (
    <div className="min-h-screen" style={{ background: theme.bgGradient || 'hsl(var(--background))' }}>
      <div className="mx-auto max-w-5xl px-6 py-12">
        <div className="mb-6"><BackLink fallback="/multiverse" fallbackLabel="Multiverse" className="text-sm hover:opacity-70" /></div>
        <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-[1_1_20rem]">
            <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-4xl" style={front}><Hourglass className="h-9 w-9 shrink-0" style={{ color: theme.accent }} /> Time across worlds</h1>
            <p className="mt-2 text-lg" style={muted}>What day it is on every planet of every universe, and how fast time passes there. Tie two worlds together, and the years are kept for you from then on.</p>
          </div>
          {times && from && <div className="flex flex-wrap gap-2">
            {aiEnabled && <LoreLibrarian key={from.universe.id} universeId={from.universe.id} buttonLabel="Ask the Librarian" onEntryPulled={load} />}
            <Button onClick={() => setTying({ to: from.id })} className="gap-2"><Link2 className="h-4 w-4" /> Tie two worlds</Button>
          </div>}
        </header>

        {failed ? <p role="alert" style={front}>Your worlds could not be read. <button onClick={load} className="underline">Try again</button></p>
          : !times ? <div className="flex justify-center py-32"><LoadingTale /></div>
          : !from ? <p style={muted}>There are no universes yet. Create one first, or start from our own universe on the home page.</p> : (<>
            {tying && <TieEditor key={`${tying.place}-${tying.to}`} times={times} start={tying} onClose={() => setTying(null)} onSaved={async (done, plan) => { setTying(null); await told(done, `${longName(plan.place, plan.times)} now follows ${longName(plan.to, plan.times)}`); }} />}

            <section className="mb-6 rounded-2xl border p-5 text-sm" style={{ ...line, background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}>
              <div className="flex flex-wrap items-center gap-2">
                Seen from <PlaceSelect times={times} value={from.id} onChange={choose} label="Seen from" />
                <span>when it is</span>
                <select aria-label="Which moment" value={when ? 'date' : 'now'} onChange={(e) => setWhen(e.target.value === 'now' ? null : times.now(from.id))} className="h-9 rounded-md border px-2 text-sm" style={box}><option value="now">now</option><option value="date">another date</option></select>
                {when && <MomentInput times={times} id={from.id} value={when} onChange={setWhen} label="Date" />}
              </div>
              <p data-now className="mt-3 text-2xl font-bold" style={{ color: 'hsl(var(--primary))' }}>{times.say(from.id, at)}</p>
              {from.tie && <p className="mt-1" style={muted}>{tieWords(times, from)}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2" style={muted}>In <NumberBox aria-label="Years to compare" value={years} onChange={setYears} min={0} step="any" className="h-9 w-24" /> {years === 1 ? 'year' : 'years'} there, this much time passes elsewhere:</div>
            </section>

            <div className="mb-3 flex flex-wrap items-center gap-3">
              <div className="relative w-64"><Search className="absolute left-2.5 top-2.5 h-4 w-4 opacity-50" /><Input aria-label="Find a planet or universe" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find a planet or universe" className="pl-8" /></div>
              {(hidden > 0 || all) && !find && <button onClick={() => setAll(!all)} className="text-sm underline" style={muted}>{all ? 'Show fewer bodies' : `Show ${hidden} more ${hidden === 1 ? 'body' : 'bodies'} (moons, stars and planets without a calendar)`}</button>}
            </div>

            {times.places.filter((p) => p.kind === 'universe').map((u) => {
              const { list } = rows(u); if (!list.length) return null;
              return (
                <section key={u.id} className="mb-5 overflow-hidden rounded-2xl border" style={{ ...line, background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}>
                  <h2 className="border-b px-5 py-3 font-bold" style={{ ...line, background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>{u.name}</h2>
                  <ul>
                    {list.map((p) => {
                      const there = times.convert(from.id, at, p.id), n = times.years(from.id, p.id, years), self = p.id === from.id;
                      return (
                        <li key={p.id} data-place={p.name} className="grid gap-x-4 gap-y-1 border-b px-5 py-3 text-sm last:border-b-0 sm:grid-cols-[1fr_1.5fr_0.8fr_9.5rem] sm:items-center" style={line}>
                          <span className="font-medium">{p.kind === 'universe' ? 'The whole universe' : p.name}</span>
                          <span>{there ? times.say(p.id, there) : 'Can’t be said: time stands still on one of the two'}</span>
                          <span style={muted} title={self ? undefined : rateWords(times, from, p)}>{self ? 'Seen from here' : n === null ? '' : n === 0 ? 'Time stands still' : saySpan(p, n)}</span>
                          <span className="flex justify-end gap-1">
                            <button onClick={() => { setTying({ place: p.id, to: self ? '' : from.id }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="flex items-center gap-1 rounded-md px-2 py-1 text-xs hover:bg-[hsl(var(--muted))]" aria-label={`${p.tie ? 'Change' : 'Set'} the time of ${p.name}`}><Link2 className="h-3 w-3" /> {p.tie ? 'Change' : 'Tie'}</button>
                            {p.tie && <button onClick={() => untie(p)} className="flex items-center gap-1 rounded-md px-2 py-1 text-xs hover:bg-[hsl(var(--muted))]" aria-label={`Untie ${p.name}`}><Unlink className="h-3 w-3" /> Untie</button>}
                          </span>
                          {p.tie && !self && <span className="text-xs sm:col-span-4" style={muted}>Tied: {tieWords(times, p)}{since(p, there)}</span>}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </>)}
      </div>
    </div>
  );
}
