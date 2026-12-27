import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { RefreshCw, X } from 'lucide-react';
import { changes, hearOthers } from '@/lib/otherWindows';
import { inComputer } from '@/lib/room/computer';
import { confirmDialog } from '@/lib/dialogs';

// When the page that is open was changed in another window, a note says so and offers to show it anew.
//   children(n): the pages; a new n makes them load again
export default function OtherWindows({ children }) {
  const { pathname } = useLocation(), [n, setN] = useState(0), [note, setNote] = useState(null), typed = useRef(false);
  useEffect(() => {
    setNote(null); typed.current = false; if (inComputer) return undefined;
    const wrote = (e) => { if (e.isTrusted !== false) typed.current = true; }, deaf = hearOthers((news) => { const what = changes(pathname, news); if (what) setNote({ what, typed: typed.current }); });
    document.addEventListener('input', wrote, true); return () => { deaf(); document.removeEventListener('input', wrote, true); };
  }, [pathname, n]);
  const renew = async () => { // (documents save themselves while one types)
    if (typed.current && note.what !== 'document' && !(await confirmDialog({ title: 'Show the latest version?', message: 'Anything you typed on this page and haven’t saved will be lost.', confirmLabel: 'Show the latest' }))) return; setN((q) => q + 1);
  };
  return (
    <>
      {children(n)}
      {note && (
        <div role="status" className="fixed bottom-16 left-1/2 z-[95] flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 md:bottom-4 rounded-xl border px-4 py-2.5 text-sm shadow-xl"
          style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderColor: 'hsl(var(--border))' }}>
          <span>{note.what === 'page' ? 'Something on this page' : `This ${note.what}`} was changed in another window.{note.typed && ' If you save here, your version takes its place.'}</span>
          <button type="button" onClick={renew} className="flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 font-semibold hover:opacity-90" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}><RefreshCw className="h-3.5 w-3.5" /> Show the latest</button>
          <button type="button" onClick={() => setNote(null)} aria-label="Close" className="shrink-0 opacity-60 hover:opacity-100"><X className="h-4 w-4" /></button>
        </div>
      )}
    </>
  );
}
