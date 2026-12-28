import { useState, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';
import { fetchAll } from '@/lib/fetchAll';

// The current user's library of uploaded 3D models, newest first: those for characters and those for rooms.
// Those that were archived are in it too, as characters may still wear them: lists to choose from use onHand().
//   → [assets, reload, whether they were read, set]
//   area: 'character' | 'decor' ('' on older ones, until it is known) · category · archived · picture
export default function useCharacterAssets() {
  const [assets, setAssets] = useState([]), [ready, setReady] = useState(false);
  const reload = useCallback(() => fetchAll(base44.entities.CharacterAsset, null, '-created_date').then((l) => { setAssets(l); setReady(true); }), []);
  useEffect(() => { reload().catch((err) => console.error('Your 3D models did not load', err)); }, [reload]);
  return [assets, reload, ready, setAssets];
}
export const onHand = (assets) => assets.filter((a) => !a.archived && !a.design);
// clothes designed in the fashion studio: they have no file, and can only be worn
export const wardrobeOf = (assets, all = false) => assets.filter((a) => a.design && (all || !a.archived));
