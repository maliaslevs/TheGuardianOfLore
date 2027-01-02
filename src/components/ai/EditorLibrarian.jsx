import React from 'react';
import { BookHeadphones, Loader2 } from 'lucide-react';
import LoreLibrarian from '@/components/LoreLibrarian';
import { useAIEnabled } from '@/lib/aiSettings';
import { conversationKey, useConversation } from '@/lib/ai/conversations';

// The Lore Librarian beside a document, spreadsheet or PDF while you work on it.
// Its button stands in the editor's top bar while AI is turned on, and shows when it is thinking or has answered.

const universeOf = (doc, world) => doc?.universe_id || world?.universe_id;

export function LibrarianButton({ open, onToggle, doc, world, worldId, className = '' }) {
  const { run, unread } = useConversation(conversationKey({ universeId: universeOf(doc, world), worldId })), waiting = !open && !!run, ready = !open && unread;
  if (!useAIEnabled()) return null;
  return (
    <button type="button" onClick={() => onToggle(!open)} aria-pressed={open} title={open ? 'Close the Lore Librarian' : waiting ? 'The Lore Librarian is still answering your question' : ready ? 'The Lore Librarian has answered' : 'Ask the Lore Librarian about your lore while you work'}
      className={`flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs hover:opacity-80 ${className}`}
      style={open ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' } : { borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
      {waiting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BookHeadphones className="h-3.5 w-3.5" />} {waiting ? 'Still thinking…' : ready ? 'Read the answer' : 'Ask the Librarian'}
    </button>
  );
}

// Goes right after the editor's <main>. doc: what is open · what: 'document' or 'spreadsheet' · live, passage, onPassageDone: see LoreLibrarian
export default function EditorLibrarian({ open, onClose, doc, what = 'document', world, worldId, live, passage, onPassageDone }) {
  const on = useAIEnabled();
  return on && <LoreLibrarian docked shown={open} onClose={onClose} worldId={worldId} universeId={universeOf(doc, world)} worldName={world?.name}
    focusKeys={[`document:${doc.id}`]} focusLabel={`the ${what} “${doc.title}”`} live={live} passage={passage} onPassageDone={onPassageDone} />;
}
