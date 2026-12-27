import React, { useState } from 'react';
import { Image as ImageIcon, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from '@/components/ui/use-toast';

// A cover picture: upload one, replace it, or take it off again. Nothing is
// saved here; the form it sits in saves it with everything else.
export default function CoverImageField({ value, onChange }) {
  const [uploading, setUploading] = useState(false);
  const upload = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      onChange(file_url);
    } catch (err) {
      console.error(err);
      toast({ title: 'The picture was not uploaded', description: 'Please try again in a moment.', variant: 'destructive' });
    }
    setUploading(false);
  };
  const line = { borderColor: 'hsl(var(--border))', color: 'hsl(var(--muted-foreground))' };
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2">
      {value && <img src={value} alt="Cover" className="h-14 w-14 rounded-lg object-cover" />}
      <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed px-3 py-2 text-sm" style={line}>
        <ImageIcon className="h-3.5 w-3.5" /> {uploading ? 'Uploading...' : value ? 'Replace' : 'Upload'}
        <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={upload} />
      </label>
      {value && !uploading && (
        <button type="button" onClick={() => onChange('')} className="flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm hover:bg-[hsl(var(--muted))]" style={line}>
          <X className="h-3.5 w-3.5" /> Remove
        </button>
      )}
    </div>
  );
}
