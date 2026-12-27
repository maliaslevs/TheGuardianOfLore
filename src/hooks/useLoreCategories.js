import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

// User-defined lore categories. Entries store them as category 'custom' + custom_category name;
// filters/selects address them with the key `custom:<name>`.
export const customKey = (name) => `custom:${name}`;
export const isCustomKey = (key) => key?.startsWith('custom:');
export const customName = (key) => key.slice(7);
// 'event' is the merged History & Events menu, so it also matches older 'history' entries.
export const matchesCategory = (entry, key) => key === 'all'
  || (key === 'event' && entry.category === 'history')
  || (isCustomKey(key) ? entry.category === 'custom' && entry.custom_category === customName(key) : entry.category === key);

export default function useLoreCategories(entries = []) {
  const [saved, setSaved] = useState([]);

  useEffect(() => {
    base44.entities.LoreCategory.list('name').then(setSaved).catch(() => setSaved([]));
  }, []);

  const add = async (name) => {
    const clean = name.trim();
    if (!clean || saved.some(c => c.name.toLowerCase() === clean.toLowerCase())) return clean;
    const rec = await base44.entities.LoreCategory.create({ name: clean });
    setSaved(prev => [...prev, rec]);
    return clean;
  };

  const remove = async (name) => {
    const rec = saved.find(c => c.name === name);
    if (!rec) return;
    await base44.entities.LoreCategory.delete(rec.id);
    setSaved(prev => prev.filter(c => c.id !== rec.id));
  };

  // Saved categories plus any custom names already used by entries.
  const used = entries.filter(e => e.category === 'custom' && e.custom_category).map(e => e.custom_category);
  const names = [...new Set([...saved.map(c => c.name), ...used])].sort((a, b) => a.localeCompare(b));
  const countFor = (name) => entries.filter(e => e.category === 'custom' && e.custom_category === name).length;

  return { names, add, remove, countFor };
}