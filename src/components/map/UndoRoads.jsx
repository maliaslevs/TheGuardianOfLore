import React from 'react';
import { Redo2, Undo2 } from 'lucide-react';

// Undo and redo for the roads of a map (see useRoads). history: { undo, redo, canUndo, canRedo }
export default function UndoRoads({ history, what = 'roads', className = 'rounded p-1 hover:bg-[hsl(var(--muted))]' }) {
  if (!history) return null; const mac = /Mac/.test(navigator.platform || '');
  return <>
    <button type="button" onClick={history.undo} disabled={!history.canUndo} title={`Undo the last change to the ${what} (${mac ? '⌘Z' : 'Ctrl+Z'})`} aria-label={`Undo the last change to the ${what}`} className={`${className} disabled:opacity-30`}><Undo2 className="h-4 w-4" /></button>
    <button type="button" onClick={history.redo} disabled={!history.canRedo} title={`Redo (${mac ? '⇧⌘Z' : 'Ctrl+Y'})`} aria-label={`Redo the last change to the ${what}`} className={`${className} disabled:opacity-30`}><Redo2 className="h-4 w-4" /></button>
  </>;
}
// Is it ⌘Z (-1) or ⇧⌘Z / Ctrl+Y (1), pressed outside a text field? Else 0.
export const undoKey = (e) => { if (!(e.metaKey || e.ctrlKey) || e.altKey || e.target?.closest?.('input:not([type="range"]):not([type="checkbox"]), textarea, select, [contenteditable="true"]')) return 0; const k = e.key.toLowerCase(); return k === 'z' ? (e.shiftKey ? 1 : -1) : k === 'y' ? 1 : 0; };
