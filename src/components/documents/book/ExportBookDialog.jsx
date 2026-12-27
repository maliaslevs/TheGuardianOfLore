import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { downloadBytes, writtenToPdf } from '@/lib/pdfDocs';

// The last step before the printer: how the PDF should be made.
export default function ExportBookDialog({ open, onClose, doc }) {
  const [dpi, setDpi] = useState(300);
  const [bleed, setBleed] = useState(false);
  const [marks, setMarks] = useState(false);
  const [spreads, setSpreads] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const go = async () => {
    setBusy('Laying out the pages…'); setError('');
    try {
      const bytes = await writtenToPdf(doc, { dpi, bleed: bleed ? 0.125 : 0, marks, spreads, onProgress: (n, of) => setBusy(`Page ${n} of ${of}…`) });
      downloadBytes(bytes, `${doc.title || 'document'}${spreads ? ' (spreads)' : ''}`);
      onClose();
    } catch (err) { console.error(err); setError(err.message || 'The PDF couldn’t be made.'); }
    setBusy('');
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Download as PDF</DialogTitle>
          <DialogDescription>The PDF looks just like the Pages view.</DialogDescription>
        </DialogHeader>
        <fieldset disabled={!!busy} className="space-y-3 text-sm">
          <label className="flex items-center justify-between gap-3">Quality
            <select value={dpi} onChange={(e) => setDpi(Number(e.target.value))} className="rounded-md border bg-[hsl(var(--background))] px-2 py-1">
              <option value={150}>Screen (150 dpi, small file)</option>
              <option value={300}>Print (300 dpi)</option>
              <option value={600}>Finest print (600 dpi, large file)</option>
            </select>
          </label>
          <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={spreads} onChange={(e) => setSpreads(e.target.checked)} />
            <span>Two pages side by side<span className="block text-xs opacity-70">For looking at or sharing. Printing companies want single pages.</span></span></label>
          <label className={`flex items-start gap-2 ${spreads ? 'opacity-50' : ''}`}><input type="checkbox" className="mt-1" disabled={spreads} checked={bleed && !spreads} onChange={(e) => setBleed(e.target.checked)} />
            <span>Bleed (0.125 in)<span className="block text-xs opacity-70">Page colour, backgrounds and pictures run past the edge, so cutting leaves no white line. Choose it if anything touches the edge of your pages.</span></span></label>
          <label className={`flex items-start gap-2 ${spreads ? 'opacity-50' : ''}`}><input type="checkbox" className="mt-1" disabled={spreads} checked={marks && !spreads} onChange={(e) => setMarks(e.target.checked)} />
            <span>Crop marks<span className="block text-xs opacity-70">Lines showing where to cut. Only if your printer asks for them.</span></span></label>
        </fieldset>
        {error && <p role="alert" className="text-sm text-red-500">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={!!busy}>Cancel</Button>
          <Button onClick={go} disabled={!!busy} className="gap-2">{busy && <Loader2 className="h-4 w-4 animate-spin" />}{busy || 'Download'}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
