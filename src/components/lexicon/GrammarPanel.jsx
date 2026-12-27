import React, { useState } from 'react';
import { Plus, Trash2, ChevronUp, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ReactQuill from 'react-quill';
import useDragSort, { moveItem } from '@/hooks/useDragSort';
import DragHandle from '@/components/DragHandle';
import 'react-quill/dist/quill.snow.css';
import { confirmDelete } from '@/lib/dialogs';

export default function GrammarPanel({ sections, onUpdate }) {
  const [editingIdx, setEditingIdx] = useState(null);

  const addSection = () => {
    const next = [...sections, { title: 'New Section', body: '' }];
    onUpdate(next);
    setEditingIdx(next.length - 1);
  };

  const updateSection = (idx, field, value) => {
    const next = [...sections];
    next[idx] = { ...next[idx], [field]: value };
    onUpdate(next);
  };

  const removeSection = async (idx) => {
    if (!(await confirmDelete(`“${sections[idx]?.title || 'Untitled Section'}”`, 'Everything written in this section is deleted too. This cannot be undone.'))) return;
    onUpdate(sections.filter((_, i) => i !== idx));
    setEditingIdx(null);
  };

  const moveSection = (idx, dir) => {
    const next = [...sections];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    onUpdate(next);
  };
  const sort = useDragSort({ onDrop: (from, to) => onUpdate(moveItem(sections, from, to)) });

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>{sections.length} section{sections.length !== 1 ? 's' : ''}</h3>
        <Button onClick={addSection} size="sm" className="gap-2"><Plus className="h-4 w-4" /> Add Section</Button>
      </div>

      {sections.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-16" style={{ borderColor: 'hsl(var(--border))' }}>
          <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No grammar sections yet. Add your first section to document syntax, morphology, and rules.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {sections.map((sec, idx) => (
            <div key={idx} {...sort.item(idx)} className="rounded-lg border overflow-hidden" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))', ...sort.style(idx) }}>
              <div className="flex items-center gap-2 border-b px-4 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
                <DragHandle {...sort.handle(idx)} />
                {editingIdx === idx ? (
                  <Input value={sec.title} onChange={e => updateSection(idx, 'title', e.target.value)} className="flex-1" />
                ) : (
                  <h4 className="flex-1 text-sm font-bold" style={{ color: 'hsl(var(--foreground))' }} onClick={() => setEditingIdx(idx)}>{sec.title || 'Untitled Section'}</h4>
                )}
                <button onClick={() => moveSection(idx, -1)} disabled={idx === 0} className="p-1 disabled:opacity-30"><ChevronUp className="h-4 w-4" style={{ color: 'hsl(var(--muted-foreground))' }} /></button>
                <button onClick={() => moveSection(idx, 1)} disabled={idx === sections.length - 1} className="p-1 disabled:opacity-30"><ChevronDown className="h-4 w-4" style={{ color: 'hsl(var(--muted-foreground))' }} /></button>
                <button onClick={() => removeSection(idx)} className="p-1 hover:opacity-70"><Trash2 className="h-4 w-4" style={{ color: 'hsl(var(--destructive))' }} /></button>
              </div>
              <div className="p-2">
                <ReactQuill
                  theme="snow"
                  value={sec.body || ''}
                  onChange={val => updateSection(idx, 'body', val)}
                  modules={{ toolbar: [['bold', 'italic', 'underline'], [{ list: 'bullet' }, { list: 'ordered' }], ['clean']] }}
                  style={{ minHeight: '80px' }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}