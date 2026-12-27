import { useCallback, useEffect, useRef, useState } from 'react';
import useMapSave from '@/hooks/useMapSave';
import { toast } from '@/components/ui/use-toast';
import { useSaver } from '@/lib/saveHub';

const eraSig = (era) => (era ? [era.key, era.ownUrl, era.includeBase, ...(era.underlayUrls || [])].join('|') : '');

// Keeps land shaped or painted on the 3D map, a moment after each stroke, in
// the same form as the 2D map saves it. An editor (see landEditor) holds the
// land; its shapeDirty, paintDirty and treesDirty say what is still to be saved.
export default function useLandSave({ map, onMapChange, onBusy }) {
  const [state, setState] = useState('saved'); // saved | waiting | failed
  const now = useRef(null); now.current = { map, onMapChange, onBusy };
  const w = useRef({ timer: 0, editor: null, era: null, snapshot: false, writing: false, painting: 0, lost: false, told: false, gone: false, urls: new Set(), sent: {}, seen: null }).current;
  const refs = useRef(null);
  if (!refs.current) {
    const box = (v) => ({ current: v });
    refs.current = {
      terrainRef: box(null), terrainOwnerRef: box(null), terrainDirtyRef: box(false), pendingExtraRef: box({}), seaLevelRef: box(0.4),
      paintDirtyRef: box(false), paintCanvasRef: box(null), paintDataRef: box(null), paintRectRef: box(null), eraModeRef: box(false), onTreesLost: () => { w.lost = true; },
      treesRef: box(() => { const t = w.editor?.land.trees; return t && { ...t, groves: [...t.groves], cover: t.cover?.slice() || null }; }), // (as they are now)
      mapDataRef: { get current() { return now.current.map; } },
      onMapChangeRef: box(async (data, extra, id) => { w.sent = { data, url: extra.heightmap_url || now.current.map.heightmap_url }; if (await now.current.onMapChange(data, extra, id) === false) w.lost = true; }),
      onIdle: () => { w.writing = false; settled(); },
    };
  }
  const persist = useMapSave(refs.current);

  const flushRef = useRef(null);
  function settled() {
    if (w.writing || w.painting || w.timer) return;
    const failed = w.lost || refs.current.terrainDirtyRef.current; w.lost = false;
    if (failed) { if (w.editor) { w.editor.shapeDirty = w.editor.treesDirty = true; w.editor.paintDirty ||= !!w.editor.land.own; } if (!w.told) toast({ title: 'The land isn’t saved yet', description: w.gone ? 'Your last strokes did not reach the server.' : 'It is tried again in a moment. Please keep this page open.', variant: 'destructive' }); w.told = true; if (!w.gone) w.timer = setTimeout(() => flushRef.current(), 6000); } else w.told = false;
    setState(failed ? 'failed' : 'saved'); now.current.onBusy?.(false);
  }

  const flush = useCallback(() => {
    clearTimeout(w.timer); w.timer = 0; const { editor, era } = w, r = refs.current; if (!editor) return;
    const { land } = editor, { terrain } = land;
    if (era && editor.paintDirty) { // an era's painting is a layer of its own
      editor.paintDirty = false; w.painting++; const { snapshot } = w;
      era.onSave(editor.picture().toDataURL('image/png'), era.key, snapshot ? { snapshot: true } : undefined)
        .then((url) => { w.urls.add(url); if (snapshot) w.snapshot = false; }, (err) => { console.error(err); w.lost = true; })
        .finally(() => { w.painting--; settled(); });
    }
    if (!editor.shapeDirty && !editor.paintDirty && !editor.treesDirty) { settled(); return; }
    r.terrainRef.current = { heightmap: terrain.heightmap, cols: terrain.cols, rows: terrain.rows, seed: terrain.seed }; r.terrainOwnerRef.current = land.map.id; r.seaLevelRef.current = land.sea; r.eraModeRef.current = !!era;
    try { r.paintDataRef.current = JSON.parse(now.current.map.canvas_data || 'null')?.paintData || null; } catch { r.paintDataRef.current = null; }
    if (editor.shapeDirty) r.terrainDirtyRef.current = true;
    if (editor.paintDirty) { r.paintCanvasRef.current = editor.picture(); r.paintDirtyRef.current = true; }
    editor.shapeDirty = editor.paintDirty = editor.treesDirty = false; w.writing = true; persist(terrain.seed);
  }, []);

  flushRef.current = flush; useSaver({ busy: () => !!w.timer || w.writing || w.painting > 0, failed: () => state === 'failed', flush: () => { if (w.timer) flush(); } });

  // a stroke has ended (snapshot: this era now stands on its own)
  const changed = useCallback((editor, era, { snapshot = false } = {}) => {
    if (w.editor && w.editor !== editor && w.timer) flush();
    w.editor = editor; w.era = era; if (snapshot) w.snapshot = true;
    setState('waiting'); now.current.onBusy?.(true); clearTimeout(w.timer); w.timer = setTimeout(flush, 700);
  }, []);
  useEffect(() => { w.gone = false; return () => { w.gone = true; if (w.timer) flush(); }; }, []); // leaving the map
  useEffect(() => { if (state === 'saved') return undefined; const stay = (e) => { e.preventDefault(); e.returnValue = ''; }; window.addEventListener('beforeunload', stay); return () => window.removeEventListener('beforeunload', stay); }, [state]);

  // A number that changes when the land was changed somewhere else, and must be loaded again.
  const version = (m, era) => {
    const v = { n: w.seen?.n || 0, data: m.canvas_data, url: m.heightmap_url, era: eraSig(era), key: era?.key || '' }, was = w.seen;
    const same = !was || ((v.data === was.data && v.url === was.url) || (v.data === w.sent.data && v.url === w.sent.url)) && (v.era === was.era || (v.key === was.key && !!era && (w.painting > 0 || w.urls.has(era.ownUrl))));
    if (!same) v.n++; w.seen = v; return v.n;
  };
  const done = async () => { flush(); while (w.writing || w.painting) await new Promise((r) => setTimeout(r, 100)); };
  return { state, changed, done, version };
}
