import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, Sparkles, Loader2, ArrowLeft, ArrowRight, Check, CalendarSearch } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import PlanetaryDateInput from '@/components/lore/PlanetaryDateInput';
import useLoreDateContext from '@/hooks/useLoreDateContext';
import { makeLoreDate, parseLoreDate, formatLoreDate } from '@/lib/loreDates';
import { parseMonths, formatDate } from '@/lib/planetaryCalendar';
import { serializeSections } from '@/lib/longTextFields';
import { syncLoreTimelineEvent } from '@/lib/loreTimeline';
import { invokeLLM, contextBudget } from '@/lib/llm';
import { gatherKnowledge, buildContext } from '@/lib/loreKnowledge';
import { loadUniverseChronology } from '@/lib/storylines';

// The eight questions. Each answer becomes a field on the event's lore card.
const QUESTIONS = [
  { key: 'where', field: 'Why There', title: 'The Location', ask: 'Where did it happen, and why did that spot matter?', place: 'Place name' },
  { key: 'spark', field: 'The Spark', title: 'The Spark', ask: 'What single incident or long-simmering tension kicked it off?' },
  { key: 'sides', field: 'Key Sides', title: 'The Key Sides', ask: 'Who were the main factions, leaders, or forces involved?' },
  { key: 'factor', field: 'Magic / Tech Factor', title: 'The Magic/Tech Factor', ask: 'How did magic, creatures, or special technology shape what happened?' },
  { key: 'turn', field: 'Turning Point', title: 'The Turning Point', ask: 'What single moment, betrayal, or sacrifice decided the outcome?' },
  { key: 'fallout', field: 'Fallout', title: 'The Fallout', ask: 'Who won, who lost, and what permanently changed afterward (laws, borders, landscape)?' },
  { key: 'legacy', field: 'Legacy', title: 'The Legacy', ask: 'How is the event remembered (or misremembered) today?' },
];

const long = (text) => (text.trim() ? serializeSections([{ title: '', text: text.trim() }]) : '');

// A plain summary made only from the writer's own answers (used when AI is off,
// and as the starting text the Oracle's version replaces).
function plainSummary(name, placeName, a) {
  const first = [name || 'This event', placeName ? `took place at ${placeName}` : ''].filter(Boolean).join(' ');
  return [first ? `${first}.` : '', a.spark, a.turn, a.fallout].map((s) => (s || '').trim()).filter(Boolean)
    .map((s) => (/[.!?]$/.test(s) ? s : `${s}.`)).join(' ');
}

