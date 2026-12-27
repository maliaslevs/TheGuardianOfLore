import React, { Suspense, lazy, useRef, useState, useEffect, useLayoutEffect, useCallback } from 'react';
import useBoardData from '@/hooks/useBoardData';
import useBoardFigures from '@/hooks/useBoardFigures';
import useBoardViewport from '@/hooks/useBoardViewport';
import BoardToolbar, { AddElementMenu } from '@/components/board/BoardToolbar';
import BoardCard from '@/components/board/BoardCard';
import BoardLinks from '@/components/board/BoardLinks';
import DocumentPicker from '@/components/documents/DocumentPicker';
import BoardItemPicker from '@/components/board/BoardItemPicker';
import ImagePickerDialog from '@/components/gallery/ImagePickerDialog';
import { boardStyle, patternBackground } from '@/lib/boardThemes';
import { familyLinksFor } from '@/lib/boardFamilyLinks';
import { toast } from '@/components/ui/use-toast';
import { snap } from '@/lib/boardGeometry';
import { newTableData } from '@/components/board/BoardTable';
import BoardDrawings, { DrawingStyleBar } from '@/components/board/BoardDrawings';
import DrawBar from '@/components/board/DrawBar';
import { simplify, bounds, hitsDrawing } from '@/lib/boardDrawing';
import { readScene } from '@/lib/figures/scene';
import { personId } from '@/lib/models/shelf';

// (what needs the 3D library is only fetched once a scene is worked on)
const FigureEditor = lazy(() => import('@/components/board/figures/FigureEditor')), FigurePicker = lazy(() => import('@/components/board/figures/FigurePicker'));

const DEFAULT_W = { note: 320, heading: 220, lore: 260, event: 260, image: 280, link: 280, map: 320, pdf: 220, column: 340, figure: 300 };

