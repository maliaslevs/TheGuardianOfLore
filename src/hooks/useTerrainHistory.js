import { useRef, useState } from 'react';
import { replayGrowth } from '@/lib/mapGrowth';

const cloneGrid = (grid) => grid.map((row) => Float32Array.from(row));

const moveLines = (lines, { cols, rows, px, py, W = 800, H = 600 }) => { const s = (cols - 1 - 2 * px) / (cols - 1), sy = (rows - 1 - 2 * py) / (rows - 1), ox = (px / (cols - 1)) * W, oy = (py / (rows - 1)) * H; return lines.map((l) => l.map((v, i) => (i % 2 ? v * sy + oy : v * s + ox))); };

// Undo/redo stack of terrain snapshots, kept in a ref so every handler sees the
// latest stack. The first entry is the starting point, so up to `max` strokes
// can be undone after it. A snapshot made by Regenerate also remembers the look
// (paint and seed) on each side of it, swapped when undo or redo crosses it.
export default function useTerrainHistory(terrainRef, max = 50) {
  const histRef = useRef({ stack: [], index: -1, cols: 0, rows: 0 });
  const [histState, setHistState] = useState({ canUndo: false, canRedo: false });

  const sync = () => {
    const h = histRef.current;
    setHistState({ canUndo: h.index > 0, canRedo: h.index < h.stack.length - 1 });
  };

  const reset = () => { histRef.current = { stack: [], index: -1, cols: 0, rows: 0 }; sync(); };

  const save = (lookBefore = null) => {
    const t = terrainRef.current;
    if (!t) return;
    const h = histRef.current;
    if (h.cols !== t.cols || h.rows !== t.rows) { h.stack = []; h.index = -1; h.cols = t.cols; h.rows = t.rows; }
    h.stack = h.stack.slice(0, h.index + 1);
    h.stack.push({ grid: cloneGrid(t.heightmap), cliffs: t.cliffs, swap: lookBefore ? { before: lookBefore, after: null } : null }); // (with the lines of the cliffs carved so far)
    if (h.stack.length > max + 1) h.stack.shift();
    h.index = h.stack.length - 1;
    sync();
  };

  // Move through history; returns { grid, cliffs, look } to restore (look only when it
  // changes), or null. lookNow(): the paint and seed as they are.
  const step = (dir, lookNow) => {
    const h = histRef.current;
    const next = h.index + dir;
    if (next < 0 || next >= h.stack.length) return null;
    const swap = h.stack[dir < 0 ? h.index : next].swap;
    let look = null;
    if (swap) {
      swap[dir < 0 ? 'after' : 'before'] = lookNow();
      look = swap[dir < 0 ? 'before' : 'after'];
    }
    h.index = next;
    sync();
    return { grid: cloneGrid(h.stack[next].grid), cliffs: h.stack[next].cliffs, look };
  };
  const eachLook = (fn) => histRef.current.stack.forEach((s) => { [s.swap?.before, s.swap?.after].forEach((l) => l && fn(l)); });

  // The map grew: grow every snapshot the same way so history keeps working.
  const grow = (oldCols, oldRows, g, seaLevel) => {
    const h = histRef.current;
    if (h.stack.length && h.cols === oldCols && h.rows === oldRows) {
      h.stack = h.stack.map((s) => ({ ...s, grid: replayGrowth(s.grid, oldCols, oldRows, g.ops, seaLevel), cliffs: s.cliffs && moveLines(s.cliffs, g) }));
      h.cols = g.cols; h.rows = g.rows;
    } else {
      histRef.current = { stack: [{ grid: cloneGrid(g.grid), swap: null }], index: 0, cols: g.cols, rows: g.rows };
    }
    sync();
  };

  return { histState, reset, save, step, grow, eachLook };
}