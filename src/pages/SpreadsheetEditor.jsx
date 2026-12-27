import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Globe2, Download, FileDown, Trash2, Loader2, ExternalLink } from 'lucide-react';
import SidebarRailToggle from '@/components/SidebarRailToggle';
import BackLink from '@/components/BackLink';
import FontSelect from '@/components/map/FontSelect';
import LoreLibrarian from '@/components/LoreLibrarian';
import Grid, { linkOf } from '@/components/documents/sheet/Grid';
import SheetToolbar, { FindBar, MenuItems } from '@/components/documents/sheet/SheetToolbar';
import SheetTabs from '@/components/documents/sheet/SheetTabs';
import { SideButton, Connections, DocumentFolderField } from '@/components/documents/DocumentSidebar';
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from '@/components/ui/context-menu';
import { toast } from '@/components/ui/use-toast';
import { usePageLabel } from '@/lib/navHistory';
import steadySave from '@/lib/steadySave';
import { hold, letGo as dropHeld, useSaver } from '@/lib/saveHub';
import SaveButton from '@/components/SaveButton';
import { useAIEnabled } from '@/lib/aiSettings';
import { confirmDialog } from '@/lib/dialogs';
import { ensureFont } from '@/lib/fonts';
import { deleteDocument } from '@/lib/pdfDocs';
import { loadSheet, parseLook, saveSheet } from '@/lib/sheets/sheetDocs';
import * as W from '@/lib/sheets/workbook';
import { cellFont, geometry, textWidth, wrapLines, PX } from '@/lib/sheets/geometry';
import { colName, parseRange } from '@/lib/sheets/refs';
import { editText, formatValue, isDateFormat, parseInput } from '@/lib/sheets/format';
import { isErr, recalc, valueAt } from '@/lib/sheets/formula';
import { rangeToText, sheetToCsv, splitText, typedCell } from '@/lib/sheets/csv';

const saveFile = (blob, name) => {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};
const fileName = (s) => (s || 'Spreadsheet').replace(/[/\\:*?"<>|]/g, '-');
const html = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
const plural = (n, word) => `${n === 1 ? '' : `${n} `}${word}${n === 1 ? '' : 's'}`;
const CMD = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl+';
let copied = null; // cells copied here (kept when moving between spreadsheets)

// Loads the cells, then shows the editor.
export default function SpreadsheetEditor({ initialDoc, world, worldId }) {
  const [wb, setWb] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    setWb(null); setError('');
    loadSheet(initialDoc).then((x) => live && setWb(x)).catch((err) => { console.error(err); if (live) setError('This spreadsheet could not be opened. Check your connection and try again.'); });
    return () => { live = false; };
  }, [initialDoc.id]); // eslint-disable-line
  if (wb) return <Editor key={initialDoc.id} initialDoc={initialDoc} initialWb={wb} world={world} worldId={worldId} />;
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-3" style={{ background: 'var(--bg-gradient, hsl(var(--background)))', color: 'hsl(var(--foreground))' }}>
      {error ? <><p>{error}</p><Link className="underline" to={`/world/${worldId}/documents`}>Back to Documents</Link></> : <Loader2 className="h-8 w-8 animate-spin opacity-50" aria-label="Opening the spreadsheet" />}
    </div>
  );
}

