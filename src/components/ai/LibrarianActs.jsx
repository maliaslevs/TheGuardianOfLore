import React, { useMemo, useState } from 'react';
import { Check, Hourglass, Loader2, Link2, FilePlus2, PencilLine, Undo2, VenetianMask, X } from 'lucide-react';
import DocumentEdits from '@/components/ai/DocumentEdits';
import { planTimeAct, planWords } from '@/lib/ai/librarianTime';
import { longName, sayYears } from '@/lib/worldTime';
import { applyAct, findCard, kindOf, notYours, relationLabel, relationOf } from '@/lib/ai/librarianActs';

const ICONS = { make_card: FilePlus2, link_cards: Link2, fill_detail: PencilLine, add_text: PencilLine, plan_mislead: VenetianMask, set_time: Hourglass, free_time: Hourglass };
const BUTTON = { make_card: 'Make this card', link_cards: 'Link them', fill_detail: 'Fill it in', add_text: 'Add it', plan_mislead: 'Write it down', set_time: 'Set it', free_time: 'Untie it' };
const muted = { color: 'hsl(var(--muted-foreground))' };

// The changes the Librarian proposes in one answer. Nothing is written until its button is pressed.
// state, onState(change): what became of each, by position: { busy, done, skipped, error } (kept with the conversation, so that nothing is done twice)
// `kb`: the library · `said`: what the writer has said in this conversation · `made`: cards made in this conversation · onMade(card), onUndone(card id), onChanged()
export default function LibrarianActs({ state, onState, acts, kb, said = '', made, live, worldId, universeId, onMade, onUndone, onChanged }) {
  const [planet, setPlanet] = useState({});
  const planets = kb?.items.filter((it) => it.kind === 'planet') || [];
  const cards = [...made, ...(kb?.items || []).filter((it) => it.kind === 'lore' && !it.foreign)];
  const known = useMemo(() => `${said}\n${(kb?.items || []).filter((it) => !it.foreign).map((it) => `${it.title}\n${it.text}`).join('\n')}`.toLowerCase(), [said, kb]);
  const put = (i, s) => onState((all) => ({ ...all, [i]: s }));
  const widOf = (a, i) => planet[i] ?? (planets.find((p) => p.title.toLowerCase() === a.planet.toLowerCase())?.id || worldId || (planets.length === 1 ? planets[0].id : ''));

  const timely = (a) => a.do === 'set_time' || a.do === 'free_time';
  // a change of time, worked out → { plan | drop } or { stop: why not }
  const reckoned = (a) => { try { return planTimeAct(a, kb?.time, universeId); } catch (err) { return { stop: err.message }; } };

  // What still stands in the way of a change, in words ('' when it can be done).
  const wants = (a, i) => {
    if (a.do === 'plan_mislead') return '';
    if (timely(a)) return reckoned(a).stop || '';
    if (a.do === 'make_card') {
      if (!widOf(a, i)) return 'Choose a planet for it.';
      const there = cards.find((c) => c.title.toLowerCase() === a.card.toLowerCase() && c.wid === widOf(a, i));
      return there ? 'There is already a card with this name on that planet.' : '';
    }
    const missing = [a.card, a.do === 'link_cards' && a.to].filter((t) => t && !findCard(cards, t, worldId));
    if (!missing.length) return '';
    const waiting = missing.every((t) => acts.some((b) => b.do === 'make_card' && b.card.toLowerCase() === t.replace(/\s*\([^()]*\)$/, '').toLowerCase()));
    return waiting ? `Make ${missing.map((t) => `“${t}”`).join(' and ')} first.` : `There is no card called ${missing.map((t) => `“${t}”`).join(' or ')}.`;
  };

  // a card's name, with its planet when that isn't the one being worked on
  const nameOf = (c, or) => (c ? `${c.title}${c.wid !== worldId && c.where ? ` (${c.where})` : ''}` : or);

  const run = async (a, i) => {
    put(i, { busy: true });
    try {
      const done = await applyAct(a, { wid: widOf(a, i), universeId, cards, card: findCard(cards, a.card, worldId), to: a.do === 'link_cards' ? findCard(cards, a.to, worldId) : null });
      if (a.do === 'make_card') onMade(done.card);
      put(i, { done });
      onChanged();
    } catch (err) { console.error(err); put(i, { error: err.message || 'That didn’t work. Please try again.' }); }
  };
  const undo = async (a, i, done) => {
    put(i, { done, busy: true });
    try {
      await done.undo();
      if (a.do === 'make_card') onUndone(done.card.id);
      put(i, {});
      onChanged();
    } catch (err) { console.error(err); put(i, { done, error: err.message }); }
  };

  return (
    <div className="mt-2 space-y-2">
      {acts.map((a, i) => {
        if (a.do === 'edit_document') return <DocumentEdits key={i} act={a} kb={kb} known={known} live={live} worldId={worldId} onChanged={onChanged} />;
        const s = state[i] || {}, Icon = ICONS[a.do], stop = s.done ? '' : wants(a, i), kind = kindOf(a.category), odd = s.done ? [] : notYours(a, known), card = a.do === 'make_card' ? null : findCard(cards, a.card, worldId), to = a.do === 'link_cards' ? findCard(cards, a.to, worldId) : null;
        const time = timely(a) && !s.done ? reckoned(a) : null;
        if (s.skipped) return <p key={i} className="text-xs italic" style={muted}>Skipped: {a.card}</p>;
        return (
          <div key={i} data-act={a.do} className="rounded-lg border px-3 py-2 text-xs" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
            <div className="flex items-start gap-2">
              <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'hsl(var(--primary))' }} />
              <div className="min-w-0 flex-1 space-y-1 break-words">
                {a.do === 'make_card' && <p className="font-medium">New {(kind.custom || kind.category).replace(/_/g, ' ')} card: {a.card}</p>}
                {a.do === 'link_cards' && <p className="font-medium">{nameOf(card, a.card)} <span style={muted}>· {relationLabel(relationOf(a.relation, card?.category || 'custom'), card?.category || 'custom')} ·</span> {nameOf(to, a.to)}</p>}
                {a.do === 'fill_detail' && <p className="font-medium">{nameOf(card, a.card)}: {a.field}</p>}
                {a.do === 'add_text' && <p className="font-medium">Add to {nameOf(card, a.card)}</p>}
                {a.do === 'plan_mislead' && <p className="font-medium">Mislead: {a.card}{a.to && <span style={muted}> · {a.to}</span>}</p>}
                {a.do === 'set_time' && <p className="font-medium">{time?.plan ? `For every ${sayYears(time.plan.tie.per)} on ${longName(time.plan.to, time.plan.times)}, ${sayYears(time.plan.tie.years)} pass on ${longName(time.plan.place, time.plan.times)}` : `For every ${sayYears(a.years_on_to)} on ${a.to}, ${sayYears(a.years_on_card)} pass on ${a.card}`}</p>}
                {time?.plan && planWords(time.plan).map((l) => <p key={l} style={muted}>{l}</p>)}
                {a.do === 'free_time' && <p className="font-medium">{a.card} keeps its own time again</p>}
                {a.details.map((d) => <p key={d.field}><span style={muted}>{d.field}:</span> {d.value}</p>)}
                {a.value && a.do !== 'link_cards' && !timely(a) && <p className="max-h-40 overflow-y-auto whitespace-pre-wrap">{a.value}</p>}
                {a.from && <p style={muted}>From: {a.from}</p>}
                {a.do === 'make_card' && !s.done && planets.length > 1 && (
                  <select aria-label="Planet for this card" value={widOf(a, i)} onChange={(e) => setPlanet((p) => ({ ...p, [i]: e.target.value }))} className="w-full rounded-md border px-2 py-1"
                    style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--background))' }}>
                    <option value="">Choose a planet…</option>
                    {planets.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                  </select>
                )}
                {odd.length > 0 && <p data-odd style={{ color: 'hsl(var(--destructive))' }}>Check this one: I can’t find {odd.slice(0, 8).map((w) => `“${w}”`).join(', ')}{odd.length > 8 ? ` and ${odd.length - 8} more words` : ''} in what you said or wrote.</p>}
                {stop && <p style={muted}>{stop}</p>}
                {s.done?.note && <p style={muted}>{s.done.note}</p>}
                {s.error && <p style={{ color: 'hsl(var(--destructive))' }}>{s.error}</p>}
              </div>
            </div>
            <div className="mt-2 flex items-center justify-end gap-2">
              {s.done ? (<>
                <span className="mr-auto flex items-center gap-1 font-medium" style={{ color: 'hsl(var(--primary))' }}><Check className="h-3.5 w-3.5" /> Done</span>
                <a href={s.done.card.href || `/world/${s.done.card.wid}/lore/${s.done.card.id}`} target="_blank" rel="noopener noreferrer" className="underline">{s.done.card.open || (s.done.card.href ? 'Open the plan' : 'Open the card')}</a>
                <button onClick={() => undo(a, i, s.done)} disabled={s.busy} className="flex items-center gap-1 rounded-md px-2 py-1 hover:opacity-70 disabled:opacity-40"><Undo2 className="h-3 w-3" /> Undo</button>
              </>) : (<>
                <button onClick={() => put(i, { skipped: true })} disabled={s.busy} className="flex items-center gap-1 rounded-md px-2 py-1 hover:opacity-70 disabled:opacity-40"><X className="h-3 w-3" /> Skip</button>
                <button onClick={() => run(a, i)} disabled={s.busy || !!stop} className="flex items-center gap-1 rounded-md px-2 py-1 font-medium disabled:opacity-40" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                  {s.busy && <Loader2 className="h-3 w-3 animate-spin" />} {BUTTON[a.do]}
                </button>
              </>)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
