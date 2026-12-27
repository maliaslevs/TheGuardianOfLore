import React, { useState, useEffect } from 'react';
import { X, Search, Check } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

// Multi-select list of lore entries or timeline events to drop onto the board.
// Lore cards come from every planet in the universe (this planet's first),
// with a filter by planet.
export default function BoardItemPicker({ kind, universeId, worldId, onAdd, onClose, actionLabel = 'Add' }) {
  const [items, setItems] = useState(null);
  const [planets, setPlanets] = useState([]);
  const [planet, setPlanet] = useState('all');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState([]);
  const entity = kind === 'lore' ? base44.entities.LoreEntry : kind === 'map' ? base44.entities.WorldMap : base44.entities.TimelineEvent;
  const label = (r) => r.title || r.name || 'Untitled';

  useEffect(() => {
    if (kind === 'lore' && universeId) {
      (async () => {
        const worlds = await base44.entities.World.filter({ universe_id: universeId }, 'name').catch(() => []);
        setPlanets(worlds);
        const ids = worlds.map((w) => w.id);
        const [byWorld, byUniverse] = await Promise.all([
          ids.length ? base44.entities.LoreEntry.filter({ world_id: { $in: ids } }, 'title', 5000).catch(() => []) : [],
          base44.entities.LoreEntry.filter({ universe_id: universeId }, 'title', 5000).catch(() => []),
        ]);
        const seen = new Set();
        const all = [...byWorld, ...byUniverse].filter((r) => (seen.has(r.id) ? false : seen.add(r.id)));
        // this planet's cards first, then the others by planet and title
        const order = (r) => (r.world_id === worldId ? 0 : 1);
        all.sort((a, b) => order(a) - order(b) || label(a).localeCompare(label(b)));
        setItems(all);
      })();
      return;
    }
    const query = worldId ? { world_id: worldId } : { universe_id: universeId };
    entity.filter(query, kind === 'lore' ? 'title' : kind === 'map' ? 'name' : 'universal_stardate', 500).then(setItems);
  }, [kind]);

  const planetName = (id) => planets.find((w) => w.id === id)?.name || '';
  const shown = (items || []).filter((r) => label(r).toLowerCase().includes(q.toLowerCase()) && (planet === 'all' || r.world_id === planet));
  const toggle = (r) => setPicked((p) => (p.some((x) => x.id === r.id) ? p.filter((x) => x.id !== r.id) : [...p, r]));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[80vh] w-full max-w-md flex-col rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-bold text-card-foreground">{actionLabel} {kind === 'lore' ? 'lore cards' : kind === 'map' ? 'maps' : 'event cards'}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>
        <div className="relative px-5 pt-4">
          <Search className="absolute left-8 top-1/2 mt-2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="pl-9" autoFocus />
        </div>
        {kind === 'lore' && planets.length > 1 && (
          <div className="px-5 pt-2">
            <select value={planet} onChange={(e) => setPlanet(e.target.value)} title="Show cards from one planet"
              className="h-9 w-full rounded-md border border-border bg-transparent px-2 text-sm text-card-foreground">
              <option value="all">All planets</option>
              {planets.map((w) => <option key={w.id} value={w.id}>{w.name}{w.id === worldId ? ' (this planet)' : ''}</option>)}
            </select>
          </div>
        )}
        <div className="flex-1 overflow-y-auto px-3 py-3">
          {!items && <p className="p-4 text-center text-sm text-muted-foreground">Loading…</p>}
          {items && shown.length === 0 && <p className="p-4 text-center text-sm text-muted-foreground">Nothing found.</p>}
          {shown.map((r) => {
            const on = picked.some((x) => x.id === r.id);
            return (
              <button key={r.id} onClick={() => toggle(r)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-muted ${on ? 'bg-muted' : ''}`}>
                <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${on ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}>{on && <Check className="h-3 w-3" />}</span>
                <span className="flex-1 truncate text-card-foreground">{label(r)}</span>
                {kind === 'lore' && planets.length > 1 && r.world_id !== worldId && planetName(r.world_id) && (
                  <span className="max-w-[7rem] truncate rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground" title="From another planet">{planetName(r.world_id)}</span>
                )}
                {kind === 'lore' && <span className="text-[10px] uppercase text-muted-foreground">{r.category}</span>}
                {kind === 'map' && <span className="text-[10px] uppercase text-muted-foreground">{r.map_kind === 'floorplan' ? 'floorplan' : r.scale_type}</span>}
              </button>
            );
          })}
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!picked.length} onClick={() => onAdd(picked)}>{actionLabel} {picked.length || ''} {actionLabel === 'Add' ? 'card' : 'item'}{picked.length === 1 ? '' : 's'}</Button>
        </div>
      </div>
    </div>
  );
}