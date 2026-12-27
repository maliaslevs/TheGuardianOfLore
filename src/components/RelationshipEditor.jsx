import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Plus, Trash2, Search, X, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getTypesForCategory, getTypeInfo } from '@/lib/relationshipTypes';
import { findIncomingLinks } from '@/lib/incomingLoreLinks';
import IncomingLinkRows from '@/components/lore/IncomingLinkRows';

export default function RelationshipEditor({ worldId, universeId, currentEntryId, currentEntry, category, value = [], onChange }) {
  const [entries, setEntries] = useState([]);
  const [allEntries, setAllEntries] = useState([]);
  const [worlds, setWorlds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdder, setShowAdder] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [relType, setRelType] = useState('');
  const [customType, setCustomType] = useState('');
  const [note, setNote] = useState('');
  const [useCustom, setUseCustom] = useState(false);

  useEffect(() => {
    loadEntries();
  }, [worldId, universeId]);

  useEffect(() => {
    const types = getTypesForCategory(category);
    if (types.length > 0 && !useCustom) setRelType(types[0].type);
  }, [category]);

  const loadEntries = async () => {
    try {
      const [all, allWorlds] = await Promise.all([
        base44.entities.LoreEntry.filter({ universe_id: universeId }, 'title'),
        base44.entities.World.filter({ universe_id: universeId }),
      ]);
      setAllEntries(all);
      setEntries(all.filter(e => e.id !== currentEntryId));
      setWorlds(allWorlds);
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const worldName = (wid) => worlds.find(w => w.id === wid)?.name || 'Unknown World';

  const types = getTypesForCategory(category);

  const handleAdd = () => {
    if (!selectedEntry) return;
    const type = useCustom ? customType.trim().replace(/\s+/g, '_') : relType;
    if (!type) return;
    onChange([...value, { entry_id: selectedEntry.id, type, note: note.trim(), entry: selectedEntry }]);
    setSelectedEntry(null);
    setNote('');
    setCustomType('');
    setUseCustom(false);
    setShowAdder(false);
    setSearch('');
  };

  const handleRemove = (idx) => {
    onChange(value.filter((_, i) => i !== idx));
  };

  const incoming = findIncomingLinks(currentEntry, allEntries, worldId, value.map(r => r.entry_id));

  // Copies of one card on several planets show once, preferring this planet's copy
  const ownRoot = currentEntry ? (currentEntry.source_record_id || currentEntry.id) : null;
  const unique = new Map();
  for (const e of entries) {
    const root = e.source_record_id || e.id;
    if (root === ownRoot) continue;
    const prev = unique.get(root);
    if (!prev || (e.world_id === worldId && prev.world_id !== worldId)) unique.set(root, e);
  }
  const filtered = [...unique.values()].filter(e => !search || e.title.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>Linked Entries</span>
        <Button variant="outline" size="sm" onClick={() => setShowAdder(!showAdder)} className="gap-1">
          <Plus className="h-3 w-3" /> Link Entry
        </Button>
      </div>

      {value.length === 0 && incoming.length === 0 && !showAdder && (
        <p className="text-xs italic py-3" style={{ color: 'hsl(var(--muted-foreground))' }}>
          No linked entries yet. Link characters, locations, factions, and more to build a connected world.
        </p>
      )}

      {value.length > 0 && (
        <div className="space-y-2">
          {value.map((rel, idx) => {
            const info = getTypeInfo(rel.type, category);
            const entry = rel.entry || entries.find(e => e.id === rel.entry_id);
            return (
              <div key={idx} className="flex items-center gap-2 rounded-lg border p-2" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
                <div className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: info.color }} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-sm">
                    <span className="text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>{info.label}</span>
                    <span className="font-medium truncate" style={{ color: 'hsl(var(--card-foreground))' }}>{entry?.title || 'Unknown'}</span>
                  </div>
                  {rel.note && <p className="text-xs mt-0.5 italic" style={{ color: 'hsl(var(--muted-foreground))' }}>{rel.note}</p>}
                </div>
                <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
                  {entry?.world_id && entry.world_id !== worldId && (
                    <span className="text-[10px] rounded-full px-1.5 py-0.5" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                      {worldName(entry.world_id)}
                    </span>
                  )}
                  <span className="text-xs capitalize rounded-full px-2 py-0.5" style={{ background: 'hsl(var(--card))', color: 'hsl(var(--muted-foreground))' }}>
                    {entry?.category}
                  </span>
                </div>
                <button onClick={() => handleRemove(idx)} className="p-1 rounded hover:bg-[hsl(var(--destructive))]/10 text-red-500">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {incoming.length > 0 && (
        <div className="mt-2">
          <IncomingLinkRows rows={incoming} worldId={worldId} worlds={worlds} />
        </div>
      )}

      {showAdder && (
        <div className="mt-2 rounded-lg border p-3 space-y-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
          {/* Entry search */}
          <div>
            <label className="text-xs font-medium uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>Select Entry</label>
            {selectedEntry ? (
              <div className="mt-1 flex items-center gap-2 rounded-lg border p-2" style={{ borderColor: 'hsl(var(--primary))' }}>
                {selectedEntry.cover_image && <img src={selectedEntry.cover_image} alt="" className="h-8 w-8 rounded object-cover" />}
                <div className="flex-1">
                  <p className="text-sm font-medium" style={{ color: 'hsl(var(--card-foreground))' }}>{selectedEntry.title}</p>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>{selectedEntry.category}</span>
                    {selectedEntry.world_id !== worldId && (
                      <span className="text-[10px] rounded-full px-1.5 py-0.5" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                        {worldName(selectedEntry.world_id)}
                      </span>
                    )}
                  </div>
                </div>
                <button onClick={() => setSelectedEntry(null)} className="p-1"><X className="h-4 w-4" /></button>
              </div>
            ) : (
              <div className="mt-1">
                <div className="relative">
                  <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-40" />
                  <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search entries..." className="pl-7 text-sm" autoFocus />
                </div>
                {search && (
                  <div className="mt-1 max-h-40 overflow-y-auto rounded-lg border" style={{ borderColor: 'hsl(var(--border))' }}>
                    {filtered.length === 0 ? (
                      <p className="p-2 text-xs text-center" style={{ color: 'hsl(var(--muted-foreground))' }}>No entries found</p>
                    ) : filtered.slice(0, 10).map(e => (
                      <button key={e.id} onClick={() => { setSelectedEntry(e); setSearch(''); }}
                        className="flex w-full items-center gap-2 border-b px-2 py-1.5 text-left last:border-0 hover:bg-[hsl(var(--muted))]"
                        style={{ borderColor: 'hsl(var(--border))' }}>
                        {e.cover_image && <img src={e.cover_image} alt="" className="h-6 w-6 rounded object-cover" />}
                        <span className="text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>{e.title}</span>
                        {e.world_id !== worldId && (
                          <span className="text-[10px] rounded-full px-1.5 py-0.5" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
                            {worldName(e.world_id)}
                          </span>
                        )}
                        <span className="ml-auto text-xs capitalize" style={{ color: 'hsl(var(--muted-foreground))' }}>{e.category}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Relationship type */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>Relationship Type</label>
              <button onClick={() => setUseCustom(!useCustom)} className="text-xs underline" style={{ color: 'hsl(var(--primary))' }}>
                {useCustom ? 'Use presets' : 'Custom type'}
              </button>
            </div>
            {useCustom ? (
              <Input value={customType} onChange={e => setCustomType(e.target.value)} placeholder="e.g. sworn enemy of" className="mt-1 text-sm" />
            ) : (
              <div className="mt-1 flex flex-wrap gap-1.5">
                {types.map(t => (
                  <button key={t.type} onClick={() => setRelType(t.type)}
                    className="flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors"
                    style={{
                      borderColor: relType === t.type ? t.color : 'hsl(var(--border))',
                      background: relType === t.type ? t.color + '22' : 'transparent',
                      color: relType === t.type ? t.color : 'hsl(var(--muted-foreground))',
                    }}>
                    <div className="h-1.5 w-1.5 rounded-full" style={{ background: t.color }} />
                    {t.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Note */}
          <div>
            <label className="text-xs font-medium uppercase tracking-wider" style={{ color: 'hsl(var(--muted-foreground))' }}>Note (optional)</label>
            <Input value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Met during the War of Burning Skies" className="mt-1 text-sm" />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => { setShowAdder(false); setSelectedEntry(null); setNote(''); setCustomType(''); setUseCustom(false); }}>Cancel</Button>
            <Button size="sm" onClick={handleAdd} disabled={!selectedEntry || (!useCustom && !relType) || (useCustom && !customType.trim())}>Add Link</Button>
          </div>
        </div>
      )}
    </div>
  );
}