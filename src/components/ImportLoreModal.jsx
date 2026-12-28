import LoadingTale from '@/components/LoadingTale';
import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { untouched } from '@/lib/sea/cards';
import { fetchAll } from '@/lib/fetchAll';
import { X, Search, Sparkles, Download, Check, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CATEGORY_ICONS, CATEGORY_COLORS } from '@/components/LoreCard';
import { linkCardToWorld } from '@/lib/linkedLore';
import { LORE_FILTERS } from '@/lib/loreCategoryList';
import { customKey, matchesCategory } from '@/hooks/useLoreCategories';

export default function ImportLoreModal({ currentWorldId, currentUniverseId, onClose, onImported }) {
  const [entries, setEntries] = useState([]);
  const [universes, setUniverses] = useState([]);
  const [worlds, setWorlds] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [universeFilter, setUniverseFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(new Set());
  const [imported, setImported] = useState(new Set());

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [us, ws, allEntries] = await Promise.all([
        base44.entities.Universe.list('-created_date'),
        base44.entities.World.list(),
        fetchAll(base44.entities.LoreEntry, null, '-updated_date'),
      ]);
      setUniverses(us);
      setWorlds(ws);
      // Show each card once: only originals, one per name and category.
      const keyOf = (e) => `${e.universe_id}|${(e.title || '').trim().toLowerCase()}|${e.category}`;
      const here = allEntries.filter(e => e.world_id === currentWorldId);
      const hereKeys = new Set(here.map(keyOf));
      const hereRoots = new Set(here.map(e => e.source_record_id).filter(Boolean));
      const seen = new Set();
      const roots = [...allEntries].reverse().filter(e => {
        if (!e.world_id || e.world_id === currentWorldId || e.source_record_id || e.is_multiversal_copy || untouched(e)) return false; // (every planet has its own sea creatures)
        const k = keyOf(e);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      }).reverse();
      setEntries(roots);
      setImported(new Set(roots.filter(e => hereRoots.has(e.id) || hereKeys.has(keyOf(e))).map(e => e.id)));
    } catch (err) { console.error(err); }
    setLoading(false);
  };

  const universeName = (uid) => universes.find(u => u.id === uid)?.name || 'Unknown';
  const worldName = (wid) => worlds.find(w => w.id === wid)?.name || '';

  const filtered = useMemo(() => {
    let result = entries;
    result = result.filter(e => matchesCategory(e, category));
    if (universeFilter !== 'all') result = result.filter(e => e.universe_id === universeFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(e =>
        e.title?.toLowerCase().includes(q) ||
        e.body?.toLowerCase().includes(q) ||
        e.custom_category?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [entries, search, category, universeFilter]);

  const handleImport = async (entry) => {
    if (importing.has(entry.id)) return;
    setImporting(prev => new Set(prev).add(entry.id));
    try {
      await linkCardToWorld(entry, { id: currentWorldId, universe_id: currentUniverseId });
      setImported(prev => new Set(prev).add(entry.id));
    } catch (err) { console.error(err); }
    setImporting(prev => { const s = new Set(prev); s.delete(entry.id); return s; });
  };

  const handleImportAll = async () => {
    for (const entry of filtered) {
      if (!imported.has(entry.id)) await handleImport(entry);
    }
    onImported();
  };

  // (only the categories these cards are in)
  const own = [...new Set(entries.filter(e => e.category === 'custom' && e.custom_category).map(e => e.custom_category))].sort((x, y) => x.localeCompare(y));
  const categories = [...LORE_FILTERS, ...own.map(n => ({ value: customKey(n), label: `✨ ${n}` }))].filter(c => c.value === 'all' || entries.some(e => matchesCategory(e, c.value)));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex h-[80vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold" style={{ color: 'hsl(var(--card-foreground))' }}>
              <Sparkles className="h-5 w-5" style={{ color: 'hsl(var(--primary))' }} /> Import from Multiversal Library
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Browse lore cards from all universes and import them into this world
            </p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-5 w-5" /></Button>
        </div>

        <div className="flex items-center gap-3 border-b px-6 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" style={{ color: 'hsl(var(--foreground))' }} />
            <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search lore..." className="pl-9" />
          </div>
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 opacity-50" />
            <select
              value={universeFilter}
              onChange={e => setUniverseFilter(e.target.value)}
              className="rounded-lg border px-3 py-2 text-sm"
              style={{ background: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}
            >
              <option value="all">All Universes</option>
              {universes.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 border-b px-6 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
          {categories.map(c => (
            <button
              key={c.value}
              onClick={() => setCategory(c.value)}
              className="rounded-lg px-2.5 py-1 text-xs font-medium transition-colors"
              style={category === c.value
                ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}
            >
              {c.label}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
              {imported.size} imported · {filtered.length} shown
            </span>
            {filtered.length > 0 && (
              <Button variant="outline" size="sm" onClick={handleImportAll} className="gap-1.5">
                <Download className="h-3.5 w-3.5" /> Import All
              </Button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-32">
              <LoadingTale />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <Sparkles className="mb-3 h-10 w-10 opacity-20" />
              <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No lore cards to import.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map(entry => {
                const Icon = CATEGORY_ICONS[entry.category] || Sparkles;
                const color = CATEGORY_COLORS[entry.category] || '#6b7280';
                const fields = (() => { try { return entry.structured_fields ? JSON.parse(entry.structured_fields) : {}; } catch { return {}; } })();
                const fieldEntries = Object.entries(fields).slice(0, 2);
                const isImported = imported.has(entry.id);
                const isImporting = importing.has(entry.id);

                return (
                  <div key={entry.id}
                    className="overflow-hidden rounded-xl border transition-all"
                    style={{ borderColor: isImported ? 'hsl(var(--primary))' : 'hsl(var(--border))', background: 'hsl(var(--background))' }}
                  >
                    {entry.cover_image && (
                      <div className="relative h-24 overflow-hidden">
                        <img src={entry.cover_image} alt={entry.title} className="h-full w-full object-cover" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                      </div>
                    )}
                    <div className="p-3">
                      <div className="mb-1.5 flex items-center gap-1.5">
                        <span className="flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium" style={{ background: `${color}22`, color }}>
                          <Icon className="h-2.5 w-2.5" />
                          {entry.custom_category || entry.category}
                        </span>
                      </div>
                      <h3 className="mb-1 text-sm font-bold leading-tight" style={{ color: 'hsl(var(--foreground))' }}>{entry.title}</h3>
                      <p className="mb-2 text-[10px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
                        {universeName(entry.universe_id)}
                        {worldName(entry.world_id) && ` · ${worldName(entry.world_id)}`}
                      </p>
                      {fieldEntries.length > 0 && (
                        <div className="mb-2 space-y-0.5">
                          {fieldEntries.map(([k, v]) => (
                            <div key={k} className="text-[10px]">
                              <span className="font-medium opacity-60">{k}:</span> <span className="opacity-80">{String(v).slice(0, 30)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      <button
                        onClick={() => handleImport(entry)}
                        disabled={isImported || isImporting}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50"
                        style={isImported
                          ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                          : { background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' }}
                      >
                        {isImported ? <><Check className="h-3 w-3" /> Imported</> : isImporting ? 'Importing...' : <><Download className="h-3 w-3" /> Import</>}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t px-6 py-4" style={{ borderColor: 'hsl(var(--border))' }}>
          <Button variant="outline" onClick={onClose}>Done</Button>
          {imported.size > 0 && (
            <Button onClick={onImported} className="gap-2">
              <Check className="h-4 w-4" /> Finish ({imported.size} imported)
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}