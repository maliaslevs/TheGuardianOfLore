import { useEffect, useRef } from 'react';
import { encodeHeightmap } from '@/lib/heightmapCodec';
import { uploadHeightmap } from '@/lib/heightmapFile';
import { moveTrees, writeTrees } from '@/lib/landscape/treeLayer';
import { storedPaint } from '@/lib/paintFile';
import { useSaver } from '@/lib/saveHub';

// Maps being saved right now: whoever opens one waits, so it never loads an older copy.
const saving = new Map(); // map id → { n: saves under way or queued, wait, free }
const begin = (id) => { let s = saving.get(id); if (!s) { s = { n: 0 }; s.wait = new Promise((r) => { s.free = r; }); saving.set(id, s); } s.n++; };
const finish = (id) => { const s = saving.get(id); if (s && --s.n <= 0) { saving.delete(id); s.free(); } };
export const mapSaving = (id) => saving.get(id)?.wait || null;

// Saves a landmass one write at a time. Each save snapshots its terrain, its
// target map and the save callback at the moment it is requested, so a save
// that finishes later (e.g. after switching maps) can never land on a
// different map. Nothing is saved until the open map's own terrain has loaded.
export default function useMapSave(refs) {
  const savingRef = useRef(false);
  const queueRef = useRef([]);
  // The flat map tries again by itself after a while (the 3D one sees to that in useLandSave).
  const failed = useRef(''), retry = useRef(0), persistRef = useRef(null), alone = !refs.onIdle;
  const tryAgain = () => { clearTimeout(retry.current); retry.current = 0; if (failed.current && !savingRef.current && refs.terrainOwnerRef.current === failed.current) persistRef.current?.(); };
  useEffect(() => () => { clearTimeout(retry.current); failed.current = ''; }, []);
  useSaver({ busy: () => alone && savingRef.current, failed: () => alone && !!failed.current && refs.terrainOwnerRef.current === failed.current, flush: () => { if (alone) tryAgain(); } });

  // Re-encode the paint layer only when it actually changed; the rest of the
  // time the last encoded layer rides along so a terrain stroke can't erase it.
  const takePaintData = () => {
    const { paintDirtyRef, paintCanvasRef, paintDataRef, paintRectRef, eraModeRef, paintLoadedRef } = refs;
    // In an era the paint canvas holds that era's strokes, which are saved as an
    // era layer; the landmass keeps its base-map paint.
    if (eraModeRef?.current) return paintDataRef.current;
    if (paintLoadedRef?.current === false && paintDataRef.current) return paintDataRef.current; // still arriving: never save over it
    if (paintDirtyRef.current && paintCanvasRef.current) {
      try {
        // Lossless: paint colours name the biome, so they must come back exactly.
        paintDataRef.current = paintCanvasRef.current.toDataURL('image/png');
        paintRectRef.current = null;
      } catch (e) {}
      paintDirtyRef.current = false;
    }
    return paintDataRef.current;
  };

  const writeMap = async ({ t, map, onChange, seed, sl, paintData: painted, upload, trees, extra: queued }) => {
    const owner = () => refs.terrainOwnerRef.current === map.id; let whole = true;
    // The terrain grid is stored as a file, never inline in the record.
    const extra = { cols: t.cols, rows: t.rows, sea_level: sl, ...queued };
    let storedInFile = !!map.heightmap_url;
    if (upload) {
      try {
        extra.heightmap_url = await uploadHeightmap(t.heightmap, t.cols, t.rows, map.name || 'map');
        extra.seed = t.seed || seed;
        storedInFile = true;
      } catch (e) {
        console.error('heightmap upload failed', e);
        whole = false; if (owner()) refs.terrainDirtyRef.current = true; // sent again with the next save
      }
    }
    let paintData = painted; try { paintData = await storedPaint(painted, map.name); } catch (e) { console.error('painting upload failed', e); }
    // Keep anything else stored on the map (e.g. older ocean colours) instead of
    // rebuilding canvas_data from scratch and silently dropping it.
    let kept = {};
    try { kept = map.canvas_data ? JSON.parse(map.canvas_data) || {} : {}; } catch (e) {}
    delete kept.heightmapEncoded;
    if (trees) { // planted on the 3D map, or moved along with a map that grew
      const rest = JSON.stringify(kept).length - JSON.stringify(kept.trees || null).length - (kept.paintData?.length || 0) + (paintData?.length || 0);
      try { const next = trees.moves ? await moveTrees(trees.from, trees.moves, map.width || 800, map.height || 600, rest, trees.cliffs, trees.cliffNear) : await writeTrees(trees, rest); if (next) kept.trees = next; else delete kept.trees; } catch (e) { console.error('trees not saved', e); refs.onTreesLost?.(); }
    }
    const stored = await onChange(JSON.stringify({
      ...kept,
      cols: t.cols, rows: t.rows,
      seed: t.seed || seed, seaLevel: sl,
      paintData,
      ...(storedInFile ? {} : { heightmapEncoded: encodeHeightmap(t.heightmap, t.cols, t.rows) }),
    }), extra, map.id);
    if (stored === false) { whole = false; if (owner()) { refs.terrainDirtyRef.current = true; refs.pendingExtraRef.current = { ...queued, ...refs.pendingExtraRef.current }; } }
    return whole;
  };

  const drain = async () => {
    savingRef.current = true;
    try {
      while (queueRef.current.length) {
        const job = queueRef.current.shift(); let ok = false;
        try { ok = await writeMap(job); } catch (e) { console.error('map not saved', e); if (refs.terrainOwnerRef.current === job.map.id) refs.terrainDirtyRef.current = true; }
        failed.current = ok ? '' : job.map.id; finish(job.map.id); job.done.forEach((f) => f(ok));
      }
    } finally {
      savingRef.current = false;
      refs.onIdle?.(); clearTimeout(retry.current); if (alone && failed.current) retry.current = setTimeout(tryAgain, 8000);
    }
  };

  // onDone(ok): once this save (or the later one that took its place) has finished
  const persistMap = (seed, onDone) => {
    const t = refs.terrainRef.current;
    const map = refs.mapDataRef.current;
    const onChange = refs.onMapChangeRef.current;
    if (!t || !map?.id || !onChange || refs.terrainOwnerRef.current !== map.id) return false;
    const job = {
      t, map, onChange, seed: seed || t.seed,
      sl: refs.seaLevelRef.current,
      paintData: takePaintData(),
      trees: refs.treesRef?.current?.() || null,
      upload: refs.terrainDirtyRef.current || !map.heightmap_url,
      extra: { ...refs.pendingExtraRef.current }, done: onDone ? [onDone] : [],
    };
    refs.terrainDirtyRef.current = false;
    refs.pendingExtraRef.current = {};
    const q = queueRef.current;
    const last = q[q.length - 1];
    if (last && last.map.id === map.id) {
      q[q.length - 1] = { ...job, upload: job.upload || last.upload, extra: { ...last.extra, ...job.extra }, done: [...last.done, ...job.done] };
    } else {
      q.push(job); begin(map.id);
    }
    if (!savingRef.current) drain();
    return true;
  };

  persistRef.current = persistMap; return persistMap;
}