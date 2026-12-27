import React from 'react';
import { Route } from 'lucide-react';

// Header switch that shows or hides trade routes on the globe and maps.
export default function TradeRoutesToggle({ on, onChange }) {
  return (
    <button type="button" onClick={() => onChange(!on)}
      title={on ? 'Hide trade routes' : 'Show trade routes'}
      className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium"
      style={on
        ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }
        : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
      <Route className="h-3 w-3" /> Trade Routes {on ? 'On' : 'Off'}
    </button>
  );
}