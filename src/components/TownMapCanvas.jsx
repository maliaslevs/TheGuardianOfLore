import React, { useRef, useEffect, useState, useCallback, useReducer } from 'react';
import { layOver, pictureScale, sheetFor } from '@/lib/mapPicture';
import { useSaver } from '@/lib/saveHub';
import { useMarkSpot } from '@/lib/tutorialSpot';
import { Loader2, ZoomIn, ZoomOut } from 'lucide-react';
import useTownBuildings from '@/hooks/useTownBuildings';
import TownBuildingsPanel from '@/components/town/TownBuildingsPanel';
import TownBorder from '@/components/town/TownBorder';
import TownBorderPanel from '@/components/town/TownBorderPanel';
import { TownStreetLines, TownStreetsPanel } from '@/components/town/TownStreets';
import useTownStreets from '@/hooks/useTownStreets';
import { borderRound } from '@/lib/town/borderRound';
import { mapKind } from '@/lib/mapKinds';
import { streetsOf } from '@/lib/town/streets';
import { layStreets } from '@/lib/town/layStreets';
import { TOWN_M } from '@/lib/landscape/settlement';
import { roomier } from '@/lib/town/growTown';
import { isHousePin } from '@/lib/housePins';
import { createGroundLayers, rebuildGround, startStroke, paintSegment, drawFinish } from '@/lib/town/ground';
import useStampGhost from '@/hooks/useStampGhost';
import { parseTownDoc, serializeTownDoc, hitStamp } from '@/lib/town/townDoc';
import { loadTownGround, drawTownScene } from '@/lib/town/townScene';
import TownToolBar from '@/components/town/TownToolBar';
import TownColorPanel from '@/components/town/TownColorPanel';
import TownPaintPanel from '@/components/town/TownPaintPanel';
import TownStampPanel from '@/components/town/TownStampPanel';
import TownSelectPanel from '@/components/town/TownSelectPanel';
import PinMarker from '@/components/map/PinMarker';
import { promptDialog } from '@/lib/dialogs';

const MAX_UNDO = 50;
let backTo = 'paint'; // the tool it opens with: still the border's after its map was made larger

