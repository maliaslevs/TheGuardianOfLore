import React, { useRef, useState } from 'react';
import { Upload, Images, Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { uploadToLibrary } from '@/lib/imageLibrary';
import ImagePickerDialog from '@/components/gallery/ImagePickerDialog';

// A resource's picture in its editor: upload one, pick one from the Images
// library, replace it, or remove it (the emoji icon shows again).
export default function GoodImageField({ url, onChange, icon, meta = {} }) {
  const [uploading, setUploading] = useState(false);
  const [picking, setPicking] = useState(false);
  const fileRef = useRef(null);

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try { onChange((await uploadToLibrary(file, meta)).url); } catch (err) { console.error(err); }
    setUploading(false);
  };

  return (
    <div>
      <label className="mb-1 block text-xs font-medium" style={{ color: 'hsl(var(--muted-foreground))' }}>Picture</label>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => fileRef.current?.click()} title={url ? 'Replace the picture' : 'Upload a picture'}
          className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border text-3xl"
          style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--muted))' }}>
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" style={{ color: 'hsl(var(--muted-foreground))' }} />
            : url ? <img src={url} alt="" className="h-full w-full object-cover" /> : (icon || '📦')}
        </button>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading} className="gap-1">
            <Upload className="h-3.5 w-3.5" /> {url ? 'Replace' : 'Upload picture'}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setPicking(true)} disabled={uploading} className="gap-1">
            <Images className="h-3.5 w-3.5" /> From Images library
          </Button>
          {url && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')} className="gap-1" style={{ color: 'hsl(var(--destructive))' }}>
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </Button>
          )}
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={upload} />
      </div>
      <p className="mt-1 text-[11px]" style={{ color: 'hsl(var(--muted-foreground))' }}>
        {url ? 'The picture shows in place of the icon everywhere this resource is listed.' : 'Without a picture, the icon is shown.'}
      </p>
      <ImagePickerDialog open={picking} onClose={() => setPicking(false)} meta={meta}
        exclude={url ? [url] : []} onPick={(assets) => { if (assets?.[0]?.url) onChange(assets[0].url); }} />
    </div>
  );
}
