import React, { useState } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import NameDialog from '@/components/NameDialog';

// The sheets along the bottom, with the selection's totals beside them.
export default function SheetTabs({ sheets, active, onPick, onAdd, onRename, onCopy, onMove, onDelete, stats }) {
  const [renaming, setRenaming] = useState(null);
  return (
    <div className="flex items-stretch gap-2 border-t text-xs" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--card-foreground))' }}>
      <button type="button" onClick={onAdd} title="Add a sheet" aria-label="Add a sheet" className="shrink-0 px-3 hover:bg-[hsl(var(--muted))]"><Plus className="h-4 w-4" /></button>
      <div className="flex min-w-0 flex-1 overflow-x-auto" role="tablist" aria-label="Sheets">
        {sheets.map((s, i) => {
          const on = i === active;
          return (
            <div key={i} className="flex shrink-0 items-center border-r" style={{ borderColor: 'hsl(var(--border))', background: on ? 'hsl(var(--primary) / 0.22)' : undefined, boxShadow: on ? 'inset 0 2px hsl(var(--primary))' : undefined }}>
              <button type="button" role="tab" aria-selected={on} onClick={() => onPick(i)} onDoubleClick={() => setRenaming(i)} className={`max-w-48 truncate py-2 pl-3 ${on ? 'pr-1 font-semibold' : 'pr-3 opacity-75 hover:opacity-100'}`}>{s.name}</button>
              {on && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild><button type="button" title="Sheet options" aria-label={`Options for ${s.name}`} className="mr-1 rounded p-1 hover:bg-[hsl(var(--muted))]"><ChevronDown className="h-3.5 w-3.5" /></button></DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    <DropdownMenuItem onSelect={() => setTimeout(() => setRenaming(i), 50)}>Rename</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => onCopy(i)}>Make a copy</DropdownMenuItem>
                    <DropdownMenuItem disabled={!i} onSelect={() => onMove(i, -1)}>Move left</DropdownMenuItem>
                    <DropdownMenuItem disabled={i === sheets.length - 1} onSelect={() => onMove(i, 1)}>Move right</DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem disabled={sheets.length < 2} onSelect={() => onDelete(i)} style={{ color: 'hsl(var(--destructive))' }}>Delete</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          );
        })}
      </div>
      {stats && <div className="hidden shrink-0 items-center gap-3 px-3 tabular-nums sm:flex" style={{ color: 'hsl(var(--muted-foreground))' }}>{stats.map(([label, v]) => <span key={label}>{label}: <b style={{ color: 'hsl(var(--foreground))' }}>{v}</b></span>)}</div>}
      {renaming !== null && <NameDialog label="Rename sheet" initialValue={sheets[renaming]?.name || ''} submitLabel="Rename" onCancel={() => setRenaming(null)} onSubmit={(name) => { const i = renaming; setRenaming(null); if (name?.trim()) onRename(i, name); }} />}
    </div>
  );
}
