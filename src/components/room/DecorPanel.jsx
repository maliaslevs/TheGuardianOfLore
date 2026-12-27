import React, { useEffect, useMemo, useRef, useState } from 'react';
import EditHead, { EDIT_DOCK } from '@/components/room/EditHead';
import { Armchair, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Box, Copy, FlipHorizontal2, FlipVertical2, ImagePlus, Library, Loader2, Map as MapIcon, RotateCcw, RotateCw, Trash2, Paintbrush, Undo2, Upload } from 'lucide-react';
import FontSelect from '@/components/map/FontSelect';
import ImagePickerDialog from '@/components/gallery/ImagePickerDialog';
import useCharacterAssets from '@/hooks/useCharacterAssets';
import { MODEL_ACCEPT, uploadCharacterModel } from '@/lib/character/characterModelFiles';
import { ensureFont } from '@/lib/fonts';
import PieceLink from '@/components/room/PieceLink';
import CaseEditor from '@/components/room/CaseEditor';
import MapTableEditor from '@/components/room/MapTableEditor';
import { MAP_TABLE } from '@/lib/room/decor/mapTable';
import { CASE_STYLES } from '@/lib/room/decor/bookcase';
import { FRAMES, MOST, isOwn, nameOf, putOf, tonesOf } from '@/lib/room/decor';
import { lentBy } from '@/lib/room/decor/lent';
import BannerPicture from '@/components/room/BannerPicture';
import { isBanner } from '@/lib/room/decor/bannerCloth';
import { GROUPS, PIECES, pieceOf } from '@/lib/room/decor/pieces';
import { planPiece, planSize } from '@/lib/room/decor/planPieces';
import { drawLent, drawThumbs, THUMBS } from '@/lib/room/decor/thumbs';
import Catalogue from '@/components/map/Catalogue';
import usePicks from '@/hooks/usePicks';
import { OBJECT_SECTIONS } from '@/lib/catalogue';
import LabelFields from '@/components/room/LabelFields';
import StageFields from '@/components/room/StageFields';
import { lampPatch } from '@/lib/room/lampSwitch';
import { isStage } from '@/lib/room/decor/stages';
import { WINDING, canFlip, flipPiece } from '@/lib/stairs';
import { isThemed } from '@/lib/stairTheme';
import StairFields from './StairFields';
import StairMakeFields from './StairMakeFields';
import StairRailFields from './StairRailFields';
import { bareRail, hasRail } from '@/lib/room/decor/stairPieces';
import { ITEMS, canMatchFloor } from '@/lib/floorplanItems';
import PieceColours from './PieceColours';
import { paintBack, recolour, repaint } from '@/lib/room/decor/hues';
import { WORLD_FROM, WORLD_KEYS } from '@/lib/room/worlds/designs';

