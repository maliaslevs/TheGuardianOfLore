import React, { useState, useEffect, useRef, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { quietLast } from '@/lib/sea/cards';
import { fetchAll } from '@/lib/fetchAll';
import { Search, Globe2, BookOpen, Rocket, X } from 'lucide-react';
import { sanitizeHtml } from '@/lib/sanitizeHtml';

export default function UniverseSearchBar({ universeId, worlds, onSelectWorld, onSelectLore }) {
  const [query, setQuery] = useState('');
  const [loreEntries, setLoreEntries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const resultsRef = useRef(null);

  useEffect(() => {
    const fetchLore = async () => {
      if (!universeId || loreEntries.length > 0) return;
      try {
        const entries = await fetchAll(base44.entities.LoreEntry, { universe_id: universeId }, '-updated_date');
        setLoreEntries(quietLast(entries));
      } catch (e) { console.error(e); }
    };
    fetchLore();
  }, [universeId]);

  const results = useMemo(() => {
    if (!query.trim()) return { worlds: [], lore: [] };
    const q = query.toLowerCase();
    return {
      worlds: worlds
        .filter(w => w.name?.toLowerCase().includes(q) || w.description?.toLowerCase().includes(q))
        .slice(0, 6),
      lore: loreEntries
        .filter(e => e.title?.toLowerCase().includes(q) || e.body?.toLowerCase().includes(q) || e.custom_category?.toLowerCase().includes(q))
        .slice(0, 8),
    };
  }, [query, worlds, loreEntries]);

  const flatResults = useMemo(() => {
    const r = [];
    results.worlds.forEach(w => r.push({ type: 'world', data: w }));
    results.lore.forEach(e => r.push({ type: 'lore', data: e }));
    return r;
  }, [results]);

  useEffect(() => { setActiveIndex(0); }, [query]);

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(i => Math.min(i + 1, flatResults.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && flatResults[activeIndex]) {
      e.preventDefault();
      handleSelect(flatResults[activeIndex]);
    } else if (e.key === 'Escape') {
      setQuery('');
      inputRef.current?.blur();
    }
  };

  const handleSelect = (result) => {
    if (result.type === 'world' && onSelectWorld) onSelectWorld(result.data);
    if (result.type === 'lore' && onSelectLore) onSelectLore(result.data);
    setQuery('');
    setFocused(false);
    inputRef.current?.blur();
  };

  const totalResults = flatResults.length;
  const showResults = focused && query.trim().length > 0;

  return (
    <div className="relative w-full max-w-md">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" style={{ color: 'hsl(var(--foreground))' }} />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={e => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 200)}
          onKeyDown={handleKeyDown}
          placeholder="Search planets, lore entries..."
          className="w-full rounded-lg border pl-9 pr-8 py-2 text-sm outline-none transition-colors"
          style={{
            background: 'hsl(var(--popover))',
            borderColor: 'hsl(var(--border))',
            color: 'hsl(var(--foreground))',
          }}
        />
        {query && (
          <button onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 hover:bg-[hsl(var(--muted))]" style={{ color: 'hsl(var(--muted-foreground))' }}>
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {showResults && (
        <div
          ref={resultsRef}
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-96 overflow-y-auto rounded-lg border shadow-2xl"
          style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))' }}
        >
          {totalResults === 0 && (
            <div className="px-4 py-6 text-center text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
              No results for "{query}"
            </div>
          )}

          {results.worlds.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 border-b px-3 py-1.5 text-xs font-semibold uppercase tracking-wider" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
                <Globe2 className="h-3 w-3" /> Planets & Bodies
              </div>
              {results.worlds.map((w, i) => {
                const idx = flatResults.findIndex(r => r.type === 'world' && r.data.id === w.id);
                return (
                  <button
                    key={w.id}
                    onMouseDown={() => handleSelect({ type: 'world', data: w })}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors"
                    style={{ background: activeIndex === idx ? 'hsl(var(--muted))' : 'transparent' }}
                  >
                    <Rocket className="h-3.5 w-3.5 shrink-0 opacity-40" style={{ color: 'hsl(var(--foreground))' }} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium" style={{ color: 'hsl(var(--popover-foreground))' }}>{w.name}</div>
                      {w.description && <div className="truncate text-xs opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>{w.description}</div>}
                    </div>
                    <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium capitalize" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
                      {(w.planet_type || 'planet').replace('_', ' ')}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {results.lore.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 border-b px-3 py-1.5 text-xs font-semibold uppercase tracking-wider" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
                <BookOpen className="h-3 w-3" /> Lore Entries
              </div>
              {results.lore.map((e, i) => {
                const idx = flatResults.findIndex(r => r.type === 'lore' && r.data.id === e.id);
                return (
                  <button
                    key={e.id}
                    onMouseDown={() => handleSelect({ type: 'lore', data: e })}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors"
                    style={{ background: activeIndex === idx ? 'hsl(var(--muted))' : 'transparent' }}
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0 opacity-40" style={{ color: 'hsl(var(--foreground))' }} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium" style={{ color: 'hsl(var(--popover-foreground))' }}>{e.title}</div>
                      {e.body && (
                        <div className="truncate text-xs opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}
                          dangerouslySetInnerHTML={{ __html: sanitizeHtml(e.body.slice(0, 60)) }}
                        />
                      )}
                    </div>
                    <span className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium capitalize" style={{ background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
                      {e.custom_category || e.category}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}