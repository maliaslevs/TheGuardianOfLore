import React from 'react';

// Small "Registry: Sol 3" label shown under a body's local name
export default function RegistryNameTag({ designation, shownName, className = 'text-xs' }) {
  if (!designation || designation === shownName) return null;
  return (
    <span className={`${className} tabular-nums`} style={{ color: 'hsl(var(--muted-foreground))' }}>
      Registry: {designation}
    </span>
  );
}