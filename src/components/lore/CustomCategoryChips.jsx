import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import NameDialog from '@/components/NameDialog';
import { customKey } from '@/hooks/useLoreCategories';

const ON = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' };
const OFF = { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' };

// User categories as filter chips (or sidebar rows), with add and remove.
// Categories still used by entries can't be removed.
export default function CustomCategoryChips({ cats, active, onSelect, variant = 'chip' }) {
  const [adding, setAdding] = useState(false);
  const list = variant === 'list';
  const rowCls = list ? 'group flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm' : 'group flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium';

  return (
    <>
      {cats.names.map(name => {
        const key = customKey(name), count = cats.countFor(name), on = active === key;
        return (
          <div key={key} role="button" onClick={() => onSelect(key)} className={`${rowCls} cursor-pointer`}
            style={on ? ON : list ? { color: 'hsl(var(--sidebar-foreground))' } : OFF}>
            <span className="truncate">✨ {name}</span>
            <span className="flex items-center gap-1">
              {list && <span className="text-xs opacity-60">{count}</span>}
              {count === 0 && (
                <button title="Remove category" onClick={(e) => { e.stopPropagation(); if (on) onSelect('all'); cats.remove(name); }}
                  className="rounded opacity-50 hover:opacity-100"><X className="h-3 w-3" /></button>
              )}
            </span>
          </div>
        );
      })}
      <button onClick={() => setAdding(true)} className={`${rowCls} border border-dashed`}
        style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
        <span className="flex items-center gap-1"><Plus className="h-3 w-3" /> New Category</span>
      </button>
      {adding && (
        <NameDialog label="New Lore Category" onCancel={() => setAdding(false)}
          onSubmit={async (n) => { setAdding(false); onSelect(customKey(await cats.add(n))); }} />
      )}
    </>
  );
}