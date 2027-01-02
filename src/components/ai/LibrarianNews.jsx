import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/components/ui/use-toast';
import { onAnswer, onSeen, showConversation } from '@/lib/ai/conversations';

// Says so when the Lore Librarian has answered while its cloud was closed, or on another page. The note goes when the answer is on screen.
export default function LibrarianNews() {
  const navigate = useNavigate(), notes = useRef(new Map());
  useEffect(() => onAnswer(({ key, run, message }) => {
    notes.current.get(key)?.dismiss();
    notes.current.set(key, toast({
      title: message.failed ? 'The Lore Librarian couldn’t answer' : 'The Lore Librarian has answered', description: `“${run.text.length > 90 ? `${run.text.slice(0, 90)}…` : run.text}”`, duration: 20000,
      action: <button type="button" className="shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium" onClick={() => { notes.current.get(key)?.dismiss(); showConversation(key, run.from, navigate); }}>Read it</button>,
    }));
  }), [navigate]);
  useEffect(() => onSeen((key) => { notes.current.get(key)?.dismiss(); notes.current.delete(key); }), []);
  return null;
}
