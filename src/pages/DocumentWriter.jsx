import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { Globe2, Download, FilePlus2, FileDown, Trash2, Loader2, ZoomIn, ZoomOut, PenLine, BookOpen } from 'lucide-react';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import BackLink from '@/components/BackLink';
import FontSelect from '@/components/map/FontSelect';
import ImagePickerDialog from '@/components/gallery/ImagePickerDialog';
import { SideButton, Connections, DocumentFolderField } from '@/components/documents/DocumentSidebar';
import { toast } from '@/components/ui/use-toast';
import { ensureFont } from '@/lib/fonts';
import { usePageLabel } from '@/lib/navHistory';
import steadySave from '@/lib/steadySave';
import { hold, letGo, useSaver } from '@/lib/saveHub';
import SaveButton from '@/components/SaveButton';
import { PAGE_SIZES, parsePage, writtenToPdf, uploadPdf, deleteDocument, linkDocument, DocLink } from '@/lib/pdfDocs';
import { saveDoc } from '@/lib/longText';
import { useAIExtra } from '@/lib/aiSettings';
import EditorLibrarian, { LibrarianButton } from '@/components/ai/EditorLibrarian';
import { stripHtml } from '@/lib/loreKnowledge';
import ContinuityChecker from '@/components/ai/ContinuityChecker';
import MisleadsPanel from '@/components/series/MisleadsPanel';
import { confirmDialog } from '@/lib/dialogs';
import { insertPageBreak } from '@/lib/book/quillFormats';
import { markLanguages, withoutMarks } from '@/lib/book/languageMarks';
import useVocabulary from '@/hooks/useVocabulary';
import WordMeanings from '@/components/documents/WordMeanings';
import { pictureCss } from '@/lib/book/pictures';
import { pageGeometry } from '@/lib/book/layout';
import { bookOf, coloursFor, withFormat } from '@/lib/book/settings';
import { newChapterId, withId } from '@/lib/book/chapters';
import ChaptersPanel from '@/components/documents/book/ChaptersPanel';
import PictureBar from '@/components/documents/book/PictureBar';
import BookPages from '@/components/documents/book/BookPages';
import BookDesignPanel from '@/components/documents/book/BookDesignPanel';
import ExportBookDialog from '@/components/documents/book/ExportBookDialog';
import SavedFormats from '@/components/documents/book/SavedFormats';
import { uploadToLibrary } from '@/lib/imageLibrary';
import { newId } from '@/lib/pdfDocs';

const TOOLBAR = [
  [{ header: [1, 2, 3, false] }, { size: ['small', false, 'large', 'huge'] }],
  ['bold', 'italic', 'underline', 'strike'],
  [{ color: [] }, { background: [] }],
  [{ align: [] }, { list: 'ordered' }, { list: 'bullet' }, { indent: '-1' }, { indent: '+1' }],
  ['blockquote', 'link', 'image', 'pagebreak'],
  ['clean'],
];
const PX_PER_PT = 96 / 72;

