import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold, Italic, AlignLeft, AlignCenter, AlignRight, Rows3, Columns3, Trash2, PaintBucket, Baseline, Heading, X,
} from 'lucide-react';
import { useSaver } from '@/lib/saveHub';

// A table on a board. Click a cell to select it (drag or Shift-click for a
// range), double-click or just start typing to write in it. The bar above the
// table colours the selected cells' background and text, makes them bold or
// italic, aligns them, and adds or removes rows and columns.
//
// Stored on the card as table_data (JSON):
//   { rows: [[{ text, bg, color, bold, italic, align }]], header: bool, widths: [px…] }

const SWATCHES = ['#fef08a', '#fed7aa', '#fecaca', '#fbcfe8', '#ddd6fe', '#bfdbfe', '#a5f3fc', '#bbf7d0', '#e5e7eb', '#1f2937', '#ef4444', '#3b82f6'];
const TEXT_SWATCHES = ['#111827', '#ffffff', '#dc2626', '#ea580c', '#ca8a04', '#16a34a', '#2563eb', '#7c3aed', '#db2777', '#6b7280'];
const blank = () => ({ text: '' });
// Readable text on a filled cell when no text colour was chosen.
const autoInk = (bg) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(bg || '');
  if (!m) return undefined;
  const n = parseInt(m[1], 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.6 ? '#111827' : '#ffffff';
};

export function newTableData(rows = 3, cols = 3) {
  return JSON.stringify({ header: true, rows: Array.from({ length: rows }, () => Array.from({ length: cols }, blank)), widths: Array(cols).fill(120) });
}
export function parseTable(s) {
  try {
    const t = s ? JSON.parse(s) : null;
    if (t && Array.isArray(t.rows) && t.rows.length) return { header: t.header !== false, rows: t.rows, widths: t.widths || [] };
  } catch { /* fall through */ }
  return JSON.parse(newTableData());
}
// Plain text of a table (for the Lore Librarian).
export const tableText = (s) => parseTable(s).rows.map((r) => r.map((c) => (c.text || '').replace(/\n/g, ' ')).join(' | ')).join('\n');

