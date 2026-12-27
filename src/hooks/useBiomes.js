import { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { allBiomes, makeBiomeLookup } from '@/lib/biomes';

// Built-in plus this universe's custom biomes, and a colour -> biome lookup.
export default function useBiomes(universeId) {
  const [custom, setCustom] = useState([]);
  const [tag] = useState(() => Math.random().toString(36).slice(2));
  useEffect(() => {
    if (!universeId) return;
    const load = () => base44.entities.Biome.filter({ universe_id: universeId }, 'name').then(setCustom).catch((e) => console.error(e));
    load();
    // Other parts of the page keep their own copy: refresh when one changes them.
    const onChange = (e) => { if (e.detail?.universeId === universeId && e.detail?.from !== tag) load(); };
    window.addEventListener('biomes-changed', onChange);
    return () => window.removeEventListener('biomes-changed', onChange);
  }, [universeId]);
  const announce = () => window.dispatchEvent(new CustomEvent('biomes-changed', { detail: { universeId, from: tag } }));

  const biomes = useMemo(() => allBiomes(custom), [custom]);
  const lookup = useMemo(() => makeBiomeLookup(biomes), [biomes]);

  const addBiome = async (data) => {
    const rec = await base44.entities.Biome.create({ universe_id: universeId, ...data });
    setCustom((prev) => [...prev, rec]);
    announce();
    return rec;
  };
  const updateBiome = async (id, patch) => {
    setCustom((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
    await base44.entities.Biome.update(id, patch);
    announce();
  };
  // what grows by itself on one of the app's own biomes ('': as usual)
  const plantBuiltin = async (biome, plants) => {
    const mine = custom.filter((b) => b.builtin_id === biome.id), [rec] = mine;
    if (!plants) { for (const b of mine) await deleteBiome(b.id); return; }
    if (rec) await updateBiome(rec.id, { plants }); else await addBiome({ name: biome.name, color: biome.color, builtin_id: biome.id, plants });
  };
  const deleteBiome = async (id) => {
    setCustom((prev) => prev.filter((b) => b.id !== id));
    await base44.entities.Biome.delete(id);
    announce();
  };

  return { biomes, custom, lookup, addBiome, updateBiome, deleteBiome, plantBuiltin };
}
