import React, { useEffect, useMemo, useState } from 'react';
import { X, GripVertical, Search, Plus, Trash2, ArrowLeft, Sparkles, Loader2, AlertTriangle, Check, Pencil, CalendarPlus, Route, EyeOff } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { confirmDialog, promptDialog } from '@/lib/dialogs';
import { serializeSections, parseSections } from '@/lib/longTextFields';
import { invokeLLM, contextBudget } from '@/lib/llm';
import { gatherKnowledge, buildContext } from '@/lib/loreKnowledge';
import { plotHolesOf, savePlotHoles } from '@/lib/plotHoles';
import { toast } from '@/components/ui/use-toast';
import {
  GROUPS, deriveStorylines, eventStardate, eventLabel, loadUniverseChronology, unitLength, proposeShift, proposeReorder, applyMoves, findDateConflicts,
} from '@/lib/storylines';

const COLORS = ['#e11d48', '#f97316', '#eab308', '#16a34a', '#0891b2', '#2563eb', '#7c3aed', '#db2777'];

// The timeline Oracle's side panel: storylines (moved or reordered as a whole)
// and plot holes (found, marked on the timeline, and filled by the writer).
export default function StorylinesPanel({
  world, calendar, eras = [], events = [], aiEnabled, tab: initialTab = 'storylines', focusHole = null,
  onClose, onChanged, onHighlight, onHoles, onNewEvent, onEditEvent,
}) {
  const [tab, setTab] = useState(initialTab);
  const [entries, setEntries] = useState([]);
  const [custom, setCustom] = useState([]);
  const [q, setQ] = useState('');
  const [selectedKey, setSelectedKey] = useState(null);
  const [holes, setHoles] = useState(() => plotHolesOf(world).holes);
  const [dismissed, setDismissed] = useState(() => plotHolesOf(world).dismissed);
  const keepHoles = (next) => savePlotHoles(world, { holes, dismissed, ...next }).catch((err) => { console.error(err); toast({ title: 'Not saved', description: 'The plot holes could not be saved to this planet.', variant: 'destructive' }); });

  const loadCards = async () => {
    const [list, mine] = await Promise.all([
      base44.entities.LoreEntry.filter({ universe_id: world.universe_id }).catch(() => []),
      base44.entities.TimelineStoryline.filter({ world_id: world.id }).catch(() => []),
    ]);
    setEntries(list);
    setCustom(mine);
  };
  useEffect(() => { loadCards(); }, [world.id]);  
  useEffect(() => { if (initialTab) setTab(initialTab); }, [initialTab]);

  const storylines = useMemo(() => deriveStorylines({ events, entries, custom }), [events, entries, custom]);
  const selected = storylines.find((s) => s.key === selectedKey) || null;
  useEffect(() => {
    onHighlight?.(selected ? { ids: selected.eventIds, color: selected.color || 'hsl(var(--primary))' } : null);
  }, [selected?.key, selected?.eventIds.join(',')]);  

  const openHoles = holes.filter((h) => !dismissed.includes(h.key));
  useEffect(() => { onHoles?.(openHoles); }, [holes, dismissed]);  

  const muted = { color: 'hsl(var(--muted-foreground))' };
  const fg = { color: 'hsl(var(--foreground))' };

  return (
    <aside className="fixed right-0 top-0 z-40 flex h-screen w-[420px] max-w-full flex-col border-l shadow-2xl"
      style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))' }}>
      <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} />
          <h2 className="font-bold" style={fg}>Timeline Oracle</h2>
        </div>
        <button onClick={() => { onHighlight?.(null); onClose(); }} className="rounded-md p-1 opacity-60 hover:opacity-100" style={fg} title="Close"><X className="h-5 w-5" /></button>
      </div>
      <div className="flex gap-1 border-b px-3 py-2" style={{ borderColor: 'hsl(var(--border))' }}>
        {[['storylines', 'Storylines'], ['holes', `Plot holes${openHoles.length ? ` (${openHoles.length})` : ''}`], ['ask', 'Ask']].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className="rounded-md px-3 py-1.5 text-xs font-medium"
            style={tab === k ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'hsl(var(--muted))', ...muted }}>{label}</button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'storylines' && (selected ? (
          <StorylineDetail key={selected.key} story={selected} events={events} entries={entries} eras={eras} calendar={calendar} world={world}
            onBack={() => setSelectedKey(null)}
            onChanged={async () => { await loadCards(); onChanged?.(); }}
            onDeleted={async () => { setSelectedKey(null); await loadCards(); }} />
        ) : (
          <StorylineList storylines={storylines} q={q} setQ={setQ} onOpen={setSelectedKey}
            onNew={async () => {
              const name = await promptDialog({ title: 'New storyline', message: 'Name it (e.g. The War of the Crowns). Then add its events.', defaultValue: '' });
              if (!name?.trim()) return;
              const s = await base44.entities.TimelineStoryline.create({ world_id: world.id, universe_id: world.universe_id, name: name.trim(), color: COLORS[custom.length % COLORS.length], event_ids: '[]' });
              await loadCards();
              setSelectedKey(`custom:${s.id}`);
            }} />
        ))}

        {tab === 'ask' && <AskOracle world={world} aiEnabled={aiEnabled} />}

        {tab === 'holes' && (
          <PlotHoles world={world} events={events} entries={entries} eras={eras} calendar={calendar} aiEnabled={aiEnabled}
            holes={openHoles} focusHole={focusHole}
            onFound={(list) => { setHoles(list); keepHoles({ holes: list }); }}
            onDismiss={(key) => { const next = [...dismissed, key]; setDismissed(next); keepHoles({ dismissed: next }); }}
            onHighlight={onHighlight} onNewEvent={onNewEvent} onEditEvent={onEditEvent}
            onChanged={async () => { await loadCards(); onChanged?.(); }} />
        )}
      </div>
    </aside>
  );
}

