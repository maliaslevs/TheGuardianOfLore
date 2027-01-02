import React, { useEffect, useMemo, useState } from 'react';
import { Search, Plus, BookOpen, MapPin } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// The kinds of card a new lore pin can make (as in the card editor).
export const PIN_CARD_CATEGORIES = [
  { value: 'location', label: 'Location & Places' },
  { value: 'character', label: 'Character & People' },
  { value: 'event', label: 'History & Events' },
  { value: 'faction', label: 'Faction / Order / Nation' },
  { value: 'artifact', label: 'Artifact & Object' },
  { value: 'religion', label: 'Religion & Faith' },
  { value: 'deity', label: 'Deity & Divine Being' },
  { value: 'species', label: 'Species & Flora/Fauna' },
  { value: 'magic_system', label: 'Magic System' },
  { value: 'recipe', label: 'Food Recipe' },
  { value: 'spell', label: 'Spell / Ritual Recipe' },
  { value: 'illness', label: 'Illness & Disease' },
  { value: 'curse', label: 'Curse' },
];
const catLabel = (e) => (e.category === 'custom' && e.custom_category) || PIN_CARD_CATEGORIES.find((c) => c.value === e.category)?.label.split(/ [&/]/)[0] || e.category || 'Card';

const muted = { color: 'hsl(var(--muted-foreground))' };
const tabStyle = (on) => (on
  ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
  : { color: 'hsl(var(--muted-foreground))' });

const PLACE_HINT = 'The card and the pin share one name, and the map fills in its continent, region and biome.';
const OTHER_HINT = 'The pin can have its own name (like “Birthplace of …”), and deleting or moving the pin keeps the card.';

// Placing a lore pin: make a new lore card for it or pick an existing one.
// onPlace({ card } | { newCard: { title, category } }, pinLabel) — or
// onPlace(null, null) to place a pin without a card.
// link: { what, title, category } to link a card to something else (a
// floorplan room or object) instead: no pin name, and wording to match.
export default function PinCardChooser({ open, worldId, onPlace, onCancel, link = null }) {
  const [tab, setTab] = useState('new');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('location');
  const [pinLabel, setPinLabel] = useState('');
  const [q, setQ] = useState('');
  const [cards, setCards] = useState(null);
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTab('new'); setTitle(link?.title || ''); setCategory(link?.category || 'location'); setPinLabel(''); setQ(''); setPicked(null); setBusy(false);
    base44.entities.LoreEntry.filter({ world_id: worldId }, 'title').then(setCards).catch(() => setCards([]));
  }, [open, worldId]);

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (cards || []).filter((c) => !term || `${c.title} ${catLabel(c)}`.toLowerCase().includes(term)).slice(0, 200);
  }, [cards, q]);

  const isPlace = tab === 'new' ? category === 'location' : picked?.category === 'location';
  const cardName = tab === 'new' ? title.trim() : picked?.title || '';
  const ready = tab === 'new' ? !!title.trim() : !!picked;

  const place = async () => {
    if (!ready || busy) return;
    setBusy(true);
    const label = isPlace ? cardName : (pinLabel.trim() || cardName);
    try { await onPlace(tab === 'new' ? { newCard: { title: title.trim(), category } } : { card: picked }, label); }
    finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{link ? 'Link a lore card' : 'Add a lore pin'}</DialogTitle>
          <DialogDescription>{link ? `Link the ${link.what} to a lore card: make a new one or choose one you already have.` : 'Link the pin to a lore card: make a new one or choose one you already have.'}</DialogDescription>
        </DialogHeader>

        <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
          <button onClick={() => setTab('new')} className="flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium" style={tabStyle(tab === 'new')}>
            <Plus className="h-4 w-4" /> New lore card
          </button>
          <button onClick={() => setTab('existing')} className="flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium" style={tabStyle(tab === 'existing')}>
            <BookOpen className="h-4 w-4" /> Existing card
          </button>
        </div>

        {tab === 'new' ? (
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium" style={muted}>Card name</label>
              <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={category === 'location' ? 'e.g. Rivendell' : 'e.g. Aragorn'}
                onKeyDown={(e) => { if (e.key === 'Enter') place(); }} className="mt-1" />
            </div>
            <div>
              <label className="text-xs font-medium" style={muted}>Kind of card</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)}
                className="mt-1 h-9 w-full rounded-md border px-2 text-sm"
                style={{ borderColor: 'hsl(var(--input))', background: 'hsl(var(--background))', color: 'hsl(var(--foreground))' }}>
                {PIN_CARD_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2 rounded-md border px-2" style={{ borderColor: 'hsl(var(--input))' }}>
              <Search className="h-3.5 w-3.5 shrink-0" style={muted} />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your lore cards…"
                className="h-9 w-full bg-transparent text-sm outline-none" style={{ color: 'hsl(var(--foreground))' }} />
            </div>
            <div className="max-h-60 overflow-y-auto rounded-md border p-1" style={{ borderColor: 'hsl(var(--border))' }}>
              {cards === null && <p className="px-2 py-3 text-xs" style={muted}>Loading…</p>}
              {cards && shown.length === 0 && <p className="px-2 py-3 text-xs" style={muted}>{q ? `No card matches “${q}”.` : 'This planet has no lore cards yet.'}</p>}
              {shown.map((c) => (
                <button key={c.id} onClick={() => { setPicked(c); setPinLabel(''); }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-[hsl(var(--muted))]"
                  style={picked?.id === c.id ? { background: 'hsl(var(--muted))', outline: '1px solid hsl(var(--primary))' } : {}}>
                  <span className="min-w-0 flex-1 truncate">{c.title || 'Untitled'}</span>
                  <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px]" style={{ background: 'hsl(var(--muted))', ...muted }}>{catLabel(c)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {ready && !isPlace && !link && (
          <div>
            <label className="text-xs font-medium" style={muted}>Pin name <span className="font-normal">(optional)</span></label>
            <Input value={pinLabel} onChange={(e) => setPinLabel(e.target.value)} placeholder={`e.g. Birthplace of ${cardName}`}
              onKeyDown={(e) => { if (e.key === 'Enter') place(); }} className="mt-1" />
          </div>
        )}
        {(tab === 'new' || picked) && !link && (
          <p className="flex items-start gap-1.5 text-xs" style={muted}>
            <MapPin className="mt-0.5 h-3 w-3 shrink-0" /> {isPlace ? PLACE_HINT : OTHER_HINT}
          </p>
        )}

        <DialogFooter className="items-center gap-2 sm:justify-between">
          {link ? <span /> : (
            <button onClick={() => onPlace(null, null)} className="text-xs underline-offset-2 hover:underline" style={muted}>
              Place without a card
            </button>
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onCancel}>Cancel</Button>
            <Button onClick={place} disabled={!ready || busy}>{link ? 'Link card' : 'Place pin'}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
