import React, { useEffect, useState } from 'react';
import { BookHeadphones, X } from 'lucide-react';
import LoreLibrarian from '@/components/LoreLibrarian';
import AISettingsDialog from '@/components/AISettingsDialog';
import { useAIEnabled } from '@/lib/aiSettings';
import { saveAll } from '@/lib/saveHub';

// The Lore Librarian beside a document, spreadsheet or PDF while you work on it.
// Its button stands in the editor's top bar, and is there with AI turned off too: the panel then says how to turn it on.

// Saving the AI settings shows the page afresh: the document that had the panel open gets it back.
let reopen = '';
export function useEditorLibrarian(docId) {
  const [open, setOpen] = useState(() => !!docId && reopen === docId);
  useEffect(() => { if (docId && reopen === docId) setOpen(true); }, [docId]);
  return [open, (v) => { reopen = ''; setOpen(v); }];
}

export function LibrarianButton({ open, onToggle, className = '' }) {
  return (
    <button type="button" onClick={() => onToggle(!open)} aria-pressed={open} title={open ? 'Close the Lore Librarian' : 'Ask the Lore Librarian about your lore while you work'}
      className={`flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs hover:opacity-80 ${className}`}
      style={open ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' } : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
      <BookHeadphones className="h-3.5 w-3.5" /> Ask the Librarian
    </button>
  );
}

// Goes right after the editor's <main>. doc: what is open · what: 'document' or 'spreadsheet' · live, passage, onPassageDone: see LoreLibrarian
export default function EditorLibrarian({ open, onClose, doc, what = 'document', world, worldId, live, passage, onPassageDone }) {
  const on = useAIEnabled(), [settings, setSettings] = useState(false);
  const toSettings = async () => { reopen = doc.id; try { await saveAll(); } catch (err) { console.error(err); } setSettings(true); };
  useEffect(() => { if (on && open) reopen = ''; }, [on, open]);
  if (on) {
    return <LoreLibrarian docked shown={open} onClose={onClose} worldId={worldId} universeId={doc.universe_id || world?.universe_id} worldName={world?.name}
      focusKeys={[`document:${doc.id}`]} focusLabel={`the ${what} “${doc.title}”`} live={live} passage={passage} onPassageDone={onPassageDone} />;
  }
  if (!open) return null;
  return (
    <aside aria-label="Lore Librarian" className="librarian-dock flex flex-col border-l" style={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--popover-foreground))' }}>
      <div className="flex items-center gap-2 border-b px-4 py-3" style={{ borderColor: 'hsl(var(--border))' }}>
        <BookHeadphones className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} />
        <h3 className="flex-1 text-sm font-bold">Lore Librarian</h3>
        <button type="button" onClick={onClose} aria-label="Close the Librarian" className="rounded-md p-1 hover:bg-[hsl(var(--muted))]"><X className="h-4 w-4" /></button>
      </div>
      <div className="space-y-3 overflow-y-auto p-4 text-sm">
        <p>The Librarian answers questions about your lore while you write: who someone is, when something happened, and whether this {what} contradicts anything.</p>
        <p style={{ color: 'hsl(var(--muted-foreground))' }}>It uses AI, which is off until you turn it on. It only reads what you have written, and never writes new lore.</p>
        <button type="button" onClick={toSettings} className="w-full rounded-md px-3 py-2 text-sm font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>Open AI Settings</button>
      </div>
      <AISettingsDialog open={settings} onOpenChange={setSettings} />
    </aside>
  );
}
