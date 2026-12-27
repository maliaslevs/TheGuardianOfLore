import React from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

// The bar shown while items are selected: how many, select all, clear, and
// the actions for the selection (children).
export default function SelectionBar({ count, total, noun = 'item', onSelectAll, onClear, children }) {
  if (!count) return null;
  return (
    <div className="sticky top-2 z-30 mb-4 flex flex-wrap items-center gap-3 rounded-xl border p-3 shadow-lg"
      style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--primary) / 0.5)' }}>
      <span className="text-sm font-medium" style={{ color: 'hsl(var(--card-foreground))' }}>{count} {noun}{count === 1 ? '' : 's'} selected</span>
      <span className="hidden text-xs sm:inline" style={{ color: 'hsl(var(--muted-foreground))' }}>Shift-click to select a range</span>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {total > count && <Button variant="ghost" size="sm" onClick={onSelectAll}>Select all ({total})</Button>}
        {children}
        <Button variant="ghost" size="icon" onClick={onClear} title="Clear the selection"><X className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
