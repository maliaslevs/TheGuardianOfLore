import React from 'react';
import { templatesForLevels } from '@/lib/timelineTemplates';

export default function TemplateEventPicker({ evolutionLevels, onPick }) {
  const templates = templatesForLevels(evolutionLevels);
  const groups = [];
  templates.forEach((t) => {
    const last = groups[groups.length - 1];
    if (last && last.level.id === t.level.id) last.items.push(t);
    else groups.push({ level: t.level, items: [t] });
  });

  return (
    <div className="max-h-56 overflow-y-auto rounded-lg border p-2"
      style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
      {groups.length === 0 && (
        <p className="px-1 py-3 text-center text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Add evolution levels to this universe first — templates are grouped by level.
        </p>
      )}
      {groups.map((group) => (
        <div key={group.level.id} className="mb-2 last:mb-0">
          <div className="mb-1 flex items-center gap-1.5 px-1">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: group.level.color }} />
            <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: group.level.color }}>
              {group.level.level} · {group.level.name}
            </span>
          </div>
          <div className="space-y-1">
            {group.items.map((t) => (
              <button key={t.title} type="button" onClick={() => onPick(t)}
                className="w-full rounded-md border px-2 py-1.5 text-left hover:opacity-80"
                style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
                <div className="text-xs font-semibold" style={{ color: 'hsl(var(--foreground))' }}>{t.title}</div>
                <div className="mt-0.5 text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>{t.description}</div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}