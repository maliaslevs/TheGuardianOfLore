import { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { setHeight } from '@/lib/room/eye';
import { hold, letGo, sendSteadily } from '@/lib/saveHub';

// Map Studio preferences on the user's account (like keyboard shortcuts),
// so they follow them to every world.
export const DEFAULT_MAP_SETTINGS = { units: 'mi', tree_brushes: [], paint_presets: [], kept: {} };

let cache = null, unsent = [], turn = Promise.resolve();
const subs = new Set();
const emit = () => { setHeight(cache?.kept?.height); subs.forEach((fn) => fn(cache)); };

async function load() {
  try {
    const me = await base44.auth.me();
    cache = { ...DEFAULT_MAP_SETTINGS, ...(me?.map_settings || {}) };
  } catch {
    cache = { ...DEFAULT_MAP_SETTINGS };
  }
  emit();
}

// `patch`: what changes, or a function that makes it from the settings as they are.
// Laid over what the account has now (one save after the other), so nothing kept
// there is lost when the settings weren't loaded yet or were changed on another device.
export function saveMapSettings(patch) {
  const over = (s) => ({ ...DEFAULT_MAP_SETTINGS, ...s, ...(typeof patch === 'function' ? patch({ ...DEFAULT_MAP_SETTINGS, ...s }) : patch) });
  cache = over(cache); unsent.push(over); emit();
  const saved = turn.then(send);
  turn = saved.catch(() => { hold('settings', () => { const later = turn.then(send); turn = later.catch(() => {}); return later; }); }); // (kept as you chose it, and sent again)
  return saved;
}
// Everything not kept on the account yet, in the order it was chosen
async function send() {
  const list = [...unsent]; if (!list.length) return;
  const next = list.reduce((s, over) => over(s), (await sendSteadily(() => base44.auth.me()))?.map_settings);
  await sendSteadily(() => base44.auth.updateMe({ map_settings: next }));
  unsent = unsent.filter((f) => !list.includes(f)); letGo('settings');
  cache = unsent.reduce((s, over) => over(s), next); emit();
}

// The settings as the account has them now, for what isn't on a page
export const readMapSettings = async () => { try { return { ...DEFAULT_MAP_SETTINGS, ...(await base44.auth.me())?.map_settings }; } catch { return cache || DEFAULT_MAP_SETTINGS; } };

export default function useMapSettings() {
  const [settings, setSettings] = useState(cache || DEFAULT_MAP_SETTINGS);
  useEffect(() => {
    subs.add(setSettings);
    if (!cache) { cache = { ...DEFAULT_MAP_SETTINGS }; load(); }
    return () => { subs.delete(setSettings); };
  }, []);
  return settings;
}
