import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bookmark, BookmarkCheck, ExternalLink, List, Pencil, Search, X, ZoomIn, ZoomOut } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import useKept from '@/hooks/useKept';
import { ensureFont } from '@/lib/fonts';
import { canRead, documentBook } from '@/lib/room/inside/documentBook';
import { homeOfPage, loadBase, loadBoards, loadMaps, loadTimeline, readLink } from '@/lib/room/inside/library';
import { cutRibbon, findIn, leaveAt, putRibbon, ribbonAt } from '@/lib/room/inside/pages';
import { formOf, skinOf } from '@/lib/room/inside/skins';
import { textures } from '@/lib/room/inside/textures';
import { sound } from '@/lib/room/use/sounds';
import Book from './Book';
import MapChest from './MapChest';
import PinBoard from './PinBoard';
import Shelf from './Shelf';
import TimeScroll from './TimeScroll';
import { SHELVES, searchable } from './volumes';
import './inside.css';

const NONE = {}, wait = (ms) => new Promise((r) => setTimeout(r, ms));

// What a piece of furniture turns into when it is opened: the books on a shelf,
// the scroll of time, rolled maps, a board on the wall. Writing and long forms
// stay in the app's own pages, which open on the room's computer.
//   station: { role, title, to } · doc: a document taken from the shelf · design: the room's settings
//   hidden: its page is open on the computer · covered: a map lies on top of it · fresh: goes up when something may have changed
//   onPage(address) · onMap(map) · onClose()
export default function Inside({ station, doc, design, hidden, covered, fresh = 0, onPage, onMap, onClose }) {
  const skin = useMemo(() => skinOf(design), [design]), tex = useMemo(() => textures(), []), root = useRef(null), body = useRef(null), book = useRef(null), scroll = useRef(null);
  const [box, setBox] = useState(null), [ready, setReady] = useState(false), [view, setView] = useState(null), [trail, setTrail] = useState([]), [sorry, setSorry] = useState('');
  const [here, setHere] = useState(null), [finding, setFinding] = useState(false), [q, setQ] = useState(''), [photo, setPhoto] = useState(null), [slow, setSlow] = useState(false);
  const [come, setCome] = useState(!hidden); useEffect(() => { if (!hidden) setCome(true); }, [hidden]); // (nothing is drawn on the way to it)
  const [kept, setKept] = useKept('ribbons', NONE), [scale, setScale] = useKept('reading_size', 1), form = formOf(station.role, doc) || 'books', home = useMemo(() => homeOfPage(station.to), [station.to]);
  // view: { role, shelf } the shelf itself · { role, volume, book, start } a book open · { scroll } · { maps } · { boards, board }

  useEffect(() => { const el = body.current, see = () => { const r = el.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height); if (w && h) setBox((b) => (b && b.w === w && b.h === h ? b : { w, h })); }, ro = new ResizeObserver(see); ro.observe(el); see(); return () => ro.disconnect(); }, []);
  useEffect(() => { let on = true; Promise.race([Promise.all([ensureFont(skin.titles), ensureFont(skin.words)]), wait(900)]).catch(() => {}).then(() => { if (on) setReady(true); }); return () => { on = false; }; }, [skin.titles, skin.words]);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 350); return () => clearTimeout(t); }, []);
  useEffect(() => { if (!hidden && !covered) root.current?.focus({ preventScroll: true }); }, [hidden, covered]);

  // ── what it holds ──
  const shelves = useRef({}), base = useRef(null), now = useRef({}); now.current = { view, trail, here, kept };
  const shelfOf = async (role) => { base.current = base.current || loadBase(home); shelves.current[role] = shelves.current[role] || base.current.then((b) => SHELVES[role](b)); try { return await shelves.current[role]; } catch (err) { delete shelves.current[role]; base.current = null; throw err; } };
  const bookFrom = async (d) => ({ role: 'documents', volume: { id: `document:${d.id}`, title: d.title }, book: await documentBook(d) });
  const load = async () => {
    if (form === 'document') { const d = typeof doc === 'object' ? doc : null, rec = await base44.entities.Document.get(d?.id || doc); return bookFrom(rec); }
    const b = await (base.current = base.current || loadBase(home));
    if (form === 'scroll') return { ...(await loadTimeline(b)), base: b, scroll: true };
    if (form === 'maps') return { maps: await loadMaps(b), base: b };
    if (form === 'board') { const boards = await loadBoards(b), last = kept[`boards:${b.id}`]?.at?.i; return { boards, base: b, board: boards.find((x) => x.id === last) || boards[0] || null }; }
    const shelf = await shelfOf(station.role); if (shelf.volumes.length === 1) return { role: station.role, shelf, volume: shelf.volumes[0], book: await shelf.volumes[0].open() }; return { role: station.role, shelf };
  };
  useEffect(() => { // read it, and read it again after its page has been used
    let on = true; const again = !!now.current.view; if (again) { shelves.current = {}; base.current = null; }
    (async () => {
      try {
        const was = now.current.view; let v = again && was?.book && was.role !== 'documents' ? null : await load();
        if (!v) { const shelf = await shelfOf(was.role), key = now.current.here?.place?.i, vol = shelf.volumes.find((x) => x.id === was.volume.id) || (key?.startsWith('card:') && shelf.seek?.(key.slice(5))?.volume); v = vol ? { role: was.role, shelf, volume: vol, book: await vol.open(), start: now.current.here?.place } : { role: was.role, shelf }; }
        else if (again && was?.board) v.board = v.boards?.find((x) => x.id === was.board.id) || v.board; else if (again) v.start = now.current.here?.place;
        if (on) { was?.book?.close?.(); setView(v); setSorry(''); }
      } catch (err) { console.error(err); if (on && !again) setSorry('This could not be opened just now.'); }
    })();
    return () => { on = false; };
  }, [fresh]); // eslint-disable-line
  useEffect(() => () => now.current.view?.book?.close?.(), []);

  // ── ribbons, and where you were reading ──
  const id = view?.volume?.id || (view?.scroll ? `timeline:${home?.id}` : null), mine = id ? kept[id] : null, marked = view?.book && here ? ribbonAt(mine, here.places || []) : null;
  const settled = useCallback((place, titles, more) => { setHere({ place, titles, places: book.current?.places() || [place], ...more }); }, []);
  const unkept = useRef(null), keepPlace = useRef(null); keepPlace.current = () => { const u = unkept.current; unkept.current = null; if (u) setKept((k) => leaveAt(k || NONE, u.id, u.place)); };
  useEffect(() => { if (!id || !here?.place) return undefined; if (unkept.current && unkept.current.id !== id) keepPlace.current(); unkept.current = { id, place: here.place }; const t = setTimeout(() => keepPlace.current(), 1200); return () => clearTimeout(t); }, [id, here?.place]);
  useEffect(() => () => keepPlace.current(), []); // (closed straight after turning a page)
  const ribbon = () => { const at = id && book.current?.now(); if (!at?.places.length) return; const old = ribbonAt(mine, at.places); if (old) setKept((k) => cutRibbon(k, id, old)); else setKept((k) => putRibbon(k || NONE, id, at.place?.k === 'title' ? at.places[at.places.length - 1] : at.place || at.places[0], at.titles[0] || view.book.title)); };

  // ── going from one thing to another ──
  const show = (v, start) => { setTrail((t) => (view ? [...t.slice(-20), { ...view, start: now.current.here?.place }] : t)); setHere(null); setView({ ...v, start }); setFinding(false); };
  const openVolume = async (v, shelf, role, start) => { try { const b = await v.open(); sound(skin.material === 'stone' ? 'slab' : 'bookopen'); show({ role, shelf, volume: v, book: b }, start || (kept[v.id]?.at ?? null)); } catch (err) { console.error(err); setSorry('This book could not be opened just now.'); } };
  const back = () => { const v = trail[trail.length - 1]; if (v) { setTrail(trail.slice(0, -1)); setHere(null); setView(v); } else if (view?.shelf && view.volume && view.shelf.volumes.length > 1) { setHere(null); setView({ role: view.role, shelf: view.shelf }); } };
  const goes = trail.length ? (trail[trail.length - 1].book?.title || trail[trail.length - 1].shelf?.title || station.title) : view?.volume && view.shelf?.volumes.length > 1 ? view.shelf.title : null;
  const spot = async (role, found, mark) => { const shelf = await shelfOf(role), f = found(shelf); if (!f) return false; const vol = f.volume || shelf.volumes[0]; if (view?.volume?.id === vol.id && book.current) { setTrail((t) => [...t.slice(-20), { ...view, start: here?.place }]); book.current.go(f.key, f.mark || mark); setFinding(false); return true; } await openVolume(vol, shelf, role, { i: f.key, c: 0, mark: f.mark || mark }); return true; };
  const follow = async (href) => {
    const l = readLink(href); if (!l) return; if (l.out) { window.open(l.to, '_blank', 'noopener,noreferrer'); return; } let done = false;
    try {
      if (!l.edit) {
        if (l.kind === 'card') done = await spot(view?.shelf?.seek?.(l.id) ? view.role : 'lore', (s) => s.seek?.(l.id));
        else if (l.kind === 'good') done = await spot('economy', (s) => s.seekGood(l.id));
        else if (l.kind === 'career' && view?.role !== 'careers') done = await spot('careers', (s) => s.seekCareer(l.id));
        else if (l.kind === 'career') { const at = `career:${l.id}`; if (!here?.keys?.includes(at)) done = await spot('careers', (s) => s.seekCareer(l.id)); }
        else if (l.kind === 'language') done = await spot('languages', (s) => { const v = s.seekLanguage(l.id); return v && { volume: v }; });
        else if (l.kind === 'document') { const d = await base44.entities.Document.get(l.id); if (canRead(d)) { show(await bookFrom(d), kept[`document:${d.id}`]?.at); done = true; } }
        else if (l.kind === 'map') { onMap({ id: l.id }); done = true; }
      }
    } catch (err) { console.error(err); }
    if (!done) onPage(l.to);
  };
  const click = (e) => { const t = e.target; if (t.closest?.('[data-dragged]')) { e.preventDefault(); e.stopPropagation(); return; } const a = t.closest?.('a[href]'), near = !a && t.closest?.('.ib-pic img, .ib-prose img'); if (near) { setPhoto({ url: near.src, name: near.title || near.alt }); return; } if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); e.stopPropagation(); if (a.dataset.picture) setPhoto({ url: a.dataset.picture, name: a.textContent.trim() }); else follow(a.getAttribute('href')); };

  // ── search ──
  const pool = useMemo(() => (view?.book ? searchable(view.book) : view?.shelf ? view.shelf.all || view.shelf.volumes.map((v) => ({ title: v.title, words: () => v.note || '', volume: v })) : view?.scroll ? view.rows.map((r) => ({ title: r.ev.title || '', words: () => r.ev.description || '', event: r.ev.id, over: r.date })) : view?.maps ? view.maps.map((m) => ({ title: m.name || 'Untitled map', words: () => '', map: m })) : view?.boards ? view.boards.map((b) => ({ title: b.name || '', words: () => b.description || '', board: b })) : []), [view]);
  const found = useMemo(() => (finding ? (q.trim() ? findIn(pool, q, (x) => x.words()) : []) : []), [finding, q, pool]);
  const pick = (x) => { setFinding(false); if (x.key) book.current?.go(x.key, x.mark); else if (x.volume) openVolume(x.volume, view.shelf, view.role); else if (x.id) spot(view.role, (s) => s.seek?.(x.id)); else if (x.event) scroll.current?.go(x.event); else if (x.map) onMap(x.map); else if (x.board) pickBoard(x.board); };
  const pickBoard = (b) => { setView((v) => ({ ...v, board: b })); setKept((k) => leaveAt(k || NONE, `boards:${home.id}`, { i: b.id })); };

  // ── the keyboard ──
  const keys = useRef(null); keys.current = (e) => {
    if (hidden || covered) return; const typing = e.target.closest?.('input, textarea, select, [contenteditable="true"]'), other = e.target.closest?.('[role="dialog"]') && !root.current.contains(e.target);
    if (other) return; if (e.key === 'Escape') { if (typing && !finding) return; setTimeout(() => { if (e.defaultPrevented) return; if (photo) setPhoto(null); else if (finding) setFinding(false); else onClose(); }); return; }
    if (typing || e.altKey || view?.boards) return; if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); setFinding(true); return; } if (e.metaKey || e.ctrlKey) return;
    const it = book.current || scroll.current, onButton = e.target.closest?.('button, a, .ib-pic img'), k = e.key; if (k === 'Enter' && e.target.matches?.('.ib-pic img')) { e.preventDefault(); e.target.click(); return; } if (k === '/') { e.preventDefault(); setFinding(true); return; } if (!it) return;
    if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && !onButton && !e.shiftKey)) { e.preventDefault(); it.step(1); } else if (k === 'ArrowLeft' || k === 'PageUp' || (k === ' ' && !onButton)) { e.preventDefault(); it.step(-1); } else if (k === 'Home') { e.preventDefault(); it.ends(false); } else if (k === 'End') { e.preventDefault(); it.ends(true); } else if (k.toLowerCase() === 'c' && it.contents) it.contents(); else if (k.toLowerCase() === 'b' && view?.book) ribbon();
  };
  useEffect(() => { const f = (e) => keys.current(e); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);

  const vars = { ...skin.vars, '--ib-paper': skin.paper, '--ib-ink': skin.ink, '--ib-main': skin.main, '--ib-accent': skin.accent, '--ib-accent-raw': design.accent || skin.accent, '--ib-metal': skin.metal, '--ib-wood': skin.wood, '--ib-titles': skin.titles, '--ib-words': skin.words, '--ib-size': skin.size * scale, ...tex };
  const page = view?.book?.page || view?.volume?.page || (view?.board ? `/world/${view.board.world_id}/boards/${view.board.id}` : view?.role && view.role !== station.role ? null : station.to), title = view?.book?.title || view?.shelf?.title || station.title, titles = here?.titles?.join(' · ') || '';
  const bigger = (by) => setScale((s) => Math.round(Math.max(0.7, Math.min(1.7, (Number(s) || 1) + by)) * 20) / 20), start = view?.start !== undefined ? view.start : mine?.at || null, painted = view?.role === 'documents';
  const empty = view && ((view.shelf && !view.volume && !view.shelf.volumes.length && view.shelf.empty) || (view.scroll && !view.rows.length && 'Nothing has happened yet. Events you add to the timeline are written on this scroll.') || (view.maps && !view.maps.length && 'No maps have been drawn yet.') || (view.boards && !view.board && 'No boards have been hung yet.'));
  const go = (view, startAt) => { if (view?.start?.mark && book.current) book.current.go(startAt.i, startAt.mark); };
  const landed = useRef(null); useEffect(() => { if (view?.start?.mark && here && landed.current !== view) { landed.current = view; go(view, view.start); } }, [here, view]); // eslint-disable-line
  return (
    <div ref={root} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className={`ib outline-none ${skin.dark ? 'dark' : ''} ${skin.material === 'light' ? 'ib-lit-room' : ''}`} style={vars} data-away={hidden || undefined} inert={hidden || covered ? '' : undefined} onClickCapture={click}>
      <div className="ib-back" onClick={onClose} aria-hidden="true" />
      <header className="ib-bar">
        {goes && <button type="button" className="ib-tool" onClick={back} title={`Back to ${goes}`}><ArrowLeft aria-hidden="true" /><span>{goes}</span></button>}
        <h1>{title}{titles && titles !== title && <small aria-hidden="true">{titles}</small>}</h1>
        {view?.book && <>
          {view.book.list !== false && (view.book.toc || view.book.items).length > 1 && <button type="button" className="ib-tool" onClick={() => book.current?.contents()} title="The contents page (C)"><List aria-hidden="true" /><span>Contents</span></button>}
          <button type="button" className="ib-tool" aria-pressed={!!marked} onClick={ribbon} title={marked ? 'Take the ribbon out (B)' : 'Lay a ribbon at this page (B)'}>{marked ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}<span>{marked ? 'Ribbon laid' : 'Ribbon'}</span></button>
        </>}
        {pool.length > 1 && <button type="button" className="ib-tool" aria-expanded={finding} onClick={() => { setFinding(!finding); setQ(''); }} title="Search (/)"><Search aria-hidden="true" /><span>Search</span></button>}
        {((view?.book && !painted) || view?.scroll) && <><button type="button" className="ib-tool" onClick={() => bigger(-0.1)} disabled={scale <= 0.7} title="Smaller writing" aria-label="Smaller writing"><ZoomOut aria-hidden="true" /></button><button type="button" className="ib-tool" onClick={() => bigger(0.1)} disabled={scale >= 1.7} title="Larger writing" aria-label="Larger writing"><ZoomIn aria-hidden="true" /></button></>}
        {page && <button type="button" className="ib-tool" onClick={() => onPage(page)} title={view?.book?.editable ? 'Open it to write in' : 'Open the app’s own page for this, to add and change things'}>{view?.book?.editable ? <Pencil aria-hidden="true" /> : <ExternalLink aria-hidden="true" />}<span>{view?.book?.editable ? 'Write' : 'Open page'}</span></button>}
        <button type="button" className="ib-tool" onClick={onClose} title="Put it back (Esc)" aria-label="Put it back"><X aria-hidden="true" /></button>
        {finding && <div className="ib-find" role="search"><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${title}…`} aria-label={`Search ${title}`} onKeyDown={(e) => { if (e.key === 'Enter' && found[0]) pick(found[0].it); }} />{q.trim() && (found.length ? <ul>{found.map((f, i) => <li key={i}><button type="button" onClick={() => pick(f.it)}><b>{f.it.title}</b>{(f.note || f.it.over) && <small>{f.note || f.it.over}</small>}</button></li>)}</ul> : <p>Nothing here says “{q.trim()}”.</p>)}</div>}
      </header>
      <div ref={body} className="ib-body">
        {sorry ? <div className="ib-empty" role="alert"><p>{sorry}</p><button type="button" className="ib-tool" onClick={() => onPage(station.to)}>Open its page instead</button></div>
          : !view || !ready || !box || !come ? slow && come && <div className="ib-empty" role="status"><p>{form === 'maps' || form === 'scroll' ? 'Unrolling…' : `Fetching ${station.title}…`}</p></div>
            : empty ? <div className="ib-empty"><p>{empty}</p><button type="button" className="ib-tool" onClick={() => onPage(station.to)}>Open {station.title}</button></div>
              : view.book ? <Book key={view.volume.id} ref={book} book={view.book} skin={skin} box={box} scale={painted ? 1 : scale} place={start} mine={mine} onPlace={settled} onCut={(r) => setKept((k) => cutRibbon(k, id, r))} />
                : view.shelf ? <Shelf volumes={view.shelf.volumes} skin={skin} ribbons={Object.fromEntries(view.shelf.volumes.map((v) => [v.id, kept[v.id]?.ribbons?.length || 0]))} onOpen={(v) => openVolume(v, view.shelf, view.role)} />
                  : view.scroll ? <TimeScroll ref={scroll} rows={view.rows} skin={skin} box={box} place={start} planet={view.base.world?.name} onPlace={(p) => setHere({ place: p })} />
                    : view.maps ? <MapChest maps={view.maps} onOpen={onMap} /> : <PinBoard boards={view.boards} board={view.board} base={view.base} skin={skin} onPick={pickBoard} />}
      </div>
      {photo && <div className="ib-photo-big" onClick={() => setPhoto(null)}><img src={photo.url} alt={photo.name} />{photo.name && <p>{photo.name}</p>}<button type="button" autoFocus className="ib-tool" onClick={() => { setPhoto(null); root.current?.focus({ preventScroll: true }); }}><X aria-hidden="true" /> {view?.book?.id === 'pictures' ? 'Back to the album' : 'Back to the page'}</button></div>}
      <p className="ib-live" role="status">{view?.book && here ? `${titles}. Page ${here.at + 1} of ${here.total}.` : ''}</p>
    </div>
  );
}
