import React, { useState, useEffect, useMemo } from 'react';
import { Search, X, Link2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';

const CATEGORY_COLORS = {
  character: '#3B82F6',
  location: '#10B981',
  faction: '#F59E0B',
  artifact: '#8B5CF6',
  event: '#EF4444',
  history: '#6B7280',
  religion: '#EC4899',
  deity: '#EAB308',
  species: '#14B8A6',
  magic_system: '#F97316',
  recipe: '#EA580C',
  spell: '#9333EA',
  illness: '#65A30D',
  curse: '#BE185D',
  custom: '#64748B',
};

export default function LoreLinker({ universeId, worldId, selectedIds = [], onChange }) {
  const [loreEntries, setLoreEntries] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!universeId) { setLoading(false); return; }
    loadLore();
  }, [universeId, worldId]);

  const loadLore = async () => {
    try {
      const filter = worldId ? { universe_id: universeId, world_id: worldId } : { universe_id: universeId };
      const entries = await base44.entities.LoreEntry.filter(filter);
      setLoreEntries(entries);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const filtered = useMemo(() => {
    if (!search.trim()) return loreEntries;
    const q = search.toLowerCase();
    return loreEntries.filter(e => e.title?.toLowerCase().includes(q) || e.category?.toLowerCase().includes(q));
  }, [loreEntries, search]);

  const toggleLink = (entryId) => {
    if (selectedSet.has(entryId)) {
      onChange(selectedIds.filter(id => id !== entryId));
    } else {
      onChange([...selectedIds, entryId]);
    }
  };

  const linkedEntries = loreEntries.filter(e => selectedSet.has(e.id));

  if (loading) {
    return <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>Loading lore entries...</p>;
  }

  if (loreEntries.length === 0) {
    return (
      <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
        No lore entries found {worldId ? 'for this world' : 'in this universe'}. Create lore entries in the Lore Library first.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {/* Linked entries as chips */}
      {linkedEntries.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {linkedEntries.map(entry => (
            <span key={entry.id} className="flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
              style={{ background: CATEGORY_COLORS[entry.category] || '#64748B', color: 'white' }}>
              {entry.title}
              <button onClick={() => toggleLink(entry.id)} className="ml-0.5 rounded-full hover:bg-white/20 p-0.5">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" />
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search lore entries to link..." className="pl-9" />
      </div>

      {/* Entry list */}
      <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border p-2" style={{ borderColor: 'hsl(var(--border))' }}>
        {filtered.length === 0 ? (
          <p className="py-4 text-center text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>No matches.</p>
        ) : (
          filtered.map(entry => {
            const isSelected = selectedSet.has(entry.id);
            return (
              <button key={entry.id} onClick={() => toggleLink(entry.id)}
                className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left text-sm transition-colors hover:bg-[hsl(var(--muted))]"
                style={isSelected ? { background: 'hsl(var(--muted))' } : {}}>
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: CATEGORY_COLORS[entry.category] || '#64748B' }} />
                <span className="flex-1 truncate" style={{ color: 'hsl(var(--foreground))' }}>{entry.title}</span>
                <span className="text-xs capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>{entry.category}</span>
                <Link2 className="h-3.5 w-3.5 shrink-0" style={{ color: isSelected ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))', opacity: isSelected ? 1 : 0.3 }} />
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}