function StorylineList({ storylines, q, setQ, onOpen, onNew }) {
  const term = q.trim().toLowerCase();
  const match = (s) => !term || s.name.toLowerCase().includes(term);
  const mine = storylines.filter((s) => s.custom && match(s));
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const Row = ({ s }) => (
    <button onClick={() => onOpen(s.key)} className="flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left hover:bg-[hsl(var(--muted))]"
      style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color || 'hsl(var(--primary))' }} />
      <span className="min-w-0 flex-1 truncate text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>{s.name}</span>
      <span className="text-[11px]" style={muted}>{s.eventIds.length} event{s.eventIds.length === 1 ? '' : 's'}</span>
    </button>
  );
  return (
    <div className="space-y-4">
      <p className="text-xs" style={muted}>
        A storyline is everything that belongs together: each character, kingdom, place or faction with events on this timeline, and storylines you make. Open one to move it as a whole or reorder its events.
      </p>
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-40" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a storyline…" className="h-8 pl-8 text-sm" />
      </div>
      <section>
        <div className="mb-1.5 flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider" style={muted}>Your storylines</h3>
          <button onClick={onNew} className="flex items-center gap-1 text-xs" style={{ color: 'hsl(var(--primary))' }}><Plus className="h-3 w-3" /> New</button>
        </div>
        <div className="space-y-1">{mine.length ? mine.map((s) => <Row key={s.key} s={s} />) : <p className="text-xs" style={muted}>None yet.</p>}</div>
      </section>
      {GROUPS.map(([g, label]) => {
        const list = storylines.filter((s) => !s.custom && s.group === g && match(s)).sort((a, b) => b.eventIds.length - a.eventIds.length || a.name.localeCompare(b.name));
        if (!list.length) return null;
        return (
          <section key={g}>
            <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider" style={muted}>{label}</h3>
            <div className="space-y-1">{list.map((s) => <Row key={s.key} s={s} />)}</div>
          </section>
        );
      })}
      {!storylines.some((s) => !s.custom) && (
        <p className="text-xs" style={muted}>No character, kingdom or place is in two or more events yet. Link lore cards to events (or name them in an event) and they show up here.</p>
      )}
    </div>
  );
}

