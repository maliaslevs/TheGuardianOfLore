import { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';

export const LABEL_DEFAULTS = {
  size: 16, color: '#1f2937', halo: true, halo_color: '#ffffff', spacing: 0.1,
  curve: 0, rotation: 0, text_case: 'asis', italic: false, opacity: 1, path: '', font: '',
};

// Free text labels on one map (mapId '' = the planet's globe), shown for the
// eras in their range.
export default function useMapLabels(worldId, mapId, existsIn, eraId, enabled = true) {
  const [labels, setLabels] = useState([]);
  const key = mapId || '';

  useEffect(() => {
    setLabels([]);
    if (!worldId || !enabled) return;
    let live = true;
    base44.entities.MapLabel.filter({ world_id: worldId, map_id: key })
      .then((l) => { if (live) setLabels(l); })
      .catch((err) => console.error(err));
    return () => { live = false; };
  }, [worldId, key, enabled]);

  const eraLabels = useMemo(
    () => labels.filter((l) => !existsIn || existsIn(l.founded_era_id, l.until_era_id, eraId)),
    [labels, existsIn, eraId],
  );

  const addLabel = async (data) => {
    const rec = await base44.entities.MapLabel.create({
      world_id: worldId, map_id: key, ...LABEL_DEFAULTS,
      ...(eraId ? { founded_era_id: eraId } : {}),
      ...data,
    });
    setLabels((prev) => [...prev, rec]);
    return rec;
  };
  const updateLabel = async (id, patch) => {
    setLabels((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    await base44.entities.MapLabel.update(id, patch);
  };
  const deleteLabel = async (id) => {
    setLabels((prev) => prev.filter((l) => l.id !== id));
    await base44.entities.MapLabel.delete(id);
  };

  return { labels, eraLabels, addLabel, updateLabel, deleteLabel };
}
