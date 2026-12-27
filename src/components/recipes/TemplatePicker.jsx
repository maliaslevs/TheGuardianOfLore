import React, { useEffect, useState } from 'react';
import { LayoutTemplate, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';

// Lists saved templates for a group; picking one fills the editor.
export default function TemplatePicker({ group, onApply, refreshKey }) {
  const [templates, setTemplates] = useState([]);
  useEffect(() => {
    base44.entities.RecipeTemplate.filter({ group }, 'name', 100).then(setTemplates);
  }, [group, refreshKey]);

  const remove = async (t) => {
    await base44.entities.RecipeTemplate.delete(t.id);
    setTemplates((p) => p.filter((x) => x.id !== t.id));
  };

  return (
    <div className="rounded-lg border p-3" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
      <p className="mb-2 flex items-center gap-1.5 text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>
        <LayoutTemplate className="h-3.5 w-3.5" /> Start from a template
      </p>
      {templates.length === 0 ? (
        <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>No templates yet. Fill in a layout and use "Save as template".</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {templates.map((t) => (
            <span key={t.id} className="flex items-center rounded-full text-xs" style={{ background: 'hsl(var(--card))', color: 'hsl(var(--foreground))' }}>
              <button type="button" onClick={() => onApply(t)} className="py-1 pl-3 pr-1 hover:underline">{t.name}</button>
              <button type="button" onClick={() => remove(t)} className="rounded-full p-1 pr-2 opacity-60 hover:opacity-100" title="Delete template">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}