function StorylineDetail({ story, events, entries, eras, calendar, world, onBack, onChanged, onDeleted }) {
  const storyEvents = useMemo(() => story.eventIds.map((id) => events.find((e) => e.id === id)).filter(Boolean)
    .sort((a, b) => eventStardate(a, eras, calendar) - eventStardate(b, eras, calendar)), [story.eventIds.join(','), events]);  
  const [order, setOrder] = useState(storyEvents);
  const [moved, setMoved] = useState(new Set());
  const [dragId, setDragId] = useState(null);
  const [amount, setAmount] = useState(10);
  const [unit, setUnit] = useState('years');
  const [preview, setPreview] = useState(null); // { kind, changes }
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  // Start over only when the storyline's events or their dates really change
  // (the timeline re-renders every half second for its live stardate).
  const signature = storyEvents.map((e) => `${e.id}@${e.universal_stardate}|${e.era_id}|${e.year}-${e.month}-${e.day}`).join(',');
  useEffect(() => { setOrder(storyEvents); setMoved(new Set()); setPreview(null); }, [signature]);  

  const muted = { color: 'hsl(var(--muted-foreground))' };
  const fg = { color: 'hsl(var(--foreground))' };
  const label = (ev) => eventLabel(ev, eras, calendar);

  const drop = (targetId) => {
    if (!dragId || dragId === targetId) return;
    const next = order.filter((e) => e.id !== dragId);
    const at = next.findIndex((e) => e.id === targetId);
    const dragged = order.find((e) => e.id === dragId);
    const from = order.findIndex((e) => e.id === dragId);
    const to = order.findIndex((e) => e.id === targetId);
    next.splice(from < to ? at + 1 : at, 0, dragged);
    setOrder(next);
    const m = new Set(moved); m.add(dragId); setMoved(m);
    const changes = proposeReorder(next, m, eras, calendar);
    setPreview(changes.length ? { kind: 'reorder', changes } : null);
    setDragId(null);
  };
  const shift = (dir) => {
    const delta = dir * (Number(amount) || 0) * unitLength(unit, calendar);
    if (!delta) return;
    setOrder(storyEvents); setMoved(new Set());
    setPreview({ kind: 'shift', changes: proposeShift(storyEvents, delta, eras, calendar), text: `${dir < 0 ? 'Earlier' : 'Later'} by ${amount} ${unit}` });
  };
  const cancel = () => { setOrder(storyEvents); setMoved(new Set()); setPreview(null); };

  // Problems the move would cause (people before they're born, places before they're founded…).
  const conflicts = useMemo(() => {
    if (!preview) return [];
    const at = new Map(preview.changes.map((c) => [c.ev.id, c.universal_stardate]));
    const ids = new Set(preview.changes.map((c) => c.ev.id));
    return findDateConflicts({ events: events.filter((e) => ids.has(e.id)), entries, eras, calendar, stardateOf: (ev) => at.get(ev.id) ?? eventStardate(ev, eras, calendar) });
  }, [preview, events, entries, eras, calendar]);

  const apply = async () => {
    setSaving(true);
    try { await applyMoves(preview.changes, { eras, calendar, universeId: world.universe_id }); setPreview(null); setMoved(new Set()); await onChanged(); }
    catch (err) { console.error(err); }
    setSaving(false);
  };

  const saveCustom = async (patch) => { await base44.entities.TimelineStoryline.update(story.id, patch); await onChanged(); };
  const setIds = (ids) => saveCustom({ event_ids: JSON.stringify(ids) });

  return (
    <div className="space-y-4">
      <button onClick={onBack} className="flex items-center gap-1 text-xs" style={muted}><ArrowLeft className="h-3.5 w-3.5" /> All storylines</button>
      <div className="flex items-start gap-2">
        <span className="mt-1.5 h-3 w-3 shrink-0 rounded-full" style={{ background: story.color || 'hsl(var(--primary))' }} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold leading-tight" style={fg}>{story.name}</h3>
          <p className="text-xs" style={muted}>
            {story.custom ? 'Your storyline' : `Every event with this ${story.category === 'location' ? 'place' : story.category}`} · {storyEvents.length} event{storyEvents.length === 1 ? '' : 's'}
            {storyEvents.length > 1 ? ` · ${label(storyEvents[0])} to ${label(storyEvents[storyEvents.length - 1])}` : ''}
          </p>
        </div>
        {story.custom && (
          <div className="flex gap-1">
            <button title="Rename" className="rounded p-1 hover:bg-[hsl(var(--muted))]" style={muted}
              onClick={async () => { const n = await promptDialog({ title: 'Rename storyline', defaultValue: story.name }); if (n?.trim()) saveCustom({ name: n.trim() }); }}><Pencil className="h-3.5 w-3.5" /></button>
            <button title="Delete this storyline (its events stay)" className="rounded p-1 text-destructive hover:bg-[hsl(var(--muted))]"
              onClick={async () => { if (await confirmDialog({ title: `Delete “${story.name}”?`, message: 'Only the storyline goes; its events stay on the timeline.', danger: true, confirmLabel: 'Delete' })) { await base44.entities.TimelineStoryline.delete(story.id); onDeleted(); } }}><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        )}
      </div>
      {story.custom && (
        <div className="flex gap-1">
          {COLORS.map((c) => <button key={c} onClick={() => saveCustom({ color: c })} className="h-4 w-4 rounded-full border-2" style={{ background: c, borderColor: story.color === c ? 'hsl(var(--foreground))' : 'transparent' }} />)}
        </div>
      )}

      <section className="rounded-xl border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
        <p className="text-sm font-semibold" style={fg}>Move the whole storyline</p>
        <p className="mb-2 text-[11px]" style={muted}>Every event shifts together; the time between them stays the same.</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <Input type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} className="h-8 w-20 text-sm" />
          <select value={unit} onChange={(e) => setUnit(e.target.value)} className="h-8 rounded-md border bg-transparent px-2 text-sm" style={{ borderColor: 'hsl(var(--input))', ...fg }}>
            {['years', 'months', 'days'].map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
          <Button size="sm" variant="outline" onClick={() => shift(-1)} disabled={!calendar || !storyEvents.length}>Earlier</Button>
          <Button size="sm" variant="outline" onClick={() => shift(1)} disabled={!calendar || !storyEvents.length}>Later</Button>
        </div>
        {!calendar && <p className="mt-1 text-[11px]" style={muted}>Set up the planet&apos;s calendar to move events.</p>}
      </section>

      <section>
        <p className="text-sm font-semibold" style={fg}>Events, in order</p>
        <p className="mb-2 text-[11px]" style={muted}>Drag an event to a new place in the story. The events you drag get new dates between their new neighbours; the others stay put.</p>
        <div className="space-y-1">
          {order.map((ev) => {
            const change = preview?.changes.find((c) => c.ev.id === ev.id);
            return (
              <div key={ev.id} draggable onDragStart={() => setDragId(ev.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => drop(ev.id)}
                className="flex cursor-grab items-center gap-2 rounded-lg border px-2 py-1.5 active:cursor-grabbing"
                style={{ borderColor: moved.has(ev.id) ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--card))', opacity: dragId === ev.id ? 0.5 : 1 }}>
                <GripVertical className="h-4 w-4 shrink-0 opacity-40" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>{ev.title}</p>
                  <p className="truncate text-[11px]" style={muted}>
                    {change ? <><s>{label(ev)}</s> → <b style={{ color: 'hsl(var(--primary))' }}>{change.label}</b></> : label(ev)}
                  </p>
                </div>
                {story.custom && (
                  <button title="Take out of this storyline" className="rounded p-0.5 opacity-50 hover:opacity-100" style={muted}
                    onClick={() => setIds(story.eventIds.filter((id) => id !== ev.id))}><X className="h-3.5 w-3.5" /></button>
                )}
              </div>
            );
          })}
          {!order.length && <p className="text-xs" style={muted}>No events yet.</p>}
        </div>
        {story.custom && (
          adding ? (
            <EventPicker events={events.filter((e) => !story.eventIds.includes(e.id))} label={label}
              onPick={(id) => setIds([...story.eventIds, id])} onDone={() => setAdding(false)} />
          ) : (
            <button onClick={() => setAdding(true)} className="mt-2 flex items-center gap-1 text-xs" style={{ color: 'hsl(var(--primary))' }}><Plus className="h-3 w-3" /> Add events</button>
          )
        )}
      </section>

      {preview && (
        <section className="rounded-xl border p-3" style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--muted))' }}>
          <p className="text-sm font-semibold" style={fg}>{preview.kind === 'shift' ? preview.text : 'New order'}: {preview.changes.length === 1 ? '1 event gets a new date' : `${preview.changes.length} events get new dates`}</p>
          {preview.kind === 'shift' && (
            <ul className="mt-1 space-y-0.5 text-[11px]" style={muted}>
              {preview.changes.map((c) => <li key={c.ev.id}>{c.ev.title}: {label(c.ev)} → <b style={fg}>{c.label}</b></li>)}
            </ul>
          )}
          {conflicts.length > 0 && (
            <div className="mt-2 space-y-1">
              {conflicts.map((h) => (
                <p key={h.key} className="flex gap-1.5 text-[11px] text-destructive"><AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {h.explanation}</p>
              ))}
            </div>
          )}
          <p className="mt-2 text-[11px]" style={muted}>Their lore cards&apos; dates change with them.</p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" onClick={apply} disabled={saving} className="gap-1">{saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} Apply</Button>
            <Button size="sm" variant="ghost" onClick={cancel} disabled={saving}>Cancel</Button>
          </div>
        </section>
      )}
    </div>
  );
}

