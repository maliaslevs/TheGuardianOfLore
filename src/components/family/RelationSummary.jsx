import React from 'react';

const Group = ({ label, names }) => names.length ? (
  <span className="flex items-baseline gap-1">
    <span style={{ color: 'hsl(var(--muted-foreground))' }}>{label}:</span>
    <span style={{ color: 'hsl(var(--foreground))' }}>{names.join(', ')}</span>
  </span>
) : null;

// Who the hovered character's parents, children and siblings are.
export default function RelationSummary({ name, parents, children, full, half }) {
  const hasAny = parents.length || children.length || full.length || half.length;
  if (!hasAny) {
    return <p className="text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>{name} — no family links recorded yet.</p>;
  }
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[11px]">
      <span className="font-semibold" style={{ color: 'hsl(var(--foreground))' }}>{name}</span>
      <Group label="Parents" names={parents} />
      <Group label="Children" names={children} />
      <Group label="Full siblings" names={full} />
      <Group label="Half siblings" names={half} />
    </div>
  );
}