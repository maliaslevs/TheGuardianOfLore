import { fetchAll } from '@/lib/fetchAll';
import React, { useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Globe2, Upload, FileText, FileSpreadsheet, Search, MoreVertical, Pencil, Trash2, Loader2, LayoutDashboard, Plus, FolderPlus,
  Folder as FolderIcon, FolderOpen, FolderInput, ChevronRight, ChevronDown, Home, Palette, PenLine, Inbox, Pipette, X, Library,
} from 'lucide-react';
import BookDetailsDialog from '@/components/documents/BookDetailsDialog';
import { base44 } from '@/api/base44Client';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import BackLink from '@/components/BackLink';
import NameDialog from '@/components/NameDialog';
import NewDocumentDialog from '@/components/documents/NewDocumentDialog';
import { MoveToFolderDialog } from '@/components/documents/FolderPicker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useTheme } from '@/lib/ThemeContext';
import { applyWorldTheme } from '@/lib/applyWorldTheme';
import { usePageLabel } from '@/lib/navHistory';
import { Doc, deleteDocument, byTitle } from '@/lib/pdfDocs';
import { docIcon, docLine } from '@/lib/docKinds';
import { importFile, ACCEPT } from '@/lib/docImport';
import { Folder, FOLDER_COLORS, byName, childrenOf, folderPath, withDescendants, deleteFolder } from '@/lib/docFolders';
import { useAIEnabled } from '@/lib/aiSettings';
import LoreLibrarian from '@/components/LoreLibrarian';
import { confirmDialog } from '@/lib/dialogs';
import steadySave from '@/lib/steadySave';

const DRAG_TYPE = 'application/x-guardian-doc';
const DOC_COLORS = ['#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#3b82f6', '#06b6d4', '#10b981', '#84cc16', '#78716c', '#1f2937', '#fef3c7', '#e0e7ff'];
const isLight = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.62;
};

