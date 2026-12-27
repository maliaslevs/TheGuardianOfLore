import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Paperclip, X, Plus } from 'lucide-react';
import { Doc, DocLink, linkDocument, byTitle } from '@/lib/pdfDocs';
import DocumentPicker from '@/components/documents/DocumentPicker';
import DocThumb from '@/components/documents/DocThumb';

// Loads the PDF links (and their documents) for many targets at once, e.g. all
// the events on a timeline. Returns { links, docs, reload }.
export function useDocumentLinks(query) {
  const [state, setState] = useState({ links: [], docs: {} });
  const key = JSON.stringify(query || null);
  const reload = useCallback(async () => {
    if (!query) return;
    try {
      const links = await DocLink.filter(query, '-created_date', 2000);
      const ids = [...new Set(links.map((l) => l.document_id))];
      const docs = ids.length ? await Doc.filter({ id: { $in: ids } }) : [];
      setState({ links, docs: Object.fromEntries(docs.map((d) => [d.id, d])) });
    } catch (err) { console.error(err); }
  }, [key]); // eslint-disable-line
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}

// The PDFs linked to one lore card, event or map, with buttons to attach more
// or unlink. Pass `data` (from useDocumentLinks) to share one load across many.
export default function LinkedDocuments({ targetType, targetId, worldId, universeId, data = null, compact = false, className = '' }) {
  const own = useDocumentLinks(data ? null : { target_id: targetId });
  const src = data || own;
  const links = src.links.filter((l) => l.target_id === targetId && src.docs[l.document_id])
    .sort((a, b) => byTitle(src.docs[a.document_id], src.docs[b.document_id]));
  const [picking, setPicking] = useState(false);

  const attach = async (docs) => {
    setPicking(false);
    await Promise.all(docs.map((d) => linkDocument(d, targetType, targetId)));
    src.reload();
  };
  const unlink = async (l) => {
    await DocLink.delete(l.id);
    src.reload();
  };
  const href = (d) => `/world/${d.world_id || worldId}/documents/${d.id}`;
  const picker = picking && (
    <DocumentPicker worldId={worldId} universeId={universeId} title="Attach documents" actionLabel="Attach"
      exclude={links.map((l) => l.document_id)} onPick={attach} onClose={() => setPicking(false)} />
  );

  if (compact) {
    return (
      <div className={`flex flex-wrap items-center gap-1 ${className}`}>
        {links.map((l) => {
          const d = src.docs[l.document_id];
          return (
            <span key={l.id} className="group inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]" style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' }}>
              <FileText className="h-3 w-3" />
              <Link to={href(d)} className="max-w-[160px] truncate hover:underline" style={{ color: 'hsl(var(--foreground))' }}>{d.title || 'PDF'}</Link>
              <button onClick={() => unlink(l)} title="Unlink this document" className="hidden group-hover:inline"><X className="h-3 w-3" /></button>
            </span>
          );
        })}
        {picker}
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}><Paperclip className="h-4 w-4" /> Documents</h2>
        <button onClick={() => setPicking(true)} className="flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium hover:bg-[hsl(var(--muted))]"
          style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }}>
          <Plus className="h-3.5 w-3.5" /> Attach document
        </button>
      </div>
      {links.length === 0 ? (
        <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>No documents attached. Attach maps, letters, spreadsheets, research or anything else that belongs with this.</p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {links.map((l) => {
            const d = src.docs[l.document_id];
            return (
              <div key={l.id} className="group relative overflow-hidden rounded-lg border" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
                <Link to={href(d)}>
                  <DocThumb doc={d} />
                  <p className="truncate px-2 py-1.5 text-xs font-medium" style={{ color: 'hsl(var(--card-foreground))' }}>{d.title || 'Untitled'}</p>
                </Link>
                <button onClick={() => unlink(l)} title="Unlink (the document itself is kept)"
                  className="absolute right-1.5 top-1.5 hidden h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white group-hover:flex"><X className="h-3.5 w-3.5" /></button>
              </div>
            );
          })}
        </div>
      )}
      {picker}
    </div>
  );
}

// A button that opens the picker for one target (for menus and small spaces).
export function AttachDocumentDialog({ targetType, targetId, worldId, universeId, onDone, onClose }) {
  return (
    <DocumentPicker worldId={worldId} universeId={universeId} title="Attach documents" actionLabel="Attach" onClose={onClose}
      onPick={async (docs) => { await Promise.all(docs.map((d) => linkDocument(d, targetType, targetId))); onDone?.(); onClose(); }} />
  );
}