export default function BoardTable({ card, onSave, scroll = false }) {
  const [table, setTable] = useState(() => parseTable(card.table_data));
  const [sel, setSel] = useState(null); // { r0, c0, r1, c1 } anchor → focus
  const [editing, setEditing] = useState(null); // { r, c }
  const [draft, setDraftState] = useState('');
  // refs mirror the edit state so quick typing (before a re-render) never loses letters
  const editingRef = useRef(null);
  const draftRef = useRef('');
  const setDraft = (v) => { const next = typeof v === 'function' ? v(draftRef.current) : v; draftRef.current = next; setDraftState(next); };
  const [pickerFor, setPickerFor] = useState(null); // 'bg' | 'color'
  const wrapRef = useRef(null);
  const catcher = useRef(null); // hidden field that takes typing while cells are selected
  const focusCatcher = () => catcher.current?.focus({ preventScroll: true });
  const dragging = useRef(false);
  const saveTimer = useRef(null);
  const lastSaved = useRef(card.table_data || '');
  const tableRef = useRef(table);
  tableRef.current = table;

  // Pick up changes made elsewhere (e.g. after a reload) when not editing here.
  useEffect(() => {
    if (card.table_data && card.table_data !== lastSaved.current && !editing) { setTable(parseTable(card.table_data)); lastSaved.current = card.table_data; }
  }, [card.table_data]); // eslint-disable-line

  const commit = (next) => {
    setTable(next);
    const s = JSON.stringify(next);
    lastSaved.current = s;
    clearTimeout(saveTimer.current);
    waiting.current = s;
    saveTimer.current = setTimeout(() => sendRef.current(), 400);
  };
  // what is still to be saved goes at once when the board is closed
  const waiting = useRef(null), sendRef = useRef(null);
  sendRef.current = () => { clearTimeout(saveTimer.current); const s = waiting.current; waiting.current = null; if (s !== null) onSave({ table_data: s }); };
  useEffect(() => () => sendRef.current(), []);
  useSaver({ busy: () => waiting.current !== null, flush: () => sendRef.current() });

  const nR = table.rows.length, nC = Math.max(...table.rows.map((r) => r.length));
  const rect = sel ? { r0: Math.min(sel.r0, sel.r1), r1: Math.max(sel.r0, sel.r1), c0: Math.min(sel.c0, sel.c1), c1: Math.max(sel.c0, sel.c1) } : null;
  const inSel = (r, c) => rect && r >= rect.r0 && r <= rect.r1 && c >= rect.c0 && c <= rect.c1;
  const cellAt = (r, c) => table.rows[r]?.[c] || blank();

  // Close the selection when you press anywhere outside the table.
  useEffect(() => {
    if (!sel && !editing) return undefined;
    const away = (e) => { if (!wrapRef.current?.contains(e.target) && !e.target.closest?.('[data-font-menu]')) { finishEdit(); setSel(null); setPickerFor(null); } };
    window.addEventListener('pointerdown', away, true);
    return () => window.removeEventListener('pointerdown', away, true);
  });
  useEffect(() => {
    const up = () => { dragging.current = false; };
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);

  const mapSelected = (fn) => commit({
    ...table, rows: table.rows.map((row, r) => row.map((cell, c) => (inSel(r, c) ? fn(cell) : cell))),
  });
  const startEdit = (r, c, initial) => {
    editingRef.current = { r, c };
    setEditing({ r, c });
    setDraft(initial ?? cellAt(r, c).text ?? '');
    setSel({ r0: r, c0: c, r1: r, c1: c });
  };
  function finishEdit(move = null) {
    const ed = editingRef.current;
    if (!ed) return;
    const { r, c } = ed;
    const text = draftRef.current;
    editingRef.current = null;
    const t = tableRef.current;
    if (text !== (t.rows[r]?.[c]?.text || '')) {
      commit({ ...t, rows: t.rows.map((row, ri) => row.map((cell, ci) => (ri === r && ci === c ? { ...cell, text } : cell))) });
    }
    setEditing(null);
    if (move) {
      const nr = Math.min(nR - 1, Math.max(0, r + move[0])), nc = Math.min(nC - 1, Math.max(0, c + move[1]));
      setSel({ r0: nr, c0: nc, r1: nr, c1: nc });
      focusCatcher(); // keep typing in the table (but not when you clicked away)
    }
  }

  // ── rows and columns ──
  const addRow = (below = true) => {
    const at = rect ? (below ? rect.r1 + 1 : rect.r0) : nR;
    const rows = [...table.rows];
    rows.splice(at, 0, Array.from({ length: nC }, blank));
    commit({ ...table, rows });
    setSel({ r0: at, c0: rect?.c0 ?? 0, r1: at, c1: rect?.c0 ?? 0 });
  };
  const addCol = (right = true) => {
    const at = rect ? (right ? rect.c1 + 1 : rect.c0) : nC;
    const widths = [...(table.widths || [])];
    widths.splice(at, 0, 120);
    commit({ ...table, widths, rows: table.rows.map((row) => { const r = [...row]; while (r.length < nC) r.push(blank()); r.splice(at, 0, blank()); return r; }) });
    setSel({ r0: rect?.r0 ?? 0, c0: at, r1: rect?.r0 ?? 0, c1: at });
  };
  const delRows = () => {
    if (!rect || nR - (rect.r1 - rect.r0 + 1) < 1) return;
    commit({ ...table, rows: table.rows.filter((_, r) => r < rect.r0 || r > rect.r1) });
    setSel(null);
  };
  const delCols = () => {
    if (!rect || nC - (rect.c1 - rect.c0 + 1) < 1) return;
    const keep = (_, c) => c < rect.c0 || c > rect.c1;
    commit({ ...table, widths: (table.widths || []).filter(keep), rows: table.rows.map((row) => row.filter(keep)) });
    setSel(null);
  };

  // ── keyboard: arrows, type to write, Delete clears, Enter edits ──
  const onKeyDown = (e) => {
    if (editingRef.current) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); finishEdit([1, 0]); }
      else if (e.key === 'Tab') { e.preventDefault(); finishEdit([0, e.shiftKey ? -1 : 1]); }
      else if (e.key === 'Escape') { editingRef.current = null; setEditing(null); }
      return;
    }
    if (!rect) return;
    const k = e.key;
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], Tab: [0, e.shiftKey ? -1 : 1] }[k];
    if (move) {
      e.preventDefault();
      const r = Math.min(nR - 1, Math.max(0, sel.r1 + move[0])), c = Math.min(nC - 1, Math.max(0, sel.c1 + move[1]));
      setSel(e.shiftKey && k !== 'Tab' ? { ...sel, r1: r, c1: c } : { r0: r, c0: c, r1: r, c1: c });
    } else if (k === 'Enter' || k === 'F2') { e.preventDefault(); startEdit(sel.r1, sel.c1); }
    else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); mapSelected((cell) => ({ ...cell, text: '' })); }
    else if (k === 'Escape') setSel(null);
    // (other typing arrives through the hidden field's input event)
  };

  const widths = useMemo(() => Array.from({ length: nC }, (_, c) => table.widths?.[c] || 120), [table.widths, nC]);
  // Drag a column's right edge to change its width.
  const startColResize = (c) => (e) => {
    e.stopPropagation(); e.preventDefault();
    const sx = e.clientX, w0 = widths[c];
    const zoom = wrapRef.current ? wrapRef.current.getBoundingClientRect().width / wrapRef.current.offsetWidth || 1 : 1;
    const mv = (ev) => {
      const w = Math.max(50, Math.round(w0 + (ev.clientX - sx) / zoom));
      setTable((t) => { const ws = Array.from({ length: nC }, (_, i) => t.widths?.[i] || 120); ws[c] = w; return { ...t, widths: ws }; });
    };
    const up = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
      commit(tableRef.current);
    };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  };

  const first = rect ? cellAt(rect.r0, rect.c0) : null;
  const tb = 'flex h-7 min-w-7 items-center justify-center rounded px-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40';
  const on = (v) => (v ? { background: 'hsl(var(--muted))', color: 'hsl(var(--foreground))' } : undefined);

  return (
    <div ref={wrapRef} className="relative outline-none">
      <textarea ref={catcher} aria-label="Type into the selected cell" tabIndex={-1} onKeyDown={onKeyDown}
        onInput={(e) => {
          const v = e.currentTarget.value; e.currentTarget.value = '';
          if (!v) return;
          if (editingRef.current) setDraft((d) => d + v);
          else if (rect) startEdit(sel.r1, sel.c1, v);
        }}
        className="pointer-events-none absolute left-0 top-0 h-px w-px resize-none opacity-0" />
      {/* cell tools (shown while cells are selected) */}
      {rect && !editing && (
        <div data-no-drag onPointerDown={(e) => e.stopPropagation()}
          className="relative flex flex-wrap items-center gap-0.5 border-b border-border bg-card px-1.5 py-1 text-xs" style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>
          <button title="Cell colour (highlight)" onClick={() => setPickerFor((p) => (p === 'bg' ? null : 'bg'))} className={tb} style={on(pickerFor === 'bg')}>
            <PaintBucket className="h-3.5 w-3.5" /><span className="ml-0.5 h-3 w-3 rounded-sm border border-border" style={{ background: first?.bg || 'transparent' }} />
          </button>
          <button title="Text colour" onClick={() => setPickerFor((p) => (p === 'color' ? null : 'color'))} className={tb} style={on(pickerFor === 'color')}>
            <Baseline className="h-3.5 w-3.5" /><span className="ml-0.5 h-1 w-3 rounded-sm" style={{ background: first?.color || 'hsl(var(--foreground))' }} />
          </button>
          <button title="Bold" onClick={() => mapSelected((c) => ({ ...c, bold: !first?.bold }))} className={tb} style={on(first?.bold)}><Bold className="h-3.5 w-3.5" /></button>
          <button title="Italic" onClick={() => mapSelected((c) => ({ ...c, italic: !first?.italic }))} className={tb} style={on(first?.italic)}><Italic className="h-3.5 w-3.5" /></button>
          {[['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]].map(([a, Icon]) => (
            <button key={a} title={`Align ${a}`} onClick={() => mapSelected((c) => ({ ...c, align: a }))} className={tb} style={on((first?.align || 'left') === a)}><Icon className="h-3.5 w-3.5" /></button>
          ))}
          <span className="mx-0.5 h-5 w-px bg-border" />
          <button title="Add a row below" onClick={() => addRow(true)} className={tb}><Rows3 className="h-3.5 w-3.5" />+</button>
          <button title="Add a column to the right" onClick={() => addCol(true)} className={tb}><Columns3 className="h-3.5 w-3.5" />+</button>
          <button title="Delete the selected rows" onClick={delRows} disabled={nR <= 1} className={tb}><Rows3 className="h-3.5 w-3.5" /><Trash2 className="h-3 w-3" /></button>
          <button title="Delete the selected columns" onClick={delCols} disabled={nC <= 1} className={tb}><Columns3 className="h-3.5 w-3.5" /><Trash2 className="h-3 w-3" /></button>
          <span className="mx-0.5 h-5 w-px bg-border" />
          <button title="First row is a header" onClick={() => commit({ ...table, header: !table.header })} className={tb} style={on(table.header)}><Heading className="h-3.5 w-3.5" /></button>
          {pickerFor && (
            <div className="absolute left-1 top-full z-30 mt-1 w-56 rounded-lg border border-border bg-card p-2 shadow-xl">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                {pickerFor === 'bg' ? 'Cell colour' : 'Text colour'}
                <button onClick={() => setPickerFor(null)}><X className="h-3.5 w-3.5" /></button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button title="None" onClick={() => mapSelected((c) => ({ ...c, [pickerFor]: '' }))}
                  className="flex h-6 w-6 items-center justify-center rounded border border-border bg-background"><X className="h-3 w-3 text-muted-foreground" /></button>
                {(pickerFor === 'bg' ? SWATCHES : TEXT_SWATCHES).map((c) => (
                  <button key={c} title={c} onClick={() => mapSelected((cell) => ({ ...cell, [pickerFor]: c }))}
                    className="h-6 w-6 rounded border-2" style={{ background: c, borderColor: first?.[pickerFor] === c ? 'hsl(var(--foreground))' : 'hsl(var(--border))' }} />
                ))}
                <label title="Any colour" className="relative h-6 w-6 cursor-pointer overflow-hidden rounded border border-border" style={{ background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}>
                  <input type="color" value={first?.[pickerFor] || (pickerFor === 'bg' ? '#fef08a' : '#111827')}
                    onChange={(e) => mapSelected((cell) => ({ ...cell, [pickerFor]: e.target.value }))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      <div data-no-drag className={scroll ? 'overflow-x-auto' : ''} onPointerDown={(e) => e.stopPropagation()}>
        <table className="border-collapse text-sm" style={{ tableLayout: 'fixed', width: widths.reduce((a, b) => a + b, 0) }}>
          <colgroup>{widths.map((w, c) => <col key={c} style={{ width: w }} />)}</colgroup>
          <tbody>
            {table.rows.map((row, r) => (
              <tr key={r}>
                {Array.from({ length: nC }, (_, c) => {
                  const cell = row[c] || blank();
                  const head = table.header && r === 0;
                  const isEditing = editing?.r === r && editing?.c === c;
                  const selected = inSel(r, c);
                  return (
                    <td key={c}
                      onPointerDown={(e) => {
                        if (isEditing || e.button !== 0) return;
                        if (editing) finishEdit();
                        dragging.current = true;
                        setSel((s) => (e.shiftKey && s ? { ...s, r1: r, c1: c } : { r0: r, c0: c, r1: r, c1: c }));
                        setPickerFor(null);
                        focusCatcher();
                      }}
                      onPointerEnter={() => { if (dragging.current && !editing) setSel((s) => (s ? { ...s, r1: r, c1: c } : s)); }}
                      onMouseDown={(e) => { if (!isEditing) e.preventDefault(); /* keep typing focus on the table */ }}
                      onDoubleClick={() => startEdit(r, c)}
                      className="relative border border-border px-2 py-1 align-top"
                      style={{
                        background: cell.bg || (head ? 'hsl(var(--muted))' : undefined),
                        color: cell.color || autoInk(cell.bg),
                        fontWeight: cell.bold || head ? 700 : 400,
                        fontStyle: cell.italic ? 'italic' : undefined,
                        textAlign: cell.align || 'left',
                        boxShadow: selected ? 'inset 0 0 0 2px hsl(var(--primary))' : undefined,
                        cursor: 'cell',
                      }}>
                      {isEditing ? (
                        <textarea autoFocus value={draft} rows={Math.max(1, draft.split('\n').length)}
                          onChange={(e) => setDraft(e.target.value)}
                          onFocus={(e) => { const n = e.target.value.length; e.target.setSelectionRange(n, n); }}
                          onBlur={() => finishEdit()}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); finishEdit([1, 0]); }
                            else if (e.key === 'Tab') { e.preventDefault(); finishEdit([0, e.shiftKey ? -1 : 1]); }
                            else if (e.key === 'Escape') { editingRef.current = null; setDraft(cell.text || ''); setEditing(null); focusCatcher(); }
                          }}
                          className="block w-full resize-none bg-transparent outline-none"
                          style={{ font: 'inherit', color: 'inherit', textAlign: 'inherit' }} />
                      ) : (
                        <span className="block min-h-[1.25em] whitespace-pre-wrap break-words">{cell.text}</span>
                      )}
                      {r === 0 && c < nC && (
                        <span onPointerDown={startColResize(c)} title="Drag to change the column width"
                          className="absolute -right-1 top-0 z-10 h-full w-2 cursor-col-resize" />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rect && (
        <p className="px-2 py-1 text-[10px] text-muted-foreground" style={{ fontFamily: 'ui-sans-serif, system-ui, sans-serif' }}>
          Click a cell to select it (drag for more), double-click or type to write.
        </p>
      )}
    </div>
  );
}
