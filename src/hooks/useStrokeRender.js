import { useRef } from 'react';
import { drawStrokeRegion } from '@/lib/strokeRender';

// Mid-stroke, only the patch the brush touched is redrawn (once per frame);
// the full styled render runs when the stroke ends. `getOpts` returns the live
// render settings; `fallback` does a full render when the fast path can't run.
export default function useStrokeRender({ terrainRef, canvasRef, offscreenRef, getOpts, fallback }) {
  const lastImgRef = useRef(null);
  const offSyncedRef = useRef(false);
  const rectRef = useRef(null);
  const frameRef = useRef(false);

  // Called by the full render with the colour buffer it just built.
  const remember = (img, copiedToOffscreen) => {
    lastImgRef.current = img;
    offSyncedRef.current = copiedToOffscreen;
  };

  const fits = (img, t) => img && t && img.width === t.cols && img.height === t.rows;

  const renderStroke = (x0, y0, x1, y1) => {
    const opts = getOpts();
    if (!opts.terrainLayer || !fits(lastImgRef.current, terrainRef.current)) { fallback(); return; }
    const r = rectRef.current;
    rectRef.current = r
      ? { x0: Math.min(r.x0, x0), y0: Math.min(r.y0, y0), x1: Math.max(r.x1, x1), y1: Math.max(r.y1, y1) }
      : { x0, y0, x1, y1 };
    if (frameRef.current) return;
    frameRef.current = true;
    requestAnimationFrame(() => {
      frameRef.current = false;
      const rect = rectRef.current;
      rectRef.current = null;
      const t = terrainRef.current, img = lastImgRef.current;
      if (!rect || !canvasRef.current || !fits(img, t)) return;
      if (!offscreenRef.current) offscreenRef.current = document.createElement('canvas');
      drawStrokeRegion(canvasRef.current.getContext('2d'), offscreenRef.current, img, t, rect,
        { ...getOpts(), synced: offSyncedRef.current });
      offSyncedRef.current = true;
    });
  };

  return { remember, renderStroke };
}