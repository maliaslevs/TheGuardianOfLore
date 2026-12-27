import React, { useState, useRef, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { BookHeadphones, Send, X, Loader2, Sparkles, Download, Check, RefreshCw } from 'lucide-react';
import { invokeLLM, contextBudget } from '@/lib/llm';
import { gatherKnowledge, buildContext, withLive } from '@/lib/loreKnowledge';
import { useAIExtra } from '@/lib/aiSettings';
import { ACTS_SCHEMA, actsPrompt, readReply } from '@/lib/ai/librarianActs';
import LibrarianActs from '@/components/ai/LibrarianActs';

const STALE_MS = 2 * 60 * 1000; // re-read the library if it's older than this when you ask

// The Lore Librarian reads everything in the universe (lore cards, documents
// and PDFs, the timeline, boards, maps, languages, species, resources…) and
// answers questions about it. `focusKeys` (e.g. ['document:<id>']) are always
// read in full first: the thing you're looking at. With `shown` and `onClose` it has no
// button of its own: something else opens it (the crystal ball or bell in a 3D room, or an editor's top bar).
// docked: it stands beside the page instead of over it · live(): the document being written, as it is now (see withLive)
// passage: words picked out in it, to ask about · onPassageDone(): let go of them
export default function LoreLibrarian({ worldId, universeId, worldName, entries, onEntryPulled, focusKeys = [], focusLabel = '', buttonLabel = 'Librarian', buttonClassName = '', shown, onClose, docked = false, live, passage = '', onPassageDone }) {
  const [own, setOwn] = useState(false), held = shown !== undefined, open = held ? shown : own, setOpen = (v) => (held ? !v && onClose?.() : setOwn(v));
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [kb, setKb] = useState(null);
  const [kbStatus, setKbStatus] = useState('');
  const kbLoading = useRef(null);
  const [pulledIds, setPulledIds] = useState(new Set());
  const [pullingId, setPullingId] = useState(null);
  const scrollRef = useRef(null);
  const canAct = useAIExtra('librarian_acts'); // may propose changes, each approved by the writer
  const [made, setMade] = useState([]);        // cards made from here

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // Reads the whole library (once, then again when it's out of date or on Refresh).
  const loadKnowledge = useCallback(async (force = false) => {
    if (!force && kb && Date.now() - kb.loadedAt < STALE_MS) return kb;
    if (kbLoading.current) return kbLoading.current;
    kbLoading.current = (async () => {
      try {
        const next = await gatherKnowledge({ worldId, universeId, onProgress: setKbStatus });
        setKb(next);
        setKbStatus('');
        return next;
      } finally { kbLoading.current = null; }
    })();
    return kbLoading.current;
  }, [kb, worldId, universeId]);

  useEffect(() => { if (open && !kb) loadKnowledge().catch((err) => { console.error(err); setKbStatus('Could not read the library.'); }); }, [open]); // eslint-disable-line

  const summary = (k) => {
    if (!k) return '';
    const c = k.counts;
    const bits = [[c.lore, 'lore card'], [c.document, 'document'], [c.event, 'event'], [c.board, 'board'], [c.map, 'map'], [c.language, 'language']]
      .filter(([n]) => n).map(([n, w]) => `${n} ${w}${n === 1 ? '' : 's'}`);
    return bits.length ? `Reading ${bits.join(', ')} and more` : 'The library is empty so far';
  };

  const handlePull = async (entryId) => {
    const entry = await base44.entities.LoreEntry.get(entryId).catch(() => null);
    if (!entry) return;
    setPullingId(entryId);
    try {
      const existing = entries?.find(e => e.title === entry.title && e.category === entry.category);
      const titleSuffix = existing ? ` (Imported)` : '';
      await base44.entities.LoreEntry.create({
        world_id: worldId,
        universe_id: universeId,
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
      setPulledIds(prev => new Set([...prev, entryId]));
      if (onEntryPulled) onEntryPulled();
    } catch (err) {
      console.error(err);
    }
    setPullingId(null);
  };

  const renderMessage = (text) => {
    const parts = text.split(/(\[PULL:[a-f0-9-]+\])/gi);
    return parts.map((part, i) => {
      const match = part.match(/^\[PULL:([a-f0-9-]+)\]$/i);
      if (match) {
        const entryId = match[1];
        if (!worldId) return null; // pulling copies a card onto a planet: only offered on a planet's pages
        const entry = kb?.items.find((it) => it.kind === 'lore' && it.id === entryId);
        if (!entry) return null;
        const pulled = pulledIds.has(entryId);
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
                onClick={() => handlePull(entryId)}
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
      return <span key={i}>{part}</span>;
    });
  };

  const handleSend = async (overrideText) => {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;
    const quote = passage.trim().slice(0, 6000), userMsg = { role: 'user', text, quote };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true); if (quote) onPassageDone?.();

    try {
      const knowledge = withLive(await loadKnowledge(), live?.());
      if (live) setKb(knowledge);
      const budget = await contextBudget();
      // what to look up: this question, plus the last couple asked (for follow-ups)
      const recent = [...messages.filter((m) => m.role === 'user').slice(-2).map((m) => `${m.text}\n${m.quote || ''}`), text, quote].join('\n');
      const ctx = buildContext(knowledge, recent, { budget, focusKeys });
      const history = [...messages, userMsg].slice(-12)
        .map((m) => `${m.role === 'user' ? 'User' : 'Librarian'}: ${m.quote ? `[about this passage, picked out in ${focusLabel || 'the text'}: “${m.quote}”] ` : ''}${m.text}${m.acts?.length ? ` [You proposed: ${m.acts.map((a) => `${a.do} ${a.card}${a.to ? ` → ${a.to}` : ''}`).join('; ')}]` : ''}`).join('\n');

      const systemPrompt = `You are the Lore Librarian of The Guardian of Lore, a worldbuilding app: an oracle that knows only what the writer has written. You are helping a writer with their universe${(() => { const u = knowledge.items.find((it) => it.kind === 'universe'); return u ? ` "${u.title}"` : ''; })()}${worldName ? `, and they are working on the planet ${worldName}` : ', looking at the whole universe (every planet in it)'}. You have been given their library: an index of everything in it, and the full text of the items most relevant to this question. The library includes lore cards, documents the writer wrote or uploaded (letters, chapters, notes, PDFs), the timeline (eras and events), boards (notes, cards, columns and the arrows between them), maps (places, kingdoms, roads), languages and their words, species, resources and more.${focusLabel ? `\n\nThe writer is looking at: ${focusLabel}. Its full text is included first.` : ''}

How you answer (you are an oracle, not a co-writer):
- Answer only from the library. Never invent names, events, places, dates, motives or any other lore, and never fill a gap with a guess, an idea or a "perhaps". If the writer asks you to create, write, brainstorm or suggest new lore, kindly decline: you only reveal and check what they have written.
- Name where every fact comes from (e.g. "in the document Letter from the Storm Queen", "on the lore card Fornost", "on the board The Northern War"). Quote short passages when it helps.
- Keep track of who, what, where and when across everything, and point out contradictions between items (say which items disagree and how).
- When the library doesn't hold the answer, say so plainly ("Your lore doesn't say…"), then point out the hole: what the library does say around it, and the open questions the writer would need to answer to fill it. Ask those as questions; never answer them yourself.
- If something is listed in the index but its text isn't included, say you can see it exists and suggest asking about it by name.
- When asked, look for holes and inconsistencies across the lore: missing dates, people or places mentioned but never described, events with no cause or outcome, timeline order problems, contradictions.
${worldId ? '- Only if the writer asks to bring in lore from their other universes: list matching entries from "LORE IN OTHER UNIVERSES" and put [PULL:entry-id] after each one; the app shows a Pull button for it. This copies their own existing lore; it is not new lore.' : '- If the writer asks to bring in lore from their other universes, list matching entries from "LORE IN OTHER UNIVERSES" and tell them to ask you again from a planet’s page, where you can copy cards onto that planet.'}

${ctx.text}
${canAct ? actsPrompt({ hasPlanet: !!worldId }) : ''}
=== CONVERSATION ===
${history}
${canAct ? '\n(Any change you propose holds only facts from the conversation or the library, in plain words. Add nothing of your own.)\n' : ''}
Librarian:`;

      const ask = { prompt: systemPrompt, model: 'claude_sonnet_4_6' };
      if (canAct) {
        // a small model may not manage the form with changes in it: then its plain answer will do
        const res = await invokeLLM({ ...ask, response_json_schema: ACTS_SCHEMA }).catch((err) => { if (!/valid data/i.test(err?.message || '')) throw err; return invokeLLM(ask); });
        const { answer, acts } = readReply(res);
        setMessages(prev => [...prev, { role: 'assistant', text: answer, acts }]);
      } else {
        const res = await invokeLLM(ask);
        const responseText = typeof res === 'string' ? res : (res?.response || JSON.stringify(res));
        setMessages(prev => [...prev, { role: 'assistant', text: responseText }]);
      }
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { role: 'assistant', text: `Sorry, I couldn't consult the library: ${err?.message || 'something went wrong'}. Please try again.` }]);
    }
    setLoading(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {!open && !held && (
        <button
          onClick={() => setOpen(true)}
          className={buttonClassName || 'flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors hover:bg-[hsl(var(--muted))]'}
          style={buttonClassName ? undefined : { background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
          title="Ask the Lore Librarian about your lore and writing"
        >
          <BookHeadphones className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} />
          {buttonLabel}
        </button>
      )}

      {open && (
        <div role="complementary" aria-label="Lore Librarian" className={docked ? 'librarian-dock flex flex-col overflow-hidden border-l' : 'fixed right-6 top-20 z-50 flex h-[600px] w-[440px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border shadow-2xl'}
          style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))' }}>
          <div className="flex items-center justify-between border-b px-4 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
                <BookHeadphones className="h-4 w-4" style={{ color: 'hsl(var(--primary-foreground))' }} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold" style={{ color: 'hsl(var(--popover-foreground))' }}>Lore Librarian</h3>
                <p className="max-w-[300px] truncate text-xs opacity-70" style={{ color: 'hsl(var(--muted-foreground))' }} title={kbStatus || summary(kb)}>
                  {kbStatus || (kb ? summary(kb) : 'Opening the library…')}
                </p>
              </div>
            </div>
            <button onClick={() => loadKnowledge(true).catch(() => setKbStatus('Could not read the library.'))} disabled={!!kbStatus}
              title="Re-read the library (after you've changed things)" className="ml-auto mr-1 rounded-md p-1 hover:bg-[hsl(var(--muted))] disabled:opacity-40" style={{ color: 'hsl(var(--muted-foreground))' }}>
              <RefreshCw className={`h-4 w-4 ${kbStatus ? 'animate-spin' : ''}`} />
            </button>
            <button onClick={() => setOpen(false)} aria-label="Close the Librarian" className="rounded-md p-1 hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--muted-foreground))' }}>
              <X className="h-4 w-4" />
            </button>
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 && !loading && (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <BookHeadphones className="mb-3 h-10 w-10 opacity-20" />
                <p className="text-sm font-medium" style={{ color: 'hsl(var(--popover-foreground))' }}>
                  I'm your Lore Librarian, an oracle of your own lore.
                </p>
                <p className="mt-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  I read your lore cards, documents, PDFs and spreadsheets, timeline, boards, maps, languages and more. Ask me anything about them: I'll answer from what you've written, point out contradictions, and show you the holes. {canAct ? 'I can also write down what you tell me: ask me to make a card, link two cards or fill in a detail, and I’ll show you each change to approve. I never make lore up.' : 'I never write new lore.'}
                </p>
                <div className="mt-4 w-full space-y-2">
                  {(passage ? [
                    'Does this passage contradict anything in my lore?',
                    'What does my lore say about the people, places and things in this passage?',
                    'When does this passage happen, going by my timeline?',
                  ] : focusLabel ? [
                    `Summarise ${focusLabel}`,
                    `Does ${focusLabel} contradict anything else in my lore?`,
                    `What does ${focusLabel} leave unexplained?`,
                  ] : [
                    'What happened in the timeline, in order?',
                    'Do any of my documents contradict my lore cards?',
                    'Where are the holes in my lore?',
                    'Who is mentioned but never described?',
                  ]).map(s => (
                    <button
                      key={s}
                      onClick={() => handleSend(s)}
                      className="flex w-full items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors hover:bg-[hsl(var(--muted))]"
                      style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}
                    >
                      <Sparkles className="mt-0.5 h-3 w-3 shrink-0 opacity-50" />
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className="max-w-[88%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap"
                  style={m.role === 'user'
                    ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                    : { background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))', border: '1px solid hsl(var(--border))' }
                  }
                >
                  {m.quote && <span className="mb-1 block border-l-2 border-current pl-2 text-xs italic opacity-80">{m.quote.length > 160 ? `${m.quote.slice(0, 160)}…` : m.quote}</span>}
                  {m.role === 'assistant' ? renderMessage(m.text) : m.text}
                  {m.acts?.length > 0 && <LibrarianActs acts={m.acts} kb={kb} made={made} said={messages.slice(0, i).filter((x) => x.role === 'user').map((x) => x.text).join('\n')} worldId={worldId} universeId={universeId || kb?.universeId}
                    onMade={(c) => setMade((l) => [...l, c])} onUndone={(id) => { setMade((l) => l.filter((c) => c.id !== id)); setKb((k) => k && { ...k, items: k.items.filter((it) => it.id !== id) }); }}
                    onChanged={() => { setKb((k) => k && { ...k, loadedAt: 0 }); onEntryPulled?.(); }} />}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                <Loader2 className="h-4 w-4 animate-spin" />
                {kbStatus || 'Reading the library…'}
              </div>
            )}
          </div>

          <div className="border-t p-3" style={{ borderColor: 'hsl(var(--border))' }}>
            {passage && (
              <div className="mb-2 flex items-start gap-2 rounded-md px-2 py-1.5 text-xs" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}>
                <p className="line-clamp-2 min-w-0 flex-1"><span className="opacity-70">Asking about: </span><i>“{passage.trim().slice(0, 300)}”</i></p>
                <button type="button" onClick={onPassageDone} aria-label="Don’t ask about these words" title="Don’t ask about these words" className="shrink-0 rounded p-0.5 hover:opacity-70"><X className="h-3.5 w-3.5" /></button>
              </div>
            )}
            <div className="flex items-center gap-2">
              <textarea
                autoFocus={held}
                aria-label="Your question"
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={passage ? 'Ask about these words…' : 'Ask about your lore and writing…'}
                rows={1}
                className="flex-1 resize-none rounded-lg border px-3 py-2 text-sm outline-none"
                style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
              />
              <button
                onClick={() => handleSend()}
                disabled={!input.trim() || loading}
                aria-label="Ask"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors disabled:opacity-30"
                style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}