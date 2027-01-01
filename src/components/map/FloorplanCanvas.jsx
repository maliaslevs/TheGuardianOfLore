import wheelTurn, { isZoom, turnBy, wheelOn } from '@/lib/wheelTurn';
import { breathe, stack } from '@/lib/mapPicture';
import usePlanGround from '@/hooks/usePlanGround';
import PlanGroundPanel from '@/components/map/PlanGroundPanel';
import DoorLinkDialog from '@/components/room/DoorLinkDialog';
import ToolMenu from '@/components/ui/tool-menu';
import { useMarkSpot } from '@/lib/tutorialSpot';
import { askSaveHouse } from '@/lib/saveHouseDialog';
import { addDeck } from '@/lib/shipPlans';
import { CARS, VEHICLES, WAYS, addCar, vehicleOf } from '@/lib/vehicles';
import { canLink, hrefOf, linkOf, OUT, roomLabel, sidesOf } from '@/lib/doorLinks';
import OfficeHere from '@/components/map/OfficeHere';
import useKeyPan from '@/hooks/useKeyPan';
import { highOf, metresOf } from '@/lib/room/planLook';
import { planMiddle } from '@/lib/landscape/planBuilding';
import { highOver, roofOver } from '@/lib/room/sharedRoof';
import { useNavigate } from 'react-router-dom';
import { toast } from '@/components/ui/use-toast';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ClipboardPaste, CopyPlus, Plus, Scissors,
  BoxSelect, MousePointer2, Square, Circle, Copy, Eraser, Building2, Fence, Mountain, Ship, BookOpen, Unlink, Hand, Undo2, Redo2, Trash2, ChevronLeft, Maximize, Eye, Pencil,
  ArrowUpToLine, ArrowDownToLine, MapPin, PenLine, Spline, DoorOpen, Armchair, RotateCw, RotateCcw, CircleDot, ChevronDown, Ruler, View, SlidersHorizontal, FlipHorizontal2, FlipVertical2,
  BookmarkPlus, Waves,
} from 'lucide-react';
import {
  unitIn, parsePlan, planFill, planSheet, planView, serializePlan, clonePlan, drawPlan, renderFloor, resizePlan, refreshFloor, floorsTopDown, blankFloor, floorLabel,
  BUILDING_TYPES, buildingType, isShip, FLOOR_MATERIALS, MAX_SIDE, LINE_STYLES, OUTLINE_COLORS, wallPath, strokeWall, roomWalls,
  newSeed, clearAt, suitTo, bandOf, openingKind, pinBeside, roomFor, wallSamples, wallLength, openingSpan, copyOpening, openingLike, freeSpot, drawOpening, wallWidthPx, roomItems, rotateRoom, sAtT, tAtS, buildingOf, roomGroup, rotateGroup, copyGroup, FENCE_STYLE, setRoomOpen, PLAN_STYLES, renderPlanPreview, growToFit, planLength, PLAN_FULL, wallsAt, addPoint, removePoint,
  floorUnder, ROOF_FORMS, hasRoofForm,
} from '@/lib/floorplan';
import BannerPicture from '@/components/room/BannerPicture';
import { settleDock } from '@/lib/docks';
import { isBanner } from '@/lib/room/decor/bannerCloth';
import { followMounts } from '@/lib/mounts';
import { makeRuler } from '@/lib/rulers';
import StageFields, { tidyStage } from '@/components/room/StageFields';
import { isStage } from '@/lib/room/decor/stages';
import StairFields from '@/components/room/StairFields';
import StairMakeFields from '@/components/room/StairMakeFields';
import StairRailFields from '@/components/room/StairRailFields';
import OpenBelowToggle from '@/components/map/OpenBelowToggle';
import { bareRail, hasRail } from '@/lib/room/decor/stairPieces';
import { WINDING, canFlip, flipStairs, footOf } from '@/lib/stairs';
import { isThemed, stairTheme } from '@/lib/stairTheme';
import { followWalls } from '@/lib/stairsFit';
import { allThrough, bent, changeClear, isThrough, outOfWalls, placeClear, sideOf } from '@/lib/solidWalls';
import { itemDef, realSize, itemName, isLink, linkDirs, canMatchFloor, drawItem, hitItem, layered } from '@/lib/floorplanItems';
import { hueOf, huePatch, huesOf, plainHues } from '@/lib/itemHues';
import usePieceHues from '@/hooks/usePieceHues';
import {
  DEFAULT_WALL_STYLE, nodeMap, nearestOnWall, wallPoints, roomFaceAt, addWall, addRect, addRound, bendThrough,
  deleteWalls, deleteRoomWalls, moveNodes, roomNodeIds, qpt, newId, addCave, addHull, hullSpec,
} from '@/lib/floorplanGeom';
import { confirmDialog, promptDialog } from '@/lib/dialogs';
import { base44 } from '@/api/base44Client';
import { donePlan, keepPlan, keptPlan, newestPlan, saveWait } from '@/hooks/usePlanSaver';
import { useSaver } from '@/lib/saveHub';
import PoolPanel from '@/components/map/PoolPanel';
import { usePoolTool } from '@/components/map/poolTool';
import RoadCurve from '@/components/map/RoadCurve';
import { POOL_KINDS, movePool, poolAt, poolsIn } from '@/lib/pools';
import { markSent, stillThere, mergePlans, usePlanFeed } from '@/lib/planFeed';
import { withTemplate } from '@/lib/loreTemplates';
import { createLocationCard } from '@/lib/locationCards';
import PinCardChooser from '@/components/map/PinCardChooser';
import OpeningIcon from '@/components/map/OpeningIcon';
import OpeningPanel from '@/components/map/OpeningPanel';
import WallLook from '@/components/map/WallLook';
import FencePicker from '@/components/map/FencePicker';
import { fenceOwn, isFence } from '@/lib/fences';

import Catalogue from '@/components/map/Catalogue';
import usePicks from '@/hooks/usePicks';
import useCopied from '@/hooks/useCopied';
import { copiedName, getCopied, packOpening, packThings, paintAs, paintOf, pasteKey, putDown, setCopied, unpackOpening, unpackThings } from '@/lib/pasteboard';
import usePictures from '@/hooks/usePictures';
import { OBJECTS, OBJECT_SECTIONS, OPENINGS, OPENING_SECTIONS } from '@/lib/catalogue';
import useModelShelf from '@/hooks/useModelShelf';
import { openId, shelve } from '@/lib/models/shelf';
import { STYLES } from '@/lib/kinds';

const PlanOuter = React.lazy(() => import('@/components/map/PlanOuter'));

const MAX_UNDO = 60, NEAREST_OUT = 0.05; // px a square, zoomed all the way out
const muted = { color: 'hsl(var(--muted-foreground))' };
const fg = { color: 'hsl(var(--foreground))' };
const border = { borderColor: 'hsl(var(--border))' };
const on = { background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' };
const BLUE = '#3f8fef';
const FLOOR_COLORS = ['#c99c66', '#8a5a32', '#4a3424', '#cbc4b5', '#6f6a63', '#ece8e1', '#1f2426', '#9a4a42', '#2f4a7a', '#4f7f8f', '#2f6b3a', '#6d3f99', '#b7841c'];
const ITEM_COLORS = ['#a8743f', '#6e4a28', '#c99a5e', '#8b3a3a', '#1f4e79', '#2f6b3a', '#6d3f99', '#c9a227', '#a39d92', '#7a7f87', '#efe7d6', '#2d2722'];

// A furniture item drawn small, for the picker.
function ItemIcon({ kind, size = 36 }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = size * dpr; cv.height = size * dpr;
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const def = itemDef(kind);
    const c = (size - 6) / Math.max(def.w, def.h);
    drawItem(ctx, { kind, x: size / 2 / c, y: size / 2 / c }, c);
  }, [kind, size]);
  return <canvas ref={ref} style={{ width: size, height: size }} />;
}

const TOOLS = [
  { k: 'select', label: 'Select', icon: MousePointer2, key: 'v', hint: 'Click a room or wall to select it. Drag a corner to reshape, a wall or room to move it, or a selected wall’s middle dot to bend it (double-click the dot to straighten). Double-click a wall to add a point there; click a point and press Delete to take it out. Double-click a room for its whole building. Double-click a faint room from the floor below or above to copy it here, with everything in it.' },
  { k: 'wall', label: 'Wall', icon: PenLine, key: 'w', hint: 'Click where a wall starts, then where it ends (on the grid; press and drag to place an end off it). Start the next wall on the end of the last to join them: three or more walls that close a loop make a room. Circle: press at the centre and drag out.' },
  { k: 'room', label: 'Room', icon: Square, key: 'r', hint: 'Drag to draw a whole room: a rectangle or oval from corner to corner, or a circle from its centre out; Cave draws a natural chamber and Hull a ship. Draw across other rooms to split them. Switch on Fenced for open-air yards, gardens and courtyards.' },
  { k: 'door', label: 'Doors', icon: DoorOpen, key: 'd', hint: 'Pick a door or window in the list beside this, then click a wall to put it there. Drag one along its wall to move it.' },
  { k: 'object', label: 'Objects', icon: Armchair, key: 'o', hint: 'Pick furniture, stairs or anything else in the list beside this, then click to place it. Drag to move, and scroll while dragging to turn it; [ and ] turn the selected object, and F flips stairs. Things stop at the walls: hold Alt to put one through a wall.' },
  { k: 'pool', label: 'Water', icon: Waves, key: 'p', hint: 'Click from point to point round a pool, then click the first point again (or double-click, or press Enter) to close it; or drag out a rectangle or an oval. Click a pool to choose it: drag its points to reshape it, a “+” to add one, or the water to move it. Hold Alt to place points off the grid. Its curves, depth, tiles, edge and water are in the panel on the right.' },
  { k: 'erase', label: 'Erase', icon: Eraser, key: 'e', hint: 'Click a wall to remove it (rooms on both sides join), or drag a box to remove every wall inside it. To remove a whole room, select it and press Delete.' },
  { k: 'ruler', label: 'Ruler', icon: Ruler, key: 'm', hint: 'Click to measure from point to point (each click adds a leg; double-click or Enter to finish), or drag for a single line. It snaps to corners, walls and the grid; hold Alt to measure freely. Rulers stay on the plan until you delete them with the cross beside them.' },
  { k: 'place', label: 'Place', icon: MapPin, key: 'g', hint: 'Drag to move the whole building over the land it stands on, along a road, a shore or a canal. Arrow keys move it a little, with Shift further; [ and ] turn it. Its place on the map changes with it.' },
  { k: 'pan', label: 'Pan', icon: Hand, key: 'h', hint: 'Drag to move around (or hold Space, or drag with the middle button). Scroll to zoom.' },
];

// How a line looks, for the style pickers.
function LineSample({ style, w = 56 }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = w * dpr; cv.height = 14 * dpr;
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#efe6d2'; ctx.fillRect(0, 0, w, 14);
    const p = new Path2D(); p.moveTo(6, 7); p.lineTo(w - 6, 7);
    if (style.dash === 'none') { ctx.fillStyle = '#6b7280'; ctx.font = '9px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('none', w / 2, 7); return; }
    strokeWall(ctx, p, style, 12, true);
  }, [style.color, style.dash, style.width, w]);
  return <canvas ref={ref} style={{ width: w, height: 14 }} className="rounded-sm" />;
}

// Colour, line style and thickness of walls.
// fence: how the fences among them are made, when it isn't in `value`
function StyleEditor({ value, onLive, onCommit, disabled, fence, at }) {
  const s = { ...DEFAULT_WALL_STYLE, ...value }, fenced = isFence(s) ? s : fence;
  const set = (patch, commit = true) => { onLive(patch); if (commit) onCommit(); };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1">
        {OUTLINE_COLORS.map((col) => (
          <button key={col} disabled={disabled} onClick={() => set({ color: col })} title={col}
            className="h-5 w-5 rounded-full border" style={{ background: col, borderColor: 'hsl(var(--border))', outline: s.color === col ? '2px solid hsl(var(--primary))' : 'none', outlineOffset: 1 }} />
        ))}
        <label className="relative h-5 w-5 cursor-pointer overflow-hidden rounded-full border" style={{ ...border, background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }} title="Any colour">
          <input type="color" disabled={disabled} value={s.color} onChange={(e) => set({ color: e.target.value }, false)} onBlur={onCommit} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {LINE_STYLES.map((l) => (
          <button key={l.key} disabled={disabled} onClick={() => set({ dash: l.key })} title={l.label}
            className="flex flex-col items-center gap-0.5 rounded-md p-1 text-[10px] hover:bg-[hsl(var(--muted))]"
            style={s.dash === l.key ? { outline: '2px solid hsl(var(--primary))' } : {}}>
            <LineSample style={{ ...s, dash: l.key, width: Math.min(s.width, 1.4) }} />
            <span>{l.label}</span>
          </button>
        ))}
      </div>
      {fenced && <div className="rounded-md border p-1.5" style={border}><p className="mb-1 text-xs font-medium" style={muted}>Kind of fence or wall</p><FencePicker value={fenced} at={at} onLive={onLive} onCommit={onCommit} disabled={disabled} /></div>}
      <label className="flex items-center gap-2 text-xs" style={muted}>
        Thickness
        <input type="range" min="0.3" max="3" step="0.1" value={s.width} disabled={disabled}
          onChange={(e) => set({ width: Number(e.target.value) }, false)} onPointerUp={onCommit} onKeyUp={onCommit} className="flex-1" />
        <span className="w-7 tabular-nums">{s.width.toFixed(1)}×</span>
      </label>
    </div>
  );
}

// A button in the toolbar that opens a list to choose from, wide enough to look around in,
// and beside it what was chosen last, to change between them with one click.
//   last: [{ id, label, picture }]
function PickerButton({ title, label, face, last, value, onPick, children }) {
  const [open, setOpen] = useState(false), [shift, setShift] = useState(0), box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const place = () => { const r = box.current?.getBoundingClientRect(); if (r) setShift(Math.min(0, window.innerWidth - 12 - r.left - Math.min(704, window.innerWidth * 0.94))); }, key = (e) => { if (e.key === 'Escape') setOpen(false); };
    place(); window.addEventListener('resize', place); window.addEventListener('keydown', key);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('keydown', key); };
  }, [open]);
  return (
    <div className="relative flex items-center gap-1" ref={box}>
      <button onClick={() => setOpen((o) => !o)} className="flex h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-medium" style={{ background: 'hsl(var(--muted))', ...fg }} title={title} aria-expanded={open}>
        {face}{label}<ChevronDown className="h-3.5 w-3.5" style={muted} />
      </button>
      {last.map((x) => <button key={x.id} onClick={() => onPick(x.id)} aria-pressed={value === x.id} aria-label={x.label} title={`${x.label} (used last)`} className="rounded-md p-0.5 hover:bg-[hsl(var(--muted))] max-lg:hidden" style={value === x.id ? { outline: '2px solid hsl(var(--primary))' } : {}}>{x.picture}</button>)}
      {open && <div className="fixed inset-0 z-40" onPointerDown={() => setOpen(false)} />}
      {open && <div role="dialog" aria-label={title} className="absolute top-full z-50 mt-1 h-[min(34rem,68vh)] w-[min(44rem,94vw)] rounded-lg border p-2 shadow-xl" style={{ ...border, left: shift, background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))' }}>{children(() => setOpen(false))}</div>}
    </div>
  );
}

// The door and window picker in the toolbar.
function DoorPicker({ value, onChange, unitLabel, home }) {
  const picks = usePicks('openings'), { shelf } = useModelShelf(), size = (k) => `${+(unitLabel === 'm' ? k.width : k.width / 0.3048).toFixed(1)} ${unitLabel}`;
  const sections = useMemo(() => shelve(OPENING_SECTIONS, shelf, { idOf: (k) => openId(k.id) }).map((s) => ({ ...s, parts: s.parts.map(([g, l]) => [g, l.map((k) => ({ ...k, sub: size(k) }))]) })), [unitLabel, shelf]);
  const last = picks.used.map((id) => OPENINGS.find((k) => k.id === id)).filter(Boolean).slice(0, 5).map((k) => ({ ...k, picture: <OpeningIcon kind={k.id} w={32} h={32} home={home} /> }));
  return (
    <PickerButton title="Which door or window to put in" label={openingKind(value).label} face={<OpeningIcon kind={value} w={40} h={34} home={home} />} last={last} value={value} onPick={onChange}>
      {(close) => <Catalogue side focus name="kinds" sections={sections} picks={picks} value={value} placeholder="Search doors and windows…" cols="grid-cols-3 sm:grid-cols-4" onEscape={close}
        onPick={(k) => { onChange(k.id); close(); }} picture={(k) => <span className="overflow-hidden rounded"><OpeningIcon kind={k.id} w={92} h={84} home={home} /></span>} />}
    </PickerButton>
  );
}

// The object picker in the toolbar: each as it is in 3D, with how it is drawn on the plan in its corner.
function ObjectPicker({ value, onChange }) {
  const picks = usePicks('things'), { shelf } = useModelShelf(), sections = useMemo(() => shelve(OBJECT_SECTIONS, shelf), [shelf]), [shown, setShown] = useState([]), pictureOf = usePictures(shown);
  const last = picks.used.map((id) => OBJECTS.find((x) => x.id === id)).filter(Boolean).slice(0, 5).map((x) => ({ ...x, picture: <span className="block rounded" style={{ background: '#efe6d2' }}><ItemIcon kind={x.id} size={30} /></span> }));
  return (
    <PickerButton title="Which object to place" label={itemDef(value).label} face={<span className="rounded" style={{ background: '#efe6d2' }}><ItemIcon kind={value} size={26} /></span>} last={last} value={value} onPick={onChange}>
      {(close) => <Catalogue side focus name="kinds" styles={STYLES} sections={sections} picks={picks} value={value} placeholder="Search furniture, stairs and everything else…" cols="grid-cols-3 sm:grid-cols-5" onShown={setShown} onEscape={close}
        onPick={(x) => { onChange(x.id); close(); }} picture={(x) => { const url = pictureOf(x.id); return (
          <span className="relative block h-16 w-full rounded" style={{ background: '#d9d2c2' }}>{url ? <><img src={url} alt="" className="mx-auto h-16 w-16 object-contain" /><span className="absolute bottom-0.5 left-0.5 rounded-sm" style={{ background: '#efe6d2' }}><ItemIcon kind={x.id} size={20} /></span></> : <span className="flex h-16 items-center justify-center"><ItemIcon kind={x.id} size={44} /></span>}</span>); }} />}
    </PickerButton>
  );
}