function Editor({ initialDoc, initialWb, world, worldId }) {
  const navigate = useNavigate();
  const aiEnabled = useAIEnabled();
  const [doc, setDoc] = useState(initialDoc);
  const [look, setLook] = useState(() => parseLook(initialDoc.page_settings));
  const [wb, setWb] = useState(initialWb);
  const [si, setSi] = useState(0);
  const [sel, setSel] = useState({ r: 0, c: 0, r2: 0, c2: 0 }); // the active cell, and the far corner
  const [draft, setDraft] = useState(null); // { text, mode: 'type' | 'edit' } while a cell is being changed
  const [zoom, setZoom] = useState(1);
  const [want, setWant] = useState({ rows: 0, cols: 0 });
  const [clip, setClip] = useState(null); // { si, range, cut }
  const [finding, setFinding] = useState(null); // { query, at }
  const [status, setStatus] = useState('saved'); // saved | saving | failed
  const [busy, setBusy] = useState('');
  const [nameBox, setNameBox] = useState(null);
  const [, redraw] = useState(0);
  const past = useRef([]), future = useRef([]);
  const grid = useRef(null), input = useRef(null), bar = useRef(null), root = useRef(null);
  const tabFrom = useRef(null), letGo = useRef(false), pointing = useRef(null);
  usePageLabel(`${doc.title} · Documents`);

  const sheet = wb.sheets[si] || wb.sheets[0];
  const [rolls, setRolls] = useState(0);
  const values = useMemo(() => recalc(wb.sheets), [wb.sheets, rolls]); // eslint-disable-line
  const geo = useMemo(() => geometry(sheet, look, zoom, want), [sheet, look, zoom, want]);
  useEffect(() => { if (look.font) { ensureFont(look.font); document.fonts?.ready.then(() => redraw((n) => n + 1)); } }, [look.font]);

  // ── the selection, stretched over any merged cells it touches ──
  const stretch = useCallback((g) => {
    let out = g, grew = sheet.merges.length > 0;
    while (grew) {
      grew = false;
      for (const m of sheet.merges) {
        const r2 = m.r + m.rs - 1, c2 = m.c + m.cs - 1;
        if (m.r > out.r2 || r2 < out.r1 || m.c > out.c2 || c2 < out.c1) continue;
        const n = { r1: Math.min(out.r1, m.r), c1: Math.min(out.c1, m.c), r2: Math.max(out.r2, r2), c2: Math.max(out.c2, c2) };
        if (n.r1 !== out.r1 || n.c1 !== out.c1 || n.r2 !== out.r2 || n.c2 !== out.c2) { out = n; grew = true; }
      }
    }
    return out;
  }, [sheet.merges]);
  const lastR = geo.rows - 1, lastC = geo.cols - 1;
  const range = useMemo(() => stretch({ r1: Math.min(sel.r, sel.r2), c1: Math.min(sel.c, sel.c2), r2: Math.min(lastR, Math.max(sel.r, sel.r2)), c2: Math.min(lastC, Math.max(sel.c, sel.c2)) }), [sel, stretch, lastR, lastC]);
  const activeBox = useMemo(() => stretch({ r1: sel.r, c1: sel.c, r2: sel.r, c2: sel.c }), [sel.r, sel.c, stretch]);
  const at = { r: activeBox.r1, c: activeBox.c1 };
  const cell = sheet.rows[at.r]?.[at.c] || null;
  const mergedHere = sheet.merges.find((m) => m.r === at.r && m.c === at.c);
  const many = range.r1 !== activeBox.r1 || range.r2 !== activeBox.r2 || range.c1 !== activeBox.c1 || range.c2 !== activeBox.c2;

  // ── changing, undoing, saving ──
  const live = useRef({});
  live.current = { wb, si, sel, look, draft, at, cell };
  const change = useCallback((next, { select, sheetAt } = {}) => {
    const { wb: was, si: i, sel: s } = live.current;
    if (next === was) { if (select) setSel(select); return; }
    past.current = [...past.current.slice(-99), { wb: was, si: i, sel: s }];
    future.current = [];
    live.current.wb = next;
    setWb(next);
    if (sheetAt !== undefined) { live.current.si = sheetAt; setSi(sheetAt); }
    if (select) { live.current.sel = select; setSel(select); }
  }, []);
  const step = (from, to) => {
    const snap = from.current.pop();
    if (!snap) return;
    to.current.push({ wb: live.current.wb, si: live.current.si, sel: live.current.sel });
    setWb(snap.wb); setSi(snap.si); setSel(snap.sel); setClip(null);
  };

  const saved = useRef({ wb: initialWb, look }), queue = useRef(Promise.resolve()), docRef = useRef(doc);
  docRef.current = doc;
  const save = useRef(null), gone = useRef(false);
  save.current = () => {
    const { wb: w, look: l } = live.current;
    if (saved.current.wb === w && saved.current.look === l) return queue.current;
    const before = saved.current;
    saved.current = { wb: w, look: l }; dropHeld(`doc:${doc.id}`);
    queue.current = queue.current.then(async () => {
      try {
        await saveSheet(docRef.current, w, l);
        if (live.current.wb === w && live.current.look === l) setStatus('saved');
      } catch (err) { console.error(err); if (saved.current.wb === w) saved.current = before; setStatus('failed'); if (gone.current) hold(`doc:${doc.id}`, () => saveSheet(docRef.current, w, l)); }
    });
    return queue.current;
  };
  useEffect(() => {
    if (saved.current.wb === wb && saved.current.look === look) { setStatus((s) => (s === 'failed' ? s : 'saved')); return undefined; }
    setStatus('saving');
    const t = setTimeout(() => save.current(), W.used(wb.sheets[0]).rows > 2000 ? 2500 : 800); // big ones are saved less often
    return () => clearTimeout(t);
  }, [wb, look]);
  useEffect(() => { if (status !== 'failed') return undefined; const t = setInterval(() => save.current(), 6000); return () => clearInterval(t); }, [status]); // tried again by itself
  useSaver({ busy: () => status === 'saving' || !!live.current.draft, failed: () => status === 'failed', flush: () => { if (live.current.draft) commitNow.current(); return save.current(); } });
  const commitNow = useRef(null);
  useEffect(() => { gone.current = false; return () => { gone.current = true; // leaving: keep what is still being typed
    const { draft: d } = live.current;
    if (d) live.current.wb = typed(live.current.wb, live.current.si, live.current.at, live.current.cell, d.text);
    save.current();
  }; }, []);
  const saveField = (patch) => { setDoc((d) => ({ ...d, ...patch })); steadySave('Document', doc.id, patch, 'The document’s details'); };

  // ── typing in a cell ──
  const focusCell = useCallback(() => setTimeout(() => input.current?.focus({ preventScroll: true }), 0), []);
  const begin = (text, mode) => { letGo.current = false; setDraft({ text, mode }); };
  const edit = () => {
    begin(editText(cell), 'edit');
    setTimeout(() => { const el = input.current; el?.focus({ preventScroll: true }); el?.setSelectionRange(el.value.length, el.value.length); }, 0);
  };
  const commit = () => {
    const { draft: d, wb: w, si: i, at: a, cell: old } = live.current;
    pointing.current = null;
    if (!d) return;
    live.current.draft = null;
    setDraft(null);
    change(typed(w, i, a, old, d.text));
  };
  commitNow.current = commit;
  const cancel = () => { pointing.current = null; live.current.draft = null; setDraft(null); focusCell(); };

  // ── moving about ──
  const grow = (r, c) => setWant((w) => (r + 5 > geo.rows || c + 2 > geo.cols ? { rows: Math.max(w.rows, r + 5 > geo.rows ? r : 0), cols: Math.max(w.cols, c + 2 > geo.cols ? c : 0) } : w));
  const goTo = (r, c, extend = false) => {
    r = Math.max(0, Math.min(W.MAX_ROWS - 1, r)); c = Math.max(0, Math.min(W.MAX_COLS - 1, c));
    grow(r, c);
    setSel((s) => (extend ? { ...s, r2: r, c2: c } : { r, c, r2: r, c2: c }));
    reveal.current = { r, c };
  };
  const reveal = useRef(null);
  useLayoutEffect(() => { if (reveal.current) { grid.current?.reveal(reveal.current.r, reveal.current.c); reveal.current = null; } });
  const skip = (axis, i, d) => { const s = axis === 'r' ? geo.tops : geo.lefts; let k = i; while (k > 0 && k < s.length - 1 && s[k + 1] === s[k]) k += d; return k; };
  const nudge = (dr, dc, extend) => {
    if (extend) { goTo(skip('r', sel.r2 + dr, dr), skip('c', sel.c2 + dc, dc), true); return; }
    goTo(skip('r', dr > 0 ? activeBox.r2 + 1 : dr < 0 ? at.r - 1 : at.r, dr || 1), skip('c', dc > 0 ? activeBox.c2 + 1 : dc < 0 ? at.c - 1 : at.c, dc || 1));
  };
  // to the edge of a block of filled cells, as Ctrl+arrow does in other spreadsheets
  const leap = (dr, dc, extend) => {
    let r = extend ? sel.r2 : at.r, c = extend ? sel.c2 : at.c;
    const full = (a, b) => !W.isEmpty(sheet.rows[a]?.[b]), inside = (a, b) => a >= 0 && b >= 0 && a <= lastR && b <= lastC;
    const run = full(r, c) && inside(r + dr, c + dc) && full(r + dr, c + dc);
    r += dr; c += dc;
    while (inside(r + dr, c + dc) && (run ? full(r + dr, c + dc) : !full(r, c))) { r += dr; c += dc; }
    goTo(r, c, extend);
  };

  // ── what the buttons do ──
  const act = (fn) => (...a) => { commit(); fn(live.current.wb, ...a); focusCell(); };
  const doStyle = act((w, patch) => change(W.patchStyle(w, si, range, patch)));
  const toggle = (k) => doStyle({ [k]: cell?.s?.[k] ? '' : true });
  const borders = act((w, kind) => change(W.patchStyle(w, si, range, (s, r, c) => {
    if (kind === 'none') return { bd: '' };
    if (kind === 'all') return { bd: 'tblr' };
    const add = (kind === 'out' ? [r === range.r1 && 't', r === range.r2 && 'b', c === range.c1 && 'l', c === range.c2 && 'r'] : [kind === 't' && r === range.r1 && 't', kind === 'b' && r === range.r2 && 'b']).filter(Boolean).join('');
    return { bd: [...new Set((s.bd || '') + add)].sort().join('') };
  })));
  const merged = sheet.merges.some((m) => m.r >= range.r1 && m.r <= range.r2 && m.c >= range.c1 && m.c <= range.c2);
  const merge = act(async (w) => {
    if (merged) { change(W.setSheet(w, si, (s) => ({ merges: s.merges.filter((m) => m.r + m.rs - 1 < range.r1 || m.r > range.r2 || m.c + m.cs - 1 < range.c1 || m.c > range.c2) }))); return; }
    const full = [];
    for (let r = range.r1; r <= range.r2; r++) for (let c = range.c1; c <= range.c2; c++) if (!W.isEmpty(sheet.rows[r]?.[c])) full.push(sheet.rows[r][c]);
    if (full.length > 1 && !(await confirmDialog({ title: 'Merge these cells?', message: 'Only the first filled cell is kept. The others in the selection are cleared.', confirmLabel: 'Merge' }))) return;
    let next = W.mapRange(w, si, range, (old, r, c) => (r === range.r1 && c === range.c1 ? full[0] || old : old?.s ? { v: null, s: old.s } : null));
    next = W.setSheet(next, si, (s) => ({ merges: [...s.merges, { r: range.r1, c: range.c1, rs: range.r2 - range.r1 + 1, cs: range.c2 - range.c1 + 1 }] }));
    change(next, { select: { r: range.r1, c: range.c1, r2: range.r1, c2: range.c1 } });
  });
  const clear = act((w) => change(W.clearRange(w, si, range)));
  const nR = range.r2 - range.r1 + 1, nC = range.c2 - range.c1 + 1;
  const allRows = nR >= geo.rows, allCols = nC >= geo.cols;
  const insert = (axis, after) => act((w) => {
    const n = axis === 'r' ? nR : nC, pos = axis === 'r' ? (after ? range.r2 + 1 : range.r1) : after ? range.c2 + 1 : range.c1;
    const u = W.used(sheet);
    if ((axis === 'r' ? u.rows + n > W.MAX_ROWS : u.cols + n > W.MAX_COLS)) { toast({ title: `A sheet can have up to ${axis === 'r' ? `${W.MAX_ROWS.toLocaleString()} rows` : `${W.MAX_COLS} columns`}.` }); return; }
    change(W.restructure(w, si, axis, pos, n), { select: axis === 'r' ? { r: pos, c: sel.c, r2: pos + n - 1, c2: sel.c2 } : { r: sel.r, c: pos, r2: sel.r2, c2: pos + n - 1 } });
  })();
  const remove = (axis) => act((w) => change(W.restructure(w, si, axis, axis === 'r' ? range.r1 : range.c1, axis === 'r' ? -nR : -nC), { select: { r: range.r1, c: range.c1, r2: axis === 'r' ? range.r1 : range.r2, c2: axis === 'r' ? range.c2 : range.c1 } }))();
  const size = (axis, i, px) => {
    const [a, b] = axis === 'c' ? [range.c1, range.c2] : [range.r1, range.r2], whole = axis === 'c' ? range.r1 === 0 && range.r2 === lastR : range.c1 === 0 && range.c2 === lastC;
    const list = whole && i >= a && i <= b ? Array.from({ length: b - a + 1 }, (_, k) => a + k) : [i];
    act((w) => change(W.setSheet(w, si, (s) => { const k = axis === 'c' ? 'w' : 'h', map = { ...s[k] }; list.forEach((n) => { const v = typeof px === 'function' ? px(n) : px; if (v === undefined) delete map[n]; else map[n] = v; }); return { [k]: map }; })))();
  };
  const fit = (axis, i) => size(axis, i, axis === 'r' ? () => undefined : (c) => {
    let w = 24;
    sheet.rows.forEach((row, r) => { const x = row?.[c]; if (!x || sheet.merges.some((m) => m.c === c && m.r === r && m.cs > 1)) return; formatValue(valueAt(values, si, x, r, c), x.s?.nf).split('\n').forEach((t) => { w = Math.max(w, textWidth(t, cellFont(x.s, look)) + 14); }); });
    return Math.min(500, Math.ceil(w));
  });
  const hide = (axis) => act((w) => change(W.setSheet(w, si, (s) => { const k = axis === 'c' ? 'w' : 'h', map = { ...s[k] }; for (let n = axis === 'c' ? range.c1 : range.r1; n <= (axis === 'c' ? range.c2 : range.r2); n++) map[n] = 0; return { [k]: map }; })))();
  const anyHidden = Object.values(sheet.w).includes(0) || Object.values(sheet.h).includes(0);
  const unhide = act((w) => change(W.setSheet(w, si, (s) => ({ w: Object.fromEntries(Object.entries(s.w).filter(([, v]) => v)), h: Object.fromEntries(Object.entries(s.h).filter(([, v]) => v)) }))));
  const freeze = (f) => act((w) => change(W.setSheet(w, si, { freeze: f })))();

  // the block of filled rows around the active cell, leaving out a row of totals under it
  const table = useMemo(() => {
    const filled = (r) => sheet.rows[r]?.some((x) => !W.isEmpty(x)), last = geo.used.rows - 1;
    let a = Math.min(at.r, Math.max(0, last)), b = a;
    while (a > 0 && filled(a - 1)) a--;
    while (b < last && filled(b + 1)) b++;
    if (b > a + 1 && sheet.rows[b].some((x) => /^(SUM|AVERAGE|COUNT|MIN|MAX|SUBTOTAL)\w*\(/i.test(x?.f || ''))) b--;
    return { r1: a, r2: b };
  }, [sheet, geo.used, at.r]);
  // headings on its top row? as set, or guessed: words on top with something else below
  const guessHeader = useMemo(() => {
    const a = sheet.rows[table.r1] || [], b = sheet.rows[table.r1 + 1] || [];
    if (!geo.used.cols || table.r2 <= table.r1) return false;
    if (sheet.freeze?.r === 1 && !table.r1) return true;
    const top = a.filter((x) => !W.isEmpty(x));
    return top.length > 1 && top.every((x) => typeof x.v === 'string' && !x.f) && (top.every((x) => x.s?.b) || b.some((x) => typeof x?.v === 'number' || x?.f));
  }, [sheet, geo.used, table]);
  const header = sheet.header ?? guessHeader;
  const sort = (down) => act((w) => {
    const u = geo.used, block = nR > 1 && !allRows;
    const g = block ? { ...range, r2: Math.min(range.r2, u.rows - 1), ...(nC === 1 ? { c1: 0, c2: u.cols - 1 } : {}) } : { r1: table.r1 + (header ? 1 : 0), c1: 0, r2: table.r2, c2: u.cols - 1 };
    if (g.r2 <= g.r1) return;
    if (sheet.merges.some((m) => m.r <= g.r2 && m.r + m.rs > g.r1)) { toast({ title: 'Split the merged cells first', description: 'Rows can’t be sorted while some of their cells are merged.' }); return; }
    change(W.sortRows(w, si, g, at.c, down));
  })();
  const total = act((w, fn) => {
    // under a column (or beside a row) of numbers, or under/beside the selection
    const isNum = (r, c) => typeof valueAt(values, si, sheet.rows[r]?.[c], r, c) === 'number';
    const put = (r, c, g) => ({ r, c, cell: { f: `${fn}(${W.rangeName(g)})`, s: sheet.rows[r]?.[c]?.s || sheet.rows[g.r2]?.[g.c2]?.s } });
    if (many) {
      const bottom = Math.min(range.r2, Math.max(range.r1, geo.used.rows - 1));
      if (range.r1 === range.r2) { change(W.putCells(w, si, [put(range.r1, range.c2 + 1, range)]), { select: { r: range.r1, c: range.c2 + 1, r2: range.r1, c2: range.c2 + 1 } }); return; }
      let row = bottom + 1;
      if (Array.from({ length: nC }, (_, k) => sheet.rows[bottom]?.[range.c1 + k]).every(W.isEmpty) && bottom > range.r1) row = bottom;
      const cols = Array.from({ length: nC }, (_, k) => range.c1 + k).filter((c) => { for (let r = range.r1; r < row; r++) if (isNum(r, c)) return true; return false; });
      if (!cols.length) { toast({ title: 'There are no numbers in the selection.' }); return; }
      change(W.putCells(w, si, cols.map((c) => put(row, c, { r1: range.r1, c1: c, r2: row - 1, c2: c }))), { select: { r: row, c: cols[0], r2: row, c2: cols[cols.length - 1] } });
      return;
    }
    let r = at.r - 1, c = at.c - 1;
    while (r >= 0 && isNum(r, at.c)) r--;
    while (c >= 0 && isNum(at.r, c)) c--;
    if (r < at.r - 1) change(W.putCells(w, si, [put(at.r, at.c, { r1: r + 1, c1: at.c, r2: at.r - 1, c2: at.c })]));
    else if (c < at.c - 1) change(W.putCells(w, si, [put(at.r, at.c, { r1: at.r, c1: c + 1, r2: at.r, c2: at.c - 1 })]));
    else setTimeout(() => { begin(`=${fn}(`, 'type'); }, 0);
  });
  const fill = (from, to) => act((w) => change(W.fillRange(w, si, from, to), { select: { r: to.r1, c: to.c1, r2: to.r2, c2: to.c2 } }))();
  const fillFrom = (axis) => act((w) => { // the first row or column of the selection, copied over the rest
    if (axis === 'r' ? nR < 2 : nC < 2) return;
    const from = axis === 'r' ? { ...range, r2: range.r1 } : { ...range, c2: range.c1 };
    change(W.pasteCells(w, si, range, W.copyCells(w, si, from), from));
  })();

  // ── copy and paste ──
  const copy = (cut) => (e) => {
    if (draft) return;
    e.preventDefault();
    const u = geo.used, g = { ...range, r2: Math.max(range.r1, Math.min(range.r2, u.rows - 1)), c2: Math.max(range.c1, Math.min(range.c2, u.cols - 1)) };
    const text = rangeToText(wb.sheets, si, g);
    copied = { text, cells: W.copyCells(wb, si, g), from: g, cut: cut && doc.id, si, name: sheet.name };
    e.clipboardData.setData('text/plain', text);
    e.clipboardData.setData('text/html', `<table>${splitText(text, '\t').map((row) => `<tr>${row.map((t) => `<td>${html(t)}</td>`).join('')}</tr>`).join('')}</table>`);
    setClip({ si, range: g, cut });
  };
  const paste = (e) => {
    if (draft) return;
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
    if (!text && !copied) return;
    const own = copied && (copied.text === text || copied.text === text.replace(/\n$/, '')) ? copied : null;
    const cells = own ? own.cells : splitText(text, '\t').map((row) => row.map(typedCell));
    const wide = Math.max(...cells.map((r) => r.length)), block = cells.map((r) => Array.from({ length: wide }, (_, i) => r[i] || null));
    const H = block.length, cut = own?.cut === doc.id;
    const to = { r1: range.r1, c1: range.c1, r2: range.r1 + (cut ? H : H * Math.max(1, nR % H ? 1 : nR / H)) - 1, c2: range.c1 + (cut ? wide : wide * Math.max(1, nC % wide ? 1 : nC / wide)) - 1 };
    if (to.r2 >= W.MAX_ROWS || to.c2 >= W.MAX_COLS) { toast({ title: 'That’s too much to paste here', description: `A sheet can have up to ${W.MAX_ROWS.toLocaleString()} rows and ${W.MAX_COLS} columns.` }); return; }
    let next = wb;
    if (cut && wb.sheets[own.si]) next = W.mapRange(next, own.si, own.from, () => null);
    if (own) next = W.pasteCells(next, si, to, block, own.from, { cut });
    else next = W.putCells(next, si, Array.from({ length: to.r2 - to.r1 + 1 }, (_, i) => Array.from({ length: to.c2 - to.c1 + 1 }, (_x, j) => { // pasted words take on the look of the cells they land in
      const c = block[i % H][j % wide], s = sheet.rows[to.r1 + i]?.[to.c1 + j]?.s;
      return { r: to.r1 + i, c: to.c1 + j, cell: c ? { ...c, s: W.style({ ...s, ...(c.s && !s?.nf ? c.s : {}) }) } : s ? { v: null, s } : null };
    })).flat());
    change(next, { select: { r: to.r1, c: to.c1, r2: to.r2, c2: to.c2 } });
    grow(to.r2, to.c2);
    if (cut) { copied = null; }
    setClip(null);
  };
  // The menu can't always read the clipboard, so it uses what was copied here.
  const pasteFromMenu = async () => {
    let text = '';
    try { text = await navigator.clipboard.readText(); } catch { text = copied?.text || ''; }
    if (!text) { toast({ title: 'Press Ctrl/⌘ V to paste', description: 'The browser only lets the keyboard paste here.' }); focusCell(); return; }
    paste({ preventDefault() {}, clipboardData: { getData: () => text } });
    focusCell();
  };
  const copyFromMenu = (cut) => {
    const data = {};
    copy(cut)({ preventDefault() {}, clipboardData: { setData: (k, v) => { data[k] = v; } } });
    navigator.clipboard?.writeText(data['text/plain']).catch(() => {});
    focusCell();
  };

  // ── formulas by pointing: while "=SUM(" is being typed, clicking cells writes them in ──
  const canPoint = () => {
    const d = live.current.draft, el = document.activeElement === bar.current ? bar.current : input.current;
    if (!d?.text.startsWith('=')) return null;
    if (pointing.current && pointing.current.text === d.text) return pointing.current;
    const caret = el?.selectionStart ?? d.text.length;
    return /[=(,;:+\-*/^&<>]\s*$/.test(d.text.slice(0, caret)) ? { start: caret, end: caret, el } : null;
  };
  const point = (g) => {
    const p = pointing.current, d = live.current.draft, name = W.rangeName(g, geo);
    const text = d.text.slice(0, p.start) + name + d.text.slice(p.end);
    pointing.current = { ...p, end: p.start + name.length, text, live: true };
    live.current.draft = { ...d, text };
    setDraft({ ...d, text });
    setTimeout(() => { const el = p.el || input.current; el?.focus({ preventScroll: true }); const k = p.start + name.length; el?.setSelectionRange(k, k); }, 0);
  };
  const box = (a, b, zone) => ({ r1: zone === 'col' ? 0 : Math.min(a.r, b.r), r2: zone === 'col' ? lastR : Math.max(a.r, b.r), c1: zone === 'row' ? 0 : Math.min(a.c, b.c), c2: zone === 'row' ? lastC : Math.max(a.c, b.c) });

  const down = (h, { extend, menu, open }) => {
    if (menu) {
      const inside = h.zone === 'row' ? h.r >= range.r1 && h.r <= range.r2 && nC === geo.cols : h.zone === 'col' ? h.c >= range.c1 && h.c <= range.c2 && nR === geo.rows : h.r >= range.r1 && h.r <= range.r2 && h.c >= range.c1 && h.c <= range.c2;
      if (inside && !draft) return;
    }
    const p = !menu && canPoint();
    if (p) { pointing.current = { ...p, from: h }; point(box(h, h, h.zone)); return; }
    pointing.current = null;
    commit();
    tabFrom.current = null; letGo.current = false;
    if (open && linkOf(sheet.rows[h.r]?.[h.c])) window.open(linkOf(sheet.rows[h.r][h.c]), '_blank', 'noopener');
    if (h.zone === 'all') setSel({ r: 0, c: 0, r2: lastR, c2: lastC });
    else if (h.zone === 'row') setSel((s) => (extend ? { ...s, c: 0, r2: h.r, c2: lastC } : { r: h.r, c: 0, r2: h.r, c2: lastC }));
    else if (h.zone === 'col') setSel((s) => (extend ? { ...s, r: 0, c2: h.c, r2: lastR } : { r: 0, c: h.c, r2: lastR, c2: h.c }));
    else setSel((s) => (extend ? { ...s, r2: h.r, c2: h.c } : { r: h.r, c: h.c, r2: h.r, c2: h.c }));
    if (!menu) focusCell();
  };
  const dragTo = (h, zone) => {
    if (pointing.current?.live) { point(box(pointing.current.from, h, zone)); return; }
    if (zone === 'all' || live.current.draft) return;
    setSel((s) => { const n = { ...s, r2: zone === 'col' ? lastR : h.r, c2: zone === 'row' ? lastC : h.c }; return n.r2 === s.r2 && n.c2 === s.c2 ? s : n; });
  };
  const tap = (h) => {
    if (h.zone === 'cell' && !draft && h.r >= activeBox.r1 && h.r <= activeBox.r2 && h.c >= activeBox.c1 && h.c <= activeBox.c2 && !many) { edit(); return; }
    down(h, { menu: true });
  };

  // ── the keyboard ──
  const keys = (e) => {
    if (e.nativeEvent.isComposing) return;
    const mod = e.metaKey || e.ctrlKey, k = e.key;
    if (draft) {
      if (k === 'Enter' && (e.altKey || mod)) {
        e.preventDefault();
        const el = e.currentTarget, a = el.selectionStart;
        begin(`${draft.text.slice(0, a)}\n${draft.text.slice(el.selectionEnd)}`, 'edit');
        setTimeout(() => el.setSelectionRange(a + 1, a + 1), 0);
      } else if (k === 'Enter') {
        e.preventDefault(); commit(); focusCell();
        if (tabFrom.current !== null && !e.shiftKey) goTo(at.r + 1, tabFrom.current); else nudge(e.shiftKey ? -1 : 1, 0);
        tabFrom.current = null;
      } else if (k === 'Tab') { e.preventDefault(); commit(); focusCell(); if (tabFrom.current === null) tabFrom.current = at.c; nudge(0, e.shiftKey ? -1 : 1); }
      else if (k === 'Escape') { e.preventDefault(); cancel(); }
      else if (k === 'F2') { e.preventDefault(); setDraft({ ...draft, mode: draft.mode === 'type' ? 'edit' : 'type' }); }
      else if (/^Arrow/.test(k) && draft.mode === 'type' && !draft.text.startsWith('=') && e.currentTarget === input.current) { e.preventDefault(); commit(); nudge(k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0, k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0); }
      return;
    }
    const go = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] }[k];
    const did = (fn) => { e.preventDefault(); letGo.current = false; fn(); };
    if (go) { tabFrom.current = null; did(() => (mod ? leap(...go, e.shiftKey) : nudge(...go, e.shiftKey))); return; }
    if (k === 'Enter') { did(() => { if (tabFrom.current !== null && !e.shiftKey) { goTo(at.r + 1, tabFrom.current); tabFrom.current = null; } else nudge(e.shiftKey ? -1 : 1, 0); }); return; }
    if (k === 'Tab') { if (letGo.current) return; did(() => { if (tabFrom.current === null) tabFrom.current = at.c; nudge(0, e.shiftKey ? -1 : 1); }); return; }
    if (k === 'Escape') { setClip(null); letGo.current = true; return; } // the next Tab leaves the cells
    if (k === 'F2') { did(edit); return; }
    if (k === 'F9') { did(() => setRolls((n) => n + 1)); return; }
    if (k === 'Delete' || k === 'Backspace') { did(clear); return; }
    if (k === 'Home') { did(() => goTo(mod ? 0 : sel.r2, 0, e.shiftKey)); return; }
    if (k === 'End') { did(() => goTo(mod ? Math.max(0, geo.used.rows - 1) : sel.r2, Math.max(0, geo.used.cols - 1), e.shiftKey)); return; }
    if (k === 'PageDown' || k === 'PageUp') { const n = (grid.current?.page() || 20) * (k === 'PageUp' ? -1 : 1); did(() => goTo((e.shiftKey ? sel.r2 : at.r) + n, e.shiftKey ? sel.c2 : at.c, e.shiftKey)); return; }
    if (k === ' ' && (e.shiftKey || e.ctrlKey)) { did(() => setSel((s) => (e.shiftKey ? { r: s.r, c: 0, r2: s.r2, c2: lastC } : { r: 0, c: s.c, r2: lastR, c2: s.c2 }))); return; }
    if (!mod) return;
    const key = k.toLowerCase();
    if (key === 'z') did(() => (e.shiftKey ? step(future, past) : step(past, future)));
    else if (key === 'y') did(() => step(future, past));
    else if (key === 'a') did(() => setSel((s) => (geo.used.rows && !(range.r1 === 0 && range.c1 === 0 && range.r2 === geo.used.rows - 1 && range.c2 === geo.used.cols - 1) ? { r: 0, c: 0, r2: geo.used.rows - 1, c2: geo.used.cols - 1 } : { ...s, r: 0, c: 0, r2: lastR, c2: lastC })));
    else if (key === 'b' || key === 'i' || key === 'u') did(() => toggle(key));
    else if (key === 'd') did(() => fillFrom('r'));
    else if (key === 'r' && !e.shiftKey) did(() => fillFrom('c'));
  };
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'f' && !document.querySelector('[role="dialog"]')) { e.preventDefault(); setFinding((f) => f || { query: '', at: 0 }); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { if (window.matchMedia?.('(pointer: fine)').matches) focusCell(); }, [focusCell, si]);

  // ── finding ──
  const found = useMemo(() => {
    const q = finding?.query.trim().toLowerCase();
    if (!q) return [];
    const out = [];
    wb.sheets.forEach((s, i) => s.rows.forEach((row, r) => row?.forEach((x, c) => { if (x && out.length < 2000 && formatValue(valueAt(values, i, x, r, c), x.s?.nf).toLowerCase().includes(q)) out.push({ si: i, r, c }); })));
    return out;
  }, [finding?.query, wb, values]);
  const showFound = (i) => { const f = found[i]; if (!f) return; if (f.si !== si) setSi(f.si); setSel({ r: f.r, c: f.c, r2: f.r, c2: f.c }); reveal.current = f; setFinding((x) => ({ ...x, at: i })); };
  useEffect(() => { if (found.length) showFound(0); }, [finding?.query]); // eslint-disable-line
  const marks = useMemo(() => found.filter((f) => f.si === si).slice(0, 400).map((f) => ({ range: { r1: f.r, c1: f.c, r2: f.r, c2: f.c }, color: '#facc15' })), [found, si]);

  // ── sheets ──
  const show = (i) => { commit(); setSi(i); setSel({ r: 0, c: 0, r2: 0, c2: 0 }); setWant({ rows: 0, cols: 0 }); setTimeout(() => grid.current?.toTop(), 0); };
  const top = { r: 0, c: 0, r2: 0, c2: 0 };
  const sheetOps = {
    onAdd: () => { commit(); const w = live.current.wb; change({ ...w, sheets: [...w.sheets, W.newSheet(W.freeName(w, `Sheet ${w.sheets.length + 1}`))] }, { sheetAt: w.sheets.length, select: top }); },
    onRename: (i, name) => { commit(); change(W.renameSheet(live.current.wb, i, name)); focusCell(); },
    onCopy: (i) => { commit(); const w = live.current.wb; change({ ...w, sheets: [...w.sheets.slice(0, i + 1), { ...w.sheets[i], name: W.freeName(w, `${w.sheets[i].name.slice(0, 24)} copy`) }, ...w.sheets.slice(i + 1)] }, { sheetAt: i + 1, select: top }); },
    onMove: (i, d) => { commit(); const w = live.current.wb, l = [...w.sheets]; l.splice(i + d, 0, l.splice(i, 1)[0]); change({ ...w, sheets: l }, { sheetAt: i + d }); },
    onDelete: async (i) => {
      commit();
      const w = live.current.wb;
      if (W.used(w.sheets[i]).rows && !(await confirmDialog({ title: `Delete the sheet “${w.sheets[i].name}”?`, message: 'You can bring it back with Undo until you leave this page.', danger: true }))) return;
      change({ ...w, sheets: w.sheets.filter((_, n) => n !== i) }, { sheetAt: Math.max(0, Math.min(i, w.sheets.length - 2)), select: top });
    },
  };

  // ── files ──
  const download = async (kind) => {
    commit();
    setBusy('Making the file…');
    try {
      const w = live.current.wb;
      if (kind === 'csv') saveFile(new Blob(['\ufeff', sheetToCsv(w, si)], { type: 'text/csv;charset=utf-8' }), `${fileName(doc.title)}${w.sheets.length > 1 ? ` - ${fileName(sheet.name)}` : ''}.csv`);
      else { const { writeXlsx } = await import('@/lib/sheets/xlsx'); saveFile(await writeXlsx(w, look), `${fileName(doc.title)}.xlsx`); }
    } catch (err) { console.error(err); toast({ title: 'Couldn’t make the file', description: err.message, variant: 'destructive' }); }
    setBusy('');
  };
  const removeDoc = async () => {
    if (!(await confirmDialog({ title: `Delete “${doc.title}”?`, message: "Its cells, its links and its cards on boards are removed. This can't be undone.", danger: true }))) return;
    save.current = async () => {};
    await queue.current;
    await deleteDocument(doc);
    navigate(`/world/${worldId}/documents`, { replace: true });
  };

  // ── menus ──
  const rowWord = plural(nR, 'row'), colWord = plural(nC, 'column');
  const rowsMenu = [
    { label: `Insert ${rowWord} above`, disabled: allRows, run: () => insert('r') }, { label: `Insert ${rowWord} below`, disabled: allRows, run: () => insert('r', true) },
    { label: `Insert ${colWord} to the left`, disabled: allCols, run: () => insert('c') }, { label: `Insert ${colWord} to the right`, disabled: allCols, run: () => insert('c', true) },
    '-', { label: `Delete ${rowWord}`, disabled: allRows, run: () => remove('r') }, { label: `Delete ${colWord}`, disabled: allCols, run: () => remove('c') },
    '-', { label: `Hide ${rowWord}`, disabled: allRows, run: () => hide('r') }, { label: `Hide ${colWord}`, disabled: allCols, run: () => hide('c') }, { label: 'Show everything hidden', disabled: !anyHidden, run: unhide },
    '-', { label: `Fit ${colWord} to the words`, run: () => { const cols = Array.from({ length: nC }, (_, k) => range.c1 + k); act((w) => change(W.setSheet(w, si, (s) => { const map = { ...s.w }; cols.forEach((c) => { let px = 24; s.rows.forEach((row, r) => { const x = row?.[c]; if (x) formatValue(valueAt(values, si, x, r, c), x.s?.nf).split('\n').forEach((t) => { px = Math.max(px, textWidth(t, cellFont(x.s, look)) + 14); }); }); if (px > 24) map[c] = Math.min(500, Math.ceil(px)); }); return { w: map }; })))(); } },
  ];
  const what = nR > 1 && !allRows ? 'the selected rows' : 'the table';
  const sortMenu = [{ label: `Sort ${what} by column ${colName(at.c)}, A → Z`, run: () => sort(false) }, { label: `Sort ${what} by column ${colName(at.c)}, Z → A`, run: () => sort(true) }];
  const fz = sheet.freeze || { r: 0, c: 0 };
  const freezeMenu = [
    { label: 'Top row', run: () => freeze({ r: 1, c: 0 }) }, { label: 'First column', run: () => freeze({ r: 0, c: 1 }) }, { label: 'Top row and first column', run: () => freeze({ r: 1, c: 1 }) },
    { label: `Everything above and left of ${W.rangeName({ r1: at.r, c1: at.c, r2: at.r, c2: at.c })}`, disabled: (!at.r && !at.c) || at.r > 20 || at.c > 10, run: () => freeze({ r: at.r, c: at.c }) },
    '-', { label: 'Nothing', disabled: !fz.r && !fz.c, run: () => freeze({ r: 0, c: 0 }) },
  ];
  const link = linkOf(cell);
  const cellMenu = [
    { label: 'Cut', keys: `${CMD}X`, run: () => copyFromMenu(true) }, { label: 'Copy', keys: `${CMD}C`, run: () => copyFromMenu(false) }, { label: 'Paste', keys: `${CMD}V`, run: pasteFromMenu }, { label: 'Clear', keys: 'Del', run: clear },
    ...(link ? [{ label: 'Open the link', run: () => window.open(link, '_blank', 'noopener') }] : []),
    '-', ...rowsMenu.slice(0, 7), '-', ...sortMenu,
  ];

  const stats = useMemo(() => {
    if (!many) return null;
    let n = 0, filled = 0, sum = 0;
    for (let r = range.r1; r <= Math.min(range.r2, sheet.rows.length - 1); r++) for (let c = range.c1; c <= Math.min(range.c2, (sheet.rows[r]?.length || 0) - 1); c++) {
      const v = valueAt(values, si, sheet.rows[r][c], r, c);
      if (v === null || v === undefined || v === '' || isErr(v)) continue;
      filled += 1;
      if (typeof v === 'number') { n += 1; sum += v; }
    }
    const nf = isDateFormat(cell?.s?.nf) ? '' : cell?.s?.nf || '';
    return [['Filled', filled.toLocaleString()], ...(n ? [['Average', formatValue(+(sum / n).toPrecision(12), nf || '#,##0.##').replace(/\.$/, '')], ['Sum', formatValue(+sum.toPrecision(14), nf)]] : [])];
  }, [many, range, sheet, values, si, cell]);

  // ── the box you type in: always there, but only seen while a cell is being changed ──
  const [place, setPlace] = useState(null);
  const placeIt = () => {
    const g = grid.current;
    if (!g) return;
    const p = g.place(at.r, at.c, Math.min(activeBox.r2, lastR), Math.min(activeBox.c2, lastC));
    setPlace((o) => (o && ['x', 'y', 'w', 'h', 'maxW', 'maxH'].every((k) => o[k] === p[k]) ? o : p));
  };
  useLayoutEffect(placeIt);
  const typing = !!draft;
  const box2 = (() => {
    if (!place) return { left: 0, top: 0, width: 10, height: 10 };
    const font = cellFont(cell?.s, look, zoom), line = (cell?.s?.size || look.size) * PX * zoom * 1.3;
    const left = Math.max(place.minX, Math.min(place.x, place.maxW - 40)), top2 = Math.max(place.minY, Math.min(place.y, place.maxH - 30));
    const longest = typing ? Math.max(...draft.text.split('\n').map((t) => textWidth(t, font))) + 24 : 0;
    const width = Math.max(place.w + 1, Math.min(longest, place.maxW - left - 4));
    const height = typing ? Math.max(place.h + 1, Math.min(wrapLines(draft.text, width - 12, font) * line + 8, place.maxH - top2)) : place.h;
    return { left: left - 1, top: top2 - 1, width, height, font: font.replace('px ', 'px/1.3 ') };
  })();
  const said = `${W.rangeName(range, geo)}${many ? ' selected' : `, ${formatValue(valueAt(values, si, cell, at.r, at.c), cell?.s?.nf) || 'empty'}`}`;

  const fg = { color: 'hsl(var(--foreground))' }, muted = { color: 'hsl(var(--muted-foreground))' }, border = { borderColor: 'hsl(var(--sidebar-border))' };
  const field = 'w-full rounded-md border bg-transparent px-2 py-1 text-xs outline-none';
  return (
    <div ref={root} className="flex h-screen" style={{ background: 'var(--bg-gradient, hsl(var(--background)))' }}>
      <aside className="app-rail doc-rail fixed left-0 top-0 z-30 flex h-screen w-72 flex-col border-r transition-all duration-200" style={{ background: 'hsl(var(--sidebar-background))', borderColor: 'hsl(var(--sidebar-border))' }}>
        <Link to="/" className="flex items-center gap-2 border-b px-5 py-5" style={border}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ background: 'hsl(var(--primary))' }}><Globe2 className="h-5 w-5" style={{ color: 'hsl(var(--primary-foreground))' }} /></div>
          <span className="text-lg font-bold" style={fg}>The Guardian of Lore</span>
        </Link>
        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          <BackLink fallback={`/world/${worldId}/documents`} fallbackLabel="Documents" />
          <div className="space-y-2">
            <input defaultValue={doc.title} aria-label="Title" onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== doc.title) saveField({ title: v }); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
              className="w-full rounded-md border bg-transparent px-2 py-1 text-base font-bold outline-none focus:ring-1" style={{ ...fg, ...border }} title="Rename" />
            <textarea defaultValue={doc.description || ''} rows={2} aria-label="What is this?" placeholder="What is this? (optional)" onBlur={(e) => { if (e.target.value !== (doc.description || '')) saveField({ description: e.target.value }); }} className={`${field} resize-y focus:ring-1`} style={{ ...fg, ...border }} />
            <SaveButton className="flex w-full items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium hover:opacity-80" style={{ ...fg, ...border }} />
          </div>
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>Text</p>
            <label className="block text-[11px]" style={muted}>Font<FontSelect value={look.font} onChange={(font) => setLook((l) => ({ ...l, font }))} allowDefault="The app’s font" className="mt-0.5 text-xs" /></label>
            <label className="flex items-center justify-between text-[11px]" style={muted}>Size
              <span className="flex items-center gap-1.5"><input type="range" min="8" max="18" step="1" value={look.size} onChange={(e) => setLook((l) => ({ ...l, size: Number(e.target.value) }))} className="w-24" /><span className="w-10 tabular-nums">{look.size} pt</span></span>
            </label>
          </div>
          {aiEnabled && (
            <LoreLibrarian worldId={worldId} universeId={doc.universe_id || world?.universe_id} worldName={world?.name} focusKeys={[`document:${doc.id}`]} focusLabel={`the spreadsheet “${doc.title}”`}
              buttonLabel="Ask the Librarian about this" buttonClassName="flex w-full items-center gap-2 rounded-md border px-2 py-1.5 text-xs hover:bg-[hsl(var(--muted))] border-[hsl(var(--sidebar-border))] text-[hsl(var(--sidebar-foreground))]" />
          )}
          <DocumentFolderField doc={doc} worldId={worldId} onMoved={(v) => setDoc((d) => ({ ...d, folder_id: v }))} />
          <Connections doc={doc} worldId={worldId} universeId={doc.universe_id || world?.universe_id} />
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={muted}>File</p>
            <SideButton icon={Download} onClick={() => download('xlsx')} disabled={!!busy}>Download as Excel (.xlsx)</SideButton>
            <SideButton icon={Download} onClick={() => download('csv')} disabled={!!busy}>Download {wb.sheets.length > 1 ? 'this sheet ' : ''}as CSV</SideButton>
            {doc.original_url && <SideButton icon={FileDown} onClick={() => { const a = document.createElement('a'); a.href = doc.original_url; a.download = doc.file_name || ''; a.target = '_blank'; a.rel = 'noopener'; a.click(); }}>Download the original ({doc.file_name || 'file'})</SideButton>}
            <SideButton icon={Trash2} onClick={removeDoc} danger>Delete this spreadsheet</SideButton>
          </div>
        </div>
        <SidebarRailToggle />
      </aside>

      <main className="ml-72 flex min-w-0 flex-1 flex-col">
        <SheetToolbar s={cell?.s || {}} back={focusCell} zoom={zoom} setZoom={setZoom} find={!!finding} history={{ undo: past.current.length > 0, redo: future.current.length > 0 }}
          menus={{ rows: rowsMenu, sort: sortMenu, freeze: freezeMenu, header, merged, canMerge: merged || (many && !allRows && !allCols) }}
          on={{ undo: () => { cancel(); step(past, future); focusCell(); }, redo: () => { step(future, past); focusCell(); }, style: doStyle, toggle, borders, merge, total, header: (v) => act((w) => change(W.setSheet(w, si, { header: !!v })))(), find: () => setFinding((f) => (f ? null : { query: '', at: 0 })),
            formula: (f) => { commit(); setTimeout(() => { begin(`=${f}`, 'edit'); focusCell(); }, 0); } }} />
        <div className="flex items-stretch border-b text-xs" style={{ background: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--card-foreground))' }}>
          <input value={nameBox ?? W.rangeName(range, geo)} onFocus={(e) => { setNameBox(W.rangeName(range, geo)); const el = e.target; setTimeout(() => el.select(), 0); }} onChange={(e) => setNameBox(e.target.value)} onBlur={() => setNameBox(null)} title="Type a cell, such as C12, to go there" aria-label="Go to cell"
            onKeyDown={(e) => {
              if (e.key === 'Escape') { setNameBox(null); focusCell(); }
              if (e.key !== 'Enter') return;
              const g = parseRange(nameBox || '');
              if (g && g.r2 < W.MAX_ROWS && g.c2 < W.MAX_COLS) { commit(); grow(g.r2, g.c2); setSel({ r: g.r1, c: g.c1, r2: g.r2, c2: g.c2 }); reveal.current = { r: g.r1, c: g.c1 }; }
              setNameBox(null); focusCell();
            }}
            className="w-24 shrink-0 border-r bg-transparent px-2 py-1.5 text-center font-medium outline-none" style={{ borderColor: 'hsl(var(--border))' }} />
          <span className="shrink-0 self-center px-2 italic opacity-50" aria-hidden>fx</span>
          <textarea ref={bar} rows={1} aria-label="Contents of the cell" value={draft ? draft.text : editText(cell)} spellCheck={false}
            onFocus={() => { if (!draft) begin(editText(cell), 'edit'); }} onChange={(e) => begin(e.target.value, 'edit')} onKeyDown={keys}
            onBlur={(e) => { if (e.relatedTarget !== input.current && !pointing.current) commit(); }}
            className="min-w-0 flex-1 resize-none bg-transparent py-1.5 pr-2 font-mono text-xs outline-none" style={{ height: draft?.text.includes('\n') && document.activeElement === bar.current ? 64 : 28 }} />
          {link && !draft && <a href={link} target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-1 px-3 hover:underline" style={{ color: 'hsl(var(--primary))' }}><ExternalLink className="h-3.5 w-3.5" /> Open link</a>}
        </div>
        <ContextMenu>
          <ContextMenuTrigger asChild>
            <div className="relative min-h-0 flex-1" role="group" aria-label={`Sheet ${sheet.name}`}>
              <Grid ref={grid} sheet={sheet} si={si} values={values} geo={geo} look={look} zoom={zoom} range={range} active={activeBox} marks={marks} clip={clip?.si === si ? clip.range : null} readOnlyFill={typing}
                onDown={down} onDrag={dragTo} onTap={tap} onOpen={(h) => { if (draft) return; if (linkOf(sheet.rows[h.r]?.[h.c]) && !sheet.rows[h.r][h.c].v) return; edit(); }}
                onSize={size} onFit={fit} onFill={fill} onNearEnd={(axis) => setWant((w) => (axis === 'r' ? (geo.rows < W.MAX_ROWS ? { ...w, rows: geo.rows + 30 } : w) : geo.cols < W.MAX_COLS ? { ...w, cols: geo.cols + 5 } : w))}>
                {(view) => (
                  <>
                    <PlaceWatcher view={view} onMove={placeIt} />
                    <textarea ref={input} value={draft ? draft.text : ''} spellCheck={typing && !draft.text.startsWith('=')} autoComplete="off" autoCapitalize="off" aria-label={`Cell ${said}`} aria-describedby="sheet-help"
                      onChange={(e) => { pointing.current = null; begin(e.target.value, draft?.mode || 'type'); }} onKeyDown={keys} onCopy={copy(false)} onCut={copy(true)} onPaste={paste}
                      onBlur={(e) => { if (e.relatedTarget === bar.current || pointing.current || !e.relatedTarget) return; commit(); }}
                      onPointerDown={() => { pointing.current = null; if (draft?.mode === 'type') setDraft({ ...draft, mode: 'edit' }); }}
                      className="absolute resize-none overflow-hidden rounded-none outline-none" style={{ ...box2, padding: '3px 4px', zIndex: 10, border: '2px solid hsl(var(--primary))', background: 'hsl(var(--card))', color: 'hsl(var(--card-foreground))',
                        textAlign: 'left', opacity: typing ? 1 : 0, pointerEvents: typing ? 'auto' : 'none', caretColor: typing ? undefined : 'transparent', boxShadow: typing ? '0 4px 16px rgb(0 0 0 / 0.3)' : undefined }} />
                    {finding && <FindBar query={finding.query} setQuery={(query) => setFinding({ query, at: 0 })} count={found.length} at={finding.at} go={(d) => showFound((finding.at + d + found.length) % found.length)} onClose={() => { setFinding(null); focusCell(); }} />}
                  </>
                )}
              </Grid>
              <p id="sheet-help" className="sr-only">Arrow keys move between cells. Type to replace a cell, or press F2 to change it. Press Escape, then Tab, to leave the cells.</p>
              <p className="sr-only" aria-live="polite">{typing ? '' : said}</p>
            </div>
          </ContextMenuTrigger>
          <ContextMenuContent className="max-h-[80vh] w-64 overflow-y-auto" onCloseAutoFocus={(e) => { e.preventDefault(); focusCell(); }}><MenuItems items={cellMenu} Item={ContextMenuItem} Separator={ContextMenuSeparator} /></ContextMenuContent>
        </ContextMenu>
        <SheetTabs sheets={wb.sheets} active={si} onPick={show} stats={stats} {...sheetOps} />
        {busy && <div className="fixed bottom-14 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-sm shadow-lg" style={{ background: 'hsl(var(--card))', ...fg }}><Loader2 className="h-4 w-4 animate-spin" /> {busy}</div>}
      </main>
    </div>
  );
}

// Tells the editor when the view scrolled, so the typing box follows its cell.
function PlaceWatcher({ view, onMove }) {
  const move = useRef(onMove);
  move.current = onMove;
  useLayoutEffect(() => { move.current(); }, [view]);
  return null;
}

// The workbook with what was typed into one cell.
function typed(wb, si, at, old, text) {
  if (text === editText(old)) return wb;
  const p = parseInput(text, old?.s?.nf || '');
  const s = p.nf && !old?.s?.nf ? W.style({ ...old?.s, nf: p.nf }) : old?.s;
  if (p.f) {
    const bare = p.f.replace(/"(?:[^"]|"")*"/g, ''), open = (bare.match(/\(/g) || []).length - (bare.match(/\)/g) || []).length;
    return W.putCells(wb, si, [{ ...at, cell: { f: p.f + ')'.repeat(Math.max(0, open)), s } }]);
  }
  return W.putCells(wb, si, [{ ...at, cell: { v: p.v, s, ...(old?.l && p.v !== null ? { l: old.l } : {}) } }]);
}
