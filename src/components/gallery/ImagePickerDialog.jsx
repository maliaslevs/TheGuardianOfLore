import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Search, Upload, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { listLibrary, uploadToLibrary } from '@/lib/imageLibrary';

// Pick pictures from the Images library (shared across all universes), or
// upload new ones straight into it.
export default function ImagePickerDialog({ open, onClose, onPick, meta = {}, exclude = [] }) {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setPicked([]); setSearch(''); setLoading(true);
    listLibrary().then(setAssets).catch(() => setAssets([])).finally(() => setLoading(false));
  }, [open]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => !exclude.includes(a.url))
      .filter((a) => !q || (a.name || '').toLowerCase().includes(q) || (a.tags || '').toLowerCase().includes(q));
  }, [assets, search, exclude]);

  const toggle = (a) => setPicked((p) => (p.some((x) => x.id === a.id) ? p.filter((x) => x.id !== a.id) : [...p, a]));
  const upload = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    try {
      const made = [];
      for (const f of files) made.push(await uploadToLibrary(f, meta));
      setAssets((prev) => [...made, ...prev]);
      setPicked((p) => [...p, ...made]);
    } catch (err) { console.error(err); }
    setUploading(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Images library</DialogTitle>
          <DialogDescription>Pictures you've uploaded anywhere in your universes. Pick any to add them.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 opacity-50" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or tag…" className="pl-8" />
          </div>
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading} className="gap-1">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload
          </Button>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={upload} />
        </div>
        <div className="grid max-h-[55vh] grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4 md:grid-cols-5">
          {loading && <p className="col-span-full py-8 text-center text-sm opacity-60">Loading…</p>}
          {!loading && shown.length === 0 && <p className="col-span-full py-8 text-center text-sm opacity-60">No pictures yet. Upload some to start your library.</p>}
          {shown.map((a) => {
            const on = picked.some((x) => x.id === a.id);
            return (
              <button key={a.id} type="button" onClick={() => toggle(a)} title={a.name}
                className="group relative aspect-square overflow-hidden rounded-lg border-2"
                style={{ borderColor: on ? 'hsl(var(--primary))' : 'transparent' }}>
                <img src={a.url} alt={a.name || ''} loading="lazy" className="h-full w-full object-cover" />
                {on && (
                  <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full" style={{ background: 'hsl(var(--primary))' }}>
                    <Check className="h-3.5 w-3.5" style={{ color: 'hsl(var(--primary-foreground))' }} />
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 truncate bg-black/55 px-1.5 py-0.5 text-left text-[10px] text-white opacity-0 group-hover:opacity-100">{a.name}</span>
              </button>
            );
          })}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={() => { onPick(picked); onClose(); }} disabled={!picked.length}>
            Add {picked.length || ''} picture{picked.length === 1 ? '' : 's'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
