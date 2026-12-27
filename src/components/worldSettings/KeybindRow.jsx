import React, { useEffect } from 'react';
import { eventToCombo, formatCombo } from '@/lib/mapKeybinds';

// One shortcut: click the key box, then press the new key (Esc cancels, Backspace clears).
export default function KeybindRow({ label, combo, listening, onListen, onSet, onCancel }) {
  useEffect(() => {
    if (!listening) return;
    const onKey = (e) => {
      e.preventDefault();
      if (e.key === 'Escape') return onCancel();
      if (e.key === 'Backspace' || e.key === 'Delete') return onSet('');
      const c = eventToCombo(e);
      if (c) onSet(c);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [listening]);

  return (
    <div className="flex items-center justify-between px-3 py-2">
      <span className="text-sm" style={{ color: 'hsl(var(--foreground))' }}>{label}</span>
      <button type="button" onClick={onListen}
        className="min-w-24 rounded-md border px-3 py-1 font-mono text-xs"
        style={listening
          ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'hsl(var(--primary))' }
          : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))', background: 'hsl(var(--muted))' }}>
        {listening ? 'Press a key…' : formatCombo(combo)}
      </button>
    </div>
  );
}