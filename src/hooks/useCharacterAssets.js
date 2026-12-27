import { useState, useEffect, useCallback } from 'react';
import { base44 } from '@/api/base44Client';

// The current user's library of uploaded 3D character models.
export default function useCharacterAssets() {
  const [assets, setAssets] = useState([]);
  const reload = useCallback(() => base44.entities.CharacterAsset.list('-created_date', 200).then(setAssets), []);
  useEffect(() => { reload(); }, [reload]);
  return [assets, reload];
}