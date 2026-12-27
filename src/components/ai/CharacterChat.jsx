import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MessageCircle, Send, X, Loader2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import CardThumb from '@/components/lore/CardThumb';
import { invokeLLM, contextBudget } from '@/lib/llm';
import { loreText } from '@/lib/loreKnowledge';

const muted = { color: 'hsl(var(--muted-foreground))' };
const parse = (s, or) => { try { return JSON.parse(s) ?? or; } catch { return or; } };
const NOTE = /\[Not on the card:([^\]]*)\]/gi; // how a gap in the card is pointed out

// Everyone and everything tied to this card: the cards it links to, those that link to it, and those named in its details.
function tiedTo(entry, all) {
  const ids = new Set((parse(entry.relationships, []) || []).map((r) => r.entry_id || r.target_id || r.id));
  const said = Object.values(parse(entry.structured_fields, {}) || {}).filter((v) => typeof v === 'string').flatMap((v) => v.split(',')).map((v) => v.trim().toLowerCase());
  return all.filter((e) => e.id !== entry.id && (ids.has(e.id) || said.includes((e.title || '').trim().toLowerCase())
    || (parse(e.relationships, []) || []).some((r) => (r.entry_id || r.target_id || r.id) === entry.id)));
}

// A talk with a character, who knows only what is on their card (and, if asked for, on the cards tied to it).
// For play and for finding their voice: nothing here is saved.
export default function CharacterChat({ entry, allEntries = [], worldName = '' }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [wider, setWider] = useState(false);
  const end = useRef(null), turn = useRef(0);
  const byId = useMemo(() => Object.fromEntries(allEntries.map((e) => [e.id, e])), [allEntries]);
  const tied = useMemo(() => tiedTo(entry, allEntries), [entry, allEntries]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages, loading]);
  useEffect(() => () => { turn.current = -1; }, []);

  const send = async (said) => {
    const text = (said ?? input).trim();
    if (!text || loading) return;
    const talk = [...messages.filter((m) => m.role !== 'error'), { role: 'user', text }];
    setMessages(talk); setInput(''); setLoading(true);
    const mine = ++turn.current;
    try {
      const budget = await contextBudget();
      const card = loreText(entry, byId).slice(0, Math.round(budget * 0.5)); let about = '', room = Math.min(60000, budget * 0.35);
      if (wider) for (const e of tied) { const t = `### ${e.title}\n${loreText(e, byId).slice(0, 3000)}\n\n`; if (t.length > room) break; about += t; room -= t.length; }
      const prompt = `You are playing ${entry.title}, a character from a writer's own world${worldName ? ` (the planet ${worldName})` : ''}, so that the writer can hear their voice. Everything you know is written below; the writer wrote it.

=== ${entry.title.toUpperCase()}: THEIR CARD ===
${card}
${about ? `\n=== PEOPLE, PLACES AND THINGS THEY KNOW ===\n${about}` : ''}
How to play them:
- Speak as ${entry.title}, in the first person, in a voice that fits their card. Keep it to a few sentences unless asked for more.
- You know only what is written above. Never make up facts: no new names, events, places, dates, family, secrets or powers. Mood, opinion and manner may follow from the card.
- When asked something it doesn't say, stay in character and don't answer it (they may shrug it off or turn the question round), then name what is missing in square brackets on its own line, for example [Not on the card: where they grew up]
- You know nothing of our world, or of being a character or an AI. If the writer speaks to you as the writer ("out of character"), answer plainly as their helper.
- Keep it fit for all ages: nothing sexual.
- What the writer says here is play, not a change to the card.

=== THE CONVERSATION ===
${talk.slice(-24).map((m) => `${m.role === 'user' ? 'Writer' : entry.title}: ${m.text}`).join('\n')}
${entry.title}:`;
      const res = await invokeLLM({ prompt, model: 'claude_sonnet_4_6' });
      if (turn.current !== mine) return;
      const reply = String(typeof res === 'string' ? res : res?.response || '').trim();
      if (!reply) throw new Error('no answer came back');
      setMessages((l) => [...l, { role: 'them', text: reply.startsWith(`${entry.title}:`) ? reply.slice(entry.title.length + 1).trim() : reply }]);
    } catch (err) {
      if (turn.current !== mine) return;
      console.error(err);
      setMessages((l) => [...l, { role: 'error', text: `They couldn’t answer: ${err?.message || 'something went wrong'}` }]);
    }
    setLoading(false);
  };
  const startOver = () => { turn.current += 1; setMessages([]); setLoading(false); };
  const show = (t) => <>{t.replace(NOTE, '').trim()}{[...t.matchAll(NOTE)].map((m, i) => <span key={i} className="mt-1.5 block border-t pt-1.5 text-xs italic" style={{ ...muted, borderColor: 'hsl(var(--border))' }}>Not on the card: {m[1].trim()}</span>)}</>;

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} className="gap-1"><MessageCircle className="h-3 w-3" /> Talk to them</Button>
      {open && (
        <div role="dialog" aria-label={`Talk to ${entry.title}`} onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}
          className="fixed right-6 top-20 z-50 flex h-[600px] max-h-[calc(100vh-6rem)] w-[440px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border shadow-2xl"
          style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--popover-foreground))' }}>
          <div className="flex items-center gap-2 border-b px-4 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
            <CardThumb entry={entry} className="h-9 w-9 rounded-lg" />
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-sm font-bold">{entry.title}</h3>
              <p className="text-xs" style={muted}>Played by AI. Nothing said here is saved as lore.</p>
            </div>
            <button onClick={startOver} title="Start over" aria-label="Start over" className="rounded-md p-1 hover:bg-[hsl(var(--muted))]" style={muted}><RotateCcw className="h-4 w-4" /></button>
            <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-md p-1 hover:bg-[hsl(var(--muted))]" style={muted}><X className="h-4 w-4" /></button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {!messages.length && (
              <div className="space-y-2 py-4 text-center">
                <p className="text-sm">Say hello to {entry.title}.</p>
                <p className="text-xs" style={muted}>They know only what is on their card. When you ask about something it doesn’t say, they’ll point out the gap instead of making it up.</p>
                {['Who are you?', 'What do you want most?', 'Who do you trust, and who don’t you?'].map((q) => (
                  <button key={q} onClick={() => send(q)} className="block w-full rounded-lg border px-3 py-2 text-left text-xs hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}>{q}</button>
                ))}
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className="max-w-[88%] whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-sm"
                  style={m.role === 'user' ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'hsl(var(--card))', color: m.role === 'error' ? 'hsl(var(--destructive))' : 'hsl(var(--card-foreground))', border: '1px solid hsl(var(--border))' }}>
                  {m.role === 'them' ? show(m.text) : m.text}
                </div>
              </div>
            ))}
            {loading && <div className="flex items-center gap-2 text-sm" style={muted}><Loader2 className="h-4 w-4 animate-spin" /> {entry.title} is thinking…</div>}
            <div ref={end} />
          </div>
          <div className="space-y-2 border-t p-3" style={{ borderColor: 'hsl(var(--border))' }}>
            {tied.length > 0 && (
              <label className="flex items-center gap-2 text-xs" style={muted}>
                <input type="checkbox" checked={wider} onChange={(e) => setWider(e.target.checked)} /> Also let them know the {tied.length === 1 ? 'card' : `${tied.length} cards`} tied to theirs
              </label>
            )}
            <div className="flex items-center gap-2">
              <textarea autoFocus aria-label={`Say something to ${entry.title}`} value={input} onChange={(e) => setInput(e.target.value)} rows={1} placeholder="Say something…"
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
                className="flex-1 resize-none rounded-lg border px-3 py-2 text-sm outline-none" style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }} />
              <button onClick={() => send()} disabled={!input.trim() || loading} aria-label="Send" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg disabled:opacity-30" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}><Send className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