function EventPicker({ events, label, onPick, onDone }) {
  const [q, setQ] = useState('');
  const list = events.filter((e) => e.title?.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 50);
  return (
    <div className="mt-2 rounded-lg border p-2" style={{ borderColor: 'hsl(var(--border))' }}>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an event…" className="mb-1 h-8 text-sm" autoFocus />
      <div className="max-h-48 space-y-0.5 overflow-y-auto">
        {list.map((ev) => (
          <button key={ev.id} onClick={() => onPick(ev.id)} className="flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-xs hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--foreground))' }}>
            <span className="truncate">{ev.title}</span><span className="shrink-0 opacity-60">{label(ev)}</span>
          </button>
        ))}
      </div>
      <button onClick={onDone} className="mt-1 text-xs underline" style={{ color: 'hsl(var(--muted-foreground))' }}>Done</button>
    </div>
  );
}

// ── Plot holes ──

function PlotHoles({ world, events, entries, eras, calendar, aiEnabled, holes, focusHole, onFound, onDismiss, onHighlight, onNewEvent, onEditEvent, onChanged }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const muted = { color: 'hsl(var(--muted-foreground))' };

  const find = async () => {
    setError(''); setBusy('Reading every event in the universe…');
    // The whole universe's timeline: other planets' events can cause, contradict
    // or explain this one's.
    const chrono = await loadUniverseChronology(world.universe_id, world.id);
    const all = chrono.events;
    // Card dates checked against events on every planet, each on its own calendar.
    let list = findDateConflicts({ events: all, entries, eras, calendar, chrono });
    const info = (ids) => ids.map((id) => all.find((e) => e.id === id)).filter(Boolean)
      .map((e) => ({ id: e.id, title: e.title, planet: e.world_id === world.id ? '' : chrono.planetName(e.world_id) }));
    list = list.map((h) => ({ ...h, eventInfo: info(h.eventIds) }));
    // Find an event by the title the Oracle used: this planet's first, then any.
    const byTitle = (t) => {
      const n = String(t).replace(/^\[[^\]]*\]\s*/, '').trim().toLowerCase();
      const hits = all.filter((e) => e.title?.trim().toLowerCase() === n);
      return (hits.find((e) => e.world_id === world.id) || hits[0])?.id;
    };
    if (aiEnabled) {
      try {
        setBusy('The Oracle is reading your lore…');
        const kb = await gatherKnowledge({ worldId: world.id, universeId: world.universe_id });
        const local = all.filter((e) => e.world_id === world.id);
        const ctx = buildContext(kb, local.map((e) => e.title).join(' '), { budget: Math.min(await contextBudget(), 150000) });
        const timeline = chrono.text;
        setBusy('Looking for plot holes…');
        const res = await invokeLLM({
          model: 'claude_sonnet_4_6',
          prompt: `You are the Lore Oracle of The Guardian of Lore, a worldbuilding app. Read the whole universe's timeline (every planet, in true time order) and the writer's library, and point out plot holes on the timeline of the planet ${world.name} (events marked ★), including ones that come from other planets' events (a cause or consequence on another world, a person in two places at once, a war that one planet remembers and another doesn't). Look for: events with no cause, consequences that never follow, unexplained jumps or gaps, people or places that appear from nowhere or vanish, contradictions between events and lore, and things happening in an order that can't work.

You only point holes out. Never fill them: do not suggest what happened, invent causes, names or events, or offer ideas. For each hole, ask the writer the questions they would need to answer to fill it.

Use the exact event titles from the timeline (without the planet in brackets). Give at most 12 holes, the most important first.

=== THE UNIVERSE'S TIMELINE ===
${timeline || '(no events)'}

${ctx.text}

Reply with JSON: holes, a list of { title (short), kind (one of: Missing cause, Loose end, Unexplained gap, Contradiction, Out of order, Appears from nowhere), events (event titles involved), explanation (what is missing or wrong, citing the lore), questions (2 to 4 questions for the writer) }.`,
          response_json_schema: {
            type: 'object',
            properties: { holes: { type: 'array', items: { type: 'object', properties: {
              title: { type: 'string' }, kind: { type: 'string' }, events: { type: 'array', items: { type: 'string' } },
              explanation: { type: 'string' }, questions: { type: 'array', items: { type: 'string' } },
            } } } },
          },
        });
        const found = (res?.holes || []).map((h, i) => ({
          key: `ai:${(h.title || '').toLowerCase().replace(/\W+/g, '-')}:${(h.events || []).join('|')}`.slice(0, 200) || `ai:${i}`,
          kind: h.kind || 'Plot hole', title: h.title || 'Plot hole', explanation: h.explanation || '',
          questions: (h.questions || []).filter(Boolean),
          eventIds: [...new Set((h.events || []).map(byTitle).filter(Boolean))],
        })).map((h) => ({ ...h, eventInfo: info(h.eventIds) }));
        list = [...list, ...found];
      } catch (err) {
        console.error(err);
        setError(`The Oracle could not be reached (${err?.message || 'error'}). Showing the date checks only.`);
      }
    }
    onFound(list);
    setBusy('');
  };

  return (
    <div className="space-y-3">
      <p className="text-xs" style={muted}>
        The Oracle reads every event in the universe, points out holes on this planet&apos;s timeline (including ones other planets cause) and asks what you&apos;d need to decide. It never fills them: your answers go onto the cards, or into a new event.
        {!aiEnabled && ' With AI off, it checks the dates on your cards (people before they’re born, places before they’re founded…).'}
      </p>
      <Button onClick={find} disabled={!!busy} className="w-full gap-2">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} {busy || (holes.length ? 'Look again' : 'Find plot holes')}
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {holes.map((h) => (
        <HoleCard key={h.key} hole={h} events={events} aiEnabled={aiEnabled} focus={focusHole === h.key} onDismiss={() => onDismiss(h.key)}
          onHighlight={onHighlight} onNewEvent={onNewEvent} onEditEvent={onEditEvent} onChanged={onChanged} />
      ))}
      {!busy && holes.length === 0 && <p className="text-center text-xs" style={muted}>No open plot holes. Run a check any time.</p>}
    </div>
  );
}

