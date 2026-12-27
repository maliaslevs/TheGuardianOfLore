import React from 'react';
import { Plus, X } from 'lucide-react';
import { Input } from '@/components/ui/input';

// Each row: { name, quantity, trade_good_id }. Names matching a resource link to it.
export default function IngredientRows({ rows, onChange, goods, label }) {
  const update = (i, patch) => onChange(rows.map((r, j) => {
    if (j !== i) return r;
    const next = { ...r, ...patch };
    if ('name' in patch) {
      const match = goods.find((g) => g.name.toLowerCase() === patch.name.trim().toLowerCase());
      next.trade_good_id = match?.id || '';
    }
    return next;
  }));
  return (
    <div>
      <datalist id="recipe-goods">{goods.map((g) => <option key={g.id} value={g.name} />)}</datalist>
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input value={r.quantity || ''} onChange={(e) => update(i, { quantity: e.target.value })} placeholder="Qty" className="w-24" />
            <Input value={r.name || ''} onChange={(e) => update(i, { name: e.target.value })} list="recipe-goods" placeholder="Pick a resource or type anything" />
            {r.trade_good_id && <span className="shrink-0 text-[10px]" style={{ color: '#4ade80' }}>linked</span>}
            <button type="button" onClick={() => onChange(rows.filter((_, j) => j !== i))} className="rounded p-1 hover:bg-[hsl(var(--muted))]">
              <X className="h-4 w-4" style={{ color: 'hsl(var(--muted-foreground))' }} />
            </button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => onChange([...rows, { name: '', quantity: '', trade_good_id: '' }])}
        className="mt-2 flex items-center gap-1 text-xs font-medium" style={{ color: 'hsl(var(--primary))' }}>
        <Plus className="h-3 w-3" /> Add {label}
      </button>
    </div>
  );
}