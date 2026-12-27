import React, { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { formatValue } from '@/lib/sheets/format';
import { isErr, valueAt } from '@/lib/sheets/formula';
import { isEmpty } from '@/lib/sheets/workbook';
import { cellFont, indexAt, textWidth } from '@/lib/sheets/geometry';
import { colName } from '@/lib/sheets/refs';

// The cells. Only the ones in view are drawn, so long sheets stay quick.
// Frozen rows and columns live in their own strips that stay put.

const HEAD_W = 46, HEAD_H = 24;
const LINE = 'hsl(var(--border))', PAPER = 'hsl(var(--card))', HEAD = 'hsl(var(--muted))';

const light = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
// Text stays readable whatever the theme: chosen colours are nudged only when they would vanish.
function inkFor(s, darkPaper) {
  if (s?.bg) return s.color && Math.abs(light(s.color) - light(s.bg)) > 0.25 ? s.color : light(s.bg) > 0.55 ? '#1c1917' : '#ffffff';
  if (!s?.color) return undefined;
  if (darkPaper && light(s.color) < 0.4) return `color-mix(in srgb, ${s.color} 45%, white)`;
  if (!darkPaper && light(s.color) > 0.75) return `color-mix(in srgb, ${s.color} 50%, black)`;
  return s.color;
}
export const linkOf = (cell) => cell?.l || (typeof cell?.v === 'string' && /^https?:\/\/\S+$/i.test(cell.v) ? cell.v : '');

const mergeAt = (merges, r, c) => (merges.length ? merges.find((m) => r >= m.r && r < m.r + m.rs && c >= m.c && c < m.c + m.cs) : undefined);

function CellBox({ cell, value, left, top, width, height, room, look, zoom, dark }) {
  const s = cell.s, font = cellFont(s, look, zoom);
  let text = formatValue(value, s?.nf);
  const number = typeof value === 'number';
  const align = s?.al || (number ? 'right' : typeof value === 'boolean' || isErr(value) ? 'center' : 'left');
  const pad = 4 * zoom, wraps = s?.wrap || text.includes('\n');
  let spill = width;
  if (number && textWidth(text, font) > width - pad * 2 + 2) {
    if (!s?.nf) for (let p = 10; p > 0 && textWidth(text, font) > width - pad * 2 + 2; p--) { const t = String(+value.toPrecision(p)); if (Math.abs(value) >= 10 ** p) break; text = t; }
    if (textWidth(text, font) > width - pad * 2 + 2) text = '#'.repeat(Math.max(1, Math.floor((width - pad * 2) / Math.max(4, textWidth('#', font)))));
  } else if (!number && !wraps && align === 'left' && room > width) { const w = textWidth(text, font) + pad * 2; if (w > width) spill = Math.min(room, w + 2); }
  const edge = '1.5px solid hsl(var(--foreground) / 0.65)', bd = s?.bd || '';
  const link = linkOf(cell);
  return (
    <div style={{ position: 'absolute', left, top, width, height, background: s?.bg || undefined,
      borderTop: bd.includes('t') ? edge : undefined, borderBottom: bd.includes('b') ? edge : undefined, borderLeft: bd.includes('l') ? edge : undefined, borderRight: bd.includes('r') ? edge : undefined }}>
      {text !== '' && (
        <div style={{ position: 'absolute', left: 0, top: 0, width: spill - 1, height: height - 1, padding: `${2 * zoom}px ${pad}px`, overflow: 'hidden', display: 'flex', flexDirection: 'column',
          justifyContent: s?.va === 'top' ? 'flex-start' : s?.va === 'middle' ? 'center' : 'flex-end', background: spill > width && !s?.bg ? PAPER : undefined }}>
          <div style={{ font: font.replace('px ', 'px/1.3 '), textAlign: align, whiteSpace: wraps ? (s?.wrap ? 'pre-wrap' : 'pre') : 'pre', overflowWrap: s?.wrap ? 'anywhere' : undefined,
            color: isErr(value) ? 'hsl(var(--destructive))' : link && !s?.color ? 'hsl(var(--primary))' : inkFor(s, dark),
            textDecoration: [(s?.u || link) && 'underline', s?.x && 'line-through'].filter(Boolean).join(' ') || undefined }}>{text}</div>
        </div>
      )}
    </div>
  );
}

const hasFormula = new WeakMap();
const usesFormula = (row) => { if (!row) return false; if (!hasFormula.has(row)) hasFormula.set(row, row.some((c) => c?.f)); return hasFormula.get(row); };

const Row = memo(function Row({ r, row, c0, c1, lefts, ox, top, height, merges, values, si, look, zoom, dark }) {
  const out = [];
  // starts a little before the edge, so long text runs on from there (out of a frozen column too)
  for (let c = Math.max(0, c0 - 8); c <= c1 && row && c < row.length; c++) {
    const cell = row[c];
    if (!cell || lefts[c + 1] === lefts[c] || mergeAt(merges, r, c)) continue;
    const value = valueAt(values, si, cell, r, c);
    let end = c + 1;
    if (typeof value === 'string' && value) while (end < lefts.length - 1 && end - c < 16 && (end >= row.length || (isEmpty(row[end]) && !row[end]?.s?.bg)) && !mergeAt(merges, r, end)) end++;
    if (c < c0 && lefts[end] <= lefts[c0]) continue;
    out.push(<CellBox key={c} cell={cell} value={value} left={lefts[c] - ox} top={0} width={lefts[c + 1] - lefts[c]} height={height} room={lefts[end] - lefts[c]} look={look} zoom={zoom} dark={dark} />);
  }
  return <div style={{ position: 'absolute', left: 0, right: 0, top, height, borderBottom: `1px solid ${LINE}` }}>{out}</div>;
});

function Pane({ rows, cols, ox, oy, sheet, si, values, geo, look, zoom, dark, boxes, style }) {
  const { lefts, tops } = geo;
  const lines = [], list = [];
  for (let c = cols[0]; c <= cols[1]; c++) if (lefts[c + 1] > lefts[c]) lines.push(<div key={c} style={{ position: 'absolute', left: lefts[c + 1] - ox - 1, top: tops[rows[0]] - oy, width: 1, height: tops[rows[1] + 1] - tops[rows[0]], background: LINE }} />);
  for (let r = rows[0]; r <= rows[1]; r++) {
    if (tops[r + 1] === tops[r]) continue;
    const row = sheet.rows[r];
    list.push(<Row key={r} r={r} row={row} c0={cols[0]} c1={cols[1]} lefts={lefts} ox={ox} top={tops[r] - oy} height={tops[r + 1] - tops[r]} merges={sheet.merges} values={usesFormula(row) ? values : null} si={si} look={look} zoom={zoom} dark={dark} />);
  }
  const merged = sheet.merges.filter((m) => m.r <= rows[1] && m.r + m.rs > rows[0] && m.c <= cols[1] && m.c + m.cs > cols[0]);
  return (
    <div style={{ position: 'relative', overflow: 'hidden', background: PAPER, ...style }}>
      {lines}{list}
      {merged.map((m) => {
        const w = lefts[Math.min(geo.cols, m.c + m.cs)] - lefts[m.c], h = tops[Math.min(geo.rows, m.r + m.rs)] - tops[m.r], cell = sheet.rows[m.r]?.[m.c];
        return (
          <div key={`${m.r}:${m.c}`} style={{ position: 'absolute', left: lefts[m.c] - ox, top: tops[m.r] - oy, width: w, height: h, background: PAPER, borderRight: `1px solid ${LINE}`, borderBottom: `1px solid ${LINE}` }}>
            {cell && <CellBox cell={cell} value={valueAt(values, si, cell, m.r, m.c)} left={0} top={0} width={w} height={h} room={w} look={look} zoom={zoom} dark={dark} />}
          </div>
        );
      })}
      {boxes.map(({ range: g, key, ...css }) => (
        <div key={key} style={{ position: 'absolute', pointerEvents: 'none', left: lefts[g.c1] - ox - 1, top: tops[g.r1] - oy - 1, width: lefts[Math.min(geo.cols, g.c2 + 1)] - lefts[g.c1] + 1, height: tops[Math.min(geo.rows, g.r2 + 1)] - tops[g.r1] + 1, ...css }} />
      ))}
    </div>
  );
}

const Grid = forwardRef(function Grid({ sheet, si, values, geo, look, zoom, range, active, marks = [], clip, readOnlyFill = false, onDown, onDrag, onUp, onTap, onOpen, onSize, onFit, onFill, onNearEnd, children }, ref) {
  const scroller = useRef(null), wrap = useRef(null), drag = useRef(null);
  const [view, setView] = useState({ x: 0, y: 0, w: 800, h: 500 });
  const [sizing, setSizing] = useState(null);
  const [filling, setFilling] = useState(null);
  const [dark, setDark] = useState(true);
  const { lefts, tops } = geo;

  const measure = useCallback(() => {
    const el = scroller.current;
    if (el) setView((v) => { const n = { x: el.scrollLeft, y: el.scrollTop, w: el.clientWidth, h: el.clientHeight }; return n.x === v.x && n.y === v.y && n.w === v.w && n.h === v.h ? v : n; });
  }, []);
  useLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(scroller.current);
    return () => ro.disconnect();
  }, [measure]);
  // is the theme's paper dark? (checked again when the theme changes)
  useEffect(() => {
    const look2 = () => { const m = /([\d.]+)%\s*$/.exec(getComputedStyle(document.documentElement).getPropertyValue('--card').trim()); if (m) setDark(Number(m[1]) < 50); };
    look2();
    const mo = new MutationObserver(look2);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
    return () => mo.disconnect();
  }, []);

  // frozen strips, unless they would fill the window
  let fr = Math.min(sheet.freeze?.r || 0, geo.rows - 1), fc = Math.min(sheet.freeze?.c || 0, geo.cols - 1);
  if (tops[fr] > (view.h - HEAD_H) * 0.6) fr = 0;
  if (lefts[fc] > (view.w - HEAD_W) * 0.6) fc = 0;
  const fw = lefts[fc], fh = tops[fr];
  const c0 = Math.max(fc, indexAt(lefts, view.x + fw)), c1 = Math.min(geo.cols - 1, indexAt(lefts, view.x + view.w - HEAD_W) + 1);
  const r0 = Math.max(fr, indexAt(tops, view.y + fh) - 2), r1 = Math.min(geo.rows - 1, indexAt(tops, view.y + view.h - HEAD_H) + 3);

  const hit = useCallback((e) => {
    const box = scroller.current.getBoundingClientRect();
    const x = e.clientX - box.left, y = e.clientY - box.top;
    const px = x - HEAD_W, py = y - HEAD_H;
    const c = indexAt(lefts, Math.max(0, px < fw ? px : px + scroller.current.scrollLeft)), r = indexAt(tops, Math.max(0, py < fh ? py : py + scroller.current.scrollTop));
    return { r, c, zone: px < 0 && py < 0 ? 'all' : px < 0 ? 'row' : py < 0 ? 'col' : 'cell', out: { x: x > box.width - 16 ? 1 : px < fw && x < HEAD_W ? -1 : 0, y: y > box.height - 16 ? 1 : y < HEAD_H ? -1 : 0 } };
  }, [lefts, tops, fw, fh]);
  const hitRef = useRef(hit);
  hitRef.current = hit;

  useImperativeHandle(ref, () => ({
    // where a cell is, in this component's own box
    place(r, c, r2 = r, c2 = c) {
      const x = HEAD_W + lefts[c] - (c < fc ? 0 : view.x), y = HEAD_H + tops[r] - (r < fr ? 0 : view.y);
      return { x, y, w: lefts[c2 + 1] - lefts[c], h: tops[r2 + 1] - tops[r], maxW: view.w, maxH: view.h, minX: HEAD_W, minY: HEAD_H };
    },
    reveal(r, c) {
      const el = scroller.current;
      if (!el || r >= geo.rows || c >= geo.cols) return;
      if (c >= fc) { if (lefts[c] < el.scrollLeft + fw) el.scrollLeft = lefts[c] - fw; else if (lefts[c + 1] > el.scrollLeft + el.clientWidth - HEAD_W) el.scrollLeft = Math.min(lefts[c] - fw, lefts[c + 1] - el.clientWidth + HEAD_W); }
      if (r >= fr) { if (tops[r] < el.scrollTop + fh) el.scrollTop = tops[r] - fh; else if (tops[r + 1] > el.scrollTop + el.clientHeight - HEAD_H) el.scrollTop = Math.min(tops[r] - fh, tops[r + 1] - el.clientHeight + HEAD_H); }
      measure();
    },
    page: () => Math.max(1, indexAt(tops, view.y + view.h - HEAD_H) - indexAt(tops, view.y + fh) - 1),
    toTop() { scroller.current.scrollTop = 0; scroller.current.scrollLeft = 0; },
  }), [lefts, tops, fc, fr, fw, fh, view, geo, measure]);

  // ── the mouse ── (touch scrolls; a tap picks a cell)
  const run = (e, d) => {
    drag.current = { ...d, x: e.clientX, y: e.clientY };
    const move = (ev) => { if (ev.pointerId !== e.pointerId) return; drag.current.x = ev.clientX; drag.current.y = ev.clientY; d.move(ev); };
    const timer = setInterval(() => { // keep going when held past an edge
      const el = scroller.current;
      if (!drag.current || !el || !d.scrolls) return;
      const ev = { clientX: drag.current.x, clientY: drag.current.y }, { out } = hitRef.current(ev);
      if (!out.x && !out.y) return;
      el.scrollLeft += out.x * 24; el.scrollTop += out.y * 24;
      d.move(ev);
    }, 40);
    const stop = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      clearInterval(timer);
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop);
      drag.current = null;
      d.end(ev);
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', stop); window.addEventListener('pointercancel', stop);
  };
  const down = (e) => {
    if (e.pointerType === 'touch' || (e.button !== 0 && e.button !== 2)) return;
    const box = scroller.current.getBoundingClientRect();
    if (e.clientX - box.left > scroller.current.clientWidth || e.clientY - box.top > scroller.current.clientHeight) return; // the scrollbars
    e.preventDefault();
    const h = hit(e);
    if (e.button === 2 || (e.ctrlKey && /Mac/.test(navigator.platform) && !e.metaKey)) { onDown(h, { menu: true }); return; }
    onDown(h, { extend: e.shiftKey, open: e.metaKey || e.ctrlKey });
    run(e, { scrolls: true, move: (ev) => { const n = hitRef.current(ev); onDrag(n, h.zone); }, end: () => onUp?.() });
  };
  const startSize = (axis, i) => (e) => {
    e.preventDefault(); e.stopPropagation();
    const starts = axis === 'c' ? lefts : tops, was = starts[i + 1] - starts[i], at = axis === 'c' ? e.clientX : e.clientY;
    let px = was;
    run(e, { move: (ev) => { px = Math.max(axis === 'c' ? 24 : 16, was + (axis === 'c' ? ev.clientX : ev.clientY) - at); setSizing({ axis, i, px }); }, end: () => { setSizing(null); if (px !== was) onSize(axis, i, Math.round(px / zoom)); } });
  };
  const startFill = (e) => {
    e.preventDefault(); e.stopPropagation();
    let to = null;
    run(e, {
      scrolls: true,
      move: (ev) => {
        const h = hitRef.current(ev), dy = h.r > range.r2 ? h.r - range.r2 : h.r < range.r1 ? h.r - range.r1 : 0, dx = h.c > range.c2 ? h.c - range.c2 : h.c < range.c1 ? h.c - range.c1 : 0;
        to = !dx && !dy ? null : Math.abs(dy) >= Math.abs(dx) ? { ...range, r1: Math.min(range.r1, h.r), r2: Math.max(range.r2, h.r) } : { ...range, c1: Math.min(range.c1, h.c), c2: Math.max(range.c2, h.c) };
        setFilling(to);
      },
      end: () => { setFilling(null); if (to) onFill(range, to); },
    });
  };

  const single = range.r1 === active.r1 && range.r2 === active.r2 && range.c1 === active.c1 && range.c2 === active.c2;
  const boxes = useMemo(() => [
    ...marks.map((m, i) => ({ key: `m${i}`, range: m.range, background: m.color, opacity: 0.35 })),
    !single && { key: 'range', range, background: 'hsl(var(--primary) / 0.16)', border: '1px solid hsl(var(--primary))' },
    { key: 'active', range: active, border: '2px solid hsl(var(--primary))' },
    clip && { key: 'clip', range: clip, border: '2px dashed hsl(var(--primary))' },
    filling && { key: 'fill', range: filling, border: '2px dashed hsl(var(--muted-foreground))' },
  ].filter(Boolean), [range, active, clip, filling, marks, single]);

  const heads = (axis, a, b, offset) => {
    const starts = axis === 'c' ? lefts : tops, [s1, s2] = axis === 'c' ? [range.c1, range.c2] : [range.r1, range.r2], out = [];
    for (let i = a; i <= b; i++) {
      const size = starts[i + 1] - starts[i];
      if (!size) continue;
      const on = i >= s1 && i <= s2, hiddenBefore = i > 0 && starts[i] === starts[i - 1];
      out.push(
        <div key={i} style={{ position: 'absolute', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, userSelect: 'none',
          ...(axis === 'c' ? { left: starts[i] - offset, top: 0, width: size, height: HEAD_H, borderRight: `1px solid ${LINE}`, borderLeft: hiddenBefore ? '3px double hsl(var(--primary))' : undefined }
            : { top: starts[i] - offset, left: 0, height: size, width: HEAD_W, borderBottom: `1px solid ${LINE}`, borderTop: hiddenBefore ? '3px double hsl(var(--primary))' : undefined }),
          background: on ? 'hsl(var(--primary) / 0.28)' : undefined, color: on ? 'hsl(var(--foreground))' : 'hsl(var(--muted-foreground))', fontWeight: on ? 600 : 400 }}>
          {axis === 'c' ? colName(i) : i + 1}
          <span data-skip onPointerDown={startSize(axis, i)} onDoubleClick={(e) => { e.stopPropagation(); onFit(axis, i); }}
            title={axis === 'c' ? 'Drag to change the width; double-click to fit' : 'Drag to change the height; double-click to fit'}
            style={{ position: 'absolute', touchAction: 'none', zIndex: 1, ...(axis === 'c' ? { right: -4, top: 0, bottom: 0, width: 8, cursor: 'col-resize' } : { bottom: -4, left: 0, right: 0, height: 8, cursor: 'row-resize' }) }} />
        </div>,
      );
    }
    return out;
  };
  const pane = (rows, cols, ox, oy, style) => <Pane rows={rows} cols={cols} ox={ox} oy={oy} sheet={sheet} si={si} values={values} geo={geo} look={look} zoom={zoom} dark={dark} boxes={boxes} style={style} />;
  const edge = '2px solid hsl(var(--muted-foreground) / 0.6)';
  const corner = { x: HEAD_W + lefts[Math.min(geo.cols, range.c2 + 1)] - (range.c2 < fc ? 0 : view.x), y: HEAD_H + tops[Math.min(geo.rows, range.r2 + 1)] - (range.r2 < fr ? 0 : view.y) };
  const showHandle = !readOnlyFill && range.r2 < geo.rows - 1 && range.c2 < geo.cols - 1 && corner.x > HEAD_W + (range.c2 < fc ? 0 : fw) && corner.y > HEAD_H + (range.r2 < fr ? 0 : fh) && corner.x < view.w - 4 && corner.y < view.h - 4;

  return (
    <div ref={wrap} className="relative h-full min-h-0 w-full overflow-hidden" style={{ background: PAPER, color: 'hsl(var(--card-foreground))' }}>
      <div ref={scroller} data-sheet-scroller className="h-full w-full overflow-auto" style={{ cursor: 'cell', overscrollBehavior: 'contain' }}
        onScroll={(e) => { measure(); const el = e.currentTarget; if (el.scrollTop + el.clientHeight > el.scrollHeight - 60 && el.scrollTop > 0) onNearEnd('r'); if (el.scrollLeft + el.clientWidth > el.scrollWidth - 60 && el.scrollLeft > 0) onNearEnd('c'); }}
        onPointerDown={down}
        onContextMenu={(e) => { if (e.nativeEvent.pointerType === 'touch') onDown(hit(e), { menu: true }); }}
        onClick={(e) => { if (e.nativeEvent.pointerType === 'touch' && !e.target.closest('[data-skip]')) onTap(hit(e)); }}
        onDoubleClick={(e) => { if (e.nativeEvent.pointerType !== 'touch' && !e.target.closest('[data-skip]')) { const h = hit(e); if (h.zone === 'cell') onOpen(h); } }}>
        <div style={{ position: 'relative', width: HEAD_W + lefts[geo.cols], height: HEAD_H + tops[geo.rows], display: 'grid', gridTemplateColumns: `${HEAD_W + fw}px 1fr`, gridTemplateRows: `${HEAD_H + fh}px 1fr` }}>
          <div style={{ position: 'sticky', left: 0, top: 0, zIndex: 3, background: HEAD, borderRight: fc ? edge : undefined, borderBottom: fr ? edge : undefined }}>
            <div title="Select everything" style={{ position: 'absolute', left: 0, top: 0, width: HEAD_W, height: HEAD_H, borderRight: `1px solid ${LINE}`, borderBottom: `1px solid ${LINE}` }} />
            <div style={{ position: 'absolute', left: HEAD_W, top: 0, width: fw, height: HEAD_H, borderBottom: `1px solid ${LINE}` }}>{heads('c', 0, fc - 1, 0)}</div>
            <div style={{ position: 'absolute', left: 0, top: HEAD_H, width: HEAD_W, height: fh, borderRight: `1px solid ${LINE}` }}>{heads('r', 0, fr - 1, 0)}</div>
            {fr > 0 && fc > 0 && pane([0, fr - 1], [0, fc - 1], 0, 0, { position: 'absolute', left: HEAD_W, top: HEAD_H, width: fw, height: fh })}
          </div>
          <div style={{ position: 'sticky', top: 0, zIndex: 2, background: HEAD, borderBottom: fr ? edge : undefined }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: HEAD_H, borderBottom: `1px solid ${LINE}` }}>{heads('c', c0, c1, fw)}</div>
            {fr > 0 && pane([0, fr - 1], [c0, c1], fw, 0, { position: 'absolute', left: 0, right: 0, top: HEAD_H, height: fh })}
          </div>
          <div style={{ position: 'sticky', left: 0, zIndex: 1, background: HEAD, borderRight: fc ? edge : undefined }}>
            <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: HEAD_W, borderRight: `1px solid ${LINE}` }}>{heads('r', r0, r1, fh)}</div>
            {fc > 0 && pane([r0, r1], [0, fc - 1], 0, fh, { position: 'absolute', left: HEAD_W, top: 0, bottom: 0, width: fw })}
          </div>
          {pane([r0, r1], [c0, c1], fw, fh)}
        </div>
      </div>
      {showHandle && <div data-skip onPointerDown={startFill} title="Drag to fill the cells beside it" style={{ position: 'absolute', left: corner.x - 5, top: corner.y - 5, width: 9, height: 9, background: 'hsl(var(--primary))', border: `1px solid ${PAPER}`, cursor: 'crosshair', touchAction: 'none', zIndex: 5 }} />}
      {sizing && <div style={{ position: 'absolute', pointerEvents: 'none', background: 'hsl(var(--primary))', zIndex: 6, ...(sizing.axis === 'c' ? { top: 0, bottom: 0, width: 2, left: HEAD_W + lefts[sizing.i] + sizing.px - (sizing.i < fc ? 0 : view.x) } : { left: 0, right: 0, height: 2, top: HEAD_H + tops[sizing.i] + sizing.px - (sizing.i < fr ? 0 : view.y) }) }} />}
      {children?.(view)}
    </div>
  );
});
export default Grid;
