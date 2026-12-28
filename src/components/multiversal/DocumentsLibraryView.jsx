import LoadingTale from '@/components/LoadingTale';
import { fetchAll } from '@/lib/fetchAll';
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Files, FileText, Library, FileSpreadsheet, PenLine, Search, Folder as FolderIcon, Plus, Pencil, Trash2, Check, X, Upload, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import PlanetSelect, { universeOfWorld } from '@/components/multiversal/PlanetSelect';
import { confirmDialog } from '@/lib/dialogs';
import { base44 } from '@/api/base44Client';
import { Input } from '@/components/ui/input';
import useMultiSelect from '@/hooks/useMultiSelect';
import SelectBox from '@/components/SelectBox';
import SelectionBar from '@/components/SelectionBar';
import { byTitle, formatSize, createWrittenDoc, createBlankPdf, deleteDocument } from '@/lib/pdfDocs';
import { docIcon } from '@/lib/docKinds';
import { importFile, ACCEPT } from '@/lib/docImport';
import { createSheet } from '@/lib/sheets/sheetDocs';
import { toast } from '@/components/ui/use-toast';
import { universeRecords } from '@/lib/universeRecords';
import useLongList from '@/hooks/useLongList';
import { RailHeading, RailChoice } from '@/components/AppRail';
import UniverseFrame, { FrameSearch, FrameLoading, FrameEmpty } from '@/components/universe/UniverseFrame';
import LoreLibrarian from '@/components/LoreLibrarian';
import { useAIEnabled } from '@/lib/aiSettings';

const isLight = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.62;
};
const KINDS = [['all', 'All'], ['written', 'Written'], ['pdf', 'PDFs'], ['sheet', 'Spreadsheets']];

const KIND_ICONS = { all: Files, written: PenLine, pdf: FileText, sheet: FileSpreadsheet };

