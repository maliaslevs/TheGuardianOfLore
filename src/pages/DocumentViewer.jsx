import React, { useCallback, useEffect, useRef, useState } from 'react';
import ToolMenu from '@/components/ui/tool-menu';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Globe2, MousePointer2, Highlighter, PenLine, Type, Eraser, Undo2, ZoomIn, ZoomOut, RotateCcw, RotateCw, ArrowUp, ArrowDown,
  Trash2, FilePlus2, Download, Loader2, FileText, History,
} from 'lucide-react';
import { base44 } from '@/api/base44Client';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import BackLink from '@/components/BackLink';
import PdfPage from '@/components/documents/PdfPage';
import { SideButton, Connections, DocumentFolderField } from '@/components/documents/DocumentSidebar';
import DocumentWriter from '@/pages/DocumentWriter';
import SpreadsheetEditor from '@/pages/SpreadsheetEditor';
import { toast } from '@/components/ui/use-toast';
import { isStored, readLong, saveDoc } from '@/lib/longText';
import { useTheme } from '@/lib/ThemeContext';
import { applyWorldTheme } from '@/lib/applyWorldTheme';
import { usePageLabel } from '@/lib/navHistory';
import steadySave from '@/lib/steadySave';
import { settleHeld, useSaver } from '@/lib/saveHub';
import { useAIExtra } from '@/lib/aiSettings';
import SaveButton from '@/components/SaveButton';
import EditorLibrarian, { LibrarianButton } from '@/components/ai/EditorLibrarian';
import ContinuityChecker from '@/components/ai/ContinuityChecker';
import MisleadsPanel from '@/components/series/MisleadsPanel';
import { confirmDialog } from '@/lib/dialogs';
import {
  Doc, fetchBytes, openPdf, parseAnnotations, saveVersion, rotatePage, deletePage, movePage, insertPdf,
  exportWithAnnotations, downloadBytes, restoreOriginal, deleteDocument, formatSize,
} from '@/lib/pdfDocs';

const TOOLS = [
  ['select', MousePointer2, 'Select and move (Delete removes the selected mark)'],
  ['highlight', Highlighter, 'Highlight: drag over the page'],
  ['pen', PenLine, 'Draw'],
  ['text', Type, 'Text: click the page to write'],
  ['erase', Eraser, 'Eraser: click or drag over marks'],
];
const COLORS = ['#ffd43b', '#69db7c', '#4dabf7', '#f783ac', '#ff6b6b', '#7c3aed', '#111111'];
const PENS = [['Thin', 0.002], ['Medium', 0.004], ['Thick', 0.008]];
const TEXT_SIZES = [['S', 0.014], ['M', 0.02], ['L', 0.03], ['XL', 0.045]];