// Writing a document in the app, on pages of a chosen size, with its own
// fonts; it can be downloaded as a PDF or saved as a PDF in Documents.
export default function DocumentWriter({ initialDoc, world, worldId }) {
  const navigate = useNavigate();
  const [doc, setDoc] = useState(initialDoc);
  const [body, setBody] = useState(initialDoc.body || '');
  const [ps, setPs] = useState(() => parsePage(initialDoc.page_settings));
  const [status, setStatus] = useState('saved');   // saved | saving | failed
  const [busy, setBusy] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pickingImage, setPickingImage] = useState(false);
  const [view, setView] = useState('write');       // write | pages
  const [exporting, setExporting] = useState(false);
  const [wrapCss, setWrapCss] = useState('');       // the outlines text follows
  const [picture, setPicture] = useState(null);     // the clicked <img> in the writer
  const [picVersion, setPicVersion] = useState(0);
  const [page, setCurrentPage] = useState(0);       // the clicked page in Pages
  const [decoration, setDecoration] = useState(null);
  const [layout, setLayout] = useState(null);       // of the Pages view
  const pageCount = layout?.pages.length || 0;
  const [scope, setScope] = useState('book');       // what the colours are for
  const [found, setFound] = useState(null);         // what was double-clicked on a page
  const [before, setBefore] = useState(null);       // the text before chapters were last changed
  const [writing, setWriting] = useState(-1);       // the chapter the cursor is in
  const cursor = useRef(null), goingTo = useRef(null);
  const quillRef = useRef(null);
  const paperRef = useRef(null);
  const scrollRef = useRef(null);
  const [asking, setAsking] = useState(false), [passage, setPassage] = useState(''), wasZoom = useRef(null);
  const canCheck = useAIExtra('continuity');
  // the universe's languages: their words are no spelling mistakes, and say what they mean when highlighted
  const vocabulary = useVocabulary(doc.universe_id || world?.universe_id), [picked, setPicked] = useState(null);
  const words = useRef(vocabulary.words), marks = useRef(null);
  const asShown = useRef({ body: initialDoc.body || '', html: initialDoc.body || '' }); // the text, and the same text with the marks the editor has in it
  useEffect(() => {
    const q = view === 'write' ? quillRef.current?.getEditor() : null;
    if (!q) return undefined;
    marks.current = markLanguages(q, () => words.current);
    return () => { marks.current.stop(); marks.current = null; };
  }, [view]);
  useEffect(() => { words.current = vocabulary.words; marks.current?.again(); }, [vocabulary]);
  const savedBody = useRef(initialDoc.body || '');
  const savedPs = useRef(initialDoc.page_settings || '');
  usePageLabel(`${doc.title} · Documents`);

  useEffect(() => { ensureFont(ps.font); if (ps.heading_font) ensureFont(ps.heading_font); }, [ps.font, ps.heading_font]);

  // Save the text and page setup shortly after they change, and when leaving.
  const save = useRef(null), gone = useRef(false);
  save.current = async () => {
    const pageJson = JSON.stringify(ps);
    if (body === savedBody.current && pageJson === savedPs.current) { setStatus((s) => (s === 'saving' ? 'saved' : s)); return; }
    const before = [savedBody.current, savedPs.current];
    savedBody.current = body;
    savedPs.current = pageJson; letGo(`doc:${doc.id}`); // (this has all that an earlier one had)
    try {
      await saveDoc(doc.id, { body, page_settings: pageJson });
      if (savedBody.current === body && savedPs.current === pageJson) setStatus('saved'); // nothing newer is on its way
    } catch (err) {
      console.error(err);
      if (savedBody.current === body && savedPs.current === pageJson) { [savedBody.current, savedPs.current] = before; setStatus('failed'); if (gone.current) hold(`doc:${doc.id}`, () => saveDoc(doc.id, { body, page_settings: pageJson })); }
    }
  };
  useEffect(() => {
    setStatus('saving');
    const t = setTimeout(() => save.current(), body.length > 100000 ? 2000 : 800); // long ones a little less often
    return () => clearTimeout(t);
  }, [body, ps]);
  useEffect(() => {
    if (status === 'saved') return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [status]);
  useEffect(() => { gone.current = false; return () => { gone.current = true; save.current(); }; }, []);
  useEffect(() => { if (status !== 'failed') return undefined; const t = setInterval(() => save.current(), 6000); return () => clearInterval(t); }, [status]); // tried again by itself
  useSaver({ busy: () => status === 'saving', failed: () => status === 'failed', flush: () => save.current() });

  const modules = useMemo(() => ({
    toolbar: { container: TOOLBAR, handlers: { image: () => setPickingImage(true), pagebreak() { insertPageBreak(this.quill); } } },
    clipboard: { matchVisual: false },
  }), []);
  const insertImages = (assets) => {
    setPickingImage(false);
    const q = quillRef.current?.getEditor();
    if (!q) return;
    let at = (q.getSelection(true) || { index: q.getLength() }).index;
    for (const a of assets) { q.insertEmbed(at, 'image', a.url, 'user'); at += 1; }
    q.setSelection(at, 0);
    if (assets.length === 1) setPicture(q.getLeaf(at)[0]?.domNode?.nodeName === 'IMG' ? q.getLeaf(at)[0].domNode : null);
  };
  useEffect(() => {
    let live = true;
    pictureCss(body, '.doc-writer .written-doc .ql-editor').then((css) => { if (live) { setWrapCss(css); setPicVersion((v) => v + 1); } });
    return () => { live = false; };
  }, [body]);
  // Goes to some words in the text and selects them (from Check continuity).
  const showWords = (quote) => {
    setView('write');
    setTimeout(() => {
      const q = quillRef.current?.getEditor();
      if (!q) return;
      const flat = (t) => t.replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/\s/g, ' ').toLowerCase(); // (the same length)
      // letter by letter, with a stand-in for each picture, as the editor counts them
      const all = flat(q.getContents().ops.map((o) => (typeof o.insert === 'string' ? o.insert : '\u0001')).join('')), want = flat(quote).trim().replace(/^["'. ]+|["'. ]+$/g, '');
      const at = [want, want.slice(0, 40), want.slice(0, 20)].map((w) => (w.length > 3 ? [all.indexOf(w), w.length] : [-1, 0])).find(([i]) => i >= 0);
      if (!at) { toast({ title: 'Those words aren’t in the text any more' }); return; }
      q.setSelection(at[0], at[1], 'user');
      const b = q.getBounds(at[0]), box = scrollRef.current;
      if (box) box.scrollTo({ top: box.scrollTop + q.root.getBoundingClientRect().top + b.top - box.getBoundingClientRect().top - box.clientHeight / 3, behavior: 'smooth' });
    }, view === 'write' ? 0 : 400);
  };
  const closePicture = useCallback(() => setPicture(null), []);
  const clickPaper = (e) => {
    if (e.target.nodeName === 'IMG' && e.target.closest('.ql-editor')) setPicture(e.target);
    else if (!e.target.closest('[role="dialog"]')) setPicture(null);
  };

  const setPage = (patch) => setPs((p) => ({ ...p, ...(typeof patch === 'function' ? patch(p) : patch) }));
  const book = bookOf(ps);
  const geo = pageGeometry(ps);
  const inks = coloursFor({ ...book, tints: { book: book.tints?.book } }, null, 0);
  const setSpread = (on) => {
    setPage((p) => ({ book: { ...(p.book || {}), spread: on } }));
    const room = (scrollRef.current?.clientWidth || 1200) - 64;
    setZoom(on ? Math.max(0.3, Math.min(1, Math.floor((room / (geo.W * 2)) * 100) / 100)) : 1);
  };
  const openView = (v) => { wasZoom.current = null; setPassage(''); setPicked(null); setPicture(null); setDecoration(null); setView(v); if (v === 'write') setZoom(1); else if (book.spread) setSpread(true); };
  const zoomTo = (f) => { wasZoom.current = null; setZoom(f); };
  // with the Librarian beside it, the page is made to fit the room that is left; afterwards it is as it was
  useEffect(() => {
    if (!asking) { if (wasZoom.current) setZoom(wasZoom.current); wasZoom.current = null; return; }
    if (!window.matchMedia('(min-width: 1024px)').matches || !scrollRef.current) return;
    const fits = Math.max(0.6, Math.floor(((scrollRef.current.clientWidth - 40) / (geo.W * (view === 'pages' && book.spread ? 2 : 1))) * 100) / 100);
    if (zoom > fits) { wasZoom.current ??= zoom; setZoom(fits); }
  }, [asking, view]);
  // the words picked out in the text, for the Librarian; going over to its panel keeps them
  const pickOut = (range, _source, editor) => { setPicked(range?.length ? range : null); if (range) {
    setPassage(range.length > 2 ? editor.getText(range.index, range.length).trim() : '');
    cursor.current = range;
    const q = quillRef.current?.getEditor(); // which chapter that is in
    let n = q?.getLeaf(range.index)[0]?.domNode, i = -1;
    while (n && n.parentElement !== q.root) n = n.parentElement;
    for (; n; n = n.previousElementSibling) if (n.nodeName === 'H1' && n.textContent.trim()) i++;
    setWriting(i);
  } };
  const moveDecoration = useCallback((id, patch) => setPs((p) => ({ ...p, book: { ...p.book, pictures: (p.book?.pictures || []).map((x) => (x.id === id ? { ...x, ...patch } : x)) } })), []);
  const gotLayout = useCallback((l) => {
    setLayout(l);
    const go = goingTo.current;
    if (go === null) return;
    goingTo.current = null;
    setTimeout(() => showPage(l.chapters[go]?.page ?? 0), 60);
  }, []);
  const showPage = (i) => { setCurrentPage(i); scrollRef.current?.querySelector(`[data-page="${i}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  // Chapters: the text as a whole is changed, and can be put back until something is typed.
  const changeText = (html, quiet) => { if (!quiet) setBefore(body); setPicture(null); setBody(html); };
  const typed = (html, _delta, source) => { if (source === 'user') setBefore(null); const clean = withoutMarks(html); asShown.current = { body: clean, html }; setBody(clean); };
  const goToChapter = (i, section) => {
    if (view === 'pages') { showPage(i < 0 ? 0 : layout?.chapters[i]?.page ?? 0); return; }
    const root = quillRef.current?.getEditor().root, box = scrollRef.current;
    if (!root || !box) return;
    const kids = [...root.children], h = i < 0 ? kids[0] : kids.filter((n) => n.nodeName === 'H1' && n.textContent.trim())[i];
    let to = h;
    if (section !== undefined) for (let k = section, n = h?.nextElementSibling; n; n = n.nextElementSibling) if (n.nodeName === 'H2' && n.textContent.trim() && k-- === 0) { to = n; break; }
    if (to) box.scrollTo({ top: box.scrollTop + to.getBoundingClientRect().top - box.getBoundingClientRect().top - 90, behavior: 'smooth' });
    setWriting(i);
  };
  const splitHere = () => {
    const q = quillRef.current?.getEditor();
    if (!q) return;
    const at = Math.min(cursor.current?.index ?? q.getLength() - 1, q.getLength() - 1), [, offset] = q.getLine(at), name = 'New chapter';
    const Delta = q.getContents().constructor, d = new Delta().retain(at);
    if (offset) d.insert('\n', q.getFormat(at).header ? { header: q.getFormat(at).header } : {});
    q.updateContents(d.insert(name).insert('\n', { header: 1, chapter: newChapterId() }), 'user');
    q.setSelection(at + (offset ? 1 : 0), name.length, 'user');
  };
  // the id of the chapter shown on the chosen page, made if it has none yet
  const chapterIdHere = () => {
    const all = layout?.chapters || [], i = Math.max(0, all.filter((c) => c.page <= page).length - 1);
    if (all[i]?.id && all.filter((c) => c.id === all[i].id).length === 1) return all[i].id;
    const { html, id } = withId(body, i);
    if (html !== body) changeText(html, true);
    if (all[i]) { all[i].id = id; layout.pages.forEach((p, k) => { if (k >= all[i].page && k < (all[i + 1]?.page ?? Infinity)) p.chapterId = id; }); } // until it is laid out again
    return id;
  };
  const colourChapter = (i) => {
    const { html } = withId(body, i);
    if (html !== body) changeText(html, true);
    setScope('chapter');
    if (view === 'pages' && html === body) showPage(layout?.chapters[i]?.page ?? 0); else { goingTo.current = i; if (view !== 'pages') openView('pages'); }
    setFound({ el: 'paper', n: Date.now() });
  };
  // a saved format: keeps this document's own pictures, author, numbering and chapters
  const applyFormat = (f) => setPs((p) => ({ ...p, ...f, book: withFormat(p.book, f.book) }));
  // picture files dropped onto a page in Pages: uploaded and placed where they land
  const dropOnPage = async (e) => {
    const files = [...(e.dataTransfer?.files || [])].filter((f) => f.type.startsWith('image/'));
    const el = e.target.closest?.('[data-page]');
    if (!files.length || !el) return;
    e.preventDefault();
    const r = el.getBoundingClientRect(), at = Number(el.dataset.page);
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    setBusy(`Uploading ${files.length === 1 ? 'the picture' : `${files.length} pictures`}…`);
    try {
      const assets = await Promise.all(files.map((f) => uploadToLibrary(f, { world_id: worldId, universe_id: doc.universe_id || '' })));
      const made = assets.map((a, i) => ({ id: newId(), url: a.url, x: Math.max(0, x - 0.15) + i * 0.03, y: Math.max(0, y - 0.1) + i * 0.03, w: 0.3, rot: 0, opacity: 1, behind: true, wrap: true, on: 'page', page: at }));
      setPs((p) => ({ ...p, book: { ...(p.book || {}), pictures: [...(p.book?.pictures || []), ...made] } }));
      setCurrentPage(at);
      setDecoration(made[made.length - 1].id);
    } catch (err) {
      toast({ title: 'Couldn’t upload the picture', description: err.message, variant: 'destructive' });
    }
    setBusy('');
  };
  const saveField = (patch) => { setDoc((d) => ({ ...d, ...patch })); steadySave('Document', doc.id, patch, 'The document’s details'); };

  const makePdf = async () => writtenToPdf({ ...doc, body, page_settings: JSON.stringify(ps) }, { dpi: 200 });
  const saveAsPdf = async () => {
    setBusy('Saving a PDF copy…');
    try {
      const bytes = await makePdf();
      const rec = await uploadPdf(new File([bytes], `${doc.title || 'Document'}.pdf`, { type: 'application/pdf' }), { worldId, universeId: doc.universe_id || world?.universe_id, folderId: doc.folder_id || '' });
      // the copy keeps the same links (to lore cards, events and maps)
      const links = await DocLink.filter({ document_id: doc.id });
      await Promise.all(links.map((l) => linkDocument(rec, l.target_type, l.target_id)));
      toast({ title: 'Saved as a PDF in Documents', description: 'You can now highlight, draw on and rearrange its pages.' });
      navigate(`/world/${worldId}/documents/${rec.id}`);
    } catch (err) {
      toast({ title: 'Couldn’t save the PDF', description: err.message, variant: 'destructive' });
    }
    setBusy('');
  };
  const removeDoc = async () => {
    if (!(await confirmDialog({ title: `Delete “${doc.title}”?`, message: "Its text, its links and its cards on boards are removed. This can't be undone.", danger: true }))) return;
    save.current = async () => {};
    await deleteDocument(doc);
    navigate(`/world/${worldId}/documents`, { replace: true });
  };

  const pageW = Math.round(geo.W * zoom);
  const minH = Math.round(geo.H * zoom);
  const pad = [geo.top, geo.outside, geo.bottom, geo.inside].map((v) => `${v * zoom}px`).join(' ');
  const fg = { color: 'hsl(var(--foreground))' };
  const muted = { color: 'hsl(var(--muted-foreground))' };
  const field = 'w-full rounded-md border bg-transparent px-2 py-1 text-xs outline-none';
  const border = { borderColor: 'hsl(var(--sidebar-border))' };

  return (
    <div className="flex h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <aside className="app-rail doc-rail fixed left-0 top-0 z-30 flex h-screen w-72 flex-col border-r transition-all duration-200"
        style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 border-b px-5 py-5" style={border}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}>
            <Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} />
          </div>
          <span className="text-lg font-bold" style={fg}>The Guardian of Lore</span>
        </Link>
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          <BackLink fallback={`/world/${worldId}/documents`} fallbackLabel="Documents" />
          <div className="space-y-2">
            <input key={`t:${doc.id}`} defaultValue={doc.title} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== doc.title) saveField({ title: v }); }}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
              className="w-full rounded-md border bg-transparent px-2 py-1 text-base font-bold outline-none focus:ring-1" style={{ ...fg, ...border }} title="Rename" />
            <textarea key={`d:${doc.id}`} defaultValue={doc.description || ''} rows={2} placeholder="What is this? (optional)"
              onBlur={(e) => { if (e.target.value !== (doc.description || '')) saveField({ description: e.target.value }); }}
              className={`${field} resize-y focus:ring-1`} style={{ ...fg, ...border }} />
            <SaveButton className="flex w-full items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium hover:opacity-80" style={{ ...fg, ...border }} />
          </div>

          <ChaptersPanel body={body} onBody={changeText} undo={before !== null} onUndo={() => { setBody(before); setBefore(null); }} ps={ps} setPage={setPage} layout={view === 'pages' ? layout : null}
            current={view === 'pages' ? (layout?.chapters || []).filter((c) => c.page <= page).length - 1 : writing} onJump={goToChapter} onSplit={view === 'write' ? splitHere : null} onColour={colourChapter} />

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>Page</p>
            <select value={ps.size} onChange={(e) => setPage({ size: e.target.value })} className={field} style={{ ...fg, ...border, background: 'hsl(var(--sidebar-background))' }}>
              {PAGE_SIZES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
            <div className="flex gap-1">
              {[[false, 'Portrait'], [true, 'Landscape']].map(([v, label]) => (
                <button key={label} onClick={() => setPage({ landscape: v })} className="flex-1 rounded-md border px-2 py-1 text-[11px]"
                  style={ps.landscape === v ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))', borderColor: 'transparent' } : { ...muted, ...border }}>{label}</button>
              ))}
            </div>
            {ps.book?.margins ? (
              <div className="text-[11px]" style={muted}>Margins: each side has its own, set in Book design.{' '}
                <button type="button" className="underline" onClick={() => setPage((p) => ({ book: { ...(p.book || {}), margins: null } }))}>Use one for every side</button></div>
            ) : (
            <label className="flex items-center justify-between gap-2 text-[11px]" style={muted}>Margins
              <span className="flex items-center gap-1.5">
                <input type="range" min="0.25" max="2" step="0.25" value={ps.margin} onChange={(e) => { const v = Number(e.target.value); setPage({ margin: v }); }} className="w-24" />
                <span className="w-10 tabular-nums">{ps.margin} in</span>
              </span>
            </label>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>Text</p>
            <label className="block text-[11px]" style={muted}>Font
              <FontSelect value={ps.font} onChange={(v) => setPage({ font: v || 'Georgia, "Times New Roman", serif' })} className="mt-0.5 text-xs" />
            </label>
            <label className="block text-[11px]" style={muted}>Heading font
              <FontSelect value={ps.heading_font || ''} onChange={(v) => setPage({ heading_font: v })} allowDefault="Same as the text" className="mt-0.5 text-xs" />
            </label>
            <label className="flex items-center justify-between text-[11px]" style={muted}>Size
              <span className="flex items-center gap-1.5">
                <input type="range" min="8" max="20" step="0.5" value={ps.font_size} onChange={(e) => setPage({ font_size: Number(e.target.value) })} className="w-24" />
                <span className="w-10 tabular-nums">{ps.font_size} pt</span>
              </span>
            </label>
            <label className="flex items-center justify-between text-[11px]" style={muted}>Line spacing
              <span className="flex items-center gap-1.5">
                <input type="range" min="1" max="2.5" step="0.05" value={ps.line_height} onChange={(e) => setPage({ line_height: Number(e.target.value) })} className="w-24" />
                <span className="w-10 tabular-nums">{ps.line_height.toFixed(2)}</span>
              </span>
            </label>
          </div>

          <SavedFormats ps={ps} onApply={applyFormat} />

          {view === 'pages' && (
            <BookDesignPanel ps={ps} setPage={setPage} page={page} pageCount={pageCount} selected={decoration} onSelect={setDecoration}
              info={layout?.pages[page]} scope={scope} onScope={setScope} chapterId={chapterIdHere} found={found}
              meta={{ world_id: worldId, universe_id: doc.universe_id || '' }} />
          )}

          {canCheck && <ContinuityChecker docId={doc.id} title={doc.title} html={body} worldId={worldId} universeId={doc.universe_id || world?.universe_id} onShow={showWords} buttonClassName="flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-xs hover:bg-[hsl(var(--muted))] border-[hsl(var(--sidebar-border))] text-[hsl(var(--sidebar-foreground))]" />}
          {(doc.universe_id || world?.universe_id) && <MisleadsPanel doc={doc} universeId={doc.universe_id || world.universe_id} html={body} onShow={showWords} buttonClassName="flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-xs hover:bg-[hsl(var(--muted))] border-[hsl(var(--sidebar-border))] text-[hsl(var(--sidebar-foreground))]" />}
          <DocumentFolderField doc={doc} worldId={worldId} onMoved={(v) => setDoc((d) => ({ ...d, folder_id: v }))} />
          <Connections doc={doc} worldId={worldId} universeId={doc.universe_id || world?.universe_id} />

          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>File</p>
            <SideButton icon={Download} onClick={() => setExporting(true)} disabled={!!busy}>Download as PDF</SideButton>
            <SideButton icon={FilePlus2} onClick={saveAsPdf} disabled={!!busy}>Save a PDF copy in Documents</SideButton>
            {doc.original_url && (
              <SideButton icon={FileDown} onClick={() => { const a = document.createElement('a'); a.href = doc.original_url; a.download = doc.file_name || ''; a.target = '_blank'; a.rel = 'noopener'; a.click(); }}>
                Download the original ({doc.file_name || 'file'})
              </SideButton>
            )}
            <SideButton icon={Trash2} onClick={removeDoc} danger>Delete this document</SideButton>
          </div>
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="ml-72 flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-3 border-b px-4 py-2 text-xs" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', ...fg }}>
          <div className="flex overflow-hidden rounded-md border" style={{ borderColor: 'hsl(var(--border))' }}>
            {[['write', 'Write', PenLine], ['pages', 'Pages', BookOpen]].map(([v, label, Icon]) => (
              <button key={v} onClick={() => openView(v)} aria-pressed={view === v} className="flex items-center gap-1.5 px-3 py-1.5"
                style={view === v ? { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' } : undefined}><Icon className="h-3.5 w-3.5" /> {label}</button>
            ))}
          </div>
          {view === 'pages' && (
            <>
              <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!book.spread} onChange={(e) => setSpread(e.target.checked)} /> Book spread</label>
              <span style={muted}>{pageCount ? `${pageCount} page${pageCount === 1 ? '' : 's'}` : ''}</span>
              <button onClick={() => setExporting(true)} className="flex items-center gap-1.5 rounded-md border px-3 py-1.5 hover:bg-[hsl(var(--muted))]" style={{ borderColor: 'hsl(var(--border))' }}><Download className="h-3.5 w-3.5" /> Download as PDF</button>
            </>
          )}
          <span className="ml-auto" aria-hidden="true" />
          <LibrarianButton open={asking} onToggle={setAsking} doc={doc} world={world} worldId={worldId} />
          <div className="flex items-center gap-1 rounded-lg border px-1 py-0.5" style={{ borderColor: 'hsl(var(--border))' }}>
            <button title="Zoom out" onClick={() => zoomTo((z) => Math.max(0.3, +(z - 0.1).toFixed(2)))} className="rounded p-1 hover:bg-[hsl(var(--muted))]"><ZoomOut className="h-4 w-4" /></button>
            <button title="Actual size" onClick={() => zoomTo(1)} className="w-11 text-xs tabular-nums">{Math.round(zoom * 100)}%</button>
            <button title="Zoom in" onClick={() => zoomTo((z) => Math.min(2, +(z + 0.1).toFixed(2)))} className="rounded p-1 hover:bg-[hsl(var(--muted))]"><ZoomIn className="h-4 w-4" /></button>
          </div>
        </div>
        <div ref={scrollRef} className="doc-writer relative flex-1 overflow-auto" style={{ background: 'hsl(var(--muted))' }}>
          <style>{wrapCss}</style>
          {view === 'pages' ? (
            <div className="px-8 pb-16 pt-6" onDragOver={(e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); }} onDrop={dropOnPage}>
              <BookPages body={body} ps={ps} title={doc.title || ''} zoom={zoom} selected={decoration} onSelect={setDecoration} onPicture={moveDecoration} onPage={setCurrentPage} onLayout={gotLayout} onElement={(el) => setFound({ el, n: Date.now() })} />
            </div>
          ) : (
          <div className={`flex pb-16 pt-4 ${asking ? 'px-3' : 'px-8'}`}>
            <div ref={paperRef} className="relative mx-auto shrink-0" style={{ width: pageW }} onClick={clickPaper}>
              <ReactQuill ref={quillRef} theme="snow" value={asShown.current.body === body ? asShown.current.html : body} onChange={typed} onChangeSelection={pickOut} modules={modules} placeholder="Start writing…"
                className={`written-doc${book.justify ? ' book-justify' : ''}${book.indent ? ' book-indent' : ''}`}
                style={{
                  '--page-pad': pad, '--page-left': `${geo.inside * zoom}px`, '--page-right': `${geo.outside * zoom}px`, '--pt': `${PX_PER_PT * zoom}px`, '--page-min-h': `${minH}px`,
                  fontFamily: ps.font, fontSize: `${ps.font_size * PX_PER_PT * zoom}px`, lineHeight: ps.line_height,
                  '--page-paper': inks.paper, '--page-ink': inks.text, '--page-heading': inks.heading,
                  ...(ps.heading_font ? { '--heading-font': ps.heading_font } : {}),
                }} />
              <WordMeanings quill={quillRef.current?.getEditor()} range={picked} wrapRef={paperRef} vocabulary={vocabulary} worldId={worldId} />
              {picture && <PictureBar img={picture} quill={quillRef.current.getEditor()} wrapRef={paperRef} version={picVersion} onChanged={() => setPicVersion((v) => v + 1)} onClose={closePicture} />}
            </div>
          </div>
          )}
        </div>
        {busy && (
          <div className="fixed bottom-6 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-sm shadow-lg" style={{ background: 'hsl(var(--card))', ...fg }}>
            <Loader2 className="h-4 w-4 animate-spin" /> {busy}
          </div>
        )}
      </main>
      <EditorLibrarian open={asking} onClose={() => setAsking(false)} doc={doc} world={world} worldId={worldId} live={() => ({ key: `document:${doc.id}`, title: doc.title, text: stripHtml(body), html: body, change: changeText })} passage={passage} onPassageDone={() => setPassage('')} />

      <ExportBookDialog open={exporting} onClose={() => setExporting(false)} doc={{ ...doc, body, page_settings: JSON.stringify(ps) }} />
      <ImagePickerDialog open={pickingImage} onClose={() => setPickingImage(false)} onPick={insertImages}
        meta={{ world_id: worldId, universe_id: doc.universe_id || '' }} />
    </div>
  );
}