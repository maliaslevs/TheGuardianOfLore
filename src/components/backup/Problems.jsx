import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';

// What didn't work out: the first few, and the rest when asked for.
export default function Problems({ title, list }) {
  const [all, setAll] = useState(false);
  if (!list?.length) return null;
  return (
    <div className="mt-3 rounded-lg border p-3 text-sm" style={{ borderColor: 'hsl(var(--destructive) / 0.5)', color: 'hsl(var(--foreground))' }}>
      <p className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4 shrink-0" style={{ color: 'hsl(var(--destructive))' }} /> {title}</p>
      <ul className="mt-2 max-h-60 list-disc space-y-1 overflow-y-auto pl-5 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
        {(all ? list : list.slice(0, 5)).map((p, i) => <li key={i} className="break-words">{p}</li>)}
      </ul>
      {list.length > 5 && !all && <button type="button" className="mt-2 text-xs underline" onClick={() => setAll(true)}>Show all {list.length}</button>}
    </div>
  );
}
