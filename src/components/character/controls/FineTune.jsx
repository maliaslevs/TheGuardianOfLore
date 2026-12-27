import React from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';

// Sliders for those who want them, out of the way until then. It stays open from one part to the next.
let was = false;
export default function FineTune({ children }) {
  return (
    <details open={was} onToggle={(e) => { was = e.currentTarget.open; }} className="group rounded-lg border border-border">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-foreground hover:bg-muted [&::-webkit-details-marker]:hidden"><SlidersHorizontal className="h-3.5 w-3.5" /> Fine-tune <ChevronDown className="ml-auto h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" /></summary>
      <div className="space-y-4 border-t border-border p-3">{children}</div>
    </details>
  );
}
