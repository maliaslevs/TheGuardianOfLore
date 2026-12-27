import React, { useState } from 'react';
import { ImagePlus, Undo2 } from 'lucide-react';
import ImagePickerDialog from '@/components/gallery/ImagePickerDialog';

// A picture of your own on a banner: src, and fit ('whole' to show all of it, not cover the cloth; leave onFit out where there is no choice).
export default function BannerPicture({ src, fit, onPick, onFit, onRemove, button, field, className = '' }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`space-y-2 ${className}`}>
      <button type="button" className={`${button} w-full`} onClick={() => setOpen(true)}>{src ? <img src={src} alt="" className="h-6 w-6 rounded object-contain" /> : <ImagePlus className="h-3.5 w-3.5" />} {src ? 'Change picture' : 'Put a picture on it'}</button>
      {src && onFit && <label className="block">Picture<select value={fit || ''} onChange={(e) => onFit(e.target.value || undefined)} className={`${field} mt-1 w-full`}><option value="">Covers the banner</option><option value="whole">All of it, in the middle</option></select></label>}
      {src && onRemove && <button type="button" className={`${button} w-full`} onClick={onRemove}><Undo2 className="h-3.5 w-3.5" /> Take the picture off</button>}
      <ImagePickerDialog open={open} onClose={() => setOpen(false)} onPick={(list) => { setOpen(false); const a = [].concat(list || [])[0]; if (a?.url) onPick(a.url); }} />
    </div>
  );
}