function HoleCard({ hole, events, aiEnabled, focus, onDismiss, onHighlight, onNewEvent, onEditEvent, onChanged }) {
  const [answers, setAnswers] = useState({});
  const [saving, setSaving] = useState(false);
  const ref = React.useRef(null);
  useEffect(() => { if (focus) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, [focus]);
  // Events in the hole; ones on other planets carry their planet's name.
  const hevents = (hole.eventInfo || hole.eventIds.map((id) => events.find((e) => e.id === id)).filter(Boolean))
    .map((e) => ({ ...(events.find((x) => x.id === e.id) || {}), ...e }));
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const answered = hole.questions.map((qq, i) => ({ title: qq, text: (answers[i] || '').trim() })).filter((s) => s.text);

  // The answers are woven into the event's description (an event card's
  // Summary, which is also its timeline description): the Oracle rewrites it
  // using only what's already there plus the answers, and the writer checks it.
  const [draft, setDraft] = useState(null); // { text, from, card, target }
  const [error, setError] = useState('');
  const currentText = (card, target) => {
    let f = {}; try { f = JSON.parse(card?.structured_fields || '{}'); } catch { f = {}; }
    if (card && 'Summary' in f) return { field: 'Summary', fields: f, text: (parseSections(f.Summary) || []).map((x) => x.text).join('\n\n') || String(f.Summary || '') };
    return { field: null, fields: f, text: target?.description || '' };
  };
  const rewrite = async () => {
    setSaving(true); setError('');
    try {
      const target = hevents.find((e) => !e.planet) || hevents[0];
      const card = target?.source_lore_entry_id ? await base44.entities.LoreEntry.get(target.source_lore_entry_id).catch(() => null) : null;
      const cur = currentText(card, target);
      const qa = answered.map((x) => `Q: ${x.title}\nA: ${x.text}`).join('\n\n');
      let text = '';
      if (aiEnabled) {
        const res = await invokeLLM({
          model: 'claude_sonnet_4_6',
          prompt: `You are the Lore Oracle of The Guardian of Lore, a worldbuilding app. A writer has answered questions to fill a plot hole in the event "${target.title}". Rewrite the event's description so it reads as one natural description that includes what their answers establish.

Rules:
- Use only what's in the current description and the writer's answers. Add nothing else: no new causes, names, places, dates or details.
- Keep everything in the current description that the answers don't change; where an answer corrects it, follow the answer.
- Write it as prose in the description's own voice and tense. Don't list the questions or mention that there was a plot hole.
- About as long as needed, no padding.

The plot hole: ${hole.title}. ${hole.explanation || ''}

=== CURRENT DESCRIPTION ===
${cur.text || '(empty)'}

=== THE WRITER'S ANSWERS ===
${qa}

Reply with only the new description.`,
        });
        text = String(typeof res === 'string' ? res : res?.response || '').trim();
      }
      // With AI off (or no reply), start from the description plus the answers for the writer to edit.
      if (!text) text = [cur.text, ...answered.map((x) => x.text)].filter(Boolean).join('\n\n');
      setDraft({ text, card, target, cur });
    } catch (err) {
      console.error(err);
      setError(`The Oracle couldn't rewrite it (${err?.message || 'error'}).`);
    }
    setSaving(false);
  };
  const save = async () => {
    setSaving(true);
    try {
      const { text, card, target, cur } = draft;
      if (card && cur.field) {
        await base44.entities.LoreEntry.update(card.id, { structured_fields: JSON.stringify({ ...cur.fields, [cur.field]: serializeSections([{ title: '', text: text.trim() }]) }) });
      }
      await base44.entities.TimelineEvent.update(target.id, { description: text.trim() });
      onDismiss();
      await onChanged();
    } catch (err) { console.error(err); setError('Saving failed. Try again.'); }
    setSaving(false);
  };

  return (
    <div ref={ref} className="rounded-xl border p-3" style={{ borderColor: focus ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
        <div className="min-w-0 flex-1">
          <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase" style={{ background: 'hsl(var(--muted))', ...muted }}>{hole.kind}</span>
          <p className="mt-1 text-sm font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>{hole.title}</p>
          {hole.explanation && <p className="mt-0.5 text-xs" style={muted}>{hole.explanation}</p>}
          {hevents.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {hevents.map((ev) => (
                <button key={ev.id} onClick={() => { if (!ev.planet) onHighlight?.({ ids: [ev.id], color: '#f59e0b', scrollTo: ev.id }); }}
                  title={ev.planet ? `On ${ev.planet}'s timeline` : 'Show it on the timeline'}
                  className="rounded-full border px-2 py-0.5 text-[11px] hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
                  {ev.title}{ev.planet ? <span style={muted}> · {ev.planet}</span> : null}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {hole.questions.length > 0 && (
        <div className="mt-2 space-y-2">
          {hole.questions.map((qq, i) => (
            <div key={i}>
              <p className="text-xs" style={{ color: 'hsl(var(--foreground))' }}>{qq}</p>
              <Textarea rows={2} value={answers[i] || ''} onChange={(e) => setAnswers((a) => ({ ...a, [i]: e.target.value }))} placeholder="Your answer" className="mt-0.5 text-sm" />
            </div>
          ))}
        </div>
      )}
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      {draft && (
        <div className="mt-2 rounded-lg border p-2" style={{ borderColor: 'hsl(var(--primary))' }}>
          <p className="text-xs font-semibold" style={{ color: 'hsl(var(--foreground))' }}>New description for “{draft.target.title}”</p>
          <p className="mb-1 text-[11px]" style={muted}>{aiEnabled ? 'Rewritten from the description and your answers. Edit it if anything is off.' : 'Your answers are added after the description. Edit it into one description.'}</p>
          <Textarea rows={7} value={draft.text} onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))} className="text-sm" />
          {draft.cur.text && (
            <details className="mt-1 text-[11px]" style={muted}><summary className="cursor-pointer">Current description</summary><p className="mt-1 whitespace-pre-wrap">{draft.cur.text}</p></details>
          )}
          <div className="mt-2 flex gap-1.5">
            <Button size="sm" onClick={save} disabled={saving || !draft.text.trim()} className="gap-1"><Check className="h-3.5 w-3.5" /> Save{draft.cur.field ? ' to the card and event' : ' to the event'}</Button>
            {aiEnabled && <Button size="sm" variant="outline" onClick={rewrite} disabled={saving}>Rewrite again</Button>}
            <Button size="sm" variant="ghost" onClick={() => setDraft(null)} disabled={saving}>Cancel</Button>
          </div>
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {answered.length > 0 && hevents.length > 0 && !draft && (
          <Button size="sm" onClick={rewrite} disabled={saving} className="gap-1">
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Pencil className="h-3.5 w-3.5" />} {aiEnabled ? 'Rewrite the description' : 'Update the description'}
          </Button>
        )}
        <Button size="sm" variant="outline" className="gap-1" onClick={() => onNewEvent?.({ roughWhen: hevents.length ? `Around ${hevents.map((e) => `“${e.title}”`).join(' and ')}` : '', notes: answered })}>
          <CalendarPlus className="h-3.5 w-3.5" /> New event to fill it
        </Button>
        {hevents[0] && <Button size="sm" variant="ghost" className="gap-1" onClick={() => onEditEvent?.(hevents[0])}><Route className="h-3.5 w-3.5" /> Edit event</Button>}
        <Button size="sm" variant="ghost" className="gap-1" onClick={onDismiss} title="Hide this hole (it isn't one, or it's dealt with)"><EyeOff className="h-3.5 w-3.5" /> Dismiss</Button>
      </div>
    </div>
  );
}

// ── Ask the Oracle about the timeline ──
// It reads every event in the universe plus the writer's library, and answers
// only from them: where something isn't written, it says so and asks.
function AskOracle({ world, aiEnabled }) {
  const [q, setQ] = useState('');
  const [log, setLog] = useState([]); // [{ q, a }]
  const [busy, setBusy] = useState('');
  const cache = React.useRef(null);
  const muted = { color: 'hsl(var(--muted-foreground))' };

  const ask = async () => {
    const question = q.trim();
    if (!question || busy) return;
    setQ('');
    setLog((l) => [...l, { q: question, a: null }]);
    try {
      if (!cache.current) {
        setBusy('Reading every event in the universe…');
        const [chrono, kb] = await Promise.all([
          loadUniverseChronology(world.universe_id, world.id),
          gatherKnowledge({ worldId: world.id, universeId: world.universe_id }),
        ]);
        cache.current = { chrono, kb };
      }
      setBusy('Consulting the timeline…');
      const { chrono, kb } = cache.current;
      const recent = log.slice(-3);
      const ctx = buildContext(kb, [...recent.map((x) => x.q), question].join('\n'), { budget: Math.min(await contextBudget(), 200000) });
      const res = await invokeLLM({
        model: 'claude_sonnet_4_6',
        prompt: `You are the Lore Oracle of The Guardian of Lore, a worldbuilding app, answering a writer's questions about the timeline of their universe. They are on the planet ${world.name}'s timeline. You have every event in the universe in true time order, and their library.

How you answer:
- Answer only from the timeline and the library. Never invent events, causes, people, dates or any other lore, and never fill a gap with a guess or suggestion.
- Name where each fact comes from (the event, its planet, or the lore card or document).
- Use the whole universe: say when something on another planet happened before, after or at the same time, and how far apart (stardates are universal).
- Point out contradictions, impossible orders and holes you notice. When the answer isn't written, say so plainly and ask the questions the writer would need to answer.

${chrono.text}

${ctx.text}

=== EARLIER QUESTIONS ===
${recent.map((x) => `Writer: ${x.q}\nOracle: ${x.a || ''}`).join('\n') || '(none)'}

Writer: ${question}
Oracle:`,
      });
      const a = typeof res === 'string' ? res : (res?.response || JSON.stringify(res));
      setLog((l) => l.map((x, i) => (i === l.length - 1 ? { ...x, a } : x)));
    } catch (err) {
      console.error(err);
      setLog((l) => l.map((x, i) => (i === l.length - 1 ? { ...x, a: `Couldn't consult the timeline: ${err?.message || 'something went wrong'}.` } : x)));
    }
    setBusy('');
  };

  if (!aiEnabled) return <p className="text-xs" style={muted}>Turn on AI (profile menu, AI Settings) to ask the Oracle about your timeline.</p>;
  return (
    <div className="flex h-full flex-col gap-3">
      <p className="text-xs" style={muted}>Ask about anything on the timeline: what happened when, what led to what, who was where. The Oracle reads every event in the universe and your lore, answers only from them, and says when something isn&apos;t written yet.</p>
      <div className="space-y-3">
        {log.map((x, i) => (
          <div key={i} className="space-y-1.5">
            <p className="ml-8 rounded-lg px-3 py-2 text-sm" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>{x.q}</p>
            <div className="mr-4 whitespace-pre-wrap rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))' }}>
              {x.a ?? <span className="flex items-center gap-2" style={muted}><Loader2 className="h-3.5 w-3.5 animate-spin" /> {busy}</span>}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-auto">
        <Textarea rows={3} value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. What was happening on other planets during the Siege of Elmsreach?"
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(); } }} />
        <Button onClick={ask} disabled={!!busy || !q.trim()} className="mt-2 w-full gap-2"><Sparkles className="h-4 w-4" /> Ask</Button>
      </div>
    </div>
  );
}
