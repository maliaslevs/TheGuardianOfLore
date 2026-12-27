import React from 'react';

export default function SectionHeader({ icon: Icon, title, desc }) {
  return (
    <div className="mb-6">
      <h1 className="flex items-center gap-2 text-2xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>
        {Icon && <Icon className="h-6 w-6" />} {title}
      </h1>
      {desc && <p className="mt-2 text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>{desc}</p>}
    </div>
  );
}