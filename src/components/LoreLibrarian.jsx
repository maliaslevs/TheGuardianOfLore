import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { BookHeadphones, DoorOpen, Send, X, Loader2, Download, Check, MessageSquarePlus, Palette, RefreshCw } from 'lucide-react';
import { invokeLLM, aiRoom, allowHeavy, roomierModels } from '@/lib/llm';
import { gatherKnowledge, buildContext, secretsText, withLive, named } from '@/lib/loreKnowledge';
import { useAuth } from '@/lib/AuthContext';
import { changeAISettings, useAIExtra } from '@/lib/aiSettings';
import { ACTS_SCHEMA, READ_SCHEMA, actsPrompt, readReply } from '@/lib/ai/librarianActs';
import { asSaid, reckon, timeText } from '@/lib/ai/librarianTime';
import LibrarianActs from '@/components/ai/LibrarianActs';
import Mist from '@/components/ai/Mist';
import Spoken from '@/components/ai/Spoken';
import Waiting from '@/components/ai/Waiting';
import LibrarianColors from '@/components/ai/LibrarianColors';
import { answered, canOpen, changeConversation, conversation, conversationKey, stopAsking, useConversation, watch } from '@/lib/ai/conversations';
import { expectAnswer, noteAnswer } from '@/lib/ai/howLong';
import { keepLook, readLook } from '@/lib/ai/mistColors';
import useMapSettings, { saveMapSettings } from '@/hooks/useMapSettings';
import { toast } from '@/components/ui/use-toast';
import { universesIn, wayTo } from '@/lib/ai/universeNamed';

const STALE_MS = 2 * 60 * 1000; // re-read the library if it's older than this when you ask

