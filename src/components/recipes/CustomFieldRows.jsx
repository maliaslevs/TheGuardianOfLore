import React from 'react';
import { Plus, X } from 'lucide-react';
import { Input } from '@/components/ui/input';

// Extra user-defined fields on a recipe/spell: [{ label, value }].
export default function CustomFieldRows({ rows, onChange }) {
  const update = (i, patch) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input value={r.label || ''} onChange={(e) => update(i, { label: e.target.value })} placeholder="Field name (e.g. Mana cost)" className="w-48" />
            <Input value={r.value || ''} onChange={(e) => update(i, { value: e.target.value })} placeholder="Value" />
            <button type="button" onClick={() => onChange(rows.filter((_, j) => j !== i))} className="rounded p-1 hover:bg-[hsl(var(--muted))]">
              <X className="h-4 w-4" style={{ color: 'hsl(var(--muted-foreground))' }} />
            </button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => onChange([...rows, { label: '', value: '' }])}
        className="mt-2 flex items-center gap-1 text-xs font-medium" style={{ color: 'hsl(var(--primary))' }}>
        <Plus className="h-3 w-3" /> Add field
      </button>
    </div>
  );
}