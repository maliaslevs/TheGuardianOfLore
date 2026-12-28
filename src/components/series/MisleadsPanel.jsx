import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, VenetianMask, X } from 'lucide-react';
import useSeriesShelf from '@/hooks/useSeriesShelf';
import { booksOf, clean, single } from '@/lib/series/shelf';
import MisleadsBoard from '@/components/series/MisleadsBoard';
import { line, muted } from '@/components/series/MisleadCard';

// “Misleads” in a book's side panel: those of its series, or its own, beside the text.
export default function MisleadsPanel({ doc, universeId, html, onShow, buttonClassName }) {
  const [open, setOpen] = useState(false);
  return (<>
    <button type="button" onClick={() => setOpen(true)} className={buttonClassName} title="What readers should wrongly believe. Never part of the book."><VenetianMask className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary))' }} /> Misleads</button>
    {open && <Panel doc={doc} universeId={universeId} html={html} onShow={onShow} onClose={() => setOpen(false)} />}
  </>);
}

function Panel({ doc, universeId, html, onShow, onClose }) {
  const api = useSeriesShelf(universeId), { shelf } = api, me = shelf?.docs.find((d) => d.id === doc.id) || doc;
  const series = shelf && clean(me.series) ? shelf.series.find((s) => clean(s.name) === clean(me.series)) || null : null, books = shelf ? (series ? booksOf(series, shelf.docs) : single(me)) : [];
  const live = html === undefined ? null : { docId: doc.id, html: () => html }, mine = books.find((b) => b.doc?.id === doc.id);
  return (
    <div role="dialog" aria-label="Misleads" className="fixed right-6 top-20 z-50 flex h-[720px] max-h-[calc(100vh-6rem)] w-[460px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border text-sm shadow-2xl" style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', ...line }}>
      <div className="flex items-center gap-2 border-b px-4 py-3" style={line}>
        <VenetianMask className="h-5 w-5 shrink-0" style={{ color: 'hsl(var(--primary))' }} />
        <div className="min-w-0 flex-1"><h3 className="font-bold">Misleads</h3><p className="truncate text-xs" style={muted}>{series ? `The series ${series.name}` : doc.title}</p></div>
        {shelf && <Link to={`/universe/${universeId}/series?${series ? (series.id ? `s=${series.id}` : `name=${encodeURIComponent(series.name)}`) : `book=${doc.id}`}&tab=misleads`} className="shrink-0 text-xs underline">{series ? 'Series page' : 'Full page'}</Link>}
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1 hover:bg-[hsl(var(--muted))]" style={muted}><X className="h-4 w-4" /></button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {api.trouble && <p className="mb-3 text-xs" style={{ color: 'hsl(var(--destructive))' }}>{api.trouble}</p>}
        {api.error ? <p className="text-xs" style={{ color: 'hsl(var(--destructive))' }}>{api.error} <button type="button" onClick={api.load} className="underline">Try again</button></p>
          : !shelf ? <p className="flex items-center gap-2 text-xs" style={muted}><Loader2 className="h-3.5 w-3.5 animate-spin" /> Opening your plans…</p>
            : <MisleadsBoard small scope={{ series, books, universeId }} api={api} focus={mine?.key} live={live} onShow={onShow} />}
      </div>
    </div>
  );
}