// The Lore Librarian reads everything in the universe (lore cards, documents
// and PDFs, the timeline, boards, maps, languages, species, resources…) and
// answers questions about it. `focusKeys` (e.g. ['document:<id>']) are always
// read in full first: the thing you're looking at. With `shown` and `onClose` it has no
// button of its own: something else opens it (the crystal ball or bell in a 3D room, or an editor's top bar).
// docked: it stands beside the page instead of over it · live(): the document being written, as it is now (see withLive), with { wb | html, change(next) } so that a change goes through its editor
// passage: words picked out in it, to ask about · onPassageDone(): let go of them
// What was said is kept apart from the page (see conversations.js), one conversation for each universe: closing the cloud or going elsewhere loses nothing.
// It speaks from a cloud of smoke (see Mist), in colours the writer can choose. title, closeLabel: when it is something else that speaks, like the crystal ball
// universes: all there are to ask about, with onUniverse(id) when another one is chosen or named · onVisit(id): bring the writer to its door · onThinking(yes)
// side: { label, on, onTurn(on), body }: another side the cloud can show instead of the conversation; without onTurn (AI is off) it is all there is
export default function LoreLibrarian({ worldId, universeId, worldName, entries, onEntryPulled, focusKeys = [], focusLabel = '', buttonLabel = 'Librarian', buttonClassName = '', shown, onClose, docked = false, live, passage = '', onPassageDone, title = 'Lore Librarian', closeLabel = 'Close the Librarian', universes, onUniverse, onVisit, onThinking, side }) {
  const [own, setOwn] = useState(false), held = shown !== undefined, open = !!shown || own, setOpen = (v) => { setOwn(v && !held); if (held && !v) onClose?.(); }; // (own, when something else opens it: it was opened to read an answer)
  const talk = conversationKey({ universeId, worldId, hall: !!universes }), { messages, made, pulled: pulledIds, run, unread } = useConversation(talk), loading = !!run;
  const tell = (change) => changeConversation(talk, change), say = (message) => tell((c) => ({ messages: [...c.messages, message] }));
  const [input, setInput] = useState('');
  const here = universeId || '', onSide = !!side?.on, [kbs, setKbs] = useState({}), kb = kbs[here] || null; // the library of each universe asked about
  const setKb = (id, next) => setKbs((all) => ({ ...all, [id || '']: typeof next === 'function' ? next(all[id || '']) : next }));
  const [kbStatus, setKbStatus] = useState('');
  const kbLoading = useRef({});
  const [pullingId, setPullingId] = useState(null);
  const scrollRef = useRef(null), lastRef = useRef(null);
  const canAct = useAIExtra('librarian_acts'); // may propose changes, each approved by the writer
  const { user } = useAuth();
  const { kept } = useMapSettings(), [trying, setTrying] = useState(null), look = useMemo(() => trying || readLook(kept?.librarian), [trying, kept?.librarian]), [dyeing, setDyeing] = useState(false); // its colours, and whether they are being chosen
  const dye = useRef(null), keepDye = useRef(() => {}); keepDye.current = () => { clearTimeout(dye.current?.timer); const l = dye.current?.look; dye.current = null; if (l) saveMapSettings((m) => ({ kept: { ...m.kept, librarian: keepLook(l) } })).catch((err) => console.error(err)); setTrying(null); };
  const setLook = (l) => { setTrying(l); clearTimeout(dye.current?.timer); dye.current = { look: l, timer: setTimeout(() => keepDye.current(), 600) }; };
  const inView = open && !onSide && !dyeing;

  useEffect(() => () => keepDye.current(), []);
  useEffect(() => { if (shown) setOwn(false); }, [shown]);
  useEffect(() => { if (!open) setDyeing(false); }, [open]);
  useEffect(() => canOpen(talk, () => { setDyeing(false); setOwn(true); }), [talk]);
  useEffect(() => (inView ? watch(talk) : undefined), [inView, talk]);

  useEffect(() => {
    const box = scrollRef.current, last = lastRef.current; if (!box) return;
    if (!messages.length) { box.scrollTop = 0; return; }
    // a long answer is read from its first line
    box.scrollTop = !loading && last && messages.at(-1)?.role === 'assistant' ? Math.min(box.scrollHeight, last.offsetTop - 70) : box.scrollHeight;
  }, [messages, loading, inView]);
  useEffect(() => { onThinking?.(loading); }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // What it is doing now, also for the cloud on another page when a question waits for it
  const doing = (status) => { setKbStatus(status); if (conversation(talk).run) tell((c) => ({ run: { ...c.run, status } })); };

  // Reads the whole library (once, then again when it's out of date or on Refresh).
  const loadKnowledge = useCallback(async (force = false, of = here) => {
    const kept = kbs[of]; if (!force && kept && Date.now() - kept.loadedAt < STALE_MS) return kept;
    if (kbLoading.current[of]) return kbLoading.current[of];
    kbLoading.current[of] = (async () => {
      try {
        const next = await gatherKnowledge({ worldId, universeId: of || undefined, onProgress: doing });
        setKb(of, next);
        return next;
      } finally { delete kbLoading.current[of]; doing(''); }
    })();
    return kbLoading.current[of];
  }, [kbs, worldId, here, talk]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (open && !onSide && !kb) loadKnowledge().catch((err) => { console.error(err); setKbStatus('Could not read the library.'); }); }, [open, onSide, here]); // eslint-disable-line

  const summary = (k) => {
    if (!k) return '';
    const c = k.counts;
    const bits = [[c.lore, 'lore card'], [c.document, 'document'], [c.event, 'event'], [c.board, 'board'], [c.map, 'map'], [c.language, 'language']]
      .filter(([n]) => n).map(([n, w]) => `${n} ${w}${n === 1 ? '' : 's'}`);
    return bits.length ? `Reading ${bits.join(', ')} and more` : 'The library is empty so far';
  };

  const handlePull = async (entryId, wid, of) => {
    const entry = await base44.entities.LoreEntry.get(entryId).catch(() => null);
    if (!entry) return;
    setPullingId(entryId);
    try {
      const existing = wid === worldId && entries?.find(e => e.title === entry.title && e.category === entry.category);
      const titleSuffix = existing ? ` (Imported)` : '';
      await base44.entities.LoreEntry.create({
        world_id: wid,
        universe_id: of || universeId,
        title: entry.title + titleSuffix,
        category: entry.category,
        species_subtype: entry.species_subtype || '',
        custom_category: entry.custom_category || '',
        cover_image: entry.cover_image || '',
        structured_fields: entry.structured_fields || '{}',
        body: entry.body || '',
        relationships: entry.relationships || '[]',
        order: entry.order || 0,
      });
      tell((c) => ({ pulled: [...c.pulled, entryId] }));
      if (onEntryPulled) onEntryPulled();
    } catch (err) {
      console.error(err);
    }
    setPullingId(null);
  };

  const renderMessage = ({ text, at, of, wid }) => {
    const parts = text.split(/(\[PULL:[a-f0-9-]+\])/gi);
    return parts.map((part, i) => {
      const match = part.match(/^\[PULL:([a-f0-9-]+)\]$/i);
      if (match) {
        const entryId = match[1];
        if (!wid) return null; // pulling copies a card onto a planet: only offered on a planet's pages
        const entry = (kbs[of] || kb)?.items.find((it) => it.kind === 'lore' && it.id === entryId);
        if (!entry) return null;
        const pulled = pulledIds.includes(entryId);
        const pulling = pullingId === entryId;
        return (
          <div key={i} className="my-2 flex items-center gap-2 rounded-lg border px-3 py-2"
            style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
            <div className="flex-1 min-w-0">
              <p className="truncate text-xs font-medium" style={{ color: 'hsl(var(--foreground))' }}>{entry.title}</p>
              <p className="truncate text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>{entry.where}</p>
            </div>
            {pulled ? (
              <span className="flex items-center gap-1 text-xs font-medium" style={{ color: 'hsl(var(--primary))' }}>
                <Check className="h-3.5 w-3.5" /> Pulled
              </span>
            ) : (
              <button
                onClick={() => handlePull(entryId, wid, of)}
                disabled={pulling}
                className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors"
                style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}
              >
                {pulling ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
                Pull
              </button>
            )}
          </div>
        );
      }
      return <Spoken key={i} text={part} at={at} />;
    });
  };

  const handleSend = async (overrideText, acting = canAct) => {
    const text = (overrideText ?? input).trim();
    if (!text || conversation(talk).run) return;
    const door = onVisit && wayTo(text, universes); if (door) { setInput(''); onVisit(door.id); return; }
    const about = universes ? universesIn(text, universes) : [], of = about.length && !about.some((u) => u.id === universeId) ? about[0].id : here; if (of !== here) onUniverse(of); // it speaks of the universe that is named
    const quote = passage.trim().slice(0, 6000), userMsg = { role: 'user', text, quote, of, about: focusLabel };
    const id = {}, halt = new AbortController(), asked0 = Date.now(), before = conversation(talk).messages, stopped = () => conversation(talk).run?.id !== id, know = (more) => { if (!stopped()) tell((c) => ({ run: { ...c.run, ...more } })); };
    const reply = (more) => answered(talk, id, { role: 'assistant', of, wid: worldId, at: Date.now(), ...more });
    tell((c) => ({ messages: [...c.messages, userMsg], run: { id, at: asked0, text, of, from: window.location.pathname + window.location.search, status: '', halt } }));
    setInput(''); if (quote) onPassageDone?.();

    try {
      const now = live?.(), room = await aiRoom();
      know({ who: room.who, name: room.name, local: room.local, guess: expectAnswer(room.who) });
      const knowledge = withLive(await loadKnowledge(false, of), now);
      if (live) setKb(of, knowledge);
      if (stopped()) return;
      if (room.small) { // it would only see scraps, and answer as if nothing was there
        const others = await roomierModels();
        reply({ small: { others, ask: text }, text: `Your AI, “${room.small}”, is too small for this. It can only take in a few pages at once, so it would never see your documents or cards. ${others.length ? 'You already have a bigger one on this computer:' : 'Choose a bigger one in AI Settings (in the profile menu), such as gemma4:e4b-it-qat. The Ollama guide there shows how to download it.'}` });
        return;
      }
      if (room.heavy) { // it could freeze the whole computer, with unsaved work in other programs: the writer decides
        const others = await roomierModels();
        reply({ small: { others, ask: text, acting, anyway: room.heavy.model }, text: `I haven’t started your AI yet. ${room.heavy.text} ${others.length ? 'You have a lighter one on this computer:' : 'A lighter one is safer: the Ollama guide in AI Settings (in the profile menu) shows how to download it.'}` });
        return;
      }
      // what to look up: this question, plus the last couple asked (for follow-ups)
      const recent = [...before.filter((m) => m.role === 'user').slice(-2).map((m) => `${m.text}\n${m.quote || ''}`), text, quote].join('\n');
      const history = [...before, userMsg].slice(-12)
        .map((m) => `${m.role === 'user' ? 'User' : 'Librarian'}${universes && m.of !== of ? ` [about another universe, ${universes.find((u) => u.id === m.of)?.name || 'unnamed'}]` : ''}: ${m.quote ? `[about this passage, picked out in ${m.about || 'the text'}: “${m.quote}”] ` : ''}${m.text}${m.acts?.length ? ` [You proposed: ${m.acts.map((a) => `${a.do} ${a.card}${a.to ? ` → ${a.to}` : ''}${a.edits?.length ? ` (${a.edits.length} edits)` : ''}`).join('; ')}]` : ''}`).join('\n');

      const opened = [], sums = [], uni = of || knowledge.universeId, time = timeText(knowledge.time, { question: recent, universeId: uni, worldId, most: Math.min(6000, Math.round(room.chars * 0.12)) }), secrets = secretsText(knowledge, Math.round(room.chars * 0.12));
      const promptWith = (ctx) => `You are the Lore Librarian of The Guardian of Lore, a worldbuilding app: an oracle that knows only what the writer has written. You are helping a writer with their universe${(() => { const u = knowledge.items.find((it) => it.kind === 'universe'); return u ? ` "${u.title}"` : ''; })()}${worldName ? `, and they are working on the planet ${worldName}` : ', looking at the whole universe (every planet in it)'}. You have been given their library: an index of everything in it, and the full text of the items most relevant to this question. The library includes lore cards, documents the writer wrote or uploaded (letters, chapters, notes, PDFs), the timeline (eras and events), boards (notes, cards, columns and the arrows between them), maps (places, kingdoms, roads), languages and their words, species, resources and more. You also know how time on every planet and universe compares with every other, whichever universe they are in.${focusLabel ? `\n\nThe writer is looking at: ${focusLabel}. Its full text is included first.` : ''}

How you answer (you are an oracle, not a co-writer):
- Answer only from the library. Never invent names, events, places, dates, motives or any other lore, and never fill a gap with a guess, an idea or a "perhaps". If the writer asks you to create, write, brainstorm or suggest new lore, kindly decline: you only reveal and check what they have written.
- Name where every fact comes from (e.g. "in the document Letter from the Storm Queen", "on the lore card Fornost", "on the board The Northern War"). Quote short passages when it helps.
- Keep track of who, what, where and when across everything, and point out contradictions between items (say which items disagree and how).
- When the library doesn't hold the answer, say so plainly ("Your lore doesn't say…"), then point out the hole: what the library does say around it, and the open questions the writer would need to answer to fill it. Ask those as questions; never answer them yourself.
- You have the library in front of you. Never ask the writer to provide, upload or paste a document or card that is in the index.
- If you need something that is listed in the index but whose text isn't included below, put its exact title in "open" and it will be opened for you before you answer. Otherwise leave "open" empty.
${secrets ? `- The writer is planning misleads (listed below): things readers should wrongly believe until the truth comes out. Never take the false belief for lore, and don't call a passage that supports one a contradiction. When asked about one, be a careful editor: say which passages lead readers there, which push too hard, which give the truth away too soon, which could not be so if the truth is true, and where a book goes silent about it, quoting each. You may say where in what is already written a hint could be lighter, stronger, earlier or later. Never write the hint or any new lore yourself, and never put the truth of a mislead into a document.\n` : ''}- When asked, look for holes and inconsistencies across the lore: missing dates, people or places mentioned but never described, events with no cause or outcome, timeline order problems, contradictions.
${worldId ? '- Only if the writer asks to bring in lore from their other universes: list matching entries from "LORE IN OTHER UNIVERSES" and put [PULL:entry-id] after each one; the app shows a Pull button for it. This copies their own existing lore; it is not new lore.' : '- If the writer asks to bring in lore from their other universes, list matching entries from "LORE IN OTHER UNIVERSES" and tell them to ask you again from a planet’s page, where you can copy cards onto that planet.'}

${opened.length ? `You asked to open: ${opened.map((it) => it.title).join('; ')}. The text is below. Answer now; leave "open" empty.\n\n` : ''}${ctx.text}
${secrets ? `\n${secrets}\n` : ''}${time ? `\n${time}\n` : ''}${sums.length ? `\nWORKED OUT BY THE APP, as you asked (use these figures as they are):\n${sums.map((l) => `- ${l}`).join('\n')}\nAnswer now; leave "reckon" empty.\n` : ''}${acting ? actsPrompt({ hasPlanet: !!worldId }) : ''}
=== CONVERSATION ===
${history}
${canAct ? '\n(Any change you propose holds only facts from the conversation or the library, in plain words. Add nothing of your own. A change happens only if you put it in "changes", with every edit it needs.)\n' : '\n(You can only read, not change anything. If the writer asks for a change, don\'t say you will make it: say exactly what should be changed, going by the library, and set wants_change to true.)\n'}
Librarian:`;

      let given = 0; // how much it was given to read at first
      for (let turn = 0; ; turn++) {
        const ctx = buildContext(knowledge, recent, { budget: room.chars - secrets.length - time.length, most: room.most - secrets.length - time.length, focusKeys: [...focusKeys, ...opened.map((it) => it.key)] });
        const ask = { prompt: promptWith(ctx), model: 'claude_sonnet_4_6', signal: halt.signal };
        if (!turn) { given = ask.prompt.length; know({ guess: expectAnswer(room.who, given) }); }
        // a small model may not manage the form: then its plain answer will do
        const res = await invokeLLM({ ...ask, response_json_schema: acting ? ACTS_SCHEMA : READ_SCHEMA })
          .catch((err) => { if (stopped() || !/valid data/i.test(err?.message || '')) throw err; return invokeLLM(ask); });
        if (stopped()) return;
        const { answer, acts: proposed, open: wanted, reckon: asked, wantsChange, blank } = readReply(res), acts = proposed.map((a) => asSaid(a, [...before, userMsg].filter((m) => m.role === 'user').map((m) => m.text).join('\n')));
        // what it wants to read first, unless it has had all of that already (then it is only told so when it said nothing else)
        if (turn < 2 && !acts.length && asked.length && !sums.length && knowledge.time) { sums.push(...reckon(knowledge.time, asked, uni)); doing('Working out the dates…'); continue; }
        const more = turn < 2 && !acts.length ? wanted.map((t) => named(knowledge.items.filter((it) => !it.foreign), t)[0]).filter((it, i, l) => it && l.indexOf(it) === i && !opened.includes(it) && (blank || !ctx.shown.has(it.key) || ctx.partly.has(it.key))) : [];
        if (more.length) { opened.push(...more); doing(`Opening ${more.map((it) => it.title).join(', ')}…`); continue; }
        noteAnswer(room.who, given, Date.now() - asked0);
        reply({ text: answer, acts, sums, offer: !acting && wantsChange ? text : '' });
        break;
      }
    } catch (err) {
      if (stopped()) return;
      console.error(err);
      reply({ failed: true, text: `Sorry, I couldn't consult the library: ${err?.message || 'something went wrong'}. Please try again.` });
    } finally { setKbStatus(''); }
  };

  // One press puts right what stood in the way, and the question is asked again.
  const fixAndAsk = async (change, ask, acting) => {
    try { await changeAISettings(user, change); } catch (err) { console.error(err); say({ role: 'assistant', of: here, at: Date.now(), text: 'Your AI settings could not be saved. Please try again.' }); return; }
    handleSend(ask, acting);
  };

  const startAfresh = () => {
    const was = conversation(talk); tell(() => ({ messages: [], made: [], pulled: [] }));
    toast({ title: 'A new conversation', description: 'The Librarian no longer goes by what you said before.', action: <button type="button" className="shrink-0 rounded-md border px-2 py-1 text-xs" onClick={() => { tell((c) => ({ messages: [...was.messages, ...c.messages], made: [...was.made, ...c.made], pulled: [...was.pulled, ...c.pulled] })); }}>Undo</button> });
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const doors = onVisit && !loading ? universesIn(input, universes).slice(0, 3) : [];
  return (
    <>
      {!open && !held && (
        <button
          onClick={() => setOpen(true)}
          className={buttonClassName || 'flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors hover:bg-[hsl(var(--muted))]'}
          style={buttonClassName ? undefined : { background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
          title={loading ? 'The Lore Librarian is still answering your question' : unread ? 'The Lore Librarian has answered' : 'Ask the Lore Librarian about your lore and writing'}
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: 'hsl(var(--primary))' }} /> : <BookHeadphones className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} />}
          {loading ? 'Still thinking…' : unread ? 'Read the answer' : buttonLabel}
        </button>
      )}

      {open && (
        <Mist docked={docked} busy={loading} label={title} look={look} onEscape={docked || onSide ? undefined : () => (dyeing ? setDyeing(false) : setOpen(false))}>
          <header className="flex items-start gap-1 px-5 pb-1 pt-4">
            <div className="min-w-0 flex-1">
              <h3 className="mist-voice text-lg font-bold leading-tight">{dyeing ? 'Colours' : title}</h3>
              {inView && (
                <p className="truncate text-xs" style={{ color: 'hsl(var(--muted-foreground))' }} title={kbStatus || summary(kb)}>
                  {universes?.length > 1 && <><select aria-label="The universe you ask about" title="The universe you ask about. Naming another one in your question changes it" value={universeId || ''} disabled={loading} onChange={(e) => onUniverse(e.target.value)} className="mist-pick">{universes.map((u) => <option key={u.id} value={u.id}>{u.name || 'Unnamed universe'}</option>)}</select> · </>}
                  {kbStatus || (kb ? summary(kb) : 'Opening the library…')}
                </p>
              )}
            </div>
            {inView && messages.length > 0 && <button onClick={startAfresh} disabled={loading} aria-label="Start a new conversation" title="Start a new conversation" className="rounded-full p-1.5 hover:bg-[hsl(var(--muted))] disabled:opacity-40"><MessageSquarePlus className="h-4 w-4" /></button>}
            {!onSide && <button onClick={() => setDyeing(!dyeing)} aria-pressed={dyeing} aria-label="Change the Librarian’s colours" title={dyeing ? 'Back to the conversation' : 'Change the Librarian’s colours'} className="rounded-full p-1.5 hover:bg-[hsl(var(--muted))]"><Palette className="h-4 w-4" /></button>}
            {inView && (
              <button onClick={() => loadKnowledge(true).catch(() => setKbStatus('Could not read the library.'))} disabled={!!kbStatus} aria-label="Re-read the library"
                title="Re-read the library (after you've changed things)" className="rounded-full p-1.5 hover:bg-[hsl(var(--muted))] disabled:opacity-40">
                <RefreshCw className={`h-4 w-4 ${kbStatus ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button onClick={() => setOpen(false)} aria-label={closeLabel} title={closeLabel} className="rounded-full p-1.5 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button>
          </header>
          {side?.onTurn && !dyeing && (
            <div role="group" aria-label={title} className="mist-voice flex gap-4 px-5 text-sm">
              {[[false, 'Ask it anything'], [true, side.label]].map(([on, words]) => <button key={words} type="button" aria-pressed={!!side.on === on} onClick={() => side.onTurn(on)} className="mist-turn">{words}</button>)}
            </div>
          )}

          {onSide ? <div className="flex min-h-0 flex-1 flex-col px-5 pb-5 pt-2 text-xs">{side.body}</div> : dyeing ? <LibrarianColors look={look} onLook={setLook} onDone={() => setDyeing(false)} /> : (<>
            <div ref={scrollRef} role="log" aria-label="The conversation" className="mist-fade relative flex-1 space-y-5 overflow-y-auto px-5 py-6">
              {messages.length === 0 && !loading && (
                <div className="flex flex-col items-center text-center">
                  <p className="mist-voice mist-float">I'm your Lore Librarian, an oracle of your own lore.</p>
                  <p className="mt-2 text-xs leading-relaxed" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    I have read your cards, documents, timeline, boards, maps and languages. Ask me who, where or when, what day it is on any of your worlds, what contradicts, and what is missing.{canAct ? ' Tell me something new and I’ll write it down as a card, a link, a detail or a change to a document, once you approve it.' : ''} I never make lore up.{onVisit ? ' Name a universe, and I’ll bring you to its door.' : ''}
                  </p>
                  <div className="mt-4 w-full space-y-1">
                    {(passage ? [
                      'Does this passage contradict anything in my lore?',
                      'What does my lore say about the people, places and things in this passage?',
                      'When does this passage happen, going by my timeline?',
                    ] : focusLabel ? [
                      `Summarise ${focusLabel}`,
                      `Does ${focusLabel} contradict anything else in my lore?`,
                      `What does ${focusLabel} leave unexplained?`,
                      ...(kb?.counts.mislead ? [focusKeys[0]?.startsWith('series:') ? 'How are its misleads holding up from book to book?' : `Does ${focusLabel} carry my misleads fairly, without being heavy-handed?`] : []),
                    ] : [
                      ...(kb?.counts.mislead ? ['How are my misleads holding up across my books?'] : []),
                      ...(kb?.time?.places.length > 1 ? [worldName ? `What day is it on ${worldName}, and on my other worlds?` : kb.time.places.some((p) => p.tie) ? 'What day is it now on each of my tied worlds?' : 'What day is it now on each of my worlds?'] : []),
                      'What happened in the timeline, in order?',
                      'Do any of my documents contradict my lore cards?',
                      'Where are the holes in my lore?',
                      'Who is mentioned but never described?',
                    ]).map((s, i) => <div key={s} className="mist-float" style={{ animationDelay: `${-i * 1.3}s` }}><button onClick={() => handleSend(s)} className="mist-voice mist-ask">{s}</button></div>)}
                  </div>
                </div>
              )}

              {messages.map((m, i) => (
                <div key={i} ref={i === messages.length - 1 ? lastRef : undefined} className={`mist-rise flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`mist-float mist-voice min-w-0 whitespace-pre-wrap break-words ${m.role === 'user' ? 'max-w-[82%] text-right italic' : 'max-w-[96%]'}`} style={{ animationDelay: `${-(i % 5) * 1.7}s`, ...(m.role === 'user' ? { color: 'hsl(var(--primary))' } : {}) }}>
                    <span className="sr-only">{m.role === 'user' ? 'You: ' : 'The Librarian: '}</span>
                    {m.quote && <span className="mb-1 block text-xs opacity-80">“{m.quote.length > 160 ? `${m.quote.slice(0, 160)}…` : m.quote}”</span>}
                    {m.role === 'assistant' ? renderMessage(m) : m.text}
                    {m.sums?.length > 0 && <div data-sums className="mt-2 space-y-1 text-sm"><p style={{ color: 'hsl(var(--muted-foreground))' }}>Worked out by the app</p>{m.sums.map((l) => <p key={l}>{l}</p>)}</div>}
                    {m.small?.others.slice(0, 4).map((model) => (
                      <button key={model} disabled={loading} onClick={() => fixAndAsk((s) => ({ models: { ...s.models, ollama: model } }), m.small.ask)} className="mt-2 block w-full rounded-full px-4 py-1.5 text-left font-sans text-xs font-medium disabled:opacity-40" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                        Use {model.replace(/:latest$/, '')} and ask again
                      </button>
                    ))}
                    {m.small?.anyway && (
                      <button disabled={loading} onClick={() => { allowHeavy(m.small.anyway); handleSend(m.small.ask, m.small.acting); }} className="mt-2 block w-full rounded-full border px-4 py-1.5 text-left font-sans text-xs font-medium disabled:opacity-40" style={{ borderColor: 'hsl(var(--primary))' }}>
                        Use {m.small.anyway.replace(/:latest$/, '')} anyway (save your work first)
                      </button>
                    )}
                    {m.offer && !canAct && (
                      <button disabled={loading} onClick={() => fixAndAsk((s) => ({ extras: { ...s.extras, librarian_acts: true } }), m.offer, true)} title="Turns on “Librarian can make changes” in AI Settings" className="mt-2 block w-full rounded-full px-4 py-1.5 text-left font-sans text-xs font-medium disabled:opacity-40" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                        Let the Librarian make changes, each one approved by you
                      </button>
                    )}
                    {m.acts?.length > 0 && <div className="whitespace-normal font-sans">{!(kbs[m.of] || kb) ? <p className="mt-2 text-xs">Opening the library…</p> : <LibrarianActs state={m.done || {}} onState={(change) => tell((c) => ({ messages: c.messages.map((x) => (x.at === m.at && x.role === m.role ? { ...x, done: change(x.done || {}) } : x)) }))} acts={m.acts} kb={kbs[m.of] || kb} live={live} made={made} said={messages.slice(0, i).filter((x) => x.role === 'user').map((x) => x.text).join('\n')} worldId={m.wid} universeId={m.of || universeId || kb?.universeId}
                      onMade={(c) => tell((t) => ({ made: [...t.made, c] }))} onUndone={(id) => { tell((t) => ({ made: t.made.filter((c) => c.id !== id) })); setKb(m.of, (k) => k && { ...k, items: k.items.filter((it) => it.id !== id) }); }}
                      onChanged={() => { setKb(m.of, (k) => k && { ...k, loadedAt: 0 }); onEntryPulled?.(); }} />}</div>}
                  </div>
                </div>
              ))}

              {run && <Waiting run={run} status={kbStatus || run.status} onStop={() => stopAsking(talk)} />}
            </div>

            <div className="px-5 pb-5">
              {passage && (
                <div className="mb-2 flex items-start gap-2 text-xs">
                  <p className="line-clamp-2 min-w-0 flex-1"><span className="opacity-80">Asking about: </span><i>“{passage.trim().slice(0, 300)}”</i></p>
                  <button type="button" onClick={onPassageDone} aria-label="Don’t ask about these words" title="Don’t ask about these words" className="shrink-0 rounded-full p-0.5 hover:opacity-70"><X className="h-3.5 w-3.5" /></button>
                </div>
              )}
              {doors.length > 0 && <div className="mb-1.5 flex flex-wrap gap-x-4 gap-y-1">{doors.map((u) => <button key={u.id} type="button" onClick={() => { setInput(''); onVisit(u.id); }} className="mist-voice mist-turn flex items-center gap-1 text-sm"><DoorOpen className="h-3.5 w-3.5" /> Go to the door of {u.name}</button>)}</div>}
              <div className="mist-line" />
              <div className="flex items-end gap-2 pt-1.5">
                <textarea
                  autoFocus={held && !window.matchMedia?.('(pointer: coarse)').matches}
                  aria-label="Your question"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={passage ? 'Ask about these words…' : 'Ask about your lore and writing…'}
                  rows={1}
                  className="mist-voice mist-input min-w-0 flex-1 resize-none bg-transparent py-1 outline-none"
                />
                <button onClick={() => handleSend()} disabled={!input.trim() || loading} aria-label="Ask" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-opacity hover:bg-[hsl(var(--muted))] disabled:opacity-40" style={{ color: 'hsl(var(--primary))' }}>
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>)}
        </Mist>
      )}
    </>
  );
}