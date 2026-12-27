import React, { useState } from 'react';
import { X, PenLine, FileText, FileSpreadsheet, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';
import { createSheet } from '@/lib/sheets/sheetDocs';
import { PAGE_SIZES, PAPERS, pageSize, createBlankPdf, createWrittenDoc } from '@/lib/pdfDocs';

// Make a new document: one to write in the app (it can be turned into a PDF),
// a blank PDF of empty, lined, grid or dotted pages to write and draw on, or an
// empty spreadsheet.
export default function NewDocumentDialog({ worldId, universeId, folderId = '', folderName = '', initialKind = 'written', onCreated, onClose }) {
  const [kind, setKind] = useState(initialKind);
  const [title, setTitle] = useState('');
  const [size, setSize] = useState('letter');
  const [landscape, setLandscape] = useState(false);
  const [pages, setPages] = useState(1);
  const [paper, setPaper] = useState('plain');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    try {
      const name = title.trim() || 'Untitled';
      const rec = kind === 'written'
        ? await createWrittenDoc({ title: name, worldId, universeId, folderId, page: { size, landscape } })
        : kind === 'sheet' ? await createSheet({ title: name, worldId, universeId, folderId })
        : await createBlankPdf({ title: name, size, landscape, pages: Number(pages) || 1, paper, worldId, universeId, folderId });
      onCreated(rec);
    } catch (err) {
      toast({ title: 'Couldn’t create it', description: err.message, variant: 'destructive' });
      setBusy(false);
    }
  };

  const { w, h } = pageSize(size, landscape);
  const choice = (k, Icon, label, desc) => (
    <button onClick={() => setKind(k)} className={`flex min-w-36 flex-1 items-start gap-2 rounded-xl border-2 p-3 text-left transition ${kind === k ? 'border-primary bg-muted' : 'border-border hover:border-muted-foreground'}`}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
      <span>
        <span className="block text-sm font-semibold text-card-foreground">{label}</span>
        <span className="block text-[11px] text-muted-foreground">{desc}</span>
      </span>
    </button>
  );
  const pill = (on) => `rounded-md border px-2.5 py-1 text-xs ${on ? 'border-transparent bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={busy ? undefined : onClose} />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-bold text-card-foreground">New document{folderName ? <span className="font-normal text-muted-foreground"> in {folderName}</span> : null}</h2>
          <button onClick={onClose} disabled={busy} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap gap-2">
            {choice('written', PenLine, 'Write a document', 'Type with headings, fonts, lists and pictures. Turn it into a PDF whenever you like.')}
            {choice('pdf', FileText, 'Blank PDF', 'Empty pages (plain, lined, grid or dotted) to write, draw and highlight on.')}
            {choice('sheet', FileSpreadsheet, 'Spreadsheet', 'Rows and columns for lists, prices and stats, with totals and formulas.')}
          </div>
          <label className="block text-xs font-medium text-muted-foreground">Title
            <Input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'written' ? 'e.g. The Treaty of Annúminas' : kind === 'sheet' ? 'e.g. Market prices' : 'e.g. Sketchbook'}
              className="mt-1" onKeyDown={(e) => { if (e.key === 'Enter' && !busy) create(); }} />
          </label>
          {kind !== 'sheet' && <div className="flex gap-4">
            <div className="flex-1 space-y-3">
              <label className="block text-xs font-medium text-muted-foreground">Page size
                <select value={size} onChange={(e) => setSize(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground">
                  {PAGE_SIZES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
              </label>
              <div className="flex gap-1.5">
                <button onClick={() => setLandscape(false)} className={pill(!landscape)}>Portrait</button>
                <button onClick={() => setLandscape(true)} className={pill(landscape)}>Landscape</button>
              </div>
              {kind === 'pdf' && (
                <>
                  <div>
                    <p className="mb-1 text-xs font-medium text-muted-foreground">Paper</p>
                    <div className="flex flex-wrap gap-1.5">
                      {PAPERS.map(([id, label]) => <button key={id} onClick={() => setPaper(id)} className={pill(paper === id)}>{label}</button>)}
                    </div>
                  </div>
                  <label className="block text-xs font-medium text-muted-foreground">Pages
                    <Input type="number" min={1} max={200} value={pages} onChange={(e) => setPages(e.target.value)} className="mt-1 w-24" />
                  </label>
                </>
              )}
            </div>
            {/* page preview */}
            <div className="flex w-32 items-center justify-center">
              <div className="relative bg-white shadow" style={{ width: (w / Math.max(w, h)) * 110, height: (h / Math.max(w, h)) * 110,
                backgroundImage: kind !== 'pdf' || paper === 'plain' ? undefined
                  : paper === 'lined' ? 'linear-gradient(#bcd0ea 1px, transparent 1px)'
                    : paper === 'grid' ? 'linear-gradient(#bcd0ea 1px, transparent 1px), linear-gradient(90deg, #bcd0ea 1px, transparent 1px)'
                      : 'radial-gradient(#9aa8bf 1px, transparent 1px)',
                backgroundSize: paper === 'lined' ? '100% 6px' : '5px 5px' }}>
                {kind === 'written' && (
                  <div className="absolute inset-[12%] space-y-1">
                    <div className="h-1.5 w-2/3 rounded bg-gray-400" />
                    {[...Array(6)].map((_, i) => <div key={i} className="h-0.5 rounded bg-gray-300" style={{ width: `${90 - (i % 3) * 12}%` }} />)}
                  </div>
                )}
              </div>
            </div>
          </div>}
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={create} disabled={busy} className="gap-2">{busy && <Loader2 className="h-4 w-4 animate-spin" />} Create</Button>
        </div>
      </div>
    </div>
  );
}
