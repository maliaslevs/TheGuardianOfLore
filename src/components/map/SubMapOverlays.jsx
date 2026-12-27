import React, { useEffect, useRef } from 'react';
import { renderTownSnapshot } from '@/lib/town/townScene';

export const parseRect = (s) => {
  try { const r = s ? JSON.parse(s) : null; return r && r.w > 0 ? r : null; } catch (e) { return null; }
};

const isTown = (m) => m.scale_type === 'town' || m.scale_type === 'interior';

// Towns are drawn right onto the landmass they were cut from, like a
// satellite view, instead of living only as separate maps.
function TownOverlay({ map, rect }) {
  const ref = useRef(null);
  useEffect(() => {
    let off = false;
    renderTownSnapshot(map).then((c) => {
      const el = ref.current;
      if (off || !el) return;
      el.width = c.width; el.height = c.height;
      el.getContext('2d').drawImage(c, 0, 0);
    }).catch((e) => console.error(e));
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map.id, map.canvas_data, map.heightmap_url]);
  return (
    <canvas ref={ref} className="pointer-events-none absolute"
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }} />
  );
}

export default function SubMapOverlays({ maps = [], parentId }) {
  return maps
    .filter((m) => m.parent_map_id === parentId && isTown(m))
    .map((m) => ({ m, rect: parseRect(m.parent_rect) }))
    .filter(({ rect }) => rect)
    .map(({ m, rect }) => <TownOverlay key={m.id} map={m} rect={rect} />);
}