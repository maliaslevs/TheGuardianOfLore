import React from 'react';
import MentionText from '@/components/mentions/MentionText';

// Read-only display of a long text field's titled text boxes.
export default function LongTextView({ label, sections, mentions = null }) {
  return (
    <div className="col-span-2">
      <span className="text-xs font-medium uppercase tracking-wider opacity-50" style={{ color: 'hsl(var(--muted-foreground))' }}>{label}</span>
      <div className="mt-1 space-y-3">
        {sections.filter(s => s.title || s.text).map((s, i) => (
          <div key={i}>
            {s.title && <p className="text-sm font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>{s.title}</p>}
            {s.text && <p className="whitespace-pre-wrap break-words text-sm" style={{ color: 'hsl(var(--card-foreground))' }}>{mentions ? <MentionText text={s.text} {...mentions} /> : s.text}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}