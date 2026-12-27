import { fetchAll } from '@/lib/fetchAll';
import React, { useEffect, useRef, useState } from 'react';
import { X, Search, Check, Upload, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';
import { Doc, byTitle } from '@/lib/pdfDocs';
import { importFile, ACCEPT } from '@/lib/docImport';
import { Folder, withDescendants } from '@/lib/docFolders';
import { FolderSelect } from '@/components/documents/FolderPicker';
import DocThumb from '@/components/documents/DocThumb';

// Choose documents from this planet's Documents (or the whole universe's), or upload new ones.
export default function DocumentPicker({ worldId, universeId, onPick, onClose, title = 'Choose documents', actionLabel = 'Add', exclude = [] }) {
  const [docs, setDocs] = useState(null);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState([]);
  const [uploading, setUploading] = useState(0);
  const [folders, setFolders] = useState([]);
  const [folder, setFolder] = useState('all');
  const fileRef = useRef(null);

  useEffect(() => {
    const query = worldId ? { world_id: worldId } : { universe_id: universeId };
    fetchAll(Doc, query, 'title').then(setDocs).catch((err) => { console.error(err); setDocs([]); toast({ title: 'Your documents could not be loaded', description: 'Check your connection and try again.', variant: 'destructive' }); });
    Folder.filter(query, 'order', 1000).then(setFolders).catch(() => setFolders([]));
  }, [worldId, universeId]);

  const upload = async (files) => {
    if (!worldId) { toast({ title: 'Open a planet to upload documents to it.' }); return; }
    const list = [...files];
    setUploading(list.length);
    for (const f of list) {
      try {
        const rec = await importFile(f, { worldId, universeId, folderId: folder === 'all' ? '' : folder });
        setDocs((d) => [...(d || []), rec]);
        setPicked((p) => [...p, rec]);
      } catch (err) {
        toast({ title: 'Upload failed', description: err.message, variant: 'destructive' });
      }
      setUploading((n) => n - 1);
    }
  };

  const inFolder = folder === 'all' ? null : folder === '' ? new Set(['']) : withDescendants(folders, folder);
  const shown = (docs || []).filter((d) => !exclude.includes(d.id) && (!inFolder || inFolder.has(d.folder_id || '')) && (d.title || '').toLowerCase().includes(q.toLowerCase())).sort(byTitle);
  const toggle = (d) => setPicked((p) => (p.some((x) => x.id === d.id) ? p.filter((x) => x.id !== d.id) : [...p, d]));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative z-10 flex max-h-[80vh] w-full max-w-lg flex-col rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="font-bold text-card-foreground">{title}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex items-center gap-2 px-5 pt-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search documents…" className="pl-9" autoFocus />
          </div>
          {worldId && (
            <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading > 0} className="gap-1.5">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload
            </Button>
          )}
          <input ref={fileRef} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
        </div>
        {folders.length > 0 && (
          <div className="px-5 pt-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              Folder
              <FolderSelect allOption folders={folders} value={folder === 'all' ? '__all' : folder} onChange={(v) => setFolder(v === '__all' ? 'all' : v)}
                className="flex-1 rounded-md border border-border bg-background px-2 py-1 text-xs text-foreground" />
            </div>
          </div>
        )}
        <div className="grid flex-1 grid-cols-3 gap-3 overflow-y-auto p-5">
          {!docs && <p className="col-span-3 text-center text-sm text-muted-foreground">Loading…</p>}
          {docs && shown.length === 0 && (
            <p className="col-span-3 py-6 text-center text-sm text-muted-foreground">
              {docs.length ? 'Nothing found.' : 'No documents yet. Upload one, or make one on the Documents page.'}
            </p>
          )}
          {shown.map((d) => {
            const on = picked.some((x) => x.id === d.id);
            return (
              <button key={d.id} onClick={() => toggle(d)} className={`relative overflow-hidden rounded-lg border-2 text-left transition ${on ? 'border-primary' : 'border-border hover:border-muted-foreground'}`}>
                <DocThumb doc={d} />
                <p className="truncate px-2 py-1 text-xs font-medium text-card-foreground">{d.title || 'Untitled'}</p>
                {on && <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="h-3 w-3" /></span>}
              </button>
            );
          })}
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-5 py-3">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!picked.length} onClick={() => onPick(picked)}>{actionLabel} {picked.length || ''} document{picked.length === 1 ? '' : 's'}</Button>
        </div>
      </div>
    </div>
  );
}