// The floorplan editor: walls drawn freely, straight or curved, one floor
// at a time; every area they close in is a room.
// map: the floorplan's WorldMap. onSave(canvas_data). onUpdateMap(patch) for
// other fields. parent: the map it belongs to (for the Back button).
// map: the floorplan's WorldMap. onSave(canvas_data). onUpdateMap(patch) for
// other fields. parent: the map it belongs to (for the Back button).
// onOpenCard(id) opens a lore card; onPreview(mapId, dataUrl) keeps the
// small picture boards show; universeId and continentName fill in new cards.
export default function FloorplanCanvas({ pictureRef = null, map, parent, onSave, onRemote, onUpdateMap, onBack, onOpenCard, onPreview, universeId, world = null, continentName = '', maps = null, pins = null, onPlace = null }) { // maps, pins: all of this planet's · onPlace(pin, patch): it was moved on the map it stands on
  useMarkSpot('floorplan'); const [linking, setLinking] = useState(null); // a door being linked to one somewhere else
  const navigate = useNavigate();
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const planRef = useRef(null);
  const viewRef = useRef({ c: 20, ox: 0, oy: 0 });
  const dragRef = useRef(null), pickedAt = useRef(0); // (when a wall was last selected by clicking it)
  const chainRef = useRef(null);   // wall being drawn: { first, last, end?, pts }
  const mouseRef = useRef(null);   // { p (plan units), snap }
  const histRef = useRef({ list: [], index: -1 });
  const saveTimer = useRef(0);
  const spaceRef = useRef(false);
  const needFit = useRef(true), redrawRef = useRef(null);
  const [, force] = useReducer((n) => n + 1, 0);
  const [floorId, setFloorId] = useState(null);
  // Its floors as a picture (see mapPicture)
  useEffect(() => {
    if (!pictureRef) return undefined;
    const own = { floors: planRef.current?.floors.length || 1, make: async ({ dots, floors = 'all' }) => { const p = planRef.current, list = floors === 'all' ? [...p.floors].sort((a, b) => b.level - a.level) : [p.floors.find((f) => f.id === floorId) || p.floors[0]], out = []; for (const f of list) { out.push({ name: f.name || 'Floor', canvas: renderFloor(p, f, dots) }); await breathe(); } return stack(out); } };
    pictureRef.current = own; return () => { if (pictureRef.current === own) pictureRef.current = null; };
  });
  const [tool, setToolState] = useState('select');
  const [midPick, setMidPick] = useState(false); // each click on a wall puts a point halfway between its two ends
  const [wallMode, setWallMode] = useState('straight'); // straight | curved | circle
  const curved = wallMode === 'curved';
  const [shape, setShape] = useState('rect'); // rect | round | circle | cave | hull
  const [fenced, setFenced] = useState(false); // new rooms as fenced open-air yards
  const [openKind, setOpenKind] = useState('door'), mouthSeed = useRef(newSeed()); // (which cave mouth comes next)
  const [itemKind, setItemKind] = useState('table');
  const [stamp, setStamp] = useState(null); // a copied object, placed wherever you click until Esc
  const [openCopy, setOpenCopy] = useState(null); // a copied door or window, put in the walls you click until Esc: see copyOpening · back: the tool it was copied with
  // Stairs, the other way round. way: 'x' left and right, 'y' top and bottom · either: the other of the two when this one would change nothing
  const flipItem = (way, either = false) => {
    const it = curFloor()?.items?.find((x) => x.id === sel?.id); if (!it || !canFlip(it.kind)) return; const to = flipStairs(it, way) || (either && flipStairs(it, way === 'x' ? 'y' : 'x')); if (!to) return;
    change((p, fl) => { const me = fl.items.find((x) => x.id === it.id); Object.assign(me, (me.kind === WINDING && followWalls(fl, type.key, metresOf(p), { ...me, ...to }, footOf(me))) || changeClear(fl, me, { ...me, ...to }).it); }, { tidy: false });
  };
  const pasteable = useCopied(), stampPaint = useRef(null); // the paint on the parts of the copied object
  const lookAround = (fl, it) => { const f = fl._faces && roomFaceAt(fl._faces, [it.x, it.y]); return f ? fl.rooms.find((r) => r.id === f.roomId) : null; }, paintOn = (it) => paintOf(lookAround(curFloor(), it)?.look?.skin?.plan, it.id);
  const putPaint = (fl, it, paint) => { const r = paint && lookAround(fl, it); if (r) r.look = { ...r.look, skin: { ...r.look?.skin, plan: { ...r.look?.skin?.plan, ...paintAs(paint, it.id) } } }; };
  const copyItem = (it) => { if (!it) return; const { id: _id, lore_id: _lo, ...rest } = it; stampPaint.current = paintOn(it); setStamp(rest); setOpenCopy(null); setToolState('object'); chainRef.current = null; toast({ title: `Copied ${itemName(it).toLowerCase()}`, description: 'Click where the copy should go. Keep clicking for more; Esc to stop.' }); };
  const [itemPart, setItemPart] = useState('main'); // the part of the selected object being coloured
  const [multiPart, setMultiPart] = useState('main'); // the same, for several selected objects
  const [snapOn, setSnapOn] = useState(true);
  const [sel, setSel] = useState(null); // { kind: 'room' | 'wall' | 'item' | 'building', id } | { kind: 'opening', wall, id } | { kind: 'multi', rooms, walls, items }
  const [several, setSeveral] = useState(null); // choosing several things with plain clicks: null | 'buildings' | 'rooms'
  const [editing, setEditing] = useState(true);
  const [showBelow, setShowBelow] = useState(true);
  const [showAbove, setShowAbove] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  // The ruler: { pts: [[x, y]…], live: [x, y] | null, done }, in squares. In View mode it's a toggle.
  const rulerRef = useRef(null), crossRef = useRef([]); // crossRef: where each finished one's delete button is
  const [viewRuler, setViewRuler] = useState(false);
  const [newStyle, setNewStyle] = useState(DEFAULT_WALL_STYLE);
  const [caveWalls, setCaveWalls] = useState(false); // the wall tool draws rough rock, like a cave room's
  const yardStyle = { ...newStyle, ...FENCE_STYLE, color: fenceOwn(newStyle) || FENCE_STYLE.color }; // round a fenced room
  const wallStyle = tool === 'wall' && caveWalls ? { ...newStyle, dash: 'rough', color: newStyle.color === DEFAULT_WALL_STYLE.color ? '#3b3530' : newStyle.color } : newStyle;
  const type = buildingType(map.building_type);
  useEffect(() => { // made into a dock, or no longer one: its decks have edges of their own
    const p = planRef.current, dock = map.building_type === 'dock'; if (!p || !p.floors.some((f) => !!f.dock !== (dock && f.level <= 0))) return; p.floors.forEach((f) => { if (dock && f.level <= 0) f.dock = true; else delete f.dock; refreshFloor(f, type.floor, false); }); force();
  }, [map.building_type]); // eslint-disable-line react-hooks/exhaustive-deps

  const plan = planRef.current;
  const floor = plan?.floors.find((f) => f.id === floorId) || plan?.floors[0];
  const curFloor = () => { const p = planRef.current; return p?.floors.find((f) => f.id === floorId) || p?.floors[0]; };

  // ── saving and undo ──
  // Saves go out one at a time, in order (so an older save can never land
  // after a newer one), each carrying the plan as it was when it was made.
  // A save that fails is tried again a few seconds later unless a newer one
  // has gone out by then.
  const queueRef = useRef(Promise.resolve());
  const pendingRef = useRef(0);
  const retryRef = useRef(0);
  const saveFailed = useRef(false);
  const [saveState, setSaveState] = useState('saved'); // saved | saving | error
  const sendSave = (data, saveFn) => {
    const id = map.id; pendingRef.current++;
    setSaveState('saving');
    clearTimeout(retryRef.current);
    const mine = Symbol('save');
    lastSentRef.current = mine; markSent(map.id, data, knownRef.current); keepPlan(map.id, data, knownRef.current); // (kept on this device until the server has it)
    queueRef.current = queueRef.current.then(async () => {
      if (id === openRef.current && lastSentRef.current && lastSentRef.current !== mine) { pendingRef.current--; return; } // (a newer one waits behind it and has everything this one has)
      let ok = false;
      try { ok = (await saveFn(data)) !== false; } catch { ok = false; }
      pendingRef.current--;
      if (ok) donePlan(id, data);
      if (id !== openRef.current) return; // (another map is open by now)
      saveFailed.current = !ok;
      if (ok) { knownRef.current = data; if (!pendingRef.current) setSaveState('saved'); return; }
      setSaveState('error');
      retryRef.current = setTimeout(() => { if (lastSentRef.current === mine) sendSave(data, saveFn); }, 4000);
    });
  };
  const fillRef = useRef({ at: null, part: 0 }); // how full the plan is, worked out once for each change
  const lastSentRef = useRef(null);
  const knownRef = useRef(''); // the plan as the server last had it
  const openRef = useRef(map.id);
  const flush = useCallback(() => {
    if (!saveTimer.current) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = 0;
    if (planRef.current) sendSave(serializePlan(planRef.current), onSave);
  }, [onSave]);
  useSaver({ busy: () => !!saveTimer.current || pendingRef.current > 0, failed: () => saveFailed.current, flush: () => { if (saveTimer.current) flush(); else if (saveFailed.current && !pendingRef.current && planRef.current) sendSave(serializePlan(planRef.current), onSave); } });
  // Into a room in 3D, once everything drawn here has been saved.
  const [entering, setEntering] = useState(false);
  const enterRoom = async (r) => {
    if (entering || !map.world_id) return;
    setEntering(true); flush(); await queueRef.current;
    if (pendingRef.current || saveFailed.current) { setEntering(false); toast({ title: 'The floorplan isn’t saved yet', description: 'It is being sent again. Please try once more in a moment.' }); return; }
    navigate(`/world/${map.world_id}/room/${map.id}?floor=${curFloor().id}&room=${r.id}`);
  };
  const scheduleSave = () => {
    ground.settle();
    clearTimeout(saveTimer.current);
    setSaveState('saving');
    saveTimer.current = setTimeout(() => { saveTimer.current = 0; sendSave(serializePlan(planRef.current), onSave); queueRef.current.then(makePreview); }, saveWait(knownRef.current)); // (the picture after the plan, so it never brings the old one back)
  };
  // Leaving the page (closing the tab, reloading, switching away): save now,
  // and while a save is still on its way, ask before the page goes.
  useEffect(() => {
    const now = () => flush();
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    const beforeUnload = (e) => {
      flush();
      if (pendingRef.current > 0) { e.preventDefault(); e.returnValue = ''; }
    };
    window.addEventListener('pagehide', now);
    window.addEventListener('beforeunload', beforeUnload);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', now);
      window.removeEventListener('beforeunload', beforeUnload);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [flush]);
  // The small picture of the plan that boards show (ground floor).
  const lastPreview = useRef('');
  const makePreview = () => {
    if (!onPreview || !planRef.current) return;
    try {
      // (kept in the map's own record, where a long plan needs the space)
      let url = ''; for (const [side, q] of [[400, 0.75], [400, 0.5], [320, 0.5], [240, 0.5], [160, 0.5]]) { url = renderPlanPreview(planRef.current, side).toDataURL('image/jpeg', q); if (url.length < 14000) break; }
      if (url === lastPreview.current) return;
      lastPreview.current = url;
      onPreview(map.id, url);
    } catch { /* no canvas */ }
  };
  // Lore cards on this planet (for names), and linking one to a room or object.
  const [cards, setCards] = useState(() => new Map());
  const [linkFor, setLinkFor] = useState(null); // { kind: 'room' | 'item', id, title, category }
  const lastLink = useRef(null); // (keeps the chooser's wording while it closes)
  if (linkFor) lastLink.current = linkFor;
  useEffect(() => {
    if (!map.world_id) return;
    base44.entities.LoreEntry.filter({ world_id: map.world_id }, 'title', 1000)
      .then((list) => setCards(new Map(list.map((e) => [e.id, e]))))
      .catch(() => {});
  }, [map.world_id]);
  const remember = () => {
    const h = histRef.current;
    h.list = h.list.slice(0, h.index + 1);
    h.list.push(clonePlan(planRef.current));
    if (h.list.length > MAX_UNDO) h.list.shift();
    h.index = h.list.length - 1; ground.note(h.list[h.index]);
  };
  // Change the plan: fn edits it in place; the walls are tidied, rooms found
  // again, and the change remembered and saved. (fn may give the ids of things it moved.)
  const spunTimer = useRef(null), spunDone = () => { ground.rest(); if (!spunTimer.current) return; clearTimeout(spunTimer.current); spunTimer.current = null; turnFrom.current = null; remember(); }; // a chosen object turned with the wheel: one step to undo, once it rests
  const change = (fn, { tidy = true } = {}) => {
    spunDone();
    const p = planRef.current, before = histRef.current.list[histRef.current.index];
    const moved = fn(p, curFloor()); followMounts(curFloor().items);
    if (!tidy && curFloor().dock) settleDock(curFloor());
    if (tidy) { refreshFloor(curFloor(), type.floor); if (outOfWalls(before?.floors.find((f) => f.id === curFloor().id), curFloor(), moved instanceof Set ? moved : null)) followMounts(curFloor().items); } // (walls drawn or moved: furniture in their way makes room)
    // The sheet grows as the building does; when it grows left or up the
    // drawing moves over, and the view (and any wall being drawn) follows.
    const [sx, sy] = growToFit(p);
    if (sx || sy) {
      const v = viewRef.current;
      v.ox -= sx * v.c; v.oy -= sy * v.c;
      pools.shift(sx, sy); ground.shift(sx, sy);
      const ch = chainRef.current;
      const mv = (q) => (q ? [q[0] + sx, q[1] + sy] : q);
      if (ch) chainRef.current = { ...ch, first: mv(ch.first), last: mv(ch.last), end: mv(ch.end), pts: (ch.pts || []).map(mv) };
    }
    // more than can be saved: taken back at once, so nothing is lost later
    const now = serializePlan(p).length;
    if (now > PLAN_FULL && before && now > serializePlan(before).length) {
      planRef.current = clonePlan(before); chainRef.current = null; setSel(null); if (sx || sy) { viewRef.current.ox += sx * viewRef.current.c; viewRef.current.oy += sy * viewRef.current.c; ground.shift(-sx, -sy); } scheduleSave(); force();
      toast({ title: 'This floorplan is full', description: 'The last change was taken back, because there is no storage left for it. Take something out, or carry on in another floorplan.', variant: 'destructive' });
      return;
    }
    remember();
    scheduleSave();
    force();
  };
  // A change while dragging a slider: shown and saved, remembered on release.
  const live = (fn) => { fn(planRef.current, curFloor()); followMounts(curFloor().items); scheduleSave(); force(); };
  const undoRedo = (step) => {
    spunDone();
    const h = histRef.current;
    const i = h.index + step;
    if (i < 0 || i >= h.list.length) return;
    h.index = i;
    planRef.current = clonePlan(h.list[i]); ground.back(h.list[i]);
    if (!planRef.current.floors.some((f) => f.id === floorId)) setFloorId(planRef.current.floors[0].id);
    chainRef.current = null;
    setSel(null);
    scheduleSave();
    force();
  };

  // A ruler still being drawn is kept when the tool, the floor or the plan changes.
  const measuring = editing ? tool === 'ruler' : viewRuler;
  useEffect(() => () => keepRuler(), [measuring, floorId, map.id]); // (before the plan is saved and put away, below)
  // Load the plan when another map opens (not when our own save comes back).
  useEffect(() => {
    const newest = newestPlan(map); openRef.current = map.id; // (with anything drawn last time that never reached the server)
    planRef.current = parsePlan(newest, map.building_type); knownRef.current = map.canvas_data || ''; clearTimeout(retryRef.current); lastSentRef.current = null; saveFailed.current = false;
    histRef.current = { list: [clonePlan(planRef.current)], index: 0 };
    const ground = planRef.current.floors.find((f) => f.level === 0) || planRef.current.floors[0];
    // back from a room in 3D: that room, on its floor
    const q = new URLSearchParams(window.location.search), was = q.get('map') === map.id && planRef.current.floors.find((f) => f.id === q.get('floor') && f.rooms.some((r) => r.id === q.get('room')));
    setFloorId((was || ground).id);
    setSel(was ? { kind: 'room', id: q.get('room') } : null);
    dragRef.current = null;
    chainRef.current = null;
    needFit.current = true;
    force();
    lastPreview.current = '';
    setSaveState('saved'); if (keptPlan(map.id)) scheduleSave();
    const t = !map.preview_url ? setTimeout(makePreview, 1500) : 0;
    return () => { clearTimeout(t); flush(); };
  }, [map.id]);
  // Changed in one of its rooms in 3D (here or elsewhere): show it, unless something drawn here is still on its way.
  usePlanFeed(map.id, (s) => {
    if (dragRef.current) return false; // once it is let go
    const dirty = saveTimer.current || pendingRef.current || saveFailed.current;
    const p = dirty ? mergePlans(knownRef.current, planRef.current, s, map.building_type) : parsePlan(s, map.building_type); planRef.current = p; knownRef.current = s; remember();
    if (dirty) { clearTimeout(retryRef.current); lastSentRef.current = null; scheduleSave(); } // both changed: neither is lost
    const fl = p.floors.find((f) => f.id === floorId) || p.floors.find((f) => f.level === 0) || p.floors[0];
    setFloorId(fl.id);
    setSel((q) => (fl.id === floorId ? stillThere(q, fl) : null));
    force(); if (!dirty) { ground.again(); onRemote?.(s); } return true;
  });

  // The land it stands on, faintly under the plan, and moving the building over it
  const ground = usePlanGround({ map, maps, pins, world, planRef, type: type.key, onPlace, redraw: () => redrawRef.current?.(), remember: () => remember() });

  const pools = usePoolTool({ floor: () => curFloor(), change: (...a) => change(...a), redraw: () => redraw(), sel, setSel, view: viewRef, step: (p) => whole(p), metres: () => metresOf(planRef.current), newId });
  const setTool = (k) => { if (k === 'place') { if (!ground.pin) return; ground.setShown(true); setSel(null); } chainRef.current = null; pools.cancel(); setStamp(null); setOpenCopy(null); setMidPick(false); setToolState(k); };

  // ── view ──
  const fit = () => {
    const el = wrapRef.current, p = planRef.current;
    if (!el || !p || !el.clientWidth) return;
    needFit.current = false;
    const w = el.clientWidth, h = el.clientHeight;
    const [x0, y0, x1, y1] = planView(p), c = Math.max(NEAREST_OUT, Math.min(60, Math.min((w - 80) / (x1 - x0), (h - 80) / (y1 - y0))));
    viewRef.current = { c, ox: (w - (x0 + x1) * c) / 2, oy: (h - (y0 + y1) * c) / 2 };
    redraw();
  };
  const toPlan = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    const { c, ox, oy } = viewRef.current;
    return [(e.clientX - r.left - ox) / c, (e.clientY - r.top - oy) / c];
  };

  // Snap a point to a wall corner, a wall, or the grid (half squares).
  // Wall and room corners go on the grid (where the lines cross) unless
  // `grid` is false.
  const snap = (p, { skipNode = null, grid = true, walls = true } = {}) => {
    const fl = curFloor();
    const r = 10 / viewRef.current.c;
    let best = null, bd = r;
    for (const n of fl.nodes) {
      if (n.id === skipNode) continue;
      const d = Math.hypot(n.x - p[0], n.y - p[1]);
      if (d < bd) { bd = d; best = { p: [n.x, n.y], node: n.id }; }
    }
    if (best) return best;
    if (walls) {
      const nodes = nodeMap(fl);
      let wb = null, wd = r * 0.8;
      for (const w of fl.walls) {
        if (skipNode && (w.a === skipNode || w.b === skipNode)) continue;
        const near = nearestOnWall(w, nodes, p);
        if (near.d < wd) { wd = near.d; wb = { p: [near.x, near.y], wall: w.id }; }
      }
      if (wb) return wb;
    }
    if (grid) return { p: [Math.round(p[0]), Math.round(p[1])] };
    return { p };
  };
  const hitNode = (p, px = 6) => {
    const r = px / viewRef.current.c;
    let best = null, bd = r;
    for (const n of curFloor().nodes) { const d = Math.hypot(n.x - p[0], n.y - p[1]); if (d < bd) { bd = d; best = n; } }
    return best;
  };
  const hitWall = (p, px = 7) => {
    const fl = curFloor(), nodes = nodeMap(fl);
    const r = px / viewRef.current.c;
    let best = null, bd = r;
    for (const w of fl.walls) { const d = nearestOnWall(w, nodes, p).d; if (d < bd) { bd = d; best = w; } }
    return best;
  };
  const midOf = (w, nodes) => {
    const a = nodes.get(w.a), b = nodes.get(w.b);
    return w.c ? qpt([a.x, a.y], w.c, [b.x, b.y], 0.5) : [(a.x + b.x) / 2, (a.y + b.y) / 2];
  };
  const roomAt = (p) => roomFaceAt(curFloor()._faces, p);
  // The selected room's walls, for the "+" in the middle of each
  const plusWalls = () => { const fl = curFloor(), r = sel?.kind === 'room' && fl.rooms.find((x) => x.id === sel.id), ids = new Set(r?.walls || []); return fl.walls.filter((w) => ids.has(w.id)); };
  const plusAt = (p) => { const nodes = nodeMap(curFloor()); return plusWalls().find((w) => { const [mx, my] = midOf(w, nodes); return Math.hypot(mx - p[0], my - p[1]) * viewRef.current.c < 9; }); };
  // Settings for a room just drawn (at: a point inside it).
  const markRoom = (fl, at, patch) => {
    refreshFloor(fl, type.floor);
    const f = roomFaceAt(fl._faces, at);
    const r = f && fl.rooms.find((x) => x.id === f.roomId);
    if (r) Object.assign(r, patch);
  };
  // A room just drawn as a fenced yard: open air, with a grass floor.
  const markOpen = (fl, at) => markRoom(fl, at, { open: true, floor: 'grass' });
  // The floor below this one (shown faintly), if it is showing.
  // The floors above and below this one that are showing faintly.
  const faintFloors = () => {
    const p = planRef.current, fl = curFloor();
    const sorted = [...p.floors].sort((a, b) => a.level - b.level), i = sorted.indexOf(fl);
    return [showBelow && sorted[i - 1], showAbove && sorted[i + 1]].filter(Boolean);
  };
  // A faint room (from the floor below or above) at a point: { floor, face }.
  const faintRoomAt = (p) => { for (const f of faintFloors()) { const face = roomFaceAt(f._faces, p); if (face) return { floor: f, face }; } return null; };
  // Several things selected at once (Shift-click, or Shift-drag a box).
  const asMulti = (s0) => (s0?.kind === 'multi' ? s0 : {
    kind: 'multi',
    rooms: s0?.kind === 'room' ? [s0.id] : s0?.kind === 'building' ? [...(buildingOf(curFloor(), s0.id)?.roomIds || [])] : [],
    walls: s0?.kind === 'wall' ? [s0.id] : [],
    items: s0?.kind === 'item' ? [s0.id] : [],
  });
  const toggleIn = (m, key, id) => {
    const next = { ...m, [key]: m[key].includes(id) ? m[key].filter((x) => x !== id) : [...m[key], id] };
    return next.rooms.length + next.walls.length + next.items.length ? next : null;
  };
  // Every separate building on this floor.
  const allBuildings = () => { const fl = curFloor(), seen = new Set(), out = []; for (const r of fl.rooms) { if (seen.has(r.id)) continue; const b = buildingOf(fl, r.id); if (!b) continue; b.roomIds.forEach((id) => seen.add(id)); out.push(b); } return out; };
  const filled = (m) => (m.rooms.length + m.walls.length + m.items.length ? m : null);
  const toggleBuilding = (m, roomId) => {
    const b = buildingOf(curFloor(), roomId), ids = [...(b?.roomIds || [roomId])], had = ids.every((id) => m.rooms.includes(id));
    return filled({ ...m, rooms: had ? m.rooms.filter((id) => !ids.includes(id)) : [...new Set([...m.rooms, ...ids])] });
  };
  // Everything a multiple selection takes with it when it moves or is copied.
  const groupOf = (m) => {
    const fl = curFloor(), g = { nodeIds: new Set(), wallIds: new Set(m.walls), roomIds: new Set(m.rooms), itemIds: new Set(m.items), buildings: 0 }, done = new Set();
    for (const id of m.rooms) {
      if (done.has(id)) continue; const b = buildingOf(fl, id), room = fl.rooms.find((x) => x.id === id);
      if (b && [...b.roomIds].every((x) => g.roomIds.has(x))) { b.roomIds.forEach((x) => done.add(x)); b.nodeIds.forEach((x) => g.nodeIds.add(x)); b.wallIds.forEach((x) => g.wallIds.add(x)); b.itemIds.forEach((x) => g.itemIds.add(x)); g.buildings++; continue; }
      if (room) { roomNodeIds(fl, room).forEach((x) => g.nodeIds.add(x)); (room.walls || []).forEach((x) => g.wallIds.add(x)); roomItems(fl, room).forEach((x) => g.itemIds.add(x.id)); }
    }
    for (const w of fl.walls) if (m.walls.includes(w.id)) { g.nodeIds.add(w.a); g.nodeIds.add(w.b); }
    const pts = [...fl.nodes.filter((n) => g.nodeIds.has(n.id)).map((n) => [n.x, n.y]), ...fl.walls.filter((w) => w.c && g.wallIds.has(w.id)).map((w) => w.c), ...(fl.items || []).filter((x) => g.itemIds.has(x.id)).map((x) => [x.x, x.y])], xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    g.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; return g;
  };
  // Is this spot part of the multiple selection?
  const inMulti = (m, p) => {
    const it = hitItemAt(p); if (it && m.items.includes(it.id)) return true; const f = roomAt(p); if (f && m.rooms.includes(f.roomId)) return true;
    const w = hitWall(p); return !!w && (m.walls.includes(w.id) || curFloor().rooms.some((r) => m.rooms.includes(r.id) && r.walls?.includes(w.id)));
  };
  const startGroup = (m, p, click) => { const g = groupOf(m); dragRef.current = { kind: 'move', group: true, click, ids: [...g.nodeIds], items: [...g.itemIds], room: 'group', skip: g.roomIds, mid: [(g.box[0] + g.box[2]) / 2, (g.box[1] + g.box[3]) / 2], start: whole(p), applied: [0, 0], from: p, last: whole(p), moved: false }; };
  // Move whatever is selected by so many squares (the arrow keys).
  const nudge = (dx, dy) => {
    if (sel?.kind === 'pool') { change((pl, fl) => { const q = (fl.pools || []).find((x) => x.id === sel.id); if (q) movePool(q, dx, dy); }, { tidy: false }); return; }
    const m = asMulti(sel); if (!filled(m)) return; const g = groupOf(m);
    if (m.items.length === 1 && !m.rooms.length && !m.walls.length) { change((pl, fl) => { const it = fl.items.find((x) => x.id === m.items[0]); if (!it) return; const at = placeClear(fl, it, it.x + dx, it.y + dy, sideOf(fl, it)); if (at.fits || isThrough(fl, it)) Object.assign(it, { x: at.x, y: at.y }); }, { tidy: false }); return; } // one thing: up to the wall and no further
    change((pl, fl) => { for (const q of poolsIn(fl, g.roomIds)) movePool(q, dx, dy); moveNodes(fl, [...g.nodeIds], dx, dy); for (const it of fl.items || []) if (g.itemIds.has(it.id)) { it.x += dx; it.y += dy; } return g.itemIds; });
  };
  const hitOpening = (p) => hitOpenings(p)[0] || null;
  const hitOpenings = (p) => { // the chosen one first, where windows are over one another
    const fl = curFloor(), nodes = nodeMap(fl), all = [];
    for (const w of fl.walls) {
      if (!w.openings?.length) continue;
      const sm = wallSamples(w, nodes);
      for (const o of w.openings) {
        const sp = openingSpan(o, sm);
        if (Math.hypot(sp.mid[0] - p[0], sp.mid[1] - p[1]) < Math.max(sp.width / 2, 10 / viewRef.current.c)) all.push({ wall: w, o });
      }
    }
    return all.sort((a, b) => (b.o.id === sel?.id) - (a.o.id === sel?.id));
  };
  // Pressing one end of the chosen door or window: drag it to make it wider or narrower.
  const grabOpeningEnd = (p) => {
    if (sel?.kind !== 'opening') return null;
    const fl = curFloor(), w = fl.walls.find((x) => x.id === sel.wall), o = w?.openings?.find((x) => x.id === sel.id); if (!o) return null;
    const sm = wallSamples(w, nodeMap(fl)), sp = openingSpan(o, sm), r = Math.min(9 / viewRef.current.c, Math.max(sp.width * 0.26, 3 / viewRef.current.c)); // (the middle is for moving it)
    const end = [sp.p0, sp.p1].findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < r); if (end < 0) return null;
    return { kind: 'stretch', wall: w.id, id: o.id, fixed: end ? sp.s0 : sp.s1, moved: false };
  };
  // Where a door or window goes on a wall: with snapping on, the middle of a
  // curved wall (on round rooms, one of the eight compass directions), or
  // half-square steps along a straight one.
  const snapOpeningT = (w, t) => {
    if (!snapOn) return t;
    if (w.c) return 0.5;
    const sm = wallSamples(w, nodeMap(curFloor()));
    return tAtS(sm, Math.round(sAtT(sm, t) * 2) / 2);
  };
  // where on the wall one this wide goes, clear of the others there; null when it doesn't fit
  const openingT = (w, p, width, skip, band) => { const nodes = nodeMap(curFloor()), sm = wallSamples(w, nodes), v = freeSpot(w, sm, sAtT(sm, snapOpeningT(w, nearestOnWall(w, nodes, p).t)), width, skip, band); return v === null ? null : tAtS(sm, v); };
  const hitItemAt = (p) => { const items = layered(curFloor().items || []); for (let i = items.length - 1; i >= 0; i--) if (hitItem(items[i], p)) return items[i]; return null; };
  // The grid: objects' centres go in the middle of a square or on a grid
  // crossing (whichever is nearer). Rooms, buildings and walls move in half
  // squares from wherever they are; they don't have to sit on the grid lines.
  const lattice = (p) => {
    const a = [Math.round(p[0]), Math.round(p[1])], b = [Math.floor(p[0]) + 0.5, Math.floor(p[1]) + 0.5];
    return Math.hypot(a[0] - p[0], a[1] - p[1]) <= Math.hypot(b[0] - p[0], b[1] - p[1]) ? a : b;
  };
  const whole = (p) => (snapOn ? [Math.round(p[0] * 2) / 2, Math.round(p[1] * 2) / 2] : p); // half-square steps for moving rooms and walls
  const isInt = (v) => Math.abs(v - Math.round(v)) < 1e-6;
  const isHalf = (v) => Math.abs(v - Math.floor(v) - 0.5) < 1e-6;
  // Smart guides: a point close to the middle of a room (across or down)
  // lines up with it exactly. Returns the point and the guides to show.
  const guidesRef = useRef(null);
  const lastGhost = useRef(null);
  const updItemRef = useRef(() => {}), turnFrom = useRef(null), stuckRef = useRef({}); // turnFrom: a piece as it was when its slider was taken
  const roomMiddles = (skip) => (curFloor()._faces?.rooms || []).filter((f) => (skip instanceof Set ? !skip.has(f.roomId) : f.roomId !== skip)).map((f) => {
    const xs = f.poly.map((q) => q[0]), ys = f.poly.map((q) => q[1]);
    const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    return { roomId: f.roomId, cx: (box[0] + box[2]) / 2, cy: (box[1] + box[3]) / 2, box };
  });
  const nearMiddles = (pt, skip) => {
    const tol = 10 / viewRef.current.c;
    let gx = null, gy = null;
    for (const r of roomMiddles(skip)) {
      const dx = Math.abs(r.cx - pt[0]), dy = Math.abs(r.cy - pt[1]);
      if (dx < tol && (!gx || dx < gx.d)) gx = { d: dx, v: r.cx, r };
      if (dy < tol && (!gy || dy < gy.d)) gy = { d: dy, v: r.cy, r };
    }
    return [gx, gy];
  };
  // An object's centre: on the grid (a square's middle or a crossing), lined
  // up with a room's middle when close to it, still on one of those spots.
  const itemSnap = (raw) => {
    if (!snapOn) return { p: raw, guides: null };
    // Close to a room's centre: exactly on it (wherever it falls on the grid).
    const tol = 12 / viewRef.current.c;
    const centre = roomMiddles(null).map((r) => ({ r, d: Math.hypot(r.cx - raw[0], r.cy - raw[1]) })).filter((x) => x.d < tol).sort((a, b) => a.d - b.d)[0];
    if (centre) {
      const { r } = centre;
      return { p: [r.cx, r.cy], guides: { x: { v: r.cx, r }, y: { v: r.cy, r } } };
    }
    let [gx, gy] = nearMiddles(raw, null);
    const onGrid = (v) => isInt(v) || isHalf(v);
    if (gx && !onGrid(gx.v)) gx = null;
    if (gy && !onGrid(gy.v)) gy = null;
    // a square's middle needs both halves; a crossing needs both whole
    if (gx && gy && isHalf(gx.v) !== isHalf(gy.v)) { if (gx.d <= gy.d) gy = null; else gx = null; }
    if (!gx && !gy) return { p: lattice(raw), guides: null };
    const other = (v, guide) => (isHalf(guide) ? Math.floor(v) + 0.5 : Math.round(v));
    const x = gx ? gx.v : other(raw[0], gy.v);
    const y = gy ? gy.v : other(raw[1], gx.v);
    return { p: [x, y], guides: { x: gx, y: gy } };
  };
  // A room or building moving by `want` from its middle `mid`, lined up
  // with another room's middle when close to it. Returns the move and the guides.
  const roomSnap = (mid, want, skip) => {
    if (!snapOn) return { off: want, guides: null };
    const [gx, gy] = nearMiddles([mid[0] + want[0], mid[1] + want[1]], skip);
    return { off: [gx ? gx.v - mid[0] : want[0], gy ? gy.v - mid[1] : want[1]], guides: gx || gy ? { x: gx, y: gy } : null };
  };
  // The floors next to this one (for stairs).
  const neighbours = () => {
    const p = planRef.current, fl = curFloor();
    const sorted = [...p.floors].sort((a, b) => a.level - b.level);
    const i = sorted.indexOf(fl);
    return { down: sorted[i - 1] || null, up: sorted[i + 1] || null };
  };

  // ── drawing ──
  const draw = useCallback(() => {
    const canvas = canvasRef.current, el = wrapRef.current, p = planRef.current;
    if (!canvas || !el || !p) return;
    const fl = p.floors.find((f) => f.id === floorId) || p.floors[0];
    const dpr = window.devicePixelRatio || 1;
    const w = el.clientWidth, h = el.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const { c, ox, oy } = viewRef.current;
    ctx.setTransform(dpr, 0, 0, dpr, ox * dpr, oy * dpr);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18;
    ctx.fillStyle = '#efe6d2';
    const sh = planSheet(p); ctx.fillRect(sh[0] * c, sh[1] * c, (sh[2] - sh[0]) * c, (sh[3] - sh[1]) * c);
    ctx.restore();
    ground.draw(ctx, c, { much: 0.35, paper: getComputedStyle(el).backgroundColor }); // beyond the sheet
    // The floor below shows faintly, to line up walls and stairs.
    const sorted = [...p.floors].sort((a, b) => a.level - b.level);
    const under = sorted[sorted.indexOf(fl) - 1], over = sorted[sorted.indexOf(fl) + 1];
    const below = showBelow ? under : null, above = showAbove ? over : null;
    // Stairs from the floors above and below that arrive here, unless this floor's own stand in the same place.
    const alone = (it) => !fl.items.some((q) => isLink(q) && Math.hypot(q.x - it.x, q.y - it.y) < 0.8);
    const arrivals = [
      ...(under?.items || []).filter((it) => isLink(it) && linkDirs(it).includes('up')).filter(alone).map((it) => ({ ...it, to: null, dir: 'down', arrivalLabel: `from ${under.name}` })),
      ...(over?.items || []).filter((it) => isLink(it) && linkDirs(it).includes('down')).filter(alone).map((it) => ({ ...it, to: null, dir: 'up', arrivalLabel: `from ${over.name}` })),
    ];
    const bld = sel?.kind === 'building' ? buildingOf(fl, sel.id) : null;
    const multiRooms = sel?.kind === 'multi' ? new Set(sel.rooms) : null;
    drawPlan(ctx, p, fl, c, { type: type.key, grid: showGrid, below, above, arrivals, selectedRoom: sel?.kind === 'room' ? sel.id : null, selectedRooms: bld?.roomIds || multiRooms, guides: editing, ground: (paper) => ground.draw(ctx, c, { paper }) });
    if (editing && tool === 'place') ground.draw(ctx, c, { much: 0.3 }); // over the rooms too, to see what it would cover
    if (bld) {
      const [bx0, by0, bx1, by1] = bld.box;
      ctx.save(); ctx.strokeStyle = BLUE; ctx.lineWidth = 1.5; ctx.setLineDash([7, 4]);
      ctx.strokeRect(bx0 * c - 6, by0 * c - 6, (bx1 - bx0) * c + 12, (by1 - by0) * c + 12);
      ctx.restore();
    }
    // The selected object.
    const selBox = (it) => {
      const def = itemDef(it.kind);
      ctx.save();
      ctx.translate(it.x * c, it.y * c); ctx.rotate(((it.rot || 0) * Math.PI) / 180);
      ctx.strokeStyle = BLUE; ctx.lineWidth = 1.5; ctx.setLineDash([5, 3]);
      const w = (it.w || def.w) * c + 6, h = (it.h || def.h) * c + 6;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    };
    if (sel?.kind === 'item') { const it = (fl.items || []).find((x) => x.id === sel.id); if (it) selBox(it); }
    if (sel?.kind === 'multi') {
      for (const it of fl.items || []) if (sel.items.includes(it.id)) selBox(it);
      const nm = nodeMap(fl);
      ctx.save(); ctx.strokeStyle = 'rgba(63, 143, 239, 0.55)'; ctx.lineWidth = Math.max(4, c * 0.34); ctx.lineCap = 'round';
      for (const w of fl.walls) if (sel.walls.includes(w.id)) ctx.stroke(wallPath(w, nm, c));
      ctx.restore();
    }
    const mq = dragRef.current;
    if (mq?.kind === 'marquee') {
      const [x0, y0] = mq.a, [x1, y1] = mq.b;
      ctx.save(); ctx.fillStyle = 'rgba(63, 143, 239, 0.12)'; ctx.strokeStyle = BLUE; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]);
      ctx.fillRect(Math.min(x0, x1) * c, Math.min(y0, y1) * c, Math.abs(x1 - x0) * c, Math.abs(y1 - y0) * c);
      ctx.strokeRect(Math.min(x0, x1) * c, Math.min(y0, y1) * c, Math.abs(x1 - x0) * c, Math.abs(y1 - y0) * c);
      ctx.restore();
    }
    if (editing ? tool === 'ruler' : viewRuler) drawRuler(ctx, p, c);
    drawRulers(ctx, p, fl, c);
    if (!editing) return;
    pools.draw(ctx, c);
    const nodes = nodeMap(fl);
    const m = mouseRef.current;
    if (sel?.kind === 'opening') {
      const w = fl.walls.find((x) => x.id === sel.wall), o = w?.openings?.find((x) => x.id === sel.id);
      if (o) {
        const sp = openingSpan(o, wallSamples(w, nodes));
        ctx.strokeStyle = BLUE; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(sp.mid[0] * c, sp.mid[1] * c, Math.max(10, (sp.width / 2) * c + 4), 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        // handles at both ends, to drag it wider or narrower
        ctx.fillStyle = '#fff'; ctx.lineWidth = 1.5;
        for (const q of [sp.p0, sp.p1]) { ctx.beginPath(); ctx.rect(q[0] * c - 4, q[1] * c - 4, 8, 8); ctx.fill(); ctx.stroke(); }
      }
    }
    // Ghost of the door or object about to be placed.
    if (tool === 'door' && m?.doorAt && !dragRef.current) {
      const w = fl.walls.find((x) => x.id === m.doorAt.wall);
      if (w) {
        ctx.save(); ctx.globalAlpha = 0.6;
        const sm = wallSamples(w, nodes);
        const kd = openingKind(openKind);
        const o = { kind: openKind, t: m.doorAt.t, width: kd.width / metresOf(planRef.current), flip: 0, ...m.doorAt.own };
        const sp = openingSpan(o, sm);
        ctx.strokeStyle = 'rgba(80, 160, 255, 0.5)'; ctx.lineWidth = wallWidthPx(w.style, c, true) * 1.6; ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.moveTo(sp.p0[0] * c, sp.p0[1] * c); ctx.lineTo(sp.p1[0] * c, sp.p1[1] * c); ctx.stroke();
        drawOpening(ctx, o, sm, c, wallWidthPx(w.style, c, true), BLUE);
        ctx.restore();
      }
    }
    if (tool === 'object' && m && !dragRef.current && !m.overItem) {
      const def = itemDef(itemKind);
      ctx.save(); ctx.globalAlpha = 0.55;
      const one = stamp ? { ...stamp, x: m.snap.p[0], y: m.snap.p[1] } : { kind: itemKind, x: m.snap.p[0], y: m.snap.p[1], w: realSize(itemKind)[0] / metresOf(p), h: realSize(itemKind)[1] / metresOf(p) };
      drawItem(ctx, m.alt ? one : { ...one, ...placeClear(fl, one, one.x, one.y, m.p) }, c);
      ctx.restore();
    }
    // Wall under the eraser, or the selected wall.
    if (tool === 'erase' && m?.hoverWall && !dragRef.current) {
      const hw = fl.walls.find((x) => x.id === m.hoverWall);
      if (hw) { ctx.strokeStyle = 'rgba(220, 60, 50, 0.8)'; ctx.lineWidth = Math.max(3, c * 0.3); ctx.lineCap = 'round'; ctx.stroke(wallPath(hw, nodes, c)); }
    }
    if (sel?.kind === 'wall') {
      const sw = fl.walls.find((x) => x.id === sel.id);
      if (sw) {
        ctx.strokeStyle = 'rgba(63, 143, 239, 0.55)'; ctx.lineWidth = Math.max(4, c * 0.34); ctx.lineCap = 'round';
        ctx.stroke(wallPath(sw, nodes, c));
        const [mx, my] = midOf(sw, nodes);
        ctx.fillStyle = '#fff'; ctx.strokeStyle = BLUE; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(mx * c, my * c, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
    if (sel?.kind === 'room' && tool === 'select') { // a "+" between each two points of the room: click to add a point there
      for (const w of plusWalls()) {
        const [mx, my] = midOf(w, nodes), x = mx * c, y = my * c;
        ctx.fillStyle = '#fff'; ctx.strokeStyle = BLUE; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y); ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3); ctx.stroke();
      }
    }
    const pt = sel?.kind === 'point' && fl.nodes.find((n) => n.id === sel.id);
    if (pt) { // the selected point, and the walls it joins
      ctx.strokeStyle = 'rgba(63, 143, 239, 0.35)'; ctx.lineWidth = Math.max(4, c * 0.34); ctx.lineCap = 'round';
      for (const w of wallsAt(fl, pt.id)) ctx.stroke(wallPath(w, nodes, c));
    }
    // Corners, while drawing or selecting.
    if (tool === 'select' || tool === 'wall') {
      for (const n of fl.nodes) {
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2d2722'; ctx.lineWidth = 1.2;
        if (n === pt) { ctx.fillStyle = BLUE; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; }
        ctx.beginPath(); ctx.arc(n.x * c, n.y * c, n === pt ? 6 : 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
    const lenLabel = (a, b, at) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const txt = `${+(L * p.unit).toFixed(1)} ${p.unit_label}`;
      ctx.font = '600 12px system-ui, sans-serif';
      const tw = ctx.measureText(txt).width;
      ctx.fillStyle = 'rgba(20, 20, 24, 0.8)';
      ctx.fillRect(at[0] * c + 8, at[1] * c + 8, tw + 10, 20);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, at[0] * c + 13, at[1] * c + 18);
    };
    // The wall being drawn.
    const ch = chainRef.current;
    if (tool === 'wall' && ch && m) {
      const path = new Path2D();
      path.moveTo(ch.last[0] * c, ch.last[1] * c);
      let end = m.snap.p;
      if (ch.end) {
        const cp = bendThrough({ x: ch.last[0], y: ch.last[1] }, { x: ch.end[0], y: ch.end[1] }, m.p);
        path.quadraticCurveTo(cp[0] * c, cp[1] * c, ch.end[0] * c, ch.end[1] * c);
        end = ch.end;
      } else path.lineTo(end[0] * c, end[1] * c);
      strokeWall(ctx, path, wallStyle, c, true, { alpha: 0.75 });
      ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = BLUE; ctx.lineWidth = 1.5; ctx.stroke(path); ctx.restore();
      lenLabel(ch.last, end, m.p);
    }
    // The room being dragged out.
    const d = dragRef.current;
    if (d?.kind === 'room' && d.shape === 'circle') {
      const r = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]);
      const path = new Path2D();
      path.arc(d.a[0] * c, d.a[1] * c, Math.max(0.01, r * c), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(80, 160, 255, 0.2)'; ctx.fill(path);
      strokeWall(ctx, path, wallStyle, c, true, { alpha: 0.75 });
      ctx.fillStyle = BLUE; ctx.beginPath(); ctx.arc(d.a[0] * c, d.a[1] * c, 3, 0, Math.PI * 2); ctx.fill();
      lenLabel([0, 0], [r * 2, 0], d.b);
    } else if (d?.kind === 'room') {
      const [x0, y0] = d.a, [x1, y1] = d.b;
      const path = new Path2D();
      if (d.shape === 'hull') {
        const hs = hullSpec(x0, y0, x1, y1);
        path.moveTo(hs.stern[0][0] * c, hs.stern[0][1] * c); path.lineTo(hs.stern[1][0] * c, hs.stern[1][1] * c);
        for (const [, q, cp] of hs.sides) path.quadraticCurveTo(cp[0] * c, cp[1] * c, q[0] * c, q[1] * c);
        path.closePath();
      } else if (d.shape === 'round' || d.shape === 'cave') path.ellipse(((x0 + x1) / 2) * c, ((y0 + y1) / 2) * c, (Math.abs(x1 - x0) / 2) * c, (Math.abs(y1 - y0) / 2) * c, 0, 0, Math.PI * 2);
      else path.rect(Math.min(x0, x1) * c, Math.min(y0, y1) * c, Math.abs(x1 - x0) * c, Math.abs(y1 - y0) * c);
      ctx.fillStyle = 'rgba(80, 160, 255, 0.2)'; ctx.fill(path);
      strokeWall(ctx, path, newStyle, c, true, { alpha: 0.75 });
      const txt = `${+(Math.abs(x1 - x0) * p.unit).toFixed(1)} × ${+(Math.abs(y1 - y0) * p.unit).toFixed(1)} ${p.unit_label}`;
      ctx.font = '600 12px system-ui, sans-serif';
      const tw = ctx.measureText(txt).width;
      ctx.fillStyle = 'rgba(20, 20, 24, 0.8)';
      ctx.fillRect(Math.max(x0, x1) * c + 6, Math.max(y0, y1) * c + 6, tw + 10, 20);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, Math.max(x0, x1) * c + 11, Math.max(y0, y1) * c + 16);
    }
    if (d?.kind === 'box') {
      const [x0, y0] = d.a, [x1, y1] = d.b;
      ctx.fillStyle = 'rgba(220, 60, 50, 0.15)'; ctx.strokeStyle = '#dc3c32'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]);
      ctx.fillRect(Math.min(x0, x1) * c, Math.min(y0, y1) * c, Math.abs(x1 - x0) * c, Math.abs(y1 - y0) * c);
      ctx.strokeRect(Math.min(x0, x1) * c, Math.min(y0, y1) * c, Math.abs(x1 - x0) * c, Math.abs(y1 - y0) * c);
      ctx.setLineDash([]);
    }
    // A faint room from the floor below, under the mouse: it can be copied up.
    if (tool === 'select' && m?.ghost && !d) {
      const gp = new Path2D();
      m.ghost.poly.forEach(([x, y], i) => (i ? gp.lineTo(x * c, y * c) : gp.moveTo(x * c, y * c)));
      gp.closePath();
      ctx.save();
      ctx.fillStyle = 'rgba(80, 160, 255, 0.12)'; ctx.fill(gp);
      ctx.strokeStyle = BLUE; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.stroke(gp);
      ctx.setLineDash([]);
      const txt = 'Double-click to copy here';
      ctx.font = '600 12px system-ui, sans-serif';
      const tw = ctx.measureText(txt).width;
      const [lx, ly] = m.ghost.label;
      ctx.fillStyle = 'rgba(20, 20, 24, 0.8)'; ctx.fillRect(lx * c - tw / 2 - 5, ly * c - 10, tw + 10, 20);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, lx * c, ly * c);
      ctx.restore();
    }
    // Smart guides: dashed lines through the middles being lined up with.
    const gd = guidesRef.current;
    if (gd && (d?.kind === 'item' || d?.kind === 'move' || (tool === 'object' && !d))) {
      ctx.save();
      ctx.strokeStyle = '#e0459b'; ctx.lineWidth = 1.2; ctx.setLineDash([6, 4]);
      ctx.beginPath();
      if (gd.x) { ctx.moveTo(gd.x.v * c, sh[1] * c); ctx.lineTo(gd.x.v * c, sh[3] * c); }
      if (gd.y) { ctx.moveTo(sh[0] * c, gd.y.v * c); ctx.lineTo(sh[2] * c, gd.y.v * c); }
      ctx.stroke();
      ctx.setLineDash([]); ctx.lineWidth = 2;
      for (const g of [gd.x, gd.y]) {
        if (!g) continue;
        const mx = ((g.r.box[0] + g.r.box[2]) / 2) * c, my = ((g.r.box[1] + g.r.box[3]) / 2) * c;
        ctx.beginPath(); ctx.moveTo(mx - 6, my); ctx.lineTo(mx + 6, my); ctx.moveTo(mx, my - 6); ctx.lineTo(mx, my + 6); ctx.stroke();
      }
      ctx.restore();
    }
    // Where the next corner will go.
    if ((tool === 'wall' || tool === 'room') && m && (!d || d.kind === 'wallpt')) {
      const [sx, sy] = m.snap.p;
      ctx.strokeStyle = m.snap.node || m.snap.wall ? '#16a34a' : BLUE; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx * c, sy * c, m.snap.node || m.snap.wall ? 6 : 4, 0, Math.PI * 2); ctx.stroke();
    }
  }, [floorId, showBelow, showAbove, showGrid, sel, editing, tool, shape, newStyle, caveWalls, openKind, itemKind, viewRuler, stamp, openCopy, pools.shape, pools.kind, pools.curve, ground.shown, ground.ready]);

  const frame = useRef(0);
  const redraw = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(draw);
  }, [draw]);
  // W A S D / arrow keys move the plan (Shift: faster); tool shortcuts and nudging a selection keep their keys while editing
  redrawRef.current = redraw;
  const keyPan = useCallback((f) => { const v = viewRef.current, n = f({ x: v.ox, y: v.oy }); v.ox = n.x; v.oy = n.y; redrawRef.current(); }, []);
  useKeyPan(keyPan, (k) => editing && (TOOLS.some((t) => t.key === k) || (k.startsWith('arrow') && tool === 'place') || (k.startsWith('arrow') && ['room', 'building', 'multi', 'wall', 'item', 'pool'].includes(sel?.kind) && !chainRef.current)));
  useLayoutEffect(() => { if (needFit.current) fit(); redraw(); });
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => redraw());
    ro.observe(el);
    return () => ro.disconnect();
  }, [redraw]);

  // ── walls being drawn ──
  const finishChain = () => { chainRef.current = null; redraw(); };
  // Place the wall being drawn, ending at q (c: its bend, if curved).
  const placeWall = (q, c) => {
    const ch = chainRef.current;
    const last = ch.last;
    change((p, fl) => { addWall(fl, last, q.p, { c, style: wallStyle }); });
    // One wall at a time: the next click starts a new wall.
    chainRef.current = null;
  };

  // ── ruler ──
  const rulerOn = () => (editing ? tool === 'ruler' : viewRuler);
  // where a ruler point goes: a corner, a wall, or (with the magnet on) the grid; Alt measures freely
  const rulerPoint = (p, e) => (e?.altKey ? p : snap(p, { grid: snapOn }).p);
  const fmtLen = planLength;
  function drawRuler(ctx, plan, c) {
    // edge rulers: a tick every square, numbered often enough to read
    const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find((n) => n * c >= 44) || 5000, by = c < 6 ? step : 1, v = viewRef.current, el = wrapRef.current, from = (o, low) => Math.max(Math.ceil(low / step) * step, Math.floor(-o / c / step) * step), till = (o, long, most) => Math.min(most, Math.ceil((long - o) / c) + 1); // (only the part in view)
    ctx.save();
    ctx.fillStyle = 'rgba(20, 20, 24, 0.72)';
    const [sl, st, sr, sb] = planSheet(plan), T = st * c, L = sl * c; ctx.translate(L, T); // (measured along the top and left of the paper, counted from the sheet's own corner)
    ctx.fillRect(0, -18, (sr - sl) * c, 18);
    ctx.fillRect(-18, 0, 18, (sb - st) * c); ctx.translate(-L, -T);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.fillStyle = '#fff'; ctx.lineWidth = 1;
    ctx.font = '600 9px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    for (let i = from(v.ox, sl); i <= till(v.ox, el?.clientWidth || 2000, sr); i += by) {
      const big = i % step === 0, x = i * c;
      if (!big && c < 6) continue;
      ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, T - (big ? 12 : 5)); ctx.stroke();
      if (big && i < sr) ctx.fillText(`${+(i * plan.unit).toFixed(1)}`, x + 2, T - 17);
    }
    for (let j = from(v.oy, st); j <= till(v.oy, el?.clientHeight || 2000, sb); j += by) {
      const big = j % step === 0, y = j * c;
      if (!big && c < 6) continue;
      ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(L - (big ? 12 : 5), y); ctx.stroke();
      if (big && j < sb) { ctx.save(); ctx.translate(L - 17, y + 2); ctx.rotate(Math.PI / 2); ctx.fillText(`${+(j * plan.unit).toFixed(1)}`, 0, -9); ctx.restore(); }
    }
    ctx.fillText(plan.unit_label, L + 2 - 18, T - 17);
    ctx.restore();
  }
  // The rulers on this floor, and the one being drawn. They show whatever tool is in use, until they are deleted.
  function drawRulers(ctx, plan, fl, c) {
    crossRef.current = [];
    for (const r of fl.rulers || []) drawMeasure(ctx, plan, c, { ...r, done: true });
    if (rulerRef.current?.pts?.length) drawMeasure(ctx, plan, c, rulerRef.current);
  }
  function drawMeasure(ctx, plan, c, r) {
    const pts = r.live && !r.done ? [...r.pts, r.live] : r.pts;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 5;
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * c, y * c) : ctx.moveTo(x * c, y * c))); ctx.stroke();
    ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 2; ctx.setLineDash([8, 5]);
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * c, y * c) : ctx.moveTo(x * c, y * c))); ctx.stroke();
    ctx.setLineDash([]);
    // end ticks across each leg, and a dot at every point
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x * c, y * c, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // a label centred on (x, y), or starting at x when `left`
    const label = (txt, x0, y, strong, left = false) => {
      ctx.font = `${strong ? 700 : 600} ${strong ? 13 : 11}px system-ui, sans-serif`;
      const tw = ctx.measureText(txt).width;
      const x = left ? x0 + tw / 2 + 5 : x0;
      ctx.fillStyle = strong ? '#e11d48' : 'rgba(20, 20, 24, 0.82)';
      ctx.fillRect(x - tw / 2 - 5, y - 10, tw + 10, 20);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, x, y);
      if (strong && r.id) { // the cross that deletes it
        const cx = x + tw / 2 + 17; crossRef.current.push({ id: r.id, x: cx / c, y: y / c });
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, y, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - 3.5, y - 3.5); ctx.lineTo(cx + 3.5, y + 3.5); ctx.moveTo(cx + 3.5, y - 3.5); ctx.lineTo(cx - 3.5, y + 3.5); ctx.stroke();
      }
    };
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      const L = Math.hypot(bx - ax, by - ay);
      total += L;
      if (L * c < 24 || (r.done && pts.length === 2)) continue;
      const deg = Math.round((Math.atan2(-(by - ay), bx - ax) * 180) / Math.PI);
      // the leg's length beside its middle (and its angle while it's the one being measured)
      const nx = -(by - ay) / L, ny = (bx - ax) / L;
      const live = !r.done && i === pts.length - 1;
      label(live ? `${fmtLen(L, plan)} · ${(deg + 360) % 360}°` : fmtLen(L, plan), ((ax + bx) / 2) * c + nx * 16, ((ay + by) / 2) * c + ny * 16, false);
    }
    if (pts.length > 2 || r.done) {
      if (pts.length === 2) {
        // one line: its length once, beside its middle
        const [[ax, ay], [bx, by]] = pts;
        const L = Math.hypot(bx - ax, by - ay) || 1;
        label(fmtLen(total, plan), ((ax + bx) / 2) * c - ((by - ay) / L) * 18, ((ay + by) / 2) * c + ((bx - ax) / L) * 18, true);
      } else {
        const [lx, ly] = pts[pts.length - 1];
        label(`Total ${fmtLen(total, plan)}`, lx * c + 12, ly * c, true, true);
      }
    }
    ctx.restore();
  }
  const clearRuler = () => { rulerRef.current = null; redraw(); };
  // A finished ruler goes on the plan, where it stays until it is deleted.
  const keepRuler = () => {
    const r = rulerRef.current; rulerRef.current = null; if (!r || !planRef.current) return;
    if (r.pts.length < 2) { redraw(); return; }
    change((p, fl) => { fl.rulers = [...(fl.rulers || []), makeRuler(r.pts)]; }, { tidy: false });
  };
  const dropRulers = (id) => change((p, fl) => { fl.rulers = id ? (fl.rulers || []).filter((r) => r.id !== id) : []; }, { tidy: false });
  const crossAt = (p) => crossRef.current.find((q) => Math.hypot(q.x - p[0], q.y - p[1]) * viewRef.current.c < 11);

  // ── mouse ──
  const onPointerDown = (e) => {
    spunDone();
    if (!planRef.current) return;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not a live pointer */ }
    const p = toPlan(e);
    const cross = e.button === 0 && !spaceRef.current && !chainRef.current && !rulerRef.current && crossAt(p); if (cross) { dropRulers(cross.id); return; }
    if (rulerOn() && e.button === 0 && !spaceRef.current) {
      const q = rulerPoint(p, e);
      const r = rulerRef.current;
      const fresh = !r || r.done;
      if (fresh) rulerRef.current = { pts: [q], live: q, done: false };
      else r.live = q; // a click with no move before it still lands where it was made
      dragRef.current = { kind: 'ruler', sx: e.clientX, sy: e.clientY, moved: false, fresh };
      redraw();
      return;
    }
    if (tool === 'pool' && editing && e.button === 0 && !spaceRef.current) { pools.down(p, e); return; }
    if (tool === 'place' && editing && e.button === 0 && !spaceRef.current) { const v = viewRef.current; dragRef.current = { kind: 'ground', sx: e.clientX, sy: e.clientY, ox: v.ox, oy: v.oy, from: ground.grab(), moved: false }; return; }
    const panning = e.button === 1 || spaceRef.current || tool === 'pan' || !editing;
    if (panning) {
      const v = viewRef.current;
      dragRef.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, ox: v.ox, oy: v.oy, moved: false, p };
      return;
    }
    if (e.button !== 0) return;
    const fl = curFloor();
    if (midPick && tool === 'select') { const w = hitWall(p, 10); if (w) newPoint(w, null, false); return; }
    if ((tool === 'wall' && wallMode === 'circle') || (tool === 'room' && shape === 'circle')) {
      // its centre on a grid crossing or in the middle of a square
      const q = snap(p, { walls: false, grid: false });
      const a = q.node ? q.p : (snapOn ? lattice(p) : p);
      chainRef.current = null;
      dragRef.current = { kind: 'room', shape: 'circle', a, b: a };
      return;
    }
    if (tool === 'wall') {
      // The corner is placed on release: on the grid after a click, or
      // exactly where the mouse lets go after a drag.
      dragRef.current = { kind: 'wallpt', sx: e.clientX, sy: e.clientY, moved: false };
      return;
    }
    if (tool === 'room') {
      const q = snap(p, { walls: false });
      dragRef.current = { kind: 'room', shape, a: q.p, b: q.p };
      return;
    }
    if (tool === 'door') {
      const st = grabOpeningEnd(p); if (st) { dragRef.current = st; return; }
      const ho = hitOpening(p);
      if (ho) { setSel({ kind: 'opening', wall: ho.wall.id, id: ho.o.id }); dragRef.current = { kind: 'slide', wall: ho.wall.id, id: ho.o.id, moved: false, again: sel?.id === ho.o.id ? hitOpenings(p).map((h) => ({ wall: h.wall.id, id: h.o.id })) : null }; return; }
      const w = hitWall(p, 12);
      if (!w) return;
      const own = ownFor(w, p), width = own.width || openingKind(openKind).width / metresOf(planRef.current), t = spotFor(w, p, own);
      if (t === null) { toast({ title: 'There is no space for that here', description: 'Try a longer piece of wall, or something narrower.' }); return; }
      const o = { id: newId(), t, width, kind: openKind, flip: 0, ...own }; mouthSeed.current = newSeed();
      change((pl, f) => { const ww = f.walls.find((x) => x.id === w.id); ww.openings = [...(ww.openings || []), o]; }, { tidy: false });
      setSel({ kind: 'opening', wall: w.id, id: o.id });
      return;
    }
    if (tool === 'object') {
      const hit = hitItemAt(p);
      if (hit) { setSel({ kind: 'item', id: hit.id }); dragRef.current = { kind: 'item', id: hit.id, off: [hit.x - p[0], hit.y - p[1]], moved: false }; return; }
      const def = itemDef(itemKind);
      const at = itemSnap(p).p;
      const nb = neighbours();
      const it = stamp ? { ...JSON.parse(JSON.stringify(stamp)), id: newId(), x: at[0], y: at[1] } : { id: newId(), kind: itemKind, x: at[0], y: at[1], w: realSize(itemKind)[0] / metresOf(planRef.current), h: realSize(itemKind)[1] / metresOf(planRef.current), rot: 0, ...(def.link ? { to: nb.up || !nb.down ? 'up' : 'down' } : {}) };
      if (!stamp && def.decor) Object.assign(it, { kind: 'decor', d3: { ...def.decor, fw: it.w } });
      if (it.kind === WINDING) Object.assign(it, followWalls(curFloor(), type.key, metresOf(planRef.current), it, p));
      const free = e.altKey ? null : placeClear(curFloor(), it, it.x, it.y, p); if (free) { it.x = free.x; it.y = free.y; if (!free.fits) toast({ title: 'That is bigger than the space here', description: 'It goes through a wall. Make it smaller or turn it, or make the room bigger.' }); }
      change((pl, f) => { f.items = [...(f.items || []), it]; if (stamp) putPaint(f, it, stampPaint.current); }, { tidy: false });
      setSel({ kind: 'item', id: it.id });
      return;
    }
    if (tool === 'erase') {
      const it = hitItemAt(p);
      if (it) { change((pl, f) => { f.items = f.items.filter((x) => x.id !== it.id); }, { tidy: false }); setSel(null); return; }
      const ho = hitOpening(p);
      if (ho) { change((pl, f) => { const ww = f.walls.find((x) => x.id === ho.wall.id); ww.openings = ww.openings.filter((x) => x.id !== ho.o.id); }, { tidy: false }); setSel(null); return; }
      const w = hitWall(p, 10), pool = !w && poolAt(curFloor(), p); if (pool) { change((pl, f) => { f.pools = f.pools.filter((x) => x.id !== pool.id); }, { tidy: false }); setSel(null); return; }
      dragRef.current = { kind: 'box', a: p, b: p, wall: w?.id, start: p };
      return;
    }
    // select
    const nodes = nodeMap(fl);
    if (sel?.kind === 'pool' && !e.shiftKey && !several && pools.grabPoint(p)) return;
    // Shift- (or Cmd-) click adds to or takes from a multiple selection;
    // Shift-dragging on an empty spot draws a box to select what is inside.
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      const it = hitItemAt(p), w = !it && hitWall(p), f = !it && !w && roomAt(p);
      if (it || w || f) {
        const m = asMulti(sel);
        setSel(f && (sel?.kind === 'building' || several === 'buildings') ? toggleBuilding(m, f.roomId) : it ? toggleIn(m, 'items', it.id) : w ? toggleIn(m, 'walls', w.id) : toggleIn(m, 'rooms', f.roomId));
        return;
      }
      if (e.shiftKey) { dragRef.current = { kind: 'marquee', a: p, b: p }; return; }
    }
    // Choosing several with plain clicks: a click adds or takes away, a drag moves
    // everything chosen, and dragging from an empty spot draws a box.
    if (several) {
      const m = asMulti(sel), it = hitItemAt(p), f = roomAt(p), w = !f && hitWall(p);
      if (filled(m) && inMulti(m, p)) { startGroup(m, p, 'toggle'); return; }
      const next = several === 'buildings' && f ? toggleBuilding(m, f.roomId) : it ? toggleIn(m, 'items', it.id) : f ? toggleIn(m, 'rooms', f.roomId) : w ? toggleIn(m, 'walls', w.id) : null;
      if (next) { setSel(next); startGroup(next, p); return; }
      dragRef.current = { kind: 'marquee', a: p, b: p, clear: true }; return;
    }
    // Pressing inside a multiple selection moves all of it.
    if (sel?.kind === 'multi' && inMulti(sel, p)) { startGroup(sel, p, 'pick'); return; }
    // Pressing inside a selected building moves all of it.
    if (sel?.kind === 'building') {
      const b = buildingOf(fl, sel.id), f0 = roomAt(p);
      if (b && f0 && b.roomIds.has(f0.roomId)) {
        dragRef.current = {
          kind: 'move', ids: [...b.nodeIds], items: [...b.itemIds], room: sel.id, skip: b.roomIds,
          mid: [(b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2], start: whole(p), applied: [0, 0], from: p, last: whole(p), moved: false,
        };
        return;
      }
    }
    if (sel?.kind === 'wall') {
      const sw = fl.walls.find((x) => x.id === sel.id);
      if (sw) {
        const [mx, my] = midOf(sw, nodes);
        if (Math.hypot(mx - p[0], my - p[1]) * viewRef.current.c < 9) {
          dragRef.current = { kind: 'bend', wall: sw.id, moved: false };
          return;
        }
      }
    }
    // The "+" between two points of the selected room's walls: a new point there (drag it at once, or click on for more).
    const plus = sel?.kind === 'room' && tool === 'select' && plusAt(p);
    if (plus) {
      const np = newPoint(plus, null, false);
      if (np) dragRef.current = { kind: 'node', node: np.id, start: [np.x, np.y], sx: e.clientX, sy: e.clientY, moved: false, keep: true };
      return;
    }
    const n = hitNode(p);
    if (n) { dragRef.current = { kind: 'node', node: n.id, start: [n.x, n.y], sx: e.clientX, sy: e.clientY, moved: false }; return; }
    const st = grabOpeningEnd(p); if (st) { dragRef.current = st; return; }
    const ho = hitOpening(p);
    if (ho) { setSel({ kind: 'opening', wall: ho.wall.id, id: ho.o.id }); dragRef.current = { kind: 'slide', wall: ho.wall.id, id: ho.o.id, moved: false, again: sel?.id === ho.o.id ? hitOpenings(p).map((h) => ({ wall: h.wall.id, id: h.o.id })) : null }; return; }
    const hit = hitItemAt(p);
    if (hit) { setSel({ kind: 'item', id: hit.id }); dragRef.current = { kind: 'item', id: hit.id, off: [hit.x - p[0], hit.y - p[1]], moved: false }; return; }
    const w = hitWall(p);
    if (w) {
      if (sel?.kind !== 'wall' || sel.id !== w.id) pickedAt.current = Date.now();
      setSel({ kind: 'wall', id: w.id });
      dragRef.current = { kind: 'move', ids: [w.a, w.b], from: p, last: whole(p), moved: false };
      return;
    }
    if (pools.take(p)) return;
    const f = roomAt(p);
    if (f) {
      const room = fl.rooms.find((r) => r.id === f.roomId);
      setSel({ kind: 'room', id: f.roomId });
      if (sel?.kind === 'room' && sel.id === f.roomId && room) {
        const mid = roomMiddles().find((r) => r.roomId === room.id);
        dragRef.current = { kind: 'move', ids: roomNodeIds(fl, room), items: roomItems(fl, room).map((it) => it.id), room: room.id, mid: mid ? [mid.cx, mid.cy] : null, start: whole(p), applied: [0, 0], from: p, last: whole(p), moved: false };
      }
      return;
    }
    setSel(null);
    const v = viewRef.current;
    dragRef.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, ox: v.ox, oy: v.oy, moved: false, p };
  };

  const onPointerMove = (e) => {
    if (!planRef.current) return;
    const p = toPlan(e);
    const d = dragRef.current;
    const fl = curFloor();
    if (rulerOn() && (!d || d.kind === 'ruler')) {
      const r = rulerRef.current;
      if (d && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 4) d.moved = true;
      if (r && !r.done) { r.live = rulerPoint(p, e); redraw(); }
      return;
    }
    if (!d && pools.move(p, e)) return;
    if (d?.kind === 'ground') { // the building goes with the mouse; the land stays where it is on the screen
      const dx = e.clientX - d.sx, dy = e.clientY - d.sy, v = viewRef.current; if (!d.moved && Math.hypot(dx, dy) < 3) return; d.moved = true; v.ox = d.ox + dx; v.oy = d.oy + dy; ground.slide([dx / v.c, dy / v.c], d.from); redraw(); return;
    }
    if (!d) {
      let doorAt = null;
      if (tool === 'door' && !hitOpening(p)) {
        const w = hitWall(p, 12);
        const own = w ? ownFor(w, p) : {}, t = w ? spotFor(w, p, own) : null; if (t !== null) doorAt = { wall: w.id, t, own };
      }
      mouseRef.current = {
        p,
        snap: tool === 'wall' && wallMode !== 'circle' ? snap(p) : tool === 'room' || tool === 'wall' ? snap(p, { walls: false }) : tool === 'object' ? (() => { const g = itemSnap(p); guidesRef.current = g.guides; return { p: g.p }; })() : { p },
        hoverWall: tool === 'erase' && !hitItemAt(p) && !hitOpening(p) ? hitWall(p, 10)?.id : null,
        doorAt,
        overItem: tool === 'object' && !!hitItemAt(p), alt: e.altKey,
        ghost: tool === 'select' && editing && !roomAt(p) ? (() => { const g = faintRoomAt(p)?.face; return g ? { id: g.roomId, poly: g.poly, label: g.label } : null; })() : null,
      };
      if (tool !== 'select' && tool !== 'pan') redraw();
      else if ((mouseRef.current.ghost?.id || null) !== (lastGhost.current || null)) { lastGhost.current = mouseRef.current.ghost?.id || null; redraw(); }
      return;
    }
    if (d.kind === 'pan') {
      const v = viewRef.current;
      v.ox = d.ox + e.clientX - d.sx; v.oy = d.oy + e.clientY - d.sy;
      if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 3) d.moved = true;
      redraw();
      return;
    }
    if (d.kind === 'wallpt') {
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 4) d.moved = true;
      mouseRef.current = { p, snap: d.moved ? snap(p, { grid: false }) : snap(p) };
      redraw();
      return;
    }
    if (d.kind === 'room') { d.b = snap(p, { walls: false }).p; redraw(); return; }
    if (d.kind === 'item') {
      const it = (fl.items || []).find((x) => x.id === d.id);
      if (!it) return;
      if (it.kind === WINDING) { const to = followWalls(fl, type.key, metresOf(planRef.current), it, p); if (to) { Object.assign(it, to); d.moved = true; redraw(); return; } }
      const g = itemSnap([p[0] + d.off[0], p[1] + d.off[1]]);
      guidesRef.current = g.guides;
      // Up against the walls, not through them (hold Alt to put it anywhere). Where it is too big to fit, it stays where it last did.
      if (d.clear === undefined) d.clear = !isThrough(fl, it);
      const free = e.altKey ? null : placeClear(fl, it, g.p[0], g.p[1], bent(it) ? p : [p[0] + d.off[0], p[1] + d.off[1]]); if (free && !free.fits && d.clear) { redraw(); return; } if (free?.fits) d.clear = true;
      const at = free ? [free.x, free.y] : g.p; if (at[0] !== g.p[0] || at[1] !== g.p[1]) guidesRef.current = null;
      if (at[0] === it.x && at[1] === it.y) { redraw(); return; }
      it.x = at[0]; it.y = at[1]; d.moved = true; if (!it.d3?.on) followMounts(fl.items);
      redraw();
      return;
    }
    if (d.kind === 'slide') {
      const w = fl.walls.find((x) => x.id === d.wall), o = w?.openings?.find((x) => x.id === d.id);
      if (!o) return;
      const t = openingT(w, p, o.width, o.id, bandOf(o)); if (t === null) return;
      o.t = t; d.moved = true;
      redraw();
      return;
    }
    if (d.kind === 'stretch') { // one end stays put, the other follows the mouse
      const w = fl.walls.find((x) => x.id === d.wall), o = w?.openings?.find((x) => x.id === d.id);
      if (!o) return;
      const sm = wallSamples(w, nodeMap(fl)); let s = sAtT(sm, nearestOnWall(w, nodeMap(fl), p).t);
      if (snapOn) s = d.fixed + Math.round((s - d.fixed) * 4) / 4;
      const width = Math.max(0.2, Math.abs(s - d.fixed)), sc = d.fixed + Math.sign(s - d.fixed || 1) * width / 2;
      o.width = Math.round(width * 100) / 100; o.t = tAtS(sm, sc); d.moved = true;
      redraw();
      return;
    }
    if (d.kind === 'box' || d.kind === 'marquee') { d.b = p; redraw(); return; }
    if (d.kind === 'node') {
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 4) return; // a click, not a drag
      const q = snap(p, { skipNode: d.node, walls: false, grid: snapOn });
      const n = fl.nodes.find((x) => x.id === d.node);
      if (!n) return;
      moveNodes(fl, [n.id], q.p[0] - n.x, q.p[1] - n.y);
      d.moved = true;
      refreshFloor(fl, type.floor, false);
      redraw();
      return;
    }
    if (d.kind === 'bend') {
      const w = fl.walls.find((x) => x.id === d.wall);
      if (!w) return;
      const nodes = nodeMap(fl);
      w.c = bendThrough(nodes.get(w.a), nodes.get(w.b), p);
      d.moved = true;
      refreshFloor(fl, type.floor, false);
      redraw();
      return;
    }
    if (d.kind === 'move' && d.room && d.mid) {
      // A room being moved lines its middle up with other rooms' middles.
      const at = whole(p);
      const want = [at[0] - d.start[0], at[1] - d.start[1]];
      const g = roomSnap(d.mid, want, d.skip || d.room);
      guidesRef.current = g.guides;
      const off = g.off;
      const dx = off[0] - d.applied[0], dy = off[1] - d.applied[1];
      if (!dx && !dy) { redraw(); return; }
      d.pools ||= poolsIn(fl, d.skip || new Set([d.room])); for (const q of d.pools) movePool(q, dx, dy);
      moveNodes(fl, d.ids, dx, dy);
      for (const it of fl.items || []) if (d.items?.includes(it.id)) { it.x += dx; it.y += dy; }
      d.applied = off;
      d.moved = true;
      refreshFloor(fl, type.floor, false);
      redraw();
      return;
    }
    if (d.kind === 'move') {
      const at = whole(p);
      const dx = at[0] - d.last[0], dy = at[1] - d.last[1];
      if (!dx && !dy) return;
      d.pools ||= poolsIn(fl, d.skip || new Set(d.room ? [d.room] : [])); for (const q of d.pools) movePool(q, dx, dy);
      moveNodes(fl, d.ids, dx, dy);
      for (const it of fl.items || []) if (d.items?.includes(it.id)) { it.x += dx; it.y += dy; }
      d.last = at;
      d.moved = true;
      refreshFloor(fl, type.floor, false);
      redraw();
    }
  };

  const onPointerUp = (e) => {
    if (pools.up()) return;
    const d = dragRef.current;
    dragRef.current = null;
    if (tool !== 'object') guidesRef.current = null;
    if (!d) return;
    if (d.kind === 'ground') { if (d.moved) ground.done(); return; }
    if (d.kind === 'ruler') {
      const r = rulerRef.current;
      if (!r) return;
      const q = r.live || r.pts[r.pts.length - 1];
      const last = r.pts[r.pts.length - 1];
      // a drag from a fresh start is one line; otherwise each click adds a leg
      if (!(d.fresh && !d.moved) && (q[0] !== last[0] || q[1] !== last[1])) r.pts.push(q);
      if (d.fresh && d.moved) keepRuler(); else redraw();
      return;
    }
    if (d.kind === 'pan') {
      // In View mode a click (not a drag) on a room shows it.
      if (!editing && !d.moved) {
        // Stairs lead to the floor they go to (or, arriving here, back to where they came from).
        const it = hitItemAt(d.p);
        const nb = neighbours();
        const way = it && isLink(it) && it.to && linkDirs(it).find((dir) => nb[dir]);
        if (way) { setFloorId(nb[way].id); setSel(null); return; }
        for (const dir of ['down', 'up']) {
          const other = nb[dir];
          const arrive = (other?.items || []).find((x) => isLink(x) && linkDirs(x).includes(dir === 'down' ? 'up' : 'down') && hitItem(x, d.p));
          if (arrive) { setFloorId(other.id); setSel(null); return; }
        }
        // Linked to a lore card: open it.
        if (it?.lore_id) { onOpenCard?.(it.lore_id); return; }
        const f = roomAt(d.p);
        setSel(f ? { kind: 'room', id: f.roomId } : null);
        const r = f && curFloor().rooms.find((x) => x.id === f.roomId);
        if (r?.lore_id) onOpenCard?.(r.lore_id);
      }
      redraw();
      return;
    }
    if (d.kind === 'wallpt') {
      const p = toPlan(e);
      const q = d.moved ? snap(p, { grid: false }) : snap(p);
      const ch = chainRef.current;
      if (!ch) { chainRef.current = { first: q.p, last: q.p, end: null, pts: [q.p] }; redraw(); return; }
      if (ch.end) { placeWall({ p: ch.end, node: ch.endSnap?.node, wall: ch.endSnap?.wall }, bendThrough({ x: ch.last[0], y: ch.last[1] }, { x: ch.end[0], y: ch.end[1] }, p)); redraw(); return; }
      if (Math.hypot(q.p[0] - ch.last[0], q.p[1] - ch.last[1]) < 1e-3) { redraw(); return; }
      if (curved) { chainRef.current = { ...ch, end: q.p, endSnap: q }; redraw(); return; }
      placeWall(q, null);
      redraw();
      return;
    }
    if (d.kind === 'room' && d.shape === 'circle') {
      const r = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]);
      if (r < 0.25) { redraw(); return; }
      const fence = tool === 'room' && fenced;
      change((p, fl) => { addRound(fl, d.a[0], d.a[1], r, r, fence ? yardStyle : wallStyle); if (fence) markOpen(fl, d.a); });
      const f = roomAt(d.a);
      if (f) setSel({ kind: 'room', id: f.roomId });
      return;
    }
    if (d.kind === 'room') {
      const [x0, y0] = d.a, [x1, y1] = d.b;
      if (Math.abs(x1 - x0) < 0.25 || Math.abs(y1 - y0) < 0.25) { redraw(); return; }
      const fence = fenced && d.shape !== 'cave' && d.shape !== 'hull';
      const st = fence ? yardStyle : newStyle;
      const mid = [(x0 + x1) / 2, (y0 + y1) / 2];
      change((p, fl) => {
        if (d.shape === 'cave') {
          // a natural chamber: rough rock walls and a rock floor
          addCave(fl, x0, y0, x1, y1, { ...newStyle, dash: 'rough', color: newStyle.color === DEFAULT_WALL_STYLE.color ? '#3b3530' : newStyle.color });
          markRoom(fl, mid, { floor: 'rock' });
          return;
        }
        if (d.shape === 'hull') {
          // a ship: dark timber sides and a wooden deck
          addHull(fl, x0, y0, x1, y1, { ...newStyle, color: newStyle.color === DEFAULT_WALL_STYLE.color ? '#4a3424' : newStyle.color, width: Math.max(newStyle.width || 1, 1.3) });
          markRoom(fl, mid, { floor: 'wood' });
          return;
        }
        if (d.shape === 'round') addRound(fl, mid[0], mid[1], Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, st);
        else addRect(fl, x0, y0, x1, y1, st);
        if (fence) markOpen(fl, mid);
      });
      const f = roomAt([(x0 + x1) / 2, (y0 + y1) / 2]);
      if (f) setSel({ kind: 'room', id: f.roomId });
      return;
    }
    if (d.kind === 'marquee') {
      const [lx, hx] = [Math.min(d.a[0], d.b[0]), Math.max(d.a[0], d.b[0])], [ly, hy] = [Math.min(d.a[1], d.b[1]), Math.max(d.a[1], d.b[1])];
      const fl = curFloor();
      const inside = (x, y) => x >= lx && x <= hx && y >= ly && y <= hy;
      if (d.clear && Math.max(hx - lx, hy - ly) * viewRef.current.c < 5) { setSel(null); redraw(); return; } // a click on an empty spot
      // whole buildings count when their middle is inside the box; rooms when all of them is
      const blds = several === 'buildings' ? allBuildings() : [], gone = new Set(blds.flatMap((b) => [...b.itemIds]));
      const rooms = several === 'buildings' ? blds.filter((b) => inside((b.box[0] + b.box[2]) / 2, (b.box[1] + b.box[3]) / 2)).flatMap((b) => [...b.roomIds]) : (fl._faces?.rooms || []).filter((f) => f.poly.every(([x, y]) => inside(x, y))).map((f) => f.roomId);
      const items = (fl.items || []).filter((it) => !gone.has(it.id) && inside(it.x, it.y)).map((it) => it.id);
      const roomed = new Set(fl.rooms.flatMap((x) => x.walls || [])), nodes = nodeMap(fl), loose = fl.walls.filter((w) => !roomed.has(w.id) && wallPoints(w, nodes).every(([x, y]) => inside(x, y))).map((w) => w.id);
      const m = asMulti(sel);
      const next = { ...m, rooms: [...new Set([...m.rooms, ...rooms])], walls: [...new Set([...m.walls, ...loose])], items: [...new Set([...m.items, ...items])] };
      setSel(next.rooms.length + next.walls.length + next.items.length ? next : sel);
      redraw();
      return;
    }
    if (d.kind === 'box') {
      const moved = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) * viewRef.current.c > 4;
      if (!moved) {
        if (d.wall) { change((p, fl) => deleteWalls(fl, [d.wall])); setSel(null); return; }
        redraw();
        return;
      }
      const [lx, hx] = [Math.min(d.a[0], d.b[0]), Math.max(d.a[0], d.b[0])], [ly, hy] = [Math.min(d.a[1], d.b[1]), Math.max(d.a[1], d.b[1])];
      const fl = curFloor(), nodes = nodeMap(fl);
      const ids = fl.walls.filter((w) => wallPoints(w, nodes).every(([x, y]) => x >= lx && x <= hx && y >= ly && y <= hy)).map((w) => w.id);
      const inBox = (it) => it.x >= lx && it.x <= hx && it.y >= ly && it.y <= hy;
      const items = (fl.items || []).filter(inBox).map((it) => it.id);
      if (ids.length || items.length) {
        change((p, fl2) => { deleteWalls(fl2, ids); fl2.items = (fl2.items || []).filter((it) => !items.includes(it.id)); });
        setSel(null);
      } else redraw();
      return;
    }
    // A click (no drag) inside a multiple selection takes that thing out of it, or picks out just that one.
    if (d.kind === 'move' && d.group && !d.moved) {
      const p = d.from, it = hitItemAt(p), f = roomAt(p), w = !f && hitWall(p); redraw(); if (!d.click) return;
      if (d.click === 'pick') { setSel(it ? { kind: 'item', id: it.id } : f ? { kind: 'room', id: f.roomId } : w ? { kind: 'wall', id: w.id } : null); return; }
      const m = asMulti(sel); setSel(several === 'buildings' && f ? toggleBuilding(m, f.roomId) : it && m.items.includes(it.id) ? toggleIn(m, 'items', it.id) : f ? toggleIn(m, 'rooms', f.roomId) : w ? toggleIn(m, 'walls', w.id) : m); return;
    }
    // A click (no drag) inside a selected building picks out that room.
    if (d.kind === 'move' && d.skip && !d.moved) { const f = roomAt(d.from); setSel(f ? { kind: 'room', id: f.roomId } : null); return; }
    if (d.kind === 'slide' && !d.moved && d.again?.length > 1) { const next = d.again[1]; setSel({ kind: 'opening', wall: next.wall, id: next.id }); redraw(); return; } // clicked again: the next one over or under it
    if (d.kind === 'item' || d.kind === 'slide' || d.kind === 'stretch') { if (d.moved) change(() => {}, { tidy: false }); else redraw(); return; }
    if (d.moved) change(() => (d.kind === 'move' && d.items ? new Set(d.items) : null));
    else if (d.kind === 'node' && e && tool === 'select' && !d.keep) { setSel({ kind: 'point', id: d.node }); redraw(); }
  };

  const onDoubleClick = (e) => {
    if (rulerOn()) { const r = rulerRef.current; if (r && r.pts.length > 1) keepRuler(); return; }
    if (tool === 'wall' && chainRef.current) { finishChain(); return; }
    if (tool === 'pool') { pools.finish(); return; }
    if (tool !== 'select' || !editing || several || !planRef.current) return;
    const p = toPlan(e), fl = curFloor();
    // On a selected wall's middle dot: straighten it.
    if (sel?.kind === 'wall') {
      const sw = fl.walls.find((x) => x.id === sel.id);
      if (sw?.c && Date.now() - pickedAt.current > 700) { // (not when the double-click is what selected it)
        const [mx, my] = midOf(sw, nodeMap(fl));
        if (Math.hypot(mx - p[0], my - p[1]) * viewRef.current.c < 9) { change(() => { sw.c = null; }); return; }
      }
    }
    // On a wall: put a point there.
    const onWall = !hitNode(p) && !hitOpening(p) && !hitItemAt(p) && hitWall(p);
    if (onWall) { newPoint(onWall, p); return; }
    // In a room: select the whole building it is part of.
    const f = roomAt(p);
    if (f) { setSel({ kind: 'building', id: f.roomId }); return; }
    // On a faint room from the floor below: copy it up to this floor.
    const hit = faintRoomAt(p), below = hit?.floor;
    const src = hit && below.rooms.find((r) => r.id === hit.face.roomId);
    if (!src) return;
    const g = roomGroup(below, src);
    if (!g) return;
    if (!copyFits(below, g, fl, 0, 0)) return;
    let ids = [];
    change((pl, here) => { ids = copyGroup(below, g, here, 0, 0, { defaultFloor: type.floor }); }, { tidy: false });
    mouseRef.current = { ...(mouseRef.current || {}), ghost: null };
    if (ids[0]) setSel({ kind: 'room', id: ids[0] });
  };

  const turning = useRef(null), onChosen = useRef(null); turning.current ||= wheelTurn(); onChosen.current ||= wheelOn();
  const onWheel = (e) => {
    const d = dragRef.current; // the object you are dragging turns
    if (d?.kind === 'item' && !isZoom(e)) {
      const by = turning.current(e), fl = curFloor(), it = by && (fl.items || []).find((x) => x.id === d.id); if (!it || it.kind === WINDING) return;
      const was = { x: it.x, y: it.y, rot: it.rot }; if (d.clear === undefined) d.clear = !isThrough(fl, it); it.rot = turnBy(it.rot, by);
      const at = e.altKey ? null : placeClear(fl, it); if (at && !at.fits && d.clear) { Object.assign(it, was); return; } if (at?.fits) { it.x = at.x; it.y = at.y; }
      d.moved = true; if (!it.d3?.on) followMounts(fl.items); redraw(); return;
    }
    if (stamp && tool === 'object' && !isZoom(e)) { const by = turning.current(e); if (by) setStamp((s) => s && { ...s, rot: turnBy(s.rot, by) }); return; } // and a copy about to be put down
    if (!d && sel?.kind === 'item' && !isZoom(e) && onChosen.current(e, () => { const it = hitItemAt(toPlan(e)); return it?.id === sel.id && it.kind !== WINDING; })) { // and the chosen object, with the pointer on it
      const by = turning.current(e), it = by && (curFloor().items || []).find((x) => x.id === sel.id); if (!it) return; liveItem({ rot: turnBy(it.rot, by) }, e.altKey); clearTimeout(spunTimer.current); spunTimer.current = setTimeout(spunDone, 700); return;
    }
    const r = canvasRef.current.getBoundingClientRect();
    const v = viewRef.current;
    const k = Math.exp(-e.deltaY * 0.0015);
    const c = Math.max(Math.min(3, NEAREST_OUT), Math.min(160, v.c * k));
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    v.ox = mx - ((mx - v.ox) * c) / v.c;
    v.oy = my - ((my - v.oy) * c) / v.c;
    v.c = c;
    redraw();
  };
  // Scrolling the page would fight the zoom.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return undefined;
    const stop = (e) => e.preventDefault();
    el.addEventListener('wheel', stop, { passive: false });
    return () => el.removeEventListener('wheel', stop);
  }, []);

  // ── keys ──
  // A floorplan can only hold so much: try the copy out first, furniture and all.
  const copyFits = (from, group, to, dx, dy) => {
    const p = planRef.current, trial = clonePlan(p), at = (f) => trial.floors[p.floors.indexOf(f)];
    copyGroup(at(from), group, at(to), dx, dy, { defaultFloor: type.floor });
    if (serializePlan(trial).length <= PLAN_FULL) return true;
    toast({ title: 'This floorplan is full', description: 'There is no room left for this copy and the things in it. Take something out, or make another floorplan.', variant: 'destructive' });
    return false;
  };
  // Copy the selected room beside itself, or to the same place on another floor.
  const duplicateSelected = (toFloorId = null) => {
    const fl = curFloor(), p = planRef.current;
    const isBuilding = sel?.kind === 'building';
    const many = sel?.kind === 'multi', room = (sel?.kind === 'room' || isBuilding) && fl.rooms.find((r) => r.id === sel.id);
    const to = toFloorId ? p.floors.find((f) => f.id === toFloorId) : fl;
    const group = many ? groupOf(sel) : room && (isBuilding ? buildingOf(fl, room.id) : roomGroup(fl, room));
    if (!group || !to) return;
    let dx = 0, dy = 0, grew = 0;
    if (to === fl) {
      const [x0, y0, x1, y1] = group.box;
      // Everything already drawn on this floor, so the copy lands clear of it all.
      const all = [...fl.nodes.map((n) => [n.x, n.y]), ...fl.walls.filter((w) => w.c).map((w) => w.c), ...(fl.items || []).map((it) => [it.x, it.y])];
      const ax1 = Math.max(...all.map((q) => q[0])), ay1 = Math.max(...all.map((q) => q[1]));
      const w = Math.ceil(x1 - x0), h = Math.ceil(y1 - y0);
      const right = Math.ceil(ax1 + 1 - x0), down = Math.ceil(ay1 + 1 - y0);
      // To the right of everything; else below everything; else the sheet grows to the right.
      if (x0 + right + w <= p.cols) dx = right;
      else if (y0 + down + h <= p.rows) dy = down;
      else { dx = right; grew = Math.min(MAX_SIDE, Math.ceil(x0 + dx + w) + 1); }
    }
    if (!copyFits(fl, group, to, dx, dy)) return;
    if (grew > p.cols) p.cols = grew;
    let ids = [];
    // The copied rooms keep their names (with "(copy)" on the same floor), and the copy is selected.
    const keep = room?.id, had = new Set((to.items || []).map((x) => x.id));
    const rename = (n) => (to === fl && !isBuilding && !many ? `${n} (copy)` : n);
    change(() => { ids = copyGroup(fl, group, to, dx, dy, { rename, defaultFloor: type.floor }); }, { tidy: false });
    if (to !== fl) setFloorId(to.id);
    if (grew) fit();
    if (many) { const now = refreshFloor(curFloor(), type.floor, false) || curFloor(), inRooms = new Set(now.rooms.filter((x) => ids.includes(x.id)).flatMap((x) => roomItems(now, x).map((q) => q.id))); setSel(filled({ kind: 'multi', rooms: ids, walls: [], items: (now.items || []).filter((x) => !had.has(x.id) && !inRooms.has(x.id)).map((x) => x.id) })); return; }
    const first = to.rooms.find((r) => ids.includes(r.id) && fl.rooms.find((o) => o.id === keep)?.name === r.name) || to.rooms.find((r) => ids.includes(r.id));
    setSel(first ? { kind: isBuilding ? 'building' : 'room', id: first.id } : null);
  };
  // ── copy, cut and paste: on this plan, another one, or in a room in 3D (see lib/pasteboard.js) ──
  const whoseWorld = world?.id || map.world_id || '';
  const copyOut = (cut = false) => {
    const fl = curFloor(), M = metresOf(planRef.current), says = (n) => toast({ title: `${n} ${cut ? 'cut' : 'copied'}`, description: 'Paste it with ⌘V or Ctrl V: here, on another floor or floorplan, or in a room in 3D.' }), big = (s) => s[0].toUpperCase() + s.slice(1);
    if (sel?.kind === 'opening') {
      const w = fl.walls.find((x) => x.id === sel.wall), o = w?.openings?.find((x) => x.id === sel.id); if (!o) return;
      setCopied(packOpening(copyOpening(o, { ...besideWall(w.id), long: wallLength(wallSamples(w, nodeMap(fl))) }), M)); if (cut) deleteSelected(); says(openingKind(o.kind).label); return;
    }
    const ids = sel?.kind === 'item' ? [sel.id] : sel?.kind === 'multi' && !sel.rooms.length && !sel.walls.length ? sel.items : [], items = (fl.items || []).filter((x) => ids.includes(x.id));
    if (!items.length) { toast(sel ? { title: 'Copy works for doors, windows and objects', description: `To copy ${sel.kind === 'multi' ? 'rooms with everything in them' : sel.kind === 'point' || sel.kind === 'wall' ? 'a whole room' : 'this, with everything in it'}, use Duplicate (⌘D or Ctrl D).` } : { title: 'Nothing is selected', description: 'Click a door, a window or an object first, then copy it.' }); return; }
    setCopied(packThings(items, M, { paintOf: paintOn, cut, world: whoseWorld })); if (cut) deleteSelected(); says(big(copiedName(getCopied())));
  };
  // Furniture lands under the pointer, or in the middle of the chosen room or of what can be seen; a door or window waits for a click on a wall
  const pasteIn = (byKey = false) => {
    const c = getCopied(); if (!c) { toast({ title: 'Nothing copied yet', description: 'Click a door, a window or an object, then copy it.' }); return; } const M = metresOf(planRef.current);
    if (c.kind === 'opening') { const back = openCopy?.back || tool; setTool('door'); setOpenCopy({ ...unpackOpening(c, M), back }); toast({ title: `Paste: ${copiedName(c)}`, description: 'Click a wall where it should go. Keep clicking for more, all the same size; Esc to stop.' }); return; }
    const fl = curFloor(), all = unpackThings(c, M, whoseWorld), el = wrapRef.current, v = viewRef.current, mouse = byKey && mouseRef.current?.p, face = sel?.kind === 'room' && fl._faces?.rooms.find((f) => f.roomId === sel.id), one = all.list.length === 1, r = (n) => Math.round(n * 1000) / 1000;
    const want = mouse || face?.label || [(el.clientWidth / 2 - v.ox) / v.c, (el.clientHeight / 2 - v.oy) / v.c], to = one ? itemSnap(want).p : want, half = (n) => (snapOn ? Math.round(n * 2) / 2 : n); let [dx, dy] = one ? [to[0] - all.x, to[1] - all.y] : [half(to[0] - all.x), half(to[1] - all.y)];
    const lead = all.list[0].it; for (let i = 0; i < 40 && (fl.items || []).some((q) => q.kind === lead.kind && Math.hypot(q.x - lead.x - dx, q.y - lead.y - dy) < 0.05); i++) { dx += 0.5; dy += 0.5; } // pasted again on the same spot: beside the last one
    let big = 0; for (const { it } of all.list) { // (what hangs on something copied with it goes where that goes)
      const at = [it.x + dx, it.y + dy], was = [it.x, it.y]; it.x = r(at[0]); it.y = r(at[1]); if (it.d3?.on) { it.d3.on.x = r(it.d3.on.x + it.x - was[0]); it.d3.on.y = r(it.d3.on.y + it.y - was[1]); continue; }
      if (it.kind === WINDING && one) { Object.assign(it, followWalls(fl, type.key, M, it, at)); } const free = placeClear(fl, it, it.x, it.y, at); it.x = free.x; it.y = free.y; if (!free.fits) big++;
    }
    const ids = all.list.map((x) => x.it.id); setTool('select'); setSeveral(null); change((pl, f) => { f.items = [...(f.items || []), ...all.list.map((x) => x.it)]; for (const x of all.list) putPaint(f, x.it, x.paint); }, { tidy: false });
    if (!(curFloor().items || []).some((x) => x.id === ids[0])) return; putDown(c); setSel(one ? { kind: 'item', id: ids[0] } : { kind: 'multi', rooms: [], walls: [], items: ids });
    toast(big ? { title: one ? 'That is bigger than the space here' : 'Some of it is bigger than the space here', description: 'It goes through a wall. Make it smaller, turn it, or drag it somewhere else.' } : { title: `Pasted ${copiedName(c)}`, description: one ? 'Drag it where you want it.' : 'Drag any one of them to move them all.' });
  };
  const copyRow = <>
    <button onClick={() => copyOut()} className="flex items-center gap-1 underline" style={fg} title="Copy, to paste here, on another floor or floorplan, or in a room in 3D (⌘C or Ctrl C)"><Copy className="h-3.5 w-3.5" /> Copy</button>
    <button onClick={() => copyOut(true)} className="flex items-center gap-1 underline" style={fg} title="Take it out here, to paste it somewhere else (⌘X or Ctrl X)"><Scissors className="h-3.5 w-3.5" /> Cut</button>
  </>;
  // Put a point in a wall, near p (or in the middle of it), and select it so it can be dragged.
  const newPoint = (w, p, pick = true) => {
    const nodes = nodeMap(curFloor()), sm = wallSamples(w, nodes), s = p ? sAtT(sm, nearestOnWall(w, nodes, p).t) : wallLength(sm) / 2;
    if (!addPoint(clonePlan(planRef.current).floors[planRef.current.floors.indexOf(curFloor())], w.id, s)) { toast({ title: 'There is no space for a point here', description: 'The wall is too short, or its doors and windows fill it.' }); return; }
    let n = null; change((pl, f) => { n = addPoint(f, w.id, s); });
    if (n && pick && curFloor().nodes.some((q) => q.id === n.id)) setSel({ kind: 'point', id: n.id });
    return n && curFloor().nodes.some((q) => q.id === n.id) ? n : null; // (none if the plan was too full to keep it)
  };
  // Take out a point: the two walls that meet there become one. Not where that would lose a room.
  const deletePoint = (id) => {
    const p = planRef.current, fl = curFloor(), ends = wallsAt(fl, id), no = (description) => toast({ title: 'This point has to stay', description });
    if (ends.length === 1) { change((pl, f) => deleteWalls(f, [ends[0].id])); setSel(null); return; }
    if (ends.length > 2) { no(`${ends.length} walls meet here. Delete all but two of them first.`); return; }
    const trial = clonePlan(p).floors[p.floors.indexOf(fl)], joined = removePoint(trial, id);
    if (joined) refreshFloor(trial, type.floor);
    if (!joined || fl.rooms.some((r) => !trial.rooms.some((q) => q.id === r.id))) { no('Without it, a room here would no longer be closed in.'); return; }
    change((pl, f) => { removePoint(f, id); });
    setSel(null); // (not the joined wall: its bending dot would sit where the point was, as if it were still there)
  };
  const deleteSelected = () => {
    const fl = curFloor();
    if (sel?.kind === 'point') { deletePoint(sel.id); return; }
    if (sel?.kind === 'pool') { if (!pools.dropPoint()) { change((p, f) => { f.pools = (f.pools || []).filter((q) => q.id !== sel.id); }, { tidy: false }); setSel(null); } return; }
    if (sel?.kind === 'wall') change((p, f) => deleteWalls(f, [sel.id]));
    else if (sel?.kind === 'item') change((p, f) => { f.items = (f.items || []).filter((x) => x.id !== sel.id); }, { tidy: false });
    else if (sel?.kind === 'opening') change((p, f) => { const w = f.walls.find((x) => x.id === sel.wall); if (w) w.openings = w.openings.filter((x) => x.id !== sel.id); }, { tidy: false });
    else if (sel?.kind === 'multi') {
      change((p, f) => {
        const gone = new Set(sel.items), wet = new Set(poolsIn(f, new Set(sel.rooms))); f.pools = (f.pools || []).filter((q) => !wet.has(q));
        for (const id of sel.rooms) {
          const room = f.rooms.find((r) => r.id === id);
          if (!room) continue;
          for (const it of roomItems(f, room)) gone.add(it.id);
          deleteRoomWalls(f, room, f._faces);
          refreshFloor(f, type.floor);
        }
        deleteWalls(f, sel.walls);
        f.items = (f.items || []).filter((it) => !gone.has(it.id));
      });
    } else if (sel?.kind === 'building') {
      const b = buildingOf(fl, sel.id);
      if (b) change((p, f) => { const wet = new Set(poolsIn(f, b.roomIds)); f.pools = (f.pools || []).filter((q) => !wet.has(q)); deleteWalls(f, [...b.wallIds]); f.items = (f.items || []).filter((it) => !b.itemIds.has(it.id)); });
    } else if (sel?.kind === 'room') {
      const room = fl.rooms.find((r) => r.id === sel.id);
      // the room's furniture goes with it
      if (room) change((p, f) => { const gone = new Set(roomItems(f, room).map((it) => it.id)); const wet = new Set(poolsIn(f, new Set([room.id]))); f.pools = (f.pools || []).filter((q) => !wet.has(q)); deleteRoomWalls(f, room, f._faces); f.items = (f.items || []).filter((it) => !gone.has(it.id)); });
    }
    setSel(null);
  };
  // a small step over the land: 10 cm or 4 inches, with Shift a metre or 3 feet
  const stepPlace = ([x, y], far) => { const v = viewRef.current, by = (far ? 1 : 0.1) * (planRef.current.unit_label === 'm' ? 1 : far ? 0.9144 : 1.016) / metresOf(planRef.current); v.ox += x * by * v.c; v.oy += y * by * v.c; ground.slide([x * by, y * by]); ground.done(true); redraw(); };
  useEffect(() => {
    const down = (e) => {
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.code === 'Space') { spaceRef.current = true; e.preventDefault(); return; }
      const mod = e.metaKey || e.ctrlKey, hand = editing && pasteKey(e);
      if (hand) { e.preventDefault(); if (hand === 'paste') pasteIn(true); else copyOut(hand === 'cut'); return; }
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); undoRedo(e.shiftKey ? 1 : -1); return; }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); undoRedo(1); return; }
      if (!mod && rulerRef.current && (editing ? tool === 'ruler' : viewRuler)) {
        if (e.key === 'Escape') { clearRuler(); return; }
        if (e.key === 'Enter') { const r = rulerRef.current; if (r.pts.length > 1) keepRuler(); return; }
      }
      const step = editing && tool === 'place' && !mod && !e.altKey && { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], spin = editing && tool === 'place' && !mod && { '[': -1, '{': -15, ']': 1, '}': 15 }[e.key];
      if (step) { e.preventDefault(); stepPlace(step, e.shiftKey); return; }
      if (spin) { e.preventDefault(); ground.turnTo(ground.turn + spin); return; }
      const go = editing && ['room', 'building', 'multi', 'wall', 'item'].includes(sel?.kind) && !chainRef.current && !e.altKey && !mod && { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (go) { e.preventDefault(); const far = e.shiftKey ? 5 : snapOn ? 0.5 : 0.1; nudge(go[0] * far, go[1] * far); return; }
      if (mod && editing && e.key.toLowerCase() === 'a') { e.preventDefault(); const fl = curFloor(), roomed = new Set(fl.rooms.flatMap((x) => x.walls || [])), inRooms = new Set(fl.rooms.flatMap((x) => roomItems(fl, x).map((q) => q.id))); setTool('select'); setSel(filled({ kind: 'multi', rooms: fl.rooms.map((x) => x.id), walls: fl.walls.filter((w) => !roomed.has(w.id)).map((w) => w.id), items: (fl.items || []).filter((x) => !inRooms.has(x.id)).map((x) => x.id) })); return; }
      if (mod && editing && e.key.toLowerCase() === 'd' && ['room', 'building', 'multi'].includes(sel?.kind)) { e.preventDefault(); duplicateSelected(); return; }
      if (mod && editing && e.key.toLowerCase() === 'd' && sel?.kind === 'item') { e.preventDefault(); copyItem((curFloor().items || []).find((x) => x.id === sel.id)); return; }
      if (mod && editing && e.key.toLowerCase() === 'd' && sel?.kind === 'opening') { e.preventDefault(); copySelected(); return; }
      if (e.key === 'Escape' && stamp) { setStamp(null); return; }
      if (e.key === 'Escape' && openCopy) { stopCopies(); return; }
      if (tool === 'pool' && pools.drawing() && (e.key === 'Escape' || e.key === 'Enter' || e.key === 'Backspace')) { e.preventDefault(); if (e.key === 'Enter') pools.finish(); else pools.cancel(); return; }
      if (e.key === 'Escape' && midPick) { setMidPick(false); return; }
      if (mod || e.altKey || !editing) return;
      if (e.key === 'Escape' || e.key === 'Enter') {
        if (chainRef.current) { if (chainRef.current.end && e.key === 'Escape') { chainRef.current = { ...chainRef.current, end: null }; redraw(); } else finishChain(); return; }
        if (e.key === 'Escape') { if (sel) setSel(null); else setSeveral(null); }
        return;
      }
      const t = TOOLS.find((x) => x.key === e.key.toLowerCase());
      if (t) { setTool(t.k); return; }
      if (e.key.toLowerCase() === 'c' && tool === 'wall') { setWallMode((v) => (v === 'straight' ? 'curved' : 'straight')); chainRef.current = null; return; }
      const turn = { '[': -1, '{': -1, ']': 1, '}': 1 }[e.key]; // (with Shift they are braces)
      if (turn && sel?.kind === 'item') {
        const step = turn * (e.shiftKey ? 90 : 15);
        const it = curFloor().items.find((x) => x.id === sel.id); if (it) updItemRef.current({ rot: (((it.rot || 0) + step) % 360 + 360) % 360 });
        return;
      }
      if (e.key.toLowerCase() === 'f' && sel?.kind === 'item') { flipItem(e.shiftKey ? 'y' : 'x', true); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); deleteSelected(); }
    };
    const up = (e) => { if (e.code === 'Space') spaceRef.current = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  });

  // the colours of what is chosen, in its drawing and in its room
  const hued = !editing || !floor ? [] : sel?.kind === 'item' ? (floor.items || []).filter((x) => x.id === sel.id) : sel?.kind === 'multi' ? (floor.items || []).filter((x) => sel.items.includes(x.id)) : [];
  const lookAt = (it) => { const f = floor._faces && roomFaceAt(floor._faces, [it.x, it.y]); return f ? floor.rooms.find((q) => q.id === f.roomId)?.look : undefined; }, inRoom = usePieceHues(hued.map((it) => ({ item: it, look: lookAt(it), like: stairTheme(plan, floor, it, type.key) })), type.key), huesHere = (it) => huesOf(it, inRoom(it));

  if (!plan || !floor) return <div ref={wrapRef} className="absolute inset-0" />;

  // A lore card link for a room or object: the card (open it, or unlink), or
  // a button to link one.
  const setLore = (target, loreId, title) => change((p, fl) => {
    if (target.kind === 'room') {
      const r = fl.rooms.find((x) => x.id === target.id);
      if (!r) return;
      if (loreId) { r.lore_id = loreId; if (title && (!r.name || /^Room \d+$/.test(r.name))) r.name = title; } else delete r.lore_id;
    } else {
      const it = (fl.items || []).find((x) => x.id === target.id);
      if (!it) return;
      if (loreId) { it.lore_id = loreId; if (title && !it.label) it.label = title; } else delete it.lore_id;
    }
  }, { tidy: false });
  const loreRow = (target) => {
    if (target.lore_id) {
      const card = cards.get(target.lore_id);
      return (
        <div className="mb-2 flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs" style={{ ...border, ...fg }}>
          <BookOpen className="h-3.5 w-3.5 shrink-0" style={{ color: '#6d3f99' }} />
          <span className="min-w-0 flex-1 truncate" title="Linked lore card">{card?.title || 'Lore card'}</span>
          {onOpenCard && <button onClick={() => onOpenCard(target.lore_id)} className="shrink-0 underline">Open</button>}
          {editing && <button onClick={() => setLore(target, null)} className="shrink-0 rounded p-0.5 hover:bg-[hsl(var(--muted))]" title="Unlink the card (the card itself is kept)"><Unlink className="h-3.5 w-3.5" /></button>}
        </div>
      );
    }
    if (!editing) return null;
    return (
      <button onClick={() => setLinkFor(target)} className="mb-2 flex items-center gap-1 text-xs underline" style={fg}>
        <BookOpen className="h-3.5 w-3.5" /> Link a lore card
      </button>
    );
  };
  const handleLinkCard = async (choice) => {
    const target = linkFor;
    setLinkFor(null);
    if (!target || !choice) return;
    try {
      let card = choice.card || null;
      if (choice.newCard) {
        const { title, category } = choice.newCard;
        card = category === 'location'
          ? await createLocationCard({ worldId: map.world_id, universeId, title, fields: { Continent: continentName } })
          : await base44.entities.LoreEntry.create({ world_id: map.world_id, universe_id: universeId, title, category, structured_fields: JSON.stringify(withTemplate(category, {})) });
        setCards((prev) => new Map(prev).set(card.id, card));
      }
      if (card) setLore(target, card.id, card.title);
    } catch (err) {
      console.error(err);
    }
  };

  const faces = floor._faces;
  const room = sel?.kind === 'room' ? floor.rooms.find((r) => r.id === sel.id) : null;
  const roomFace = room ? faces.rooms.find((f) => f.roomId === room.id) : null;
  const wall = sel?.kind === 'wall' ? floor.walls.find((w) => w.id === sel.id) : null;
  const pointWalls = sel?.kind === 'point' && floor.nodes.some((n) => n.id === sel.id) ? wallsAt(floor, sel.id).length : 0;
  const building = sel?.kind === 'building' ? buildingOf(floor, sel.id) : null;
  const pool = sel?.kind === 'pool' ? (floor.pools || []).find((x) => x.id === sel.id) : null;
  const item = sel?.kind === 'item' ? (floor.items || []).find((x) => x.id === sel.id) : null;
  const openingWall = sel?.kind === 'opening' ? floor.walls.find((w) => w.id === sel.wall) : null;
  const opening = openingWall?.openings?.find((o) => o.id === sel.id) || null;
  const nb = neighbours();
  // A piece that is turned, resized or moved stays out of the walls: it moves over, or stops where there is no more room.
  const shapes = (patch) => ['x', 'y', 'w', 'h', 'rot'].some((k) => k in patch);
  const updItem = (patch) => {
    const was = (curFloor().items || []).find((x) => x.id === sel.id), to = was && shapes(patch) && was.kind !== WINDING ? changeClear(curFloor(), was, { ...was, ...patch }) : null; if (to?.stopped) toast({ title: 'w' in patch || 'h' in patch ? 'That is as big as it can be here' : 'There isn’t room for that here', description: 'It would go through a wall.' });
    change((p, fl) => { const it = (fl.items || []).find((x) => x.id === sel.id); if (it) Object.assign(it, patch, to ? { x: to.it.x, y: to.it.y, w: to.it.w, h: to.it.h, rot: to.it.rot } : null); }, { tidy: false });
  };
  updItemRef.current = updItem;
  // Things on this floor that go through a wall, from before walls kept them out; looked for again after each change
  const stuckIn = () => { const now = histRef.current.list[histRef.current.index], c = stuckRef.current; if (c.now !== now || c.floor !== floor.id) stuckRef.current = { now, floor: floor.id, ids: allThrough(floor).map((x) => x.id) }; return stuckRef.current.ids; };
  const unstick = () => {
    const ids = stuckIn(); let big = null, n = 0; change((p, fl) => { for (const it of fl.items) { if (!ids.includes(it.id)) continue; const at = placeClear(fl, it); if (at.fits) { it.x = at.x; it.y = at.y; n++; } else big ||= it; } }, { tidy: false }); if (big) { setTool('select'); setSel({ kind: 'item', id: big.id }); }
    toast({ title: `${n} ${n === 1 ? 'thing' : 'things'} moved out of the walls`, description: big ? `${itemName(big)} is bigger than the space it is in, so it was left alone. Make it smaller, turn it, or make the room bigger.` : 'Undo puts them back.' });
  };
  const liveItem = (patch, through = false) => live((p, fl) => {
    const it = (fl.items || []).find((x) => x.id === sel.id); if (!it) return; if (!('rot' in patch) || through) { Object.assign(it, patch); return; }
    const from = turnFrom.current?.id === it.id ? turnFrom.current : (turnFrom.current = { ...it }), to = changeClear(fl, from, { ...from, ...patch }); if (!to.stopped) Object.assign(it, patch, { x: to.it.x, y: to.it.y }); // (always from where it was when the slider was taken, so it doesn't creep away from the wall)
  });
  // how high the rooms on either side of a wall are: { tall, most } for its doors and windows
  const besideWall = (id) => { const fl = curFloor(), usual = highOf(type.key), own = (fl._faces?.rooms || []).filter((f) => f.walls.has(id)).map((f) => fl.rooms.find((r) => r.id === f.roomId)).filter((r) => r && !r.open), high = (of) => (own.length ? Math.max(...own.map(of)) : usual), shared = (r) => { const host = roofOver(fl, r.id)?.host; return host && host !== r; }; return { tall: Math.min(1.7, high((r) => (shared(r) ? usual : highOf(type.key, r))) / 2.8), most: high((r) => highOver(fl, r, type.key)) - 0.22 }; };
  // a cave's mouth is made to suit the wall it goes in: { sd, width, hi }; nothing for the other kinds
  const ownFor = (w, p) => { if (openCopy) { const { tall, most } = besideWall(w.id); return openingLike(openCopy, tall, most); } const M = metresOf(planRef.current), nodes = nodeMap(curFloor()), sm = wallSamples(w, nodes), own = suitTo(openKind, clearAt(w, sm, sAtT(sm, nearestOnWall(w, nodes, p).t), 0.65 / M) * M, besideWall(w.id).most + 0.22, mouthSeed.current); return own ? { ...own, width: own.width / M } : {}; };
  // where on this wall it can go, or null; a copy isn't made narrower to fit
  const spotFor = (w, p, own) => (openCopy && own.width > wallLength(wallSamples(w, nodeMap(curFloor()))) * 0.95 + 1e-6 ? null : openingT(w, p, own.width || openingKind(openKind).width / metresOf(planRef.current)));
  const copySelected = () => {
    const fl = curFloor(), w = fl.walls.find((x) => x.id === sel?.wall), o = w?.openings?.find((x) => x.id === sel.id); if (!o) return;
    setTool('door'); setOpenCopy({ ...copyOpening(o, { ...besideWall(w.id), long: wallLength(wallSamples(w, nodeMap(fl))) }), back: openCopy?.back || tool });
    toast({ title: `Copied ${openingKind(o.kind).label.toLowerCase()}`, description: 'Click a wall where the copy should go. Keep clicking for more, all the same size; Esc to stop.' });
  };
  const stopCopies = () => { if (mouseRef.current) mouseRef.current.doorAt = null; setTool(openCopy.back); };
  const updOpening = (patch) => {
    const w0 = curFloor().walls.find((w) => w.id === sel.wall), was = w0?.openings?.find((x) => x.id === sel.id); if (!was) return; const { tall } = besideWall(sel.wall), clean = (o) => { for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k]; return o; }, sm = wallSamples(w0, nodeMap(curFloor()));
    if ((patch.lo != null || patch.hi != null || patch.width || patch.kind) && !roomFor(w0, sm, clean({ ...was, ...patch }), tall) && roomFor(w0, sm, was, tall)) { toast({ title: 'It would cover the one beside it', description: 'Windows can share a piece of wall where one is wholly above the other.' }); return; }
    change((p, fl) => { const w = fl.walls.find((x) => x.id === sel.wall), o = w?.openings?.find((x) => x.id === sel.id); if (!o) return; clean(Object.assign(o, patch)); w.openings = pinBeside(w.openings, o, sm, tall); }, { tidy: false });
  };
  const updRoom = (patch) => change((p, fl) => { Object.assign(fl.rooms.find((x) => x.id === room.id), patch); }, { tidy: false });
  const fenceAt = (w) => ({ home: type.key, up: floor.level > 0, inner: !!w && (floor._faces?.rooms || []).filter((f) => f.walls.has(w.id) && floor.rooms.find((r) => r.id === f.roomId)?.open).length > 1, roofed: !!w && (floor._faces?.rooms || []).some((f) => f.walls.has(w.id) && floor.rooms.some((r) => r.id === f.roomId && !r.open)) }); // where a fence stands
  const styleRoomWalls = (patch) => live((p, fl) => { for (const w of roomWalls(fl, room)) w.style = { ...w.style, ...patch }; });
  const styleWall = (patch) => live((p, fl) => { const w = fl.walls.find((x) => x.id === sel.id); if (w) w.style = { ...w.style, ...patch }; });
  const wallLen = wall ? (() => {
    const pts = wallPoints(wall, nodeMap(floor), 32);
    let L = 0;
    for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return L;
  })() : 0;
  const floors = floorsTopDown(plan);
  const addFloor = (dir) => {
    if (isShip(type.key)) { let id = null; change((p) => { id = addDeck(p, type.key, dir).id; }, { tidy: false }); setFloorId(id); setSel(null); chainRef.current = null; return; }
    const levels = plan.floors.map((f) => f.level);
    const level = dir > 0 ? Math.max(...levels) + 1 : Math.min(...levels) - 1;
    const name = dir > 0 ? (type.key === 'tower' ? `Storey ${level + 1}` : `Floor ${level + 1}`)
      : (type.key === 'cave' || type.key === 'dungeon' ? `Level ${1 - level}` : level === -1 ? 'Cellar' : `Basement ${-level}`);
    const f = refreshFloor(blankFloor(name, level), type.floor, false);
    change((p) => { p.floors.push(f); }, { tidy: false });
    setFloorId(f.id);
    setSel(null);
    chainRef.current = null;
  };
  const removeFloor = async (f) => {
    if (plan.floors.length < 2) return;
    if (f.walls.length && !(await confirmDialog({ title: `Delete “${f.name}”?`, message: 'Its walls and rooms are deleted with it. You can undo this straight afterwards.', confirmLabel: 'Delete floor', danger: true }))) return;
    change((p) => { p.floors = p.floors.filter((x) => x.id !== f.id); }, { tidy: false });
    if (f.id === floor.id) setFloorId(floorsTopDown(planRef.current).find((x) => x.level <= 0)?.id || planRef.current.floors[0].id);
    setSel(null);
  };
  const renameFloor = async (f) => {
    const name = await promptDialog({ title: 'Floor name', defaultValue: f.name });
    if (name?.trim()) change((p) => { p.floors.find((x) => x.id === f.id).name = name.trim(); }, { tidy: false });
  };
  const resize = async () => {
    const txt = await promptDialog({ title: 'Sheet size in squares (width × height)', message: `Up to ${MAX_SIDE.toLocaleString()} × ${MAX_SIDE.toLocaleString()}. The drawing stays in the middle. The sheet also grows by itself as you draw past its edge.`, defaultValue: `${plan.cols} × ${plan.rows}` });
    const m = txt && txt.match(/(\d+)\D+(\d+)/);
    if (m) { change((p) => { const was = planMiddle(p, type.key).at; resizePlan(p, +m[1], +m[2]); const now = planMiddle(p, type.key).at; ground.shift(now[0] - was[0], now[1] - was[1]); }, { tidy: false }); fit(); }
  };
  const at = histRef.current.list[histRef.current.index]; if (editing && (fillRef.current.at !== at || !at)) fillRef.current = { at, part: Math.round(planFill(plan) * 100) }; const fullness = fillRef.current.part;
  const toolInfo = TOOLS.find((t) => t.k === tool);
  const h = histRef.current;
  const sub = (k, label, Icon, active, onClick, title) => (
    <button key={k} onClick={onClick} title={title} className="flex h-8 items-center gap-1.5 rounded-md px-2.5 font-medium" style={active ? on : muted}>
      <Icon className="h-4 w-4" /> {label}
    </button>
  );
  const sectionTitle = (t) => <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider" style={muted}>{t}</p>;

  return (
    <div className="absolute inset-0 flex">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b p-2 text-xs" style={{ ...border, ...muted }}>
          {onBack && parent && (
            <button onClick={onBack} className="flex h-8 items-center gap-1 rounded-md px-2 font-medium hover:bg-[hsl(var(--muted))]" style={fg} title={`Back to ${parent.name}`}>
              <ChevronLeft className="h-4 w-4" /> {parent.name}
            </button>
          )}
          <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
            {[{ k: true, label: 'Edit', icon: Pencil }, { k: false, label: 'View', icon: Eye }].map(({ k, label, icon: Icon }) => (
              <button key={label} onClick={() => { setEditing(k); setSel(null); chainRef.current = null; }}
                className="flex h-8 items-center gap-1.5 rounded-md px-2.5 font-medium" style={editing === k ? on : muted}>
                <Icon className="h-4 w-4" /> {label}
              </button>
            ))}
          </div>
          {!editing && (
            <button onClick={() => setViewRuler((v) => !v)} title="Measure distances: click from point to point (double-click to finish), or drag a line. Each one stays until you delete it."
              className="flex h-8 items-center gap-1.5 rounded-md px-2.5 font-medium" style={viewRuler ? on : { ...muted, background: 'hsl(var(--muted))' }}>
              <Ruler className="h-4 w-4" /> Ruler
            </button>
          )}
          {floor.rulers?.length > 0 && (measuring || !editing) && (
            <button onClick={() => dropRulers()} title="Delete every ruler on this floor. The cross beside a ruler deletes just that one." className="flex h-8 items-center gap-1.5 rounded-md px-2.5 font-medium" style={{ ...muted, background: 'hsl(var(--muted))' }}>
              <Eraser className="h-4 w-4" /> Delete {floor.rulers.length > 1 ? `all ${floor.rulers.length} rulers` : 'the ruler'}
            </button>
          )}
          {editing && (
            <>
              <button onClick={() => undoRedo(-1)} disabled={h.index <= 0} className="rounded-md p-2 hover:bg-[hsl(var(--muted))] disabled:opacity-30" title="Undo (⌘Z)"><Undo2 className="h-4 w-4" /></button>
              <button onClick={() => undoRedo(1)} disabled={h.index >= h.list.length - 1} className="rounded-md p-2 hover:bg-[hsl(var(--muted))] disabled:opacity-30" title="Redo (⇧⌘Z)"><Redo2 className="h-4 w-4" /></button>
              <button onClick={() => pasteIn()} disabled={!pasteable} className="rounded-md p-2 hover:bg-[hsl(var(--muted))] disabled:opacity-30" aria-label="Paste" title={pasteable ? `Paste ${copiedName(pasteable)} (⌘V or Ctrl V)` : 'Paste: copy a door, a window or an object first'}><ClipboardPaste className="h-4 w-4" /></button>
            </>
          )}
          <ToolMenu label="Display" icon={SlidersHorizontal} title="Fit the plan in view, the grid and snapping" items={[
            { label: 'Fit the plan in view', icon: Maximize, run: fit }, '-',
            { label: 'Grid', hint: 'Show the squares', on: showGrid, run: () => setShowGrid((g) => !g) },
            editing && { label: 'Snapping', hint: 'Doors, objects, guides and dragged corners line up by themselves. Wall corners always go on the grid; drag to place one off it.', on: snapOn, run: () => setSnapOn((v) => !v) },
          ]} />
          {editing && (
            <div className="flex flex-wrap gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
              {TOOLS.filter((t) => t.k !== 'place' || ground.pin).map(({ k, label, icon: Icon, key }) => sub(k, label, Icon, tool === k, () => setTool(k), `${label} (${key.toUpperCase()})`))}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-2 py-1.5 text-[11px]" style={{ ...border, ...muted }}>
          {editing && tool === 'select' && (
            <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
              {sub('several', 'Select several', BoxSelect, !!several, () => setSeveral((v) => (v ? null : 'buildings')), 'Choose several buildings, rooms or objects and move them together')}
              {several && sub('buildings', 'Buildings', Building2, several === 'buildings', () => setSeveral('buildings'), 'A click chooses a whole building')}
              {several && sub('rooms', 'Rooms', Square, several === 'rooms', () => setSeveral('rooms'), 'A click chooses one room or object')}
            </div>
          )}
          {editing && tool === 'wall' && (
            <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
              {sub('straight', 'Straight', PenLine, wallMode === 'straight', () => { setWallMode('straight'); chainRef.current = null; }, 'Straight walls (C to switch)')}
              {sub('curved', 'Curved', Spline, wallMode === 'curved', () => { setWallMode('curved'); chainRef.current = null; }, 'Curved walls: click the end, then click again to set the bend (C to switch)')}
              {sub('circle', 'Circle', CircleDot, wallMode === 'circle', () => { setWallMode('circle'); chainRef.current = null; }, 'A round room: press at its centre and drag out')}
              {sub('cave-walls', 'Cave', Mountain, caveWalls, () => setCaveWalls((v) => !v), 'Draw rough cave rock walls, like a cave room\'s (works with straight, curved and circle)')}
            </div>
          )}
          {editing && tool === 'room' && (
            <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
              {sub('rect', 'Rectangle', Square, shape === 'rect', () => setShape('rect'), 'Rectangular rooms')}
              {sub('round', 'Oval', Circle, shape === 'round', () => setShape('round'), 'Oval rooms, from corner to corner')}
              {sub('circle', 'Circle', CircleDot, shape === 'circle', () => setShape('circle'), 'Circular rooms: press at the centre and drag out')}
              {sub('cave', 'Cave', Mountain, shape === 'cave', () => setShape('cave'), 'A natural cave chamber with rough rock walls (a different shape each time)')}
              {sub('hull', 'Hull', Ship, shape === 'hull', () => setShape('hull'), 'A ship’s hull: drag along the length of the ship (its bow points the way of the longer side)')}
              {sub('fenced', 'Fenced', Fence, fenced, () => setFenced((v) => !v), 'Fenced open-air rooms: yards, gardens and courtyards (click to switch on or off)')}
            </div>
          )}
          {editing && tool === 'door' && (
            <>
              {openCopy && <p className="mb-2 rounded-md border p-2 text-xs" style={border}>Click a wall to put in another {openingKind(openCopy.o.kind).label.toLowerCase()}, just as big. <button className="underline" onClick={stopCopies}>Stop</button></p>}
              <DoorPicker value={openCopy ? openCopy.o.kind : openKind} onChange={(k) => { setOpenCopy(null); setOpenKind(k); }} unitLabel={plan.unit_label} home={type.key} />
            </>
          )}
          {editing && tool === 'pool' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex gap-1 rounded-lg p-1" style={{ background: 'hsl(var(--muted))' }}>
                {sub('free', 'Draw', Spline, pools.shape === 'free', () => pools.setShape('free'), 'Any shape, point by point, with the same curves as roads')}
                {sub('rect', 'Rectangle', Square, pools.shape === 'rect', () => pools.setShape('rect'), 'Drag from corner to corner')}
                {sub('oval', 'Oval', Circle, pools.shape === 'oval', () => pools.setShape('oval'), 'Drag from corner to corner')}
              </div>
              <select value={pools.kind} onChange={(e) => pools.setKind(e.target.value)} aria-label="Kind of water" className="h-7 rounded-md border bg-transparent px-1.5" style={{ ...border, ...fg }}>{POOL_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              {pools.shape === 'free' && <RoadCurve compact value={pools.curve} onChange={pools.setCurve} />}
            </div>
          )}
          {editing && tool === 'object' && (
            <ObjectPicker value={itemKind} onChange={(k) => { setStamp(null); setItemKind(k); }} />
          )}
          <p className="min-w-[min(28rem,100%)] flex-1 px-1">{editing && tool === 'select' && several ? `Click ${several === 'buildings' ? 'buildings' : 'rooms and objects'} to add or take away, or drag a box around them. Then drag any one of them to move them all together (arrow keys work too).` : editing ? toolInfo.hint : 'Drag to move around, scroll to zoom, click a room to see it.'}</p>
        </div>
        <div ref={wrapRef} className="relative min-h-0 flex-1 overflow-hidden" style={{ background: 'hsl(var(--muted))' }}>
          <canvas ref={canvasRef} className="absolute inset-0 touch-none"
            style={{ cursor: dragRef.current?.kind === 'pan' ? 'grabbing' : (editing ? tool === 'ruler' : viewRuler) ? 'crosshair' : (!editing || tool === 'pan') ? 'grab' : tool === 'place' ? 'move' : tool === 'select' ? 'default' : 'crosshair' }}
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { if (dragRef.current?.kind === 'ground' && dragRef.current.moved) ground.done(); dragRef.current = null; redraw(); }}
            onPointerLeave={() => { if (!dragRef.current) { mouseRef.current = null; redraw(); } }}
            onDoubleClick={onDoubleClick} onWheel={onWheel} onContextMenu={(e) => e.preventDefault()} />
          {midPick && editing && tool === 'select' && (
            <div className="absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-2 rounded-md px-3 py-1.5 text-xs shadow" style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', border: '1px solid hsl(var(--border))' }}>
              <CircleDot className="h-3.5 w-3.5" /> Click a wall to put a point halfway between its two ends
              <button className="rounded px-2 py-0.5 font-medium" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }} onClick={() => setMidPick(false)}>Done</button>
            </div>
          )}
          <div className="pointer-events-none absolute bottom-3 right-3 rounded-md px-2 py-1 text-[11px]" style={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', border: '1px solid hsl(var(--border))' }}>
            {floor.name} · 1 square = {plan.unit} {plan.unit_label}
            <span className="ml-2" style={{ color: saveState === 'error' ? 'hsl(var(--destructive))' : 'hsl(var(--muted-foreground))' }}>
              {saveState === 'saving' ? '· Saving…' : saveState === 'error' ? '· Not saved — trying again' : '· Saved'}
            </span>
          </div>
        </div>
      </div>

      <aside className="w-64 shrink-0 overflow-y-auto border-l p-3 text-sm" style={{ ...border, background: 'hsl(var(--sidebar-background))', color: 'hsl(var(--sidebar-foreground))' }}>
        {sectionTitle('Building')}
        <select value={type.key} onChange={(e) => onUpdateMap({ building_type: e.target.value })} disabled={!editing}
          className="mb-2 h-8 w-full rounded-md border bg-transparent px-2 text-sm" style={{ ...border, ...fg }}>
          {BUILDING_TYPES.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
        </select>
        {type.key === 'vehicle' && (
          <label className="mb-2 flex items-center gap-2 text-xs" style={muted} title="Its wheels, engine, horses, sails or balloon on the 3D map. The front is on the right of the plan.">
            <span className="shrink-0">Vehicle</span>
            <select value={plan.vehicle || ''} disabled={!editing} onChange={(e) => change((p) => { if (e.target.value) p.vehicle = e.target.value; else delete p.vehicle; }, { tidy: false })}
              className="h-7 min-w-0 flex-1 rounded border bg-transparent px-1 text-xs" style={{ ...border, ...fg }}>
              <option value="">Plain, no wheels</option>
              {WAYS.filter(([w]) => VEHICLES.some((v) => v.on === w)).map(([w, l]) => <optgroup key={w} label={l}>{VEHICLES.filter((v) => v.on === w).map((v) => <option key={v.key} value={v.key}>{v.label}</option>)}</optgroup>)}
            </select>
          </label>)}
        {editing && type.key === 'vehicle' && vehicleOf(plan)?.kinds && (
          <select value="" onChange={(e) => { const kind = e.target.value; if (kind) { let id = null; change((p) => { id = addCar(p, kind)?.id; }, { tidy: false }); if (id) setFloorId(id); setSel(null); chainRef.current = null; } }}
            className="mb-2 h-8 w-full rounded-md border bg-transparent px-2 text-xs" style={{ ...border, ...fg }} title="Joined to the back of the train, furnished">
            <option value="">Add a car at the back…</option>
            {vehicleOf(plan).kinds.map((k) => <option key={k} value={k}>{CARS[k].label}</option>)}
          </select>)}
        {hasRoofForm(type.key) && (
          <label className="mb-2 flex items-center gap-2 text-xs" style={muted} title="What the building’s roof is like where it stands on the 3D map">
            <span className="shrink-0">Roof</span>
            <select value={plan.top || ''} disabled={!editing} onChange={(e) => change((p) => { if (e.target.value) p.top = e.target.value; else delete p.top; }, { tidy: false })}
              className="h-7 min-w-0 flex-1 rounded border bg-transparent px-1 text-xs" style={{ ...border, ...fg }}>
              {ROOF_FORMS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>)}
        {editing && type.key !== 'vehicle' && <React.Suspense fallback={null}><PlanOuter plan={plan} type={type.key} onChange={(v) => change((p) => { if (v) p.outer = v; else delete p.outer; }, { tidy: false })} /></React.Suspense>}
        <label className="mb-2 flex items-center gap-2 text-xs" style={muted}>
          <span className="shrink-0">Drawing style</span>
          <select value={plan.style || 'parchment'} disabled={!editing} onChange={(e) => change((p) => { p.style = e.target.value; }, { tidy: false })}
            className="h-7 min-w-0 flex-1 rounded border bg-transparent px-1 text-xs" style={{ ...border, ...fg }}>
            {PLAN_STYLES.map((st) => <option key={st.key} value={st.key}>{st.label}</option>)}
          </select>
        </label>
        <div className="mb-4 flex items-center gap-2 text-xs" style={muted}>
          <span>1 square =</span>
          <input type="number" min="0.1" step="0.5" value={plan.unit} disabled={!editing}
            onChange={(e) => { const v = parseFloat(e.target.value); if (v > 0) change((p) => { p.unit = v; }, { tidy: false }); }}
            className="h-7 w-16 rounded border bg-transparent px-1 text-xs" style={{ ...border, ...fg }} />
          <select value={plan.unit_label} disabled={!editing} title="Shows the same plan in the other unit: nothing changes size" onChange={(e) => change((p) => { p.unit = unitIn(p.unit, p.unit_label, e.target.value); p.unit_label = e.target.value; }, { tidy: false })}
            className="h-7 rounded border bg-transparent px-1 text-xs" style={{ ...border, ...fg }}>
            <option value="ft">ft</option><option value="m">m</option>
          </select>
          {editing && <button onClick={resize} className="ml-auto underline" title="Change the size of the sheet">{plan.cols}×{plan.rows}</button>}
        </div>
        <button onClick={() => askSaveHouse({ map: { ...map, canvas_data: serializePlan(planRef.current) }, universeId })} className="-mt-1 mb-4 flex h-8 w-full items-center justify-center gap-1.5 rounded-md border text-xs font-medium hover:bg-[hsl(var(--muted))]" style={border} title="Puts a copy of it among the ready-made houses, to place as often as you like, in any world"><BookmarkPlus className="h-3.5 w-3.5" /> Save as ready-made</button>
        {editing && <div className="-mt-2 mb-4 text-xs" style={muted} title="The size of the sheet takes no storage. Walls, rooms, doors and furniture do."><div className="flex justify-between"><span>Storage used</span><span>{fullness < 1 ? '<1' : fullness}%</span></div><div className="mt-1 h-1.5 overflow-hidden rounded-full" style={{ background: 'hsl(var(--muted))' }}><div className="h-full rounded-full" style={{ width: `${Math.min(100, Math.max(1, fullness))}%`, background: fullness > 85 ? '#e0793b' : 'hsl(var(--primary))' }} /></div></div>}

        <div className="mb-1 flex items-center justify-between">
          {sectionTitle(isShip(type.key) ? 'Decks' : 'Floors')}
          {editing && (
            <span className="flex gap-0.5">
              <button onClick={() => addFloor(1)} className="rounded p-1 hover:bg-[hsl(var(--muted))]" title={isShip(type.key) ? 'Add a deck above, with the same outline and a way up' : 'Add a floor above'}><ArrowUpToLine className="h-3.5 w-3.5" /></button>
              <button onClick={() => addFloor(-1)} className="rounded p-1 hover:bg-[hsl(var(--muted))]" title={isShip(type.key) ? 'Add a deck below, with the same outline and a way down' : 'Add a floor below (cellar, basement or lower level)'}><ArrowDownToLine className="h-3.5 w-3.5" /></button>
            </span>
          )}
        </div>
        <div className="mb-2 space-y-0.5">
          {floors.map((f) => (
            <div key={f.id} className="group flex items-center gap-1 rounded-md" style={f.id === floor.id ? on : {}}>
              <button onClick={() => { setFloorId(f.id); setSel(null); chainRef.current = null; }} onDoubleClick={() => editing && renameFloor(f)}
                className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left" title={editing ? 'Double-click to rename' : undefined}>
                <span className="truncate">{f.name}</span>
                <span className="ml-auto shrink-0 text-[10px] opacity-70">{floorLabel(f.level)}</span>
              </button>
              {editing && plan.floors.length > 1 && (
                <button onClick={() => removeFloor(f)} className="shrink-0 rounded p-1 opacity-0 group-hover:opacity-70" title="Delete this floor"><Trash2 className="h-3.5 w-3.5" /></button>
              )}
            </div>
          ))}
        </div>
        <label className="mb-4 flex items-center gap-2 text-xs" style={muted}>
          <input type="checkbox" checked={showBelow} onChange={(e) => setShowBelow(e.target.checked)} /> Show the floor below faintly
        </label>
        <label className="-mt-3 mb-4 flex items-center gap-2 text-xs" style={muted}>
          <input type="checkbox" checked={showAbove} onChange={(e) => setShowAbove(e.target.checked)} /> Show the floor above faintly
        </label>
        <PlanGroundPanel ground={ground} editing={editing} placing={editing && tool === 'place'} onPlacing={(v) => setTool(v ? 'place' : 'select')} border={border} muted={muted} fg={fg} />
        {editing && stuckIn().length > 0 && (
          <button onClick={unstick} className="-mt-2 mb-4 w-full rounded-md border px-2 py-1.5 text-left text-xs hover:bg-[hsl(var(--muted))]" style={{ ...border, ...fg }} title="Each one moves to the nearest place where it fits">
            {stuckIn().length} {stuckIn().length === 1 ? 'thing goes' : 'things go'} through a wall. <span className="underline">Move {stuckIn().length === 1 ? 'it' : 'them'} clear</span>
          </button>
        )}

        {editing && (tool === 'wall' || tool === 'room') && !sel && (
          <div className="mb-4 rounded-lg border p-2" style={border}>
            {sectionTitle('New walls')}
            <StyleEditor at={fenceAt(null)} value={newStyle} fence={tool === 'room' && fenced ? yardStyle : undefined} onLive={(patch) => setNewStyle((s) => ({ ...s, ...patch }))} onCommit={() => {}} />
          </div>
        )}

        {room && (
          <div className="mb-4 rounded-lg border p-2" style={border}>
            {sectionTitle('Selected room')}
            {editing ? (
              <input key={`${room.id}:${room.name}`} defaultValue={room.name} onBlur={(e) => e.target.value !== room.name && updRoom({ name: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} placeholder="Room name"
                className="mb-2 h-8 w-full rounded-md border bg-transparent px-2 text-sm" style={{ ...border, ...fg }} />
            ) : <p className="mb-1 font-medium">{room.name || 'Unnamed room'}</p>}
            {loreRow({ kind: 'room', id: room.id, lore_id: room.lore_id, title: /^Room \d+$/.test(room.name || '') ? '' : room.name, category: 'location', what: 'room' })}
            <button type="button" onClick={() => enterRoom(room)} disabled={entering} title="Stand in this room in 3D, with these walls, doors and windows, and arrange what is in it"
              className="mb-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-md text-xs font-semibold disabled:opacity-60" style={{ background: 'hsl(var(--primary))', color: 'hsl(var(--primary-foreground))' }}>
              <View className="h-4 w-4" /> {entering ? 'Opening…' : 'Enter this room in 3D'}
            </button>
            <OfficeHere map={map} floorId={floor.id} room={room} />
            {roomFace && (
              <p className="mb-2 text-xs" style={muted}>
                {+(roomFace.area * plan.unit * plan.unit).toFixed(1)} sq {plan.unit_label} · {roomWalls(floor, room).length} walls
              </p>
            )}
            {editing && (
              <>
                <label className="mb-2 flex items-center gap-2 text-xs" style={fg} title={map.building_type === 'dock' ? 'Open to the sky. With a floor of Water it is a berth, where boats float' : 'An open-air area with a fence for walls: a yard, garden or courtyard'}>
                  <input type="checkbox" checked={!!room.open}
                    onChange={(e) => change((p, fl) => { const r = fl.rooms.find((x) => x.id === room.id); if (!r) return; setRoomOpen(fl, r, e.target.checked); if (e.target.checked && !r.floor_color && !fl.dock) r.floor = 'grass'; }, { tidy: false })} />
                  <Fence className="h-3.5 w-3.5" /> Open air ({map.building_type === 'dock' ? 'a deck, or a berth on the water' : 'yard, garden or courtyard'})
                </label>
                <OpenBelowToggle plan={plan} floor={floor} room={room} home={type.key} change={change} style={fg} />
                <p className="mb-1 text-xs" style={muted}>Floor</p>
                <div className="mb-3 grid grid-cols-3 gap-1">
                  {FLOOR_MATERIALS.map((m) => (
                    <button key={m.key} onClick={() => updRoom({ floor: m.key })} title={m.label}
                      className="flex flex-col items-center gap-0.5 rounded-md p-1 text-[10px] hover:bg-[hsl(var(--muted))]"
                      style={room.floor === m.key ? { outline: '2px solid hsl(var(--primary))' } : {}}>
                      <span className="h-5 w-full rounded-sm border" style={{ ...border, background: m.color }} />
                      <span className="w-full truncate text-center">{m.label}</span>
                    </button>
                  ))}
                </div>
                <p className="mb-1 text-xs" style={muted}>Floor colour</p>
                <div className="mb-3 flex flex-wrap items-center gap-1">
                  {FLOOR_COLORS.map((col) => (
                    <button key={col} onClick={() => updRoom({ floor_color: col })} title={col} className="h-5 w-5 rounded-full border"
                      style={{ background: col, borderColor: 'hsl(var(--border))', outline: room.floor_color === col ? '2px solid hsl(var(--primary))' : 'none', outlineOffset: 1 }} />
                  ))}
                  <label className="relative h-5 w-5 cursor-pointer overflow-hidden rounded-full border" style={{ ...border, background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }} title="Any colour">
                    <input type="color" value={room.floor_color || FLOOR_MATERIALS.find((m) => m.key === room.floor)?.color || '#cbc4b5'}
                      onChange={(e) => live((p, fl) => { const r = fl.rooms.find((x) => x.id === room.id); if (r) r.floor_color = e.target.value; })} onBlur={remember}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                  </label>
                  {room.floor_color && <button onClick={() => updRoom({ floor_color: undefined })} className="ml-1 text-[10px] underline" style={muted}>Pattern’s own colour</button>}
                </div>
                <p className="mb-1 text-xs" style={muted}>Outline</p>
                <StyleEditor at={fenceAt(roomWalls(floor, room).find((w) => isFence(w.style)))} value={(room.open ? roomWalls(floor, room).find((w) => isFence(w.style)) : null)?.style || roomWalls(floor, room)[0]?.style} fence={roomWalls(floor, room).find((w) => isFence(w.style))?.style} onLive={styleRoomWalls} onCommit={remember} />
                <p className="mb-3 mt-1 text-[10px]" style={muted}>A wall shared with another room takes the look last given to it.</p>
                <div className="mb-2 flex items-center gap-1 text-xs" style={muted}>
                  <span>Turn room</span>
                  <button onClick={(e) => change((p, fl) => rotateRoom(fl, fl.rooms.find((r) => r.id === room.id), e.shiftKey ? -90 : -22.5))}
                    className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="Turn left 22.5° (Shift: 90°)"><RotateCcw className="h-3.5 w-3.5" /></button>
                  <button onClick={(e) => change((p, fl) => rotateRoom(fl, fl.rooms.find((r) => r.id === room.id), e.shiftKey ? 90 : 22.5))}
                    className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="Turn right 22.5° (Shift: 90°)"><RotateCw className="h-3.5 w-3.5" /></button>
                  <span className="text-[10px]">22.5° a click; Shift for 90°</span>
                </div>
                <button onClick={() => setSel({ kind: 'building', id: room.id })} className="mb-2 flex items-center gap-1 text-xs underline" style={fg}
                  title="Select every room joined to this one (or double-click a room)">
                  <Building2 className="h-3.5 w-3.5" /> Select whole building
                </button>
                <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                  <button onClick={() => duplicateSelected()} className="flex items-center gap-1 rounded-md border px-2 py-1 hover:bg-[hsl(var(--muted))]" style={{ ...border, ...fg }}
                    title="Copy this room beside it, with its walls, doors, windows and furniture (⌘D)">
                    <Copy className="h-3.5 w-3.5" /> Duplicate
                  </button>
                  {plan.floors.length > 1 && (
                    <select value="" onChange={(e) => e.target.value && duplicateSelected(e.target.value)}
                      className="h-7 min-w-0 flex-1 rounded-md border bg-transparent px-1 text-xs" style={{ ...border, ...fg }} title="Copy this room, with everything in it, to the same place on another floor">
                      <option value="">Copy to floor…</option>
                      {floorsTopDown(plan).filter((f) => f.id !== floor.id).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                  )}
                </div>
                <button onClick={deleteSelected} className="flex items-center gap-1 text-xs" style={{ color: 'hsl(var(--destructive))' }}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete room
                </button>
              </>
            )}
          </div>
        )}

        {item && (
          <div className="mb-4 rounded-lg border p-2" style={border}>
            {sectionTitle(item.kind === 'decor' ? itemName({ ...item, label: '' }) : itemDef(item.kind).label)}
            {editing ? (
              <>
                <input key={`${item.id}:${item.label || ''}`} defaultValue={item.label || ''} onBlur={(e) => e.target.value !== (item.label || '') && updItem({ label: e.target.value })}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} placeholder="Label (optional)"
                  className="mb-2 h-8 w-full rounded-md border bg-transparent px-2 text-sm" style={{ ...border, ...fg }} />
                {loreRow({ kind: 'item', id: item.id, lore_id: item.lore_id, title: item.label || '', category: 'artifact', what: itemName({ ...item, label: '' }).toLowerCase() })}
                <div className="mb-2 flex items-center gap-1 text-xs" style={muted}>
                  <span>Size</span>
                  <input type="number" min="0.2" step="0.1" value={item.w} onChange={(e) => { const v = parseFloat(e.target.value); if (v > 0) updItem({ w: v }); }}
                    className="h-7 w-14 rounded border bg-transparent px-1 text-xs" style={{ ...border, ...fg }} />
                  <span>×</span>
                  <input type="number" min="0.2" step="0.1" value={item.h} onChange={(e) => { const v = parseFloat(e.target.value); if (v > 0) updItem({ h: v }); }}
                    className="h-7 w-14 rounded border bg-transparent px-1 text-xs" style={{ ...border, ...fg }} />
                  <span>squares</span>
                </div>
                <div className="mb-2 flex items-center gap-1 text-xs" style={muted}>
                  <span>Turn</span>
                  <button onClick={() => updItem({ rot: (((item.rot || 0) - 90) % 360 + 360) % 360 })} className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="Turn left 90° (Shift+[)"><RotateCcw className="h-3.5 w-3.5" /></button>
                  <input type="range" min="0" max="345" step="15" value={item.rot || 0} onChange={(e) => liveItem({ rot: Number(e.target.value) })} onPointerUp={() => { turnFrom.current = null; remember(); }} className="min-w-0 flex-1" />
                  <button onClick={() => updItem({ rot: ((item.rot || 0) + 90) % 360 })} className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="Turn right 90° (Shift+])"><RotateCw className="h-3.5 w-3.5" /></button>
                  <span className="w-8 tabular-nums">{item.rot || 0}°</span>
                </div>
                {canFlip(item.kind) && (
                  <div className="mb-2 grid grid-cols-2 gap-1 text-xs" style={muted} role="group" aria-label="Flip">
                    <span className="col-span-2">Flip</span>
                    {(item.kind === WINDING ? [['x', FlipHorizontal2, 'Climb the other way round', 'F']] : [['x', FlipHorizontal2, 'Left/right', 'F'], ['y', FlipVertical2, 'Top/bottom', 'Shift+F']]).map(([way, I, l, key]) => {
                      const same = !flipStairs(item, way);
                      return <button key={way} type="button" onClick={() => flipItem(way)} disabled={same} title={same ? 'They look the same flipped this way' : `${item.kind === WINDING ? 'The same foot, up the other way' : `Swap ${l.toLowerCase().replace('/', ' and ')}`} (${key})`} className={`${item.kind === WINDING ? 'col-span-2 ' : ''}flex items-center justify-center gap-1 whitespace-nowrap rounded-md border px-1 py-1 hover:bg-[hsl(var(--muted))] disabled:opacity-50`} style={{ ...border, ...fg }}><I className="h-3.5 w-3.5" /> {l}</button>;
                    })}
                  </div>
                )}
                {(() => {
                  const f = roomAt([item.x, item.y]);
                  const mid = f && roomMiddles(null).find((r) => r.roomId === f.roomId);
                  if (!mid) return null;
                  const there = Math.abs(mid.cx - item.x) < 1e-6 && Math.abs(mid.cy - item.y) < 1e-6;
                  return (
                    <button onClick={() => updItem({ x: mid.cx, y: mid.cy })} disabled={there}
                      className="mb-2 flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-[hsl(var(--muted))] disabled:opacity-50" style={{ ...border, ...fg }}
                      title="Move it to the middle of the room it is in">
                      <CircleDot className="h-3.5 w-3.5" /> {there ? 'Centred in room' : 'Centre in room'}
                    </button>
                  );
                })()}
                {item.kind === WINDING && <StairFields item={item.d3 || {}} onChange={(patch) => { const next = { ...item, d3: tidyStage({ ...item.d3, ...patch }) }; updItem(followWalls(floor, type.key, metresOf(plan), next, footOf(item)) || { d3: next.d3 }); }} className="mb-3 text-xs" fieldClass="rounded border bg-transparent px-2 py-1" />}
                {isStage(item) && <StageFields item={{ q: item.kind, ...item.d3 }} onChange={(patch) => updItem({ d3: tidyStage({ ...item.d3, ...patch }) })} className="mb-3 text-xs" fieldClass="rounded border bg-transparent px-2 py-1" />}
                {isBanner(item.kind === 'decor' ? item.d3 : { k: 'plan', q: item.kind }) && <BannerPicture key={item.id} src={item.d3?.src} fit={item.d3?.bf} className="mb-3 text-xs" button="flex items-center justify-center gap-1.5 rounded border px-2 py-1" field="rounded border bg-transparent px-2 py-1"
                  onPick={(src) => updItem({ d3: { ...item.d3, src } })} onFit={(bf) => updItem({ d3: tidyStage({ ...item.d3, bf }) })} onRemove={() => updItem({ d3: tidyStage({ ...item.d3, src: undefined, bf: undefined }) })} />}
                {isThemed(item.kind) ? <StairMakeFields kind={item.kind} fl={item.d3?.fl} sm={item.d3?.sm} onChange={(to) => updItem({ d3: tidyStage({ ...item.d3, ...to }) })} className="mb-3 text-xs" fieldClass="rounded border bg-transparent px-2 py-1" /> : canMatchFloor(item.kind) && <label className="mb-3 flex items-center gap-2 text-xs"><input type="checkbox" checked={!!item.d3?.fl} onChange={(e) => updItem({ d3: tidyStage({ ...item.d3, fl: e.target.checked ? 1 : undefined }) })} /> Match the room&apos;s floor</label>}
                {hasRail(item.kind, item.d3?.ra) && <StairRailFields bare={bareRail(item.kind)} down={linkDirs(item).includes('down')} stage={isStage(item)} value={item.d3?.rl} onChange={(rl) => updItem({ d3: tidyStage({ ...item.d3, rl }) })} className="mb-3 text-xs" />}
                {(() => {
                  // Each part of the object (its main colour, wood, linen, metal…) can be coloured on its own.
                  const parts = huesHere(item), partOf = (key) => parts.find((x) => x.key === key);
                  const part = parts.some((x) => x.key === itemPart) ? itemPart : 'main';
                  const isSet = (key) => !!hueOf(item, partOf(key));
                  const colourOf = (key) => (key === 'main' && floorUnder(floor, item)) || hueOf(item, partOf(key)) || partOf(key).col;
                  const patch = (key, col) => ({ ...huePatch(item, partOf(key), col), ...(key === 'main' && item.d3?.fl ? { d3: tidyStage({ ...item.d3, fl: undefined }) } : {}) });
                  const cur = colourOf(part);
                  return (
                    <>
                      <p className="mb-1 text-xs" style={muted}>{parts.length > 1 ? 'Colours' : 'Colour'}</p>
                      {parts.length > 1 && (
                        <div className="mb-1.5 flex flex-wrap gap-1">
                          {parts.map((x) => (
                            <button key={x.key} onClick={() => setItemPart(x.key)} className="flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px]"
                              style={{ ...border, ...(part === x.key ? { outline: '2px solid hsl(var(--primary))' } : {}), ...fg }} title={`Colour the ${x.label.toLowerCase()}`}>
                              <span className="h-3 w-3 rounded-sm border" style={{ ...border, background: colourOf(x.key) }} />
                              {x.label}{isSet(x.key) ? ' •' : ''}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="mb-2 flex flex-wrap items-center gap-1">
                        {ITEM_COLORS.map((col) => (
                          <button key={col} onClick={() => updItem(patch(part, col))} className="h-5 w-5 rounded-full border"
                            style={{ background: col, borderColor: 'hsl(var(--border))', outline: isSet(part) && cur === col ? '2px solid hsl(var(--primary))' : 'none', outlineOffset: 1 }} />
                        ))}
                        <label className="relative h-5 w-5 cursor-pointer overflow-hidden rounded-full border" style={{ ...border, background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }} title="Any colour">
                          <input type="color" value={cur} onChange={(e) => liveItem(patch(part, e.target.value))} onBlur={remember} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                        </label>
                        {isSet(part) && <button onClick={() => updItem(patch(part, undefined))} className="ml-1 text-[10px] underline" style={muted}>Reset</button>}
                      </div>
                      {parts.length > 1 && parts.some((x) => isSet(x.key)) && (
                        <button onClick={() => updItem(plainHues(item))} className="mb-2 text-[10px] underline" style={muted}>Reset all colours</button>
                      )}
                    </>
                  );
                })()}
              </>
            ) : (
              <>
                {item.label && <p className="mb-1 font-medium">{item.label}</p>}
                {loreRow({ kind: 'item', id: item.id, lore_id: item.lore_id, title: item.label || '', category: 'artifact', what: 'object' })}
              </>
            )}
            {isLink(item) && (
              <div className="mb-2 text-xs" style={muted}>
                {editing && (
                  <label className="mb-1 flex items-center gap-2">Goes
                    <select value={item.to || linkDirs(item)[0]} onChange={(e) => updItem({ to: e.target.value })} className="h-7 flex-1 rounded border bg-transparent px-1 text-xs" style={{ ...border, ...fg }}>
                      <option value="up">Up{nb.up ? ` to ${nb.up.name}` : ' (no floor above yet)'}</option>
                      <option value="down">Down{nb.down ? ` to ${nb.down.name}` : ' (no floor below yet)'}</option>
                      {item.kind !== 'trapdoor' && <option value="both">Up and down</option>}
                    </select>
                  </label>
                )}
                {linkDirs(item).map((dir) => (nb[dir] ? (
                  <button key={dir} className="mr-3 underline" onClick={() => { setFloorId(nb[dir].id); setSel(null); }}>Go {item.to === 'both' ? `${dir} ` : ''}to {nb[dir].name}</button>
                ) : <span key={dir} className="mr-3">Add a floor {dir === 'down' ? 'below' : 'above'} for these to lead to.</span>))}
              </div>
            )}
            {editing && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                {copyRow}
                <button onClick={() => copyItem(item)} className="flex items-center gap-1 underline" style={fg} title="Copy it, then click where the copy should go (⌘D)">
                  <CopyPlus className="h-3.5 w-3.5" /> Duplicate
                </button>
                <button onClick={deleteSelected} className="flex items-center gap-1" style={{ color: 'hsl(var(--destructive))' }}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            )}
          </div>
        )}

        {opening && editing && (
          <OpeningPanel key={`${opening.id}:${opening.kind}`} opening={opening} plan={plan} {...besideWall(sel.wall)} update={updOpening} copyRow={copyRow} onCopy={copySelected} onRemove={deleteSelected}
            leads={world && canLink(opening) ? sidesOf(floor, sel.wall).map((side) => ({ side, name: side === OUT ? 'From outside' : `From ${roomLabel(floor.rooms.find((r) => r.id === side))}`, link: linkOf(opening, side), open: () => setLinking({ f: floor.id, wall: sel.wall, id: sel.id, side }) })) : []} />
        )}

        {sel?.kind === 'multi' && editing && (() => {
          const rooms = floor.rooms.filter((r) => sel.rooms.includes(r.id));
          const wallIds = new Set([...sel.walls, ...rooms.flatMap((r) => r.walls || [])]);
          const walls = floor.walls.filter((w) => wallIds.has(w.id));
          const items = (floor.items || []).filter((it) => sel.items.includes(it.id));
          const setRooms = (patch) => change((p, fl) => {
            for (const r of fl.rooms) if (sel.rooms.includes(r.id)) for (const [k, v] of Object.entries(patch)) { if (v === undefined) delete r[k]; else r[k] = v; }
          }, { tidy: false });
          const styleWalls = (patch) => live((p, fl) => { for (const w of fl.walls) if (wallIds.has(w.id)) w.style = { ...w.style, ...patch }; });
          const parts = [];
          for (const it of items) for (const pt of huesHere(it)) { const had = parts.find((x) => x.key === pt.key), now = hueOf(it, pt) || pt.col; if (!had) parts.push({ ...pt, now }); else if (had.now !== now) had.now = null; } // now: the colour they all have
          const part = parts.some((x) => x.key === multiPart) ? multiPart : 'main';
          const setPart = (key, col) => change((p, fl) => {
            for (const it of fl.items || []) {
              if (!sel.items.includes(it.id)) continue;
              const pt = huesHere(it).find((x) => x.key === key); if (pt) Object.assign(it, huePatch(it, pt, col));
            }
          }, { tidy: false });
          const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
          return (
            <div className="mb-4 rounded-lg border p-2" style={border}>
              {sectionTitle('Selected')}
              <p className="mb-2 text-xs" style={muted}>
                {[groupOf(sel).buildings > 1 && `${groupOf(sel).buildings} buildings`, rooms.length && count(rooms.length, 'room', 'rooms'), sel.walls.length && count(sel.walls.length, 'wall', 'walls'), items.length && count(items.length, 'object', 'objects')].filter(Boolean).join(' · ')}
              </p>
              <p className="mb-2 text-[10px]" style={muted}>Drag any one of them to move them all, or use the arrow keys (Shift for bigger steps). {several ? 'Click to add or take away; drag a box to add more.' : 'Shift-click to add or take away; Shift-drag a box to add more.'}</p>
              {!sel.rooms.length && !sel.walls.length && <div className="mb-2 flex gap-3 text-xs">{copyRow}</div>}
              <button onClick={() => duplicateSelected()} className="mb-3 flex items-center gap-1 text-xs underline" style={fg}><Copy className="h-3.5 w-3.5" /> Duplicate them all</button>
              {rooms.length > 0 && (
                <>
                  <p className="mb-1 text-xs" style={muted}>Floor</p>
                  <div className="mb-2 grid grid-cols-3 gap-1">
                    {FLOOR_MATERIALS.map((m) => (
                      <button key={m.key} onClick={() => setRooms({ floor: m.key })} title={m.label}
                        className="flex flex-col items-center gap-0.5 rounded-md p-1 text-[10px] hover:bg-[hsl(var(--muted))]"
                        style={rooms.every((r) => r.floor === m.key) ? { outline: '2px solid hsl(var(--primary))' } : {}}>
                        <span className="h-5 w-full rounded-sm border" style={{ ...border, background: m.color }} />
                        <span className="w-full truncate text-center">{m.label}</span>
                      </button>
                    ))}
                  </div>
                  <p className="mb-1 text-xs" style={muted}>Floor colour</p>
                  <div className="mb-3 flex flex-wrap items-center gap-1">
                    {FLOOR_COLORS.map((col) => (
                      <button key={col} onClick={() => setRooms({ floor_color: col })} title={col} className="h-5 w-5 rounded-full border"
                        style={{ background: col, borderColor: 'hsl(var(--border))', outline: rooms.every((r) => r.floor_color === col) ? '2px solid hsl(var(--primary))' : 'none', outlineOffset: 1 }} />
                    ))}
                    <label className="relative h-5 w-5 cursor-pointer overflow-hidden rounded-full border" style={{ ...border, background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }} title="Any colour">
                      <input type="color" value={rooms[0].floor_color || '#cbc4b5'}
                        onChange={(e) => live((p, fl) => { for (const r of fl.rooms) if (sel.rooms.includes(r.id)) r.floor_color = e.target.value; })} onBlur={remember}
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                    </label>
                    {rooms.some((r) => r.floor_color) && <button onClick={() => setRooms({ floor_color: undefined })} className="ml-1 text-[10px] underline" style={muted}>Patterns’ own colours</button>}
                  </div>
                </>
              )}
              {walls.length > 0 && (
                <>
                  <p className="mb-1 text-xs" style={muted}>{rooms.length ? 'Outlines' : 'Walls'}</p>
                  <div className="mb-3"><StyleEditor at={fenceAt(walls.find((w) => isFence(w.style)))} value={walls[0].style} fence={walls.find((w) => isFence(w.style))?.style} onLive={styleWalls} onCommit={remember} /><WallLook value={walls[0].style} onLive={styleWalls} onCommit={remember} /></div>
                </>
              )}
              {items.length > 0 && (
                <>
                  <p className="mb-1 text-xs" style={muted}>Object colours</p>
                  {parts.length > 1 && (
                    <div className="mb-1.5 flex flex-wrap gap-1">
                      {parts.map((x) => (
                        <button key={x.key} onClick={() => setMultiPart(x.key)} className="flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px]"
                          style={{ ...border, ...(part === x.key ? { outline: '2px solid hsl(var(--primary))' } : {}), ...fg }} title={x.now ? undefined : 'They have different colours'}>
                          <span className="h-3 w-3 rounded-sm border" style={{ ...border, background: x.now || 'repeating-linear-gradient(45deg, #888 0 2px, transparent 2px 4px)' }} />{x.label}</button>
                      ))}
                    </div>
                  )}
                  <div className="mb-2 flex flex-wrap items-center gap-1">
                    {ITEM_COLORS.map((col) => (
                      <button key={col} onClick={() => setPart(part, col)} className="h-5 w-5 rounded-full border" style={{ background: col, borderColor: 'hsl(var(--border))' }} />
                    ))}
                    <label className="relative h-5 w-5 cursor-pointer overflow-hidden rounded-full border" style={{ ...border, background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }} title="Any colour">
                      <input type="color" value={parts.find((x) => x.key === part)?.now || parts.find((x) => x.key === part)?.col || '#888888'} onChange={(e) => setPart(part, e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                    </label>
                    <button onClick={() => setPart(part, undefined)} className="ml-1 text-[10px] underline" style={muted}>Reset</button>
                  </div>
                  <p className="mb-3 text-[10px]" style={muted}>A part’s colour goes on every selected object that has that part.</p>
                </>
              )}
              <div className="flex items-center gap-3 text-xs">
                <button onClick={() => setSel(null)} className="underline" style={muted}>Clear selection</button>
                <button onClick={deleteSelected} className="flex items-center gap-1" style={{ color: 'hsl(var(--destructive))' }}><Trash2 className="h-3.5 w-3.5" /> Delete all</button>
              </div>
            </div>
          );
        })()}

        {building && (
          <div className="mb-4 rounded-lg border p-2" style={border}>
            {sectionTitle('Selected building')}
            <p className="mb-1 text-xs" style={muted}>
              {building.roomIds.size} room{building.roomIds.size === 1 ? '' : 's'}{building.itemIds.size ? ` · ${building.itemIds.size} object${building.itemIds.size === 1 ? '' : 's'}` : ''}
              {' · '}{+((building.box[2] - building.box[0]) * plan.unit).toFixed(1)} × {+((building.box[3] - building.box[1]) * plan.unit).toFixed(1)} {plan.unit_label}
            </p>
            <p className="mb-2 text-[10px]" style={muted}>
              {floor.rooms.filter((r) => building.roomIds.has(r.id)).map((r) => r.name || 'Unnamed room').join(', ')}
            </p>
            {editing && (
              <>
                <p className="mb-2 text-[10px]" style={muted}>Drag inside it to move it all. Click a room inside it to pick out just that room.</p>
                <div className="mb-2 flex items-center gap-1 text-xs" style={muted}>
                  <span>Turn building</span>
                  <button onClick={(e) => change((p, fl) => { const b = buildingOf(fl, sel.id); if (b) rotateGroup(fl, b, e.shiftKey ? -90 : -22.5); })}
                    className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="Turn left 22.5° (Shift: 90°)"><RotateCcw className="h-3.5 w-3.5" /></button>
                  <button onClick={(e) => change((p, fl) => { const b = buildingOf(fl, sel.id); if (b) rotateGroup(fl, b, e.shiftKey ? 90 : 22.5); })}
                    className="rounded p-1 hover:bg-[hsl(var(--muted))]" title="Turn right 22.5° (Shift: 90°)"><RotateCw className="h-3.5 w-3.5" /></button>
                </div>
                <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                  <button onClick={() => duplicateSelected()} className="flex items-center gap-1 rounded-md border px-2 py-1 hover:bg-[hsl(var(--muted))]" style={{ ...border, ...fg }}
                    title="Copy the whole building beside it (⌘D)">
                    <Copy className="h-3.5 w-3.5" /> Duplicate
                  </button>
                  {plan.floors.length > 1 && (
                    <select value="" onChange={(e) => e.target.value && duplicateSelected(e.target.value)}
                      className="h-7 min-w-0 flex-1 rounded-md border bg-transparent px-1 text-xs" style={{ ...border, ...fg }} title="Copy the building, with everything in it, to the same place on another floor">
                      <option value="">Copy to floor…</option>
                      {floorsTopDown(plan).filter((f) => f.id !== floor.id).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                  )}
                </div>
                <button onClick={deleteSelected} className="flex items-center gap-1 text-xs" style={{ color: 'hsl(var(--destructive))' }}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete building
                </button>
              </>
            )}
          </div>
        )}

        {pool && (
          <div className="mb-4 rounded-lg border p-2" style={border}>
            {sectionTitle('Selected water')}
            <PoolPanel pool={pool} point={pool.pts[sel.pt] ? sel.pt : undefined} unit={plan.unit} unitLabel={plan.unit_label} editing={!!editing} onDone={remember} onDelete={() => { change((p, f) => { f.pools = f.pools.filter((q) => q.id !== pool.id); }, { tidy: false }); setSel(null); }} onDropPoint={() => pools.dropPoint()}
              onChange={(patch, moving) => (moving ? live : (fn) => change(fn, { tidy: false }))((p, f) => { const q = f.pools.find((x) => x.id === pool.id); if (q) Object.assign(q, patch); })} />
          </div>
        )}
        {pointWalls > 0 && editing && (
          <div className="mb-4 rounded-lg border p-2" style={border}>
            {sectionTitle('Selected point')}
            <p className="mb-2 text-xs" style={muted}>{pointWalls === 1 ? 'The loose end of a wall.' : pointWalls === 2 ? 'Two walls meet here. Take the point out to make them one wall, so doors and windows can sit across it. Curves stay smooth.' : `${pointWalls} walls meet here, so this point has to stay.`} Drag the point to move it.</p>
            {pointWalls < 3 && <button onClick={deleteSelected} className="flex items-center gap-1 text-xs" style={{ color: 'hsl(var(--destructive))' }}><Trash2 className="h-3.5 w-3.5" /> {pointWalls === 1 ? 'Delete this wall' : 'Delete point'}</button>}
          </div>
        )}
        {wall && editing && (
          <div className="mb-4 rounded-lg border p-2" style={border}>
            {sectionTitle('Selected wall')}
            <p className="mb-2 text-xs" style={muted}>{+(wallLen * plan.unit).toFixed(1)} {plan.unit_label} long{wall.c ? ', curved' : ''}</p>
            <StyleEditor at={fenceAt(wall)} value={wall.style} onLive={styleWall} onCommit={remember} />
            {!isFence(wall.style) && <WallLook value={wall.style} onLive={styleWall} onCommit={remember} />}
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
              <button className="underline" onClick={() => change((p, fl) => {
                const w = fl.walls.find((x) => x.id === wall.id);
                if (w.c) { w.c = null; return; }
                const nodes = nodeMap(fl), a = nodes.get(w.a), b = nodes.get(w.b);
                const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
                w.c = bendThrough(a, b, [(a.x + b.x) / 2 + ((b.y - a.y) / L) * L * 0.2, (a.y + b.y) / 2 - ((b.x - a.x) / L) * L * 0.2]);
              })}>{wall.c ? 'Make straight' : 'Make curved'}</button>
              <button className="flex items-center gap-1 underline" title="Put a point in the middle of this wall. To put one somewhere else, double-click the wall there." onClick={() => newPoint(wall)}><Plus className="h-3.5 w-3.5" /> Add point</button>
              <button className="flex items-center gap-1 underline" title="Then click any wall to put a point halfway between its two ends; click as many walls as you like" onClick={() => { setSel(null); setMidPick(true); }}><CircleDot className="h-3.5 w-3.5" /> Split walls in half</button>
              <button onClick={deleteSelected} className="flex items-center gap-1" style={{ color: 'hsl(var(--destructive))' }}><Trash2 className="h-3.5 w-3.5" /> Delete wall</button>
            </div>
          </div>
        )}

        {sectionTitle('Rooms on this floor')}
        {floor.rooms.length === 0 ? (
          <p className="mb-3 text-xs" style={muted}>{editing ? 'None yet. Draw walls that close a loop, or use Room to drag one out.' : 'None yet.'}</p>
        ) : (
          <div className="mb-3 space-y-0.5">
            {floor.rooms.map((r) => (
              <div key={r.id} className="flex items-center rounded-md hover:bg-[hsl(var(--muted))]" style={sel?.kind === 'room' && r.id === sel.id ? { outline: '1px solid hsl(var(--primary))' } : {}}>
              <button onClick={() => setSel({ kind: 'room', id: r.id })} className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1 text-left text-xs">
                <span className="h-3 w-3 shrink-0 rounded-sm border" style={{ ...border, background: r.floor_color || FLOOR_MATERIALS.find((m) => m.key === r.floor)?.color }} />
                <span className="truncate">{r.name || 'Unnamed room'}</span>
              </button>
              <button onClick={() => enterRoom(r)} disabled={entering} className="rounded p-1.5 opacity-70 hover:opacity-100" title={`Enter ${r.name || 'this room'} in 3D`} aria-label={`Enter ${r.name || 'this room'} in 3D`}><View className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
        )}
      </aside>
      {(() => { // a door that leads to a door somewhere else
        const o = linking && editing && plan.floors.find((f) => f.id === linking.f)?.walls.find((w) => w.id === linking.wall)?.openings?.find((x) => x.id === linking.id); if (!o) return null;
        return <DoorLinkDialog world={world} map={map} plan={plan} at={{ ...linking, o }} onClose={() => setLinking(null)} onGo={(l) => { setLinking(null); navigate(hrefOf(l), { state: { through: l.n, glow: l.g } }); }}
          apply={(fn) => { const p = planRef.current; change((q) => { fn(q); }, { tidy: false }); return planRef.current === p; }} />;
      })()}
      <PinCardChooser open={!!linkFor} worldId={map.world_id} link={linkFor || lastLink.current || { what: 'room' }} onPlace={handleLinkCard} onCancel={() => setLinkFor(null)} />
    </div>
  );
}