// Reading and editing one PDF: highlight, draw and write on its pages; rotate,
// move, delete or add pages; download it; and link it to lore, events, maps and boards.
export default function DocumentViewer() {
  const { id, docId } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const themeApi = useTheme();
  const [world, setWorld] = useState(null);
  const [doc, setDoc] = useState(null);
  const [pdf, setPdf] = useState(null);
  const [sizes, setSizes] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [notes, setNotes] = useState([]);
  const [tool, setTool] = useState('select');
  const [color, setColor] = useState(COLORS[0]);
  const [penWidth, setPenWidth] = useState(PENS[1][1]);
  const [textSize, setTextSize] = useState(TEXT_SIZES[1][1]);
  const [zoom, setZoom] = useState(1);
  const [selectedId, setSelectedId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [current, setCurrent] = useState(0);
  const [boxWidth, setBoxWidth] = useState(900);
  const bytesRef = useRef(null);
  const scrollRef = useRef(null);
  const insertRef = useRef(null);
  const history = useRef([]);
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const savedNotes = useRef('[]'), [badNotes, setBadNotes] = useState(false);
  const [asking, setAsking] = useState(false), canCheck = useAIExtra('continuity');
  usePageLabel(doc ? `${doc.title} · Documents` : 'Document');

  // Load the planet, the record and the file.
  const showPdf = useCallback(async (bytes) => {
    const p = await openPdf(bytes);
    const list = [];
    for (let i = 1; i <= p.numPages; i++) {
      const v = (await p.getPage(i)).getViewport({ scale: 1 });
      list.push({ w: v.width, h: v.height });
    }
    bytesRef.current = bytes;
    setPdf((old) => { old?.destroy(); return p; });
    setSizes(list);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await settleHeld(`doc:${docId}`); // (you were just here, and the last of it is still being saved)
        const [w, d] = await Promise.all([base44.entities.World.get(id), Doc.get(docId)]);
        setWorld(w);
        base44.entities.Universe.get(w.universe_id).then((u) => applyWorldTheme(themeApi, w, u)).catch(() => applyWorldTheme(themeApi, w, null));
        if (d.kind === 'written') { setDoc({ ...d, body: await readLong(d, 'body') }); return; } // shown by their own editors
        if (d.kind === 'sheet') { setDoc(d); return; }
        const a = parseAnnotations(await readLong(d, 'annotations'));
        setDoc(d);
        if (d.text_content?.length > 12000 && !isStored(d.text_content)) saveDoc(d.id, { text_content: d.text_content }).catch(() => {}); // from before long texts were zipped
        setNotes(a);
        savedNotes.current = JSON.stringify(a);
        await showPdf(await fetchBytes(d.file_url));
      } catch (err) {
        console.error(err);
        setError(err.message || 'This PDF could not be opened.');
      }
    })();
  }, [id, docId]); // eslint-disable-line

  // Open at ?page=N
  useEffect(() => {
    const n = Number(params.get('page'));
    if (sizes.length && n > 1) setTimeout(() => goTo(n - 1), 300);
  }, [sizes.length]); // eslint-disable-line

  // Width of the reading area.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setBoxWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [pdf]);
  const pageWidth = Math.round(Math.min(Math.max(boxWidth - 64, 320), 1000) * zoom);

  // Save marks shortly after they change (and when leaving).
  const saveNotes = useCallback((list) => {
    const s = JSON.stringify(list);
    if (s === savedNotes.current || !doc) return;
    const before = savedNotes.current;
    savedNotes.current = s;
    saveDoc(doc.id, { annotations: s }).then(() => setBadNotes(false)).catch((err) => {
      console.error(err);
      if (savedNotes.current === s) savedNotes.current = before;
      if (!badNotes) toast({ title: 'Your marks aren’t saved yet', description: 'Please keep this page open. They are sent again in a moment.', variant: 'destructive' });
      setBadNotes(true);
    });
  }, [doc, badNotes]);
  useEffect(() => {
    const t = setTimeout(() => saveNotes(notes), 700);
    return () => clearTimeout(t);
  }, [notes, saveNotes]);
  useEffect(() => () => saveNotes(notesRef.current), [saveNotes]);
  const unsaid = () => !!doc && !!pdf && JSON.stringify(notesRef.current) !== savedNotes.current;
  useEffect(() => { if (!badNotes) return undefined; const t = setInterval(() => saveNotes(notesRef.current), 6000); return () => clearInterval(t); }, [badNotes, saveNotes]); // tried again by itself
  useSaver({ busy: () => !badNotes && unsaid(), failed: () => badNotes, flush: () => saveNotes(notesRef.current) });

  const snapshot = () => { history.current = [...history.current.slice(-59), notesRef.current]; };
  const undo = () => { const prev = history.current.pop(); if (prev) { setNotes(prev); setSelectedId(null); setEditingId(null); } };
  const api = {
    add: (n) => { snapshot(); setNotes((a) => [...a, n]); },
    patch: (nid, p) => setNotes((a) => a.map((x) => (x.id === nid ? { ...x, ...p } : x))),
    remove: (nid, { silent = false } = {}) => { if (!silent) snapshot(); setNotes((a) => a.filter((x) => x.id !== nid)); setSelectedId((s) => (s === nid ? null : s)); },
    select: setSelectedId,
    edit: setEditingId,
    snapshot,
  };

  // Changing colour or size changes the selected mark too.
  const pickColor = (c) => {
    setColor(c);
    if (selectedId) { snapshot(); api.patch(selectedId, { color: c }); }
  };
  const pickTextSize = (s) => {
    setTextSize(s);
    const sel = notes.find((n) => n.id === selectedId);
    if (sel?.type === 'text') { snapshot(); api.patch(sel.id, { size: s }); }
  };
  const pickPen = (w) => {
    setPenWidth(w);
    const sel = notes.find((n) => n.id === selectedId);
    if (sel?.type === 'ink') { snapshot(); api.patch(sel.id, { width: w }); }
  };

  // Keyboard: undo, delete the selected mark, Escape.
  useEffect(() => {
    const key = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) { e.preventDefault(); api.remove(selectedId); }
      else if (e.key === 'Escape') { setSelectedId(null); setTool('select'); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  // Which page is in view.
  const onScroll = () => {
    const el = scrollRef.current;
    const mark = el.scrollTop + el.clientHeight * 0.35;
    const pages = [...el.querySelectorAll('[data-page]')];
    let at = 0;
    pages.forEach((p, i) => { if (p.offsetTop <= mark) at = i; });
    setCurrent(at);
  };
  const goTo = (i) => {
    const el = scrollRef.current?.querySelector(`[data-page="${i}"]`);
    if (el) scrollRef.current.scrollTo({ top: el.offsetTop - 16, behavior: 'smooth' });
  };

  // Page changes make a new version of the file.
  const pageChange = async (label, fn) => {
    if (!bytesRef.current || busy) return;
    setBusy(label);
    try {
      saveNotes(notesRef.current);
      const res = await fn(bytesRef.current, notesRef.current);
      const next = await saveVersion(doc, res.bytes, res.annotations);
      setDoc(next);
      savedNotes.current = JSON.stringify(res.annotations);
      setNotes(res.annotations);
      history.current = [];
      await showPdf(res.bytes);
      return true;
    } catch (err) {
      toast({ title: 'That didn’t work', description: err.message, variant: 'destructive' });
      return false;
    } finally {
      setBusy('');
    }
  };
  const rotate = (q) => pageChange('Turning the page…', (b, a) => rotatePage(b, a, current, q));
  const moveTo = async (to) => { if (await pageChange('Moving the page…', (b, a) => movePage(b, a, current, to))) setTimeout(() => goTo(to), 200); };
  const removePage = async () => {
    if (!(await confirmDialog({ title: `Delete page ${current + 1}?`, message: 'Its highlights and notes go with it. (You can bring back the PDF as first uploaded from the side panel.)', danger: true }))) return;
    pageChange('Deleting the page…', (b, a) => deletePage(b, a, current));
  };
  const insert = (file) => file && pageChange(`Adding pages from ${file.name}…`, (b, a) => insertPdf(b, a, file, current));
  const restore = async () => {
    if (!(await confirmDialog({ title: 'Bring back the original upload?', message: 'Rotated, moved, deleted and added pages are undone. Highlights and notes are kept, but may no longer sit on the right pages.', confirmLabel: 'Bring it back' }))) return;
    setBusy('Restoring…');
    try {
      const res = await restoreOriginal(doc, notesRef.current);
      setDoc(res.doc);
      setNotes(res.annotations);
      savedNotes.current = JSON.stringify(res.annotations);
      history.current = [];
      await showPdf(res.bytes);
    } catch (err) {
      toast({ title: 'Couldn’t restore it', description: err.message, variant: 'destructive' });
    }
    setBusy('');
  };
  const download = async (withNotes) => {
    try {
      setBusy(withNotes ? 'Preparing your copy…' : '');
      const bytes = withNotes && notesRef.current.length ? await exportWithAnnotations(bytesRef.current, notesRef.current) : bytesRef.current;
      downloadBytes(bytes, doc.title || 'document');
    } catch (err) {
      toast({ title: 'Couldn’t make the download', description: err.message, variant: 'destructive' });
    }
    setBusy('');
  };

  const saveField = (patch) => { setDoc((d) => ({ ...d, ...patch })); steadySave('Document', doc.id, patch, 'The document’s details'); };
  const removeDoc = async () => {
    if (!(await confirmDialog({ title: `Delete “${doc.title}”?`, message: "Its highlights and notes, its links and its cards on boards are removed too. This can't be undone.", danger: true }))) return;
    await deleteDocument(doc);
    navigate(`/world/${id}/documents`, { replace: true });
  };

  if (doc?.kind === 'written') return <DocumentWriter initialDoc={doc} world={world} worldId={id} />;
  if (doc?.kind === 'sheet') return <SpreadsheetEditor initialDoc={doc} world={world} worldId={id} />;

  const fg = { color: 'hsl(var(--foreground))' };
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const btn = 'flex h-8 min-w-8 items-center justify-center gap-1 rounded-md px-1.5 text-xs transition hover:bg-[hsl(var(--muted))] disabled:opacity-40';
  const sel = notes.find((n) => n.id === selectedId);
  const showPen = tool === 'pen' || sel?.type === 'ink';
  const showText = tool === 'text' || sel?.type === 'text';

  return (
    <div className="flex h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <aside className="app-rail doc-rail fixed left-0 top-0 z-30 flex h-screen w-72 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 border-b px-5 py-5" style={{ borderColor: 'hsl(var(--sidebar-border))' }}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold" style={fg}>The Guardian of Lore</span>
        </Link>
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          <BackLink fallback={`/world/${id}/documents`} fallbackLabel="Documents" />
          {doc && (
            <>
              <div className="space-y-2">
                <input key={`t:${doc.id}`} defaultValue={doc.title} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== doc.title) saveField({ title: v }); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                  className="w-full rounded-md border bg-transparent px-2 py-1 text-base font-bold outline-none focus:ring-1"
                  style={{ ...fg, borderColor: 'hsl(var(--sidebar-border))' }} title="Rename" />
                <textarea key={`d:${doc.id}`} defaultValue={doc.description || ''} rows={3} placeholder="What is this? (optional)"
                  onBlur={(e) => { if (e.target.value !== (doc.description || '')) saveField({ description: e.target.value }); }}
                  className="w-full resize-y rounded-md border bg-transparent px-2 py-1 text-xs outline-none focus:ring-1"
                  style={{ ...fg, borderColor: 'hsl(var(--sidebar-border))' }} />
                <SaveButton className="flex w-full items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium hover:opacity-80" style={{ ...fg, borderColor: 'hsl(var(--sidebar-border))' }} />
                <p className="text-[11px]" style={muted}>{doc.page_count} page{doc.page_count === 1 ? '' : 's'}{doc.size ? ` · ${formatSize(doc.size)}` : ''}{doc.file_name ? ` · ${doc.file_name}` : ''}</p>
              </div>

              {canCheck && <ContinuityChecker docId={doc.id} title={doc.title} worldId={id} universeId={world?.universe_id} buttonClassName="flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-xs hover:bg-[hsl(var(--muted))] border-[hsl(var(--sidebar-border))] text-[hsl(var(--sidebar-foreground))]" />}
              {world?.universe_id && <MisleadsPanel doc={doc} universeId={world.universe_id} buttonClassName="flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-xs hover:bg-[hsl(var(--muted))] border-[hsl(var(--sidebar-border))] text-[hsl(var(--sidebar-foreground))]" />}
              <DocumentFolderField doc={doc} worldId={id} onMoved={(v) => setDoc((d) => ({ ...d, folder_id: v }))} />
              <Connections doc={doc} worldId={id} universeId={world?.universe_id} />

              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>File</p>
                <SideButton icon={Download} onClick={() => download(true)} disabled={!pdf}>Download with highlights & notes</SideButton>
                <SideButton icon={FileText} onClick={() => download(false)} disabled={!pdf}>Download without them</SideButton>
                {doc.original_url && doc.original_url !== doc.file_url && <SideButton icon={History} onClick={restore}>Bring back the original upload</SideButton>}
                <SideButton icon={Trash2} onClick={removeDoc} danger>Delete this PDF</SideButton>
              </div>
            </>
          )}
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="ml-72 flex min-w-0 flex-1 flex-col">
        {/* toolbar */}
        <div className="z-20 flex flex-wrap items-center gap-1 border-b px-3 py-2" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', ...fg }}>
          {TOOLS.map(([key, Icon, tip]) => (
            <button key={key} title={tip} onClick={() => { setTool(key); setEditingId(null); setSelectedId(null); }} className={btn}
              style={tool === key ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : undefined}>
              <Icon className="h-4 w-4" />
            </button>
          ))}
          <button title="Undo (Ctrl/⌘ Z)" onClick={undo} className={btn} disabled={!history.current.length}><Undo2 className="h-4 w-4" /></button>
          <span className="mx-1 h-6 w-px" style={{ background: 'hsl(var(--border))' }} />
          {COLORS.map((c) => (
            <button key={c} title={c} onClick={() => pickColor(c)} className="h-5 w-5 rounded-full border-2"
              style={{ background: c, borderColor: color === c ? 'hsl(var(--foreground))' : 'hsl(var(--border))' }} />
          ))}
          <input type="color" value={color} onChange={(e) => pickColor(e.target.value)} title="Any colour" className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0" />
          {showPen && (
            <>
              <span className="mx-1 h-6 w-px" style={{ background: 'hsl(var(--border))' }} />
              {PENS.map(([label, w]) => (
                <button key={label} onClick={() => pickPen(w)} className={btn} style={penWidth === w ? { background: 'hsl(var(--muted))' } : undefined}>{label}</button>
              ))}
            </>
          )}
          {showText && (
            <>
              <span className="mx-1 h-6 w-px" style={{ background: 'hsl(var(--border))' }} />
              {TEXT_SIZES.map(([label, s]) => (
                <button key={label} onClick={() => pickTextSize(s)} className={btn} style={textSize === s ? { background: 'hsl(var(--muted))' } : undefined}>{label}</button>
              ))}
            </>
          )}
          <span className="mx-1 h-6 w-px" style={{ background: 'hsl(var(--border))' }} />
          <button title="Zoom out" onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.15).toFixed(2)))} className={btn}><ZoomOut className="h-4 w-4" /></button>
          <button title="Fit to width" onClick={() => setZoom(1)} className={`${btn} w-12 tabular-nums`}>{Math.round(zoom * 100)}%</button>
          <button title="Zoom in" onClick={() => setZoom((z) => Math.min(3, +(z + 0.15).toFixed(2)))} className={btn}><ZoomIn className="h-4 w-4" /></button>

          <div className="ml-auto flex items-center gap-1">
            <LibrarianButton open={asking} onToggle={setAsking} doc={doc} world={world} worldId={id} className="mr-2" />
            <span className="mr-1 text-xs tabular-nums" style={muted}>Page {sizes.length ? current + 1 : 0} of {sizes.length}</span>
            <ToolMenu label="This page" icon={FileText} align="end" disabled={!pdf || !!busy} title="Turn, move, add to or delete the page you are on" items={[
              { label: 'Turn left', icon: RotateCcw, run: () => rotate(-1) }, { label: 'Turn right', icon: RotateCw, run: () => rotate(1) }, '-',
              { label: 'Move up', icon: ArrowUp, disabled: current === 0, run: () => moveTo(current - 1) }, { label: 'Move down', icon: ArrowDown, disabled: current >= sizes.length - 1, run: () => moveTo(current + 1) },
              { label: 'Add pages after it…', hint: 'From another PDF', icon: FilePlus2, run: () => insertRef.current?.click() }, '-',
              { label: 'Delete this page', icon: Trash2, danger: true, disabled: sizes.length <= 1, run: removePage },
            ]} />
            <input ref={insertRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { insert(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
        </div>

        <div ref={scrollRef} onScroll={onScroll} className="relative flex-1 overflow-auto py-6"
          style={{ background: 'hsl(var(--muted))' }}
          onWheel={(e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); setZoom((z) => Math.min(3, Math.max(0.4, +(z - e.deltaY * 0.002).toFixed(2)))); } }}>
          {error ? (
            <div className="mx-auto mt-16 max-w-md text-center" style={fg}>
              <FileText className="mx-auto mb-3 h-12 w-12 opacity-40" />
              <p className="font-semibold">This PDF couldn’t be opened.</p>
              <p className="mt-1 text-sm" style={muted}>{error}</p>
              {doc?.file_url && <a href={doc.file_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm underline" style={{ color: 'hsl(var(--primary))' }}>Open the file on its own</a>}
            </div>
          ) : !pdf ? (
            <div className="mt-24 flex justify-center" style={muted}><Loader2 className="h-8 w-8 animate-spin" /></div>
          ) : (
            <div className="flex flex-col items-center gap-6 px-8">
              {sizes.map((s, i) => (
                <div key={i} className="flex flex-col items-center gap-1">
                  <PdfPage pdf={pdf} index={i} size={s} width={pageWidth} notes={notes.filter((n) => n.page === i)} tool={tool} color={color}
                    penWidth={penWidth} textSize={textSize} selectedId={selectedId} editingId={editingId} api={api} />
                  <span className="text-[11px] tabular-nums" style={muted}>{i + 1}</span>
                </div>
              ))}
            </div>
          )}
          {busy && (
            <div className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-sm shadow-lg"
              style={{ background: 'hsl(var(--card))', ...fg }}>
              <Loader2 className="h-4 w-4 animate-spin" /> {busy}
            </div>
          )}
        </div>
      </main>
      {doc && <EditorLibrarian key={doc.id} open={asking} onClose={() => setAsking(false)} doc={doc} what="document" world={world} worldId={id} />}
    </div>
  );
}