// A freeform board: drag cards anywhere on a dotted grid, connect them with
// (labelled) arrows, and group them in columns. Used for timeline boards and
// for planet boards (pass `boardId`).
export default function BoardCanvas({ universeId, worldId, universe, boardId = null, kinds, className = '', emptyHint, theme = null, pinned = false }) {
  const containerRef = useRef(null);
  const data = useBoardData({ universeId, worldId, boardId });
  const { view, setView, startPan, movePan, endPan, toWorld, zoomBy, reset } = useBoardViewport(containerRef);
  const [sizes, setSizes] = useState({});
  const [picker, setPicker] = useState(null);
  const [pickingImages, setPickingImages] = useState(false);
  const [pickingDocs, setPickingDocs] = useState(false);
  const [pickingFigure, setPickingFigure] = useState(false);
  const figures = useBoardFigures(data, { universe_id: universeId || '', world_id: worldId || '' });
  const [selectedLink, setSelectedLink] = useState(null);
  const [draft, setDraft] = useState(null);
  // Where new elements go: the spot double-clicked, else the middle of the view.
  const [addAt, setAddAt] = useState(null); // { sx, sy (in the board box), x, y (on the board) }
  const placeRef = useRef(null);

  // Where new elements go: the double-clicked spot, else the nearest empty
  // space to the middle of the view (so they don't land on top of other cards).
  const center = (w = 300, h = 220) => {
    if (placeRef.current) return placeRef.current;
    const r = containerRef.current.getBoundingClientRect();
    const mid = toWorld(r.left + r.width / 2 - w / 2, r.top + r.height / 2 - h / 2);
    const boxes = data.cards.filter((c) => !nestedIds.has(c.id)).map(boxOf);
    const free = (x, y) => !boxes.some((b) => x < b.x + b.w + 24 && x + w + 24 > b.x && y < b.y + b.h + 24 && y + h + 24 > b.y);
    // (prefer a spot fully in view, below the toolbar)
    const tl = toWorld(r.left + 12, r.top + 64), br = toWorld(r.right - 12, r.bottom - 12);
    const inView = (x, y) => x >= tl.x && y >= tl.y && x + w <= br.x && y + h <= br.y;
    const step = 40;
    for (let ring = 0; ring <= 40; ring++) {
      for (let i = -ring; i <= ring; i++) {
        for (const [dx, dy] of [[i, -ring], [i, ring], [-ring, i], [ring, i]]) {
          const x = Math.round(mid.x + dx * step), y = Math.round(mid.y + dy * step);
          if (inView(x, y) && free(x, y)) return { x, y };
        }
      }
    }
    // no empty space in view: the middle of the view, where it can be seen
    return { x: Math.round(Math.max(mid.x, tl.x)), y: Math.round(Math.max(mid.y, tl.y)) };
  };
  const SIZE = { note: [320, 160], heading: [240, 60], link: [280, 140], column: [340, 480], table: [380, 160] };

  const handleAdd = (kind, at = null) => {
    placeRef.current = at;
    setAddAt(null);
    if (kind === 'figure') return setPickingFigure(true);
    if (kind === 'lore' || kind === 'event' || kind === 'map') return setPicker(kind);
    if (kind === 'image') return setPickingImages(true);
    if (kind === 'pdf') return setPickingDocs(true);
    const c = center(...(SIZE[kind] || []));
    placeRef.current = null;
    data.addCards([{ kind, x: c.x, y: c.y, ...(kind === 'column' ? { height: 480 } : {}), ...(kind === 'table' ? { table_data: newTableData(), title: '' } : {}) }]);
  };

  const addPicked = (records) => {
    const c = center(Math.min(records.length, 4) * 300 - 40, Math.ceil(records.length / 4) * 240 - 40);
    data.addCards(records.map((record, i) => ({ kind: picker, record, x: c.x + (i % 4) * 300, y: c.y + Math.floor(i / 4) * 240 })));
    setPicker(null);
    placeRef.current = null;
  };
  const addImages = (assets) => {
    const c = center(Math.min(assets.length, 4) * 300 - 20, Math.ceil(assets.length / 4) * 260 - 20);
    data.addCards(assets.map((a, i) => ({ kind: 'image', image_url: a.url, title: a.map_id ? a.name || '' : '', ...(a.map_id ? { map_id: a.map_id, url: `/world/${a.world_id || worldId}/map?map=${a.map_id}` } : {}), x: c.x + (i % 4) * 300, y: c.y + Math.floor(i / 4) * 260 })));
    placeRef.current = null;
  };

  const addDocs = (docs) => {
    setPickingDocs(false);
    const c = center(Math.min(docs.length, 4) * 260 - 20, Math.ceil(docs.length / 4) * 340 - 20);
    data.addCards(docs.map((record, i) => ({ kind: 'pdf', record, x: c.x + (i % 4) * 260, y: c.y + Math.floor(i / 4) * 340 })));
    placeRef.current = null;
  };

  // ── 3D scenes ── while one is posed the board comes close to its card, with the panel beside it, and goes back afterwards
  const PANEL = 340, before = useRef(null), staged = data.cards.find((c) => c.id === figures.on), shape = staged && readScene(staged.scene_data).shape;
  const [stage, setStage] = useState(null); // { box: where the scene is shown, low: there is little room, so the board fills the whole screen and the panel is at its foot }
  useLayoutEffect(() => {
    const box = figures.on && layerRef.current?.querySelector(`[data-figure-box="${figures.on}"]`);
    if (!box) { if (before.current) { setView(before.current); before.current = null; } setStage(null); return; }
    before.current ||= view; const col = box.closest('[data-col-body]'); if (col) col.scrollTop += (box.getBoundingClientRect().top - col.getBoundingClientRect().top) / view.zoom - 12;
    const r = box.getBoundingClientRect(), R = containerRef.current.getBoundingClientRect(), low = R.width < 720, W = low ? window.innerWidth : R.width - PANEL, H = low ? window.innerHeight * 0.52 : R.height, w = r.width / view.zoom, h = r.height / view.zoom, p = toWorld(r.left, r.top), zoom = Math.min(3, Math.max(0.2, Math.min((W - 40) / w, (H - 40) / h)));
    setView({ zoom, x: (W - w * zoom) / 2 - p.x * zoom, y: (H - h * zoom) / 2 - p.y * zoom }); setStage({ box, low });
  }, [figures.on, shape]); // eslint-disable-line react-hooks/exhaustive-deps
  // free space beside a card, for one that belongs with it
  const beside = (id, w, h) => { const b = boxes[id] || { x: 0, y: 0, w: 0 }, all = data.cards.filter((c) => !nestedIds.has(c.id) && c.kind !== 'drawing').map(boxOf), free = (x, y) => !all.some((o) => x < o.x + o.w + 16 && x + w + 16 > o.x && y < o.y + o.h + 16 && y + h + 16 > o.y); for (let k = 0; k < 9; k++) for (const [x, y] of [[b.x + b.w + 32 + k * (w + 32), b.y], [b.x - (k + 1) * (w + 32), b.y], [b.x, b.y + (k + 1) * (h + 32)]]) if (free(x, y)) return { x: Math.round(x), y: Math.round(y) }; return { x: b.x + 40, y: b.y + 40 }; };
  const addFigure = (item, entry) => { setPickingFigure(false); const c = center(300, 440); placeRef.current = null; figures.add(item, c, entry); };

  const boxOf = (c) => ({ x: c.x, y: c.y, w: sizes[c.id]?.w || c.width || DEFAULT_W[c.kind] || 260, h: sizes[c.id]?.h || c.height || 100 });

  // ── Columns hold cards: stacked top to bottom, as wide as the column. ──
  const cardsRef = useRef(data.cards);
  cardsRef.current = data.cards;
  // hung on a wall: all of it is in sight to begin with
  const fitted = useRef(false), many = data.cards.length;
  useEffect(() => {
    if (!pinned || fitted.current || !many) return undefined;
    const t = setTimeout(() => {
      const el = containerRef.current, all = [...(layerRef.current?.querySelectorAll('[data-card-id]') || [])].filter((c) => !c.parentElement.closest('[data-card-id]')); if (!el || !all.length || !el.clientWidth) return;
      fitted.current = true;
      const x0 = Math.min(...all.map((c) => c.offsetLeft)), y0 = Math.min(...all.map((c) => c.offsetTop)), w = Math.max(...all.map((c) => c.offsetLeft + c.offsetWidth)) - x0, h = Math.max(...all.map((c) => c.offsetTop + c.offsetHeight)) - y0;
      const W = el.clientWidth, H = el.clientHeight, top = 78, zoom = Math.min(1, Math.max(0.3, Math.min((W - 60) / w, (H - top - 40) / h)));
      setView({ zoom, x: Math.max(30, (W - w * zoom) / 2) - x0 * zoom, y: top + Math.max(0, (H - top - 40 - h * zoom) / 2) - y0 * zoom });
    }, 60);
    return () => clearTimeout(t);
  }, [pinned, many, setView]);
  const layerRef = useRef(null);
  const [dropHint, setDropHint] = useState(null); // { col, index } while a card is dragged over a column
  const dragFrom = useRef(null); // { id, column } of a card taken out of a column
  const columnIds = new Set(data.cards.filter((c) => c.kind === 'column').map((c) => c.id));
  const nestedIds = new Set(data.cards.filter((c) => c.kind !== 'column' && c.kind !== 'drawing' && c.column_id && columnIds.has(c.column_id)).map((c) => c.id));
  const membersOf = (colId, list = data.cards) => list
    .filter((c) => c.column_id === colId && c.kind !== 'column')
    .sort((a, b) => (a.column_order ?? 0) - (b.column_order ?? 0) || (a.y || 0) - (b.y || 0));

  // The column under the pointer (topmost), and where in it a card would go.
  const columnAt = (clientX, clientY) => {
    const els = [...(layerRef.current?.querySelectorAll('[data-column]') || [])].reverse();
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) return el;
    }
    return null;
  };
  const indexIn = (colEl, clientY, skipId) => {
    const kids = [...colEl.querySelectorAll(':scope [data-col-body] [data-card-id]')].filter((k) => k.dataset.cardId !== skipId && k.closest('[data-column]') === colEl);
    return kids.filter((k) => { const r = k.getBoundingClientRect(); return r.top + r.height / 2 < clientY; }).length;
  };

  // Taking a card out of its column: it stays where it is, now loose on the board.
  const onDetach = (id, rect) => {
    const p = toWorld(rect.left, rect.top);
    const c = cardsRef.current.find((x) => x.id === id);
    dragFrom.current = { id, column: c?.column_id || '' };
    data.setLocal(id, { column_id: '', x: p.x, y: p.y });
    return p;
  };
  const onMove = (id, x, y, ev) => {
    data.moveCard(id, x, y);
    const card = cardsRef.current.find((c) => c.id === id);
    if (!ev || card?.kind === 'column') return;
    const colEl = columnAt(ev.clientX, ev.clientY);
    const hint = colEl ? { col: colEl.dataset.column, index: indexIn(colEl, ev.clientY, id) } : null;
    setDropHint((h) => (h?.col === hint?.col && h?.index === hint?.index ? h : hint));
  };
  const onDrop = (id, ev) => {
    setDropHint(null);
    const list = cardsRef.current;
    const card = list.find((c) => c.id === id);
    const from = dragFrom.current?.id === id ? dragFrom.current.column : (card?.column_id || '');
    dragFrom.current = null;
    if (!card || card.kind === 'column' || !ev) { data.dropCard(id); return; }
    const colEl = columnAt(ev.clientX, ev.clientY);
    if (colEl) {
      const colId = colEl.dataset.column;
      const members = membersOf(colId, list).filter((c) => c.id !== id);
      members.splice(indexIn(colEl, ev.clientY, id), 0, card);
      data.updateMany(members.map((m, i) => ({ id: m.id, patch: m.id === id ? { column_id: colId, column_order: i } : { column_order: i } }))
        .filter((ch) => ch.id === id || list.find((c) => c.id === ch.id)?.column_order !== ch.patch.column_order));
      return;
    }
    if (from) data.updateMany([{ id, patch: { column_id: '', x: snap(card.x), y: snap(card.y) } }]);
    else data.dropCard(id);
  };

  // Removing a column leaves its cards on the board where they were.
  const removeCard = async (id) => {
    const card = data.cards.find((c) => c.id === id);
    if (card?.kind === 'column') {
      const changes = membersOf(id).map((m) => {
        const el = layerRef.current?.querySelector(`[data-card-id="${m.id}"]`);
        const p = el ? toWorld(el.getBoundingClientRect().left, el.getBoundingClientRect().top) : { x: card.x + 20, y: card.y + 60 };
        return { id: m.id, patch: { column_id: '', x: snap(p.x), y: snap(p.y) } };
      });
      await data.updateMany(changes);
    }
    data.removeCard(id);
  };

  // Boards made before columns held cards: cards sitting over a column go inside it.
  const tidied = useRef(false);
  useEffect(() => {
    if (data.loading || tidied.current) return;
    tidied.current = true;
    const cols = data.cards.filter((c) => c.kind === 'column');
    if (!cols.length) return;
    const changes = [];
    for (const col of cols) {
      const cw = col.width || DEFAULT_W.column, ch = col.height || 480;
      const inside = data.cards.filter((c) => c.kind !== 'column' && c.kind !== 'drawing' && !c.column_id && (() => {
        const cx = c.x + (c.width || DEFAULT_W[c.kind] || 260) / 2, cy = c.y + 30;
        return cx >= col.x && cx <= col.x + cw && cy >= col.y && cy <= col.y + ch;
      })()).sort((a, b) => a.y - b.y);
      inside.forEach((c, i) => changes.push({ id: c.id, patch: { column_id: col.id, column_order: i } }));
    }
    if (changes.length) data.updateMany(changes);
  }, [data.loading]); // eslint-disable-line

  // Where cards inside columns are (for arrows), measured from the page.
  const [nestedBoxes, setNestedBoxes] = useState({});
  const measureNested = useCallback(() => {
    const layer = layerRef.current;
    if (!layer) return;
    const lr = layer.getBoundingClientRect();
    const z = view.zoom || 1;
    const out = {};
    layer.querySelectorAll('[data-col-body] [data-card-id]').forEach((el) => {
      const r = el.getBoundingClientRect();
      const body = el.closest('[data-col-body]').getBoundingClientRect();
      const top = Math.min(Math.max(r.top, body.top), body.bottom), bottom = Math.max(Math.min(r.bottom, body.bottom), top);
      out[el.dataset.cardId] = { x: Math.round((r.left - lr.left) / z), y: Math.round((top - lr.top) / z), w: Math.round(r.width / z), h: Math.round((bottom - top) / z) };
    });
    setNestedBoxes((prev) => (JSON.stringify(prev) === JSON.stringify(out) ? prev : out));
  }, [view.zoom]);
  useLayoutEffect(() => { measureNested(); });

  const startLink = (fromId, e) => {
    const b = boxes[fromId];
    const p = toWorld(e.clientX, e.clientY);
    setDraft({ fromId, x1: b ? b.x + b.w : p.x, y1: b ? b.y + b.h / 2 : p.y, x2: p.x, y2: p.y });
  };

  useEffect(() => {
    if (!draft) return undefined;
    const mv = (e) => { const p = toWorld(e.clientX, e.clientY); setDraft((d) => d && { ...d, x2: p.x, y2: p.y }); };
    const up = (e) => {
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-card-id]');
      if (target) data.addLink(draft.fromId, target.dataset.cardId);
      setDraft(null);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
    return () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
  }, [draft?.fromId, view]); // eslint-disable-line

  // ── Drawing on the board (Draw button): pen, highlighter, lines, arrows, boxes, circles, eraser ──
  const [drawMode, setDrawMode] = useState(false);
  const [drawTool, setDrawTool] = useState('pen');
  const [drawColor, setDrawColor] = useState('auto');
  const [drawWidth, setDrawWidth] = useState(4);
  const [live, setLive] = useState(null); // the stroke being drawn (board coords)
  const [selectedDrawing, setSelectedDrawing] = useState(null);
  const liveRef = useRef(null);
  const drawPan = useRef(false);
  const erasing = useRef(null); // ids erased during this drag
  const spaceDown = useRef(false);
  const undoStack = useRef([]);
  const [undoCount, setUndoCount] = useState(0);
  const freehand = (t) => t === 'pen' || t === 'highlighter';

  const pickTool = (t) => {
    setDrawTool(t);
    if (t === 'highlighter' && drawColor === 'auto') setDrawColor('#eab308');
  };
  const eraseAt = (p) => {
    const tol = 6 / view.zoom;
    cardsRef.current.filter((c) => c.kind === 'drawing' && !erasing.current.has(c.id) && hitsDrawing(c, p.x, p.y, tol)).forEach((c) => {
      erasing.current.add(c.id);
      data.removeCard(c.id);
    });
  };
  const drawStart = (e) => {
    if (e.button === 1 || spaceDown.current) { drawPan.current = true; startPan(e); return; }
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = toWorld(e.clientX, e.clientY);
    if (drawTool === 'eraser') { erasing.current = new Set(); eraseAt(p); return; }
    liveRef.current = { tool: drawTool, color: drawColor, width: drawWidth, points: [[p.x, p.y], [p.x, p.y]] };
    setLive(liveRef.current);
  };
  const drawMove = (e) => {
    if (drawPan.current) { movePan(e); return; }
    const p = toWorld(e.clientX, e.clientY);
    if (erasing.current) { eraseAt(p); return; }
    const l = liveRef.current;
    if (!l) return;
    if (freehand(l.tool)) {
      const last = l.points[l.points.length - 1];
      if (Math.hypot(last[0] - p.x, last[1] - p.y) < 1.5 / view.zoom) return;
      l.points = [...l.points, [p.x, p.y]];
    } else {
      l.points = [l.points[0], [p.x, p.y]];
    }
    setLive({ ...l });
  };
  const drawEnd = async () => {
    if (drawPan.current) { drawPan.current = false; endPan(); return; }
    erasing.current = null;
    const l = liveRef.current;
    liveRef.current = null;
    setLive(null);
    if (!l) return;
    const pts = freehand(l.tool) ? simplify(l.points, 0.7 / view.zoom) : l.points;
    const bb = bounds(pts);
    if (!freehand(l.tool) && Math.hypot(bb.w, bb.h) < 4) return; // a click, not a shape
    const x = snap(bb.x), y = snap(bb.y);
    const rel = pts.map(([px, py]) => [Math.round((px - x) * 10) / 10, Math.round((py - y) * 10) / 10]);
    const created = await data.addCards([{
      kind: 'drawing', x, y, width: Math.max(1, Math.round(bb.x + bb.w - x)), height: Math.max(1, Math.round(bb.y + bb.h - y)), title: '',
      drawing_data: JSON.stringify({ tool: l.tool, color: l.color, width: l.width, points: rel }),
    }]);
    if (created?.[0]) { undoStack.current.push(created[0].id); setUndoCount(undoStack.current.length); }
  };
  const undoDrawing = () => {
    const last = undoStack.current.pop();
    setUndoCount(undoStack.current.length);
    if (last && cardsRef.current.some((c) => c.id === last)) data.removeCard(last);
  };
  const toggleDraw = () => {
    setDrawMode((m) => !m);
    figures.close();
    setSelectedDrawing(null);
    undoStack.current = [];
    setUndoCount(0);
  };

  // Keys: in draw mode Esc finishes, Ctrl/⌘ Z undoes, hold Space to pan;
  // otherwise Delete removes the selected drawing and Esc deselects it.
  useEffect(() => {
    const typing = (e) => e.target.closest?.('input, textarea, select, [contenteditable=true]');
    const down = (e) => {
      if (typing(e)) return;
      if (drawMode) {
        if (e.key === ' ') { spaceDown.current = true; e.preventDefault(); }
        else if (e.key === 'Escape') setDrawMode(false);
        else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undoDrawing(); }
      } else if (selectedDrawing) {
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); data.removeCard(selectedDrawing); setSelectedDrawing(null); }
        else if (e.key === 'Escape') setSelectedDrawing(null);
      }
    };
    const up = (e) => { if (e.key === ' ') spaceDown.current = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  });

  const boxes = { ...Object.fromEntries(data.cards.filter((c) => !nestedIds.has(c.id) && c.kind !== 'drawing').map((c) => [c.id, boxOf(c)])), ...nestedBoxes };
  // The board's own look: colours (scoped to the board), background pattern and font.
  const look = boardStyle(theme);
  // Labelled arrows between the character cards, from their family and relationships.
  const autoLinkFamily = async () => {
    const chars = data.cards.filter((c) => c.kind === 'lore' && data.lore[c.lore_entry_id]?.category === 'character');
    if (chars.length < 2) {
      toast({ title: 'No family to link yet', description: 'Add two or more character cards to the board first.' });
      return;
    }
    const list = familyLinksFor(data.cards, data.lore, data.links);
    if (!list.length) {
      toast({ title: 'Nothing new to link', description: 'These characters have no parents, partners or relationships between them that aren\u2019t already drawn.' });
      return;
    }
    try {
      await data.addLinks(list);
      toast({ title: `Linked ${list.length} relationship${list.length === 1 ? '' : 's'}`, description: 'Click an arrow to change its label or colour, or to remove it.' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Could not link them', description: 'Please try again.', variant: 'destructive' });
    }
  };
  // columns sit behind everything else; cards inside columns are drawn by their column
  const loose = data.cards.filter((c) => !nestedIds.has(c.id) && c.kind !== 'drawing');
  const drawings = data.cards.filter((c) => c.kind === 'drawing');
  const ordered = [...loose.filter((c) => c.kind === 'column'), ...loose.filter((c) => c.kind !== 'column')];
  const renderCard = (c, nested = false) => (
    <BoardCard key={c.id} card={c} zoom={view.zoom} universe={universe} worldId={worldId} nested={nested} look={look.theme}
      lore={data.lore[c.lore_entry_id]} event={data.events[c.event_id]} map={data.maps[c.map_id]} doc={data.docs[c.document_id]}
      onMove={onMove} onDrop={onDrop} onDetach={onDetach} onUpdate={data.updateCard} onRemove={removeCard} onStartLink={startLink}
      onSize={(id, w, h) => setSizes((s) => (s[id]?.w === w && s[id]?.h === h ? s : { ...s, [id]: { w, h } }))}
      {...(c.kind === 'figure' ? { figures, staging: c.id === figures.on, names: data.lore, onAgain: (card) => figures.again(card, beside(card.id, card.width || 300, sizes[card.id]?.h || 440)) } : {})}
      {...(c.kind === 'lore' && (!kinds || kinds.includes('figure')) ? { onFigure: (card, entry) => figures.add({ id: personId(entry.id), label: entry.title }, beside(card.id, 300, 440)) } : {})}
      {...(c.kind === 'column' ? { dropIndex: dropHint?.col === c.id ? dropHint.index : null, isDropTarget: dropHint?.col === c.id, onBodyScroll: measureNested } : {})}>
      {c.kind === 'column' ? membersOf(c.id).map((m) => renderCard(m, true)) : null}
    </BoardCard>
  );

  return (
    <>
      <div ref={containerRef} className={`relative touch-none overflow-hidden rounded-2xl border border-border bg-muted ${pinned ? 'pinned' : ''} ${className || 'h-[calc(100vh-150px)] min-h-[480px]'}`}
        data-board-title-font={look.theme?.titleFont ? '' : undefined}
        style={{ ...look.style, ...patternBackground(look.pattern, look.line, view.zoom, view.x, view.y), ...(stage?.low ? { position: 'fixed', inset: 0, width: 'auto', height: 'auto', minHeight: 0, zIndex: 45, borderRadius: 0 } : {}) }}
        onPointerDown={(e) => { setSelectedLink(null); setAddAt(null); setSelectedDrawing(null); startPan(e); }} onPointerMove={movePan} onPointerUp={endPan}
        onDoubleClick={(e) => {
          if (figures.on || e.target.closest('[data-card-id]')) return;
          const r = containerRef.current.getBoundingClientRect();
          const p = toWorld(e.clientX, e.clientY);
          setAddAt({ sx: Math.min(e.clientX - r.left, r.width - 300), sy: Math.max(8, Math.min(e.clientY - r.top, r.height - 470)), x: p.x, y: p.y });
        }}>
        {!figures.on && <BoardToolbar onAdd={handleAdd} zoom={view.zoom} onZoom={zoomBy} onReset={reset} kinds={kinds} onDraw={toggleDraw} drawing={drawMode}
          onFamilyLinks={(!kinds || kinds.includes('lore')) ? autoLinkFamily : null} />}
        {drawMode && (
          <>
            <DrawBar tool={drawTool} color={drawColor} width={drawWidth} onTool={pickTool} onColor={setDrawColor} onWidth={setDrawWidth}
              onUndo={undoDrawing} canUndo={undoCount > 0} onDone={toggleDraw} />
            {/* catches drawing strokes above the cards; middle-drag or Space-drag pans */}
            <div className="absolute inset-0 z-10" style={{ cursor: drawTool === 'eraser' ? 'cell' : 'crosshair', touchAction: 'none' }}
              onPointerDown={(e) => { e.stopPropagation(); drawStart(e); }} onPointerMove={drawMove} onPointerUp={drawEnd} onPointerCancel={drawEnd}
              onDoubleClick={(e) => e.stopPropagation()} />
          </>
        )}
        {addAt && (
          <AddElementMenu kinds={kinds} onAdd={(k) => handleAdd(k, { x: addAt.x, y: addAt.y })}
            className="absolute max-h-[calc(100%-16px)] overflow-y-auto" style={{ left: Math.max(8, addAt.sx), top: addAt.sy }} />
        )}
        {!data.loading && data.cards.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="max-w-xs text-center text-sm text-muted-foreground">
              {emptyHint || 'Use Add element (or double-click the board) to add cards, drag them anywhere, and pull the orange dot on a card onto another to draw an arrow.'}
            </p>
          </div>
        )}
        <div ref={layerRef} className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
          <BoardLinks links={data.links} boxes={boxes} selectedId={selectedLink} onSelect={setSelectedLink}
            onRemove={(id) => { data.removeLink(id); setSelectedLink(null); }} onRecolor={data.recolorLink} onRelabel={data.relabelLink} onLabelFont={data.setLinkFont} onArrow={data.setLinkArrow} draft={draft} lineStyle={look.theme?.link} string={pinned} />
          {ordered.map((c) => renderCard(c))}
          <BoardDrawings drawings={drawings} live={live} zoom={view.zoom} interactive={!drawMode} selectedId={selectedDrawing}
            onSelect={setSelectedDrawing} onMove={(id, x, y) => data.moveCard(id, x, y)} onDrop={(id) => data.dropCard(id)} />
        </div>
        {!drawMode && selectedDrawing && (
          <DrawingStyleBar card={drawings.find((c) => c.id === selectedDrawing)} view={view} boardWidth={containerRef.current?.clientWidth || 800}
            onUpdate={(id, d) => data.updateCard(id, { drawing_data: JSON.stringify(d) })}
            onRemove={(id) => { data.removeCard(id); setSelectedDrawing(null); }} />
        )}
        {staged && stage && (
          <Suspense fallback={null}>
            <FigureEditor key={staged.id} title={staged.title} start={readScene(staged.scene_data)} box={stage.box} low={stage.low} zoom={view.zoom} lore={data.lore} universeId={universeId} worldId={worldId}
              onKeep={(text) => figures.keep(staged.id, text)} onShot={(scene, canvas) => figures.shot(staged.id, scene, canvas)} onKnow={(entry) => data.know([entry])} onClose={figures.close} />
          </Suspense>
        )}
      </div>
      {pickingDocs && <DocumentPicker worldId={worldId} universeId={universeId} title="Add documents to the board" onPick={addDocs} onClose={() => { setPickingDocs(false); placeRef.current = null; }} />}
      {picker && <BoardItemPicker kind={picker} universeId={universeId} worldId={worldId} onAdd={addPicked} onClose={() => { setPicker(null); placeRef.current = null; }} />}
      {pickingFigure && <Suspense fallback={null}><FigurePicker universeId={universeId} worldId={worldId} onPick={addFigure} onClose={() => { setPickingFigure(false); placeRef.current = null; }} /></Suspense>}
      <ImagePickerDialog open={pickingImages} onClose={() => { setPickingImages(false); setTimeout(() => { placeRef.current = null; }, 0); }} onPick={addImages}
        meta={{ universe_id: universeId || '', world_id: worldId || '' }} />
    </>
  );
}