import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { isUserCategory } from '@/lib/resourceCategories';

// User-defined resource categories: saved ones plus any names resources already use.
export default function useResourceCategories(goods = []) {
  const [saved, setSaved] = useState([]);

  useEffect(() => {
    base44.entities.ResourceCategory.list('name').then(setSaved).catch(() => setSaved([]));
  }, []);

  const add = async (name) => {
    const clean = name.trim();
    if (!clean || saved.some(c => c.name.toLowerCase() === clean.toLowerCase())) return clean;
    const rec = await base44.entities.ResourceCategory.create({ name: clean });
    setSaved(prev => [...prev, rec]);
    return clean;
  };

  const remove = async (name) => {
    const rec = saved.find(c => c.name === name);
    if (!rec) return;
    await base44.entities.ResourceCategory.delete(rec.id);
    setSaved(prev => prev.filter(c => c.id !== rec.id));
  };

  const used = goods.filter(isUserCategory).map(g => g.custom_category);
  const names = [...new Set([...saved.map(c => c.name), ...used])].sort((a, b) => a.localeCompare(b));
  const countFor = (name) => goods.filter(g => isUserCategory(g) && g.custom_category === name).length;

  return { names, add, remove, countFor };
}