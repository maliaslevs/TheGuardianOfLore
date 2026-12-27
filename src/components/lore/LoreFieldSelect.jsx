import React, { useState } from 'react';
import { Check, ChevronsUpDown, Plus, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { splitValues, joinValues } from '@/lib/loreFieldOptions';

// Searchable single/multi select for a structured lore field. Accepts typed custom values.
// `groups` ({ [option]: 'Characters' | 'Fauna' | 'Planets'… }) sorts the options
// under a heading per kind, with a row of tabs to show one kind at a time.
export default function LoreFieldSelect({ value, onChange, options, multi, groups = null }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('all');
  const selected = multi ? splitValues(value) : (value ? [value] : []);
  const all = [...new Set([...options, ...selected])];
  const q = query.trim();
  const canAdd = q && !all.some(o => o.toLowerCase() === q.toLowerCase());
  // options under their kind's heading (kinds in the order they first come;
  // names A–Z within a kind); typed or preset values go under "Other"
  const groupOf = (o) => groups?.[o] || 'Other';
  const sections = [];
  if (groups) {
    for (const o of all) {
      const g = groupOf(o);
      let sec = sections.find(x => x.label === g);
      if (!sec) sections.push(sec = { label: g, items: [] });
      sec.items.push(o);
    }
    const other = sections.findIndex(x => x.label === 'Other');
    if (other >= 0) sections.push(...sections.splice(other, 1));
    sections.forEach(x => x.items.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })));
  } else sections.push({ label: '', items: all });
  const tabs = sections.length > 1 ? sections : [];
  const shown = tab === 'all' || !tabs.some(x => x.label === tab) ? sections : sections.filter(x => x.label === tab);

  const pick = (opt) => {
    if (multi) {
      const next = selected.includes(opt) ? selected.filter(s => s !== opt) : [...selected, opt];
      onChange(joinValues(next));
    } else {
      onChange(selected[0] === opt ? '' : opt);
      setOpen(false);
    }
    setQuery('');
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="flex min-h-9 flex-1 flex-wrap items-center gap-1 rounded-md border px-2 py-1 text-left text-sm"
          style={{ borderColor: 'hsl(var(--input))', color: 'hsl(var(--foreground))' }}>
          {selected.length === 0 && <span style={{ color: 'hsl(var(--muted-foreground))' }}>Select…</span>}
          {multi ? selected.map(s => (
            <span key={s} className="flex items-center gap-1 rounded px-1.5 py-0.5 text-xs" style={{ background: 'hsl(var(--muted))' }}>
              {s}
              <X className="h-3 w-3 cursor-pointer opacity-60 hover:opacity-100" onClick={e => { e.stopPropagation(); pick(s); }} />
            </span>
          )) : selected[0]}
          <ChevronsUpDown className="ml-auto h-3.5 w-3.5 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="start">
        <Command>
          <CommandInput value={query} onValueChange={setQuery} placeholder="Search or type…" />
          {tabs.length > 0 && (
            <div className="flex flex-wrap gap-1 border-b px-2 py-1.5" style={{ borderColor: 'hsl(var(--border))' }}>
              {[{ label: 'all', items: all }, ...tabs].map(x => {
                const on = tab === x.label || (x.label === 'all' && !tabs.some(t => t.label === tab));
                const picked = x.items.filter(o => selected.includes(o)).length;
                return (
                  <button key={x.label} type="button" onClick={() => setTab(x.label)}
                    className="rounded-full border px-2 py-0.5 text-[11px] transition-colors"
                    style={on
                      ? { background: 'hsl(var(--primary))', borderColor: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
                      : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
                    {x.label === 'all' ? 'All' : x.label}
                    <span className="ml-1 opacity-70">{picked ? `${picked}/` : ''}{x.items.length}</span>
                  </button>
                );
              })}
            </div>
          )}
          <CommandList>
            <CommandEmpty>{q ? null : 'No options yet — type to add one.'}</CommandEmpty>
            {shown.map(sec => (
              <CommandGroup key={sec.label || 'all'} heading={tabs.length ? sec.label : undefined}>
                {sec.items.map(opt => (
                  <CommandItem key={opt} value={opt} onSelect={() => pick(opt)}>
                    <Check className={`mr-2 h-4 w-4 ${selected.includes(opt) ? 'opacity-100' : 'opacity-0'}`} />
                    {opt}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
            {canAdd && (
              <CommandGroup>
                <CommandItem value={`__add__${q}`} onSelect={() => pick(q)}>
                  <Plus className="mr-2 h-4 w-4" /> Add “{q}”
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}