import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import { exportMapPng } from '@/lib/worldExport';
import { PICTURE_SIZES, savePicture } from '@/lib/mapPicture';

const pick = (on) => (on ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' } : { borderColor: 'hsl(var(--border))' });
function Choice({ label, value, onChange, items }) {
  return (
    <div><p className="mb-1.5 text-sm font-medium">{label}</p>
      <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">{items.map(([k, l, note]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className="rounded-md border px-3 py-1.5 text-sm" style={pick(value === k)}>{l}{note && <span className="block text-[11px] opacity-75">{note}</span>}</button>)}</div>
    </div>
  );
}
// Downloads the whole open map as a picture · maker: { make({ dots, names, floors }) → canvas, ratio, floors }, given by the map on screen
export default function MapPictureDialog({ map, maker, onClose }) {
  const [format, setFormat] = useState('png'), [size, setSize] = useState('print'), [names, setNames] = useState('normal'), [floors, setFloors] = useState('all'), [busy, setBusy] = useState(false), many = maker.current?.floors > 1, plan = !!maker.current?.floors;
  const go = async () => {
    setBusy(true); const dots = PICTURE_SIZES.find(([k]) => k === size)[2];
    try {
      const canvas = await maker.current.make({ dots, names: { small: 2.4, normal: 1.6, large: 1 }[names], floors }); await savePicture(canvas, map.name || 'Map', format);
      toast({ title: 'Picture downloaded', description: `${canvas.width.toLocaleString()} × ${canvas.height.toLocaleString()} dots. Look in your downloads folder.` }); onClose();
    } catch (err) {
      console.error(err);
      try { await exportMapPng(map); toast({ title: 'Downloaded as a drawn chart', description: 'Your browser would not save the map as it looks here, so it was drawn as a chart instead.' }); onClose(); } catch (e) { toast({ title: 'The picture was not made', description: e?.message || 'Please try a smaller size.', variant: 'destructive' }); }
    } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !busy) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Download “{map.name || 'this map'}” as a picture</DialogTitle><DialogDescription>The whole map, not only what is on screen, in the style and era you are looking at.</DialogDescription></DialogHeader>
        <div className="space-y-4">
          <Choice label="File type" value={format} onChange={setFormat} items={[['png', 'PNG', 'Sharpest'], ['jpeg', 'JPEG', 'Smaller file']]} />
          <Choice label="Size" value={size} onChange={setSize} items={PICTURE_SIZES.map(([k, l, n]) => [k, l, `${n.toLocaleString()} dots`])} />
          {!plan && <Choice label="Names and pins" value={names} onChange={setNames} items={[['small', 'Small'], ['normal', 'Normal'], ['large', 'Large']]} />}
          {many && <Choice label="Floors" value={floors} onChange={setFloors} items={[['all', 'All floors, one under another'], ['this', 'Only the one shown']]} />}
          <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={go} disabled={busy}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}{busy ? 'Drawing it…' : 'Download'}</Button></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