// "Lore Oracle: New Event". The writer answers eight questions about an event;
// the Oracle can suggest where it sits on the timeline (a date) and condense the
// answers into a summary, but never adds lore of its own. Saving makes an Event
// lore card and its timeline event, with the summary shown on the timeline.
export default function EventQuestionnaire({ world, calendar, eras = [], events = [], aiEnabled, initial = null, onClose, onCreated }) {
  const worldId = world.id;
  const universeId = world.universe_id;
  const dateCtx = useLoreDateContext(universeId, worldId);
  const [step, setStep] = useState('questions'); // questions | review | done
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [roughWhen, setRoughWhen] = useState(initial?.roughWhen || '');
  const [placeName, setPlaceName] = useState('');
  const [answers, setAnswers] = useState({});
  const [summary, setSummary] = useState('');
  const [busy, setBusy] = useState(''); // what the Oracle is doing
  const [placement, setPlacement] = useState(null); // the Oracle's suggestion
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);
  const set = (key, v) => setAnswers((p) => ({ ...p, [key]: v }));

  const months = parseMonths(calendar?.months);
  const eraName = (id) => eras.find((e) => e.id === id)?.name || '';
  // The planet's timeline as text for the Oracle: in order, each with its era-relative date.
  const timelineText = useMemo(() => {
    // In time order: by stardate where both have one, otherwise by era then date.
    const order = (ev) => [eras.findIndex((e) => e.id === ev.era_id), ev.year ?? 0, ev.month ?? 0, ev.day ?? 0];
    const cmp = (a, b) => {
      if (a.universal_stardate != null && b.universal_stardate != null) return a.universal_stardate - b.universal_stardate;
      const x = order(a), y = order(b);
      for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
      return 0;
    };
    return [...events]
      .sort(cmp)
      .map((ev) => `- ${ev.title}: year ${ev.year ?? '?'}, month ${ev.month ?? '?'}, day ${ev.day ?? '?'}${eraName(ev.era_id) ? ` of the era "${eraName(ev.era_id)}"` : ''}${ev.description ? ` — ${String(ev.description).slice(0, 200)}` : ''}`)
      .join('\n') || '(no events yet)';
  }, [events, eras]);

  const answersText = () => [
    `Name: ${name || '(not given)'}`,
    `When (the writer's words): ${roughWhen || '(not given)'}`,
    `Place: ${placeName || '(not given)'}`,
    ...QUESTIONS.map((q) => `${q.title}: ${(answers[q.key] || '').trim() || '(not answered)'}`),
  ].join('\n');

  // The Oracle places the event: a date that fits the writer's answers, their lore
  // and the existing timeline. It does not invent anything about the event itself.
  const askPlacement = async () => {
    setError(''); setPlacement(null); setBusy('Reading your lore and timeline…');
    try {
      const [kb, chrono] = await Promise.all([gatherKnowledge({ worldId, universeId }), loadUniverseChronology(universeId, worldId)]);
      const ctx = buildContext(kb, `${name} ${roughWhen} ${placeName} ${Object.values(answers).join(' ')}`, { budget: Math.min(await contextBudget(), 120000) });
      setBusy('Finding where it fits…');
      const prompt = `You are the Lore Oracle of The Guardian of Lore, a worldbuilding app. The writer is recording an event on the planet ${world.name} and wants to know where it belongs on the timeline.

Your only job is to choose a date for it. Never invent anything about the event itself (no new names, causes, outcomes or details) and do not describe it.

Use, in this order: what the writer says about when it happened; the people, places and events their answers mention and the dates those have in the timeline and library (an event can't happen before its causes or the birth of people in it, and must come before the things it caused); then the eras. If nothing gives a clue, say so and leave placed false.

Dates are written as year, month, day within an era: the year counts from the start of that era. ${months.length ? `The calendar's months (with days): ${months.map((m, i) => `${i + 1}. ${m.name} (${m.days})`).join(', ')}.` : 'There is no calendar; use month 1, day 1.'}
Eras, in order: ${eras.map((e) => e.name).join(', ') || '(none)'}.

=== THE PLANET'S TIMELINE, IN ORDER ===
${timelineText}

=== EVERY EVENT IN THE UNIVERSE ===
Other planets' events can be causes or consequences of this one; use them too, but give the date on ${world.name}'s calendar and eras.
${chrono.text}

=== THE WRITER'S ANSWERS ===
${answersText()}

${ctx.text}

Reply with JSON: placed (true if you could place it), year, month, day (whole numbers), era (one of the era names, or ""), after (the timeline event it comes just after, or ""), before (the timeline event it comes just before, or ""), reasoning (one or two sentences naming the lore you used), missing (if not placed or unsure: what the writer would need to decide).`;
      const res = await invokeLLM({
        prompt, model: 'claude_sonnet_4_6',
        response_json_schema: {
          type: 'object',
          properties: {
            placed: { type: 'boolean' }, year: { type: 'number' }, month: { type: 'number' }, day: { type: 'number' },
            era: { type: 'string' }, after: { type: 'string' }, before: { type: 'string' }, reasoning: { type: 'string' }, missing: { type: 'string' },
          },
        },
      });
      setPlacement(typeof res === 'object' && res ? res : { placed: false, missing: String(res || '') });
    } catch (err) {
      console.error(err);
      setError(err?.message || 'The Oracle could not be reached. Please try again.');
    }
    setBusy('');
  };

  const usePlacement = () => {
    const p = placement;
    const month = Math.min(Math.max(1, Math.round(p.month || 1)), months.length || 1);
    const day = Math.min(Math.max(1, Math.round(p.day || 1)), months[month - 1]?.days || 30);
    const era = eras.some((e) => e.name === p.era) ? p.era : '';
    setDate(makeLoreDate(Math.round(p.year || 0), month, day, era));
    setPlacement(null);
  };

  const goReview = () => {
    if (!summary.trim()) setSummary(plainSummary(name, placeName, answers));
    setStep('review');
  };

  // The Oracle condenses the writer's answers; it adds nothing that isn't in them.
  const summarize = async () => {
    setError(''); setBusy('Summarizing your answers…');
    try {
      const res = await invokeLLM({
        prompt: `Condense the writer's answers below into a short timeline summary of 2 to 4 sentences, written as plain history. Use only what the answers say: do not add names, places, causes, outcomes, dates or any other detail, and do not embellish. Leave out anything marked "(not answered)".\n\n${answersText()}\n\nReply with JSON: summary.`,
        model: 'claude_sonnet_4_6',
        response_json_schema: { type: 'object', properties: { summary: { type: 'string' } } },
      });
      const text = typeof res === 'object' ? res?.summary : res;
      if (text) setSummary(String(text).trim());
    } catch (err) {
      console.error(err);
      setError(err?.message || 'The Oracle could not be reached. Please try again.');
    }
    setBusy('');
  };

  const save = async () => {
    setError(''); setBusy('Making the event card…');
    try {
      const d = parseLoreDate(date);
      const fields = {
        Date: date || '',
        Period: '',
        Era: d?.era || '',
        Location: placeName.trim(),
        Summary: long(summary),
        ...Object.fromEntries(QUESTIONS.map((q) => [q.field, long(answers[q.key] || '')])),
        'Key Figures': '',
        Outcome: '',
      };
      if (roughWhen.trim() && !date) fields['When (rough)'] = roughWhen.trim();
      const title = name.trim() || 'Untitled event';
      const entry = await base44.entities.LoreEntry.create({
        world_id: worldId, universe_id: universeId, title, category: 'event', body: '',
        structured_fields: JSON.stringify(fields),
      });
      // Its timeline event (only when it has a date), with the summary as its description.
      if (d) {
        await syncLoreTimelineEvent({ entryId: entry.id, title, dateStr: date, kind: 'event', calendar, universeId, worldId });
        if (summary.trim()) {
          const [ev] = await base44.entities.TimelineEvent.filter({ source_lore_entry_id: entry.id });
          if (ev) await base44.entities.TimelineEvent.update(ev.id, { description: summary.trim() });
        }
      }
      setCreated({ entry, onTimeline: !!d });
      setStep('done');
      onCreated?.(entry);
    } catch (err) {
      console.error(err);
      setError(err?.message || 'Could not save the event. Please try again.');
    }
    setBusy('');
  };

  const fg = { color: 'hsl(var(--foreground))' };
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const box = { background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' };
  const answered = [name, placeName, ...QUESTIONS.map((q) => answers[q.key])].filter((v) => (v || '').trim()).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={busy ? undefined : onClose}>
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))' }} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} />
            <div>
              <h2 className="text-lg font-bold" style={fg}>Lore Oracle: New Event</h2>
              <p className="text-xs" style={muted}>
                {step === 'questions' && 'Answer what you know; skip the rest. The Oracle can place the event on the timeline, but the lore is yours.'}
                {step === 'review' && 'Check the summary that goes on the timeline, then make the event card.'}
                {step === 'done' && 'Done.'}
              </p>
            </div>
          </div>
          <button onClick={onClose} disabled={!!busy} className="rounded-md p-1 opacity-60 hover:opacity-100" style={fg}><X className="h-5 w-5" /></button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {step === 'questions' && (
            <>
              <section className="rounded-xl border p-4" style={box}>
                <p className="text-sm font-semibold" style={fg}>1. The Name &amp; Date</p>
                <p className="mb-3 text-xs" style={muted}>What is the event called, and roughly when did it happen?</p>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Event name" className="mb-2" autoFocus />
                <Input value={roughWhen} onChange={(e) => setRoughWhen(e.target.value)} placeholder="Roughly when, in your words (e.g. a generation after the Founding)" className="mb-2" />
                <div className="flex flex-wrap items-center gap-2">
                  <PlanetaryDateInput value={date} onChange={setDate} calendar={calendar} worldId={worldId} eras={eras}
                    planets={dateCtx.planets} resolve={dateCtx.resolve} />
                  {date && <button onClick={() => setDate('')} className="text-xs underline" style={muted}>Clear date</button>}
                </div>
                {aiEnabled && (
                  <div className="mt-3">
                    <Button variant="outline" size="sm" className="gap-1.5" onClick={askPlacement} disabled={!!busy}>
                      <CalendarSearch className="h-3.5 w-3.5" /> Ask the Oracle where it fits
                    </Button>
                    <p className="mt-1 text-[11px]" style={muted}>Uses your answers below, your lore and the timeline. Answer more questions first for a better placement.</p>
                  </div>
                )}
                {placement && (
                  <div className="mt-3 rounded-lg border p-3 text-sm" style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--muted))' }}>
                    {placement.placed ? (
                      <>
                        <p className="font-semibold" style={fg}>
                          Suggested date: {formatDate(Math.round(placement.year || 0), Math.round(placement.month || 1), Math.round(placement.day || 1), calendar)}{placement.era ? `, ${placement.era}` : ''}
                        </p>
                        {(placement.after || placement.before) && (
                          <p className="text-xs" style={muted}>
                            {placement.after && <>After <b>{placement.after}</b></>}{placement.after && placement.before && ' and '}{placement.before && <>before <b>{placement.before}</b></>}
                          </p>
                        )}
                        {placement.reasoning && <p className="mt-1 text-xs" style={fg}>{placement.reasoning}</p>}
                        {placement.missing && <p className="mt-1 text-xs" style={muted}>Still open: {placement.missing}</p>}
                        <div className="mt-2 flex gap-2">
                          <Button size="sm" onClick={usePlacement} className="gap-1"><Check className="h-3.5 w-3.5" /> Use this date</Button>
                          <Button size="sm" variant="ghost" onClick={() => setPlacement(null)}>Dismiss</Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="font-semibold" style={fg}>The Oracle can&apos;t place it yet.</p>
                        {placement.reasoning && <p className="mt-1 text-xs" style={fg}>{placement.reasoning}</p>}
                        {placement.missing && <p className="mt-1 text-xs" style={fg}>To place it: {placement.missing}</p>}
                        <Button size="sm" variant="ghost" className="mt-1" onClick={() => setPlacement(null)}>Dismiss</Button>
                      </>
                    )}
                  </div>
                )}
              </section>

              {QUESTIONS.map((q, i) => (
                <section key={q.key} className="rounded-xl border p-4" style={box}>
                  <p className="text-sm font-semibold" style={fg}>{i + 2}. {q.title}</p>
                  <p className="mb-2 text-xs" style={muted}>{q.ask}</p>
                  {q.place && <Input value={placeName} onChange={(e) => setPlaceName(e.target.value)} placeholder={q.place} className="mb-2" />}
                  <Textarea value={answers[q.key] || ''} onChange={(e) => set(q.key, e.target.value)} rows={3}
                    placeholder={q.place ? 'Why that spot mattered' : 'Your answer'} />
                </section>
              ))}
            </>
          )}

          {step === 'review' && (
            <>
              <section className="rounded-xl border p-4" style={box}>
                <p className="text-sm font-semibold" style={fg}>{name.trim() || 'Untitled event'}</p>
                <p className="text-xs" style={muted}>
                  {date ? formatLoreDate(date, calendar, eras, dateCtx.resolve) : 'No date: the card is made, but it won’t be on the timeline until it has one.'}
                  {placeName.trim() ? ` · ${placeName.trim()}` : ''}
                </p>
              </section>
              <section className="rounded-xl border p-4" style={box}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold" style={fg}>Summary on the timeline</p>
                  {aiEnabled && (
                    <Button variant="outline" size="sm" className="gap-1.5" onClick={summarize} disabled={!!busy}>
                      <Sparkles className="h-3.5 w-3.5" /> Summarize with the Oracle
                    </Button>
                  )}
                </div>
                <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={5} placeholder="A short summary of the event" />
                <p className="mt-1 text-[11px]" style={muted}>
                  {aiEnabled ? 'The Oracle only condenses your answers; edit it as you like.' : 'Made from your answers; edit it as you like.'} It also goes on the card as its Summary.
                </p>
              </section>
              <p className="text-xs" style={muted}>
                Each answer becomes a field on the event&apos;s lore card ({['Location', 'Summary', ...QUESTIONS.map((q) => q.field)].join(', ')}).
              </p>
            </>
          )}

          {step === 'done' && created && (
            <div className="py-6 text-center">
              <Check className="mx-auto mb-2 h-10 w-10" style={{ color: 'hsl(var(--primary))' }} />
              <p className="font-semibold" style={fg}>“{created.entry.title}” is in the Lore Library{created.onTimeline ? ' and on the timeline' : ''}.</p>
              {!created.onTimeline && <p className="mt-1 text-sm" style={muted}>Give the card a date to put it on the timeline.</p>}
              <Link to={`/world/${worldId}/lore/${created.entry.id}`} className="mt-4 inline-block text-sm underline" style={{ color: 'hsl(var(--primary))' }}>Open the event card</Link>
            </div>
          )}

          {busy && <p className="flex items-center gap-2 text-sm" style={muted}><Loader2 className="h-4 w-4 animate-spin" /> {busy}</p>}
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <div className="flex items-center justify-between gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          {step === 'questions' && (
            <>
              <span className="text-xs" style={muted}>{answered} of 9 answered</span>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={onClose} disabled={!!busy}>Cancel</Button>
                <Button onClick={goReview} disabled={!!busy || !name.trim()} className="gap-1">Next <ArrowRight className="h-4 w-4" /></Button>
              </div>
            </>
          )}
          {step === 'review' && (
            <>
              <Button variant="ghost" onClick={() => setStep('questions')} disabled={!!busy} className="gap-1"><ArrowLeft className="h-4 w-4" /> Back</Button>
              <Button onClick={save} disabled={!!busy}>Make the event card</Button>
            </>
          )}
          {step === 'done' && <Button className="ml-auto" onClick={onClose}>Done</Button>}
        </div>
      </div>
    </div>
  );
}
