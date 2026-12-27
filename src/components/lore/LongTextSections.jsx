import React from 'react';
import { Plus, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import AutoGrowTextarea from '@/components/lore/AutoGrowTextarea';
import { Button } from '@/components/ui/button';

// Editor for a long text field: as many text boxes as needed, each with an optional title.
export default function LongTextSections({ sections, onChange }) {
  const update = (i, patch) => onChange(sections.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  const remove = (i) => onChange(sections.filter((_, j) => j !== i));

  return (
    <div className="ml-4 space-y-2 border-l pl-3" style={{ borderColor: 'hsl(var(--border))' }}>
      {sections.map((s, i) => (
        <div key={i} className="space-y-1 rounded-lg border p-2" style={{ borderColor: 'hsl(var(--border))' }}>
          <div className="flex items-center gap-1">
            <Input value={s.title} onChange={e => update(i, { title: e.target.value })}
              placeholder="Title (optional)" className="h-8 text-sm font-medium" />
            <Button variant="ghost" size="icon" className="h-8 w-8" title="Remove this text box" onClick={() => remove(i)}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
          <AutoGrowTextarea value={s.text} onChange={e => update(i, { text: e.target.value })} placeholder="Write here..." className="min-h-[72px] text-sm" />
        </div>
      ))}
      <Button variant="outline" size="sm" onClick={() => onChange([...sections, { title: '', text: '' }])}>
        <Plus className="mr-1 h-3 w-3" />Add Text Box
      </Button>
    </div>
  );
}