export default function TownMapCanvas({ pictureRef = null, mapData, onMapChange, pins = [], onPinPlace, onPinClick, onPinMove, themeId, mode = 'edit', maps = [], houses = null, metric = false, onOpenMap, onNewBuilding, onPlaceBuilding, onPinsChange, onRemovePin, whereIs = null, putHere = null, onPutHere, onWiden = null }) {
  useMarkSpot('town');
  const W = mapData?.width || 800;
  const H = mapData?.height || 600;
  const RS = Math.min(2, Math.sqrt((W * H > 4e6 ? 1.5e7 : 7.7e6) / (W * H))), LEAST = Math.min(0.15, 600 / Math.max(W, H));
  const wide = Math.max(W, H) > 4000; // (browsers cut off a canvas laid out wider than 8192, even one shown small: a large one lies under the scaled layer, at the size it is seen)
  const boxRef = useRef(null), [zoom, setZoom] = useState(1), renderRef = useRef(null);
  const canvasRef = useRef(null);
  const ringRef = useRef(null);
  const layersRef = useRef(null);
  const docRef = useRef(null);
  const terrainRef = useRef(null);
  const riverStrokesRef = useRef([]);
  const actionRef = useRef(null);
  const historyRef = useRef({ list: [], index: -1 });
  const [, force] = useReducer((n) => n + 1, 0);
  const [loading, setLoading] = useState(true);
  const [tool, setTool] = useState(backTo); useEffect(() => { backTo = 'paint'; }, []);
  const [texture, setTexture] = useState('dirt');
  const [brushSize, setBrushSize] = useState(36);
  const [hardness, setHardness] = useState(0.4);
  const [category, setCategory] = useState('Buildings');
  const [assetId, setAssetId] = useState('house');
  const [stampSize, setStampSize] = useState(48);
  const [scatter, setScatter] = useState(false);
  const [picked, setPicked] = useState([]); // the ids of what is selected
  const setSelectedId = (id) => setPicked(id === null || id === undefined ? [] : [id]), selectedId = picked.length === 1 ? picked[0] : null;
  const [several, setSeveral] = useState(false); // plain clicks add to the selection
  const [tintColor, setTintColor] = useState('#3a6fb0');
  const [tintAmt, setTintAmt] = useState(0.8);
  const [tintClear, setTintClear] = useState(false);
  const [randomRot, setRandomRot] = useState(true);
  const [placeDeg, setPlaceDeg] = useState(0);
  const ghost = useStampGhost({ W, H, RS, assetId, size: stampSize, randomRot, placeDeg, active: mode === 'edit' && tool === 'stamp' });

  const built = useTownBuildings({ W, H, pins, maps, houses, onChange: onPinsChange, onPlace: onPlaceBuilding, active: mode === 'edit' && tool === 'build', town: () => docRef.current, setTown: (d, mapId) => setTownRef.current(d, mapId), map: mapData, kind: ['hamlet', 'town', 'city'].includes(mapKind(mapData)) ? mapKind(mapData) : 'town', render: () => renderRef.current?.() }), builtRef = useRef(built); builtRef.current = built;

  const [buildTab, setBuildTab] = useState('houses'), [fillOnly, setFillOnly] = useState(null), setTownRef = useRef(null), openId = useRef(null), place = ['hamlet', 'town', 'city'].includes(mapKind(mapData)) ? mapKind(mapData) : null, saveGround = useRef(null), commitRef = useRef(null);
  useEffect(() => { if (!putHere || mode !== 'edit' || !houses) return; setTool('build'); setBuildTab('plans'); built.setPlan(putHere); onPutHere?.(); }, [putHere, mode]); // eslint-disable-line react-hooks/exhaustive-deps -- (a floorplan sent here from the list of maps)
  const streets = useTownStreets({ get: () => docRef.current, save: (d) => saveGround.current(d), zoom, active: mode === 'edit' && tool === 'street' });

  const draw = useCallback(() => {
    const canvas = canvasRef.current, layers = layersRef.current, doc = docRef.current;
    if (!canvas || !layers || !doc) return;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(RS, 0, 0, RS, 0, 0);
    drawTownScene(ctx, layers, doc);
    builtRef.current.draw(ctx);
    drawFinish(ctx, W, H);
    if (mode !== 'edit') return;
    ctx.setLineDash([5, 4]); ctx.strokeStyle = '#7cc4ff'; ctx.lineWidth = 1.5;
    for (const s of doc.stamps) if (picked.includes(s.id)) { ctx.beginPath(); ctx.arc(s.x, s.y, s.size * 0.55, 0, Math.PI * 2); ctx.stroke(); }
    const box = actionRef.current?.type === 'box' && actionRef.current;
    if (box) { const q = [Math.min(box.a[0], box.b[0]), Math.min(box.a[1], box.b[1]), Math.abs(box.a[0] - box.b[0]), Math.abs(box.a[1] - box.b[1])]; ctx.fillStyle = 'rgba(124,196,255,0.14)'; ctx.fillRect(...q); ctx.strokeRect(...q); }
    ctx.setLineDash([]);
  }, [W, H, RS, picked, mode]);

  // The whole town as a picture (see mapPicture)
  const layersEl = useRef(null);
  const drawPicture = async ({ dots, names = 1.6 }) => {
    const k = pictureScale(W, H, dots), out = sheetFor(W * k, H * k), ctx = out.getContext('2d'), layers = layersRef.current, doc = docRef.current, was = zoom; if (!layers || !doc) throw new Error('The town is still loading.');
    ctx.setTransform(k, 0, 0, k, 0, 0); drawTownScene(ctx, layers, doc); builtRef.current.draw(ctx); drawFinish(ctx, W, H); setZoom(names);
    try { await new Promise((r) => { setTimeout(r, 120); }); await layOver(ctx, layersEl.current, W, H, k); } finally { setZoom(was); } return out;
  };
  useEffect(() => { if (!pictureRef) return undefined; const own = { make: drawPicture }; pictureRef.current = own; return () => { if (pictureRef.current === own) pictureRef.current = null; }; });

  const frameRef = useRef(0);
  const render = useCallback(() => {
    cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(draw);
  }, [draw]);
  renderRef.current = render;
  useEffect(() => { render(); }, [render, pins, maps, tool, built.chosen, built.house, built.plan]);
  // a town larger than the screen is shown whole at first
  const fit = () => { const b = boxRef.current; return b ? Math.min(1, Math.max(LEAST, Math.min((b.clientWidth - 24) / W, (b.clientHeight - 112) / H))) : 1; };
  useEffect(() => { setZoom(W > 800 || H > 600 ? fit() : 1); }, [mapData?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const zoomTo = (z) => setZoom(Math.max(LEAST, Math.min(4, z)));
  useEffect(() => { const b = boxRef.current; if (!b) return undefined; const wheel = (e) => { if (!e.ctrlKey && !e.metaKey) { if (e.target.nodeName === 'CANVAS' && builtRef.current.wheel(e, ...Object.values(getPosRef.current(e)))) e.preventDefault(); return; } e.preventDefault(); setZoom((z) => Math.max(LEAST, Math.min(4, z * Math.exp(-e.deltaY * 0.004)))); }; b.addEventListener('wheel', wheel, { passive: false }); return () => b.removeEventListener('wheel', wheel); }, []);

  // Load this map: stored layout, plus the terrain and rivers it was cut from.
  useEffect(() => {
    if (!mapData?.id) return undefined;
    let cancelled = false;
    setLoading(true);
    setSelectedId(null);
    layersRef.current = createGroundLayers(W, H, RS);
    docRef.current = parseTownDoc(mapData.canvas_data, mapData.seed || mapData.id);
    (async () => {
      const { terrain, strokes } = await loadTownGround(mapData);
      if (cancelled) return;
      terrainRef.current = terrain;
      riverStrokesRef.current = strokes;
      rebuildGround(layersRef.current, docRef.current, terrain, strokes);
      historyRef.current = { list: [docRef.current], index: 0 };
      setLoading(false);
      force();
      render();
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapData?.id]);

  const rebuild = () => rebuildGround(layersRef.current, docRef.current, terrainRef.current, riverStrokesRef.current);

  const commit = (doc) => {
    docRef.current = doc;
    const h = historyRef.current;
    h.list = [...h.list.slice(0, h.index + 1), doc].slice(-MAX_UNDO);
    h.index = h.list.length - 1;
    onMapChange?.(serializeTownDoc(doc));
    force();
    render();
  };

  saveGround.current = (d) => { docRef.current = d; rebuild(); commit(d); };
  // houses made real, or part of the drawing again: the paint tools' own undo starts afresh, as it cannot take the houses along
  useEffect(() => { openId.current = mapData?.id; return () => { openId.current = null; }; }, [mapData?.id]);
  setTownRef.current = (d, mapId) => { if (openId.current !== mapId) return false; commitRef.current(d); return true; };
  commitRef.current = (d) => { docRef.current = d; rebuild(); historyRef.current = { list: [], index: -1 }; commit(d); };
  // a whole set of streets at once; asking again puts others in their place
  const laid = useRef(null), layAll = (kind, gap) => { streets.flush(); const now = docRef.current, was = laid.current, again = was && was.map === mapData.id && was.ids.every((sid) => streetsOf(now).some((s) => s.id === sid)) ? new Set(was.ids) : new Set(), l = layStreets({ kind, edge: now.edge, W, H, gap: gap / TOWN_M, seed: Math.random(), n: now.strokes.length, wide: place === 'hamlet' ? 16 : place === 'city' ? 32 : 24 }); laid.current = { map: mapData.id, ids: l.map((s) => s.id) }; saveGround.current({ ...now, streets: [...streetsOf(now).filter((s) => !again.has(s.id)), ...l] }); return l.length; };
  // while a slider still moves it only shows; it is kept once that stops
  const wallWait = useRef(null), setWall = (wall, now) => { const { wall: _was, ...rest } = docRef.current; clearTimeout(wallWait.current); docRef.current = wall ? { ...rest, wall } : rest; if (now) { wallWait.current = null; commit(docRef.current); } else { wallWait.current = setTimeout(() => { wallWait.current = null; commit(docRef.current); }, 450); force(); render(); } };
  const keepNow = useRef(null); useSaver({ busy: () => !!wallWait.current, flush: () => keepNow.current?.() }); useEffect(() => () => { if (wallWait.current) keepNow.current?.(); }, []);
  const keepAll = () => { streets.flush(); if (wallWait.current) { clearTimeout(wallWait.current); wallWait.current = null; commit(docRef.current); } };

  keepNow.current = keepAll;
  const stepHistory = (dir) => {
    keepAll(); const h = historyRef.current;
    const next = h.list[h.index + dir];
    if (!next) return;
    const prev = docRef.current;
    h.index += dir;
    docRef.current = next;
    if (next.strokes !== prev.strokes || next.streets !== prev.streets || next.base !== prev.base) rebuild();
    onMapChange?.(serializeTownDoc(next));
    force();
    render();
  };

  const updateStamp = (id, patch) => {
    const doc = docRef.current;
    docRef.current = { ...doc, stamps: doc.stamps.map((s) => (s.id === id ? { ...s, ...patch } : s)) };
    force();
    render();
  };

  const deleteStamps = (ids) => {
    const doc = docRef.current;
    setPicked([]);
    commit({ ...doc, stamps: doc.stamps.filter((s) => !ids.includes(s.id)) });
  };

  // Changes to everything selected: `fn` gives each its patch.
  const updateMany = (ids, fn) => {
    const doc = docRef.current;
    docRef.current = { ...doc, stamps: doc.stamps.map((s) => (ids.includes(s.id) ? { ...s, ...fn(s) } : s)) };
    force();
    render();
  };
  const middle = (ids) => { const l = docRef.current.stamps.filter((s) => ids.includes(s.id)), xs = l.map((s) => s.x), ys = l.map((s) => s.y); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; };
  // They turn about their shared middle, keeping their places towards each other.
  const turnMany = (ids, deg) => { const [cx, cy] = middle(ids), a = (deg * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a); updateMany(ids, (s) => ({ x: cx + (s.x - cx) * c - (s.y - cy) * n, y: cy + (s.x - cx) * n + (s.y - cy) * c, rot: (s.rot || 0) + a })); commit(docRef.current); };
  const copyMany = (ids) => {
    const doc = docRef.current, t = Date.now(), made = doc.stamps.filter((s) => ids.includes(s.id)).map((s, i) => ({ ...s, id: t + i, x: Math.min(W - 5, s.x + 28), y: Math.min(H - 5, s.y + 28) }));
    commit({ ...doc, stamps: [...doc.stamps, ...made] }); setPicked(made.map((s) => s.id));
  };

  const placeStamp = (x, y) => {
    const s = ghost.take(x, y);
    docRef.current = { ...docRef.current, stamps: [...docRef.current.stamps, s] };
    render();
  };

  const getPosRef = useRef(null); getPosRef.current = (e) => getPos(e);
  const getPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (W / rect.width), y: (e.clientY - rect.top) * (H / rect.height) };
  };

  const onPointerDown = (e) => {
    if (loading) return;
    const { x, y } = getPos(e);
    if (mode === 'lore') { onPinPlace?.({ x, y }); return; }
    if (mode !== 'edit' || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const doc = docRef.current;
    if (tool === 'build') { built.down(x, y); return; }
    if (tool === 'street') { streets.down(x, y, e.altKey); return; }
    if (tool === 'border') return;
    if (tool === 'paint') {
      const stroke = { t: texture, s: brushSize, h: hardness, p: [Math.round(x), Math.round(y)] };
      startStroke(layersRef.current, stroke);
      actionRef.current = { type: 'paint', stroke, last: [x, y] };
      render();
    } else if (tool === 'stamp') {
      placeStamp(x, y);
      actionRef.current = { type: 'stamp', last: [x, y] };
    } else if (tool === 'select') {
      const hit = hitStamp(doc.stamps, x, y), adding = several || e.shiftKey || e.metaKey || e.ctrlKey;
      if (!hit) { actionRef.current = { type: 'box', a: [x, y], b: [x, y], keep: adding ? picked : [] }; return; } // drag a box around several
      const had = picked.includes(hit.id), ids = had ? picked : adding ? [...picked, hit.id] : [hit.id];
      if (!had) setPicked(ids);
      actionRef.current = { type: 'move', ids, from: [x, y], was: new Map(doc.stamps.filter((s) => ids.includes(s.id)).map((s) => [s.id, [s.x, s.y]])), moved: false, click: had ? (adding ? 'drop' : 'only') : null, hit: hit.id };
    } else if (tool === 'erase') {
      actionRef.current = { type: 'erase', changed: false };
      eraseAt(x, y);
    } else if (tool === 'recolor') {
      actionRef.current = { type: 'recolor', changed: false };
      recolorAt(x, y);
    } else if (tool === 'label') {
      promptDialog({ title: 'New label', message: 'What should the label say?', placeholder: 'e.g. Market Square', confirmLabel: 'Add label' }).then((text) => {
        if (!text?.trim()) return;
        const s = { id: Date.now(), stampId: 'label', x, y, size: 30, rot: 0, text: text.trim(), seed: 'label', variant: 0 };
        commit({ ...doc, stamps: [...doc.stamps, s] });
        setTool('select');
        setSelectedId(s.id);
      });
    }
  };

  const eraseAt = (x, y) => {
    const hit = hitStamp(docRef.current.stamps, x, y);
    if (!hit) return;
    docRef.current = { ...docRef.current, stamps: docRef.current.stamps.filter((s) => s.id !== hit.id) };
    actionRef.current.changed = true;
    render();
  };

  const recolorAt = (x, y) => {
    const hit = hitStamp(docRef.current.stamps, x, y);
    if (!hit) return;
    const patch = tintClear ? { tint: undefined, tintAmt: undefined } : { tint: tintColor, tintAmt };
    if (hit.tint === patch.tint && hit.tintAmt === patch.tintAmt) return;
    updateStamp(hit.id, patch);
    actionRef.current.changed = true;
  };

  const onPointerMove = (e) => {
    const { x, y } = getPos(e);
    const ring = ringRef.current;
    if (ring) {
      const d = tool === 'paint' ? brushSize : stampSize;
      ring.style.display = mode === 'edit' && tool === 'paint' ? 'block' : 'none';
      ring.style.width = ring.style.height = `${d}px`;
      ring.style.left = `${x - d / 2}px`; ring.style.top = `${y - d / 2}px`;
    }
    if (tool === 'stamp') ghost.move({ x, y });
    if (mode === 'edit' && tool === 'build') { built.move(x, y); return; }
    if (mode === 'edit' && tool === 'street') { streets.move(x, y, e.altKey); return; }
    const a = actionRef.current;
    if (!a) return;
    if (a.type === 'paint') {
      const [lx, ly] = a.last;
      if (Math.hypot(x - lx, y - ly) < a.stroke.s * 0.2) return;
      paintSegment(layersRef.current, a.stroke, lx, ly, x, y);
      a.stroke.p.push(Math.round(x), Math.round(y));
      a.last = [x, y];
      render();
    } else if (a.type === 'stamp' && scatter) {
      const [lx, ly] = a.last;
      if (Math.hypot(x - lx, y - ly) < stampSize * 0.75) return;
      placeStamp(x + (Math.random() - 0.5) * stampSize * 0.5, y + (Math.random() - 0.5) * stampSize * 0.5);
      a.last = [x, y];
    } else if (a.type === 'move') {
      let dx = x - a.from[0], dy = y - a.from[1]; if (!a.moved && Math.hypot(dx, dy) < 3) return; a.moved = true;
      const at = [...a.was.values()], xs = at.map((q) => q[0]), ys = at.map((q) => q[1]); // none of them leaves the map
      dx = Math.max(Math.min(0, -Math.min(...xs)), Math.min(Math.max(0, W - Math.max(...xs)), dx)); dy = Math.max(Math.min(0, -Math.min(...ys)), Math.min(Math.max(0, H - Math.max(...ys)), dy));
      updateMany(a.ids, (s) => ({ x: a.was.get(s.id)[0] + dx, y: a.was.get(s.id)[1] + dy }));
    } else if (a.type === 'box') {
      a.b = [x, y]; render();
    } else if (a.type === 'erase') {
      eraseAt(x, y);
    } else if (a.type === 'recolor') {
      recolorAt(x, y);
    }
  };

  const onPointerUp = () => {
    if (tool === 'build') { built.up(); return; }
    const a = actionRef.current;
    actionRef.current = null;
    if (!a) return;
    const doc = docRef.current;
    if (a.type === 'box') {
      const [x0, x1] = [Math.min(a.a[0], a.b[0]), Math.max(a.a[0], a.b[0])], [y0, y1] = [Math.min(a.a[1], a.b[1]), Math.max(a.a[1], a.b[1])], tiny = Math.max(x1 - x0, y1 - y0) < 4;
      setPicked(tiny ? [] : [...new Set([...a.keep, ...doc.stamps.filter((s) => s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1).map((s) => s.id)])]); render(); return;
    }
    if (a.type === 'move' && !a.moved && a.click) { setPicked(a.click === 'drop' ? picked.filter((q) => q !== a.hit) : [a.hit]); return; } // a click, not a drag
    if (a.type === 'paint') commit({ ...doc, strokes: [...doc.strokes, a.stroke] });
    else if (a.type === 'stamp' || (a.type === 'move' && a.moved) || (a.type === 'erase' && a.changed) || (a.type === 'recolor' && a.changed)) commit(doc);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (mode !== 'edit' || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (tool === 'build') { if (!document.activeElement?.closest?.('[role="dialog"], [role="menu"]')) built.key(e); return; }
      if (tool === 'street') { if (!document.activeElement?.closest?.('[role="dialog"], [role="menu"]')) { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); stepHistory(e.shiftKey ? 1 : -1); } else streets.key(e); } return; }
      const turn = e.key === 'q' || e.key === 'Q' ? -15 : e.key === 'e' || e.key === 'E' ? 15 : 0;
      if (turn && tool === 'stamp') {
        setRandomRot(false);
        setPlaceDeg(((ghost.currentDeg() + turn + 540) % 360) - 180);
        return;
      }
      const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase(); if (document.activeElement?.closest?.('[role="dialog"], [role="menu"]')) return;
      if (tool === 'select' && mod && k === 'a') { e.preventDefault(); setPicked(docRef.current.stamps.map((s) => s.id)); return; }
      if (!picked.length) { if (e.key === 'Escape') setSeveral(false); return; }
      if (e.key === 'Escape') { setPicked([]); return; }
      if (mod && k === 'd') { e.preventDefault(); copyMany(picked); return; }
      if (mod || e.altKey) return;
      if (turn) { turnMany(picked, turn); return; }
      const go = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (go) { e.preventDefault(); const f = e.shiftKey ? 20 : 2; updateMany(picked, (s) => ({ x: Math.max(0, Math.min(W, s.x + go[0] * f)), y: Math.max(0, Math.min(H, s.y + go[1] * f)) })); commit(docRef.current); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') deleteStamps(picked);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const doc = docRef.current;
  const selected = doc?.stamps.find((s) => s.id === selectedId) || null;
  const hist = historyRef.current;

  const size = wide ? { width: W * zoom, height: H * zoom } : { width: W, height: H }, sheets = (
        <>
          <canvas ref={canvasRef} data-ground="" width={W * RS} height={H * RS}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
            onPointerLeave={() => { if (ringRef.current) ringRef.current.style.display = 'none'; ghost.hide(); built.leave(); streets.leave(); }}
            onContextMenu={(e) => e.preventDefault()}
            style={{ ...size, cursor: mode === 'lore' ? 'crosshair' : mode !== 'edit' ? 'default' : tool === 'select' || tool === 'recolor' || (tool === 'build' && !built.placing) || (tool === 'street' && streets.mode === 'change') ? 'pointer' : tool === 'label' ? 'text' : 'crosshair', touchAction: 'none' }}
            className="absolute left-0 top-0 rounded shadow-2xl" />
          <canvas ref={ghost.ghostRef} data-ground="" width={W * RS} height={H * RS} className="pointer-events-none absolute left-0 top-0" style={size} />
        </>);
  return (
    <div className="flex h-full">
      {mode === 'edit' && doc && (
        <div className="flex w-60 shrink-0 flex-col overflow-y-auto border-r" style={{ borderColor: 'hsl(var(--border))', background: 'hsl(var(--card))' }}>
          <TownToolBar bordered={!!doc.edge || !!place} builds={!!houses} tool={tool} onTool={(t) => { keepAll(); if (t !== 'street') streets.reset(); setTool(t); if (t !== 'build') { built.setHouse(null); built.setChosen(null); } if (t !== 'select') setSelectedId(null); }}
            canUndo={tool === 'build' ? built.canUndo : hist.index > 0} canRedo={tool === 'build' ? built.canRedo : hist.index < hist.list.length - 1}
            onUndo={() => (tool === 'build' ? built.step(-1) : stepHistory(-1))} onRedo={() => (tool === 'build' ? built.step(1) : stepHistory(1))} />
          {tool === 'build' && houses && <TownBuildingsPanel b={built} maps={maps} townName={mapData.name} metric={metric} onOpenMap={onOpenMap} onNew={onNewBuilding} onRemovePin={onRemovePin} whereIs={whereIs} onPlan={houses.toPlan} onSaveHouse={houses.save} streets={streetsOf(doc)} doc={doc} word={place || 'place'} tab={buildTab} onTab={setBuildTab} only={fillOnly} onOnly={setFillOnly} />}
          {tool === 'street' && <TownStreetsPanel s={streets} onLay={layAll} busy={built.list.length > 0} city={place === 'city'} metric={metric} onFill={houses && ((sid) => { streets.reset(); setFillOnly(sid); setBuildTab('fill'); setTool('build'); })} />}
          {tool === 'border' && <TownBorderPanel doc={doc} word={place || 'place'} metric={metric} room={[W * TOWN_M, H * TOWN_M]} onRoom={onWiden && roomier(mapData) ? async () => { keepAll(); backTo = 'border'; try { await onWiden(); } finally { setTimeout(() => { backTo = 'paint'; }, 3000); } } : null} onWall={setWall} onBorder={() => commit({ ...doc, ...borderRound(mapData, doc, built.list, place || 'town') })} />}
          {tool === 'paint' && (
            <TownPaintPanel texture={texture} onTexture={setTexture} size={brushSize} onSize={setBrushSize}
              hardness={hardness} onHardness={setHardness} base={doc.base}
              onBase={(b) => { docRef.current = { ...doc, base: b }; rebuild(); commit(docRef.current); }} />
          )}
          {tool === 'stamp' && (
            <TownStampPanel category={category} onCategory={setCategory} assetId={assetId} onAsset={setAssetId}
              size={stampSize} onSize={setStampSize} scatter={scatter} onScatter={setScatter}
              rotation={{ random: randomRot, onRandom: setRandomRot, deg: placeDeg, onDeg: setPlaceDeg }} />
          )}
          {tool === 'select' && (
            <TownSelectPanel count={picked.length} several={several} onSeveral={setSeveral} onAll={() => setPicked(doc.stamps.map((s) => s.id))} onNone={() => setPicked([])} onTurn={(d) => turnMany(picked, d)} onCopy={() => copyMany(picked)} onDeleteAll={() => deleteStamps(picked)} stamp={selected} onChange={(p) => updateStamp(selected.id, p)}
              onCommit={() => commit(docRef.current)} onDelete={() => deleteStamps([selected.id])} />
          )}
          {tool === 'recolor' && (
            <TownColorPanel color={tintColor} onColor={(c) => { setTintColor(c); setTintClear(false); }}
              amount={tintAmt} onAmount={setTintAmt} clear={tintClear} onClear={setTintClear} />
          )}
          {tool === 'erase' && <p className="p-3 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Click or drag over elements to remove them. To erase paint, paint another texture over it.</p>}
          {tool === 'label' && <p className="p-3 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>Click the map to place a text label.</p>}
        </div>
      )}

      <div className="relative min-w-0 flex-1"><div ref={boxRef} className="absolute inset-0 overflow-auto" style={{ background: '#0a0a12' }}>
        <div className="relative" style={{ width: W * zoom, height: H * zoom, margin: '16px auto 90px' }}>
        {wide && sheets}
        <div ref={layersEl} className={wide ? 'pointer-events-none relative' : 'relative'} style={{ width: W, height: H, transform: `scale(${zoom})`, transformOrigin: '0 0' }}>
          {!wide && sheets}
          {(() => {
            // Cut from a territory: the land outside its borders is faded.
            let outline = null;
            try { outline = mapData?.focus_outline ? JSON.parse(mapData.focus_outline) : null; } catch { outline = null; }
            if (!outline || outline.length < 3) return null;
            const pts = outline.map((p) => p.join(',')).join(' ');
            return (
              <svg className="pointer-events-none absolute inset-0" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
                <path fillRule="evenodd" fill="rgba(8,12,22,0.55)" d={`M0,0H${W}V${H}H0Z M${outline.map((p) => p.join(',')).join('L')}Z`} />
                <polygon points={pts} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth={2} strokeDasharray="6 4" />
              </svg>
            );
          })()}
          {doc?.edge && <TownBorder edge={doc.edge} W={W} H={H} zoom={zoom} editing={mode === 'edit' && tool === 'border'} walled={!!doc.wall?.kind && !(doc.wall.kind === 'none' && mode === 'edit' && tool === 'border')} onChange={(edge) => commit({ ...docRef.current, edge })} />}
          {mode === 'edit' && tool === 'street' && <TownStreetLines s={streets} W={W} H={H} zoom={zoom} />}
          <div ref={ringRef} className="pointer-events-none absolute rounded-full border border-white/80"
            style={{ display: 'none', boxShadow: '0 0 0 1px rgba(0,0,0,0.5)' }} />
          {mode !== 'edit' && <div className="pointer-events-auto contents">{pins.filter((pin) => !isHousePin(pin)).map((pin) => <PinMarker key={pin.id} pin={pin} width={W} height={H} zoom={zoom} onClick={onPinClick} onMove={mode === 'lore' ? onPinMove : undefined} themeId={themeId} />)}</div>}
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-white/60" />
            </div>
          )}
        </div></div></div>
        <div className="absolute bottom-4 right-4 z-10 flex items-center gap-1 rounded-lg p-1 text-xs" style={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', color: 'hsl(var(--popover-foreground))' }}>
          <button onClick={() => zoomTo(zoom / 1.25)} title="Zoom out" aria-label="Zoom out" className="rounded p-1.5 hover:bg-[hsl(var(--muted))]"><ZoomOut className="h-4 w-4" /></button>
          <button onClick={() => zoomTo(fit())} title="See the whole town" className="w-11 rounded py-1 tabular-nums hover:bg-[hsl(var(--muted))]">{Math.round(zoom * 100)}%</button>
          <button onClick={() => zoomTo(zoom * 1.25)} title="Zoom in" aria-label="Zoom in" className="rounded p-1.5 hover:bg-[hsl(var(--muted))]"><ZoomIn className="h-4 w-4" /></button>
        </div>
      </div>
    </div>
  );
}