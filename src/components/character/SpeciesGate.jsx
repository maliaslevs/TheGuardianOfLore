import React, { useMemo, useState } from 'react';
import { Check, Loader2, Plus, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RACE_PRESETS } from '@/lib/character/racePresets';
import { fieldsOf, guessKind, lookOfKind, readSpecies, speciesNames } from '@/lib/character/species';
import { templateFieldsJson } from '@/lib/loreTemplates';

// Asks which species a character is, before they are made: from the cards there are, or a new one.
export default function SpeciesGate({ entry, cards, failed, onRetry, onChosen, onClose }) {
  const written = speciesNames(entry)[0] || '', [search, setSearch] = useState(''), [name, setName] = useState(written), [kind, setKind] = useState(''), [busy, setBusy] = useState(''), [error, setError] = useState('');
  const list = useMemo(() => { const seen = new Set(), q = search.trim().toLowerCase(); return cards.filter((c) => c.title && c.species_subtype !== 'plant' && (!q || c.title.toLowerCase().includes(q))).sort((x, y) => (y.world_id === entry.world_id) - (x.world_id === entry.world_id) || !!y.is_sentient - !!x.is_sentient || x.title.localeCompare(y.title)).filter((c) => { const k = c.title.trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }); }, [cards, search, entry.world_id]);
  const isOne = kind || guessKind(name), taken = cards.find((c) => c.title?.trim().toLowerCase() === name.trim().toLowerCase());
  const choose = async (card, id) => {
    setBusy(id); setError('');
    try {
      const made = card || await base44.entities.LoreEntry.create({ world_id: entry.world_id, universe_id: entry.universe_id, title: name.trim(), category: 'species', species_subtype: 'animal', is_sentient: true, structured_fields: templateFieldsJson('species', {}, { subtype: 'animal', sentient: true }), appearance: JSON.stringify(lookOfKind(isOne)) });
      const now = await base44.entities.LoreEntry.get(entry.id), updated = await base44.entities.LoreEntry.update(entry.id, { structured_fields: JSON.stringify({ ...fieldsOf(now), Species: made.title }) }); onChosen(updated, made);
    } catch (err) { console.error('The species was not saved', err); setError('That could not be saved just now. Please try again.'); setBusy(''); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Choose a species">
      <div className="flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
        <div className="flex items-start gap-3 border-b border-border p-4">
          <div className="min-w-0 flex-1"><h2 className="truncate text-lg font-bold text-foreground">What species is {entry.title}?</h2><p className="text-sm text-muted-foreground">They begin with the body of their species, and stay within its sizes.</p></div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></Button>
        </div>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
          {failed && <p role="alert" className="text-sm text-destructive">Your species could not be loaded. <button type="button" className="underline" onClick={onRetry}>Try again</button></p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {cards.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Your species</p>
              {cards.length > 8 && <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search your species…" aria-label="Search your species" />}
              <div className="max-h-56 space-y-1 overflow-y-auto">
                {list.map((c) => <button key={c.id} type="button" disabled={!!busy} onClick={() => choose(c, c.id)} className="flex w-full items-center gap-2 rounded-md border border-border px-3 py-2 text-left text-sm text-foreground hover:bg-muted disabled:opacity-60"><span className="flex-1 truncate">{c.title}</span><span className="text-xs text-muted-foreground">{readSpecies(c).given ? '3D model' : ''}</span>{busy === c.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4 opacity-0" />}</button>)}
                {!list.length && <p className="text-sm text-muted-foreground">None match that.</p>}
              </div>
            </div>
          )}
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{cards.length ? 'Or a new species' : 'Name their species'}</p>
            {written && !cards.some((c) => c.title?.toLowerCase() === written.toLowerCase()) && <p className="text-xs text-muted-foreground">Their card says “{written}”, which has no card of its own yet.</p>}
            <Input value={name} onChange={(e) => setName(e.target.value.slice(0, 80))} placeholder="e.g. Human, Moon Elf" aria-label="Name of the new species" />
            <label className="block text-xs text-muted-foreground">Body to begin with
              <select value={isOne} onChange={(e) => setKind(e.target.value)} className="mt-1 h-9 w-full rounded-md border border-input bg-card px-2 text-sm text-foreground">{RACE_PRESETS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
            {taken ? <Button onClick={() => choose(taken, 'new')} disabled={!!busy}>Use “{taken.title}”</Button> : <Button onClick={() => choose(null, 'new')} disabled={!name.trim() || !!busy || failed} className="gap-1.5">{busy === 'new' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Make this species</Button>}
            <p className="text-xs text-muted-foreground">It becomes a species card in your Lore Library, where you can change its model and its sizes.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
