import React, { useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import SpineTitleColor from '@/components/documents/SpineTitleColor';
import ImagePickerDialog from '@/components/gallery/ImagePickerDialog';

// A document's cover picture, the colour of the title on its spine, and the series it belongs to (with its number in it).
export default function BookDetailsDialog({ doc, seriesNames = [], onClose, onSave }) {
  const [cover, setCover] = useState(doc.cover_url || '');
  const [series, setSeries] = useState(doc.series || '');
  const [num, setNum] = useState(doc.series_number ?? '');
  const [ink, setInk] = useState(doc.title_color || '');
  const [picking, setPicking] = useState(false);
  const save = () => {
    const name = series.trim();
    onSave({ cover_url: cover, title_color: ink, series: name, series_number: name && num !== '' ? Number(num) : null });
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Cover, spine & series</DialogTitle>
          <DialogDescription>“{doc.title || 'Untitled'}”</DialogDescription>
        </DialogHeader>
        <div className="flex gap-4">
          <div className="relative flex aspect-[2/3] w-28 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
            {cover ? <img src={cover} alt="Cover" className="h-full w-full object-cover" /> : <ImagePlus className="h-7 w-7 text-muted-foreground" />}
            {cover && (
              <button onClick={() => setCover('')} title="Remove the cover" className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"><X className="h-3.5 w-3.5" /></button>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <Button variant="outline" size="sm" onClick={() => setPicking(true)} className="gap-2"><ImagePlus className="h-4 w-4" /> {cover ? 'Change cover' : 'Add a cover'}</Button>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Series</label>
              <Input value={series} onChange={(e) => setSeries(e.target.value)} list="doc-series-names" placeholder="Not in a series" className="mt-1" />
              <datalist id="doc-series-names">{seriesNames.map((s) => <option key={s} value={s} />)}</datalist>
            </div>
            {series.trim() && (
              <div>
                <label className="text-xs font-medium text-muted-foreground">Book number</label>
                <Input type="number" min={0} step="any" value={num} onChange={(e) => setNum(e.target.value)} placeholder="1" className="mt-1 w-24" />
              </div>
            )}
          </div>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">Title on the spine</p>
          <p className="mb-1.5 text-xs text-muted-foreground">Its colour on the bookshelves of your 3D rooms. The spine itself takes the tile colour.</p>
          <SpineTitleColor value={ink} onChange={setInk} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save}>Save</Button>
        </div>
        <ImagePickerDialog open={picking} onClose={() => setPicking(false)} meta={{ name: `${doc.title || 'Book'} cover` }}
          onPick={(list) => { setPicking(false); if (list?.[0]?.url) setCover(list[0].url); }} />
      </DialogContent>
    </Dialog>
  );
}