// A planet's documents, sorted into folders (one per story, say): write them
// here, start a spreadsheet or a blank PDF, or upload PDFs, Word, Pages, Excel
// and CSV files.
export default function WorldDocuments() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const folderId = params.get('folder') || ''; // '' = top level
  const themeApi = useTheme();
  const [world, setWorld] = useState(null);
  const [docs, setDocs] = useState(null);
  const [folders, setFolders] = useState([]);
  const [q, setQ] = useState('');
  const [uploading, setUploading] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [dropTarget, setDropTarget] = useState(null); // folder id ('' = top) a document is dragged over
  const [renaming, setRenaming] = useState(null); // { doc } | { folder }
  const [creating, setCreating] = useState(null); // 'written' | 'pdf' | 'sheet'
  const [naming, setNaming] = useState(null); // { parent } for a new folder
  const [moving, setMoving] = useState(null); // { doc } | { folder }
  const [details, setDetails] = useState(null); // the document whose cover and series are being set
  const [open, setOpen] = useState({}); // folders expanded in the side tree
  const fileRef = useRef(null);
  const aiEnabled = useAIEnabled();
  const path = folderPath(folders, folderId);
  const here = path[path.length - 1] || null;
  usePageLabel(here ? `${here.name} · Documents` : 'Documents');

  useEffect(() => {
    (async () => {
      try {
        const w = await base44.entities.World.get(id);
        setWorld(w);
        const u = await base44.entities.Universe.get(w.universe_id).catch(() => null);
        applyWorldTheme(themeApi, w, u);
        const [d, f] = await Promise.all([fetchAll(Doc, { world_id: id }, '-created_date'), Folder.filter({ world_id: id }, 'order', 1000).catch(() => [])]);
        setDocs(d);
        setFolders(f);
      } catch (err) { console.error(err); setDocs([]); toast({ title: 'Your documents could not be loaded', description: 'They are safe. Check your connection and reload the page.', variant: 'destructive' }); }
    })();
  }, [id]); // eslint-disable-line

  // Keep the folder you're in (and the ones above it) open in the side tree.
  useEffect(() => { if (path.length) setOpen((o) => ({ ...o, ...Object.fromEntries(path.map((f) => [f.id, true])) })); }, [folderId, folders.length]); // eslint-disable-line

  const go = (fid) => { setQ(''); setParams(fid ? { folder: fid } : {}, { replace: false }); };

  const upload = async (files) => {
    const list = [...files];
    if (!list.length) return;
    setUploading((n) => n + list.length);
    for (const f of list) {
      try {
        const rec = await importFile(f, { worldId: id, universeId: world?.universe_id, folderId });
        setDocs((d) => [rec, ...(d || [])]);
        if (rec.notice) toast({ title: `Added ${f.name}`, description: rec.notice });
      } catch (err) {
        toast({ title: `Couldn't add ${f.name}`, description: err.message, variant: 'destructive' });
      }
      setUploading((n) => n - 1);
    }
  };

  // ── documents ──
  const renameDoc = async (d, title) => {
    setDocs((list) => list.map((x) => (x.id === d.id ? { ...x, title } : x)));
    await Doc.update(d.id, { title });
  };
  const removeDoc = async (d) => {
    if (!(await confirmDialog({ title: `Delete “${d.title}”?`, message: "Its highlights and notes, its links to lore cards and events, and its cards on boards are removed too. This can't be undone.", danger: true }))) return;
    setDocs((list) => list.filter((x) => x.id !== d.id));
    await deleteDocument(d);
  };
  const colorDoc = async (d, color) => {
    setDocs((list) => list.map((x) => (x.id === d.id ? { ...x, color } : x)));
    await Doc.update(d.id, { color });
  };
  // "Any colour…": a colour picker that stays put after the menu closes.
  const colorInput = useRef(null);
  const colorTarget = useRef(null);
  const colorSave = useRef(null);
  const pickCustomColor = (d) => {
    colorTarget.current = d;
    setTimeout(() => { const el = colorInput.current; if (!el) return; el.value = d.color || '#3b82f6'; el.click(); }, 60);
  };
  const onCustomColor = (e) => {
    const d = colorTarget.current;
    if (!d) return;
    const color = e.target.value;
    setDocs((list) => list.map((x) => (x.id === d.id ? { ...x, color } : x)));
    clearTimeout(colorSave.current);
    colorSave.current = setTimeout(() => steadySave('Document', d.id, { color }, 'The document’s colour'), 400);
  };
  const moveDoc = async (docId, to) => {
    const d = docs.find((x) => x.id === docId);
    if (!d || (d.folder_id || '') === (to || '')) return;
    setDocs((list) => list.map((x) => (x.id === docId ? { ...x, folder_id: to } : x)));
    await Doc.update(docId, { folder_id: to });
    toast({ title: `Moved “${d.title}” to ${to ? folders.find((f) => f.id === to)?.name : 'the top level'}` });
  };

  // ── folders ──
  const createFolder = async (name, parent) => {
    const siblings = childrenOf(folders, parent);
    const rec = await Folder.create({
      world_id: id, universe_id: world?.universe_id || '', name, parent_id: parent || '',
      color: FOLDER_COLORS[folders.length % FOLDER_COLORS.length], order: siblings.length,
    });
    setFolders((f) => [...f, rec]);
    if (parent) setOpen((o) => ({ ...o, [parent]: true }));
  };
  const updateFolder = async (f, patch) => {
    setFolders((list) => list.map((x) => (x.id === f.id ? { ...x, ...patch } : x)));
    await Folder.update(f.id, patch);
  };
  const removeFolder = async (f) => {
    const inside = (docs || []).filter((d) => d.folder_id === f.id).length + childrenOf(folders, f.id).length;
    if (!(await confirmDialog({ title: `Delete the folder “${f.name}”?`, message: inside ? `What's inside it (${inside} item${inside === 1 ? '' : 's'}) moves up a level; nothing is deleted.` : 'The folder is empty.', danger: true }))) return;
    await deleteFolder(f, folders, docs || []);
    const up = f.parent_id || '';
    setFolders((list) => list.filter((x) => x.id !== f.id).map((x) => (x.parent_id === f.id ? { ...x, parent_id: up } : x)));
    setDocs((list) => list.map((d) => (d.folder_id === f.id ? { ...d, folder_id: up } : d)));
    if (withDescendants(folders, f.id).has(folderId)) go(up);
  };

  // What's shown: while searching, every match (anywhere); otherwise this folder.
  const searching = q.trim().length > 0;
  const match = (d) => `${d.title} ${d.series || ''} ${d.description || ''} ${d.tags || ''}`.toLowerCase().includes(q.trim().toLowerCase());
  const shownDocs = (docs || []).filter((d) => (searching ? match(d) : (d.folder_id || '') === folderId)).sort(byTitle);
  const shownFolders = searching ? folders.filter((f) => f.name.toLowerCase().includes(q.trim().toLowerCase())).sort(byName) : childrenOf(folders, folderId);
  const countIn = (fid) => {
    const all = withDescendants(folders, fid);
    return (docs || []).filter((d) => all.has(d.folder_id)).length;
  };
  const fg = { color: 'hsl(var(--foreground))' };
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const side = { color: 'hsl(var(--sidebar-foreground))' };

  // Documents can be dragged onto a folder (in the side tree, the folder tiles or the path).
  const dropProps = (fid) => ({
    onDragOver: (e) => { if ([...e.dataTransfer.types].includes(DRAG_TYPE)) { e.preventDefault(); e.stopPropagation(); setDropTarget(fid); } },
    onDragLeave: () => setDropTarget((t) => (t === fid ? null : t)),
    onDrop: (e) => {
      const docId = e.dataTransfer.getData(DRAG_TYPE);
      if (!docId) return;
      e.preventDefault(); e.stopPropagation();
      setDropTarget(null);
      moveDoc(docId, fid);
    },
  });
  const dropStyle = (fid) => (dropTarget === fid ? { outline: '2px solid hsl(var(--primary))', outlineOffset: -2, background: 'hsl(var(--primary) / 0.15)' } : {});

  const treeRow = (f, depth) => {
    const kids = childrenOf(folders, f.id);
    const isOpen = !!open[f.id];
    const active = f.id === folderId;
    return (
      <React.Fragment key={f.id}>
        <div {...dropProps(f.id)} className="group flex items-center rounded-md pr-1 text-sm" style={{ paddingLeft: 4 + depth * 14, ...(active ? { background: 'hsl(var(--primary))' } : {}), ...dropStyle(f.id) }}>
          <button onClick={() => setOpen((o) => ({ ...o, [f.id]: !isOpen }))} className={`flex h-6 w-5 shrink-0 items-center justify-center ${kids.length ? '' : 'invisible'}`}
            style={active ? { color: 'hsl(var(--primary-foreground))' } : muted}>
            {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
          <Link to={`?folder=${f.id}`} onClick={() => setQ('')} className="flex min-w-0 flex-1 items-center gap-1.5 py-1 text-left" style={active ? { color: 'hsl(var(--primary-foreground))' } : side}>
            {active ? <FolderOpen className="h-4 w-4 shrink-0" /> : <FolderIcon className="h-4 w-4 shrink-0" style={{ color: f.color || undefined }} />}
            <span className="truncate">{f.name}</span>
          </Link>
          <span className="ml-1 text-[10px] tabular-nums group-hover:hidden" style={active ? { color: 'hsl(var(--primary-foreground))' } : muted}>{countIn(f.id) || ''}</span>
          <FolderMenu folder={f} triggerClass="hidden group-hover:flex" light={active}
            onNew={() => setNaming({ parent: f.id })} onRename={() => setRenaming({ folder: f })} onMove={() => setMoving({ folder: f })}
            onColor={(c) => updateFolder(f, { color: c })} onDelete={() => removeFolder(f)} />
        </div>
        {isOpen && kids.map((k) => treeRow(k, depth + 1))}
      </React.Fragment>
    );
  };

  // Books in a series are shown together under its name, in their order.
  const seriesOf = (d) => String(d.series || '').trim();
  const seriesNames = [...new Set((docs || []).map(seriesOf).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
  const bookNo = (d) => (typeof d.series_number === 'number' ? d.series_number : Infinity);
  const seriesGroups = seriesNames.map((s) => [s, shownDocs.filter((d) => seriesOf(d) === s).sort((a, b) => (bookNo(a) - bookNo(b)) || byTitle(a, b))]).filter(([, l]) => l.length);
  const looseDocs = shownDocs.filter((d) => !seriesOf(d));
  const saveDetails = async (d, patch) => {
    setDocs((list) => list.map((x) => (x.id === d.id ? { ...x, ...patch } : x)));
    try { await Doc.update(d.id, patch); } catch (err) { console.error(err); toast({ title: 'Could not save the cover, spine and series', description: 'Please try again.', variant: 'destructive' }); }
  };

  const docTile = (d) => {
    const inFolder = d.folder_id ? folders.find((f) => f.id === d.folder_id) : null;
    const ink = d.cover_url ? '#ffffff' : d.color ? (isLight(d.color) ? '#1c1917' : '#ffffff') : null;
    const Icon = docIcon(d);
    return (
      <div key={d.id} draggable onDragStart={(e) => { e.dataTransfer.setData(DRAG_TYPE, d.id); e.dataTransfer.effectAllowed = 'move'; }}
        className="group relative overflow-hidden rounded-xl border transition hover:-translate-y-0.5 hover:shadow-lg"
        style={d.color ? { background: d.color, borderColor: 'transparent' } : { background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}>
        {d.cover_url && (
          <>
            <img src={d.cover_url} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-cover" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
          </>
        )}
        <Link to={`/world/${id}/documents/${d.id}`} draggable={false} className={`relative flex w-full flex-col p-4 text-left ${d.cover_url ? 'h-56' : 'h-36'}`}>
          {!d.cover_url && <Icon className="h-7 w-7 shrink-0" style={{ color: ink || 'hsl(var(--primary))', opacity: ink ? 0.85 : 1 }} />}
          <p className={`${d.cover_url ? 'mt-auto' : 'mt-3'} line-clamp-2 text-sm font-semibold leading-snug`} style={{ color: ink || 'hsl(var(--card-foreground))' }}>
            {seriesOf(d) && typeof d.series_number === 'number' ? <span className="mr-1 opacity-75">#{d.series_number}</span> : null}{d.title || 'Untitled'}
          </p>
          <p className={`${d.cover_url ? '' : 'mt-auto'} truncate pt-1 text-[11px]`} style={ink ? { color: ink, opacity: 0.75 } : muted}>
            {searching && inFolder ? <><FolderIcon className="mb-0.5 mr-0.5 inline h-3 w-3" style={{ color: ink ? undefined : inFolder.color }} />{inFolder.name} · </> : null}
            {searching && seriesOf(d) ? `${seriesOf(d)} · ` : null}
            {docLine(d)}
          </p>
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white opacity-0 transition group-hover:opacity-100" title="More options">
              <MoreVertical className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onSelect={() => setRenaming({ doc: d })} className="gap-2"><Pencil /> Rename</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setMoving({ doc: d })} className="gap-2"><FolderInput /> Move to folder…</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setDetails(d)} className="gap-2"><Library /> Cover, spine & series…</DropdownMenuItem>
            <DropdownMenuSeparator />
            <div className="px-2 py-1.5">
              <p className="mb-1.5 flex items-center gap-1.5 text-xs text-muted-foreground"><Palette className="h-3.5 w-3.5" /> Tile colour</p>
              <div className="flex flex-wrap gap-1.5">
                <button onClick={() => colorDoc(d, '')} title="Default" className="flex h-5 w-5 items-center justify-center rounded-full border-2 bg-card"
                  style={{ borderColor: !d.color ? 'hsl(var(--foreground))' : 'hsl(var(--border))' }}><X className="h-3 w-3 text-muted-foreground" /></button>
                {DOC_COLORS.map((c) => (
                  <button key={c} onClick={() => colorDoc(d, c)} title={c} className="h-5 w-5 rounded-full border-2"
                    style={{ background: c, borderColor: d.color === c ? 'hsl(var(--foreground))' : 'transparent' }} />
                ))}
              </div>
            </div>
            <DropdownMenuItem onSelect={() => pickCustomColor(d)} className="gap-2"><Pipette /> Any colour…</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => removeDoc(d)} className="gap-2" style={{ color: 'hsl(var(--destructive))' }}><Trash2 /> Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <aside className="app-rail doc-rail fixed left-0 top-0 z-30 flex h-screen w-64 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 border-b px-5 py-5" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold" style={fg}>The Guardian of Lore</span>
        </Link>
        <div className="flex-1 overflow-y-auto p-4">
          <BackLink fallback={`/world/${id}`} fallbackLabel={world?.name} />
          <div className="mb-2 mt-1 flex items-center justify-between">
            <h2 className="font-bold" style={fg}>Documents</h2>
            <button onClick={() => setNaming({ parent: '' })} title="New folder" className="rounded p-1 hover:bg-[hsl(var(--muted))]"><FolderPlus className="h-4 w-4" style={muted} /></button>
          </div>
          <div className="space-y-0.5">
            <button {...dropProps('')} onClick={() => go('')} className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm"
              style={{ ...(folderId === '' ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : side), ...dropStyle('') }}>
              <Home className="h-4 w-4" /> All folders
              <span className="ml-auto text-[10px] tabular-nums opacity-70">{(docs || []).filter((d) => !d.folder_id).length || ''}</span>
            </button>
            {childrenOf(folders, '').map((f) => treeRow(f, 0))}
          </div>
          {folders.length === 0 && (
            <p className="mt-3 text-[11px]" style={muted}>Make a folder for each story, then drag documents onto it to sort them.</p>
          )}
          <Link to={`/world/${id}/boards`} className="mt-5 flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-[hsl(var(--muted))]" style={side}>
            <LayoutDashboard className="h-4 w-4" /> Boards
          </Link>
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="ml-64 flex-1 p-8"
        onDragOver={(e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); setDragOver(true); } }}
        onDragLeave={(e) => { if (e.currentTarget === e.target) setDragOver(false); }}
        onDrop={(e) => { if (!e.dataTransfer.files?.length) return; e.preventDefault(); setDragOver(false); upload(e.dataTransfer.files); }}>
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {/* where you are */}
            <div className="mb-1 flex flex-wrap items-center gap-1 text-sm" style={muted}>
              <button {...dropProps('')} onClick={() => go('')} className="rounded px-1 hover:underline" style={dropStyle('')}>Documents</button>
              {path.map((f) => (
                <React.Fragment key={f.id}>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <button {...dropProps(f.id)} onClick={() => go(f.id)} className="rounded px-1 hover:underline" style={dropStyle(f.id)}>{f.name}</button>
                </React.Fragment>
              ))}
            </div>
            <h1 className="flex items-center gap-2 text-3xl font-bold" style={fg}>
              {here && <FolderOpen className="h-7 w-7" style={{ color: here.color || 'hsl(var(--primary))' }} />}
              {searching ? 'Search' : here ? here.name : 'Documents'}
              {here && !searching && (
                <FolderMenu folder={here} light={false}
                  onNew={() => setNaming({ parent: here.id })} onRename={() => setRenaming({ folder: here })} onMove={() => setMoving({ folder: here })}
                  onColor={(c) => updateFolder(here, { color: c })} onDelete={() => removeFolder(here)} />
              )}
            </h1>
            <p className="text-sm" style={muted}>
              {!docs ? 'Loading…' : searching ? `${shownDocs.length} match${shownDocs.length === 1 ? '' : 'es'} in all folders`
                : `${shownDocs.length} document${shownDocs.length === 1 ? '' : 's'}${shownFolders.length ? ` · ${shownFolders.length} folder${shownFolders.length === 1 ? '' : 's'}` : ''} · drop PDF, Word, Pages, Excel or CSV files here to add them`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {aiEnabled && <LoreLibrarian worldId={id} universeId={world?.universe_id} worldName={world?.name} buttonLabel="Ask the Librarian" />}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" style={muted} />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search all documents…" className="w-56 pl-9" />
            </div>
            <Button variant="outline" onClick={() => setNaming({ parent: folderId })} className="gap-2"><FolderPlus className="h-4 w-4" /> Folder</Button>
            <Button variant="outline" onClick={() => fileRef.current?.click()} className="gap-2" disabled={uploading > 0}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {uploading ? `Adding ${uploading}…` : 'Upload'}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button className="gap-2"><Plus className="h-4 w-4" /> New</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuItem onSelect={() => setCreating('written')} className="gap-2"><PenLine /> Write a document</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setCreating('sheet')} className="gap-2"><FileSpreadsheet /> Spreadsheet</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => setCreating('pdf')} className="gap-2"><FileText /> Blank PDF</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setNaming({ parent: folderId })} className="gap-2"><FolderPlus /> Folder</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <input ref={colorInput} type="color" onChange={onCustomColor} className="pointer-events-none absolute h-0 w-0 opacity-0" tabIndex={-1} aria-hidden />
            <input ref={fileRef} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
          </div>
        </div>

        {dragOver && (
          <div className="pointer-events-none fixed inset-0 left-64 z-40 m-4 flex items-center justify-center rounded-2xl border-4 border-dashed text-xl font-bold"
            style={{ borderColor: 'hsl(var(--primary))', background: 'hsl(var(--background) / 0.8)', ...fg }}>
            Drop PDF, Word, Pages, Excel or CSV files to add them{here ? ` to ${here.name}` : ''}
          </div>
        )}

        {docs && !searching && shownDocs.length === 0 && shownFolders.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed py-20 text-center" style={{ borderColor: 'hsl(var(--border))' }}>
            {here ? <Inbox className="mb-3 h-14 w-14 opacity-30" style={fg} /> : <FileText className="mb-3 h-14 w-14 opacity-30" style={fg} />}
            <h2 className="text-xl font-bold" style={fg}>{here ? `${here.name} is empty` : 'No documents yet'}</h2>
            <p className="mb-4 mt-1 max-w-md text-sm" style={muted}>
              {here ? 'Write a document, start a spreadsheet or a blank PDF, or upload files here, or drag documents onto this folder from elsewhere.'
                : 'Write letters, treaties, journals and notes right here, keep lists and prices in a spreadsheet, start a blank PDF to draw on, or upload PDF, Word, Pages, Excel and CSV files. Make a folder for each story to keep them apart.'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setCreating('written')} className="gap-2"><PenLine className="h-4 w-4" /> Write a document</Button>
              <Button variant="outline" onClick={() => setCreating('sheet')} className="gap-2"><FileSpreadsheet className="h-4 w-4" /> Spreadsheet</Button>
              <Button variant="outline" onClick={() => setCreating('pdf')} className="gap-2"><FileText className="h-4 w-4" /> Blank PDF</Button>
              <Button variant="outline" onClick={() => fileRef.current?.click()} className="gap-2"><Upload className="h-4 w-4" /> Upload</Button>
              {!here && <Button variant="outline" onClick={() => setNaming({ parent: '' })} className="gap-2"><FolderPlus className="h-4 w-4" /> Folder</Button>}
            </div>
          </div>
        ) : (
          <>
            {shownFolders.length > 0 && (
              <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {shownFolders.map((f) => (
                  <div key={f.id} {...dropProps(f.id)} className="group relative flex items-center gap-3 rounded-xl border px-3 py-3 transition hover:shadow-md"
                    style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', ...dropStyle(f.id) }}>
                    <Link to={`?folder=${f.id}`} onClick={() => setQ('')} draggable={false} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                      <FolderIcon className="h-9 w-9 shrink-0" style={{ color: f.color || 'hsl(var(--primary))' }} fill={f.color || 'currentColor'} fillOpacity={0.25} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold" style={{ color: 'hsl(var(--card-foreground))' }}>{f.name}</span>
                        <span className="block text-[11px]" style={muted}>
                          {countIn(f.id)} document{countIn(f.id) === 1 ? '' : 's'}
                          {searching && f.parent_id ? ` · in ${folderPath(folders, f.parent_id).map((x) => x.name).join(' › ')}` : ''}
                        </span>
                      </span>
                    </Link>
                    <FolderMenu folder={f} triggerClass="opacity-0 group-hover:opacity-100" light={false}
                      onNew={() => setNaming({ parent: f.id })} onRename={() => setRenaming({ folder: f })} onMove={() => setMoving({ folder: f })}
                      onColor={(c) => updateFolder(f, { color: c })} onDelete={() => removeFolder(f)} />
                  </div>
                ))}
              </div>
            )}
            {seriesGroups.map(([name, list]) => (
              <section key={name} className="mb-6">
                <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold" style={fg}><Library className="h-4 w-4" style={muted} /> {name}
                  <span className="text-xs font-normal" style={muted}>{list.length} book{list.length === 1 ? '' : 's'}</span>
                  {world?.universe_id && <Link to={`/universe/${world.universe_id}/series?name=${encodeURIComponent(name)}`} className="text-xs font-normal underline" style={muted}>Plot & misleads</Link>}</h2>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">{list.map(docTile)}</div>
              </section>
            ))}
            {seriesGroups.length > 0 && looseDocs.length > 0 && <h2 className="mb-2 text-sm font-semibold" style={fg}>Other documents</h2>}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {looseDocs.map(docTile)}
              {searching && shownDocs.length === 0 && shownFolders.length === 0 && <p className="col-span-full text-sm" style={muted}>Nothing matches “{q}”.</p>}
            </div>
          </>
        )}
      </main>

      {details && (
        <BookDetailsDialog doc={details} seriesNames={seriesNames} onClose={() => setDetails(null)}
          onSave={(patch) => { const d = details; setDetails(null); saveDetails(d, patch); }} />
      )}
      {creating && (
        <NewDocumentDialog worldId={id} universeId={world?.universe_id} folderId={folderId} folderName={here?.name || ''} initialKind={creating}
          onClose={() => setCreating(null)} onCreated={(rec) => { setCreating(null); navigate(`/world/${id}/documents/${rec.id}`); }} />
      )}
      {naming && (
        <NameDialog label={naming.parent ? `New folder in ${folders.find((f) => f.id === naming.parent)?.name}` : 'New folder'} initialValue="" submitLabel="Create"
          onCancel={() => setNaming(null)} onSubmit={(name) => { const n = naming; setNaming(null); if (name?.trim()) createFolder(name.trim(), n.parent); }} />
      )}
      {renaming && (
        <NameDialog label={renaming.folder ? 'Rename folder' : 'Rename document'} initialValue={renaming.folder ? renaming.folder.name : renaming.doc.title || ''} submitLabel="Rename"
          onCancel={() => setRenaming(null)}
          onSubmit={(name) => {
            const r = renaming; setRenaming(null);
            if (!name?.trim()) return;
            if (r.folder) updateFolder(r.folder, { name: name.trim() }); else renameDoc(r.doc, name.trim());
          }} />
      )}
      {moving && (
        <MoveToFolderDialog folders={folders}
          title={moving.folder ? `Move “${moving.folder.name}”` : `Move “${moving.doc.title}”`}
          current={moving.folder ? moving.folder.parent_id || '' : moving.doc.folder_id || ''}
          exclude={moving.folder ? withDescendants(folders, moving.folder.id) : new Set()}
          onClose={() => setMoving(null)}
          onPick={(to) => { const m = moving; setMoving(null); if (m.folder) updateFolder(m.folder, { parent_id: to }); else moveDoc(m.doc.id, to); }} />
      )}
    </div>
  );
}

