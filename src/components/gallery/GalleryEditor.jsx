import React, { useRef, useState } from 'react';
import { Star, X, ChevronLeft, ChevronRight, Upload, Images, Loader2, Crop } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { uploadToLibrary } from '@/lib/imageLibrary';
import ImagePickerDialog from '@/components/gallery/ImagePickerDialog';
import useDragSort, { moveItem } from '@/hooks/useDragSort';
import DragHandle from '@/components/DragHandle';
import PreviewCropDialog from '@/components/gallery/PreviewCropDialog';

// A card's pictures in the editor: upload several, pick from the Images
// library, reorder, caption, remove, and star one as the cover. "Choose
// preview" picks the cover and frames the part of it that previews show
// (crop: { url, x, y, zoom }, changed through onCrop).
export default function GalleryEditor({ pictures, cover, onChange, meta = {}, crop = null, onCrop = null }) {
  const [uploading, setUploading] = useState(false);
  const [framing, setFraming] = useState(false);
  const [picking, setPicking] = useState(false);
  const fileRef = useRef(null);

  const set = (list, nextCover = cover) => {
    const c = list.some((p) => p.url === nextCover) ? nextCover : (list[0]?.url || '');
    onChange(list, c);
  };
  const add = (urls) => set([...pictures, ...urls.filter((u) => !pictures.some((p) => p.url === u)).map((url) => ({ url, caption: '' }))], cover || urls[0]);
  const upload = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    try {
      const urls = [];
      for (const f of files) urls.push((await uploadToLibrary(f, meta)).url);
      add(urls);
    } catch (err) { console.error(err); }
    setUploading(false);
  };
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= pictures.length) return;
    const next = [...pictures];
    [next[i], next[j]] = [next[j], next[i]];
    set(next);
  };

  const sort = useDragSort({ onMove: (from, to) => set(moveItem(pictures, from, to)) });

  return (
    <div>
      {pictures.length > 0 && (
        <div className="mb-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {pictures.map((p, i) => {
            const isCover = p.url === cover;
            return (
              <div key={p.url} {...sort.item(i)} className="group relative overflow-hidden rounded-lg border-2" style={{ borderColor: isCover ? 'hsl(var(--primary))' : 'hsl(var(--border))', ...sort.style(i) }}>
                <DragHandle {...sort.handle(i)} className="absolute left-1/2 top-1 z-10 -translate-x-1/2 rounded-full bg-black/55 p-0.5 text-white opacity-0 group-hover:opacity-100" size="h-3.5 w-3.5" />
                <img src={p.url} alt={p.caption || ''} className="aspect-square w-full object-cover" />
                <div className="absolute inset-x-0 top-0 flex justify-between p-1">
                  <button type="button" onClick={() => set(pictures, p.url)} title={isCover ? 'Cover picture' : 'Use as the cover'}
                    className="rounded-full bg-black/55 p-1">
                    <Star className="h-3.5 w-3.5" style={{ color: isCover ? '#facc15' : '#fff', fill: isCover ? '#facc15' : 'none' }} />
                  </button>
                  <button type="button" onClick={() => set(pictures.filter((_, k) => k !== i))} title="Remove from this card (it stays in the Images library)"
                    className="rounded-full bg-black/55 p-1 opacity-0 group-hover:opacity-100">
                    <X className="h-3.5 w-3.5 text-white" />
                  </button>
                </div>
                <div className="absolute inset-x-0 bottom-7 flex justify-between px-1 opacity-0 group-hover:opacity-100">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="rounded-full bg-black/55 p-0.5 disabled:opacity-30" title="Move earlier"><ChevronLeft className="h-3.5 w-3.5 text-white" /></button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === pictures.length - 1} className="rounded-full bg-black/55 p-0.5 disabled:opacity-30" title="Move later"><ChevronRight className="h-3.5 w-3.5 text-white" /></button>
                </div>
                <input value={p.caption || ''} placeholder="Caption"
                  onChange={(e) => set(pictures.map((q, k) => (k === i ? { ...q, caption: e.target.value } : q)))}
                  className="w-full border-t bg-transparent px-1.5 py-1 text-[11px] outline-none"
                  style={{ borderColor: 'hsl(var(--border))', color: 'hsl(var(--foreground))' }} />
              </div>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading} className="gap-1">
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} {uploading ? 'Uploading…' : 'Upload pictures'}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setPicking(true)} className="gap-1">
          <Images className="h-3.5 w-3.5" /> From Images library
        </Button>
        {onCrop && pictures.length > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={() => setFraming(true)} className="gap-1" title="Pick the picture previews show, and the part of it that shows">
            <Crop className="h-3.5 w-3.5" /> Choose preview…
          </Button>
        )}
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={upload} />
      </div>
      {pictures.length > 1 && <p className="mt-1 text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>The starred picture is the card's cover and preview{onCrop ? '; Choose preview… picks it and frames the part that shows' : ''}.</p>}
      {onCrop && (
        <PreviewCropDialog open={framing} pictures={pictures} cover={cover} crop={crop}
          onCancel={() => setFraming(false)}
          onSave={(url, c) => { setFraming(false); set(pictures, url); onCrop(c); }} />
      )}
      <ImagePickerDialog open={picking} onClose={() => setPicking(false)} meta={meta}
        exclude={pictures.map((p) => p.url)} onPick={(assets) => add(assets.map((a) => a.url))} />
    </div>
  );
}