const BIGGEST = 30; // MB, for a 3D model
const newId = () => Math.random().toString(36).slice(2, 9);
const field = 'w-full rounded-md border border-white/20 bg-slate-900 px-2 py-1.5 text-white';
const small = 'flex items-center justify-center gap-1 rounded-md border border-white/20 px-2 py-1.5 hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-transparent';
const deg = (r) => ((Math.round(((r || 0) * 180) / Math.PI) % 360) + 360) % 360;
let drawn = { key: '', urls: {}, lent: {} }; // the little pictures, kept while the colours stay the same
const ROOMS = [['office', 'From an office'], ['tower', 'From a medieval tower'], ['ancient', 'From a prehistoric home'], ['sea', 'From a sea ship'], ['genie', 'From a genie’s room'], ['garden', 'From a greenhouse'], ['eden', 'From a future garden'], ['ship', 'From a spaceship'], ...WORLD_KEYS.map((k) => [k, WORLD_FROM[k]])];
const MAP_TABLES = [['Map table', {}], ['Round map table', { sh: 'round', st: 'pedestal', w: 1.7, dp: 1.7 }], ['Glowing map table', { st: 'solid', pp: 'light', cn: 0, or: 0, lc: '#7fe3ff', c: '#39434d', d: '#8fa3b0' }]];
// what there is to add, in the sections of lib/catalogue.js: the furniture of the floorplan maker, the small decor, what other rooms lend
const HEADS = Object.fromEntries(GROUPS), LARGE = (l) => l.filter((x) => !ITEMS.find((q) => q.key === x.id)?.decor).map((x) => ({ ...x, act: 'plan', pic: `plan:${x.id}` }));
const SECTIONS = [
  ...OBJECT_SECTIONS.map((q) => ({ ...q, parts: [
    ...(q.key === 'books' ? [['Bookshelves you fill yourself', CASE_STYLES.map(([st, l]) => ({ id: `case:${st}`, label: l, words: 'bookshelf bookcase books', act: 'case', st, icon: Library }))], ['Map tables', MAP_TABLES.map(([l, how], i) => ({ id: `maptable:${i}`, label: l, words: 'maps', act: 'map', how, icon: MapIcon }))]] : []),
    ...q.parts.map(([g, l]) => [g || (q.decor.length ? 'Furniture' : ''), LARGE(l)]),
    ...q.decor.map((g) => [HEADS[g], Object.entries(PIECES).filter(([, p]) => p.group === g).map(([k, p]) => ({ id: `d:${k}`, label: p.name, words: `${HEADS[g]} ${q.label}`, act: 'small', k, pic: k }))]),
  ] })),
  ...ROOMS.map(([k, label]) => ({ key: `from:${k}`, label: label.replace(/^From (an?|the) /, '').replace(/^./, (c) => c.toUpperCase()), icon: 'Armchair', team: 'From other rooms', parts: [['', lentBy(k).map((x) => ({ id: `${x.from} ${x.q}`, label: x.name, words: label, act: 'room', x, icon: Armchair }))]] })),
];
// (every group of small decor is in one of them)
{ const had = new Set(OBJECT_SECTIONS.flatMap((q) => q.decor)), left = GROUPS.filter(([g]) => !had.has(g)); if (left.length) console.warn('decor without a section', left); }
const thumbOf = (x) => (x.k === 'plan' ? `plan:${x.q}` : x.k === 'room' ? `${x.from} ${x.q}` : x.k);
const ratio = (a) => (a.width && a.height ? Promise.resolve(a.width / a.height) : new Promise((done) => { const i = new Image(); i.onload = () => done(i.naturalWidth / i.naturalHeight || 1); i.onerror = () => done(1); i.src = a.url; }));