function FolderMenu({ folder, onNew, onRename, onMove, onColor, onDelete, triggerClass = '', light }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className={`h-6 w-6 shrink-0 items-center justify-center rounded ${triggerClass || 'flex'}`} title="Folder options"
          style={{ color: light ? 'hsl(var(--primary-foreground))' : 'hsl(var(--muted-foreground))' }}>
          <MoreVertical className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52">
        <DropdownMenuItem onSelect={onNew} className="gap-2"><FolderPlus /> New folder inside</DropdownMenuItem>
        <DropdownMenuItem onSelect={onRename} className="gap-2"><Pencil /> Rename</DropdownMenuItem>
        <DropdownMenuItem onSelect={onMove} className="gap-2"><FolderInput /> Move to…</DropdownMenuItem>
        <div className="flex items-center gap-1 px-2 py-1.5">
          <Palette className="mr-1 h-4 w-4 opacity-60" />
          {FOLDER_COLORS.map((c) => (
            <button key={c} onClick={() => onColor(c)} className="h-4 w-4 rounded-full border-2" title="Folder colour"
              style={{ background: c, borderColor: folder.color === c ? 'hsl(var(--foreground))' : 'transparent' }} />
          ))}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onDelete} className="gap-2" style={{ color: 'hsl(var(--destructive))' }}><Trash2 /> Delete folder</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}