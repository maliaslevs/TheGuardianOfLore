import { useRef, useState } from 'react';
import { replayGrowth } from '@/lib/mapGrowth';

const cloneGrid = (grid) => grid.map((row) => Float32Array.from(row));

const moveLines = (lines, { cols, rows, px, py, W = 800, H = 600 }) => { const s = (cols - 1 - 2 * px) / (cols - 1), sy = (rows - 1 - 2 * py) / (rows - 1), ox = (px / (cols - 1)) * W, oy = (py / (rows - 1)) * H; return lines.map((l) => l.map((v, i) => (i % 2 ? v * sy + oy : v * s + ox))); };

// Undo/redo stack of terrain snapshots, kept in a ref so every handler sees the
// latest stack. The first entry is the starting point, so up to `max` strokes
// can be undone after it.
export default function useTerrainHistory(terrainRef, max = 50) {
  const histRef = useRef({ stack: [], index: -1, cols: 0, rows: 0 });
  const [histState, setHistState] = useState({ canUndo: false, canRedo: false });

  const sync = () => {
    const h = histRef.current;
    setHistState({ canUndo: h.index > 0, canRedo: h.index < h.stack.length - 1 });
  };

  const reset = () => { histRef.current = { stack: [], index: -1, cols: 0, rows: 0 }; sync(); };

  const save = () => {
    const t = terrainRef.current;
    if (!t) return;
    const h = histRef.current;
    if (h.cols !== t.cols || h.rows !== t.rows) { h.stack = []; h.index = -1; h.cols = t.cols; h.rows = t.rows; }
    h.stack = h.stack.slice(0, h.index + 1);
    const grid = cloneGrid(t.heightmap); grid.cliffs = t.cliffs; h.stack.push(grid); // (with the lines of the cliffs carved so far)
    if (h.stack.length > max + 1) h.stack.shift();
    h.index = h.stack.length - 1;
    sync();
  };

  // Move through history; returns the grid to restore, or null.
  const step = (dir) => {
    const h = histRef.current;
    const next = h.index + dir;
    if (next < 0 || next >= h.stack.length) return null;
    h.index = next;
    sync();
    return Object.assign(cloneGrid(h.stack[next]), { cliffs: h.stack[next].cliffs });
  };

  // The map grew: grow every snapshot the same way so history keeps working.
  const grow = (oldCols, oldRows, g, seaLevel) => {
    const h = histRef.current;
    if (h.stack.length && h.cols === oldCols && h.rows === oldRows) {
      h.stack = h.stack.map((s) => Object.assign(replayGrowth(s, oldCols, oldRows, g.ops, seaLevel), { cliffs: s.cliffs && moveLines(s.cliffs, g) }));
      h.cols = g.cols; h.rows = g.rows;
    } else {
      histRef.current = { stack: [cloneGrid(g.grid)], index: 0, cols: g.cols, rows: g.rows };
    }
    sync();
  };

  return { histState, reset, save, step, grow };
}