// Every document on every planet (or one universe's), grouped by universe. With
// `lib` (see UniverseLibrary) it's one universe's, laid out like its planets' pages.
export default function DocumentsLibraryView({ universes, worlds, universeId = '', lib = null }) {
  const [docs, setDocs] = useState(null);
  const [folders, setFolders] = useState([]);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const [adding, setAdding] = useState(false);
  const [newKind, setNewKind] = useState('written');
  const [newTitle, setNewTitle] = useState('');
  const [newWorld, setNewWorld] = useState('');
  const [newFiles, setNewFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState(null); // { id, title }
  const sel = useMultiSelect();
  const aiEnabled = useAIEnabled();

  useEffect(() => {
    (async () => {
      const { Document, DocumentFolder } = base44.entities, ids = lib?.worlds.map((w) => w.id);
      const failed = (err) => { console.error(err); toast({ title: 'Some of your documents could not be loaded', description: 'They are safe. Check your connection and reload the page.', variant: 'destructive' }); return []; };
      const [d, f] = await Promise.all(lib ? [
        universeRecords(Document, universeId, ids, '-updated_date').catch(failed),
        universeRecords(DocumentFolder, universeId, ids, 'name').catch(() => []),
      ] : [
        fetchAll(Document, null, '-updated_date').catch(failed),
        DocumentFolder.list('name', 2000).catch(() => []),
      ]);
      setFolders(f);
      setDocs(d);
    })();
  }, []);

  const worldOf = (id) => worlds.find((w) => w.id === id);
  const uniOf = (d) => d.universe_id || worldOf(d.world_id)?.universe_id || '';
  const folderName = (id) => folders.find((f) => f.id === id)?.name || '';
  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = (docs || [])
      .filter((d) => (lib ? lib.here(d.world_id) : !universeId || uniOf(d) === universeId))
      .filter((d) => kind === 'all' || (d.kind || 'pdf') === kind)
      .filter((d) => !term || `${d.title} ${d.description || ''} ${worldOf(d.world_id)?.name || ''} ${folderName(d.folder_id)}`.toLowerCase().includes(term))
      .sort(byTitle);
    const map = new Map();
    for (const d of list) {
      const uid = uniOf(d);
      if (!map.has(uid)) map.set(uid, []);
      map.get(uid).push(d);
    }
    return [...map.entries()].map(([uid, items]) => ({ universe: universes.find((u) => u.id === uid), items }));
  }, [docs, folders, q, kind, universeId, universes, worlds, lib?.planet]); // eslint-disable-line
  const shownDocs = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const list = useLongList(docs && shownDocs, `${universeId}:documents:${lib?.planet}:${kind}:${q}`);

  const create = async (e) => {
    e.preventDefault();
    if (!newWorld) return;
    const opts = { worldId: newWorld, universeId: universeOfWorld(worlds, newWorld) };
    setBusy(true);
    try {
      const made = newKind === 'upload'
        ? await Promise.all(newFiles.map((f) => importFile(f, opts).then((rec) => { if (rec.notice) toast({ title: `Added ${f.name}`, description: rec.notice }); return rec; }, (err) => { toast({ title: `Couldn’t add ${f.name}`, description: err.message, variant: 'destructive' }); return null; })))
        : [newKind === 'sheet' ? await createSheet({ ...opts, title: newTitle.trim() || 'Untitled' }) : newKind === 'pdf' ? await createBlankPdf({ ...opts, title: newTitle.trim() || 'Untitled' }) : await createWrittenDoc({ ...opts, title: newTitle.trim() || 'Untitled' })];
      setDocs((prev) => [...made.filter(Boolean), ...(prev || [])]);
      setAdding(false); setNewTitle(''); setNewFiles([]);
    } catch (err) { console.error(err); toast({ title: 'Couldn’t create it', description: err.message, variant: 'destructive' }); }
    setBusy(false);
  };
  const rename = async () => {
    const { id, title } = renaming;
    setRenaming(null);
    if (!title.trim()) return;
    setDocs((prev) => prev.map((x) => (x.id === id ? { ...x, title: title.trim() } : x)));
    await base44.entities.Document.update(id, { title: title.trim() }).catch((err) => console.error(err));
  };
  const remove = async (d) => {
    if (!(await confirmDialog({ title: `Delete “${d.title || 'Untitled'}”?`, message: "The document, its links to lore cards and its cards on boards are removed. This can't be undone.", danger: true }))) return;
    setDocs((prev) => prev.filter((x) => x.id !== d.id));
    await deleteDocument(d).catch((err) => console.error(err));
  };

  const shownIds = shownDocs.map((d) => d.id);
  const deleteSelected = async () => {
    const list = (docs || []).filter((d) => sel.has(d.id));
    if (!list.length || !(await confirmDialog({ title: `Delete ${list.length} document${list.length === 1 ? '' : 's'}?`, message: "The documents, their links to lore cards and their cards on boards are removed. This can't be undone.", danger: true }))) return;
    setDocs((prev) => prev.filter((d) => !sel.has(d.id)));
    sel.clear();
    await Promise.all(list.map((d) => deleteDocument(d).catch((err) => console.error(err))));
  };

  const muted = { color: 'hsl(var(--muted-foreground))' };
  const card = (d) => {
    const ink = d.color ? (isLight(d.color) ? '#1c1917' : '#ffffff') : null;
    const Icon = docIcon(d);
    const folder = folderName(d.folder_id);
    return (
      <div key={d.id} className="group relative rounded-xl" style={sel.has(d.id) ? { boxShadow: '0 0 0 2px hsl(var(--primary))' } : undefined}>
      {renaming?.id !== d.id && <SelectBox checked={sel.has(d.id)} show={sel.count > 0} onToggle={(e) => sel.toggle(d.id, e, shownIds)} className="bottom-2 right-2" />}
      {renaming?.id === d.id ? (
        <form onSubmit={(e) => { e.preventDefault(); rename(); }} className="flex h-36 flex-col justify-center gap-2 rounded-xl border p-3" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--primary))' }}>
          <Input autoFocus value={renaming.title} onChange={(e) => setRenaming({ ...renaming, title: e.target.value })} onKeyDown={(e) => { if (e.key === 'Escape') setRenaming(null); }} className="h-8" />
          <div className="flex justify-end gap-1">
            <button type="button" onClick={() => setRenaming(null)} className="rounded p-1.5 hover:bg-[hsl(var(--muted))]" title="Cancel"><X className="h-4 w-4" style={muted} /></button>
            <button type="submit" className="rounded p-1.5 hover:bg-[hsl(var(--muted))]" title="Save"><Check className="h-4 w-4" style={{ color: 'hsl(var(--primary))' }} /></button>
          </div>
        </form>
      ) : (
      <Link to={`/world/${d.world_id}/documents/${d.id}`} onClick={(e) => { if (sel.count > 0 || e.shiftKey) { e.preventDefault(); sel.toggle(d.id, e, shownIds); } }}
        className="flex h-36 flex-col rounded-xl border p-4 transition hover:-translate-y-0.5 hover:shadow-lg"
        style={d.color ? { background: d.color, borderColor: 'transparent' } : { background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        <Icon className="h-6 w-6 shrink-0" style={{ color: ink || 'hsl(var(--primary))', opacity: ink ? 0.85 : 1 }} />
        <p className="mt-2 line-clamp-2 text-sm font-semibold leading-snug" style={{ color: ink || 'hsl(var(--card-foreground))' }}>{d.title || 'Untitled'}</p>
        <p className="mt-auto truncate pt-1 text-[11px]" style={ink ? { color: ink, opacity: 0.75 } : muted}>
          {worldOf(d.world_id)?.name || 'Planet'}
          {folder ? <> · <FolderIcon className="mb-0.5 inline h-3 w-3" /> {folder}</> : null}
          {d.kind !== 'written' && d.size ? ` · ${formatSize(d.size)}` : ''}
        </p>
      </Link>
      )}
      {renaming?.id !== d.id && (
        <div className="absolute right-2 top-2 flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <button type="button" onClick={() => setRenaming({ id: d.id, title: d.title || '' })} className="rounded-md p-1.5" style={{ background: 'hsl(var(--card))' }} title="Rename"><Pencil className="h-3.5 w-3.5" style={muted} /></button>
          <button type="button" onClick={() => remove(d)} className="rounded-md p-1.5" style={{ background: 'hsl(var(--card))' }} title="Delete this document"><Trash2 className="h-3.5 w-3.5" style={{ color: 'hsl(var(--destructive))' }} /></button>
        </div>
      )}
      </div>
    );
  };
  const selection = (
    <SelectionBar count={sel.count} total={shownIds.length} noun="document" onSelectAll={() => sel.selectAll(shownIds)} onClear={sel.clear}>
      <Button size="sm" variant="destructive" className="gap-1.5" onClick={deleteSelected}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
    </SelectionBar>
  );
  const form = adding && (
    <form onSubmit={create} className="mb-6 space-y-3 rounded-xl border p-4" style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--card))' }}>
      <div className="flex flex-wrap gap-1.5">
        {[['written', 'Written document', PenLine], ['sheet', 'Spreadsheet', FileSpreadsheet], ['pdf', 'Blank PDF', FileText], ['upload', 'Upload files', Upload]].map(([k, label, Icon]) => (
          <button key={k} type="button" onClick={() => setNewKind(k)} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
            style={newKind === k ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {newKind === 'upload' ? (
          <label className="min-w-[12rem] flex-1 text-xs" style={muted}>PDF, Word, Pages, Excel or CSV files
            <input type="file" accept={ACCEPT} multiple onChange={(e) => setNewFiles([...(e.target.files || [])])} className="mt-1 block w-full text-sm" style={{ color: 'hsl(var(--foreground))' }} />
          </label>
        ) : (
          <label className="min-w-[12rem] flex-1 text-xs" style={muted}>Title
            <Input autoFocus value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Untitled" className="mt-1" />
          </label>
        )}
        <label className="min-w-[12rem] flex-1 text-xs" style={muted}>On the planet
          <PlanetSelect value={newWorld} onChange={setNewWorld} universes={universes} worlds={worlds} universeId={universeId} className="mt-1" />
        </label>
        <Button type="button" variant="outline" onClick={() => setAdding(false)} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy || !newWorld || (newKind === 'upload' && !newFiles.length)} className="gap-2">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Create
        </Button>
      </div>
    </form>
  );

  if (lib) {
    const here = (docs || []).filter((d) => lib.here(d.world_id));
    return (
      <UniverseFrame lib={lib} count={docs && `${shownDocs.length} document${shownDocs.length === 1 ? '' : 's'}`} counts={docs && lib.count(docs)} scroll={list.scroll}
        rail={<>
          <RailHeading>Kinds</RailHeading>
          <div className="space-y-1">
            {KINDS.map(([k, label]) => (
              <RailChoice key={k} icon={KIND_ICONS[k]} label={label} active={kind === k} onClick={() => setKind(k)} count={here.filter((d) => k === 'all' || (d.kind || 'pdf') === k).length} />
            ))}
          </div>
        </>}
        tools={<>
          {aiEnabled && <LoreLibrarian universeId={universeId} worldName="" buttonLabel="Ask the Librarian" />}
          <Button asChild variant="outline"><Link to={`/universe/${universeId}/series`} className="gap-2"><Library className="h-4 w-4" /> Series & misleads</Link></Button>
          <FrameSearch value={q} onChange={setQ} placeholder="Search all documents…" />
          <Button className="gap-2" onClick={() => { if (lib.planet && lib.planet !== 'none') setNewWorld(lib.planet); setAdding(true); }}><Plus className="h-4 w-4" /> New Document</Button>
        </>}>
        {form}
        {selection}
        {!docs ? <FrameLoading /> : !shownDocs.length ? <FrameEmpty icon={FileText}>{docs.length ? 'No documents match.' : 'No documents yet. Add one with New Document.'}</FrameEmpty>
          : <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">{list.shown.map(card)}</div>}
        {list.more}
      </UniverseFrame>
    );
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-40" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search documents…" className="pl-9" />
        </div>
        <div className="flex gap-1.5">
          {KINDS.map(([k, label]) => (
            <button key={k} onClick={() => setKind(k)} className="rounded-lg px-3 py-1.5 text-xs font-medium"
              style={kind === k ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : { background: 'hsl(var(--muted))', color: 'hsl(var(--muted-foreground))' }}>{label}</button>
          ))}
        </div>
        <Button className="ml-auto gap-2" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> New Document</Button>
      </div>
      {form}
      {selection}
      {!docs ? (
        <div className="flex justify-center py-24"><LoadingTale /></div>
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed py-24 text-center" style={{ borderColor: 'hsl(var(--border))' }}>
          <FileText className="mb-3 h-14 w-14 opacity-20" />
          <p className="text-sm" style={muted}>{docs.length ? 'No documents match.' : 'No documents yet. Add one with New Document.'}</p>
        </div>
      ) : groups.map(({ universe, items }) => (
        <section key={universe?.id || 'unknown'} className="mb-8">
          <h2 className="mb-3 text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>{universe?.name || 'Unknown universe'} <span className="text-sm font-normal" style={muted}>· {items.length} document{items.length === 1 ? '' : 's'}</span></h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {items.map(card)}
          </div>
        </section>
      ))}
    </div>
  );
}