import { useRef, useEffect } from 'react';
import { findAsset, initialRotation, drawStampOnMap } from '@/lib/town/assets';

const newSeed = () => Math.random().toString(36).slice(2, 8);
const roll = (assetId) => ({
  seed: newSeed(), variant: Math.floor(Math.random() * 12),
  jitter: 0.9 + Math.random() * 0.2, randRot: initialRotation(findAsset(assetId) || {}),
});

// The next element to be placed is rolled ahead of time, so the faded preview
// under the cursor is exactly what lands on the map.
export default function useStampGhost({ W, H, RS, assetId, size, randomRot, placeDeg, active }) {
  const ghostRef = useRef(null);
  const posRef = useRef(null);
  const nextRef = useRef(roll(assetId));

  const build = (x, y) => {
    const n = nextRef.current;
    return {
      id: Date.now() + Math.random(), stampId: assetId, x, y, size: size * n.jitter,
      rot: randomRot ? n.randRot : (placeDeg * Math.PI) / 180, seed: n.seed, variant: n.variant,
    };
  };

  const draw = () => {
    const c = ghostRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    const p = posRef.current;
    if (!active || !p) return;
    ctx.setTransform(RS, 0, 0, RS, 0, 0);
    ctx.globalAlpha = 0.55;
    drawStampOnMap(ctx, build(p.x, p.y));
    ctx.globalAlpha = 1;
  };

  useEffect(() => { nextRef.current = roll(assetId); }, [assetId]);
  useEffect(draw); // redraw the preview whenever its settings change

  return {
    ghostRef,
    // Take the previewed element and roll the next one.
    take: (x, y) => { const s = build(x, y); nextRef.current = roll(assetId); draw(); return s; },
    move: (pos) => { posRef.current = pos; draw(); },
    hide: () => { posRef.current = null; draw(); },
    currentDeg: () => (randomRot ? Math.round((nextRef.current.randRot * 180) / Math.PI) : placeDeg),
  };
}