// Decorate the room: add pieces, pictures and your own 3D models, then move,
// turn, resize and recolour them, and choose what they open. The furniture the
// room came with can be moved and taken out too. Everything saves itself.
//   items: what was put in this room, and what is different about its own furniture
//   sections: the library's, as this room has them · docs: every document · first: the piece to begin with · onSave(items) → false when there is no space for more
//   others: [{ label, items, skin }] rooms of the same kind whose decor can be brought over
//   skin: the paint of the room, which holds some of the colours of its pieces (see hues.js); a step to undo is { items, paint: the paint that changed with them, as it was }
export default function DecorPanel({ decor, items, design, theme, sections, docs, first, others, skin, onPaint, onBanner, onSave, onOver, onClose, style, log }) {
  const [tab, setTab] = useState('add');
  const [chosen, setChosen] = useState(null);
  const [group, setGroup] = useState(''); // the section on show
  const picks = usePicks('things'), want = useRef([]);
  const [thumbs, setThumbs] = useState({});
  const [lent, setLent] = useState(drawn.lent);
  const [picker, setPicker] = useState(null); // 'add' | an item's id
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState('');
  const [bad, setBad] = useState({});
  const [models, reloadModels] = useCharacterAssets();
  const [steps, setSteps] = useState([log.past.current.length, log.future.current.length]);
  const file = useRef(null), top = useRef(null), now = useRef(items), past = log.past, future = log.future, last = useRef({ how: '', at: 0 }), saving = useRef(false), saveRef = useRef(null), closeRef = useRef(onClose), overRef = useRef(onOver);
  const coat = useRef(skin), wet = useRef(null); coat.current = skin; // wet: paint to go with the next change
  now.current = items; saveRef.current = (list, paint) => { saving.current = list !== now.current; const ok = onSave(list, paint && repaint(coat.current, paint)); if (ok === false) saving.current = false; return ok; }; closeRef.current = onClose; overRef.current = onOver;
  const count = () => setSteps([past.current.length, future.current.length]);

  useEffect(() => { if (log.items && log.items !== items) { past.current = []; future.current = []; count(); } }, []); // (changed while another tab was open)
  useEffect(() => { log.items = items; }, [items, log]);
  useEffect(() => { const was = log.skin; if (was && was !== skin) for (const s of [...past.current, ...future.current]) for (const k of Object.keys(s.paint || {})) if (JSON.stringify(was[k]) !== JSON.stringify(skin[k])) delete s.paint[k]; }, []); // (painted over in the Paint tab since: that stays)
  useEffect(() => { log.skin = skin; }, [skin, log]);
  // the furniture was changed somewhere else (on the 2D plan): steps from before that would take it back out
  const had = useRef(items); useEffect(() => { if (had.current === items) return; const own = saving.current; had.current = items; saving.current = false; if (own || theme !== 'plan') return; past.current = []; future.current = []; count(); }, [items]);
  const travel = (from, to) => { if (!from.current.length) return; const { items: list, paint } = from.current.pop(); to.current.push({ items: now.current, paint: paintBack(coat.current, paint) }); last.current = { how: '', at: 0 }; count(); saveRef.current(list, paint); };
  const save = (list, how) => {
    const paint = wet.current, back = paintBack(coat.current, paint), t = performance.now(), same = how !== 'move' && how === last.current.how && t - last.current.at < 1500 && past.current.length > 0, top = past.current[past.current.length - 1]; wet.current = null; last.current = { how, at: t };
    if (!same) { past.current.push({ items: now.current, paint: back }); if (past.current.length > 60) past.current.shift(); } else if (back) top.paint = { ...back, ...top.paint };
    future.current = []; count(); if (saveRef.current(list, paint) === false) { if (!same) past.current.pop(); count(); decor.set(now.current); setSay('This room has no space for more. Take something out first.'); }
  };
  const undo = () => { travel(past, future); setSay('Undone'); }, redo = () => { travel(future, past); setSay('Done again'); };
  const keys = useRef(null), changed = useRef(save); keys.current = { undo, redo }; changed.current = save;
  useEffect(() => {
    decor.start({
      choose: (id) => { setChosen(id); if (id) requestAnimationFrame(() => top.current?.scrollTo({ top: 0 })); }, over: (it) => overRef.current(it || null), status: () => setBad(decor.failed()), stopped: (why) => setSay(why),
      change: (list, how) => changed.current(list, how),
    });
    setBad(decor.failed()); if (first && decor.has(first)) decor.choose(first);
    const key = (e) => {
      if (e.defaultPrevented || e.target?.closest?.('[role="dialog"], [role="listbox"], textarea, input:not([type="range"]):not([type="color"])')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); keys.current[e.shiftKey ? 'redo' : 'undo'](); } else if (e.key === 'Escape') closeRef.current();
    };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); overRef.current(null); decor.stop(); };
  }, [decor]);

  const tones = useMemo(() => tonesOf(design, theme), [design, theme]), toneKey = JSON.stringify(tones);
  useEffect(() => {
    if (drawn.key !== toneKey) { drawn = { key: toneKey, urls: {}, lent: {} }; setLent({}); }
    if (Object.keys(drawn.urls).length === THUMBS.length) { setThumbs(drawn.urls); return undefined; }
    let stop = null; const mine = drawn;
    const t = setTimeout(() => { try { stop = drawThumbs(tones, (k, url) => { mine.urls = { ...mine.urls, [k]: url }; if (want.current.includes(k) || Object.keys(mine.urls).length % 24 === 0 || Object.keys(mine.urls).length === THUMBS.length) setThumbs(mine.urls); }, THUMBS.filter((k) => !mine.urls[k]), () => want.current); } catch (err) { console.warn('no small pictures', err); } }, 250);
    return () => { clearTimeout(t); stop?.(); };
  }, [toneKey]);

  // furniture lent by other rooms: its pictures are drawn when you look at that kind
  const from = group.startsWith('from:') ? group.slice(5) : '';
  useEffect(() => {
    if (!from) return undefined; const mine = drawn, list = lentBy(from).filter((x) => !mine.lent[`${x.from} ${x.q}`]); if (!list.length) return undefined; let stop = null;
    const t = setTimeout(() => { try { stop = drawLent(decor.lenders, list, (k, url) => { mine.lent = { ...mine.lent, [k]: url }; if (drawn === mine) setLent(mine.lent); }); } catch (err) { console.warn('no small pictures', err); } }, 60);
    return () => { clearTimeout(t); stop?.(); };
  }, [from, toneKey, decor]);

  const whole = useMemo(() => decor.whole(items), [decor, items]), here = whole.filter((x) => !x.off), added = here.filter((x) => !isOwn(x)), own = whole.filter(isOwn);
  const it = here.find((x) => x.i === chosen) || null, P = it && !isOwn(it) ? pieceOf(it.k) : null, made = it?.k === 'plan' ? planPiece(it) : null, put = it && putOf(it);
  const edit = (patch) => decor.edit(it.i, patch, `${Object.keys(patch).join()}:${it.i}`);
  // a colour of the chosen piece: on the piece, in the paint of the room, or both
  const hue = (parts, hex, id) => { const { patch, paint } = recolour(it, parts, hex, skin), how = `hue ${id}:${it.i}`; wet.current = Object.keys(paint).length ? paint : null; if (Object.keys(patch).length) decor.edit(it.i, patch, how); else if (wet.current) save(now.current, how); wet.current = null; };
  const copied = (ids, all = skin) => { const own = Object.entries(all || {}).flatMap(([k, v]) => { const at = k.indexOf('/'), to = ids.get(k.slice(0, at)); return to ? [[to + k.slice(at), v]] : []; }); return own.length ? Object.fromEntries(own) : null; }; // the paint on some pieces, for copies of them
  const add = (what, name, like) => { // like: the piece it is a copy of, paint and all
    if (now.current.filter((x) => !isOwn(x)).length >= MOST) { setSay(`A room holds ${MOST} pieces. Take something out first.`); return; }
    const piece = decor.place({ i: newId(), p: [0, 0, 0], r: 0, s: 1, ...what }); if (theme === 'plan' && what.k === 'plan' && putOf(piece) === 'stand' && !planPiece(piece).back) piece.r = Math.round((Math.round((piece.r || 0) / (Math.PI / 2)) * Math.PI) / 2 * 1000) / 1000; wet.current = like ? copied(new Map([[like, piece.i]])) : null; decor.add(piece); wet.current = null; if (decor.has(piece.i)) setSay(`Added ${name || nameOf(piece)}. Drag it, or use the arrow keys to move it.`);
  };
  const hang = async (list) => {
    if (picker !== 'add') { const a = list[0], id = picker; if (a) decor.edit(id, { src: a.url, ar: Math.round((await ratio(a)) * 1000) / 1000, n: a.name, ...(a.map_id ? { o: `m:${a.map_id}` } : {}) }, `src:${id}`); return; }
    for (const a of list) add({ k: 'picture', src: a.url, ar: Math.round((await ratio(a)) * 1000) / 1000, n: a.name || undefined, ...(a.map_id ? { o: `m:${a.map_id}` } : {}), f: { ship: 'glow', ancient: 'pinned', tower: 'gold', sea: 'gold', genie: 'gold', garden: 'wood', eden: 'gold', ice: 'glow', temple: 'gold', desert: 'gold', cathedral: 'gold', hoard: 'gold', train: 'gold', clockwork: 'gold', treehouse: 'pinned', mushroom: 'pinned' }[theme] || 'wood' }, a.name || 'the picture');
  };
  const addModel = (a) => add({ k: 'model', m: a.id, src: a.file_uri, fmt: a.format, n: a.name });
  const upload = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    if (f.size > BIGGEST * 1048576) { setSay(`${f.name} is ${Math.round(f.size / 1048576)} MB. Models up to ${BIGGEST} MB work here, so the room stays smooth.`); return; }
    setBusy(true); setSay(`Uploading ${f.name}…`);
    try { const a = await uploadCharacterModel(f); await reloadModels(); addModel(a); } catch (err) { console.error(err); setSay(err?.message?.startsWith('Use a') ? err.message : 'That model could not be uploaded. Please try again.'); }
    setBusy(false);
  };
  const addPlan = (key, label) => { const [w, d] = planSize(key); add({ k: 'plan', q: key, w, d }, label.toLowerCase()); };
  const kinds = useMemo(() => [...SECTIONS, { key: 'models', label: 'Your 3D models', icon: 'Box', team: 'Yours', note: 'Models you upload are kept here, ready for any room. A single .glb file works best.', parts: [['', models.map((a) => ({ id: `model:${a.id}`, label: a.name || 'Model', words: 'model 3d', act: 'model', a, icon: Box }))]] }], [models]);
  const take = (x) => ({ plan: () => addPlan(x.id, x.label), small: () => add({ k: x.k }), case: () => add({ k: 'case', st: x.st }, `the ${x.label.toLowerCase()}`), map: () => add({ k: MAP_TABLE, ...x.how }, `the ${x.label.toLowerCase()}`), room: () => add({ k: 'room', from: x.x.from, q: x.x.q }, x.x.name), model: () => addModel(x.a) })[x.act]();
  const pictureOf = (x) => { const url = x.pic ? thumbs[x.pic] : lent[x.id], I = x.icon; return <span className="flex h-[4.5rem] w-[4.5rem] items-center justify-center">{url ? <img src={url} alt="" className="h-full w-full" /> : I ? <I className="h-7 w-7 opacity-60" /> : null}</span>; };

  const colour = (k, label, base) => (
    <label key={k} className="flex items-center justify-between gap-2">{label}
      <span className="flex items-center gap-1.5">{it[k] ? <button type="button" className="underline opacity-80 hover:opacity-100" onClick={() => edit({ [k]: undefined })}>Match room</button> : <span className="opacity-60">matches room</span>}
        <input type="color" value={it[k] || base || '#b8aa98'} onChange={(e) => edit({ [k]: e.target.value })} className="h-7 w-12 cursor-pointer rounded border border-white/20 bg-transparent" /></span>
    </label>
  );
  const slide = (label, value, min, max, step, onChange, text) => (
    <label className="block"><span className="flex justify-between"><span>{label}</span><span className="opacity-70">{text}</span></span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-0.5 w-full" /></label>
  );
  const colours = it && <PieceColours key={`hues:${it.i}`} decor={decor} it={it} skin={skin} stir={bad} onHue={hue} />;
  const frameTone = it?.k === 'picture' && { gold: tones.gold, thin: tones.metal, glow: tones.glow, pinned: tones.accent }[it.f];

  return (
    <section aria-label="Decorate this room" className={EDIT_DOCK} style={style}>
      <EditHead steps={steps} undo={undo} redo={redo} onClose={onClose} />
      <p aria-live="polite" className={say ? 'px-3 pb-2 opacity-90' : 'sr-only'}>{say}</p>
      <div ref={top} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
        {it && (
          <div className="space-y-2.5 rounded-lg border border-amber-300/50 p-2.5">
            <div className="flex items-center gap-1"><h3 className="min-w-0 flex-1 truncate font-bold">{nameOf(it)}</h3><button className="rounded px-1.5 py-1 hover:bg-white/10" onClick={() => decor.choose(null)}>Done</button></div>
            {bad[it.i] && <p className="rounded bg-red-950/70 p-2">{bad[it.i]}</p>}
            <div className="grid grid-cols-6 gap-1" role="group" aria-label="Move and turn">
              {[[ArrowLeft, 'Move left', -0.1, 0], [ArrowRight, 'Move right', 0.1, 0], [ArrowUp, put === 'wall' ? 'Move up' : 'Move away', 0, 0.1], [ArrowDown, put === 'wall' ? 'Move down' : 'Move closer', 0, -0.1]].map(([I, l, x, y]) => <button key={l} className={small} title={l} aria-label={l} onClick={() => decor.nudge(it.i, x, y)}><I className="h-3.5 w-3.5" /></button>)}
              {put !== 'wall' && [[RotateCcw, 'Turn left', 0.2618], [RotateCw, 'Turn right', -0.2618]].map(([I, l, r]) => <button key={l} className={small} title={l} aria-label={l} onClick={() => edit({ r: Math.round(((it.r || 0) + r) * 1000) / 1000 })}><I className="h-3.5 w-3.5" /></button>)}
            </div>
            {(() => { const L = decor.lamp(it.i); return L && <label className="flex items-center justify-between gap-2">Light on<input type="checkbox" checked={L.on} onChange={(e) => edit(lampPatch(e.target.checked, design))} className="h-4 w-4" /></label>; })()}
            {put !== 'wall' && slide('Turn', deg(it.r), 0, 359, 1, (v) => edit({ r: Math.round((v * Math.PI * 1000) / 180) / 1000 }), `${deg(it.r)}°`)}
            {it.k === 'plan' && canFlip(it.q) && <div className="flex gap-1" role="group" aria-label="Flip">{(it.q === WINDING ? [['x', FlipHorizontal2, 'Climb the other way round']] : [['x', FlipHorizontal2, 'Flip left and right'], ['z', FlipVertical2, 'Flip front and back']]).map(([way, I, l]) => { const to = flipPiece(it, way); return to && <button key={way} type="button" className={`${small} flex-1`} title={`${l} (${way === 'z' && flipPiece(it, 'x') ? 'Shift+F' : 'F'})`} onClick={() => edit(to)}><I className="h-3.5 w-3.5" /> {l}</button>; })}</div>}
            {slide('Size', Math.log2(it.s || 1), -2.5, 2.5, 0.05, (v) => edit({ s: Math.round(2 ** v * 1000) / 1000 }), `${Math.round((it.s || 1) * 100)}%`)}
            {(() => { const T = decor.tallness(it.i); if (!T) return null; const now = Math.min(T.most, T.base * (it.sy || 1)), low = Math.min(T.base, Math.max(0.05, T.base * 0.25)), to = (v) => { const k = Math.round((v / T.base) * 1000) / 1000; edit({ sy: Math.abs(k - 1) < 0.008 ? undefined : k }); }; return <>
              {slide(T.hearth ? (it.q === 'fireplace' ? 'Height of the mantel' : 'Height below the chimney') : 'Height', now, low, T.most, 0.01, to, `${now.toFixed(2)} m`)}
              {T.hearth && slide('Chimney goes up to', Math.min(T.top, it.tp || T.top), Math.min(T.top, now + 0.1), T.top, 0.02, (v) => edit({ tp: v > T.top - 0.03 ? undefined : Math.round(v * 100) / 100 }), it.tp && it.tp < T.top - 0.03 ? `${it.tp.toFixed(2)} m` : 'the top')}
              {(it.sy || it.tp) && <button type="button" className="underline opacity-80 hover:opacity-100" onClick={() => edit({ sy: undefined, tp: undefined })}>Usual height</button>}</>; })()}
            {put === 'wall' && slide(it.on ? 'Height' : 'Height on the wall', it.p[1], 0.2, 5, 0.02, (v) => edit({ p: [it.p[0], v, it.p[2]] }), `${it.p[1].toFixed(1)} m`)}
            {(put === 'stand' || put === 'hang') && slide(put === 'hang' ? 'Lower from the ceiling' : 'Raise', it.h || 0, 0, 3, 0.02, (v) => edit({ h: v || undefined, p: [it.p[0], Math.round((it.p[1] + (put === 'hang' ? -1 : 1) * (v - (it.h || 0))) * 1000) / 1000, it.p[2]] }), `${(it.h || 0).toFixed(1)} m`)}
            {P?.words && <><label className="block">Words{P.words === 'lines' ? <textarea rows={3} value={it.t || ''} maxLength={240} placeholder={P.say || 'Your words'} onChange={(e) => edit({ t: e.target.value })} className={`${field} mt-1`} /> : <input value={it.t || ''} maxLength={60} placeholder={P.say || 'Your words'} onChange={(e) => edit({ t: e.target.value })} className={`${field} mt-1`} />}</label>
              <label className="block">Font<FontSelect value={it.ft || design.font_title} onChange={(v) => { edit({ ft: v }); ensureFont(v).then(() => decor.set(now.current)); }} className="mt-1" /></label></>}
            {it.k === 'picture' && <><label className="block">Frame<select value={it.f || 'wood'} onChange={(e) => edit({ f: e.target.value })} className={`${field} mt-1`}>{FRAMES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <button className={`${small} w-full`} onClick={() => setPicker(it.i)}><ImagePlus className="h-3.5 w-3.5" /> Change picture</button></>}
            {isBanner(it) && <BannerPicture key={`banner:${it.i}`} src={it.src} fit={it.bf} button={small} field={field} onPick={(src) => edit({ src })} onFit={(bf) => edit({ bf })} onRemove={() => edit({ src: undefined, bf: undefined })} />}
            {it.i === 'own:banner' && onBanner && design.banner && <BannerPicture src={design.banner === 'own' ? design.banner_picture : ''} button={small} field={field} onPick={(src) => onBanner({ banner: 'own', banner_picture: src })} />}
            {it.k === 'label' && <LabelFields it={it} tones={tones} edit={edit} className={field} />}
            {it.q === WINDING && it.k === 'plan' && <StairFields item={it} onChange={edit} fieldClass={small} />}
            {isStage(it) && <StageFields item={it} onChange={edit} fieldClass={small} />}
            {it.k === 'plan' && isThemed(it.q) && <StairMakeFields kind={it.q} fl={it.fl} sm={it.sm} onChange={edit} fieldClass={field} />}
            {it.k === 'plan' && hasRail(it.q, it.ra) && <StairRailFields dark bare={bareRail(it.q)} down={['down', 'both'].includes(it.to)} stage={isStage(it)} value={it.rl} onChange={(rl) => edit({ rl })} />}
            {it.k === 'picture' && it.f !== 'plain' && colour('c', it.f === 'glow' ? 'Light colour' : it.f === 'pinned' ? 'Pin colour' : 'Frame colour', frameTone || tones.wood)}
            {made && <>
              {theme === 'plan' && <label className="block">Label on the floorplan<input value={it.n || ''} maxLength={60} placeholder={made.name} onChange={(e) => edit({ n: e.target.value })} className={`${field} mt-1`} /></label>}
              {it.q !== WINDING && [['w', 'Width'], ['d', 'Depth']].map(([k, l]) => <React.Fragment key={k}>{slide(l, it[k], 0.3, isStage(it) ? 14 : 8, 0.05, (v) => edit({ [k]: v }), `${(it[k] * (it.s || 1)).toFixed(1)} m`)}</React.Fragment>)}
              {!isThemed(it.q) && canMatchFloor(it.q) && <label className="flex items-center justify-between gap-2">Match the room&apos;s floor<input type="checkbox" checked={!!it.fl} onChange={(e) => edit({ fl: e.target.checked ? 1 : undefined })} className="h-4 w-4" /></label>}
              {made.link && <label className="block">Goes<select value={it.to || (it.q === 'trapdoor' ? 'down' : 'up')} onChange={(e) => edit({ to: e.target.value })} className={`${field} mt-1`}><option value="up">Up</option><option value="down">Down</option>{it.q !== 'trapdoor' && <option value="both">Up and down</option>}</select></label>}
            </>}
            {it.k !== MAP_TABLE && colours}
            {it.k === 'model' && <label className="flex items-center justify-between gap-2">Tint<span className="flex items-center gap-1.5">{it.c ? <button type="button" className="underline opacity-80" onClick={() => edit({ c: undefined })}>Own colours</button> : <span className="opacity-60">own colours</span>}<input type="color" value={it.c || '#ffffff'} onChange={(e) => edit({ c: e.target.value })} className="h-7 w-12 cursor-pointer rounded border border-white/20 bg-transparent" /></span></label>}
            {it.k === 'case' && <CaseEditor it={it} edit={edit} docs={docs} tones={tones} colour={colour} />}
            {it.k === MAP_TABLE && <MapTableEditor key={it.i} it={it} edit={edit} tones={tones} colour={colour} slide={slide} design={design} redraw={() => decor.set(now.current)} />}{it.k === MAP_TABLE && colours}
            {it.k !== 'case' && it.k !== MAP_TABLE && !isStage(it) && <PieceLink key={it.i} item={it} decor={decor} sections={sections} docs={docs} onChange={(o) => edit({ o })} className={field} />}
            {decor.canShelve(it.i) && <button className={`${small} w-full`} onClick={() => setSay(decor.toShelf(it.i) ? `${nameOf(it)} is on the documents shelf. The books make room for it.` : 'There is no free spot on the documents shelf.')}><Library className="h-3.5 w-3.5" /> Put on the documents shelf</button>}
            {isOwn(it) && decor.changed(it) && <button className={`${small} w-full`} onClick={() => { decor.back(it.i); setSay(`${nameOf(it)} is back as it was.`); }}><Undo2 className="h-3.5 w-3.5" /> Put back as it was</button>}
            <button className={`${small} w-full`} onClick={() => onPaint(it.i)}><Paintbrush className="h-3.5 w-3.5" /> Paint its parts</button>
            <div className="grid grid-cols-2 gap-1.5">
              <button className={small} onClick={() => { const { i, p, h, put: _p, back: _b, ...rest } = it; add(isOwn(it) ? { k: 'room', from: `${theme}/${design.look}`, q: it.i.slice(4), ...(it.s !== 1 ? { s: it.s } : {}), ...(it.sy ? { sy: it.sy } : {}), ...(it.o !== undefined ? { o: it.o } : {}) } : rest, nameOf(it), it.i); }}><Copy className="h-3.5 w-3.5" /> Another one</button>
              <button className={small} onClick={() => { const n = nameOf(it); decor.remove(it.i); setSay(`${n} taken out. Undo brings it back.`); }}><Trash2 className="h-3.5 w-3.5" /> Take out</button>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-white/5 p-1">
          {[['add', 'Add'], ['room', `In this room (${here.length})`]].map(([k, l]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)} className={`rounded-md py-1.5 ${tab === k ? 'bg-white/20 font-bold' : 'hover:bg-white/10'}`}>{l}</button>)}
        </div>
        {tab === 'room' ? (
          <>
            {!added.length && <p className="opacity-80">Nothing added yet. Choose a piece from Add and it appears in front of you.</p>}
            {!added.length && others.map((o) => <button key={o.label} className={`${small} w-full`} onClick={() => { const ids = new Map(o.items.map((x) => [x.i, newId()])), list = decor.settle([...o.items.map(({ on, ...x }) => ({ ...x, i: ids.get(x.i), ...(ids.has(on) ? { on: ids.get(on) } : {}) })), ...now.current.filter(isOwn)]), paint = copied(ids, o.skin), step = { items: now.current, paint: paintBack(coat.current, paint) }; if (saveRef.current(list, paint) === false) { decor.set(now.current); setSay('This room has no space for all of that.'); return; } past.current.push(step); future.current = []; count(); setSay(`Brought over ${o.items.length} ${o.items.length === 1 ? 'piece' : 'pieces'}.`); }}><Copy className="h-3.5 w-3.5 shrink-0" /> Bring over the decor from {o.label}</button>)}
            <ul className="space-y-1">{added.map((x) => <li key={x.i}><button aria-pressed={x.i === chosen} onClick={() => decor.choose(x.i)} className={`flex w-full items-center gap-2 rounded-md p-1 text-left hover:bg-white/10 ${x.i === chosen ? 'bg-white/15' : ''}`}>
              {x.k === 'picture' ? <img src={x.src} alt="" className="h-9 w-9 rounded object-cover" /> : thumbs[thumbOf(x)] || lent[thumbOf(x)] ? <img src={thumbs[thumbOf(x)] || lent[thumbOf(x)]} alt="" className="h-9 w-9" /> : <span className="flex h-9 w-9 items-center justify-center">{x.k === MAP_TABLE ? <MapIcon className="h-5 w-5 opacity-70" /> : x.k === 'room' ? <Armchair className="h-5 w-5 opacity-70" /> : <Box className="h-5 w-5 opacity-70" />}</span>}
              <span className="min-w-0 flex-1 truncate">{nameOf(x)}{x.t ? `: ${x.t}` : ''}</span>{bad[x.i] && <span className="text-red-300">not loaded</span>}</button></li>)}</ul>
            {own.length > 0 && <div><h3 className="mb-1 font-bold opacity-80">Came with the room</h3>
              <ul className="space-y-0.5">{own.map((x) => <li key={x.i} className={`flex items-center gap-1 rounded-md hover:bg-white/10 ${x.i === chosen ? 'bg-white/15' : ''}`}>
                <button disabled={!!x.off} aria-pressed={x.i === chosen} onClick={() => decor.choose(x.i)} className="flex min-w-0 flex-1 items-center gap-2 p-1.5 text-left disabled:opacity-50"><Armchair className="h-4 w-4 shrink-0 opacity-70" /><span className="min-w-0 flex-1 truncate">{nameOf(x)}</span></button>
                {x.off ? <button className="rounded px-1.5 py-1 underline hover:bg-white/10" onClick={() => { decor.back(x.i); setSay(`${nameOf(x)} is back.`); }}>Bring back</button> : decor.changed(x) && <span className="pr-2 opacity-60">changed</span>}</li>)}</ul>
              {own.some((x) => x.off || decor.changed(x)) && <button className={`${small} mt-1.5 w-full`} onClick={() => { decor.backAll(); setSay('The room’s own furniture is back as it was.'); }}><Undo2 className="h-3.5 w-3.5" /> Put all of it back as it was</button>}</div>}
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              <button className={small} onClick={() => setPicker('add')}><ImagePlus className="h-3.5 w-3.5" /> Hang pictures</button>
              <button className={small} disabled={busy} onClick={() => file.current?.click()} title="A .glb, .gltf, .obj, .fbx or .stl file">{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />} Upload 3D model</button>
              <input ref={file} type="file" accept={MODEL_ACCEPT} onChange={upload} className="hidden" aria-label="Upload a 3D model" />
            </div>
            <Catalogue dark name="kinds" sections={kinds} picks={picks} onPick={take} picture={pictureOf} placeholder="Search furniture and decor…" onSection={setGroup}
              onShown={(ids) => { const on = new Set(ids); want.current = SECTIONS.flatMap((q) => q.parts.flatMap(([, l]) => l.filter((x) => x.pic && on.has(x.id)).map((x) => x.pic))); if (drawn.urls !== thumbs) setThumbs(drawn.urls); }} />
          </>
        )}
        <details className="border-t border-white/15 pt-2 opacity-90"><summary className="cursor-pointer">Keys</summary>
          <p className="mt-1 leading-relaxed">Click furniture to choose it, then drag it; scroll while you drag to turn it (Shift for small steps). With a piece chosen: arrow keys move it (Shift for bigger steps), Q and E turn it, F flips stairs (Shift+F front to back), + and − change its size, Delete takes it out, Esc lets go of it. W A S D still walks. Ctrl or ⌘ Z undoes.</p></details>
      </div>
      <ImagePickerDialog open={!!picker} onClose={() => setPicker(null)} onPick={hang} />
    </section>
  );
}